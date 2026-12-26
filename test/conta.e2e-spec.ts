import type { NestNodeApplication } from '@nestjs/platform-node';
import { GoogleResolver } from '../src/conta/google.resolver.js';
import { ContaService } from '../src/conta/conta.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import { Aparelho, subirApp } from './apoio.js';

describe('conta', () => {
  let app: NestNodeApplication;
  let prisma: PrismaService;
  const novo = (nome: string) => new Aparelho(app).entrar(nome);

  beforeAll(async () => ({ app, prisma } = await subirApp()));
  afterAll(() => app.close());

  it.each([
    ['GET', '/eu'],
    ['GET', '/eu/dados'],
    ['DELETE', '/eu'],
    ['POST', '/solo'],
    ['GET', '/solo/estatisticas'],
    ['POST', '/salas'],
    ['GET', '/salas/atual'],
    ['POST', '/salas/canal'],
  ] as const)('%s %s recusa quem não entrou', async (metodo, url) => {
    expect((await new Aparelho(app).chamar(metodo, url)).status).toBe(401);
  });

  it('convidado entra com um nome e a sessão é guardada só pelo hash', async () => {
    const a = await novo('  Ana   Lú ');
    expect((await a.chamar('GET', '/eu')).json).toEqual({
      nome: 'Ana Lú',
      convidado: true,
      aceitesPendentes: [],
    });
    const valor = a.cookie.split('=')[1];
    expect(await prisma.sessao.count({ where: { id: valor } })).toBe(0);
  });

  it.each(['', 'A', 'x'.repeat(21), '<b>oi</b>'])(
    'recusa o nome "%s"',
    async (nome) => {
      const r = await new Aparelho(app).chamar('POST', '/entrada/convidado', {
        nome,
      });
      expect(r.status).toBe(400);
    },
  );

  it('recusa mudança pedida por outro site', async () => {
    const r = await app.inject({
      method: 'POST',
      url: '/api/entrada/convidado',
      headers: {
        'sec-fetch-site': 'cross-site',
        'content-type': 'application/json',
      },
      payload: '{"nome":"Ana"}',
    });
    expect(r.statusCode).toBe(403);
  });

  it('versão nova dos termos bloqueia o jogo até o aceite', async () => {
    const a = await novo('Bia');
    const { pessoaId } = await prisma.sessao.findFirstOrThrow({
      orderBy: { criadaEm: 'desc' },
      where: { pessoa: { nome: 'Bia' } },
    });
    await prisma.aceite.deleteMany({
      where: { pessoaId, documento: 'TERMOS' },
    });
    expect((await a.chamar('GET', '/eu')).json.aceitesPendentes).toEqual([
      'TERMOS',
    ]);
    expect((await a.chamar('POST', '/solo', { tamanho: 5 })).status).toBe(403);
    expect((await a.chamar('POST', '/eu/aceites')).status).toBe(204);
    expect((await a.chamar('POST', '/solo', { tamanho: 5 })).status).toBe(200);
  });

  it('exporta tudo, menos a resposta do jogo aberto', async () => {
    const a = await novo('Caio');
    const { id } = (await a.chamar('POST', '/solo', { tamanho: 6 })).json;
    const { resposta } = await prisma.partidaSolo.findUniqueOrThrow({
      where: { id },
    });
    const r = await a.chamar('GET', '/eu/dados');
    expect(r.json.partidasSolo).toHaveLength(1);
    expect(r.json.aceites).toHaveLength(2);
    expect(r.texto).not.toContain(resposta);
  });

  it('excluir a conta apaga os dados e encerra a sessão', async () => {
    const a = await novo('Duda');
    const { id } = (await a.chamar('POST', '/solo', { tamanho: 4 })).json;
    await a.chamar('POST', '/salas', { tamanho: 4 });
    const cookie = a.cookie;
    expect((await a.chamar('DELETE', '/eu')).status).toBe(204);
    expect(await prisma.partidaSolo.count({ where: { id } })).toBe(0);
    expect(await prisma.pessoa.count({ where: { nome: 'Duda' } })).toBe(0);
    a.cookie = cookie;
    expect((await a.chamar('GET', '/eu')).status).toBe(401);
  });

  it('apaga convidado abandonado e mantém quem ainda usa', async () => {
    const velho = new Date(Date.now() - 100 * 86_400_000);
    const p = await prisma.pessoa.create({
      data: { nome: 'Antigo', criadaEm: velho },
    });
    const b = await novo('Presente');
    await prisma.pessoa.updateMany({
      where: { nome: 'Presente' },
      data: { criadaEm: velho },
    });
    await app.get(ContaService).limparConvidados();
    expect(await prisma.pessoa.count({ where: { id: p.id } })).toBe(0);
    expect((await b.chamar('GET', '/eu')).status).toBe(200);
  });

  describe('Google', () => {
    const perfil = (subject: string) => ({
      provider: 'google',
      subject,
      emailVerified: true,
      name: 'Eva Souza',
      claims: {},
    });
    const tokens = { accessToken: 'x' };

    it('a mesma conta volta para a mesma pessoa, mesmo em paralelo', async () => {
      const sub = `sub-${Date.now()}`;
      const r = app.get(GoogleResolver);
      const ids = await Promise.all(
        [1, 2, 3].map(() => r.resolveUser(perfil(sub), tokens, {})),
      );
      expect(new Set(ids.map((p) => p.id)).size).toBe(1);
      expect(ids[0]).toMatchObject({
        nome: 'Eva',
        convidado: false,
        aceitesPendentes: [],
      });
    });

    it('convidado liga a conta e mantém o histórico; conta em uso é recusada', async () => {
      const r = app.get(GoogleResolver);
      const [a, b] = await Promise.all(
        ['Fabi', 'Gil'].map((nome) => prisma.pessoa.create({ data: { nome } })),
      );
      const sub = `liga-${Date.now()}`;
      const ligada = await r.resolveUser(perfil(sub), tokens, {
        linkTo: { id: a.id },
      });
      expect(ligada).toMatchObject({ id: a.id, convidado: false });
      await expect(
        r.resolveUser(perfil(sub), tokens, { linkTo: { id: b.id } }),
      ).rejects.toThrow('já tem cadastro');
    });
  });

  it('sem as chaves do Google, a entrada responde 404', async () => {
    const a = new Aparelho(app);
    expect((await a.chamar('GET', '/inicio')).json).toEqual({
      google: false,
      tempoReal: null,
    });
    expect((await a.chamar('GET', '/entrada/google')).status).toBe(404);
  });
});
