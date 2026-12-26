import { Module } from '@nestjs/common';
import { SalasModule } from '../salas/salas.module.js';
import { ContaController } from './conta.controller.js';
import { ContaService } from './conta.service.js';
import { GoogleResolver } from './google.resolver.js';
import { SessaoPorCookie, SessoesStore } from './sessoes.store.js';

@Module({
  imports: [SalasModule],
  controllers: [ContaController],
  providers: [ContaService, SessoesStore, SessaoPorCookie, GoogleResolver],
})
export class ContaModule {}
