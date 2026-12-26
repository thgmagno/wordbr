import type { NestNodeApplication } from '@nestjs/platform-node';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import type { VistaDaSala } from '../src/salas/vista.js';
import { Aparelho, subirApp } from './apoio.js';

describe('salas', () => {
  let app: NestNodeApplication;
  let prisma: PrismaService;
  let ana: Aparelho, bruno: Aparelho, clara: Aparelho;
  let codigo: string;
  const palavras = { Ana: 'navio', Bruno: 'pedra', Clara: 'festa' };

  beforeAll(async () => ({ app, prisma } = await subirApp()));
  afterAll(() => app.close());
  beforeEach(async () => {
    [ana, bruno, clara] = await Promise.all(
      Object.keys(palavras).map((n) => new Aparelho(app).entrar(n)),
    );
    codigo = (await ana.chamar('POST', '/salas', { tamanho: 5 })).json.codigo;
    await bruno.chamar('POST', `/salas/${codigo.toLowerCase()}/entrada`);
    await clara.chamar('POST', `/salas/${codigo}/entrada`);
  });

  const url = (resto = '') => `/salas/${codigo}${resto}`;
  const ver = async (a: Aparelho): Promise<VistaDaSala> =>
    (await a.chamar('GET', url())).json;
  const comecar = async () => {
    await Promise.all(
      [ana, bruno, clara].map((a, i) =>
        a.chamar('PUT', url('/palavra'), {
          palavra: Object.values(palavras)[i],
        }),
      ),
    );
    return ana.chamar('POST', url('/inicio'));
  };
  /** Adianta o intervalo entre as rodadas. */
  const semIntervalo = () =>
    prisma.rodada.updateMany({
      where: { sala: { codigo }, encerradaEm: null, comecaEm: { not: null } },
      data: { comecaEm: new Date(Date.now() - 1000) },
    });
  const vencerPrazo = () =>
    prisma.rodada.updateMany({
      where: { sala: { codigo }, encerradaEm: null, prazo: { not: null } },
      data: { prazo: new Date(Date.now() - 1000) },
    });
  /** Quem é o dono da rodada, a palavra dele e os outros dois. */
  const papeis = async () => {
    const todos = { Ana: ana, Bruno: bruno, Clara: clara };
    const { rodada } = await ver(ana);
    const nome = rodada!.dono as keyof typeof todos;
    const outros = Object.entries(todos)
      .filter(([n]) => n !== nome)
      .map(([, a]) => a);
    return {
      dono: todos[nome],
      resposta: palavras[nome],
      outros,
      ordem: rodada!.ordem,
    };
  };
  const palpite = (
    a: Aparelho,
    ordem: number,
    numero: number,
    palavra: string,
  ) => a.chamar('POST', url('/palpites'), { ordem, numero, palavra });

  it('só participantes veem a sala e mandam palavra', async () => {
    const fora = await new Aparelho(app).entrar('Fora');
    expect((await fora.chamar('GET', url())).status).toBe(404);
    expect(
      (await fora.chamar('PUT', url('/palavra'), { palavra: 'garfo' })).status,
    ).toBe(404);
    const { canal } = await ver(ana);
    const corpo = { conexao: '1.2', canal };
    expect((await fora.chamar('POST', '/salas/canal', corpo)).status).toBe(403);
    expect((await ana.chamar('POST', '/salas/canal', corpo)).status).toBe(200);
  });

  it('a palavra precisa valer, e os outros só sabem que ela foi entregue', async () => {
    const mandar = (palavra: string) =>
      ana.chamar('PUT', url('/palavra'), { palavra });
    expect((await mandar('xxxxx')).status).toBe(400);
    expect((await mandar('casa')).status).toBe(400);
    expect((await mandar('navio')).json.minhaPalavra).toBe('navio');
    const r = await bruno.chamar('GET', url());
    expect(r.texto).not.toContain('navio');
    expect(r.json.participantes[0]).toMatchObject({
      nome: 'Ana',
      entregou: true,
    });
  });

  it('só o anfitrião começa, e só com todas as palavras', async () => {
    expect((await bruno.chamar('POST', url('/inicio'))).status).toBe(403);
    expect((await ana.chamar('POST', url('/inicio'))).status).toBe(409);
    const [r1, r2] = [
      await comecar(),
      await ana.chamar('POST', url('/inicio')),
    ];
    expect([r1.status, r2.status]).toEqual([200, 200]);
    expect(await prisma.rodada.count({ where: { sala: { codigo } } })).toBe(3);
  });

  it('durante a rodada, resposta e palpites alheios não vazam', async () => {
    await comecar();
    const { dono, resposta, outros, ordem } = await papeis();
    const [a, b] = outros;
    await palpite(a, ordem, 0, 'grito');
    const deB = await b.chamar('GET', url());
    expect(deB.texto).not.toContain('grito');
    const rodadaDeB = JSON.stringify(deB.json.rodada);
    expect(rodadaDeB).not.toContain(resposta);
    // Quem já acertou também não vê os palpites dos outros.
    const venceu = await palpite(b, ordem, 0, resposta);
    expect(venceu.texto).not.toContain('grito');
    const doDono = await ver(dono);
    expect(doDono.rodada!.resposta).toBe(resposta);
    expect(JSON.stringify(doDono.rodada!.jogadores)).toContain('grito');
    // A palavra de quem ainda não teve a vez não aparece para ninguém além dele.
    for (const [nome, palavra] of Object.entries(palavras)) {
      const alheio = nome === 'Ana' ? bruno : ana;
      if (palavra !== resposta)
        expect((await alheio.chamar('GET', url())).texto).not.toContain(
          palavra,
        );
    }
    // Nem na exportação dos dados.
    expect((await a.chamar('GET', '/eu/dados')).texto).not.toContain(resposta);
  });

  it('o dono assiste, manda dicas e não pode entregar a palavra', async () => {
    await comecar();
    const { dono, resposta, outros, ordem } = await papeis();
    expect((await palpite(dono, ordem, 0, resposta)).status).toBe(403);
    const dica = (a: Aparelho, texto: string) =>
      a.chamar('POST', url('/dicas'), { ordem, texto });
    expect((await dica(outros[0], 'oi')).status).toBe(403);
    expect((await dica(dono, 'é dica boa')).status).toBe(200);
    const disfarcada = resposta.toUpperCase().split('').join('-');
    expect((await dica(dono, disfarcada)).status).toBe(400);
    expect((await ver(outros[0])).rodada!.dicas).toHaveLength(1);
  });

  it('palpite repetido em paralelo conta uma vez', async () => {
    await comecar();
    const { outros, ordem } = await papeis();
    const rs = await Promise.all(
      Array.from({ length: 4 }, () => palpite(outros[0], ordem, 0, 'grito')),
    );
    expect(rs.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    expect((await ver(outros[0])).rodada!.meusPalpites).toHaveLength(1);
  });

  it('partida completa, com pontos, placar e outra em seguida', async () => {
    await comecar();
    for (let i = 1; i <= 3; i++) {
      await semIntervalo();
      const { resposta, outros, ordem } = await papeis();
      expect(ordem).toBe(i);
      await palpite(outros[0], ordem, 0, resposta);
      await palpite(outros[1], ordem, 0, 'grito');
      await palpite(outros[1], ordem, 1, resposta);
      if (i < 3) {
        // No intervalo a rodada seguinte ainda não aceita palpites.
        expect((await palpite(outros[0], i + 1, 0, 'grito')).status).toBe(409);
      }
    }
    const fim = await ver(bruno);
    expect(fim.estado).toBe('FIM');
    expect(fim.encerradas.map((r) => r.palavra).sort()).toEqual(
      Object.values(palavras).sort(),
    );
    const pontos = fim.participantes.map((p) => p.pontos);
    expect(pontos.reduce((x, y) => x + y, 0)).toBe(3 * (100 + 90));

    await Promise.all([
      ana.chamar('POST', url('/de-novo')),
      clara.chamar('POST', url('/de-novo')),
    ]);
    const nova = await ver(ana);
    expect(nova.estado).toBe('ESPERA');
    expect(nova.participantes.every((p) => !p.entregou && !p.pontos)).toBe(
      true,
    );
  });

  it('jogador ausente não trava: o prazo encerra a rodada na próxima chamada', async () => {
    await comecar();
    const { resposta, outros, ordem } = await papeis();
    await palpite(outros[0], ordem, 0, resposta);
    await vencerPrazo();
    // Um palpite fora do prazo é recusado, mas a rodada avança.
    expect((await palpite(outros[1], ordem, 0, resposta)).status).toBe(409);
    const vistas = await Promise.all([ana, bruno, clara].map(ver));
    for (const v of vistas) {
      expect(v.rodada!.ordem).toBe(ordem + 1);
      expect(v.encerradas).toHaveLength(1);
      expect(v.encerradas[0].palavra).toBe(resposta);
      expect(new Date(v.rodada!.comecaEm!) > new Date(v.agora)).toBe(true);
    }
  });

  it('sair passa a sala adiante, e quem saiu no meio pode voltar', async () => {
    await comecar();
    await ana.chamar('POST', url('/saida'));
    expect((await ana.chamar('GET', url())).status).toBe(404);
    let v = await ver(bruno);
    expect(v.participantes.find((p) => p.nome === 'Bruno')!.anfitriao).toBe(
      true,
    );
    expect((await ana.chamar('POST', url('/entrada'))).status).toBe(200);
    const novo = await new Aparelho(app).entrar('Nova');
    expect((await novo.chamar('POST', url('/entrada'))).status).toBe(409);
    await ana.chamar('POST', url('/saida'));
    await clara.chamar('POST', url('/saida'));
    v = await ver(bruno);
    expect(v.estado).toBe('FIM');
    await bruno.chamar('POST', url('/saida'));
    expect(await prisma.sala.count({ where: { codigo } })).toBe(0);
  });

  it('o anfitrião remove quem não responde', async () => {
    const v = await ver(ana);
    const id = v.participantes.find((p) => p.nome === 'Clara')!.id;
    const alvo = url(`/participantes/${id}`);
    expect((await bruno.chamar('DELETE', alvo)).status).toBe(403);
    expect((await ana.chamar('DELETE', alvo)).status).toBe(200);
    expect((await clara.chamar('GET', url())).status).toBe(404);
  });

  it('excluir a conta no meio da partida não quebra a sala', async () => {
    await comecar();
    const { dono, outros } = await papeis();
    expect((await dono.chamar('DELETE', '/eu')).status).toBe(204);
    const v = await ver(outros[0]);
    expect(v.rodada!.dono).toBeNull();
    expect(v.participantes).toHaveLength(2);
  });

  it('entrar em outra sala sai da anterior', async () => {
    const outra = (await ana.chamar('POST', '/salas', { tamanho: 4 })).json;
    expect((await ana.chamar('GET', url())).status).toBe(404);
    expect((await ana.chamar('GET', '/salas/atual')).json.codigo).toBe(
      outra.codigo,
    );
  });
});
