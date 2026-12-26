import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Dices, Eye, LogOut, Share, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar } from '@/componentes/avatar';
import { Confirmar } from '@/componentes/confirmar';
import { Jogo } from '@/componentes/jogo';
import { CampoDePalavra, Tabuleiro } from '@/componentes/tabuleiro';
import { Aviso, Conteudo, Faixa, Tela, Topo } from '@/componentes/tela';
import {
  api,
  type RodadaAberta,
  type RodadaEncerrada,
  type Sala,
} from '@/lib/api';
import {
  ehDefinitivo,
  receber,
  useAgora,
  useSala,
  type SalaRecebida,
} from '@/lib/usar-sala';
import { cn } from '@/lib/utils';
import { vibrar } from '@/lib/vibrar';

const SEM_NOME = 'Quem saiu';
const relogio = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Faz uma mudança na sala e já mostra a sala que voltou. */
function useAcao<A extends unknown[]>(
  codigo: string,
  acao: (...a: A) => Promise<Sala>,
) {
  const cliente = useQueryClient();
  const m = useMutation({
    mutationFn: async (a: A) => {
      const chave = ['sala', codigo];
      try {
        const sala = await acao(...a);
        // Uma consulta que saiu antes da mudança não pode apagar o resultado dela.
        await cliente.cancelQueries({ queryKey: chave });
        cliente.setQueryData(chave, receber(sala));
        // Essa consulta podia trazer algo mais novo, como o palpite de outra pessoa.
        void cliente.invalidateQueries({ queryKey: chave });
      } catch (erro) {
        void cliente.invalidateQueries({ queryKey: chave });
        throw erro;
      }
    },
  });
  return {
    pendente: m.isPending,
    /** Mostra o erro na tela. */
    fazer: (...a: A) =>
      m.mutate(a, { onError: (e) => toast.error(e.message, { id: 'sala' }) }),
    /** Deixa o erro para quem chamou. */
    tentar: (...a: A) => m.mutateAsync(a),
  };
}

export function PaginaSala() {
  const codigo = (useParams().codigo ?? '').toUpperCase();
  return <SalaAberta key={codigo} codigo={codigo} />;
}

function SalaAberta({ codigo }: { codigo: string }) {
  const { data: sala, error, refetch } = useSala(codigo);
  // Quem ainda lê o placar não é tirado dele quando a turma recomeça.
  const [placar, setPlacar] = useState<SalaRecebida>();
  if (sala?.estado === 'FIM' && placar !== sala) setPlacar(sala);
  const definitivo = ehDefinitivo(error);

  if (error && (definitivo || !sala))
    return (
      <Aviso
        titulo={
          sala
            ? 'Você não está mais nesta sala'
            : definitivo
              ? 'Não deu para entrar'
              : 'Sem conexão'
        }
      >
        {!sala && <p className="text-muted-foreground">{error.message}</p>}
        {!definitivo && (
          <Button onClick={() => void refetch()}>Tentar de novo</Button>
        )}
        <Button variant={definitivo ? 'default' : 'ghost'} asChild>
          <Link to="/">Voltar ao início</Link>
        </Button>
      </Aviso>
    );
  if (!sala) return null;
  if (placar)
    return <Placar sala={placar} aoSeguir={() => setPlacar(undefined)} />;
  if (sala.estado === 'ESPERA') return <Espera sala={sala} />;
  return sala.rodada ? <EmRodada sala={sala} rodada={sala.rodada} /> : null;
}

function useSair(codigo: string) {
  const navegar = useNavigate();
  const cliente = useQueryClient();
  return () =>
    void api
      .sairDaSala(codigo)
      .then(() => {
        void navegar('/');
        cliente.removeQueries({ queryKey: ['sala', codigo] });
        void cliente.invalidateQueries({ queryKey: ['sala-atual'] });
      })
      .catch((e: Error) => toast.error(e.message));
}

function BotaoSair({ codigo }: { codigo: string }) {
  const sair = useSair(codigo);
  return (
    <Confirmar
      titulo="Sair da sala?"
      texto="Os outros continuam sem você. Para voltar, use o mesmo código."
      acao="Sair"
      aoConfirmar={sair}
    >
      <Button variant="ghost" size="icon" aria-label="Sair da sala">
        <LogOut />
      </Button>
    </Confirmar>
  );
}

function Espera({ sala }: { sala: SalaRecebida }) {
  const eu = sala.participantes.find((p) => p.id === sala.euId);
  const anfitriao = sala.participantes.find((p) => p.anfitriao);
  const comecar = useAcao(sala.codigo, () => api.comecarPartida(sala.codigo));
  const remover = useAcao(sala.codigo, (id: string) =>
    api.removerDaSala(sala.codigo, id),
  );
  const faltam = sala.participantes.filter((p) => !p.entregou).length;
  const sozinho = sala.participantes.length < 2;
  const pronto = faltam === 0 && !sozinho;

  const convidar = async () => {
    const url = `${location.origin}/sala/${sala.codigo}`;
    const convite = {
      title: 'WordBR',
      text: `Entre na minha sala do WordBR: ${sala.codigo}`,
      url,
    };
    if (navigator.share) {
      await navigator.share(convite).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url).then(
      () => toast.success('Link copiado.'),
      () => toast(url),
    );
  };

  return (
    <Tela>
      <Topo titulo={`Sala de ${anfitriao?.nome ?? SEM_NOME}`}>
        <BotaoSair codigo={sala.codigo} />
      </Topo>
      <Conteudo>
        <Faixa className="flex items-center justify-between gap-3">
          <div>
            <p className="opacity-80">Código da sala</p>
            <p className="font-heading text-4xl leading-tight tracking-wider max-[350px]:text-3xl">
              {sala.codigo}
            </p>
          </div>
          <Button onClick={() => void convidar()}>
            <Share className="max-[350px]:hidden" />
            Convidar
          </Button>
        </Faixa>
        <PalavraSecreta sala={sala} />
        <section>
          <h2>
            {sozinho
              ? 'Só você na sala'
              : `${sala.participantes.length} na sala`}
          </h2>
          <ul className="divide-y">
            {sala.participantes.map((p) => (
              <li key={p.id} className="flex min-h-14 items-center gap-3">
                <Avatar nome={p.nome} />
                <span className="truncate">
                  {p.nome}
                  {p.id === sala.euId && ' (você)'}
                </span>
                <span
                  className={cn(
                    'ml-auto flex shrink-0 items-center gap-1.5 text-sm',
                    p.entregou ? 'text-sucesso' : 'text-muted-foreground',
                  )}
                >
                  {p.entregou && <Check className="size-5" />}
                  {p.entregou ? 'palavra entregue' : 'escolhendo'}
                </span>
                {eu?.anfitriao && p.id !== sala.euId && (
                  <Confirmar
                    titulo={`Tirar ${p.nome} da sala?`}
                    texto="A pessoa pode voltar com o código."
                    acao="Tirar"
                    aoConfirmar={() => remover.fazer(p.id)}
                  >
                    <Button
                      variant="ghost"
                      size="icon"
                      className="-mr-2.5 text-muted-foreground"
                      aria-label={`Tirar ${p.nome} da sala`}
                    >
                      <X />
                    </Button>
                  </Confirmar>
                )}
              </li>
            ))}
          </ul>
        </section>
        <div className="mt-auto grid gap-2 text-center">
          {eu?.anfitriao && (
            <Button
              variant={pronto ? 'default' : 'outline'}
              disabled={!pronto || comecar.pendente}
              onClick={() => comecar.fazer()}
            >
              Começar partida
            </Button>
          )}
          <p role="status" className="text-sm text-muted-foreground">
            {sozinho
              ? 'Chame pelo menos mais uma pessoa.'
              : faltam > 0
                ? faltam === 1
                  ? 'Falta 1 palavra para começar.'
                  : `Faltam ${faltam} palavras para começar.`
                : eu?.anfitriao
                  ? 'Todos prontos.'
                  : `Todos prontos. ${anfitriao?.nome ?? SEM_NOME} já pode começar.`}
          </p>
        </div>
      </Conteudo>
    </Tela>
  );
}

function PalavraSecreta({ sala }: { sala: SalaRecebida }) {
  const [trocando, setTrocando] = useState(false);
  const [texto, setTexto] = useState('');
  const [sorteando, setSorteando] = useState(false);
  const entregar = useAcao(sala.codigo, (palavra: string) =>
    api.entregarPalavra(sala.codigo, palavra),
  );
  const enviar = async () => {
    if (texto.length < sala.tamanho) {
      toast(`A palavra precisa ter ${sala.tamanho} letras.`, { id: 'sala' });
      return;
    }
    try {
      await entregar.tentar(texto);
      setTrocando(false);
      setTexto('');
      toast.dismiss('sala');
    } catch (e) {
      toast.error((e as Error).message, { id: 'sala' });
    }
  };
  const sortear = async () => {
    setSorteando(true);
    try {
      setTexto((await api.sugerirPalavra(sala.codigo)).palavra);
    } catch (e) {
      toast.error((e as Error).message, { id: 'sala' });
    } finally {
      setSorteando(false);
    }
  };

  if (sala.minhaPalavra && !trocando)
    return (
      <section className="flex items-center justify-between gap-3">
        <div>
          <h2>Sua palavra secreta</h2>
          <p className="font-heading text-2xl">{sala.minhaPalavra}</p>
        </div>
        <Button variant="outline" onClick={() => setTrocando(true)}>
          Trocar
        </Button>
      </section>
    );
  return (
    <section className="@container grid gap-2.5">
      <div>
        <h2>Sua palavra secreta</h2>
        <p className="text-muted-foreground">
          {sala.tamanho} letras. Só você vê, até a rodada acabar.
        </p>
      </div>
      <div className="flex items-center gap-2.5">
        <CampoDePalavra
          valor={texto}
          tamanho={sala.tamanho}
          aoMudar={setTexto}
          aoEnviar={() => void enviar()}
        />
        <Button
          variant="outline"
          size="icon"
          className="size-12"
          aria-label="Sortear uma palavra"
          disabled={sorteando}
          onClick={() => void sortear()}
        >
          <Dices />
        </Button>
      </div>
      <Button
        disabled={entregar.pendente}
        variant={texto.length === sala.tamanho ? 'default' : 'outline'}
        onClick={() => void enviar()}
      >
        Entregar palavra
      </Button>
    </section>
  );
}

function EmRodada({
  sala,
  rodada,
}: {
  sala: SalaRecebida;
  rodada: RodadaAberta;
}) {
  const agora = useAgora(sala.adiantoMs);
  const espera = Date.parse(rodada.comecaEm) - agora;
  const [ultima] = sala.encerradas;
  if (espera > 0 && ultima)
    return (
      <Tela>
        <Topo titulo={`Fim da rodada ${ultima.ordem}`} />
        <Conteudo>
          <ResultadoDaRodada rodada={ultima} />
          <p className="mt-auto text-center font-heading text-lg" role="timer">
            Rodada {rodada.ordem} de {rodada.total} em{' '}
            {Math.ceil(espera / 1000)}
          </p>
        </Conteudo>
      </Tela>
    );

  const falta = Date.parse(rodada.prazo) - agora;
  const topo = (
    <Topo titulo={`Rodada ${rodada.ordem} de ${rodada.total}`}>
      <span
        role="timer"
        aria-label="Tempo que falta"
        className={cn(
          'font-heading text-lg tabular-nums',
          falta < 30_000 && 'text-destructive',
        )}
      >
        {relogio(falta)}
      </span>
      <BotaoSair codigo={sala.codigo} />
    </Topo>
  );
  return (
    <Tela>
      {topo}
      {rodada.souDono ? (
        <Assistir sala={sala} rodada={rodada} />
      ) : (
        <Palpitar key={rodada.ordem} sala={sala} rodada={rodada} />
      )}
    </Tela>
  );
}

const andamento = (j: RodadaAberta['jogadores'][number]) =>
  j.resultado === 'GANHOU'
    ? 'acertou'
    : j.resultado === 'PERDEU'
      ? 'não acertou'
      : `${j.palpites}/6`;

/** O último palpite já traz a rodada seguinte: aí, quem acertou ganhou pontos. */
function acertei(antes: Sala, depois: Sala, ordem: number) {
  const pontos = (s: Sala) =>
    s.participantes.find((p) => p.id === s.euId)?.pontos ?? 0;
  return depois.rodada?.ordem === ordem
    ? depois.rodada.jogadores.some(
        (j) => j.id === depois.euId && j.resultado === 'GANHOU',
      )
    : pontos(depois) > pontos(antes);
}

function Palpitar({
  sala,
  rodada,
}: {
  sala: SalaRecebida;
  rodada: RodadaAberta;
}) {
  const dono = rodada.dono ?? SEM_NOME;
  const eu = rodada.jogadores.find((j) => j.id === sala.euId);
  const outros = rodada.jogadores.filter((j) => j.id !== sala.euId);
  const palpite = useAcao(
    sala.codigo,
    async (numero: number, palavra: string) => {
      const nova = await api.palpitarNaSala(
        sala.codigo,
        rodada.ordem,
        numero,
        palavra,
      );
      if (acertei(sala, nova, rodada.ordem)) vibrar('acerto');
      return nova;
    },
  );
  const jogando = eu?.resultado === 'JOGANDO';
  return (
    <>
      <div className="grid shrink-0 gap-2 px-4 pb-2">
        <div className="flex items-center gap-2.5">
          <Avatar nome={dono} />
          <span className="truncate">
            <span className="max-[350px]:sr-only">Palavra de</span> {dono}
          </span>
          <ul className="ml-auto flex max-w-[60%] shrink-0 gap-3 overflow-x-auto text-sm whitespace-nowrap text-muted-foreground">
            {outros.map((j) => (
              <li
                key={j.id}
                className={cn(j.resultado === 'GANHOU' && 'text-sucesso')}
              >
                {j.nome} {andamento(j)}
              </li>
            ))}
          </ul>
        </div>
        <Dicas dicas={rodada.dicas} autor={dono} />
      </div>
      {jogando ? (
        <Jogo
          palpites={rodada.meusPalpites}
          tamanho={sala.tamanho}
          aoEnviar={palpite.tentar}
        />
      ) : (
        <Conteudo className="justify-center text-center">
          <Tabuleiro
            palpites={rodada.meusPalpites}
            tamanho={sala.tamanho}
            maximo={46}
          />
          <div role="status">
            <h2 className="text-3xl">
              {eu?.resultado === 'GANHOU'
                ? `Acertou em ${rodada.meusPalpites.length}!`
                : 'Não foi dessa vez'}
            </h2>
            <p className="mt-1 text-muted-foreground">
              Esperando os outros terminarem.
            </p>
          </div>
        </Conteudo>
      )}
    </>
  );
}

function Dicas({
  dicas,
  autor,
}: {
  dicas: RodadaAberta['dicas'];
  autor: string;
}) {
  const fim = useRef<HTMLLIElement>(null);
  const quantas = dicas.length;
  useEffect(() => {
    fim.current?.scrollIntoView({ block: 'nearest' });
  }, [quantas]);
  if (quantas === 0) return null;
  return (
    <ul
      aria-live="polite"
      className="max-h-18 overflow-y-auto rounded-[14px] border-2 bg-card px-3.5 py-2 text-[15px]"
    >
      {dicas.map((d, i) => (
        <li
          key={d.id}
          ref={i === quantas - 1 ? fim : undefined}
          className="wrap-anywhere"
        >
          <b>{autor}:</b> {d.texto}
        </li>
      ))}
    </ul>
  );
}

function Assistir({
  sala,
  rodada,
}: {
  sala: SalaRecebida;
  rodada: RodadaAberta;
}) {
  const [texto, setTexto] = useState('');
  const dica = useAcao(sala.codigo, (t: string) =>
    api.darDica(sala.codigo, rodada.ordem, t),
  );
  const enviar = async () => {
    try {
      await dica.tentar(texto);
      setTexto('');
      toast.dismiss('sala');
    } catch (e) {
      toast.error((e as Error).message, { id: 'sala' });
    }
  };
  return (
    <>
      <Conteudo>
        <Faixa>
          <h2 className="flex items-center gap-2.5">
            <Eye className="shrink-0" /> A palavra é sua: {rodada.resposta}
          </h2>
          <p className="mt-1.5 opacity-80">
            Nesta rodada você assiste e pode mandar dicas.
          </p>
        </Faixa>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-5">
          {rodada.jogadores.map((j) => (
            <li
              key={j.id}
              className="grid content-start justify-items-start gap-2"
            >
              <div className="flex max-w-full items-center gap-2.5">
                <Avatar nome={j.nome} />
                <div className="min-w-0 leading-tight">
                  <p className="truncate">{j.nome}</p>
                  <p
                    className={cn(
                      'text-sm',
                      j.resultado === 'GANHOU'
                        ? 'text-sucesso'
                        : 'text-muted-foreground',
                    )}
                  >
                    {j.resultado === 'GANHOU'
                      ? `acertou em ${j.palpites}`
                      : j.resultado === 'PERDEU'
                        ? 'não acertou'
                        : j.palpites === 0
                          ? 'pensando'
                          : `${j.palpites} de 6`}
                  </p>
                </div>
              </div>
              <Tabuleiro
                palpites={j.tabuleiro ?? []}
                tamanho={sala.tamanho}
                maximo={30}
                largura="min(50vw, 224px) - 26px"
              />
            </li>
          ))}
        </ul>
      </Conteudo>
      <div className="grid shrink-0 gap-2.5 px-5 pb-5">
        <Dicas dicas={rodada.dicas} autor="Você" />
        <form
          className="flex gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            void enviar();
          }}
        >
          <Input
            aria-label="Dica"
            placeholder="Mande uma dica"
            autoComplete="off"
            maxLength={80}
            required
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          <Button type="submit" disabled={dica.pendente}>
            Enviar
          </Button>
        </form>
      </div>
    </>
  );
}

function ResultadoDaRodada({ rodada }: { rodada: RodadaEncerrada }) {
  return (
    <>
      <Faixa>
        <p className="opacity-80">A palavra de {rodada.dono ?? SEM_NOME} era</p>
        <p className="font-heading text-4xl leading-tight">{rodada.palavra}</p>
      </Faixa>
      <ul className="divide-y">
        {rodada.jogadores.map((j, i) => (
          <li key={i} className="flex min-h-14 items-center gap-3">
            <Avatar nome={j.nome ?? SEM_NOME} />
            <div className="min-w-0 leading-tight">
              <p className="truncate">{j.nome ?? SEM_NOME}</p>
              <p className="text-sm text-muted-foreground">
                {j.acertou ? `acertou em ${j.palpites}` : 'não acertou'}
              </p>
            </div>
            <b className="ml-auto font-heading text-xl">+{j.pontos}</b>
          </li>
        ))}
      </ul>
    </>
  );
}

function Placar({
  sala,
  aoSeguir,
}: {
  sala: SalaRecebida;
  aoSeguir: () => void;
}) {
  const sair = useSair(sala.codigo);
  const deNovo = useAcao(sala.codigo, () => api.jogarDeNovo(sala.codigo));
  const ordem = [...sala.participantes].sort((a, b) => b.pontos - a.pontos);
  const maximo = ordem[0]?.pontos ?? 0;
  const primeiros = ordem.filter((p) => p.pontos === maximo);
  const rodadas = sala.encerradas.length;
  const [vencedor] = primeiros;
  return (
    <Tela>
      <Topo titulo="Fim de partida" />
      <Conteudo>
        <Faixa className="grid justify-items-start gap-1">
          {maximo > 0 && (
            <div className="mb-1.5 flex -space-x-3">
              {primeiros.map((p) => (
                <Avatar key={p.id} nome={p.nome} className="size-16 text-3xl" />
              ))}
            </div>
          )}
          <h2 className="text-3xl">
            {maximo === 0
              ? 'Ninguém pontuou'
              : primeiros.length > 1
                ? 'Deu empate!'
                : vencedor.id === sala.euId
                  ? 'Você venceu!'
                  : `${vencedor.nome} venceu!`}
          </h2>
          {maximo > 0 && (
            <p className="opacity-80">
              {maximo} pontos em {rodadas}{' '}
              {rodadas === 1 ? 'rodada' : 'rodadas'}
            </p>
          )}
        </Faixa>
        <ol className="divide-y">
          {ordem.map((p) => (
            <li key={p.id} className="flex min-h-14 items-center gap-3">
              <b className="w-6 font-heading text-xl">
                {ordem.findIndex((x) => x.pontos === p.pontos) + 1}º
              </b>
              <Avatar nome={p.nome} />
              <span className="truncate">
                {p.nome}
                {p.id === sala.euId && ' (você)'}
                {!p.naSala && (
                  <span className="text-sm text-muted-foreground"> saiu</span>
                )}
              </span>
              <b className="ml-auto font-heading text-xl">{p.pontos}</b>
            </li>
          ))}
        </ol>
        {rodadas > 0 && (
          <section className="grid gap-2">
            <h2>As palavras da partida</h2>
            <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1">
              {[...sala.encerradas].reverse().map((r) => (
                <div key={r.ordem} className="contents">
                  <dt className="font-heading">{r.palavra}</dt>
                  <dd className="text-sm text-muted-foreground">
                    de {r.dono ?? SEM_NOME}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        <div className="mt-auto grid gap-2.5">
          <Button
            disabled={deNovo.pendente}
            onClick={() =>
              void deNovo
                .tentar()
                .then(aoSeguir)
                .catch((e: Error) => toast.error(e.message))
            }
          >
            Jogar de novo com a turma
          </Button>
          <Button variant="ghost" onClick={sair}>
            Sair da sala
          </Button>
        </div>
      </Conteudo>
    </Tela>
  );
}
