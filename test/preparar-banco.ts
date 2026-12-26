import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { importarDicionario } from '../src/dicionario/importar.js';
import { PrismaClient } from '../src/generated/prisma/client.js';

/** Carrega o dicionário uma vez, antes de todos os testes de ponta a ponta. */
export default async function prepararBanco() {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  await importarDicionario(prisma, 'data/dicionario');
  await prisma.$disconnect();
}
