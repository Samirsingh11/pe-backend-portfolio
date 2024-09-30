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

    const title = `${genderText} just dropped a yap about you! 💬`;
    const body = `Check it out now! 🔥`;

    return { title, body };
  },
  coinsGift: (name: string, coins: number) => {
    const title = `rewards for ${name} 🎁`;
    const body = `yap's hooking you with ${coins} coins for crushing 12 polls!`;

    return { title, body };
  },

  newYapsUnlocked: () => {
    const title = `new set of polls unlocked`;
    const body = 'get in there, now';

    return { title, body };
  },

  someoneJoined: (first_name: string, insti_str: string) => {
    const title = `${first_name} has joined yap`;
    const body = `welcome them with some love! 🥳`;

    return { title, body };
  },

  sendYapDirectly: (first_name: string) => {
    const title = `your Yap was sent to ${first_name}`;
    const body = 'stay tuned for what happens next 😳';

    return { title, body };
  },

  questionAddedToReciverPoll: (first_name: string) => {
    const title = `your question just made it to ${first_name}'s polls 💡`;
    const body = `Now let's see what they say! 🧐`;

    return { title, body };
  },

  nextSetOfPollsUnlocked: () => {
    const title = `You've unlocked the next wave of polls 🌊`;
    const body = `get in there, now`;

    return { title, body };
  },

  sendRequest: () => {
    const title = `you've caught someone's attention! 🙈`;
    const body = `check your friend request 💌`;

    return { title, body };
  },

  acceptRequest: () => {
    const title = `they accepted your friend request!!!`;
    const body = `open to see who`;

    return { title, body };
  },
  oneRevealUnlocked: () => {
    const title = `one reveal unlocked! 🔑`;
    const body = `find out who's yapping about you`;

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
