import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { AuthenticationModule, google } from '@nestjs/authentication';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import {
  enderecoPublico,
  validarAmbiente,
  type Ambiente,
} from './config/ambiente.js';
import { ContaModule } from './conta/conta.module.js';
import { DIAS_SEM_USO } from './conta/conta.service.js';
import { DicionarioModule } from './dicionario/dicionario.module.js';
import { LimiteModule } from './limite/limite.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SalasModule } from './salas/salas.module.js';
import { SaudeController } from './saude/saude.controller.js';
import { SoloModule } from './solo/solo.module.js';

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
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Ambiente, true>) => ({
        // Longa, porque o convidado que perde a sessão perde o histórico.
        session: { absoluteTtl: '365d', idleTtl: `${DIAS_SEM_USO}d` },
        // Sempre configurado, para o login recusar com 404 quando não há chaves.
        oidc: {
          callbackUrl: `${enderecoPublico({
            APP_URL: config.get('APP_URL', { infer: true }),
            VERCEL_PROJECT_PRODUCTION_URL: config.get(
              'VERCEL_PROJECT_PRODUCTION_URL',
              { infer: true },
            ),
          })}/api/entrada/:provider/callback`,
          providers: (nome) => {
            const clientId = config.get('GOOGLE_CLIENT_ID', { infer: true });
            if (nome !== 'google' || !clientId) return undefined;
            return {
              ...google({
                clientId,
                clientSecret: config.get('GOOGLE_CLIENT_SECRET', {
                  infer: true,
                })!,
              }),
              // Sem o e-mail: o app não precisa dele.
              scopes: ['openid', 'profile'],
              authorizationParams: { prompt: 'select_account' },
            };
          },
        },
      }),
    }),
    LimiteModule,
    DicionarioModule,
    ContaModule,
    SoloModule,
    SalasModule,
  ],
  controllers: [SaudeController],
})
export class AppModule {}
