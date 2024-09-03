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
import { Between, EntityManager, Exclusion, Repository } from 'typeorm';
import { generateRandomNumber } from '../utils/random_number_generator.util';
import {
  ActivityRevealType,
  OptionTypeEnum,
  QuestionsGenreTypeEnum,
  QuestionsTargetTypeEnum,
} from './enums/questions.enum';
import {
  CacheHelperService,
  eventDataListenerNameEnum,
  OptionsPickedEventData,
} from '../cache_helper/cache_helper.service';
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
import internal from 'stream';
import { weightedRandomSelect } from '../utils/weighted_random_select.util';
import { GradeStatusEnum } from '../phase_of_life/enums/grade_status.enum';
import { InstitutionTypeEnum } from '../institution/enums/institution_type.enum';

const randomTypeDataTtl = 24 * 60 * 60 * 1000;

export const newUserTime = 24 * 60 * 60 * 1000;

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

const SelectedNotifTitle = [
  {
    title: "Yap Yap! You've just become someone's favorite! 💖",
    body: 'Curious who? Tap to reveal.',
  },
  {
    title: 'You’re on someone’s mind right now! 🧠',
    body: 'Discover who’s thinking about you.',
  },
  {
    title: 'Something exciting just happened on Yap! 😍',
    body: 'Someone’s crushing—find out who!',
  },
  {
    title: 'Yap Yap! You’re stealing the spotlight! 🌟',
    body: "Someone's talking, and it’s all about you.",
  },
  {
    title: 'A special mention just for you! 🔥',
    body: 'Want to see who said what?',
  },
  {
    title: "Yap’s buzzing—you're at the center of it! 🐝",
    body: 'See who’s been spreading the word.',
  },
  {
    title: 'Someone couldn’t keep quiet about you! 🤫',
    body: 'Uncover what’s being said.',
  },
  {
    title: 'Yap Yap! Someone thinks you’re amazing! 😎',
    body: 'Ready to find out who?',
  },
  {
    title: 'This could make your day! ✨',
    body: 'Someone just dropped a compliment.',
  },
  {
    title: 'You’re in the spotlight on Yap! 🎤',
    body: 'Check out who’s been talking about you.',
  },
];

export enum selectedFromCategoryEnum {
  global = 'global',
  special = 'special',
  newOrRandom = 'newOrRandom',
  personalized = 'personalized',
  targeted = 'targeted',
}

export const measure: {
  [key: string]: {
    [key: string]: string[];
  };
} = {
  college: {
    year1: ['year2', 'year3', 'year4'],
    year2: ['year1', 'year3', 'year4'],
    year3: ['year2', 'year4', 'year1'],
    year4: ['year3', 'year2', 'year1'],
  },
  school: {
    grade9: ['grade10', 'grade11'],
    grade10: ['grade9', 'grade11'],
    grade11: ['grade10', 'grade12'],
    grade12: ['grade11', 'grade10'],
  },
};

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
    const { activity_id, option_id } = attemptQuestionDto;

    let nextPollIn;
    let coins = 0;

    await this.questionsRepo.manager.transaction(async (qq) => {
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
              um.id as other_user_id,
              fh.fcm_token
            from
              activities_options ao
              left join contact_book cb on cb.id = ao.contact_id
              left join user_master um on um.id = ao.user_id
              left join fcm_handler fh on fh.user_id=um.id
              left join user_master um2 on um2.id = $4
            where
              ao.id = $2
          )
        UPDATE activity
        SET selection_time = NOW(),
            action = $3
        WHERE activity.id = $1
        RETURNING (SELECT * FROM dd) AS activities_options_id, (select number_id from pn_id) as other_user_pn_id,(select fcm_token from pn_id) as other_user_fcm_token,(select self_user_pn_id from pn_id) as self_user_pn_id,(select other_user_id from pn_id) as other_user_id, (select genre from curr_ord) as q_type,selection_time,question_id;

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

      if (!result?.activities_options_id) {
        if (option_id) {
          throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
        }
      }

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

      coins = (12 - members) * 2;

      if (members == 0) {
        await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.new_yaps>(
          `new_polls_after_hr_${user_id}`,
          { for_user_id: user_id },
          eventDataListenerNameEnum.new_yaps,
          new Date().getTime() + 1.5 * 60 * 60 * 1000,
        );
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
        await this.searchService.indexDocument(
          document,
          ElasticSearchEnumValues.activity_idx,
        );
      }

      if (attemptQuestionDto.option_id) {
        await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.options_selected_events>(
          `selected_user_${Math.random()}_${user_id}`,
          {
            activity_id: attemptQuestionDto.activity_id,
            self_user_id: user_id,
            time: new Date().toISOString(),
          },
          eventDataListenerNameEnum.options_selected_events,
          new Date().getTime(),
        );
      }

      const notif =
        SelectedNotifTitle[
          Math.floor(Math.random() * SelectedNotifTitle.length)
        ];
      await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
        `notif_${Math.random()}_${result.other_user_pn_id}`,
        {
          body: notif.body,
          title: notif.title,
          bypass_last_notification_send_duration: true,
          notification_type: 'yap_selected',
          notification_data: JSON.stringify({
            type: 'inbox_selected',
          }),
          retries: 10,
          sendDuringGoldenTime: undefined,
          user_id: result.other_user_id,
        },
        eventDataListenerNameEnum.notification_event,
      );
    });

    return { coins: coins, next_poll_in: new Date(nextPollIn).getTime() };
  }

  // async getProductQuestion(user_id: number) {
  //   const question = await this.questionsRepo.query(`
  //     select
  //       qq.id,
  //       qq.prompt,
  //       qq.emoji,
  //       qq.image_url
  //     from
  //       question qq
  //     order by
  //       random()
  //     limit
  //       ${getProductQuestion};
  //   `);

  //   const result: {
  //     max_result: number;
  //     questions: {
  //       id?: number;
  //       prompt?: string;
  //       emoji?: string;
  //       img_url?: string;
  //       total_options: number;
  //     }[];
  //   } = {
  //     max_result: getProductQuestion,
  //     questions: [],
  //   };

  //   question.map((r) => {
  //     result.questions.push({
  //       id: r.id,
  //       emoji: r.emoji,
  //       img_url: ImagekitCustomTransformer(r.image_url, {}),
  //       prompt: r.prompt,
  //       total_options: 4,
  //     });
  //   });

  //   return result;
  // }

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

  async getMoreOptions(
    activity_id: number,
    user_id: number,
    is_new_user: boolean,
  ) {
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
        key_category?: string;
        selected_from_category_type?: selectedFromCategoryEnum;
      }[];
    } = {};
    let options: {
      id: number;
      user_id: number;
      contact_id: number;
      influencer_id: number;
      referrer_id: number;
      order: number;
      option_type: OptionTypeEnum;
      option_id: number;
      shuffle_count: number;
      question_category_id: number;
      question_subcategory_id: number;
      cat_val: string;
      sub_cat_val: string;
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
        ab.option_type,
        qq.question_category_id,
        qq.question_subcategory_id,
        qc.val as cat_val,
        qsc.val as sub_cat_val
      from
        activity aa
        left join question qq on qq.id = aa.question_id
        left join question_category qc on qc.id = qq.question_category_id
        left join question_sub_category qsc on qsc.id = qq.question_subcategory_id
        left join activities_options ab on ab.activity_id = aa.id
        left join contact_book cb on cb.id = ab.contact_id
      where
        aa.action is null
        and aa.id = $1
      order by
        ab.order asc;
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

    response.options = [];

    const prevShowUserKey = 'prev_show_users' + user_id;

    const unAttemptedIds = await this.getUnattemptedIds(user_id);

    // low potential users
    const prevSuggestedUsers = await this.cacheHelperService.lRange(
      prevShowUserKey,
      0,
      -1,
    );
    const contactNumberIds = await this.searchService.getRandomContactsUser(
      user_id,
      'notOnApp',
      1000,
    );

    let excludeIds = [];

    let excludeUserIdsTemp = [];

    options.map((r) => {
      // excludeIds.push();
      if (r.user_id) excludeUserIdsTemp.push(r.user_id);
      if (r.contact_id) excludeIds.push(r.contact_id);
    });

    if (excludeUserIdsTemp.length) {
      const numberIdsFromUsersIds = await this.userService.getnumberIdtoUserId(
        excludeUserIdsTemp,
      );

      excludeUserIdsTemp.map((r) => {
        if (numberIdsFromUsersIds[r]) {
          excludeIds.push(numberIdsFromUsersIds[r]);
        }
      });
    }

    const user = await this.userService.findSelfUser(user_id);

    let optionIds = await this.getTopFourOptions(
      user_id,
      is_new_user,
      options[0].cat_val,
      options[0].sub_cat_val,
      contactNumberIds.map((r) => r.number),
      user,
      excludeIds,
      prevSuggestedUsers,
      0,
      0,
    );

    const optionsIdsNumberIdToDataMap: {
      [key: number]: {
        id: number;
        selected_from_category_type: selectedFromCategoryEnum;
        key_category: string;
      };
    } = {};

    optionIds.map((r) => {
      optionsIdsNumberIdToDataMap[r.id] = r;
    });

    let allUserIdToNumberIdMap = {};

    if (optionIds.length) {
      excludeIds.push(...optionIds);
      const data = await this.getNumberIdsOptionsData(
        optionIds.map((r) => r.id),
        user_id,
      );
      Object.keys(data.userIds).map((r) => {
        allUserIdToNumberIdMap[data.userIds[+r]] = +r;
        response.options.push({
          id: null,
          referrer_id: data.userIds[+r],
          type: OptionTypeEnum.friend,
          key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
          selected_from_category_type:
            optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
        });
      });

      data.newNumbersIds.map((r) => {
        response.options.push({
          id: null,
          referrer_id: +r,
          type: OptionTypeEnum.contact,
          key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
          selected_from_category_type:
            optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
        });
      });
    }

    if (optionIds.length < 4 || response.options.length < 4) {
      const influencers = await this.getInfluencerData([]);
      let influencers_list = [];
      Object.keys(influencers).map((r) =>
        influencers_list.push(influencers[r]),
      );
      influencers_list = shuffle(influencers_list);
      influencers_list = influencers_list.splice(0, 4);
      response.options.push(...influencers_list);
    }

    response.options = response.options.slice(0, 4);

    // let obj = {
    //   [activity_id]: {
    //     old_user_ids: user_ids,
    //     old_contact_ids: contact_ids,
    //     old_influencer_ids: influencer_ids,
    //   },
    // };
    // response.options = (await this.createOptions(obj, user_id))[activity_id];

    // const {
    //   contact_ids: new_contact_ids,
    //   influencer_ids: new_influencer_ids,
    //   user_ids: new_user_ids,
    // } = this.optionIdsToFetch(response.options);

    // const { contact_data_dict, influencer_data_dict, user_data_dict } =
    //   await this.fetchOptionsData(
    //     new_user_ids,
    //     new_contact_ids,
    //     new_influencer_ids,
    //     user_id,
    //   );

    // response.options = await this.optionsDataFormatter(
    //   response.options,
    //   contact_data_dict,
    //   user_data_dict,
    //   influencer_data_dict,
    // );

    // // update shuffle count && options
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

    const specialUserObj: OptionsPickedEventData[] = [];

    response.options.map((r) => {
      if (r.selected_from_category_type == selectedFromCategoryEnum.special) {
        specialUserObj.push({
          first_distance_key: r.key_category,
          number_id:
            r.type == OptionTypeEnum.contact
              ? r.referrer_id
              : allUserIdToNumberIdMap[r.referrer_id],
          time: new Date().toString(),
        });
      }
    });

    // push special user event
    if (specialUserObj.length) {
      await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.options_picked_events>(
        `selected_user_${Math.random()}_${user_id}`,
        specialUserObj,
        eventDataListenerNameEnum.options_picked_events,
      );
    }

    return response;
  }

  async getNumberIdsOptionsData(number_ids: number[], self_user_id: number) {
    const userIds = await this.userService.getUserIdsFromNumberIds(number_ids);

    let newNumbersIds = [];
    number_ids.map((r) => {
      if (!userIds[r]) {
        newNumbersIds.push(r);
      }
    });

    return { newNumbersIds, userIds };
  }

  async recreateOptions(
    questions: {
      id?: number;
      question_category_id: number;
      question_subcategory_id: number;
      cat_val: string;
      sub_cat_val: string;
      curr_slot: number;
    }[],
    isNewUser: boolean,
    user_id: number,
    contact_numbers: number[],
    user?: User,
    exclude_list = [],
    lowPotentialUsers = [],
  ) {
    const questionIdToSlot = {};
    const questionIdToOptionsMap: {
      [key: number]: {
        id?: number;
        type?: OptionTypeEnum;
        name?: string;
        referrer_id: number;
        img_url?: string;
        number?: number;
        initials?: string;
        selected_from_category_type?: selectedFromCategoryEnum;
        key_category?: string;
      }[];
    } = {};
    const userIdToNumberIdMap = {};
    for (let i = 0; i < questions.length; i++) {
      const que = questions[i];

      questionIdToSlot[que.id] = que.curr_slot;

      let options: {
        id?: number;
        type?: OptionTypeEnum;
        name?: string;
        referrer_id: number;
        img_url?: string;
        number?: number;
        initials?: string;
        selected_from_category_type?: selectedFromCategoryEnum;
        key_category?: string;
      }[] = [];

      let optionIds = await this.getTopFourOptions(
        user_id,
        isNewUser,
        que.cat_val,
        que.sub_cat_val,
        contact_numbers,
        user,
        exclude_list,
        lowPotentialUsers,
        0,
        i,
      );

      const optionsIdsNumberIdToDataMap: {
        [key: number]: {
          id: number;
          selected_from_category_type: selectedFromCategoryEnum;
          key_category: string;
        };
      } = {};
      optionIds.map((r) => {
        optionsIdsNumberIdToDataMap[r.id] = r;
      });

      if (optionIds.length) {
        exclude_list.push(...optionIds);
        const data = await this.getNumberIdsOptionsData(
          optionIds.map((r) => r.id),
          user_id,
        );
        Object.keys(data.userIds).map((r) => {
          userIdToNumberIdMap[data.userIds[+r]] = +r;
          options.push({
            id: null,
            referrer_id: data.userIds[+r],
            type: OptionTypeEnum.friend,
            key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
            selected_from_category_type:
              optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
          });
        });

        data.newNumbersIds.map((r) => {
          options.push({
            id: null,
            referrer_id: +r,
            type: OptionTypeEnum.contact,
            key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
            selected_from_category_type:
              optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
          });
        });
      }

      if (optionIds.length < 4 || options.length < 4) {
        const influencers = await this.getInfluencerData([]);
        let influencers_list = [];
        Object.keys(influencers).map((r) =>
          influencers_list.push(influencers[r]),
        );
        influencers_list = shuffle(influencers_list);
        influencers_list = influencers_list.splice(0, 4);
        options.push(...influencers_list);
      }

      options = options.slice(0, 4);

      questionIdToOptionsMap[que.id] = options;
    }

    // update bunch last_option_recreated_time

    const params = [];
    let paramsN = 0;
    const paramsStr = [];

    Object.keys(questionIdToOptionsMap).map((r) => {
      questionIdToOptionsMap[+r].map((opt, idx) => {
        paramsStr.push(
          `($${++paramsN},$${++paramsN},$${++paramsN},$${++paramsN},$${++paramsN},$${++paramsN},$${++paramsN},$${++paramsN})`,
        );
        let opt_user_id =
          opt.type == OptionTypeEnum.friend || OptionTypeEnum.incontact
            ? opt.referrer_id
            : null;
        let opt_contact_id =
          opt.type == OptionTypeEnum.contact ? opt.referrer_id : null;
        let opt_influencerId =
          opt.type == OptionTypeEnum.influencer ? opt.referrer_id : null;
        params.push(
          ...[
            r,
            opt.type,
            questionIdToSlot[+r] * 4 + idx,
            opt_user_id,
            opt_contact_id,
            opt_influencerId,
            opt.selected_from_category_type,
            opt.key_category,
          ],
        );
      });
    });

    await this.questionsRepo.query(`
        with
          updt_bunch as (
            UPDATE
              activity
            set
              activity.last_option_recreated_time = now()
            where
              id IN (${questions.map((r, idx) => `$${idx + 1}`)})
          )
        INSERT INTO
          activities_options (
            activity_id,
            option_type,
            "order",
            user_id,
            contact_id,
            influencer_id,
            selected_from_type,
            key_category
          )
        values
          ${paramsStr.join(',')}

          ON CONFLICT (activity_id,"order") DO UPDATE SET  option_type = EXCLUDED.option_type, user_id = EXCLUDED.user_id, contact_id = EXCLUDED.contact_id, influencer_id = EXCLUDED.influencer_id, selected_from_type = EXCLUDED.selected_from_type, key_category = EXCLUDED.key_category

      `);

    let specialUserObj: OptionsPickedEventData[] = [];

    Object.keys(questionIdToOptionsMap).map((r) => {
      questionIdToOptionsMap[+r].map((opt) => {
        if (
          opt.selected_from_category_type == selectedFromCategoryEnum.special
        ) {
          specialUserObj.push({
            first_distance_key: opt.key_category,
            number_id:
              opt.type == OptionTypeEnum.contact
                ? opt.referrer_id
                : userIdToNumberIdMap[opt.referrer_id],
            time: new Date().toISOString(),
          });
        }
      });
    });

    if (specialUserObj.length) {
      await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.options_picked_events>(
        `selected_user_${Math.random()}_${user_id}`,
        specialUserObj,
        eventDataListenerNameEnum.options_picked_events,
      );
    }

    return questionIdToOptionsMap;
  }

  async getPollsNew(jwtDecoded: jwtResponseInterface) {
    const colors = [
      '#1AD3FF',
      '#C87FFF',
      '#FC669E',
      '#FF8736',
      '#FF8736',
      '#FF8736',
    ];

    const user = await this.userService.findSelfUser(jwtDecoded.user_id);
    // let user_data = (
    //   await this.questionsRepo.query(
    //     `select um.next_polls_in,um.creation_datetime from user_master um where um.id=$1`,
    //     [jwtDecoded.user_id],
    //   )
    // )[0];

    const prevShowUserKey = 'prev_show_users' + jwtDecoded.user_id;

    const last_poll_time = user.next_polls_in;
    const newUser =
      new Date(user.creation_datetime).getTime() - new Date().getTime() >
      newUserTime;

    if (new Date().getTime() < new Date(last_poll_time).getTime()) {
      return {
        next_poll: new Date(last_poll_time).getTime(),
      };
    }

    await this.checkActivityKeyExists(jwtDecoded.user_id);

    const unAttemptedIds = await this.getUnattemptedIds(jwtDecoded.user_id);

    // low potential users
    const prevSuggestedUsers = await this.cacheHelperService.lRange(
      prevShowUserKey,
      0,
      -1,
    );
    const contactNumberIds = await this.searchService.getRandomContactsUser(
      jwtDecoded.user_id,
      'notOnApp',
      1000,
    );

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
        question_category_id: number;
        question_subcategory_id: number;
        cat_val: string;
        sub_cat_val: string;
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
        qq.image_url,
        qq.question_category_id,
        qq.question_subcategory_id,
        qc.val as cat_val,
        qsc.val as sub_cat_val
      from
        activity aa
        inner join question qq on qq.id = aa.question_id
        inner join activities_options ab on ab.activity_id = aa.id
        left join contact_book cb on cb.id = ab.contact_id
        left join question_category qc on qc.id = qq.question_category_id
        left join question_sub_category qsc on qsc.id = qq.question_subcategory_id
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

      let recreteOptionsActivityIds: {
        id?: number;
        question_category_id: number;
        question_subcategory_id: number;
        cat_val: string;
        sub_cat_val: string;
        curr_slot: number;
      }[] = [];

      const questionIdToCatVals: {
        [key: number]: {
          question_category_id: number;
          question_subcategory_id: number;
          cat_val: string;
          sub_cat_val: string;
          curr_slot: number;
        };
      } = {};

      const currentExcludeListsMap = {
        user_ids: [],
        number_ids: [],
      };

      for (let i = 0; i < unAttemptedQuestions.length; i++) {
        const que = unAttemptedQuestions[i];

        questionIdToCatVals[que.id] = {
          question_category_id: que.question_category_id,
          question_subcategory_id: que.question_subcategory_id,
          cat_val: que.cat_val,
          sub_cat_val: que.sub_cat_val,
          curr_slot: questionSeriesSlot(que.shuffle_count),
        };
        if (
          new Date(que.last_option_recreated_time).getTime() -
            new Date().getTime() >
          (newUser ? 5 * 60 * 1000 : 30 * 60 * 1000)
        ) {
          recreteOptionsActivityIds.push({
            id: que.id,
            question_category_id: que.question_category_id,
            question_subcategory_id: que.question_subcategory_id,
            cat_val: que.cat_val,
            sub_cat_val: que.sub_cat_val,
            curr_slot: questionSeriesSlot(que.shuffle_count),
          });

          continue;
        }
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
                currentExcludeListsMap.user_ids.push(que.user_id);
                break;
              case OptionTypeEnum.contact:
                to_fetch_contact_ids.push(que.contact_id);
                currentExcludeListsMap.number_ids.push(que.contact_id);
                break;
              case OptionTypeEnum.incontact:
                to_fetch_user_ids.push(que.user_id);
                currentExcludeListsMap.user_ids.push(que.user_id);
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
        let data = unAttemptedQuestionsDict[+dict_keys[+i]];
        try {
          data.options = await this.optionsDataFormatter(
            data.options,
            contact_data_dict,
            user_data_dict,
            influencer_data_dict,
          );
        } catch (e) {
          recreteOptionsActivityIds.push({
            id: data.id,
            question_category_id:
              questionIdToCatVals[data.id].question_category_id,
            question_subcategory_id:
              questionIdToCatVals[data.id].question_subcategory_id,
            cat_val: questionIdToCatVals[data.id].cat_val,
            sub_cat_val: questionIdToCatVals[data.id].sub_cat_val,
            curr_slot: questionIdToCatVals[data.id].curr_slot,
          });
        }
      }

      let recreateOptionsMap = {};

      if (recreteOptionsActivityIds.length) {
        const numberIdsMap = await this.userService.getnumberIdtoUserId(
          currentExcludeListsMap.user_ids,
        );
        let allNumbersIds = currentExcludeListsMap.number_ids;
        currentExcludeListsMap.user_ids.map((r) => {
          allNumbersIds.push(numberIdsMap[r]);
        });
        allNumbersIds = allNumbersIds.filter((r) => r);
        recreateOptionsMap = this.recreateOptions(
          recreteOptionsActivityIds,
          newUser,
          jwtDecoded.user_id,
          contactNumberIds.map((r) => r.number),
          user,
          allNumbersIds,
          prevSuggestedUsers,
        );
      }

      for (let i = 0; i < dict_keys.length; i++) {
        let activity_id = dict_keys[i];
        to_return.result.push({
          ...unAttemptedQuestionsDict[activity_id],
          options: unAttemptedQuestionsDict[activity_id].options.map((r) => {
            return {
              id: recreateOptionsMap[activity_id]?.id ?? r.id,
              type: recreateOptionsMap[activity_id]?.type ?? r.type,
              name: recreateOptionsMap[activity_id]?.name ?? (r.name || 'dd'),
              img_url: recreateOptionsMap[activity_id]?.img_url ?? r.img_url,
              number: recreateOptionsMap[activity_id]?.number ?? r.number,
              initials: recreateOptionsMap[activity_id]?.initials ?? r.initials,
            };
          }),
        });
      }

      // @ts-ignore
      to_return.result = shuffle(to_return.result);

      return to_return;
    }

    let seen_questions = await this.cacheHelperService.Lrange(
      this.cacheHelperService.seenQuestionsList + jwtDecoded.user_id,
      0,
      -1,
    );

    // TODO: product integration

    let random_questions: {
      id?: number;
      image_url?: string;
      prompt?: string;
      emoji?: string;
      target?: QuestionsTargetTypeEnum;
      genre?: QuestionsGenreTypeEnum;
      question_category_id: number;
      question_subcategory_id: number;
      creation_datetime?: Date;
      cat_val: string;
      sub_cat_val: string;
      target_user_id?: number;
      upr_id?: number;
    }[] = [];
    const productQuesrtions = await this.getProductQuestions(
      jwtDecoded.user_id,
    );

    random_questions = await this.questionsRepo.query(
      `select
        qq.*,
        qc.val as cat_val,
        qsc.val as sub_cat_val
      from
        question qq
        left join question_category qc on qc.id=qq.question_category_id
        left join question_sub_category qsc on qsc.id=qq.question_subcategory_id ${
          seen_questions.length
            ? `where qq.id Not In (${seen_questions.map(
                (r, idx) => `$${idx + 1}`,
              )})`
            : ``
        } order by random() limit ${12 - productQuesrtions.length}`,
      [...seen_questions],
    );

    random_questions = [...random_questions, ...productQuesrtions];

    random_questions = shuffle(random_questions);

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
            selected_from_category_type?: selectedFromCategoryEnum;
            key_category?: string;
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

    const excludeList = [];

    const userIdToNumberIdMap = {};

    for (let i = 0; i < random_questions.length; i++) {
      let question = random_questions[i];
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
        selected_from_category_type?: selectedFromCategoryEnum;
        key_category?: string;
      }[] = [];
      // ! removed target gen logic

      let optionIds = await this.getTopFourOptions(
        jwtDecoded.user_id,
        newUser,
        question.cat_val,
        question.sub_cat_val,
        contactNumberIds.map((r) => r.number),
        user,
        excludeList,
        prevSuggestedUsers,
        0,
        i,
      );

      optionIds = [
        {
          id: question.target_user_id,
          key_category: null,
          selected_from_category_type: null,
        },
        ...optionIds,
      ]
        .filter((r) => r.id != null)
        .slice(0, 4);

      const optionsIdsNumberIdToDataMap: {
        [key: number]: {
          id: number;
          selected_from_category_type: selectedFromCategoryEnum;
          key_category: string;
        };
      } = {};
      optionIds.map((r) => {
        optionsIdsNumberIdToDataMap[r.id] = r;
      });

      if (optionIds.length) {
        excludeList.push(...optionIds);
        const data = await this.getNumberIdsOptionsData(
          optionIds.map((r) => r.id),
          jwtDecoded.user_id,
        );
        Object.keys(data.userIds).map((r) => {
          userIdToNumberIdMap[data.userIds[r]] = r;
          options.push({
            id: null,
            referrer_id: data.userIds[r],
            type: OptionTypeEnum.friend,
            key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
            selected_from_category_type:
              optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
          });
        });

        data.newNumbersIds.map((r) => {
          options.push({
            id: null,
            referrer_id: +r,
            type: OptionTypeEnum.contact,
            key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
            selected_from_category_type:
              optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
          });
        });
      }

      if (optionIds.length < 4 || options.length < 4) {
        const influencers = await this.getInfluencerData([]);
        let influencers_list = [];
        Object.keys(influencers).map((r) =>
          influencers_list.push(influencers[r]),
        );
        influencers_list = shuffle(influencers_list);
        influencers_list = influencers_list.splice(0, 4);
        options.push(...influencers_list);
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
        const specialUserEvents: OptionsPickedEventData[] = [];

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

        if (productQuesrtions.length) {
          await qq.query(
            `
        UPDATE
          user_product_relation
        set
          count = user_product_relation.count - 1
        where
          id IN (${productQuesrtions.map((r, idx) => `$${idx + 1}`)})
            `,
            productQuesrtions.map((r) => r.upr_id),
          );
        }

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
            specialUserEvents.push({
              first_distance_key: rr.key_category,
              number_id:
                rr.type == OptionTypeEnum.contact
                  ? rr.referrer_id
                  : userIdToNumberIdMap[rr.referrer_id],
              time: new Date().toString(),
            });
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
              rr.selected_from_category_type,
              rr.key_category,
            );

            query.push(
              `($${++n},$${++n},$${++n},$${++n},$${++n},$${++n},$${++n},$${++n})`,
            );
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
            influencer_id,
            selected_from_type,
            key_category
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

        if (specialUserEvents.length)
          await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.options_picked_events>(
            `selected_user_${Math.random()}_${jwtDecoded.user_id}`,
            specialUserEvents,
            eventDataListenerNameEnum.options_picked_events,
          );
      });
    }

    return to_return;
  }

  async getProductQuestions(user_id: number) {
    const questions = await this.questionsRepo.query(
      `
        with
          dd as (
            select
              DISTINCT ON (upr.user_id) upr.id,
              upr.question_id,
              upr.user_id
            from
              user_product_relation upr
            where
              upr.target_user_id = $1
              and upr.feature_id = 5
              and upr.count > 0
            limit
              12
          ), updt_data as (
            UPDATE
              user_product_relation
            set
              count = user_product_relation.count - 1
            where
              id in (
                select
                  dd.id
                from
                  dd
              ) and false
          )
        select
          dd.id as upr_id,
          dd.user_id as target_user_id,
          qq.*,
          qc.val as cat_val,
          qsc.val as sub_cat_val
        from
          dd
          left join question qq on qq.id = dd.question_id
          left join question_category qc on qc.id = qq.question_category_id
          left join question_sub_category qsc on qsc.id = qq.question_subcategory_id
      `,
      [user_id],
    );

    const dataToReturn: {
      id?: number;
      image_url?: string;
      prompt?: string;
      emoji?: string;
      target?: QuestionsTargetTypeEnum;
      genre?: QuestionsGenreTypeEnum;
      question_category_id: number;
      question_subcategory_id: number;
      creation_datetime?: Date;
      cat_val: string;
      sub_cat_val: string;
      target_user_id?: number;
      upr_id?: number;
    }[] = [...questions];

    return dataToReturn;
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
              img_url: r.img_url,
              number: r.number,
              initials: r.initials,
            };
          }),
        });
      }

      // @ts-ignore
      to_return.result = shuffle(to_return.result);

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

    return to_return;
  }

  async getTopFourOptions(
    user_id: number,
    is_new_user: boolean,
    question_type: string,
    question_sub_type: string,
    contact_number_ids: number[],
    user?: User,
    exclude_list = [],
    low_potential_user = [],
    shuffle_count = 0,
    question_idx = 0,
  ): Promise<
    {
      id: number;
      selected_from_category_type: selectedFromCategoryEnum;
      key_category: string;
    }[]
  > {
    //* exclude list should also have this
    const blockedUsers = await this.searchService.getDirectRelations(user_id, [
      RelationsStatusEnum.got_blocked,
      RelationsStatusEnum.has_blocked,
    ]);
    const exclude = await this.userService.getnumberIdtoUserId(blockedUsers);

    blockedUsers.map((r) => {
      if (exclude[r]) {
        exclude_list.push(exclude[r]);
      }
    });

    let getPersonalized = true;
    let getGlobal = true;
    let getNewOrRandom = true;
    let getSpecialUsers = true;

    switch (shuffle_count) {
      case 1:
        getGlobal = false;
        getSpecialUsers = false;
      case 2:
        getPersonalized = false;
        getNewOrRandom = false;
    }

    user ??= await this.userService.findSelfUser(user_id);

    let [personalizedData, globalData, specialPeople, randomOrNewData] =
      await Promise.all([
        getPersonalized
          ? this.getPersonalized(
              user_id,
              question_sub_type,
              8,
              exclude_list,
              low_potential_user,
              question_idx,
            )
          : [],
        getGlobal
          ? this.getGlobal(
              user_id,
              question_type,
              question_sub_type,
              contact_number_ids,
              8,
              exclude_list,
              low_potential_user,
              user,
            )
          : [],
        getSpecialUsers
          ? this.getSpecialUsers(
              user_id,
              question_sub_type,
              contact_number_ids,
              user,
              [],
              low_potential_user,
              8,
            )
          : [],
        getNewOrRandom
          ? this.getNewRandomPeople(
              user_id,
              question_sub_type,
              contact_number_ids,
              user,
              [],
              [],
              8,
              is_new_user,
            )
          : [],
      ]);

    const userDict = {};

    let options: {
      id: number;
      selected_from_category_type: selectedFromCategoryEnum;
      key_category: string;
    }[] = [];

    let n = 0;

    let iterations = 0;

    personalizedData = shuffle(personalizedData);
    globalData = shuffle(globalData);
    specialPeople = shuffle(specialPeople);
    randomOrNewData = shuffle(randomOrNewData);

    while (n <= 3 && iterations < 10) {
      iterations++;
      if (globalData[n++] && !userDict[globalData[n]]) {
        options.push({
          id: globalData[n],
          key_category: null,
          selected_from_category_type: selectedFromCategoryEnum.global,
        });
        userDict[globalData[n]] = 1;
      }
      if (
        specialPeople[n++]?.number_id &&
        !userDict[specialPeople[n]?.number_id]
      ) {
        options.push({
          id: specialPeople[n]?.number_id,
          key_category: specialPeople[n]?.categoryKey,
          selected_from_category_type: selectedFromCategoryEnum.special,
        });
        userDict[specialPeople[n]?.number_id] = 1;
      }
      if (personalizedData[n++] && !userDict[personalizedData[n]]) {
        options.push({
          id: personalizedData[n],
          key_category: null,
          selected_from_category_type: selectedFromCategoryEnum.personalized,
        });
        userDict[personalizedData[n]] = 1;
      }

      if (randomOrNewData[n++] && !userDict[randomOrNewData[n]]) {
        options.push({
          id: randomOrNewData[n],
          key_category: null,
          selected_from_category_type: selectedFromCategoryEnum.newOrRandom,
        });
        userDict[randomOrNewData[n]] = 1;
      }
    }

    return options;
  }

  async getPersonalized(
    user_id: number,
    question_subtype: string,
    options: number,
    exclude_list: number[],
    lowPotentialUsers: number[],
    question_idx = 0,
  ) {
    const key = user_id + question_subtype;
    const total_items = await this.cacheHelperService.zcard(key);

    const fromButtomHalf = question_idx % 2 == 0 ? false : true;
    const start = fromButtomHalf ? Math.floor(total_items / 2) : 0;
    const end = fromButtomHalf ? -1 : Math.floor(total_items / 2);
    // TODO: also from other suggested types ?? why
    // * DONE: close friend suggestionMimic

    const allNumberIds = await this.cacheHelperService.zrange(key, start, end);

    return weightedRandomSelect(
      allNumberIds,
      lowPotentialUsers,
      [],
      exclude_list,
      options,
    ).splice(0, 4);
  }

  createDistanceKey(user: User, question_subtype: string) {
    const keys = [];
    const defKey = [
      user.curr_pol.institution.id,
      question_subtype,
      user.curr_pol.grade_status,
      user.gender,
    ].join('_');

    keys.push(defKey);

    const genders = [GenderEnum.female, GenderEnum.male];

    // TODO: similar categories extenstions too
    ['gender', 'grade'].map((r) => {
      if (r == 'gender') {
        genders.map((r) => {
          const fKey = [user.curr_pol.institution.id, question_subtype];
          if (r != user.gender) {
            fKey.push(user.curr_pol.grade_status, r);
            keys.push(fKey.join('_'));
          }
        });
      } else {
        measure[user.curr_pol.institution.type]?.[
          user.curr_pol?.grade_status
        ].map((r) => {
          const fKey = [user.curr_pol.institution.id, question_subtype, r];

          keys.push([...fKey, user.gender].join('_'));
          genders.map((gen) => {
            if (gen != user.gender) {
              keys.push([...fKey, gen].join('_'));
            }
          });
        });
      }
    });

    return keys;
  }

  async getGlobal(
    user_id: number,
    question_type: string,
    question_subtype: string,
    contact_ids: number[],
    total_options = 4,
    excludeList: number[],
    lowPotentialUsers: number[],
    user?: User,
  ): Promise<number[]> {
    // crush and flirt global?
    const crushAndFlirtGlobal = await this.cacheHelperService.redisFetch(
      'cfGlobal',
    );
    if (['crush', 'flirt'].includes(question_type) && !crushAndFlirtGlobal) {
      return [];
    }

    user ??= await this.userService.findSelfUser(user_id);

    const keys = this.createDistanceKey(user, question_subtype);

    const esResult = await this.searchService.questionOptionsAdvance(
      keys,
      contact_ids,
      total_options,
      excludeList,
      lowPotentialUsers,
    );

    return esResult;
  }

  async getSpecialUsers(
    user_id: number,
    question_subtype: string,
    contact_ids: number[],
    user?: User,
    excludeList = [],
    lowPotentialUsers = [],
    total_itms = 4,
  ): Promise<{ number_id: number; categoryKey: string }[]> {
    user ??= await this.userService.findSelfUser(user_id);

    const keys = this.createDistanceKey(user, question_subtype);

    const esResult = await this.searchService.getSpecialUsers(
      keys,
      contact_ids,
      total_itms,
      undefined,
      excludeList,
      lowPotentialUsers,
    );

    return esResult;
  }

  async getNewRandomPeople(
    user_id: number,
    question_subtype: string,
    contact_number_ids: number[],
    user?: User,
    excludeList = [],
    lowPotentialUsers = [],
    total_items = 4,
    is_new_user = false,
    question_idx = 0,
  ): Promise<{ number_id: number; categoryKey?: string }[]> {
    const createRandom = is_new_user
      ? true
      : question_idx % 2 == 0
      ? true
      : false;
    if (!createRandom) {
      user ??= await this.userService.findSelfUser(user_id);

      const keys = this.createDistanceKey(user, question_subtype);

      const esResult = await this.searchService.getSpecialUsers(
        keys,
        contact_number_ids,
        total_items,
        true,
        excludeList,
        lowPotentialUsers,
      );

      return esResult;
    } else {
      const result = await this.CreateRandom(user_id, user, 4);

      return result.map((r) => {
        return {
          number_id: r,
          categoryKey: null,
        };
      });
    }
  }

  private async CreateRandom(
    user_id: number,
    user: User,
    total_len = 4,
    exclude_user_ids = [],
  ) {
    let user_ids = [];
    let numbers_ids = [];
    let influencer_ids = [];
    const randomFriends = await this.searchService.getDirectRelations(
      user_id,
      [RelationsStatusEnum.approved],
      exclude_user_ids,
      'random',
      total_len,
    );

    randomFriends.map((r) => {
      user_ids.push(r);
      total_len -= 1;
    });

    if (total_len) {
      //TODO: +2 grade if no contacts then +4
      //  same school upto distance
      const esResult =
        await this.searchService.getSchoolUsersWithNearestNeighbours(
          user.curr_pol.institution.id,
          user.curr_pol.grade_status,
          user.curr_pol.institution.type,
        );

      esResult.map((r) => {
        user_ids.push(r);
        total_len -= 1;
      });
    }

    if (total_len) {
      const esResult = await this.searchService.getRandomContactsUser(
        user_id,
        'onApp',
        4,
      );

      esResult.map((r) => {
        user_ids.push(r.on_app_id);
        total_len -= 1;
      });
    }

    user_ids = user_ids.slice(0, 4);

    const numberIdsDict = await this.searchService.getNumberIdsBasedOnUserIds(
      user_ids,
    );

    const localNumbers = [];

    user_ids.map((r) => {
      if (numberIdsDict[r]) {
        localNumbers.push(numberIdsDict[r]);
      }
    });

    numbers_ids = localNumbers;

    if (total_len) {
      const esResult = await this.searchService.getRandomContactsUser(
        user_id,
        'notOnApp',
        4,
      );
      esResult.map((r) => {
        numbers_ids.push(r.number);
        total_len -= 1;
      });
    }

    numbers_ids = numbers_ids.slice(0, 4);

    return numbers_ids;
  }

  async upsertQuestions(
    data: {
      prompt: string;
      categories: string;
      sub_categories: string;
      emoji: string;
    }[],
  ) {
    const params = [];
    const paramsStr = [];
    let paramsn = 0;

    data.map((r) => {
      params.push(r.prompt, r.categories, r.sub_categories, r.emoji);
      paramsStr.push(
        `($${++paramsn},$${++paramsn},$${++paramsn},$${++paramsn})`,
      );
      // paramsStr.push(`('${r.prompt}','${r.categories}',${})`)
    });

    const fs = require('fs');
    fs.writeFileSync(
      'questions_init',
      ` with
        input_data as (
          select
            dd.prompt,
            dd.category,
            dd.sub_category,
            dd.emoji,
            qc.id as cat_id,
            qsc.id as sub_cat_id
          from
            (
              VALUES
                ${paramsStr.join(',')}
            ) as dd(prompt, category, sub_category, emoji)
            left join question_category qc on qc.val = dd.category
            left join question_sub_category qsc on qsc.val = dd.sub_category
        ),
        insert_cat_data as (
          INSERT INTO
            question_category(val)
          select DISTINCT
            category
          from
            input_data
          where
            cat_id is null RETURNING val,
            id
        ),
        insert_sub_cat_data as (
          INSERT INTO
            question_sub_category(val)
          select DISTINCT
            sub_category
          from
            input_data
          where
            sub_cat_id is null RETURNING val,
            id
        )
      INSERT INTO
        question(
          emoji,
          prompt,
          question_category_id,
          question_subcategory_id
        )
      select
        input_data.emoji,
        input_data.prompt,
        coalesce(
          input_data.cat_id,
          (
            select
              id
            from
              insert_cat_data
            where
              insert_cat_data.val = input_data.category
          )
        ),
        coalesce(
          input_data.sub_cat_id,
          (
            select
              id
            from
              insert_cat_data
            where
              insert_cat_data.val = input_data.sub_category
          )
        )
      from
        input_data`,
    );

    await this.questionsRepo.query(
      `
      with
        input_data as (
          select
            dd.prompt,
            dd.category,
            dd.sub_category,
            dd.emoji,
            qc.id as cat_id,
            qsc.id as sub_cat_id
          from
            (
              VALUES
                ${paramsStr.join(',')}
            ) as dd(prompt, category, sub_category, emoji)
            left join question_category qc on qc.val = dd.category
            left join question_sub_category qsc on qsc.val = dd.sub_category
        ),
        insert_cat_data as (
          INSERT INTO
            question_category(val)
          select DISTINCT
            category
          from
            input_data
          where
            cat_id is null RETURNING val,
            id
        ),
        insert_sub_cat_data as (
          INSERT INTO
            question_sub_category(val)
          select DISTINCT
            sub_category
          from
            input_data
          where
            sub_cat_id is null RETURNING val,
            id
        )
      INSERT INTO
        question(
          emoji,
          prompt,
          question_category_id,
          question_subcategory_id
        )
      select
        input_data.emoji,
        input_data.prompt,
        coalesce(
          input_data.cat_id,
          (
            select
              id
            from
              insert_cat_data
            where
              insert_cat_data.val = input_data.category
          )
        ),
        coalesce(
          input_data.sub_cat_id,
          (
            select
              id
            from
              insert_cat_data
            where
              insert_cat_data.val = input_data.sub_category
          )
        )
      from
        input_data
      `,
      params,
    );
  }
}
