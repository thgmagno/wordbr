import { CircleHelp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Tabuleiro } from './tabuleiro';

const EXEMPLO = {
  palavra: 'prato',
  letras: ['fora', 'perto', 'perto', 'fora', 'certa'] as const,
};

export function Regras() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Como jogar">
          <CircleHelp />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto text-base">
        <DialogHeader>
          <DialogTitle className="text-xl">Como jogar</DialogTitle>
          <DialogDescription className="text-base">
            Descubra a palavra secreta em até 6 palpites. Acentos não contam.
          </DialogDescription>
        </DialogHeader>
        <Tabuleiro
          palpites={[{ ...EXEMPLO, letras: [...EXEMPLO.letras] }]}
          tamanho={5}
          maximo={44}
        />
        <ul className="grid gap-1.5">
          <li>
            <b>Verde com o canto dobrado:</b> letra certa no lugar certo.
          </li>
          <li>
            <b>Amarelo:</b> a palavra tem essa letra, em outro lugar.
          </li>
          <li>
            <b>Cinza:</b> a palavra não tem essa letra.
          </li>
        </ul>
        <h2>Entre amigos</h2>
        <ul className="grid list-disc gap-1.5 pl-5">
          <li>Cada pessoa entrega uma palavra secreta.</li>
          <li>
            Em cada rodada, todos tentam descobrir a palavra de uma pessoa. Quem
            escolheu a palavra assiste e pode mandar dicas.
          </li>
          <li>
            Acertar de primeira vale 100 pontos. Cada palpite a mais tira 10.
          </li>
          <li>A rodada termina quando todos acabam ou depois de 5 minutos.</li>
        </ul>
      </DialogContent>
    </Dialog>
  );
}
