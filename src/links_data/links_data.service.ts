import { Injectable } from '@nestjs/common';
import { CreateLinksDatumDto } from './dto/create-links_datum.dto';
import { UpdateLinksDatumDto } from './dto/update-links_datum.dto';

@Injectable()
export class LinksDataService {
  create(createLinksDatumDto: CreateLinksDatumDto) {
    return 'This action adds a new linksDatum';
  }

  findAll() {
    return `This action returns all linksData`;
  }

  findOne(id: number) {
    return `This action returns a #${id} linksDatum`;
  }

  update(id: number, updateLinksDatumDto: UpdateLinksDatumDto) {
    return `This action updates a #${id} linksDatum`;
  }

  remove(id: number) {
    return `This action removes a #${id} linksDatum`;
  }
}
