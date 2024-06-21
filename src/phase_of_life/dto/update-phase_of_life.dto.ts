import { PartialType } from '@nestjs/mapped-types';
import { CreatePhaseOfLifeDto } from './create-phase_of_life.dto';

export class UpdatePhaseOfLifeDto extends PartialType(CreatePhaseOfLifeDto) {}
