import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DicionarioService } from '../dicionario/dicionario.service.js';
import type {
  PartidaSolo,
  Prisma,
  Resultado,
} from '../generated/prisma/client.js';
import { avaliar, MAX_PALPITES } from '../jogo/avaliar.js';
import { normalizar } from '../jogo/normalizar.js';
import { ehRepetido } from '../prisma/eh-repetido.js';
import { PrismaService } from '../prisma/prisma.service.js';

const MAX_REVELADAS = 3;
const SEM_REPETIR = 100;

/** O que vai para o aparelho. A resposta só entra depois do fim. */
function mostrar(p: PartidaSolo) {
  const resposta = normalizar(p.resposta);
  return {
    id: p.id,
    tamanho: p.tamanho,
    resultado: p.resultado,
    palpites: p.palpites.map((palavra) => ({
      palavra,
      letras: avaliar(normalizar(palavra), resposta),
    })),
    reveladas: p.reveladas.map((posicao) => ({
      posicao,
      letra: resposta[posicao],
    })),
    podeRevelar: MAX_REVELADAS - p.reveladas.length,
    resposta: p.resultado === 'JOGANDO' ? null : p.resposta,
  };
}

@Injectable()
export class SoloService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dicionario: DicionarioService,
  ) {}

  /** Continua a partida aberta daquele tamanho ou começa outra. */
  async jogar(pessoaId: string, tamanho: number) {
    const aberta = () =>
      this.prisma.partidaSolo.findUnique({
        where: {
          pessoaId_tamanho_aberta: { pessoaId, tamanho, aberta: true },
        },
      });
    const atual = await aberta();
    if (atual) return mostrar(atual);
    const recentes = await this.prisma.partidaSolo.findMany({
      where: { pessoaId, tamanho },
      orderBy: { criadaEm: 'desc' },
      take: SEM_REPETIR,
      select: { resposta: true },
    });
    const resposta = await this.dicionario.sortear(
      tamanho,
      recentes.map((r) => r.resposta),
    );
    try {
      return mostrar(
        await this.prisma.partidaSolo.create({
          data: { pessoaId, tamanho, resposta },
        }),
      );
    } catch (erro) {
      // Outra chamada criou primeiro: vale a dela.
      const criada = ehRepetido(erro) && (await aberta());
      if (!criada) throw erro;
      return mostrar(criada);
    }
  }

  async ver(pessoaId: string, id: string) {
    const p = await this.prisma.partidaSolo.findFirst({
      where: { id, pessoaId },
    });
    if (!p) throw new NotFoundException('Partida não encontrada.');
    return mostrar(p);
  }

  async palpitar(pessoaId: string, id: string, numero: number, texto: string) {
    const partida = await this.ver(pessoaId, id);
    const palavra = await this.dicionario.exigir(texto, partida.tamanho);
    return this.alterar(pessoaId, id, (p) => {
      // Envio repetido: o palpite já está contado.
      if (p.palpites[numero] === palavra) return null;
      if (p.resultado !== 'JOGANDO' || numero !== p.palpites.length)
        throw new ConflictException('A partida mudou. Atualize a tela.');
      const palpites = [...p.palpites, palavra];
      const resultado: Resultado =
        normalizar(palavra) === normalizar(p.resposta)
          ? 'GANHOU'
          : palpites.length === MAX_PALPITES
            ? 'PERDEU'
            : 'JOGANDO';
      return {
        palpites,
        resultado,
        ...(resultado !== 'JOGANDO' && {
          aberta: null,
          terminadaEm: new Date(),
        }),
      };
    });
  }

  revelar(pessoaId: string, id: string, numero: number) {
    return this.alterar(pessoaId, id, (p) => {
      if (numero < p.reveladas.length) return null;
      if (p.resultado !== 'JOGANDO' || numero !== p.reveladas.length)
        throw new ConflictException('A partida mudou. Atualize a tela.');
      if (numero >= MAX_REVELADAS)
        throw new BadRequestException('Você já revelou 3 letras.');
      const resposta = normalizar(p.resposta);
      const sabidas = new Set(p.reveladas);
      for (const palpite of p.palpites)
        Array.from(normalizar(palpite)).forEach(
          (l, i) => l === resposta[i] && sabidas.add(i),
        );
      const livres = Array.from(resposta, (_, i) => i).filter(
        (i) => !sabidas.has(i),
      );
      if (livres.length === 0)
        throw new BadRequestException('Você já conhece todas as letras.');
      return {
        reveladas: p.reveladas.concat(livres[randomInt(livres.length)]),
      };
    });
  }

  async estatisticas(pessoaId: string) {
    const partidas = await this.prisma.partidaSolo.findMany({
      where: { pessoaId, resultado: { not: 'JOGANDO' } },
      orderBy: { terminadaEm: 'desc' },
      select: { resultado: true, palpites: true },
    });
    const vitorias = partidas.filter((p) => p.resultado === 'GANHOU');
    const acertos = Array.from<number>({ length: MAX_PALPITES }).fill(0);
    for (const v of vitorias) acertos[v.palpites.length - 1]++;
    const quebra = partidas.findIndex((p) => p.resultado !== 'GANHOU');
    return {
      jogadas: partidas.length,
      vitorias: vitorias.length,
      sequencia: quebra === -1 ? partidas.length : quebra,
      acertos,
    };
  }

  /** Uma mudança por vez em cada partida: a linha fica travada até o fim. */
  private alterar(
    pessoaId: string,
    id: string,
    mudar: (p: PartidaSolo) => Prisma.PartidaSoloUpdateInput | null,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "PartidaSolo" WHERE id = ${id}::uuid FOR UPDATE`;
      const p = await tx.partidaSolo.findFirst({ where: { id, pessoaId } });
      if (!p) throw new NotFoundException('Partida não encontrada.');
      const data = mudar(p);
      return mostrar(
        data ? await tx.partidaSolo.update({ where: { id }, data }) : p,
      );
    });
  }
}
