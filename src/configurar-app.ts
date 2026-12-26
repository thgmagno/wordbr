import {
  StandardSchemaValidationPipe,
  type INestApplication,
} from '@nestjs/common';

/** Compartilhado entre a subida e os testes de ponta a ponta. */
export function configurarApp(app: INestApplication) {
  app.useSecurityHeaders({
    contentSecurityPolicy: {
      directives: {
        'default-src': ["'self'"],
        'connect-src': ["'self'", 'https://*.pusher.com', 'wss://*.pusher.com'],
        'font-src': ["'self'"],
        'img-src': ["'self'", 'data:'],
        // Os componentes da interface escrevem estilos direto na página.
        'style-src': ["'self'", "'unsafe-inline'"],
      },
    },
  });
  app.enableCsrfProtection();
  app.use(
    (
      req: { url?: string },
      res: { setHeader(nome: string, valor: string): void },
      seguir: () => void,
    ) => {
      if (req.url?.startsWith('/api/'))
        res.setHeader('Cache-Control', 'no-store');
      seguir();
    },
  );
  app.setGlobalPrefix('api', { exclude: ['health', 'ready'] });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
}
