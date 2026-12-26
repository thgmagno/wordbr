import { Global, Module } from '@nestjs/common';
import { LimiteService } from './limite.service.js';

@Global()
@Module({ providers: [LimiteService], exports: [LimiteService] })
export class LimiteModule {}
