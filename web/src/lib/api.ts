export type Letra = 'certa' | 'perto' | 'fora';
export type Resultado = 'JOGANDO' | 'GANHOU' | 'PERDEU';
export type Tamanho = 4 | 5 | 6;
export interface Palpite {
  palavra: string;
  letras: Letra[];
}

export interface Inicio {
  google: boolean;
  tempoReal: { chave: string; cluster: string } | null;
}
export interface Eu {
  nome: string;
  convidado: boolean;
  aceitesPendentes: string[];
}
export interface PartidaSolo {
  id: string;
  tamanho: Tamanho;
  resultado: Resultado;
  palpites: Palpite[];
  reveladas: { posicao: number; letra: string }[];
  podeRevelar: number;
  resposta: string | null;
}
export interface Estatisticas {
  jogadas: number;
  vitorias: number;
  sequencia: number;
  acertos: number[];
}
export interface Participante {
  id: string;
  nome: string;
  anfitriao: boolean;
  naSala: boolean;
  entregou: boolean;
  pontos: number;
}
export interface RodadaAberta {
  ordem: number;
  total: number;
  comecaEm: string;
  prazo: string;
  dono: string | null;
  souDono: boolean;
  resposta: string | null;
  dicas: { id: string; texto: string }[];
  meusPalpites: Palpite[];
  jogadores: {
    id: string;
    nome: string;
    resultado: Resultado;
    palpites: number;
    tabuleiro: Palpite[] | null;
  }[];
}
export interface RodadaEncerrada {
  ordem: number;
  palavra: string;
  dono: string | null;
  jogadores: {
    nome: string | null;
    palpites: number;
    acertou: boolean;
    pontos: number;
  }[];
}
export interface Sala {
  codigo: string;
  tamanho: Tamanho;
  estado: 'ESPERA' | 'JOGO' | 'FIM';
  canal: string;
  agora: string;
  euId: string;
  minhaPalavra: string | null;
  participantes: Participante[];
  rodada: RodadaAberta | null;
  encerradas: RodadaEncerrada[];
}

export class ErroApi extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function chamar<T>(
  method: Metodo,
  url: string,
  corpo?: object,
): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api${url}`, {
      method,
      ...(corpo && {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(corpo),
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ErroApi(0, 'Sem conexão. Confira a internet e tente de novo.');
  }
  if (r.ok) return (r.status === 204 ? undefined : await r.json()) as T;
  const erro = (await r.json().catch(() => null)) as {
    message?: string | string[];
  } | null;
  // A validação manda "campo: mensagem"; as outras recusas, só a mensagem.
  const lista = erro?.message;
  const mensagem = Array.isArray(lista)
    ? lista[0]?.replace(/^\w+: /, '')
    : lista;
  throw new ErroApi(
    // Sem mensagem, quem recusou não foi a API (um bloqueio da hospedagem, por
    // exemplo): conta como falha de conexão, e não como resposta sobre o jogo.
    mensagem ? r.status : 0,
    r.status >= 500 || !mensagem ? 'Algo deu errado. Tente de novo.' : mensagem,
  );
}

const sala = (codigo: string) => `/salas/${encodeURIComponent(codigo)}`;

/** Toda chamada à API passa por aqui. */
export const api = {
  inicio: () => chamar<Inicio>('GET', '/inicio'),
  /** Nulo quando ninguém entrou neste aparelho. */
  eu: () =>
    chamar<Eu>('GET', '/eu').catch((erro: unknown) => {
      if (erro instanceof ErroApi && erro.status === 401) return null;
      throw erro;
    }),
  entrarComNome: (nome: string) =>
    chamar<void>('POST', '/entrada/convidado', { nome }),
  renomear: (nome: string) => chamar<void>('PATCH', '/eu', { nome }),
  aceitar: () => chamar<void>('POST', '/eu/aceites'),
  sair: () => chamar<void>('POST', '/saida'),
  excluirConta: () => chamar<void>('DELETE', '/eu'),
  enderecoDosDados: '/api/eu/dados',
  enderecoDoGoogle: (voltar: string, vincular = false) =>
    `/api/entrada/google?${new URLSearchParams({ voltar, ...(vincular && { vincular: 'sim' }) })}`,

  jogarSolo: (tamanho: Tamanho) =>
    chamar<PartidaSolo>('POST', '/solo', { tamanho }),
  palpitarSolo: (id: string, numero: number, palavra: string) =>
    chamar<PartidaSolo>('POST', `/solo/${id}/palpites`, { numero, palavra }),
  revelarLetra: (id: string, numero: number) =>
    chamar<PartidaSolo>('POST', `/solo/${id}/letras`, { numero }),
  estatisticas: () => chamar<Estatisticas>('GET', '/solo/estatisticas'),

  criarSala: (tamanho: Tamanho) => chamar<Sala>('POST', '/salas', { tamanho }),
  salaAtual: () => chamar<{ codigo: string | null }>('GET', '/salas/atual'),
  verSala: (c: string) => chamar<Sala>('GET', sala(c)),
  entrarNaSala: (c: string) => chamar<Sala>('POST', `${sala(c)}/entrada`),
  sairDaSala: (c: string) => chamar<void>('POST', `${sala(c)}/saida`),
  removerDaSala: (c: string, id: string) =>
    chamar<Sala>('DELETE', `${sala(c)}/participantes/${id}`),
  sugerirPalavra: (c: string) =>
    chamar<{ palavra: string }>('POST', `${sala(c)}/sugestao`),
  entregarPalavra: (c: string, palavra: string) =>
    chamar<Sala>('PUT', `${sala(c)}/palavra`, { palavra }),
  comecarPartida: (c: string) => chamar<Sala>('POST', `${sala(c)}/inicio`),
  palpitarNaSala: (c: string, ordem: number, numero: number, palavra: string) =>
    chamar<Sala>('POST', `${sala(c)}/palpites`, { ordem, numero, palavra }),
  darDica: (c: string, ordem: number, texto: string) =>
    chamar<Sala>('POST', `${sala(c)}/dicas`, { ordem, texto }),
  jogarDeNovo: (c: string) => chamar<Sala>('POST', `${sala(c)}/de-novo`),
  autorizarCanal: (conexao: string, canal: string) =>
    chamar<{ auth: string }>('POST', '/salas/canal', { conexao, canal }),
};
