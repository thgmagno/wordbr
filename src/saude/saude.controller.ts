import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { PrismaService } from '../prisma/prisma.service.js';

@Public()
@Controller()
export class SaudeController {
  private readonly logger = new Logger(SaudeController.name);

  constructor(private readonly prisma: PrismaService) {}

  /** O processo está de pé. Não consulta o banco. */
  @Get('health')
  health() {
    return { status: 'ok' };
  }

  /** O banco responde. */
  @Get('ready')
  async ready() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (erro) {
      this.logger.error('Banco indisponível', erro);
      throw new ServiceUnavailableException({ status: 'indisponivel' });
    }
    return { status: 'ok' };
  }
}
