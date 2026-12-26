import { avaliar, pontuar } from './avaliar.js';
import { normalizar } from './normalizar.js';

const resumo = (palpite: string, resposta: string) =>
  avaliar(palpite, resposta)
    .map((l) => ({ certa: 'C', perto: 'P', fora: '-' })[l])
    .join('');

describe('normalizar', () => {
  it.each([
    [' Ação ', 'acao'],
    ['LIMÃO', 'limao'],
    ['açúcar'.normalize('NFD'), 'acucar'],
  ])('%s vira %s', (de, para) => expect(normalizar(de)).toBe(para));
});

describe('avaliar', () => {
  it.each([
    ['garfo', 'garfo', 'CCCCC'],
    ['prato', 'garfo', '-PP-C'],
    // Só um "a" na resposta: a posição certa ganha, a outra não conta.
    ['arara', 'pedra', '---CC'],
    ['verde', 'festa', '-C---'],
    ['asase', 'sasas', 'PPPP-'],
    ['bolo', 'lobo', 'PCPC'],
  ])('%s contra %s: %s', (p, r, esperado) =>
    expect(resumo(p, r)).toBe(esperado),
  );
});

it('pontuar vai de 100 a 50', () => {
  expect([1, 6].map(pontuar)).toEqual([100, 50]);
});
