import { Global, Module } from '@nestjs/common';
import { DicionarioService } from './dicionario.service.js';

@Global()
@Module({ providers: [DicionarioService], exports: [DicionarioService] })
export class DicionarioModule {}
