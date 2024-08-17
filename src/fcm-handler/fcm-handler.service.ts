import { Injectable } from '@nestjs/common';
import { CreateFcmHandlerDto } from './dto/create-fcm-handler.dto';
import { UpdateFcmHandlerDto } from './dto/update-fcm-handler.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { FcmHandler } from './entities/fcm-handler.entity';
import { Repository } from 'typeorm';

@Injectable()
export class FcmHandlerService {
  constructor(
    @InjectRepository(FcmHandler)
    private readonly FcmHandlerRepo: Repository<FcmHandler>,
  ) {}

  async create(
    user_id: number,
    device_id,
    createFcmHandlerDto: CreateFcmHandlerDto,
  ) {
    const { token } = createFcmHandlerDto;

    try {
      await this.FcmHandlerRepo.upsert(
        {
          user_id: user_id,
          device_id: device_id,
          fcm_token: token,
        },
        ['user_id'],
      );
    } catch (e) {
      await this.FcmHandlerRepo.query(
        `delete from fcm_handler where fcm_handler.user_id=$1`,
        [user_id],
      );
      await this.FcmHandlerRepo.upsert(
        {
          user_id: user_id,
          device_id: device_id,
          fcm_token: token,
        },
        ['fcm_token'],
      );
    }

    // console.log({ token }, { user_id });
    // await this.
  }
}
