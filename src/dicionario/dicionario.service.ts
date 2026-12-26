import { BadRequestException, Injectable } from '@nestjs/common';
import { normalizar } from '../jogo/normalizar.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class DicionarioService {
  constructor(private readonly prisma: PrismaService) {}

  /** Devolve a palavra como ela se escreve, ou recusa o que não vale no jogo. */
  async exigir(texto: string, tamanho: number): Promise<string> {
    const forma = normalizar(texto);
    if (forma.length !== tamanho)
      throw new BadRequestException(`A palavra precisa ter ${tamanho} letras.`);
    const palavra = await this.prisma.palavra.findUnique({ where: { forma } });
    if (!palavra)
      throw new BadRequestException('Essa palavra não está no dicionário.');
    return palavra.exibicao;
  }

  /** Sorteia uma palavra conhecida, fora das que a pessoa já jogou há pouco. */
  async sortear(tamanho: number, evitar: string[] = []): Promise<string> {
    const [p] = await this.prisma.$queryRaw<{ exibicao: string }[]>`
      SELECT exibicao FROM "Palavra"
      WHERE tamanho = ${tamanho} AND sorteavel
        AND exibicao <> ALL (${evitar}::text[])
      ORDER BY random() LIMIT 1`;
    if (!p) throw new Error('Dicionário vazio: rode a importação.');
    return p.exibicao;
  }
}
