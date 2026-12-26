export type Letra = 'certa' | 'perto' | 'fora';

export const MAX_PALPITES = 6;

/**
 * Compara um palpite com a resposta, ambos já normalizados. Cada letra da
 * resposta só conta uma vez: primeiro para quem acertou a posição.
 */
export function avaliar(palpite: string, resposta: string): Letra[] {
  const letras: Letra[] = Array.from(palpite, () => 'fora');
  const sobras = new Map<string, number>();
  for (let i = 0; i < resposta.length; i++) {
    if (palpite[i] === resposta[i]) letras[i] = 'certa';
    else sobras.set(resposta[i], (sobras.get(resposta[i]) ?? 0) + 1);
  }
  for (let i = 0; i < palpite.length; i++) {
    const resta = sobras.get(palpite[i]) ?? 0;
    if (letras[i] === 'certa' || resta === 0) continue;
    letras[i] = 'perto';
    sobras.set(palpite[i], resta - 1);
  }
  return letras;
}

/** 100 pontos no primeiro palpite e 10 a menos a cada palpite seguinte. */
export function pontuar(palpites: number): number {
  return 110 - 10 * palpites;
}
