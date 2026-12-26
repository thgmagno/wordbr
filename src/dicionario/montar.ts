import { normalizar } from '../jogo/normalizar.js';

export interface Entrada {
  forma: string;
  exibicao: string;
  tamanho: number;
  sorteavel: boolean;
}

export interface Fontes {
  lexico: string[];
  conjugacoes: string[];
  /** Palavra e ICF: quanto menor, mais comum. */
  frequencia: Map<string, number>;
  bloqueadas: string[];
  naoSorteadas: string[];
}

/** Até este ICF as palavras são conhecidas de quase todo mundo. */
const ICF_MAXIMO = 11.6;

/** Plurais regulares possíveis. Só valem os que aparecem na lista de frequência. */
export function plurais(palavra: string): string[] {
  const tira = (n: number) => palavra.slice(0, -n);
  if (palavra.endsWith('ão'))
    return [`${tira(2)}ões`, `${tira(2)}ães`, `${palavra}s`];
  if (/[rz]$/.test(palavra)) return [`${palavra}es`];
  if (palavra.endsWith('ês')) return [`${tira(2)}eses`];
  if (palavra.endsWith('m')) return [`${tira(1)}ns`];
  if (palavra.endsWith('el')) return [`${tira(2)}éis`, `${tira(2)}eis`];
  if (palavra.endsWith('ol')) return [`${tira(2)}óis`];
  if (palavra.endsWith('il')) return [`${tira(2)}is`, `${tira(2)}eis`];
  if (/[au]l$/.test(palavra)) return [`${tira(1)}is`];
  if (/[aeiouáéíóúâêôã]$/.test(palavra)) return [`${palavra}s`];
  return [];
}

export function montarDicionario(fontes: Fontes): Entrada[] {
  const bloqueadas = new Set(fontes.bloqueadas.map(normalizar));
  const naoSorteadas = new Set(fontes.naoSorteadas);
  const lexico = new Set(fontes.lexico);
  const icf = (p: string) => fontes.frequencia.get(p) ?? Infinity;
  const comPlural = fontes.lexico
    .flatMap(plurais)
    .filter((p) => fontes.frequencia.has(p));

  const entradas = new Map<string, Entrada>();
  for (const palavra of [
    ...fontes.lexico,
    ...fontes.conjugacoes,
    ...comPlural,
  ]) {
    const forma = normalizar(palavra);
    if (!/^[a-z]{4,6}$/.test(forma) || bloqueadas.has(forma)) continue;
    const sorteavel =
      lexico.has(palavra) &&
      icf(palavra) < ICF_MAXIMO &&
      !naoSorteadas.has(palavra);
    const atual = entradas.get(forma);
    // "avó" e "avô" são a mesma palavra no jogo: aparece a mais comum.
    entradas.set(forma, {
      forma,
      exibicao:
        atual && icf(atual.exibicao) <= icf(palavra) ? atual.exibicao : palavra,
      tamanho: forma.length,
      sorteavel: sorteavel || (atual?.sorteavel ?? false),
    });
  }
  return [...entradas.values()];
}
