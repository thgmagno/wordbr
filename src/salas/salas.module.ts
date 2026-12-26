import { Module } from '@nestjs/common';
import { AvisosService } from '../tempo-real/avisos.service.js';
import { SalasController } from './salas.controller.js';
import { SalasService } from './salas.service.js';

@Module({
  controllers: [SalasController],
  providers: [SalasService, AvisosService],
  exports: [SalasService],
})
export class SalasModule {}
