import { Prisma } from '../generated/prisma/client.js';

/** Outra chamada gravou primeiro o mesmo registro único. */
export function ehRepetido(erro: unknown): boolean {
  return (
    erro instanceof Prisma.PrismaClientKnownRequestError &&
    erro.code === 'P2002'
  );
}
