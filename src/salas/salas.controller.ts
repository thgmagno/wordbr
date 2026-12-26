import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { AceiteGuard } from '../conta/aceite.guard.js';
import type { Pessoa } from '../conta/pessoa.js';
import {
  palavraSchema,
  tamanhoSchema,
  type PalavraDto,
  type TamanhoDto,
} from '../jogo/entradas.js';
import { LimiteService } from '../limite/limite.service.js';
import { AvisosService } from '../tempo-real/avisos.service.js';
import { SalasService } from './salas.service.js';

const codigoSchema = z
  .string()
  .max(12)
  .transform((c) => c.trim().toUpperCase());
const Codigo = () => Param('codigo', { schema: codigoSchema });

const ordem = z.number().int().min(1).max(20);
const palpiteSchema = palavraSchema.extend({
  ordem,
  numero: z.number().int().min(0).max(6),
});
const dicaSchema = z.object({
  ordem,
  texto: z
    .string()
    .trim()
    .min(1, 'Escreva a dica.')
    .max(80, 'Use até 80 letras.'),
});
const canalSchema = z.object({
  conexao: z.string().regex(/^\d+\.\d+$/),
  canal: z.string().max(80),
});

@Controller('salas')
@UseGuards(AceiteGuard)
export class SalasController {
  constructor(
    private readonly salas: SalasService,
    private readonly avisos: AvisosService,
    private readonly limite: LimiteService,
  ) {}

  @Post()
  async criar(
    @CurrentUser() eu: Pessoa,
    @Body({ schema: tamanhoSchema }) { tamanho }: TamanhoDto,
  ) {
    await this.limite.conferir(`criar-sala:${eu.id}`, 30, 3600);
    return this.salas.criar(eu.id, tamanho);
  }

  @Get('atual')
  atual(@CurrentUser() eu: Pessoa) {
    return this.salas.atual(eu.id);
  }

  @Post('canal')
  @HttpCode(200)
  async canal(
    @CurrentUser() eu: Pessoa,
    @Body({ schema: canalSchema }) dto: z.infer<typeof canalSchema>,
  ) {
    if (!(await this.salas.podeOuvir(eu.id, dto.canal)))
      throw new ForbiddenException();
    return this.avisos.autorizar(dto.conexao, dto.canal);
  }

  @Get(':codigo')
  ver(@CurrentUser() eu: Pessoa, @Codigo() codigo: string) {
    return this.salas.ver(eu.id, codigo);
  }

  @Post(':codigo/entrada')
  @HttpCode(200)
  async entrar(@CurrentUser() eu: Pessoa, @Codigo() codigo: string) {
    // Impede adivinhar códigos por tentativa.
    await this.limite.conferir(`entrar-sala:${eu.id}`, 30, 600);
    return this.salas.entrar(eu.id, codigo);
  }

  @Post(':codigo/saida')
  @HttpCode(204)
  sair(@CurrentUser() eu: Pessoa, @Codigo() codigo: string) {
    return this.salas.sair(eu.id, codigo);
  }

  @Delete(':codigo/participantes/:id')
  remover(
    @CurrentUser() eu: Pessoa,
    @Codigo() codigo: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.salas.remover(eu.id, codigo, id);
  }

  @Put(':codigo/palavra')
  async entregarPalavra(
    @CurrentUser() eu: Pessoa,
    @Codigo() codigo: string,
    @Body({ schema: palavraSchema }) { palavra }: PalavraDto,
  ) {
    await this.limite.conferir(`jogo:${eu.id}`, 120, 60);
    return this.salas.entregarPalavra(eu.id, codigo, palavra);
  }

  @Post(':codigo/sugestao')
  @HttpCode(200)
  async sugerir(@CurrentUser() eu: Pessoa, @Codigo() codigo: string) {
    await this.limite.conferir(`jogo:${eu.id}`, 120, 60);
    return this.salas.sugerir(eu.id, codigo);
  }

  @Post(':codigo/inicio')
  @HttpCode(200)
  iniciar(@CurrentUser() eu: Pessoa, @Codigo() codigo: string) {
    return this.salas.iniciar(eu.id, codigo);
  }

  @Post(':codigo/palpites')
  @HttpCode(200)
  async palpitar(
    @CurrentUser() eu: Pessoa,
    @Codigo() codigo: string,
    @Body({ schema: palpiteSchema }) dto: z.infer<typeof palpiteSchema>,
  ) {
    await this.limite.conferir(`jogo:${eu.id}`, 120, 60);
    return this.salas.palpitar(
      eu.id,
      codigo,
      dto.ordem,
      dto.numero,
      dto.palavra,
    );
  }

  @Post(':codigo/dicas')
  @HttpCode(200)
  async darDica(
    @CurrentUser() eu: Pessoa,
    @Codigo() codigo: string,
    @Body({ schema: dicaSchema }) dto: z.infer<typeof dicaSchema>,
  ) {
    await this.limite.conferir(`jogo:${eu.id}`, 120, 60);
    return this.salas.darDica(eu.id, codigo, dto.ordem, dto.texto);
  }

  @Post(':codigo/de-novo')
  @HttpCode(200)
  deNovo(@CurrentUser() eu: Pessoa, @Codigo() codigo: string) {
    return this.salas.deNovo(eu.id, codigo);
  }
}
