import { Injectable } from '@nestjs/common';
import { CreatePhaseOfLifeDto } from './dto/create-phase_of_life.dto';
import { UpdatePhaseOfLifeDto } from './dto/update-phase_of_life.dto';

@Injectable()
export class PhaseOfLifeService {
  create(createPhaseOfLifeDto: CreatePhaseOfLifeDto) {
    return 'This action adds a new phaseOfLife';
  }

  findAll() {
    return `This action returns all phaseOfLife`;
  }

  findOne(id: number) {
    return `This action returns a #${id} phaseOfLife`;
  }

  update(id: number, updatePhaseOfLifeDto: UpdatePhaseOfLifeDto) {
    return `This action updates a #${id} phaseOfLife`;
  }

  remove(id: number) {
    return `This action removes a #${id} phaseOfLife`;
  }
}
