import { Injectable } from '@nestjs/common';
import { CreateConstantDto } from './dto/create-constant.dto';
import { UpdateConstantDto } from './dto/update-constant.dto';

@Injectable()
export class ConstantsService {
  create(createConstantDto: CreateConstantDto) {
    return 'This action adds a new constant';
  }

  findAll() {
    return `This action returns all constants`;
  }

  findOne(id: number) {
    return `This action returns a #${id} constant`;
  }

  update(id: number, updateConstantDto: UpdateConstantDto) {
    return `This action updates a #${id} constant`;
  }

  remove(id: number) {
    return `This action removes a #${id} constant`;
  }
}
