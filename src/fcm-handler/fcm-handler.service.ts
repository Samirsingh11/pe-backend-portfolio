import { Injectable } from '@nestjs/common';
import { CreateFcmHandlerDto } from './dto/create-fcm-handler.dto';
import { UpdateFcmHandlerDto } from './dto/update-fcm-handler.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { FcmHandler } from './entities/fcm-handler.entity';
import { Repository } from 'typeorm';
import { GenderEnum } from '../user/enums/user.enum';

export const notificationDataHandler = {
  gotSelectedNotif: (gender: GenderEnum, insti_str: string) => {
    const genderText =
      gender == GenderEnum.nonbinary
        ? 'someone'
        : gender == GenderEnum.male
        ? 'a guy'
        : 'a girl';

    const title = `${genderText} from "${insti_str.slice(0, 12)}${
      insti_str.length > 12 ? '...' : ''
    }" said THIS about you! 👀`;
    const body = `Check it out now! 🔥`;

    return { title, body };
  },

  someoneJoined: (first_name: string, insti_str: string) => {
    const title = `${first_name} from "${insti_str.slice(0, 12)}${
      insti_str.length > 12 ? '...' : ''
    }" just joined the squad on Yap! 🚀`;
    const body = `Welcome them with some love! 💫`;

    return { title, body };
  },

  sendYapDirectly: (first_name: string) => {
    const title = `Boom! Your Yap was sent to ${first_name} 🎯`;
    const body = 'Keep the vibes going!';

    return { title, body };
  },

  questionAddedToReciverPoll: (first_name: string) => {
    const title = `Your question just made it to ${first_name}'s polls 💡`;
    const body = `Now let's see what they say! 🧐`;

    return { title, body };
  },

  nextSetOfPollsUnlocked: () => {
    const title = `You've unlocked the next wave of polls 🌊`;
    const body = `Get in there and share your takes!`;

    return { title, body };
  },
};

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
