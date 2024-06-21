import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { VerificaitonService } from './verificaiton.service';
import { CreateVerificaitonDto } from './dto/create-verificaiton.dto';
import { UpdateVerificaitonDto } from './dto/update-verificaiton.dto';

@Controller('verificaiton')
export class VerificaitonController {
  constructor(private readonly verificaitonService: VerificaitonService) {}

  @Post()
  create(@Body() createVerificaitonDto: CreateVerificaitonDto) {
    return this.verificaitonService.create(createVerificaitonDto);
  }

  @Get()
  findAll() {
    return this.verificaitonService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.verificaitonService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateVerificaitonDto: UpdateVerificaitonDto) {
    return this.verificaitonService.update(+id, updateVerificaitonDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.verificaitonService.remove(+id);
  }
}
