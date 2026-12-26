import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lightbulb } from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Jogo } from '@/componentes/jogo';
import { Tabuleiro } from '@/componentes/tabuleiro';
import { Aviso, Conteudo, Tela, Topo } from '@/componentes/tela';
import { api, ErroApi, type PartidaSolo, type Tamanho } from '@/lib/api';
import { cn } from '@/lib/utils';
import { vibrar } from '@/lib/vibrar';

export function PaginaSolo() {
  const tamanho = Number(useParams().tamanho);
  if (![4, 5, 6].includes(tamanho)) return <Navigate to="/" replace />;
  return <Solo key={tamanho} tamanho={tamanho as Tamanho} />;
}

function Solo({ tamanho }: { tamanho: Tamanho }) {
  const cliente = useQueryClient();
  const chave = ['solo', tamanho];
  const {
    data: partida,
    error,
    refetch,
  } = useQuery({
    queryKey: chave,
    queryFn: () => api.jogarSolo(tamanho),
    // A partida só muda por aqui: consultar de novo depois do fim abriria outra.
    staleTime: Infinity,
    gcTime: 0,
  });
  const guardar = (p: PartidaSolo) => {
    cliente.setQueryData(chave, p);
    if (p.resultado === 'GANHOU') vibrar('acerto');
    if (p.resultado !== 'JOGANDO')
      void cliente.invalidateQueries({ queryKey: ['estatisticas'] });
  };
  /** Outra aba andou com o jogo: busca como ele está. */
  const conferir = (erro: unknown) => {
    if (erro instanceof ErroApi && erro.status === 409) void refetch();
  };
  const revelar = useMutation({
    mutationFn: (p: PartidaSolo) => api.revelarLetra(p.id, p.reveladas.length),
    onSuccess: guardar,
    onError: (e) => {
      toast(e.message, { id: 'jogo' });
      conferir(e);
    },
  });

  if (error && !partida)
    return (
      <Aviso titulo="Não deu para abrir a partida">
        <p className="text-muted-foreground">{error.message}</p>
        <Button onClick={() => void refetch()}>Tentar de novo</Button>
        <Button variant="ghost" asChild>
          <Link to="/">Voltar ao início</Link>
        </Button>
      </Aviso>
    );
  const jogando = partida?.resultado === 'JOGANDO';
  return (
    <Tela>
      <Topo titulo={`Solo, ${tamanho} letras`}>
        {jogando && (
          <Button
            variant="outline"
            className="h-11 px-3.5 text-base"
            disabled={partida.podeRevelar === 0 || revelar.isPending}
            onClick={() => revelar.mutate(partida)}
          >
            <Lightbulb />
            <span>
              Revelar<span className="max-[350px]:sr-only"> letra</span> (
              {partida.podeRevelar})
            </span>
          </Button>
        )}
      </Topo>
      {partida &&
        (jogando ? (
          <Jogo
            palpites={partida.palpites}
            tamanho={tamanho}
            reveladas={partida.reveladas}
            aoEnviar={(numero, palavra) =>
              api
                .palpitarSolo(partida.id, numero, palavra)
                .then(guardar, (erro: unknown) => {
                  conferir(erro);
                  throw erro;
                })
            }
          />
        ) : (
          <Fim partida={partida} deNovo={() => void refetch()} />
        ))}
    </Tela>
  );
}

function Fim({
  partida,
  deNovo,
}: {
  partida: PartidaSolo;
  deNovo: () => void;
}) {
  const { data: n } = useQuery({
    queryKey: ['estatisticas'],
    queryFn: api.estatisticas,
  });
  const ganhou = partida.resultado === 'GANHOU';
  const vezes = partida.palpites.length;
  const maior = Math.max(1, ...(n?.acertos ?? []));
  return (
    <Conteudo className="gap-4.5">
      <Tabuleiro
        palpites={partida.palpites}
        tamanho={partida.tamanho}
        maximo={vezes > 4 ? 40 : 48}
      />
      <div role="status">
        <h2 className="text-3xl">
          {!ganhou
            ? 'Não foi dessa vez'
            : vezes === 1
              ? 'Acertou de primeira!'
              : `Acertou em ${vezes}!`}
        </h2>
        <p className="mt-1 text-muted-foreground">
          A palavra era <b className="text-foreground">{partida.resposta}</b>.
          {ganhou &&
            n &&
            n.sequencia > 1 &&
            ` Já são ${n.sequencia} vitórias seguidas.`}
        </p>
      </div>
      {n && n.vitorias > 0 && (
        <section className="grid gap-1.5">
          <h2>Seus acertos por tentativa</h2>
          {n.acertos.map((quantos, i) => (
            <div key={i} className="flex items-center gap-2.5 font-heading">
              <span className="w-3.5">{i + 1}</span>
              <span className="flex-1">
                <span
                  className={cn(
                    'flex h-6.5 items-center justify-end rounded-[7px] bg-tecla px-2 text-[15px]',
                    ganhou &&
                      i === vezes - 1 &&
                      'bg-primary text-primary-foreground',
                  )}
                  style={{ width: `${10 + (90 * quantos) / maior}%` }}
                >
                  {quantos}
                </span>
              </span>
            </div>
          ))}
        </section>
      )}
      <div className="mt-auto grid gap-2.5">
        <Button onClick={deNovo}>Jogar de novo</Button>
        <Button variant="ghost" asChild>
          <Link to="/">Voltar ao início</Link>
        </Button>
      </div>
    </Conteudo>
  );
}
