import { z } from 'zod';

export const tamanhoSchema = z.object({
  tamanho: z.union([z.literal(4), z.literal(5), z.literal(6)]),
});
export type TamanhoDto = z.infer<typeof tamanhoSchema>;

export const palavraSchema = z.object({ palavra: z.string().max(20) });
export type PalavraDto = z.infer<typeof palavraSchema>;
