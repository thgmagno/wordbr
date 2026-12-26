import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { AceiteGuard } from '../conta/aceite.guard.js';
import type { Pessoa } from '../conta/pessoa.js';
import {
  palavraSchema,
  tamanhoSchema,
  type TamanhoDto,
} from '../jogo/entradas.js';
import { LimiteService } from '../limite/limite.service.js';
import { SoloService } from './solo.service.js';

const numero = z.number().int().min(0).max(6);
const palpiteSchema = palavraSchema.extend({ numero });
const revelarSchema = z.object({ numero });

@Controller('solo')
@UseGuards(AceiteGuard)
export class SoloController {
  constructor(
    private readonly solo: SoloService,
    private readonly limite: LimiteService,
  ) {}

  @Post()
  @HttpCode(200)
  async jogar(
    @CurrentUser() eu: Pessoa,
    @Body({ schema: tamanhoSchema }) { tamanho }: TamanhoDto,
  ) {
    await this.limite.conferir(`jogo:${eu.id}`, 120, 60);
    return this.solo.jogar(eu.id, tamanho);
  }

  @Get('estatisticas')
  estatisticas(@CurrentUser() eu: Pessoa) {
    return this.solo.estatisticas(eu.id);
  }

  @Get(':id')
  ver(@CurrentUser() eu: Pessoa, @Param('id', ParseUUIDPipe) id: string) {
    return this.solo.ver(eu.id, id);
  }

  @Post(':id/palpites')
  @HttpCode(200)
  async palpitar(
    @CurrentUser() eu: Pessoa,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: palpiteSchema }) dto: z.infer<typeof palpiteSchema>,
  ) {
    await this.limite.conferir(`jogo:${eu.id}`, 120, 60);
    return this.solo.palpitar(eu.id, id, dto.numero, dto.palavra);
  }

  @Post(':id/letras')
  @HttpCode(200)
  async revelar(
    @CurrentUser() eu: Pessoa,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: revelarSchema }) dto: z.infer<typeof revelarSchema>,
  ) {
    await this.limite.conferir(`jogo:${eu.id}`, 120, 60);
    return this.solo.revelar(eu.id, id, dto.numero);
  }
}
