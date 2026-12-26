import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, Navigate, Route, Routes, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Aviso } from './componentes/tela';
import { api } from './lib/api';
import { useEu } from './lib/consultas';
import { Conta } from './telas/conta';
import { Entrar } from './telas/entrar';
import { Inicio } from './telas/inicio';
import { PaginaSala } from './telas/sala';
import { PaginaSolo } from './telas/solo';
import { Privacidade, Termos } from './telas/textos';

const ERROS: Record<string, string> = {
  google: 'A entrada com Google não deu certo. Tente de novo.',
  'google-em-uso':
    'Essa conta Google já tem cadastro. Para usá-la, saia e entre com o Google.',
};

export function App() {
  const [busca, setBusca] = useSearchParams();
  const erro = busca.get('erro');
  useEffect(() => {
    if (!erro) return;
    toast.error(ERROS[erro] ?? 'Algo deu errado.', { id: 'entrada' });
    setBusca({}, { replace: true });
  }, [erro, setBusca]);

  return (
    <Routes>
      <Route path="/termos" element={<Termos />} />
      <Route path="/privacidade" element={<Privacidade />} />
      <Route path="*" element={<Privado />} />
    </Routes>
  );
}

function Privado() {
  const { data: eu, isPending, isError, refetch } = useEu();
  if (isPending) return null;
  if (isError)
    return (
      <Aviso titulo="Sem conexão">
        <p className="text-muted-foreground">
          O WordBR precisa de internet para jogar.
        </p>
        <Button onClick={() => void refetch()}>Tentar de novo</Button>
      </Aviso>
    );
  if (!eu) return <Entrar />;
  if (eu.aceitesPendentes.length > 0) return <NovosTermos />;
  return (
    <Routes>
      <Route path="/" element={<Inicio eu={eu} />} />
      <Route path="/solo/:tamanho" element={<PaginaSolo />} />
      <Route path="/sala/:codigo" element={<PaginaSala />} />
      <Route path="/conta" element={<Conta eu={eu} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function NovosTermos() {
  const cliente = useQueryClient();
  const aceitar = useMutation({
    mutationFn: api.aceitar,
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['eu'] }),
    onError: (e) => toast.error(e.message),
  });
  return (
    <Aviso titulo="Os termos mudaram">
      <p className="text-muted-foreground">
        Leia os{' '}
        <Link className="underline" to="/termos">
          termos
        </Link>{' '}
        e a{' '}
        <Link className="underline" to="/privacidade">
          privacidade
        </Link>{' '}
        para continuar jogando.
      </p>
      <Button disabled={aceitar.isPending} onClick={() => aceitar.mutate()}>
        Li e aceito
      </Button>
    </Aviso>
  );
}
