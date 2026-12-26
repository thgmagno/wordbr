import type { INestApplication } from '@nestjs/common';

/** Compartilhado entre a subida e os testes de ponta a ponta. */
export function configurarApp(app: INestApplication) {
  app.setGlobalPrefix('api', { exclude: ['health', 'ready'] });
}
