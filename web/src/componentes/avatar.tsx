import { cn } from '@/lib/utils';

const CORES = [
  '#ffb9a6',
  '#c9bcf5',
  '#f7d27c',
  '#a9dec6',
  '#a8d4f2',
  '#f3b6d6',
];

/** A cor vem do nome, para a pessoa ter sempre a mesma em todas as telas. */
export function Avatar({
  nome,
  className,
}: {
  nome: string;
  className?: string;
}) {
  let soma = 0;
  for (const letra of nome) soma = (soma * 31 + letra.codePointAt(0)!) % 9973;
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-full font-heading text-base text-[#2b2350]',
        className,
      )}
      style={{ background: CORES[soma % CORES.length] }}
    >
      {nome[0]?.toUpperCase()}
    </span>
  );
}
