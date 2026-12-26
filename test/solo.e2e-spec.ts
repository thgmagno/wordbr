import type { NestNodeApplication } from '@nestjs/platform-node';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { Aparelho, subirApp } from './apoio.js';

describe('solo', () => {
  let app: NestNodeApplication;
  let prisma: PrismaService;
  let a: Aparelho;

  /** Partida nova com resposta conhecida. */
  const partida = async (resposta: string) => {
    const { id } = (
      await a.chamar('POST', '/solo', { tamanho: resposta.length })
    ).json;
    await prisma.partidaSolo.update({ where: { id }, data: { resposta } });
    return id as string;
  };
  const palpitar = (id: string, numero: number, palavra: string) =>
    a.chamar('POST', `/solo/${id}/palpites`, { numero, palavra });

  beforeAll(async () => ({ app, prisma } = await subirApp()));
  beforeEach(async () => {
    a = await new Aparelho(app).entrar('Solo');
  });
  afterAll(() => app.close());

  it('a resposta não aparece em nenhuma chamada antes do fim', async () => {
    const id = await partida('garfo');
    const respostas = [
      await palpitar(id, 0, 'carta'),
      await palpitar(id, 1, 'PRATO'),
      await a.chamar('GET', `/solo/${id}`),
      await a.chamar('POST', '/solo', { tamanho: 5 }),
      await a.chamar('POST', `/solo/${id}/letras`, { numero: 0 }),
    ];
    for (const r of respostas) {
      expect(r.status).toBe(200);
      expect(r.texto).not.toMatch(/garfo/i);
      expect(r.json.resposta).toBeNull();
    }
    const fim = await palpitar(id, 2, 'garfo');
    expect(fim.json).toMatchObject({ resultado: 'GANHOU', resposta: 'garfo' });
  });

  it('acentos não contam e a palavra aparece como se escreve', async () => {
    const id = await partida('limão');
    const r = await palpitar(id, 0, 'limao');
    expect(r.json).toMatchObject({
      resultado: 'GANHOU',
      palpites: [{ palavra: 'limão' }],
    });
  });

  it('recusa o que não está no dicionário e o tamanho errado', async () => {
    const id = await partida('garfo');
    expect((await palpitar(id, 0, 'xxxxx')).status).toBe(400);
    expect((await palpitar(id, 0, 'casa')).status).toBe(400);
    expect((await a.chamar('GET', `/solo/${id}`)).json.palpites).toEqual([]);
  });

  it('envio repetido e em paralelo conta uma vez', async () => {
    const id = await partida('garfo');
    const rs = await Promise.all(
      Array.from({ length: 5 }, () => palpitar(id, 0, 'carta')),
    );
    expect(rs.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    const outros = await Promise.all([
      palpitar(id, 1, 'prato'),
      palpitar(id, 1, 'grito'),
    ]);
    expect(new Set(outros.map((r) => r.status))).toEqual(new Set([200, 409]));
    expect((await a.chamar('GET', `/solo/${id}`)).json.palpites).toHaveLength(
      2,
    );
  });

  it('criar em paralelo abre uma só partida', async () => {
    const rs = await Promise.all(
      Array.from({ length: 5 }, () =>
        a.chamar('POST', '/solo', { tamanho: 6 }),
      ),
    );
    expect(new Set(rs.map((r) => r.json.id)).size).toBe(1);
  });

  it('revela até 3 letras diferentes, nas posições certas', async () => {
    const id = await partida('garfo');
    const revelar = (numero: number) =>
      a.chamar('POST', `/solo/${id}/letras`, { numero });
    await Promise.all([revelar(0), revelar(0)]);
    await revelar(1);
    const r = await revelar(2);
    expect(r.json.podeRevelar).toBe(0);
    const { reveladas } = r.json as {
      reveladas: { posicao: number; letra: string }[];
    };
    expect(new Set(reveladas.map((x) => x.posicao)).size).toBe(3);
    for (const x of reveladas) expect('garfo'[x.posicao]).toBe(x.letra);
    expect((await revelar(3)).status).toBe(400);
  });

  it('seis erros perdem a partida e as estatísticas contam certo', async () => {
    await palpitar(await partida('garfo'), 0, 'garfo');
    const id = await partida('garfo');
    for (let i = 0; i < 6; i++) await palpitar(id, i, 'carta');
    expect((await a.chamar('GET', `/solo/${id}`)).json).toMatchObject({
      resultado: 'PERDEU',
      resposta: 'garfo',
    });
    expect((await palpitar(id, 6, 'garfo')).status).toBe(409);
    const terceira = await partida('garfo');
    await palpitar(terceira, 0, 'carta');
    await palpitar(terceira, 1, 'garfo');
    expect((await a.chamar('GET', '/solo/estatisticas')).json).toEqual({
      jogadas: 3,
      vitorias: 2,
      sequencia: 1,
      acertos: [1, 1, 0, 0, 0, 0],
    });
  });

  it('a partida de uma pessoa não existe para outra', async () => {
    const id = await partida('garfo');
    const b = await new Aparelho(app).entrar('Outra');
    expect((await b.chamar('GET', `/solo/${id}`)).status).toBe(404);
    const corpo = { numero: 0, palavra: 'garfo' };
    expect((await b.chamar('POST', `/solo/${id}/palpites`, corpo)).status).toBe(
      404,
    );
  });
});
