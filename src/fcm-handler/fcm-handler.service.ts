import { Injectable } from '@nestjs/common';
import { CreateFcmHandlerDto } from './dto/create-fcm-handler.dto';
import { UpdateFcmHandlerDto } from './dto/update-fcm-handler.dto';

@Injectable()
export class FcmHandlerService {
  create(user_id: number, createFcmHandlerDto: CreateFcmHandlerDto) {
    const { token } = createFcmHandlerDto;

    console.log({ token }, { user_id });
  }
}
