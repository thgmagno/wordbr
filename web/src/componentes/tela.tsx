import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function Tela({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex h-full w-full max-w-md flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {children}
    </div>
  );
}

export function Topo({
  titulo,
  voltar = '/',
  aoVoltar,
  children,
}: {
  titulo: string;
  voltar?: string;
  aoVoltar?: () => void;
  children?: ReactNode;
}) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-1 pr-4 pl-1.5">
      <Button
        variant="ghost"
        size="icon"
        asChild={!aoVoltar}
        onClick={aoVoltar}
      >
        {aoVoltar ? (
          <ChevronLeft aria-label="Voltar" />
        ) : (
          <Link to={voltar} aria-label="Voltar">
            <ChevronLeft />
          </Link>
        )}
      </Button>
      <h1 className="truncate text-lg">{titulo}</h1>
      <div className="ml-auto flex shrink-0 items-center gap-2">{children}</div>
    </header>
  );
}

export function Conteudo({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <main
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pt-2 pb-5',
        className,
      )}
    >
      {children}
    </main>
  );
}

export const Faixa = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <section
    className={cn('rounded-[20px] bg-faixa p-5 text-faixa-texto', className)}
  >
    {children}
  </section>
);

export function Aviso({
  titulo,
  children,
}: {
  titulo: string;
  children?: ReactNode;
}) {
  return (
    <Tela>
      <Conteudo className="justify-center gap-4 text-center">
        <h1>{titulo}</h1>
        {children}
      </Conteudo>
    </Tela>
  );
}
