import { Module } from '@nestjs/common';
import { SoloController } from './solo.controller.js';
import { SoloService } from './solo.service.js';

@Module({ controllers: [SoloController], providers: [SoloService] })
export class SoloModule {}
