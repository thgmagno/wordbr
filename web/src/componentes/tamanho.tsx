import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { Tamanho } from '@/lib/api';

export function EscolherTamanho({
  valor,
  aoMudar,
}: {
  valor: Tamanho;
  aoMudar: (t: Tamanho) => void;
}) {
  return (
    <ToggleGroup
      type="single"
      value={String(valor)}
      onValueChange={(v) => v && aoMudar(Number(v) as Tamanho)}
      spacing={0}
      aria-label="Tamanho da palavra"
      className="grid w-full grid-cols-3 rounded-[14px] bg-tecla p-1"
    >
      {([4, 5, 6] as const).map((t) => (
        <ToggleGroupItem
          key={t}
          value={String(t)}
          className="h-11 rounded-[11px]! font-heading text-[17px] text-muted-foreground data-[state=on]:bg-card data-[state=on]:text-foreground"
        >
          {t} letras
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
