import { NestFactory } from '@nestjs/core';
import { NodeAdapter } from '@nestjs/platform-node';
import { AppModule } from './app.module.js';
import { configurarApp } from './configurar-app.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, new NodeAdapter());
  configurarApp(app);
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}

// Sem `await`: a Vercel espera este arquivo terminar de carregar, mas nunca
// avisa que o `listen` abriu. Com `await`, toda chamada ficaria sem resposta.
bootstrap().catch((erro: unknown) => {
  console.error(erro);
  process.exit(1);
});
