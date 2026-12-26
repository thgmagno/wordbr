// Roda no build da Vercel. Só o deploy de produção altera o banco: um deploy de
// teste usaria as mesmas variáveis e migraria a produção antes da hora.
import { execSync } from 'node:child_process';

if (process.env.VERCEL_ENV === 'production') {
  execSync('npx prisma migrate deploy', { stdio: 'inherit' });
  execSync('node scripts/importar-dicionario.mjs', { stdio: 'inherit' });
} else {
  console.log('Fora da produção: banco não alterado.');
}
