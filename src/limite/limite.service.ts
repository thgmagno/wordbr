import { createHash } from 'node:crypto';
import { HttpException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/** Endereço de quem chama. Na Vercel, o cabeçalho é escrito por ela, e não pelo visitante. */
export function origemDaChamada(req: {
  headers: Record<string, string | string[] | undefined>;
}): string {
  const ip = req.headers['x-real-ip'];
  return createHash('sha256')
    .update(typeof ip === 'string' ? ip : 'local')
    .digest('hex')
    .slice(0, 32);
}

/** Limite de tentativas no banco, porque as instâncias da API não dividem memória. */
@Injectable()
export class LimiteService {
  constructor(private readonly prisma: PrismaService) {}

  async conferir(chave: string, maximo: number, segundos: number) {
    const [{ contagem }] = await this.prisma.$queryRaw<{ contagem: number }[]>`
      INSERT INTO "Limite" AS l (chave, contagem, "expiraEm")
      VALUES (${chave}, 1, now() + ${segundos} * interval '1 second')
      ON CONFLICT (chave) DO UPDATE SET
        contagem = CASE WHEN l."expiraEm" <= now() THEN 1 ELSE l.contagem + 1 END,
        "expiraEm" = CASE WHEN l."expiraEm" <= now() THEN excluded."expiraEm" ELSE l."expiraEm" END
      RETURNING contagem`;
    // Quem abre uma contagem aproveita para apagar as vencidas.
    if (contagem === 1)
      await this.prisma
        .$executeRaw`DELETE FROM "Limite" WHERE "expiraEm" < now() - interval '1 minute'`;
    if (contagem > maximo)
      throw new HttpException(
        'Muitas tentativas. Espere um pouco e tente de novo.',
        429,
      );
  }
}
