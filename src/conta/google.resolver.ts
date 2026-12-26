import { ConflictException, Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  OidcAccountResolver,
  type OAuthTokens,
  type OidcProfile,
  type OidcResolveContext,
} from '@nestjs/authentication';
import { ehRepetido } from '../prisma/eh-repetido.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ContaService } from './conta.service.js';
import { aceitesAtuais, paraPessoa } from './pessoa.js';

/** Liga a conta Google a uma pessoa, sempre pelo `sub`. O e-mail não é guardado. */
@Injectable()
export class GoogleResolver extends OidcAccountResolver {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conta: ContaService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerHandler('oidc', this);
  }

  async resolveUser(
    perfil: OidcProfile,
    _tokens: OAuthTokens,
    { linkTo }: OidcResolveContext,
  ) {
    const googleSub = perfil.subject;
    const include = { aceites: true };
    const existente = await this.prisma.pessoa.findUnique({
      where: { googleSub },
      include,
    });
    if (linkTo) {
      if (existente && existente.id !== linkTo.id)
        throw new ConflictException('Esta conta Google já tem cadastro.');
      return paraPessoa(
        await this.prisma.pessoa.update({
          where: { id: linkTo.id },
          data: { googleSub },
          include,
        }),
      );
    }
    if (existente) return paraPessoa(existente);
    await this.conta.limparConvidados();
    try {
      return paraPessoa(
        await this.prisma.pessoa.create({
          data: {
            googleSub,
            nome: primeiroNome(perfil.name),
            aceites: { create: aceitesAtuais() },
          },
          include,
        }),
      );
    } catch (erro) {
      // Dois retornos ao mesmo tempo: vale a pessoa criada primeiro.
      if (!ehRepetido(erro)) throw erro;
      return paraPessoa(
        await this.prisma.pessoa.findUniqueOrThrow({
          where: { googleSub },
          include,
        }),
      );
    }
  }
}

export function primeiroNome(nome: string | undefined): string {
  const limpo = (nome ?? '').replace(/[^\p{L}\p{M}\p{N} .'-]/gu, '').trim();
  const primeiro = limpo.split(/\s+/)[0].slice(0, 20);
  return primeiro.length >= 2 ? primeiro : 'Jogador';
}
