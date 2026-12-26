import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/configurar-app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export async function subirApp() {
  const modulo = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = modulo.createNestApplication<NestNodeApplication>(
    new NodeAdapter(),
  );
  configurarApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService) };
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Um aparelho: guarda o cookie da sessão entre as chamadas. */
export class Aparelho {
  cookie = '';
  constructor(private readonly app: NestNodeApplication) {}

  async chamar(method: Metodo, url: string, corpo?: object) {
    const r = await this.app.inject({
      method,
      url: `/api${url}`,
      headers: {
        cookie: this.cookie,
        // Cada aparelho em um endereço, para o limite por origem não misturar testes.
        'x-real-ip': this.ip,
        ...(corpo && { 'content-type': 'application/json' }),
      },
      ...(corpo && { payload: JSON.stringify(corpo) }),
    });
    const novo = [r.headers['set-cookie'] ?? []].flat().at(-1);
    if (novo) this.cookie = String(novo).split(';')[0];
    return {
      status: r.statusCode,
      texto: r.body,
      // oxlint-disable-next-line typescript/no-explicit-any
      json: (r.body ? JSON.parse(r.body) : null) as any,
    };
  }

  async entrar(nome: string) {
    const r = await this.chamar('POST', '/entrada/convidado', { nome });
    expect(r.status).toBe(204);
    return this;
  }

  private readonly ip = `teste-${Math.random()}`;
}
