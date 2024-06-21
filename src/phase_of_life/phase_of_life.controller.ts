import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { PhaseOfLifeService } from './phase_of_life.service';
import { CreatePhaseOfLifeDto } from './dto/create-phase_of_life.dto';
import { UpdatePhaseOfLifeDto } from './dto/update-phase_of_life.dto';

@Controller('phase-of-life')
export class PhaseOfLifeController {
  constructor(private readonly phaseOfLifeService: PhaseOfLifeService) {}

  @Post()
  create(@Body() createPhaseOfLifeDto: CreatePhaseOfLifeDto) {
    return this.phaseOfLifeService.create(createPhaseOfLifeDto);
  }

  @Get()
  findAll() {
    return this.phaseOfLifeService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.phaseOfLifeService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updatePhaseOfLifeDto: UpdatePhaseOfLifeDto) {
    return this.phaseOfLifeService.update(+id, updatePhaseOfLifeDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.phaseOfLifeService.remove(+id);
  }
}
