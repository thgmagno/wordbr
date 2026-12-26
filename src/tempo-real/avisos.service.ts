import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Pusher from 'pusher';
import type { Ambiente } from '../config/ambiente.js';

/** Avisa que uma sala mudou. O aviso não leva dados: cada um busca os seus na API. */
@Injectable()
export class AvisosService {
  private readonly logger = new Logger(AvisosService.name);
  private readonly pusher: Pusher | null;

  constructor(config: ConfigService<Ambiente, true>) {
    const ler = (nome: keyof Ambiente) => config.get<string>(nome) ?? '';
    this.pusher = ler('PUSHER_APP_ID')
      ? new Pusher({
          appId: ler('PUSHER_APP_ID'),
          key: ler('PUSHER_KEY'),
          secret: ler('PUSHER_SECRET'),
          cluster: ler('PUSHER_CLUSTER'),
          useTLS: true,
          timeout: 3000,
        })
      : null;
  }

  canal(salaId: string) {
    return `private-sala-${salaId}`;
  }

  /** Uma falha aqui não desfaz a jogada: o app também consulta de tempos em tempos. */
  async mudou(salaId: string) {
    try {
      await this.pusher?.trigger(this.canal(salaId), 'mudou', {});
    } catch {
      this.logger.warn('Aviso em tempo real não enviado.');
    }
  }

  autorizar(conexao: string, canal: string) {
    return this.pusher?.authorizeChannel(conexao, canal) ?? null;
  }
}
