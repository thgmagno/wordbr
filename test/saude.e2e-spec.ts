import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/configurar-app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('saúde', () => {
  let app: NestNodeApplication;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = modulo.createNestApplication<NestNodeApplication>(new NodeAdapter());
    configurarApp(app);
    await app.init();
  });

  afterAll(() => app.close());

  it('/health responde sem consultar o banco', async () => {
    const consulta = vi.spyOn(app.get(PrismaService), '$queryRaw');
    const r = await app.inject({ method: 'GET', url: '/health' });
    expect(r.statusCode).toBe(200);
    expect(consulta).not.toHaveBeenCalled();
    consulta.mockRestore();
  });

  it('/ready responde com o banco de pé', async () => {
    const r = await app.inject({ method: 'GET', url: '/ready' });
    expect(r.statusCode).toBe(200);
  });

  it('/ready avisa quando o banco falha, sem expor o erro', async () => {
    const consulta = vi
      .spyOn(app.get(PrismaService), '$queryRaw')
      .mockRejectedValueOnce(new Error('senha-secreta'));
    const r = await app.inject({ method: 'GET', url: '/ready' });
    expect(r.statusCode).toBe(503);
    expect(r.body).not.toContain('senha-secreta');
    consulta.mockRestore();
  });

  it('rota desconhecida da API devolve 404', async () => {
    const r = await app.inject({ method: 'GET', url: '/api/nada' });
    expect(r.statusCode).toBe(404);
  });
});
