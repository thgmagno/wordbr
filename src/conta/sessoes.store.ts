import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  AuthenticationStorage,
  SessionCookieProvider,
  type OidcStateStore,
  type OidcTransaction,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import type { Sessao } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { paraPessoa, type Pessoa } from './pessoa.js';

const paraRegistro = (s: Sessao): SessionRecord => ({
  id: s.id,
  userId: s.pessoaId,
  createdAt: s.criadaEm,
  expiresAt: s.expiraEm,
  lastActiveAt: s.ultimoUsoEm,
});

/** Sessões e entradas com Google em andamento, no PostgreSQL. */
@Injectable()
export class SessoesStore implements SessionStore, OidcStateStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this, oidcStates: this });
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const s = await this.prisma.sessao.findUnique({
      where: { id },
      include: { pessoa: { include: { aceites: true } } },
    });
    return s
      ? { ...paraRegistro(s), extra: { pessoa: paraPessoa(s.pessoa) } }
      : undefined;
  }

  async createSession(r: SessionRecord): Promise<void> {
    await this.prisma.sessao.create({
      data: {
        id: r.id,
        pessoaId: r.userId,
        criadaEm: r.createdAt,
        expiraEm: r.expiresAt,
        ultimoUsoEm: r.lastActiveAt,
      },
    });
    await this.prisma.sessao.deleteMany({
      where: { expiraEm: { lte: r.createdAt } },
    });
  }

  async touchSession(id: string, em: Date): Promise<void> {
    await this.prisma.sessao.updateMany({
      where: { id, ultimoUsoEm: { lt: em } },
      data: { ultimoUsoEm: em },
    });
  }

  async deleteSession(id: string): Promise<boolean> {
    const { count } = await this.prisma.sessao.deleteMany({ where: { id } });
    return count > 0;
  }

  async listUserSessions(pessoaId: string): Promise<SessionRecord[]> {
    const lista = await this.prisma.sessao.findMany({ where: { pessoaId } });
    return lista.map(paraRegistro);
  }

  async deleteUserSessions(pessoaId: string): Promise<void> {
    await this.prisma.sessao.deleteMany({ where: { pessoaId } });
  }

  async saveOidcState(t: OidcTransaction): Promise<void> {
    await this.prisma.entradaGoogle.deleteMany({
      where: { expiraEm: { lte: t.createdAt } },
    });
    await this.prisma.entradaGoogle.create({
      data: {
        estado: t.state,
        provedor: t.provider,
        verificador: t.codeVerifier,
        nonce: t.nonce,
        voltarPara: t.redirectTo,
        pessoaId: t.link?.userId,
        sessaoId: t.link?.sessionId,
        criadaEm: t.createdAt,
        expiraEm: t.expiresAt,
      },
    });
  }

  async consumeOidcState(estado: string): Promise<OidcTransaction | undefined> {
    // Um só comando: de duas chamadas iguais, só uma recebe a linha.
    const [e] = await this.prisma.$queryRaw<
      {
        estado: string;
        provedor: string;
        verificador: string;
        nonce: string | null;
        voltarPara: string | null;
        pessoaId: string | null;
        sessaoId: string | null;
        criadaEm: Date;
        expiraEm: Date;
      }[]
    >`DELETE FROM "EntradaGoogle" WHERE estado = ${estado} RETURNING *`;
    if (!e) return undefined;
    return {
      state: e.estado,
      provider: e.provedor,
      codeVerifier: e.verificador,
      createdAt: e.criadaEm,
      expiresAt: e.expiraEm,
      ...(e.nonce && { nonce: e.nonce }),
      ...(e.voltarPara && { redirectTo: e.voltarPara }),
      ...(e.pessoaId &&
        e.sessaoId && {
          link: { userId: e.pessoaId, sessionId: e.sessaoId },
        }),
    };
  }
}

/** Descobre quem chama pelo cookie da sessão. */
@Injectable()
export class SessaoPorCookie extends SessionCookieProvider<Pessoa> {
  constructor(registry: AuthenticationRegistry) {
    super();
    registry.registerProvider(this);
  }

  validate(sessao: SessionRecord): Pessoa | null {
    return sessao.extra?.pessoa ?? null;
  }
}
