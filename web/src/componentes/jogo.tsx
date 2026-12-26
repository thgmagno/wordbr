import { Delete } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ErroApi, type Letra, type Palpite } from '@/lib/api';
import { cn } from '@/lib/utils';
import { vibrar } from '@/lib/vibrar';
import { semAcento, Tabuleiro } from './tabuleiro';

const FILEIRAS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const PESO: Record<Letra, number> = { fora: 1, perto: 2, certa: 3 };
const COR: Record<Letra, string> = {
  certa: 'bg-certa text-white',
  perto: 'bg-perto text-[#2b2350]',
  fora: 'bg-fora text-fora-texto dark:inset-ring dark:inset-ring-border',
};

/** Tabuleiro, teclado e envio: iguais no solo e entre amigos. */
export function Jogo({
  palpites,
  tamanho,
  reveladas,
  aoEnviar,
}: {
  palpites: Palpite[];
  tamanho: number;
  reveladas?: { posicao: number; letra: string }[];
  aoEnviar: (numero: number, palavra: string) => Promise<unknown>;
}) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);

  const digitar = (l: string) =>
    !enviando && setTexto((t) => (t.length < tamanho ? t + l : t));
  const apagar = () => !enviando && setTexto((t) => t.slice(0, -1));
  const enviar = async () => {
    if (enviando) return;
    if (texto.length < tamanho) {
      vibrar('recusa');
      toast(`A palavra precisa ter ${tamanho} letras.`, { id: 'jogo' });
      return;
    }
    setEnviando(true);
    try {
      await aoEnviar(palpites.length, texto);
      setTexto('');
      toast.dismiss('jogo');
    } catch (erro) {
      // A palavra continua na tela, para corrigir ou tentar de novo.
      vibrar('recusa');
      toast.error(erro instanceof ErroApi ? erro.message : 'Algo deu errado.', {
        id: 'jogo',
      });
    } finally {
      setEnviando(false);
    }
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        alvo.closest('input, textarea, [role=dialog], [role=alertdialog]')
      )
        return;
      if (e.key === 'Enter') {
        // Com um botão em foco, o Enter é dele.
        if (alvo.closest('button, a')) return;
        void enviar();
      } else if (e.key === 'Backspace') apagar();
      else if (/^\p{L}$/u.test(e.key)) digitar(semAcento(e.key));
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  const sabidas = new Map<string, Letra>();
  for (const p of palpites)
    p.letras.forEach((l, i) => {
      const letra = semAcento(p.palavra)[i];
      const antes = sabidas.get(letra);
      if (!antes || PESO[l] > PESO[antes]) sabidas.set(letra, l);
    });

  // `onPointerDown` sem foco: o Enter do teclado físico continua enviando.
  const semFoco = {
    onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
  };
  const estilo =
    'grid h-12.5 flex-1 touch-manipulation place-items-center rounded-[9px] bg-tecla font-heading text-lg uppercase outline-none select-none focus-visible:ring-3 focus-visible:ring-ring active:brightness-90 [@media(max-height:700px)]:h-11';

  return (
    <>
      <div className="@container-size min-h-0 flex-1 px-4">
        <Tabuleiro
          className="h-full"
          palpites={palpites}
          tamanho={tamanho}
          linhas={6}
          digitando={texto}
          reveladas={reveladas}
        />
      </div>
      <div className="grid shrink-0 gap-1.5 px-1.5 pb-4 [@media(max-height:700px)]:pb-2">
        {FILEIRAS.map((f, i) => (
          <div key={f} className="flex gap-1">
            {Array.from(f, (l) => (
              <button
                key={l}
                type="button"
                {...semFoco}
                onClick={() => {
                  vibrar('tecla');
                  digitar(l);
                }}
                className={cn(estilo, sabidas.has(l) && COR[sabidas.get(l)!])}
              >
                {l}
              </button>
            ))}
            {i === 2 && (
              <button
                type="button"
                aria-label="Apagar"
                {...semFoco}
                onClick={() => {
                  vibrar('tecla');
                  apagar();
                }}
                className={cn(estilo, 'flex-[1.6]')}
              >
                <Delete className="size-5.5" />
              </button>
            )}
          </div>
        ))}
        <Button
          {...semFoco}
          onClick={() => void enviar()}
          aria-disabled={enviando}
          className="mx-1 mt-1 [@media(max-height:700px)]:h-11.5"
        >
          {enviando ? 'Enviando…' : 'Enviar palpite'}
        </Button>
      </div>
    </>
  );
}
