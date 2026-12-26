import { z } from 'zod';

const texto = z.string().min(1);
const vazioEhAusente = (v: unknown) => (v === '' ? undefined : v);

export const ambienteSchema = z
  .object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** Endereço público, sem barra no fim. A Vercel informa o de produção. */
    APP_URL: z.preprocess(
      vazioEhAusente,
      z.url({ protocol: /^https?$/ }).optional(),
    ),
    VERCEL_PROJECT_PRODUCTION_URL: z.preprocess(
      vazioEhAusente,
      texto.optional(),
    ),
    // Sem estas, a entrada com Google não aparece.
    GOOGLE_CLIENT_ID: z.preprocess(vazioEhAusente, texto.optional()),
    GOOGLE_CLIENT_SECRET: z.preprocess(vazioEhAusente, texto.optional()),
    // Sem estas, o app consulta a sala de tempos em tempos.
    PUSHER_APP_ID: z.preprocess(vazioEhAusente, texto.optional()),
    PUSHER_KEY: z.preprocess(vazioEhAusente, texto.optional()),
    PUSHER_SECRET: z.preprocess(vazioEhAusente, texto.optional()),
    PUSHER_CLUSTER: z.preprocess(vazioEhAusente, texto.optional()),
  })
  .superRefine((v, ctx) => {
    for (const grupo of [
      ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
      ['PUSHER_APP_ID', 'PUSHER_KEY', 'PUSHER_SECRET', 'PUSHER_CLUSTER'],
    ] as const) {
      const faltam = grupo.filter((nome) => !v[nome]);
      if (faltam.length === grupo.length) continue;
      for (const nome of faltam)
        ctx.addIssue({ code: 'custom', path: [nome], message: 'ausente' });
    }
  });

export type Ambiente = z.infer<typeof ambienteSchema>;

/** Impede a subida quando falta uma variável. O erro cita só os nomes, nunca os valores. */
export function validarAmbiente(variaveis: Record<string, unknown>): Ambiente {
  const resultado = ambienteSchema.safeParse(variaveis);
  if (!resultado.success) {
    const nomes = resultado.error.issues.map((i) => i.path.join('.'));
    throw new Error(
      `Variáveis de ambiente ausentes ou inválidas: ${nomes.join(', ')}`,
    );
  }
  return resultado.data;
}

export function enderecoPublico(a: Partial<Ambiente>): string {
  if (a.APP_URL) return a.APP_URL.replace(/\/$/, '');
  if (a.VERCEL_PROJECT_PRODUCTION_URL)
    return `https://${a.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'http://localhost:3000';
}
