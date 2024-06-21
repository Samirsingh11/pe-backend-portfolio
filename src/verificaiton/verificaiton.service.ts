import { Injectable } from '@nestjs/common';
import { CreateVerificaitonDto } from './dto/create-verificaiton.dto';
import { UpdateVerificaitonDto } from './dto/update-verificaiton.dto';

@Injectable()
export class VerificaitonService {
  create(createVerificaitonDto: CreateVerificaitonDto) {
    let { data } = createVerificaitonDto;
    data = data + 'sam';
    return data;
  }

  findAll() {
    return `This action returns all verificaiton`;
  }

  findOne(id: number) {
    return `This action returns a #${id} verificaiton`;
  }

  update(id: number, updateVerificaitonDto: UpdateVerificaitonDto) {
    const {} = updateVerificaitonDto;
    return `This action updates a #${id} verificaiton`;
  }

  remove(id: number) {
    return `This action removes a #${id} verificaiton`;
  }
}
