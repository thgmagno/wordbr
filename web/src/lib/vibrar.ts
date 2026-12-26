const CHAVE = 'vibrar';

/** O Safari do iPhone não oferece vibração aos sites. */
export const podeVibrar = 'vibrate' in navigator;

const TOQUES = {
  tecla: 10,
  recusa: [40, 60, 40],
  acerto: [30, 50, 30, 50, 90],
};

export function vibracaoLigada() {
  try {
    return localStorage.getItem(CHAVE) !== 'nao';
  } catch {
    // Sem acesso ao armazenamento, vale o padrão.
    return true;
  }
}

export function ligarVibracao(ligada: boolean) {
  try {
    localStorage.setItem(CHAVE, ligada ? 'sim' : 'nao');
  } catch {
    // A escolha só não fica guardada.
  }
}

export function vibrar(toque: keyof typeof TOQUES) {
  if (podeVibrar && vibracaoLigada()) navigator.vibrate(TOQUES[toque]);
}
