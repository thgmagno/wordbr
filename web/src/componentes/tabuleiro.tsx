import type { CSSProperties } from 'react';
import type { Letra, Palpite } from '@/lib/api';
import { cn } from '@/lib/utils';

const ESTILO: Record<Letra, string> = {
  certa: 'bg-certa text-white dobra',
  perto: 'bg-perto text-[#2b2350]',
  fora: 'bg-fora text-fora-texto dark:inset-ring dark:inset-ring-border',
};
const LEITURA: Record<Letra, string> = {
  certa: 'no lugar certo',
  perto: 'em outro lugar',
  fora: 'não tem',
};

export const semAcento = (t: string) =>
  t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const casa =
  'relative grid size-(--t) place-items-center rounded-[calc(var(--t)*.18)] font-heading text-[calc(var(--t)*.54)] leading-none uppercase';

/**
 * As casas crescem até `maximo` e encolhem para caber no espaço que sobrar.
 * Com `linhas`, completa o tabuleiro com linhas vazias.
 */
export function Tabuleiro({
  palpites,
  tamanho,
  linhas = palpites.length,
  digitando = '',
  reveladas = [],
  maximo = 56,
  largura = '100vw - 40px',
  className,
}: {
  palpites: Palpite[];
  tamanho: number;
  linhas?: number;
  digitando?: string;
  reveladas?: { posicao: number; letra: string }[];
  maximo?: number;
  /** Espaço disponível, quando o tabuleiro não preenche a área toda. */
  largura?: string;
  className?: string;
}) {
  const total = Math.max(linhas, palpites.length);
  const cheio = linhas > palpites.length || className?.includes('@container');
  return (
    <div
      className={cn('grid place-content-center', className)}
      style={
        {
          '--t': cheio
            ? `min(${maximo}px, (100cqw - ${tamanho * 6}px) / ${tamanho}, (100cqh - ${total * 6}px) / ${total})`
            : `min(${maximo}px, (${largura} - ${tamanho * 6}px) / ${tamanho})`,
        } as CSSProperties
      }
    >
      <div className="grid gap-1.5">
        {Array.from({ length: total }, (_, i) => {
          const p = palpites[i];
          const atual = i === palpites.length;
          return (
            <div
              key={i}
              className="flex gap-1.5"
              role="img"
              aria-label={
                p
                  ? `Palpite ${i + 1}: ${p.letras.map((l, j) => `${p.palavra[j]} ${LEITURA[l]}`).join(', ')}`
                  : `Linha ${i + 1} ${atual && digitando ? digitando : 'vazia'}`
              }
            >
              {Array.from({ length: tamanho }, (_, j) => {
                const letra = p
                  ? semAcento(p.palavra)[j]
                  : atual
                    ? digitando[j]
                    : undefined;
                const dica =
                  atual && !letra
                    ? reveladas.find((r) => r.posicao === j)?.letra
                    : undefined;
                return (
                  <span
                    key={j}
                    style={p && { animationDelay: `${j * 90}ms` }}
                    className={cn(
                      casa,
                      p
                        ? [ESTILO[p.letras[j]], 'virar']
                        : letra
                          ? 'inset-ring-2 inset-ring-foreground'
                          : 'inset-ring-2 inset-ring-casa',
                      dica && 'text-muted-foreground inset-ring-certa',
                    )}
                  >
                    {letra ?? dica}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Casas que recebem a digitação, com o teclado do próprio aparelho. */
export function CampoDePalavra({
  valor,
  tamanho,
  aoMudar,
  aoEnviar,
}: {
  valor: string;
  tamanho: number;
  aoMudar: (v: string) => void;
  aoEnviar: () => void;
}) {
  return (
    <div
      className="relative flex min-w-0 flex-1 gap-1.5 rounded-xl has-focus-visible:[&>span]:inset-ring-foreground"
      style={
        { '--t': `min(46px, (100cqw - 86px) / ${tamanho})` } as CSSProperties
      }
    >
      {Array.from({ length: tamanho }, (_, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            casa,
            'inset-ring-2',
            valor[i] ? 'inset-ring-foreground' : 'inset-ring-casa',
          )}
        >
          {valor[i]}
        </span>
      ))}
      <input
        aria-label="Sua palavra secreta"
        className="absolute inset-0 cursor-text text-base opacity-0"
        value={valor}
        maxLength={tamanho}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="send"
        onChange={(e) =>
          aoMudar(
            e.target.value
              .normalize('NFC')
              .toLowerCase()
              .replace(/[^\p{L}]/gu, '')
              .slice(0, tamanho),
          )
        }
        onKeyDown={(e) => e.key === 'Enter' && aoEnviar()}
      />
    </div>
  );
}
