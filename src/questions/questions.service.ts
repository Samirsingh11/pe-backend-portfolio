import {
  BadRequestException,
  forwardRef,
  Inject,
  Injectable,
} from '@nestjs/common';
import {
  AttemptQuestionDto,
  CreateQuestionDto,
} from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { InjectRedis } from '@liaoliaots/nestjs-redis';
import { InjectRepository } from '@nestjs/typeorm';
import { Question } from './entities/question.entity';
import { Between, Repository } from 'typeorm';
import { generateRandomNumber } from '../utils/random_number_generator.util';
import {
  ActivityRevealType,
  OptionTypeEnum,
  QuestionsTargetTypeEnum,
} from './enums/questions.enum';
import { CacheHelperService } from '../cache_helper/cache_helper.service';
import { GenderEnum } from '../user/enums/user.enum';
import { SearchModule } from '../search/search.module';
import { SearchService } from '../search/search.service';
import { RelationsStatusEnum } from '../relations/enums/relations.enum';
import { questionSeriesSlot } from '../utils/question_slot.util';
import { ContactBookService } from '../contact_book/contact_book.service';
import { UserService } from '../user/user.service';
import { User } from '../user/entities/user.entity';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import { initialsGenerator } from '../utils/initials_generator.util';
import { shuffle } from '../utils/shuffle_arr.util';
import { ActivtiesActionTypeEnum } from '../activity/enums/activity.enum';
import { AllEmojis } from './constants/questions.constants';
import { ElasticSearchEnumValues } from '../search/enums/search.enum';
import { getProductQuestion } from '../app.constants';
import { ImagekitCustomTransformer } from '../utils/imagekitCustomTransformer.util';

interface NextPollResponseType {
  id: number;
  type: OptionTypeEnum;
  profile_pic: string;
  first_name: string;
  last_name?: string;
}

interface NextPollOrgListType {
  id: number;
}

@Injectable()
export class QuestionsService {
  constructor(
    @InjectRepository(Question)
    private readonly questionsRepo: Repository<Question>,

    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,

    @Inject(forwardRef(() => SearchService))
    private readonly searchService: SearchService,

    @Inject(forwardRef(() => ContactBookService))
    private readonly contactBookService: ContactBookService,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
  ) {}

  async getQuestionLot(user_id: number) {
    let total_lots = await this.questionsRepo.query(
      `select count(*)::numeric/12 from question`,
    );
    let seen_questions = (
      await this.questionsRepo.query(
        `
select
  seen
from
  seen_questions
where
  user_id = $1
      `,
        [user_id],
      )
    )[0]?.seen;

    let seen_dict = {};
    seen_questions.map((r) => {
      seen_dict[r] = 1;
    });

    let list = [];
    for (let i = 0; i < total_lots; i++) {
      if (!seen_dict[i]) {
        list.push(i);
      }
    }

    let lot = 0;
    if (list.length) {
      lot = list[Math.ceil(generateRandomNumber() * list.length)];
    } else {
      lot = seen_questions[Math.ceil(generateRandomNumber() * seen_questions)];
    }

    return lot;
  }

  processOptions(
    org_list: NextPollResponseType[],
    new_options: [],
    target_gender: GenderEnum[],
  ) {
    // let targetGender = new_options.filter();
  }

  async getUnattemptedIds(user_id: number) {
    const key = this.cacheHelperService.pendingQuestionsList + user_id;
    const keyExists = await this.cacheHelperService.keyExists(key);

    if (keyExists) {
      return (await this.cacheHelperService.smembers(key)).slice(0, 12);
    } else {
      return [];
    }
  }

  async getInfluencerData(influencer_ids: number[]): Promise<{
    [id: number]: {
      id: number;
      img_url: string;
      name: string;
      type: OptionTypeEnum;
      number: number;
    };
  }> {
    let result: {
      [id: number]: {
        id: number;
        img_url: string;
        name: string;
        type: OptionTypeEnum;
        number: number;
      };
    } = {};
    let influencerData: {
      [id: number]: {
        id: number;
        referrer_id: number;
        img_url: string;
        name: string;
        type: OptionTypeEnum;
        number: number;
      };
    } = {
      111: {
        id: 111,
        referrer_id: 111,
        img_url: ImagekitCustomTransformer(
          'glif-realistic-photo-generator-yap-8e4d729a2c-n1y2lcvtv387wiouacjmes1n.jpg',
          {},
        ),
        name: 'Josh West',
        type: OptionTypeEnum.influencer,
        number: 999999999,
      },
      112: {
        id: 112,
        referrer_id: 112,
        img_url: ImagekitCustomTransformer(
          'glif-realistic-photo-generator-yap-8e4d729a2c-n3gkp4stthq8betqpywuyi4z.jpg',
          {},
        ),
        name: 'Ryan Adams',
        type: OptionTypeEnum.influencer,
        number: 9999999999,
      },
      113: {
        id: 113,
        referrer_id: 113,
        img_url: ImagekitCustomTransformer('ew4lzw4mmgfowqixenxl.jpg', {}),
        name: 'Sydney William',
        type: OptionTypeEnum.influencer,
        number: 9999999999,
      },
      114: {
        id: 114,
        referrer_id: 114,
        img_url: ImagekitCustomTransformer(
          'glif-realistic-photo-generator-yap-8e4d729a2c-f2ahr4gcoglgn598ufrmqduf.jpg',
          {},
        ),
        name: 'Iris Ray',
        type: OptionTypeEnum.influencer,
        number: 9999999999,
      },
      115: {
        id: 115,
        referrer_id: 115,
        img_url: ImagekitCustomTransformer(
          'glif-realistic-photo-generator-yap-8e4d729a2c-xwj509kkjhtbaq1u0afy3ysi.jpg',
          {},
        ),
        name: 'Timothy',
        type: OptionTypeEnum.influencer,
        number: 999999999,
      },
      116: {
        id: 116,
        referrer_id: 116,
        img_url: ImagekitCustomTransformer(
          'glif-realistic-photo-generator-yap-8e4d729a2c-y4lq5lqfil68lv0f63hm1ok8.jpg',
          {},
        ),
        name: 'Damian',
        type: OptionTypeEnum.influencer,
        number: 9999999999,
      },
      117: {
        id: 117,
        referrer_id: 117,
        img_url: ImagekitCustomTransformer(
          'glif-realistic-photo-generator-yap-8e4d729a2c-wooizjculr83kgxnjvsmuzkp.jpg',
          {},
        ),
        name: 'Hannah',
        type: OptionTypeEnum.influencer,
        number: 9999999999,
      },
      118: {
        id: 118,
        referrer_id: 118,
        img_url: ImagekitCustomTransformer('xjrmduxilqrk6ew2eby8.jpg', {}),
        name: 'Mia',
        type: OptionTypeEnum.influencer,
        number: 9999999999,
      },
    };

    if (!influencer_ids.length) {
      return influencerData;
    }

    return influencerData;
  }

  async fetchOptionsData(
    user_ids: number[],
    contact_ids: number[],
    influencer_ids: number[],
    user_id: number,
  ) {
    let user_data_dict: { [key: number]: Partial<User> } = {};
    let contact_data_dict: {
      [id: number]: {
        name: string;
        ci_id: number;
      };
    } = {};
    let influencer_data_dict: {
      [id: number]: {
        id: number;
        img_url: string;
        name: string;
        type: OptionTypeEnum;
        number: number;
      };
    } = {};
    // if (user_ids.length) {
    //   user_data_dict = await this.userService.findBulkOtherUsers(
    //     user_ids,
    //     false,
    //     true,
    //   );
    // }

    // if (contact_ids.length) {
    //   contact_data_dict =
    //     await this.contactBookService.bunchNumberIdDetailsFormatted(
    //       contact_ids,
    //       user_id,
    //     );
    // }

    // if (influencer_ids.length) {
    //   influencer_data_dict = await this.getInfluencerData(influencer_ids);
    // }

    [user_data_dict, contact_data_dict, influencer_data_dict] =
      await Promise.all([
        // undo this deleted should not come
        this.userService.findBulkOtherUsers(user_ids, false, false),
        this.contactBookService.bunchNumberIdDetailsFormatted(
          contact_ids,
          user_id,
        ),
        this.getInfluencerData(influencer_ids),
      ]);

    return { user_data_dict, contact_data_dict, influencer_data_dict };
  }

  optionsDataFormatter(
    options: {
      id?: number;
      type?: OptionTypeEnum;
      name?: string;
      img_url?: string;
      number?: number;
      referrer_id: number;
      initials?: string;
    }[],
    contact_data_dict: {
      [id: number]: {
        name: string;
        ci_id: number;
      };
    },
    user_data_dict: {
      [key: number]: Partial<User>;
    },
    influencer_data_dict: {
      [id: number]: {
        id: number;
        img_url: string;
        name: string;
        type: OptionTypeEnum;
        number: number;
      };
    },
  ) {
    for (let i = 0; i < options.length; i++) {
      let otp = options[i];
      switch (otp.type) {
        case OptionTypeEnum.friend:
          if (!user_data_dict[otp.referrer_id]) {
            throw new BadRequestException(
              ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,
            );
          }
          otp.img_url = user_data_dict[otp.referrer_id].profile_pic;
          otp.name = user_data_dict[otp.referrer_id].last_name
            ? user_data_dict[otp.referrer_id].first_name +
              ' ' +
              user_data_dict[otp.referrer_id].last_name
            : user_data_dict[otp.referrer_id].first_name;
          otp.initials = initialsGenerator(
            user_data_dict[otp.referrer_id].first_name,
            user_data_dict[otp.referrer_id].last_name,
          );
          break;
        case OptionTypeEnum.contact:
          if (
            !contact_data_dict[otp.referrer_id] ||
            !contact_data_dict[otp.referrer_id].name
          ) {
            throw new BadRequestException(
              ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,
            );
          }
          otp.name = contact_data_dict[otp.referrer_id].name;
          otp.initials = initialsGenerator(
            null,
            null,
            contact_data_dict[otp.referrer_id].name,
          );

          otp.referrer_id = contact_data_dict[otp.referrer_id].ci_id;
          break;
        case OptionTypeEnum.incontact:
          if (!user_data_dict[otp.referrer_id]) {
            throw new BadRequestException(
              ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,
            );
          }
          otp.img_url = user_data_dict[otp.referrer_id].profile_pic;
          otp.name = user_data_dict[otp.referrer_id].last_name
            ? user_data_dict[otp.referrer_id].first_name +
              ' ' +
              user_data_dict[otp.referrer_id].last_name
            : user_data_dict[otp.referrer_id].first_name;
          otp.initials = initialsGenerator(
            user_data_dict[otp.referrer_id].first_name,
            user_data_dict[otp.referrer_id].last_name,
          );
          break;
        case OptionTypeEnum.influencer:
          if (!influencer_data_dict[otp.referrer_id]) {
            throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
          }
          otp.img_url = influencer_data_dict[otp.referrer_id].img_url;
          otp.initials = initialsGenerator(
            null,
            null,
            influencer_data_dict[otp.referrer_id].name,
          );
          otp.name = influencer_data_dict[otp.referrer_id].name;
          break;
      }
    }

    options.map((r) => {
      r.name = r.name || 'Yap User';
    });

    return options;
  }

  async createOptions(
    activity_ids: {
      [id: number]: {
        old_user_ids: number[];
        old_contact_ids: number[];
        old_influencer_ids: number[];
      };
    },
    user_id: number,
    ids_to_ignore = false,
  ) {
    let options: {
      [activity_id: number]: {
        id?: number;
        type?: OptionTypeEnum;
        name?: string;
        referrer_id: number;
        img_url?: string;
        number?: number;
        initials?: string;
      }[];
    } = {};
    let keys = Object.keys(activity_ids).map((r) => +r);
    let random_friends = await this.searchService.getRandomOrderFriends(
      user_id,
      RelationsStatusEnum.approved,
      keys.length * 4,
    );

    let random_contacts = await this.searchService.getRandomContactsUser(
      user_id,
      'both',
      keys.length * 4,
    );
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      options[key] = [];
      random_friends = shuffle(random_friends);
      random_contacts = shuffle(random_contacts);

      for (let j = 0; j < Math.min(random_friends.length, 4); j++) {
        options[key].push({
          id: null,
          referrer_id: random_friends[j],
          type: OptionTypeEnum.friend,
        });
      }

      let contactsUntil = 4 - options[key].length;
      for (let j = 0; j < contactsUntil; j++) {
        options[key].push({
          id: null,
          referrer_id:
            random_contacts[j].on_app_id || random_contacts[j].number,
          type: random_contacts[j].on_app_id
            ? OptionTypeEnum.incontact
            : OptionTypeEnum.contact,
        });
      }
    }

    return options;
  }

  optionIdsToFetch(
    options: {
      id?: number;
      type?: OptionTypeEnum;
      name?: string;
      img_url?: string;
      number?: number;
      referrer_id: number;
      initials?: string;
    }[],
  ) {
    let user_ids = [];
    let contact_ids = [];
    let influencer_ids = [];

    options.map((r) => {
      switch (r.type) {
        case OptionTypeEnum.friend:
          user_ids.push(r.referrer_id);
          break;
        case OptionTypeEnum.contact:
          contact_ids.push(r.referrer_id);
          break;
        case OptionTypeEnum.incontact:
          user_ids.push(r.referrer_id);
          break;
        case OptionTypeEnum.influencer:
          influencer_ids.push(r.referrer_id);
          break;
      }
    });

    return { user_ids, contact_ids, influencer_ids };
  }

  async getMoreOptions(activity_id: number, user_id: number) {
    const valid = await this.cacheHelperService.sisMember(
      this.cacheHelperService.pendingQuestionsList + user_id,
      activity_id,
    );
    if (!valid) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }
    const response: {
      set_no?: number;
      options?: {
        id?: number;
        type?: OptionTypeEnum;
        name?: string;
        img_url?: string;
        referrer_id: number;
        number?: number;
        initials?: string;
      }[];
    } = {};
    let options: {
      id: number;
      user_id: number;
      contact_id: number;
      influencer_id: number;
      order: number;
      option_type: OptionTypeEnum;
      option_id: number;
      shuffle_count: number;
    }[] = await this.questionsRepo.query(
      `
      select
        aa.id,
        aa.shuffle_count,
        ab.id as option_id,
        ab.user_id,
        cb.phone_number_id as contact_id,
        ab.influencer_id,
        ab.order,
        ab.option_type
      from
        activity aa
        left join activities_options ab on ab.activity_id = aa.id
        left join contact_book cb on cb.id=ab.contact_id
      where
        aa.action is null
        and aa.id = $1
        
        order by ab.order asc;
      `,
      [activity_id],
    );

    const nextRange = options[0].shuffle_count + 1;

    let selectedRange = options.slice(
      questionSeriesSlot(nextRange) * 4 - 4,
      questionSeriesSlot(nextRange) * 4,
    );

    response.set_no = questionSeriesSlot(nextRange);

    let recreateOldOptions = false;

    let { contact_ids, influencer_ids, user_ids } = this.optionIdsToFetch(
      options.map((r) => {
        return {
          referrer_id: r.user_id || r.contact_id || r.influencer_id,
          type: r.option_type,
        };
      }),
    );

    try {
      if (selectedRange.length > 1) {
        const { contact_data_dict, influencer_data_dict, user_data_dict } =
          await this.fetchOptionsData(
            user_ids,
            contact_ids,
            influencer_ids,
            user_id,
          );

        response.options = [];

        selectedRange.map((r) => {
          response.options.push({
            id: r.option_id,
            referrer_id: r.user_id || r.contact_id || r.influencer_id,
            type: r.option_type,
          });
        });

        response.options = await this.optionsDataFormatter(
          response.options,
          contact_data_dict,
          user_data_dict,
          influencer_data_dict,
        );

        await this.questionsRepo.query(
          `
       UPDATE
            activity
          set
            shuffle_count = coalesce(shuffle_count,0) + 1
          where
            id = $1
          `,
          [activity_id],
        );
        return response;
      }
    } catch (e) {
      recreateOldOptions = true;
    }

    let obj = {
      [activity_id]: {
        old_user_ids: user_ids,
        old_contact_ids: contact_ids,
        old_influencer_ids: influencer_ids,
      },
    };
    response.options = (await this.createOptions(obj, user_id))[activity_id];

    const {
      contact_ids: new_contact_ids,
      influencer_ids: new_influencer_ids,
      user_ids: new_user_ids,
    } = this.optionIdsToFetch(response.options);

    const { contact_data_dict, influencer_data_dict, user_data_dict } =
      await this.fetchOptionsData(
        new_user_ids,
        new_contact_ids,
        new_influencer_ids,
        user_id,
      );

    response.options = await this.optionsDataFormatter(
      response.options,
      contact_data_dict,
      user_data_dict,
      influencer_data_dict,
    );

    // update shuffle count && options
    let params_n = 0;
    let params = [];
    let newOrd = questionSeriesSlot(nextRange) * 4 - 3;
    response.options.map((r, idx) => {
      let user_id = null;
      let contact_id = null;
      let influencer_id = null;
      switch (r.type) {
        case OptionTypeEnum.friend:
          user_id = r.referrer_id;
          break;
        case OptionTypeEnum.contact:
          contact_id = r.referrer_id;
          break;
        case OptionTypeEnum.incontact:
          user_id = r.referrer_id;
          break;
        case OptionTypeEnum.influencer:
          influencer_id = r.referrer_id;
          break;
      }
      params.push(
        ...[activity_id, r.type, newOrd++, user_id, contact_id, influencer_id],
      );
    });
    let queryResponse = await this.questionsRepo.query(
      `
      with
        dd as (
          UPDATE
            activity
          set
            shuffle_count = coalesce(shuffle_count,0) + 1
          where
            id = $1
        )
      INSERT INTO
        activities_options(
          activity_id,
          option_type,
          "order",
          user_id,
          contact_id,
          influencer_id
        ) VALUES ${response.options.map(
          (r) =>
            `($${++params_n},$${++params_n}, $${++params_n}, $${++params_n}, $${++params_n}, $${++params_n})`,
        )} ON CONFLICT (activity_id,"order") DO UPDATE SET 
        option_type = EXCLUDED.option_type,
        "order" = EXCLUDED."order",
        user_id = EXCLUDED.user_id,
        contact_id = EXCLUDED.contact_id,
        influencer_id = EXCLUDED.influencer_id

        RETURNING id,activity_id,"order"

      `,
      params,
    );

    const ActivityIdToOrderToOptionId = {};
    queryResponse.map((r) => {
      if (!ActivityIdToOrderToOptionId[activity_id]) {
        ActivityIdToOrderToOptionId[activity_id] = {};
      }
      ActivityIdToOrderToOptionId[activity_id][r.order] = r.id;
    });

    newOrd = questionSeriesSlot(nextRange) * 4 - 3;
    response.options.map((r, idx) => {
      r.id = +ActivityIdToOrderToOptionId[activity_id][newOrd++];
      delete r.referrer_id;
    });

    return response;
  }

  async getPolls(jwtDecoded: jwtResponseInterface) {
    const colors = [
      '#1AD3FF',
      '#C87FFF',
      '#FC669E',
      '#FF8736',
      '#FF8736',
      '#FF8736',
    ];
    let user_data = (
      await this.questionsRepo.query(
        `select um.next_polls_in,um.creation_datetime from user_master um where um.id=$1`,
        [jwtDecoded.user_id],
      )
    )[0];

    const last_poll_time = user_data.next_polls_in;
    const newUser =
      new Date(user_data.creation_datetime).getTime() - new Date().getTime() >
      24 * 60 * 60 * 1000;

    if (new Date().getTime() < new Date(last_poll_time).getTime()) {
      return {
        next_poll: new Date(last_poll_time).getTime(),
      };
    }

    await this.checkActivityKeyExists(jwtDecoded.user_id);

    const unAttemptedIds = await this.getUnattemptedIds(jwtDecoded.user_id);

    if (unAttemptedIds.length) {
      const unAttemptedQuestions: {
        id: number;
        last_option_recreated_time: Date;
        user_id: number;
        contact_id: number;
        influencer_id: number;
        order: number;
        option_type: OptionTypeEnum;
        prompt: string;
        emoji?: string;
        image_url?: string;
        shuffle_count?: number;
        option_id?: number;
      }[] = await this.questionsRepo.query(
        `
      select
        aa.id,
        aa.shuffle_count,
        aa.last_option_recreated_time,
        ab.user_id,
        ab.id as option_id,
        cb.phone_number_id as contact_id,
        ab.influencer_id,
        ab.order,
        ab.option_type,
        qq.prompt,
        qq.emoji,
        qq.image_url
      from
        activity aa
        inner join question qq on qq.id=aa.question_id
        inner join activities_options ab on ab.activity_id = aa.id
        left join contact_book cb on cb.id=ab.contact_id
      where
        aa.action is null
      and
        aa.id In(${unAttemptedIds.map((r, idx) => `$${idx + 1}`)});
        `,
        unAttemptedIds.map((r) => +r),
      );

      let to_return: {
        total_q: number;
        result: [
          {
            id?: number;
            emoji?: string;
            img_url?: string;
            total_options?: number;
            set_no?: number;
            prompt?: string;
            color?: string;
            can_rewind?: boolean;
            worth?: number;
            options?: {
              id?: number;
              type?: OptionTypeEnum;
              name?: string;
              img_url?: string;
              number?: number;
              initials?: string;
            }[];
          }?,
        ];
      } = {
        total_q: 12,
        result: [],
      };

      let unAttemptedQuestionsDict: {
        [id: number]: {
          id?: number;
          emoji?: string;
          img_url?: string;
          total_options?: number;
          set_no?: number;
          prompt?: string;
          color?: string;
          can_rewind?: boolean;
          worth?: number;
          options?: {
            id?: number;
            type?: OptionTypeEnum;
            name?: string;
            referrer_id: number;
            img_url?: string;
            number?: number;
            initials?: string;
          }[];
        };
      } = {};

      let activityIdToOptionIdDict = {};

      let to_fetch_user_ids = [];
      let to_fetch_contact_ids = [];
      let to_fetch_influencer_ids = [];

      let recreteOptionsActivityIds = [];

      for (let i = 0; i < unAttemptedQuestions.length; i++) {
        const que = unAttemptedQuestions[i];
        // if (
        //   new Date(que.last_option_recreated_time).getTime() -
        //     new Date().getTime() >
        //   (newUser ? 5 * 60 * 1000 : 30 * 60 * 1000)
        // ) {
        //   recreteOptionsActivityIds.push(que.id);
        //   continue;
        // }
        unAttemptedQuestionsDict[que.id] = {
          ...(unAttemptedQuestionsDict[que.id] || {}),
          id: que.id,
          can_rewind: true,
          color: colors[Math.floor(Math.random() * colors.length)],
          emoji: que.emoji,
          prompt: que.prompt,
          set_no: questionSeriesSlot(que.shuffle_count),
          img_url: AllEmojis[Math.floor(AllEmojis.length * Math.random())],
          total_options: 4,
          worth: 24,
        };

        let toCheckWithId = que.option_id;
        if (
          !activityIdToOptionIdDict[que.id] ||
          !activityIdToOptionIdDict[que.id]?.[toCheckWithId]
        ) {
          if (!activityIdToOptionIdDict[que.id]) {
            activityIdToOptionIdDict[que.id] = {};
          }
          if (!activityIdToOptionIdDict[que.id][toCheckWithId]) {
            if (unAttemptedQuestionsDict[que.id].options == null) {
              unAttemptedQuestionsDict[que.id].options = [];
            }
            let max = questionSeriesSlot(que.shuffle_count) * 4;

            unAttemptedQuestionsDict[que.id].options[
              (que.order - (max - 3)) % 4
            ] = {
              id: que.option_id,
              referrer_id: que.user_id || que.contact_id || que.influencer_id,
              type: que.option_type,
            };

            activityIdToOptionIdDict[que.id][toCheckWithId] = 1;

            switch (que.option_type) {
              case OptionTypeEnum.friend:
                to_fetch_user_ids.push(que.user_id);
                break;
              case OptionTypeEnum.contact:
                to_fetch_contact_ids.push(que.contact_id);
                break;
              case OptionTypeEnum.incontact:
                to_fetch_user_ids.push(que.user_id);
                break;
              case OptionTypeEnum.influencer:
                to_fetch_influencer_ids.push(que.influencer_id);
                break;
            }
          }
        }
      }

      const { contact_data_dict, influencer_data_dict, user_data_dict } =
        await this.fetchOptionsData(
          to_fetch_user_ids,
          to_fetch_contact_ids,
          to_fetch_influencer_ids,
          jwtDecoded.user_id,
        );

      let dict_keys = Object.keys(unAttemptedQuestionsDict).map((r) => r);
      for (let i = 0; i < dict_keys.length; i++) {
        let data = unAttemptedQuestionsDict[dict_keys[i]];
        try {
          data.options = await this.optionsDataFormatter(
            data.options,
            contact_data_dict,
            user_data_dict,
            influencer_data_dict,
          );
        } catch (e) {
          recreteOptionsActivityIds.push(data.id);
        }
      }

      if (recreteOptionsActivityIds.length) {
        // create options
      }

      for (let i = 0; i < dict_keys.length; i++) {
        let activity_id = dict_keys[i];
        to_return.result.push({
          ...unAttemptedQuestionsDict[activity_id],
          options: unAttemptedQuestionsDict[activity_id].options.map((r) => {
            return {
              id: r.id,
              type: r.type,
              name: r.name || 'dd',
              img_url: null,
              number: r.number,
              initials: r.initials,
            };
          }),
        });
      }

      // @ts-ignore
      to_return.result = shuffle(to_return.result);

      to_return.result.map((r) => {
        r.options.map((rrr) => console.log(rrr.img_url));
      });

      return to_return;
    }

    let crossGender = (
      await this.questionsRepo.query(
        `
    select
      um.gender
    from
      user_master um
    where
      um.id = $1
      `,
        [jwtDecoded.user_id],
      )
    )[0];

    let seen_questions = await this.cacheHelperService.Lrange(
      this.cacheHelperService.seenQuestionsList + jwtDecoded.user_id,
      0,
      -1,
    );

    // TODO:  product integration
    let random_questions = await this.questionsRepo.query(
      `select * from question qq ${
        seen_questions.length
          ? `where qq.id Not In (${seen_questions.map(
              (r, idx) => `$${idx + 1}`,
            )})`
          : ``
      } order by random() limit 12`,
      [...seen_questions],
    );

    let random_friends = await this.searchService.getRandomOrderFriends(
      jwtDecoded.user_id,
      RelationsStatusEnum.approved,
      144,
    );

    let random_contacts = await this.searchService.getRandomContactsUser(
      jwtDecoded.user_id,
      'both',
      144,
    );

    let to_return: {
      total_q: number;
      result?: [
        {
          id?: number;
          emoji?: string;
          img_url?: string;
          total_options?: number;
          set_no?: number;
          prompt?: string;
          options?: {
            id?: number;
            type?: OptionTypeEnum;
            name?: string;
            referrer_id: number;
            img_url?: string;
            number?: number;
          }[];
          color?: string;
          can_rewind?: boolean;
          worth?: number;
        }?,
      ];
    } = {
      total_q: 12,
      result: [],
    };

    let prompt_to_id_dict = {};

    for (let i = 0; i < random_questions.length; i++) {
      let question: Question = random_questions[i];
      question.image_url =
        AllEmojis[Math.floor(AllEmojis.length * Math.random())];
      let options: {
        id?: number;
        type?: OptionTypeEnum;
        name?: string;
        referrer_id: number;
        img_url?: string;
        number?: number;
        initials?: string;
      }[] = [];

      random_friends = shuffle(random_friends);
      random_contacts = shuffle(random_contacts);

      prompt_to_id_dict[question.prompt] = question.id;

      // target gender
      let genders = [];
      if (question.target == QuestionsTargetTypeEnum.ANY) {
        genders = [GenderEnum.female, GenderEnum.male, GenderEnum.nonbinary];
      } else if (question.target == QuestionsTargetTypeEnum.FEMALE) {
        genders = [GenderEnum.female];
      } else if (question.target == QuestionsTargetTypeEnum.MALE) {
        genders = [GenderEnum.male];
      } else {
        if (crossGender == GenderEnum.male) {
          genders = [GenderEnum.female];
        } else if (crossGender == GenderEnum.female) {
          genders = [GenderEnum.male];
        } else {
          genders = [GenderEnum.male, GenderEnum.female];
        }
      }

      // if (random_friends.length) {
      //   random_friends.slice(0, 4).map((r) => {
      //     options.push({
      //       id: null,
      //       referrer_id: r,
      //       type: OptionTypeEnum.friend,
      //     });
      //   });
      // }

      // if (options.length < 4) {
      //   random_contacts.slice(0, 4).map((r) => {
      //     options.push({
      //       referrer_id: r?.on_app_id || r?.number,
      //       id: null,
      //       type: r?.on_app_id
      //         ? OptionTypeEnum.incontact
      //         : OptionTypeEnum.contact,
      //     });
      //   });
      // }

      if (options.length < 4) {
        const influencers = await this.getInfluencerData([]);
        let influencers_list = [];
        Object.keys(influencers).map((r) =>
          influencers_list.push(influencers[r]),
        );
        influencers_list = shuffle(influencers_list);
        influencers_list = influencers_list.splice(0, 4);
        options.push(
          ...influencers_list,
          // ...[
          //   {
          //     referrer_id: 111,
          //     img_url:
          //       'https://portfolio.example.invalid/user_profile_pic/TAnmay.png',
          //     name: 'Tanmay Bhat',
          //     type: OptionTypeEnum.influencer,
          //     number: 999999999,
          //   },
          //   {
          //     referrer_id: 112,
          //     img_url:
          //       'https://portfolio.example.invalid/user_profile_pic/CArry.png',
          //     name: 'Carry  Minati',
          //     type: OptionTypeEnum.influencer,
          //     number: 9999999999,
          //   },
          //   {
          //     referrer_id: 113,
          //     img_url:
          //       'https://portfolio.example.invalid/user_profile_pic/Bb.png',
          //     name: 'Bhuvan Bam',
          //     type: OptionTypeEnum.influencer,
          //     number: 9999999999,
          //   },
          //   {
          //     referrer_id: 114,
          //     img_url:
          //       'https://portfolio.example.invalid/user_profile_pic/Sara.png',
          //     name: 'Sara Ali Khan',
          //     type: OptionTypeEnum.influencer,
          //     number: 9999999999,
          //   },
          // ],
        );
      }

      options = options.slice(0, 4);

      to_return.result.push({
        color: colors[Math.floor(Math.random() * colors.length)],
        emoji: question.emoji,
        img_url: question.image_url,
        prompt: question.prompt,
        options: options,
        set_no: 1,
        total_options: 4,
        worth: 6,
      });
    }

    if (to_return.result.length) {
      let params = [];
      to_return.result.map((r) => {
        params.push(...[jwtDecoded.user_id, prompt_to_id_dict[r.prompt]]);
      });
      let n = 0;

      let total_options = [];
      to_return.result.map((r) => total_options.push(...r.options));

      const { contact_ids, influencer_ids, user_ids } =
        this.optionIdsToFetch(total_options);

      const { contact_data_dict, influencer_data_dict, user_data_dict } =
        await this.fetchOptionsData(
          user_ids,
          contact_ids,
          influencer_ids,
          jwtDecoded.user_id,
        );

      to_return.result.map((r) => {
        r.options = this.optionsDataFormatter(
          r.options,
          contact_data_dict,
          user_data_dict,
          influencer_data_dict,
        );
      });

      await this.questionsRepo.manager.transaction(async (qq) => {
        let query_result = await qq.query(
          `
      INSERT INTO
        activity(attempter_user_id, question_id, creation_datetime)
      VALUES
        ${to_return.result.map((r) => `($${++n},$${++n},now())`)} RETURNING id,
        question_id;
          `,
          params,
        );
        const question_id_to_activity_id_dict = {};

        query_result.map((r) => {
          question_id_to_activity_id_dict[r.question_id] = r.id;
        });

        to_return.result.map((r) => {
          r.id = question_id_to_activity_id_dict[prompt_to_id_dict[r.prompt]];
        });

        n = 0;
        let paramsOptions = [];
        let query = [];
        to_return.result.map((r) => {
          r.options.map((rr, idx) => {
            let user_id = null;
            let contact_id = null;
            let influencer_id = null;
            switch (rr.type) {
              case OptionTypeEnum.friend:
                user_id = rr.referrer_id;
                break;
              case OptionTypeEnum.contact:
                contact_id = rr.referrer_id;
                break;
              case OptionTypeEnum.incontact:
                user_id = rr.referrer_id;
                break;
              case OptionTypeEnum.influencer:
                influencer_id = rr.referrer_id;
                break;
            }
            paramsOptions.push(
              r.id,
              rr.type,
              idx + 1,
              user_id,
              contact_id,
              influencer_id,
            );

            query.push(`($${++n},$${++n},$${++n},$${++n},$${++n},$${++n})`);
          });
        });

        let optionsData = await qq.query(
          `
        INSERT into
          activities_options(
            activity_id,
            option_type,
            "order",
            user_id,
            contact_id,
            influencer_id
          )VALUES ${query.join(',')} RETURNING id,activity_id,"order"
          `,
          paramsOptions,
        );

        const activityIdToOrderToOptionId = {};

        optionsData.map((r) => {
          if (!activityIdToOrderToOptionId[r.activity_id]) {
            activityIdToOrderToOptionId[r.activity_id] = {};
          }
          activityIdToOrderToOptionId[r.activity_id][r.order] = r.id;
        });

        to_return.result.map((r) => {
          r.options.map((rr, idx) => {
            rr.id = activityIdToOrderToOptionId[r.id][idx + 1];
            delete rr.referrer_id;
          });
        });

        const membersNotExists =
          (await this.cacheHelperService.sCard(
            this.cacheHelperService.pendingQuestionsList + jwtDecoded.user_id,
          )) == 0;

        if (membersNotExists == false) {
          throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
        }

        await this.cacheHelperService.addToSet(
          this.cacheHelperService.pendingQuestionsList + jwtDecoded.user_id,
          to_return.result.map((r) => r.id),
        );
      });
    }

    to_return.result.map((r) => {
      r.options.map((rrr) => console.log(rrr.img_url));
    });

    return to_return;
  }

  async checkActivityKeyExists(user_id: number) {
    const key = this.cacheHelperService.pendingQuestionsList + user_id;
    let exists = await this.cacheHelperService.keyExists(key);

    if (!exists) {
      let result = await this.questionsRepo.query(
        `select
  id
from
  activity aa
where
  aa.action is null
  and aa.attempter_user_id = $1;`,
        [user_id],
      );
      if (result.length) {
        await this.cacheHelperService.addToSet(
          key,
          result.map((r) => r.id),
        );
      }
    }
  }

  async attemptQuestion(
    attemptQuestionDto: AttemptQuestionDto,
    user_id: number,
  ) {
    console.time('start');
    const { activity_id, option_id } = attemptQuestionDto;

    let nextPollIn;
    let coins = 0;

    await this.questionsRepo.manager.transaction(async (qq) => {
      console.time('query');
      let result = (
        await qq.query(
          `
 WITH
  curr_ord AS (
    SELECT
  coalesce(shuffle_count, 0) as shuffle_count,
  qq.genre as genre
FROM
  activity aa
  inner join question qq on qq.id = aa.question_id
WHERE
  aa.id = $1
  ),
  dd AS (
    UPDATE activities_options
    SET selected = true
    WHERE activities_options.activity_id = $1
      AND activities_options.id = $2
      AND $2 IS NOT NULL
      AND activities_options.order IN (
        SELECT generate_series(
          (SELECT series_value(shuffle_count) FROM curr_ord) * 4 - 3,
          (SELECT series_value(shuffle_count) FROM curr_ord) * 4
        )
      )
    RETURNING activities_options.id
  ),
  pn_id as (
    select
      CASE
        WHEN um.id is not null THEN um.phone_number_id
        else cb.phone_number_id
      end as number_id,
      um2.phone_number_id as self_user_pn_id,
      um.id as other_user_id
    from
      activities_options ao
      left join contact_book cb on cb.id = ao.contact_id
      left join user_master um on um.id = ao.user_id
      left join user_master um2 on um2.id = $4
    where
      ao.id = $2
  )
UPDATE activity
SET selection_time = NOW(),
    action = $3
WHERE activity.id = $1
RETURNING (SELECT * FROM dd) AS activities_options_id, (select number_id from pn_id) as other_user_pn_id,(select self_user_pn_id from pn_id) as self_user_pn_id,(select other_user_id from pn_id) as other_user_id, (select genre from curr_ord) as q_type,selection_time,question_id;

        `,
          [
            activity_id,
            option_id,
            option_id
              ? ActivtiesActionTypeEnum.ATTEMPTED
              : ActivtiesActionTypeEnum.SKIPPED,
            user_id,
          ],
        )
      )[0]?.[0];
      console.timeEnd('query');

      if (!result?.activities_options_id) {
        if (option_id) {
          throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
        }
      }

      console.time('redis');
      await this.checkActivityKeyExists(user_id);
      let redisRemove = await this.cacheHelperService.sRem(
        this.cacheHelperService.pendingQuestionsList + user_id,
        activity_id,
      );
      if (!redisRemove) {
        throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
      }
      let members = await this.cacheHelperService.sCard(
        this.cacheHelperService.pendingQuestionsList + user_id,
      );
      console.timeEnd('redis');

      coins = (12 - members) * 2;

      if (members == 0) {
        nextPollIn = (
          await qq.query(
            `UPDATE user_master set next_polls_in=now() + interval '1 hour' where id=$1 RETURNING next_polls_in`,
            [user_id],
          )
        )[0]?.next_polls_in;
      }
      if (result.other_user_pn_id) {
        const document = {
          id: activity_id,
          selected_user_id: result.other_user_id,
          selected_number_id: result.other_user_pn_id,
          from_user_id: user_id,
          from_number_id: result.self_user_pn_id,
          type: result.q_type,
          activity_id: activity_id,
          question_id: result.question_id,
          selected_time: new Date(result.selection_time).getTime(),
        };
        console.time('es');
        await this.searchService.indexDocument(
          document,
          ElasticSearchEnumValues.activity_idx,
        );
        console.timeEnd('es');
      }
    });

    console.timeEnd('start');
    return { coins: coins, next_poll_in: new Date(nextPollIn).getTime() };
    //  notif and other
  }

  async getProductQuestion(user_id: number) {
    const question = await this.questionsRepo.query(`
      select
        qq.id,
        qq.prompt,
        qq.emoji,
        qq.image_url
      from
        question qq
      order by
        random()
      limit
        ${getProductQuestion};
    `);

    const result: {
      max_result: number;
      questions: {
        id?: number;
        prompt?: string;
        emoji?: string;
        img_url?: string;
        total_options: number;
      }[];
    } = {
      max_result: getProductQuestion,
      questions: [],
    };

    question.map((r) => {
      result.questions.push({
        id: r.id,
        emoji: r.emoji,
        img_url: ImagekitCustomTransformer(r.image_url, {}),
        prompt: r.prompt,
        total_options: 4,
      });
    });

    return result;
  }
}
