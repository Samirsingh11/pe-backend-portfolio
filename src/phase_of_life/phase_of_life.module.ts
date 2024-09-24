import { Module } from '@nestjs/common';
import { PhaseOfLifeService } from './phase_of_life.service';
import { PhaseOfLifeController } from './phase_of_life.controller';

@Module({
  controllers: [PhaseOfLifeController],
  providers: [PhaseOfLifeService],
})
export class PhaseOfLifeModule {}
