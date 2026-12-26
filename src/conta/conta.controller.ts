import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Logger,
  NotFoundException,
  Patch,
  Post,
  Query,
  Redirect,
  Req,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CurrentUser,
  OidcService,
  Public,
  SignInService,
} from '@nestjs/authentication';
import { z } from 'zod';
import type { Ambiente } from '../config/ambiente.js';
import { LimiteService, origemDaChamada } from '../limite/limite.service.js';
import { ContaService } from './conta.service.js';
import type { Pessoa } from './pessoa.js';

const nomeSchema = z.object({
  nome: z
    .string()
    .trim()
    .transform((n) => n.normalize('NFC').replace(/\s+/g, ' '))
    .pipe(
      z
        .string()
        .min(2, 'Use pelo menos 2 letras.')
        .max(20, 'Use até 20 letras.')
        .regex(
          /^[\p{L}\p{N} .'-]+$/u,
          'Use só letras, números, ponto, hífen e espaço.',
        ),
    ),
});

type Requisicao = { headers: Record<string, string | string[] | undefined> };

@Controller()
export class ContaController {
  private readonly logger = new Logger(ContaController.name);

  constructor(
    private readonly conta: ContaService,
    private readonly entrada: SignInService,
    private readonly google: OidcService,
    private readonly limite: LimiteService,
    private readonly config: ConfigService<Ambiente, true>,
  ) {}

  /** Quem está usando e o que está ligado. Responde também sem sessão. */
  @Public()
  @Get('inicio')
  inicio() {
    const pusher = this.config.get('PUSHER_KEY', { infer: true });
    return {
      google: this.temGoogle,
      tempoReal: pusher
        ? {
            chave: pusher,
            cluster: this.config.get('PUSHER_CLUSTER', { infer: true }),
          }
        : null,
    };
  }

  @Get('eu')
  eu(@CurrentUser() { nome, convidado, aceitesPendentes }: Pessoa) {
    return { nome, convidado, aceitesPendentes };
  }

  @Patch('eu')
  @HttpCode(204)
  async renomear(
    @CurrentUser() eu: Pessoa,
    @Body({ schema: nomeSchema }) { nome }: z.infer<typeof nomeSchema>,
  ) {
    await this.conta.renomear(eu.id, nome);
  }

  @Post('eu/aceites')
  @HttpCode(204)
  aceitar(@CurrentUser() eu: Pessoa) {
    return this.conta.aceitar(eu.id);
  }

  @Get('eu/dados')
  @Header(
    'Content-Disposition',
    'attachment; filename="wordbr-meus-dados.json"',
  )
  async exportar(@CurrentUser() eu: Pessoa) {
    await this.limite.conferir(`exportar:${eu.id}`, 10, 3600);
    return this.conta.exportar(eu.id);
  }

  @Delete('eu')
  @HttpCode(204)
  async excluir(@CurrentUser() eu: Pessoa) {
    await this.entrada.signOut();
    await this.conta.excluir(eu.id);
  }

  @Public()
  @Post('entrada/convidado')
  @HttpCode(204)
  async convidado(
    @Req() req: Requisicao,
    @Body({ schema: nomeSchema }) { nome }: z.infer<typeof nomeSchema>,
  ) {
    await this.limite.conferir(`convidado:${origemDaChamada(req)}`, 30, 3600);
    const pessoa = await this.conta.criarConvidado(nome);
    await this.entrada.signIn(pessoa.id, { method: 'convidado' });
  }

  /** Para o convidado, sair é perder o acesso. Por isso os dados são apagados. */
  @Post('saida')
  @HttpCode(204)
  async sair(@CurrentUser() eu: Pessoa) {
    await this.entrada.signOut();
    if (eu.convidado) await this.conta.excluir(eu.id);
  }

  @Public()
  @Get('entrada/google')
  @Redirect()
  async irParaGoogle(
    @Req() req: Requisicao,
    @Query('voltar') voltar?: string,
    @Query('vincular') vincular?: string,
  ) {
    if (!this.temGoogle) throw new NotFoundException();
    await this.limite.conferir(`google:${origemDaChamada(req)}`, 60, 3600);
    return this.google.start('google', {
      redirectTo: voltar,
      link: vincular === 'sim',
    });
  }

  @Public()
  @Get('entrada/google/callback')
  @Redirect()
  async voltaDoGoogle(@Query() query: Record<string, string>) {
    if (!this.temGoogle) throw new NotFoundException();
    try {
      return await this.google.finish('google', query);
    } catch (erro) {
      // Só o nome do erro: a mensagem pode trazer dados da conta.
      const nome = erro instanceof Error ? erro.name : 'desconhecido';
      this.logger.warn(`Entrada com Google recusada: ${nome}`);
      return {
        url:
          nome === 'ConflictException'
            ? '/conta?erro=google-em-uso'
            : '/?erro=google',
      };
    }
  }

  private get temGoogle() {
    return Boolean(this.config.get('GOOGLE_CLIENT_ID', { infer: true }));
  }
}
