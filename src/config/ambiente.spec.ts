import { validarAmbiente } from './ambiente.js';

describe('validarAmbiente', () => {
  it('aceita um endereço do PostgreSQL', () => {
    const DATABASE_URL = 'postgresql://u:s@localhost:5432/b';
    expect(validarAmbiente({ DATABASE_URL })).toEqual({ DATABASE_URL });
  });

  it('recusa a falta da variável, citando o nome', () => {
    expect(() => validarAmbiente({})).toThrow('DATABASE_URL');
  });

  it('não mostra o valor inválido no erro', () => {
    expect(() =>
      validarAmbiente({ DATABASE_URL: 'mongodb://u:segredo@h/b' }),
    ).toThrow(/^(?!.*segredo).*DATABASE_URL.*$/);
  });
});
