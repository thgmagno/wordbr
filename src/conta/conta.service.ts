import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { SalasService } from '../salas/salas.service.js';
import { aceitesAtuais } from './pessoa.js';

const DIA = 86_400_000;
/** Tempo sem uso que encerra a sessão. Também usado na configuração do login. */
export const DIAS_SEM_USO = 60;

@Injectable()
export class ContaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly salas: SalasService,
  ) {}

  async criarConvidado(nome: string) {
    await this.limparConvidados();
    return this.prisma.pessoa.create({
      data: { nome, aceites: { create: aceitesAtuais() } },
    });
  }

  renomear(id: string, nome: string) {
    return this.prisma.pessoa.update({ where: { id }, data: { nome } });
  }

  async aceitar(pessoaId: string) {
    await this.prisma.aceite.createMany({
      data: aceitesAtuais().map((a) => ({ ...a, pessoaId })),
      skipDuplicates: true,
    });
  }

  async excluir(id: string) {
    await this.salas.sairDeTodas(id);
    // O resto sai em cascata: sessões, aceites, partidas e jogadas.
    await this.prisma.pessoa.deleteMany({ where: { id } });
  }

  /** Tudo o que o app guarda sobre a pessoa, menos respostas de jogos em andamento. */
  async exportar(id: string) {
    const p = await this.prisma.pessoa.findUniqueOrThrow({
      where: { id },
      include: {
        aceites: true,
        sessoes: true,
        partidasSolo: { orderBy: { criadaEm: 'asc' } },
        participacoes: {
          include: {
            sala: true,
            jogadas: { include: { rodada: true } },
            rodadas: { include: { dicas: true } },
          },
        },
      },
    });
    return {
      pessoa: {
        nome: p.nome,
        entrada: p.googleSub ? 'Google' : 'convidado',
        identificadorGoogle: p.googleSub,
        criadaEm: p.criadaEm,
      },
      aceites: p.aceites.map(({ documento, versao, aceitoEm }) => ({
        documento,
        versao,
        aceitoEm,
      })),
      sessoes: p.sessoes.map(({ criadaEm, ultimoUsoEm, expiraEm }) => ({
        criadaEm,
        ultimoUsoEm,
        expiraEm,
      })),
      partidasSolo: p.partidasSolo.map((s) => ({
        tamanho: s.tamanho,
        palpites: s.palpites,
        letrasReveladas: s.reveladas.length,
        resultado: s.resultado,
        resposta: s.resultado === 'JOGANDO' ? null : s.resposta,
        criadaEm: s.criadaEm,
        terminadaEm: s.terminadaEm,
      })),
      salas: p.participacoes.map((q) => ({
        codigo: q.sala.codigo,
        entrouEm: q.entrouEm,
        saiuEm: q.saiuEm,
        palavraEntregue: q.palavra,
        dicasEnviadas: q.rodadas.flatMap((r) => r.dicas.map((d) => d.texto)),
        jogadas: q.jogadas.map((j) => ({
          rodada: j.rodada.ordem,
          palpites: j.palpites,
          resultado: j.resultado,
          pontos: j.pontos,
          resposta: j.rodada.encerradaEm ? j.rodada.resposta : null,
        })),
      })),
    };
  }

  /**
   * Convidado sem sessão válida nunca mais consegue entrar. Não há relógio na
   * API: quem cria uma conta aproveita para apagar alguns dos abandonados.
   */
  async limparConvidados() {
    const agora = Date.now();
    const abandonados = await this.prisma.pessoa.findMany({
      where: {
        googleSub: null,
        criadaEm: { lt: new Date(agora - DIA) },
        sessoes: {
          none: {
            expiraEm: { gt: new Date(agora) },
            ultimoUsoEm: { gt: new Date(agora - DIAS_SEM_USO * DIA) },
          },
        },
      },
      select: { id: true },
      take: 5,
    });
    for (const { id } of abandonados) await this.excluir(id);
  }
}
