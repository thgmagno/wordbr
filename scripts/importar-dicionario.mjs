// Usa o código compilado: rode `npm run build` antes.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { importarDicionario } from '../dist/dicionario/importar.js';
import { PrismaClient } from '../dist/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString:
      process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
  }),
});
try {
  const total = await importarDicionario(prisma, 'data/dicionario');
  console.log(`Dicionário em dia: ${total} palavras.`);
} finally {
  await prisma.$disconnect();
}
