import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PrismaClient } from '../generated/prisma/client.js';
import { montarDicionario } from './montar.js';

export async function lerFontes(pasta: string) {
  const linhas = async (arquivo: string) =>
    (await readFile(join(pasta, arquivo), 'utf8')).split('\n').filter(Boolean);
  const [lexico, conjugacoes, frequencia, bloqueadas, naoSorteadas] =
    await Promise.all(
      [
        'lexico.txt',
        'conjugacoes.txt',
        'frequencia.csv',
        'bloqueadas.txt',
        'nao-sorteadas.txt',
      ].map(linhas),
    );
  return {
    lexico,
    conjugacoes,
    bloqueadas,
    naoSorteadas,
    frequencia: new Map(
      frequencia.map((l) => {
        const [palavra, icf] = l.split(',');
        return [palavra, Number(icf)] as const;
      }),
    ),
  };
}

/** Deixa a tabela igual aos arquivos. Repetir não duplica nem regrava o que não mudou. */
export async function importarDicionario(prisma: PrismaClient, pasta: string) {
  const e = montarDicionario(await lerFontes(pasta));
  const formas = e.map((p) => p.forma);
  await prisma.$transaction([
    prisma.$executeRaw`
      INSERT INTO "Palavra" (forma, exibicao, tamanho, sorteavel)
      SELECT * FROM unnest(
        ${formas}::text[], ${e.map((p) => p.exibicao)}::text[],
        ${e.map((p) => p.tamanho)}::int[], ${e.map((p) => p.sorteavel)}::bool[])
      ON CONFLICT (forma) DO UPDATE
        SET exibicao = excluded.exibicao, sorteavel = excluded.sorteavel
        WHERE ("Palavra".exibicao, "Palavra".sorteavel)
          IS DISTINCT FROM (excluded.exibicao, excluded.sorteavel)`,
    prisma.$executeRaw`DELETE FROM "Palavra" WHERE forma <> ALL (${formas}::text[])`,
  ]);
  return e.length;
}
