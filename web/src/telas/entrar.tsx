import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Nome, Simbolo } from '@/componentes/marca';
import { Tela } from '@/componentes/tela';
import { api } from '@/lib/api';
import { useInicio, useTrocarConta } from '@/lib/consultas';

export function Entrar() {
  const [nome, setNome] = useState('');
  const { pathname } = useLocation();
  const { data: inicio } = useInicio();
  const trocarConta = useTrocarConta();
  const entrar = useMutation({
    mutationFn: () => api.entrarComNome(nome),
    onSuccess: trocarConta,
    onError: (e) => toast.error(e.message),
  });
  const sala = /^\/sala\/([^/]+)/.exec(pathname)?.[1];

  return (
    <Tela>
      <main className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 pt-[min(4rem,8vh)] pb-5">
        <Simbolo largura={132} />
        <h1>
          <Nome largura={236} />
        </h1>
        <p className="max-w-75 text-lg text-muted-foreground">
          {sala
            ? `Chamaram você para a sala ${sala.toUpperCase()}. Entre para jogar.`
            : 'Descubra a palavra secreta, sozinho ou com quem você gosta.'}
        </p>
        <div className="mt-auto grid gap-3 pt-6">
          {inicio?.google && (
            <>
              <Button asChild>
                <a href={api.enderecoDoGoogle(pathname)}>Entrar com Google</a>
              </Button>
              <div className="flex items-center gap-3 text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
                ou só com um nome
              </div>
            </>
          )}
          <form
            className="flex gap-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              entrar.mutate();
            }}
          >
            <Input
              aria-label="Seu nome"
              placeholder="Seu nome"
              autoComplete="given-name"
              maxLength={20}
              required
              minLength={2}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
            <Button
              type="submit"
              variant={inicio?.google ? 'outline' : 'default'}
              disabled={entrar.isPending}
            >
              Entrar
            </Button>
          </form>
          <p className="text-sm text-muted-foreground">
            Só com o nome, o histórico fica neste aparelho. Ao entrar, você
            aceita os{' '}
            <Link className="underline" to="/termos">
              termos
            </Link>{' '}
            e a{' '}
            <Link className="underline" to="/privacidade">
              privacidade
            </Link>
            .
          </p>
        </div>
      </main>
    </Tela>
  );
}
