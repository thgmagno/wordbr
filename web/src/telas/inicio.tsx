import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Avatar } from '@/componentes/avatar';
import { Nome, Simbolo } from '@/componentes/marca';
import { Regras } from '@/componentes/regras';
import { EscolherTamanho } from '@/componentes/tamanho';
import { Conteudo, Faixa, Tela } from '@/componentes/tela';
import { api, type Eu, type Tamanho } from '@/lib/api';

export function Inicio({ eu }: { eu: Eu }) {
  const navegar = useNavigate();
  const [codigo, setCodigo] = useState('');
  const [tamanho, setTamanho] = useState<Tamanho>(5);
  const { data: atual } = useQuery({
    queryKey: ['sala-atual'],
    queryFn: api.salaAtual,
    staleTime: 0,
  });
  const { data: numeros } = useQuery({
    queryKey: ['estatisticas'],
    queryFn: api.estatisticas,
  });

  return (
    <Tela>
      <header className="flex h-14 shrink-0 items-center gap-2.5 px-4">
        <Simbolo largura={32} />
        <h1>
          <Nome largura={96} />
        </h1>
        <div className="ml-auto flex items-center gap-1">
          <Regras />
          <Link
            to="/conta"
            aria-label={`Sua conta: ${eu.nome}`}
            className="grid size-11 place-items-center rounded-full"
          >
            <Avatar nome={eu.nome} />
          </Link>
        </div>
      </header>
      <Conteudo className="justify-center-safe gap-9 pb-8">
        <Faixa className="grid gap-3.5">
          <div>
            <h2 className="text-3xl">Jogar com amigos</h2>
            <p className="mt-1.5 opacity-80">
              Cada um entrega uma palavra em segredo. Os outros tentam
              descobrir.
            </p>
          </div>
          {atual?.codigo && (
            <Button asChild>
              <Link to={`/sala/${atual.codigo}`}>
                Voltar para a sala {atual.codigo}
              </Link>
            </Button>
          )}
          <CriarSala destaque={!atual?.codigo} />
          <form
            className="flex gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              void navegar(`/sala/${codigo.trim().toUpperCase()}`);
            }}
          >
            <Input
              aria-label="Código da sala"
              placeholder="Código da sala"
              className="border-current/40 bg-transparent focus-visible:border-current focus-visible:ring-current/40 uppercase placeholder:text-current placeholder:normal-case placeholder:opacity-80"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              pattern="\s*[A-Za-z0-9]{5}\s*"
              title="São 5 letras e números"
              maxLength={7}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
            />
            <Button
              type="submit"
              variant="ghost"
              className="border-current/40 hover:bg-current/10 hover:text-current dark:hover:bg-current/10"
            >
              Entrar
            </Button>
          </form>
        </Faixa>
        <section className="grid gap-3">
          <h2>Jogar sozinho</h2>
          <EscolherTamanho valor={tamanho} aoMudar={setTamanho} />
          <Button variant="outline" asChild>
            <Link to={`/solo/${tamanho}`}>Jogar</Link>
          </Button>
        </section>
        {numeros && numeros.jogadas > 0 && (
          <section className="grid gap-2.5">
            <h2>Suas partidas solo</h2>
            <dl className="grid grid-cols-3">
              {[
                [numeros.jogadas, 'jogadas'],
                [
                  `${Math.round((100 * numeros.vitorias) / numeros.jogadas)}%`,
                  'de vitórias',
                ],
                [numeros.sequencia, 'seguidas'],
              ].map(([valor, nome]) => (
                <div key={nome} className="flex flex-col-reverse">
                  <dt className="text-sm text-muted-foreground">{nome}</dt>
                  <dd className="font-heading text-[28px] leading-tight">
                    {valor}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </Conteudo>
    </Tela>
  );
}

function CriarSala({ destaque }: { destaque: boolean }) {
  const navegar = useNavigate();
  const cliente = useQueryClient();
  const [tamanho, setTamanho] = useState<Tamanho>(5);
  const criar = useMutation({
    mutationFn: () => api.criarSala(tamanho),
    onSuccess: (s) => {
      void cliente.invalidateQueries({ queryKey: ['sala-atual'] });
      void navegar(`/sala/${s.codigo}`);
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant={destaque ? 'default' : 'ghost'}
          className={
            destaque
              ? undefined
              : 'border-current/40 hover:bg-current/10 hover:text-current dark:hover:bg-current/10'
          }
        >
          {destaque ? 'Criar sala' : 'Criar outra sala'}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-xl">Criar sala</DialogTitle>
          <DialogDescription className="text-base">
            Quantas letras terão as palavras?
          </DialogDescription>
        </DialogHeader>
        <EscolherTamanho valor={tamanho} aoMudar={setTamanho} />
        <Button disabled={criar.isPending} onClick={() => criar.mutate()}>
          Criar sala
        </Button>
      </DialogContent>
    </Dialog>
  );
}
