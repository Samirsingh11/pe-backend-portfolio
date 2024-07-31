import { Injectable } from '@nestjs/common';
import { CreateShareDatumDto } from './dto/create-share-datum.dto';
import { UpdateShareDatumDto } from './dto/update-share-datum.dto';

@Injectable()
export class ShareDataService {
  create(createShareDatumDto: CreateShareDatumDto) {
    return 'This action adds a new shareDatum';
  }
}
