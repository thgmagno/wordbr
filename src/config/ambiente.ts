import { z } from 'zod';

export const ambienteSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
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
