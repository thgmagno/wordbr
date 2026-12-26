import type { Prisma } from '../generated/prisma/client.js';
import { avaliar } from '../jogo/avaliar.js';
import { normalizar } from '../jogo/normalizar.js';

export const salaCompleta = {
  participantes: {
    include: { pessoa: { select: { nome: true } } },
    orderBy: { entrouEm: 'asc' },
  },
  rodadas: {
    include: { jogadas: true, dicas: { orderBy: { criadaEm: 'asc' } } },
    orderBy: { ordem: 'asc' },
  },
} satisfies Prisma.SalaInclude;

export type SalaCompleta = Prisma.SalaGetPayload<{
  include: typeof salaCompleta;
}>;
export type RodadaCompleta = SalaCompleta['rodadas'][number];
export type ParticipanteDaSala = SalaCompleta['participantes'][number];

export const rodadaAtual = (sala: SalaCompleta) =>
  sala.estado === 'JOGO' ? sala.rodadas.find((r) => !r.encerradaEm) : undefined;

/** Quem tenta acertar a rodada: todos os que estão na sala, menos o dono da palavra. */
export const jogadoresDa = (sala: SalaCompleta, r: RodadaCompleta) =>
  sala.participantes.filter((p) => !p.saiuEm && p.id !== r.donoId);

/**
 * O que uma pessoa pode ver da sala agora. É a única saída de dados da sala:
 * a resposta e os palpites de uma rodada aberta só aparecem para o dono da
 * palavra, e cada jogador vê os próprios palpites.
 */
export function mostrarSala(
  sala: SalaCompleta,
  euId: string,
  canal: string,
  agora: Date,
) {
  const atual = rodadaAtual(sala);
  const encerradas = sala.rodadas.filter((r) => r.encerradaEm);
  const nomeDe = (id: string | null) =>
    sala.participantes.find((p) => p.id === id)?.pessoa.nome ?? null;
  const pontosDe = (id: string) =>
    encerradas
      .flatMap((r) => r.jogadas)
      .filter((j) => j.participanteId === id)
      .reduce((soma, j) => soma + j.pontos, 0);
  const comLetras = (palpites: string[], r: RodadaCompleta) =>
    palpites.map((palavra) => ({
      palavra,
      letras: avaliar(normalizar(palavra), normalizar(r.resposta)),
    }));
  const resumo = (r: RodadaCompleta) => ({
    ordem: r.ordem,
    palavra: r.resposta,
    dono: nomeDe(r.donoId),
    jogadores: r.jogadas.map((j) => ({
      nome: nomeDe(j.participanteId),
      palpites: j.palpites.length,
      acertou: j.resultado === 'GANHOU',
      pontos: j.pontos,
    })),
  });

  const participantes = sala.participantes.map((p) => ({
    id: p.id,
    nome: p.pessoa.nome,
    anfitriao: p.id === sala.anfitriaoId,
    naSala: !p.saiuEm,
    entregou: p.palavra !== null,
    pontos: pontosDe(p.id),
  }));

  return {
    codigo: sala.codigo,
    tamanho: sala.tamanho,
    estado: sala.estado,
    canal,
    agora: agora.toISOString(),
    euId,
    minhaPalavra:
      sala.participantes.find((p) => p.id === euId)?.palavra ?? null,
    participantes:
      sala.estado === 'ESPERA'
        ? participantes.filter((p) => p.naSala)
        : participantes,
    rodada: atual
      ? {
          ordem: atual.ordem,
          total: sala.rodadas.length,
          comecaEm: atual.comecaEm?.toISOString() ?? null,
          prazo: atual.prazo?.toISOString() ?? null,
          dono: nomeDe(atual.donoId),
          souDono: atual.donoId === euId,
          resposta: atual.donoId === euId ? atual.resposta : null,
          dicas: atual.dicas.map((d) => ({ id: d.id, texto: d.texto })),
          meusPalpites: comLetras(
            atual.jogadas.find((j) => j.participanteId === euId)?.palpites ??
              [],
            atual,
          ),
          jogadores: jogadoresDa(sala, atual).map((p) => {
            const j = atual.jogadas.find((x) => x.participanteId === p.id);
            return {
              id: p.id,
              nome: p.pessoa.nome,
              resultado: j?.resultado ?? 'JOGANDO',
              palpites: j?.palpites.length ?? 0,
              tabuleiro:
                atual.donoId === euId
                  ? comLetras(j?.palpites ?? [], atual)
                  : null,
            };
          }),
        }
      : null,
    /** Rodadas já encerradas desta partida, da mais nova para a mais antiga. */
    encerradas: encerradas.map(resumo).reverse(),
  };
}

export type VistaDaSala = ReturnType<typeof mostrarSala>;
