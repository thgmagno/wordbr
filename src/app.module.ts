import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { validarAmbiente } from './config/ambiente.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SaudeController } from './saude/saude.controller.js';

const UM_ANO = 31_536_000;

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validarAmbiente }),
    // A API serve o app na mesma origem. O caminho parte da raiz do projeto,
    // porque a Vercel executa o código de `src/` e o Node, o de `dist/`.
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'web/dist'),
      exclude: ['/api/{*rota}', '/assets/{*arquivo}'],
      serveStaticOptions: {
        cacheControl: false,
        setHeaders: (res, caminho) => {
          // O nome dos arquivos de `assets/` muda a cada versão, então a CDN
          // pode guardá-los. A página precisa ser sempre a atual.
          res.setHeader(
            'Cache-Control',
            caminho.includes('/assets/')
              ? `public, max-age=${UM_ANO}, s-maxage=${UM_ANO}, immutable`
              : 'no-cache',
          );
        },
      },
    }),
    PrismaModule,
  ],
  controllers: [SaudeController],
})
export class AppModule {}
