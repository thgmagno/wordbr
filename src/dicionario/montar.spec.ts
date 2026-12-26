import { join } from 'node:path';
import { lerFontes } from './importar.js';
import { montarDicionario, type Entrada } from './montar.js';

describe('dicionário', () => {
  let d: Map<string, Entrada>;
  beforeAll(async () => {
    const fontes = await lerFontes(join(process.cwd(), 'data/dicionario'));
    d = new Map(montarDicionario(fontes).map((e) => [e.forma, e]));
  });

  it.each(['falou', 'casas', 'amigos', 'acao', 'limao', 'aviões', 'papeis'])(
    'aceita %s',
    (p) => {
      const forma = p.normalize('NFD').replace(/\p{M}/gu, '');
      expect(d.has(forma)).toBe(true);
    },
  );

  it('mostra a palavra com os acentos', () =>
    expect(d.get('acao')?.exibicao).toBe('ação'));

  it.each(['anal', 'xxxxx'])('recusa %s', (p) => expect(d.has(p)).toBe(false));

  it('sorteia só palavras comuns e sem nomes próprios', () => {
    expect(d.get('festa')?.sorteavel).toBe(true);
    for (const p of ['aaru', 'maria', 'casas', 'falou'])
      expect(d.get(p)?.sorteavel ?? false).toBe(false);
  });

  it.each([4, 5, 6])('tem opções para sortear com %i letras', (t) => {
    const n = [...d.values()].filter((e) => e.tamanho === t && e.sorteavel);
    expect(n.length).toBeGreaterThan(280);
  });
});
