import { Module } from '@nestjs/common';
import { VerificaitonService } from './verificaiton.service';
import { VerificaitonController } from './verificaiton.controller';

@Module({
  controllers: [VerificaitonController],
  providers: [VerificaitonService]
})
export class VerificaitonModule {}
