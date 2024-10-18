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
  dripSendEventInterface,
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
import {
  getProductQuestion,
  nonSubCategoryInverseSelectionPercetage,
  optionsRecreateTimeForNewUser,
  optionsRecreateTimeForOldUser,
  prevUserStorageTimeInSeconds,
} from '../app.constants';
import { ImagekitCustomTransformer } from '../utils/imagekitCustomTransformer.util';
import internal from 'stream';
import { weightedRandomSelect } from '../utils/weighted_random_select.util';
import { GradeStatusEnum } from '../phase_of_life/enums/grade_status.enum';
import { InstitutionTypeEnum } from '../institution/enums/institution_type.enum';
import { gradualDecayPercentage } from '../utils/gradual_decay_percentage';
import { notificationDataHandler } from '../fcm-handler/fcm-handler.service';
import { oneDayMilis } from '../utils/expiry_time.util';
import { redDotHeadersHandler } from '../utils/red_dot_headers_handler';
import { UserProductRelationsService } from '../user_product_relations/user_product_relations.service';
import { configService } from '../utils/config_service.util';
import { emojiToUrl } from '../utils/emoji_to_unicode.util';
import { globalLogger } from '../app.module';
import { randomRangeSleep } from '../utils/sleep.util';

const randomTypeDataTtl = 24 * 60 * 60 * 1000;

const newUserOptionTtlMaxMinutes = 7 * 60 * 1000;
const regularOptionTtlMaxMinutes = 15 * 60 * 1000;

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
  product_user = 'product_user',
  send_directly = 'send_directly',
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
    OTHERS: ['year1', 'year2', 'year3', 'year4'],
  },
  school: {
    grade9: ['grade10', 'grade11'],
    grade10: ['grade9', 'grade11'],
    grade11: ['grade10', 'grade12'],
    grade12: ['grade11', 'grade10'],
    OTHERS: ['grade9', 'grade10', 'grade11', 'grade12'],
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

    @Inject(forwardRef(() => UserProductRelationsService))
    private readonly userProductRelationsService: UserProductRelationsService,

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
    req: any,
    retry = false,
  ) {
    await redDotHeadersHandler(user_id, this.searchService, req);
    const { activity_id, option_id } = attemptQuestionDto;

    let nextPollIn;
    let coins = 0;

    await this.questionsRepo.manager.transaction(async (qq) => {
      const sendYapDirectlyData = await this.cacheHelperService.hgetAll(
        this.cacheHelperService.sendYapDirectlyData + user_id + activity_id,
      );
      if (Object.keys(sendYapDirectlyData)) {
        attemptQuestionDto.option_id =
          +sendYapDirectlyData['activity_options_id'];
      }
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
          UPDATE
            activities_options
          SET
            selected = true
          WHERE
            activities_options.activity_id = $1
            AND activities_options.id = $2
            AND $2 IS NOT NULL
           
             RETURNING activities_options.id
        ),
        pn_id as (
          select
            CASE
              WHEN um.id is not null THEN um.phone_number_id
              else cb.phone_number_id
            end as number_id,
            COALESCE(um.invite_hint_revealed_count,0) as invite_hint_revealed_count,
            um2.phone_number_id as self_user_pn_id,
            um2.invite_count,
            um2.gender,
            um.id as other_user_id,
            fh.fcm_token,
            ii.name as insti_name
          from
            activities_options ao
            left join contact_book cb on cb.id = ao.contact_id
            left join user_master um on um.id = ao.user_id
            left join fcm_handler fh on fh.user_id = um.id
            left join user_master um2 on um2.id = $4
            left join phase_of_life pol on pol.id = um2.curr_pol_id
            left join institution ii on ii.id = pol.institution_id
          where
            ao.activity_id=$1
            and (ao.id = $2 OR (ao.selected_from_type='${selectedFromCategoryEnum.send_directly}'::selected_from_category_enum AND ao.selected IS TRUE))

            limit 1
        ),
        updt_unseen_inbox as (
          UPDATE
            phone_number
          set
            unseen_inbox_count = coalesce(phone_number.unseen_inbox_count, 0) + 1
          where
            id = (  select
                number_id
              from
                pn_id)
        ),
        updt_um as (
          UPDATE
            user_master
          set
            invite_hint_revealed_count = COALESCE(user_master.invite_hint_revealed_count,0) + 1,
            num_of_flames=COALESCE(user_master.num_of_flames,0) + 1
          where
            user_master.phone_number_id = (
              select
                number_id
              from
                pn_id
            )
            and COALESCE(user_master.invite_hint_revealed_count,0) < 3
        )
      UPDATE
        activity
      SET
        selection_time = NOW(),
        invite_revealed = CASE
          WHEN (
            select
              invite_hint_revealed_count < 3
            from
              pn_id
            limit
              1
          ) IS TRUE THEN TRUE
          else null
        END,
        hint_revealed = CASE
          WHEN (
            select
              invite_hint_revealed_count < 3
            from
              pn_id
            limit
              1
          ) IS TRUE THEN TRUE
          else null
        END,
        action = $3
      WHERE
        activity.id = $1 RETURNING (
          SELECT
            *
          FROM
            dd
        ) AS activities_options_id,
        (
          select
            number_id
          from
            pn_id
        ) as other_user_pn_id,
        (
          select
            fcm_token
          from
            pn_id
        ) as other_user_fcm_token,
        (
          select
            self_user_pn_id
          from
            pn_id
        ) as self_user_pn_id,
        (
          select
            other_user_id
          from
            pn_id
        ) as other_user_id,
        (
          select
            genre
          from
            curr_ord
        ) as q_type,
        selection_time,
        question_id,
        (
          select
            insti_name
          from
            pn_id
        ) as self_user_insti_name,
        (
          select
            gender
          from
            pn_id
        ) as self_user_gender;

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
        if (!retry) {
          await this.cacheHelperService.keyDelete(
            this.cacheHelperService.pendingQuestionsList + user_id,
          );
          return await this.attemptQuestion(
            attemptQuestionDto,
            user_id,
            req,
            true,
          );
        }
        throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
      }
      let members = await this.cacheHelperService.sCard(
        this.cacheHelperService.pendingQuestionsList + user_id,
      );

      coins = (12 - members) * 2;

      if (members == 0) {
        const newYapsUnlocked = notificationDataHandler.newYapsUnlocked();
        await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
          `new_polls_after_hr_${user_id}`,
          {
            body: newYapsUnlocked.body,
            bypass_last_notification_send_duration: true,
            notification_data: JSON.stringify({
              s_p: 'homeScreen2',
            }),
            notification_type: 'new_yaps_unlocked',
            retries: 10,
            sendDuringGoldenTime: false,
            title: newYapsUnlocked.title,
            user_id,
          },
          eventDataListenerNameEnum.notification_event,
          new Date().getTime() + 1.5 * 60 * 60 * 1000,
        );
        nextPollIn = (
          await qq.query(
            `UPDATE user_master set next_polls_in=now() + interval '1 hour' where id=$1 RETURNING next_polls_in`,
            [user_id],
          )
        )[0]?.next_polls_in;
        await this.userService.updatePersonalData(
          [user_id],
          [
            {
              next_poll_time: new Date(
                new Date().getTime() + 60 * 60 * 1000,
              ).toISOString(),
            },
          ],
          qq,
        );

        // get attempted questions and premium
        // await this.searchService.activityFeed();
        const data = (
          await this.questionsRepo.query(
            `
            select
            COUNT (DISTINCT aaa.id) as attempted_yaps,
            CASE
              WHEN upr.id is not null then true
              else false
            end as is_premium,
            um.first_name
          from
            activity aa
            left join activity aaa on aaa.creation_datetime = aa.creation_datetime
            and aaa.action = '0'
            and aaa.attempter_user_id = aa.attempter_user_id
            left join user_product_relation upr on upr.user_id = aa.attempter_user_id
            and upr.feature_id = 15
            and (
              upr.count > 0
              OR upr.expiry_time > now()
            )
            left join user_master um on um.id=aa.attempter_user_id
          where
            aa.id = $1
          group by
            aaa.attempter_user_id,
            upr.id,
            um.id
          `,
            [activity_id],
          )
        )[0];

        // send notif
        const gift_diff = Math.max(
          0,
          (data.attempted_yaps ?? 0) * (data.is_premium ? 4 : 2),
        );

        if (gift_diff) {
          const yapNotif = notificationDataHandler.coinsGift(
            data.first_name,
            gift_diff,
          );
          await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
            `notif_${Math.random()}_${result.other_user_pn_id}`,
            {
              body: yapNotif.body,
              title: yapNotif.title,
              bypass_last_notification_send_duration: true,
              notification_type: 'coins_gift',
              notification_data: JSON.stringify({
                type: 'coins_gift',
                s_p: 'homeScreen3',
              }),
              retries: 10,
              sendDuringGoldenTime: undefined,
              user_id: user_id,
            },
            eventDataListenerNameEnum.notification_event,
            new Date().getTime() + 10 * 60 * 1000,
          );
        }

        if (data?.attempted_yaps)
          await this.userProductRelationsService.alotProductInTransaction(
            16,
            user_id,
            null,
            null,
            false,
            qq,
            new Date(),
            24 + gift_diff,
          );
      }
      if (result.other_user_id) {
        await this.userService.updatePersonalData(
          [result.other_user_id],
          [{ number_of_drips_by: 1 }],
          qq,
        );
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
      } else {
        await qq.query(
          `
        UPDATE
          user_master
        set
          curr_session_activity_skip_count = COALESCE(curr_session_activity_skip_count,0) + 1
        where
          id = $1
          `,
          [user_id],
        );
      }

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

      if (result.other_user_id) {
        const yapNotif = notificationDataHandler.gotSelectedNotif(
          result.self_user_gender,
          result.self_user_insti_name,
        );
        await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
          `notif_${Math.random()}_${result.other_user_pn_id}`,
          {
            body: yapNotif.body,
            title: yapNotif.title,
            bypass_last_notification_send_duration: true,
            notification_type: 'yap_selected',
            notification_data: JSON.stringify({
              type: 'yap_selected',
              s_p: 'homeScreen10',
            }),
            retries: 10,
            sendDuringGoldenTime: undefined,
            user_id: result.other_user_id,
          },
          eventDataListenerNameEnum.notification_event,
        );
      }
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

  async getPreviosSuggestedNumbers(
    user_id: number,
    is_new_user = false,
    withoutTimeBoost = false,
    untillTime = 9999999999999999,
  ) {
    // score format epoch upto minutes (8 digits) + frequency
    const prevSuggestedNumbersKey = 'prev_show_users' + user_id;

    const now = new Date().getTime();

    untillTime =
      untillTime != 9999999999999999
        ? untillTime
        : Math.floor(
            new Date(now - prevUserStorageTimeInSeconds * 1000).getTime() /
              (60 * 1000),
          );

    const users = await this.cacheHelperService.zrange(
      prevSuggestedNumbersKey,
      untillTime,
      new Date().getTime(),
      true,
      true,
    );

    const resultList = [];

    for (let i = 0; i < users.length; i += 2) {
      const score = users[i + 1];
      let freq = +score.slice(8);
      // based on last recommened add freq too such that current suggested user has lowest probability
      const lastSuggestedTime = new Date(+score.slice(0, 8) * 60 * 1000);
      const diff = Math.max(
        0,
        new Date().getTime() - lastSuggestedTime.getTime(),
      );
      let compareWithDiff = regularOptionTtlMaxMinutes;
      if (is_new_user) {
        compareWithDiff = newUserOptionTtlMaxMinutes;
      }
      if (diff < compareWithDiff && !withoutTimeBoost) {
        // * gradual slope added
        freq += 20 * gradualDecayPercentage(diff, compareWithDiff);
      }
      for (let j = 0; j < freq; j++) {
        resultList.push(users[i]);
      }
    }

    const deleteBeforeTime = Math.floor(
      new Date(now - prevUserStorageTimeInSeconds * 1000).getTime() /
        (60 * 1000),
    );

    await this.cacheHelperService.zdelByScore(
      prevSuggestedNumbersKey,
      deleteBeforeTime,
    );

    return resultList;
  }
  async pushPrevSuggestedNumbers(
    user_id: number,
    number_ids: number[],
    scores: number[],
  ) {
    const now = new Date().getTime();

    const startTime = Math.floor(
      new Date(now - prevUserStorageTimeInSeconds * 1000).getTime() /
        (60 * 1000),
    );

    // score format epoch upto minutes (8 digits) + frequency
    const prevUsers = await this.getPreviosSuggestedNumbers(
      user_id,
      undefined,
      true,
    );

    const userToFreqDict = {};
    prevUsers.map((r) => {
      if (!userToFreqDict[r]) {
        userToFreqDict[r] = 1;
      } else {
        userToFreqDict[r] += 1;
      }
    });

    const prevSuggestedNumbersKey = 'prev_show_users' + user_id;

    const toPushNumberIds = number_ids.map((r) => r.toString());

    scores.map((r, idx) => {
      const currentFreq = (userToFreqDict[number_ids[idx]] || 0) + 1;
      scores[idx] = +(
        Math.floor(new Date(r).getTime() / (60 * 1000)).toString() +
        currentFreq.toString()
      );
    });

    await this.cacheHelperService.zaddMainRedis(
      prevSuggestedNumbersKey,
      scores,
      toPushNumberIds,
      prevUserStorageTimeInSeconds,
    );
    await this.cacheHelperService.zdelByScore(
      prevSuggestedNumbersKey,
      startTime,
    );
  }

  async getMoreOptions(
    activity_id: number,
    user_id: number,
    is_new_user: boolean,
    req: any,
  ) {
    await redDotHeadersHandler(user_id, this.searchService, req);
    await this.checkActivityKeyExists(user_id);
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
        from_permanent_chances?: boolean;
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

    const newPrevSuggestedUsers = [];
    const newPrevSuggestedUserScores: number[] = [];

    // low potential users
    const prevSuggestedUsers = await this.getPreviosSuggestedNumbers(user_id);
    const contactNumberIds = await this.searchService.getRandomContactsUser(
      user_id,
      'notOnApp',
      1000,
    );

    let excludeUserIds = [];
    let excludeNumberIds = [];

    options.map((r) => {
      if (r.user_id) excludeUserIds.push(r.user_id);
      if (r.contact_id) excludeNumberIds.push(r.contact_id);
    });

    if (excludeUserIds.length) {
      const numberIdsFromUsersIds =
        await this.userService.getnumberIdFromUserId(excludeUserIds);

      excludeUserIds.map((r) => {
        if (numberIdsFromUsersIds[r]) {
          excludeNumberIds.push(numberIdsFromUsersIds[r]);
        }
      });
    }

    const user = await this.userService.findSelfUser(user_id);
    excludeNumberIds.push(user.phone_number.id);

    let optionIds = await this.getTopFourOptions(
      user_id,
      is_new_user,
      options[0].cat_val,
      options[0].sub_cat_val,
      contactNumberIds.map((r) => r.number),
      user,
      excludeNumberIds,
      [], // will be filled automatically
      prevSuggestedUsers,
      nextRange,
      Math.floor(Math.random() * 2),
      true,
    );

    // const fs = require('fs');
    // fs.appendFileSync(
    //   'options_data',
    //   JSON.stringify({
    //     optionIds: optionIds,
    //     excludeNumberIds,
    //     excludeUserIds,
    //     prevSuggestedUsers,
    //     category: options[0].cat_val,
    //     subCategory: options[0].sub_cat_val,
    //   }) + '\n\n\n',
    // );

    newPrevSuggestedUsers.push(...optionIds.map((r) => r.id.toString()));
    newPrevSuggestedUserScores.push(
      ...optionIds.map((r) => new Date().getTime()),
    );

    const optionsIdsNumberIdToDataMap: {
      [key: number]: {
        id: number;
        selected_from_category_type: selectedFromCategoryEnum;
        key_category: string;
        from_permanent_chances?: boolean;
      };
    } = {};

    optionIds.map((r) => {
      optionsIdsNumberIdToDataMap[r.id] = r;
    });

    let allUserIdToNumberIdMap = {};

    if (optionIds.length) {
      excludeNumberIds.push(...optionIds.map((r) => r.id));
      const data = await this.getNumberIdsOptionsData(
        optionIds.map((r) => r.id),
        user_id,
      );
      Object.keys(data.userIds).map((r) => {
        allUserIdToNumberIdMap[data.userIds[+r]] = +r;
        // excludeUserIds.push(data.userIds[+r]);
        response.options.push({
          id: null,
          referrer_id: data.userIds[+r],
          type: OptionTypeEnum.friend,
          key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
          selected_from_category_type:
            optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
          from_permanent_chances:
            optionsIdsNumberIdToDataMap[+r]?.from_permanent_chances,
        });
      });

      Object.keys(data.newNumbersIds).map((r) => {
        response.options.push({
          id: +r, // phone_number_id
          referrer_id: +r,
          type: OptionTypeEnum.contact,
          key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
          selected_from_category_type:
            optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
          from_permanent_chances:
            optionsIdsNumberIdToDataMap[+r]?.from_permanent_chances,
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

    // response.options = response.options.slice(0, 4);
    response.options = shuffle(response.options.slice(0, 4));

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
    // fs.appendFileSync(
    //   'options_data',
    //   '\n\n' + JSON.stringify(response.options) + '\n**********************\n',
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
        ...[
          activity_id,
          r.type,
          newOrd++,
          user_id,
          contact_id,
          influencer_id,
          r.selected_from_category_type,
          r.key_category,
        ],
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
                    influencer_id,
                    selected_from_type,
                    key_category
                    ) VALUES ${response.options.map(
                      (r) =>
                        `($${++params_n},$${++params_n}, $${++params_n}, $${++params_n}, $${++params_n}, $${++params_n}, $${++params_n},$${++params_n})`,
                    )} ON CONFLICT (activity_id,"order") DO UPDATE SET 
                    option_type = EXCLUDED.option_type,
                    "order" = EXCLUDED."order",
                    user_id = EXCLUDED.user_id,
                    contact_id = EXCLUDED.contact_id,
                    influencer_id = EXCLUDED.influencer_id,
                    selected_from_type = EXCLUDED.selected_from_type,
                    key_category = EXCLUDED.key_category
                    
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
    });

    const specialUserObj: OptionsPickedEventData[] = [];

    response.options.map((r) => {
      if (r.selected_from_category_type == selectedFromCategoryEnum.special) {
        // console.log(r.key_category, r.selected_from_category_type);
        specialUserObj.push({
          from_number_id: user.id,
          first_distance_key: r.key_category,
          cat_val: options[0].cat_val,
          sub_cat_val: options[0].sub_cat_val,
          number_id:
            r.type == OptionTypeEnum.contact
              ? r.id
              : allUserIdToNumberIdMap[r.referrer_id],
          time: new Date().toString(),
          picked_from_permanent_boost: r.from_permanent_chances,
        });
      }
      delete r.referrer_id;
    });

    // push special user event
    if (specialUserObj.length) {
      await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.options_picked_events>(
        `selected_user_${Math.random()}_${user_id}`,
        specialUserObj,
        eventDataListenerNameEnum.options_picked_events,
      );
    }

    if (newPrevSuggestedUsers.length) {
      await this.pushPrevSuggestedNumbers(
        user_id,
        newPrevSuggestedUsers,
        newPrevSuggestedUserScores,
      );
    }

    // const fs = require('fs');
    // fs.writeFileSync('options_data', JSON.stringify(response));
    return response;
  }

  async getNumberIdsOptionsData(number_ids: number[], self_user_id: number) {
    const userIds = await this.userService.getUserIdsFromNumberIds(number_ids);

    let newNumbersIds = {};
    const toFetchContactIdFor = [];
    number_ids.map((r) => {
      if (!userIds[r]) {
        toFetchContactIdFor.push(r);
      }
    });

    if (toFetchContactIdFor.length) {
      const contact_ids = await this.questionsRepo.query(
        `
        select
          cb.id,cb.phone_number_id
        from
          contact_book cb
        where
          cb.user_id = $1
          and cb.phone_number_id IN (${toFetchContactIdFor.map(
            (r, idx) => `$${idx + 2}`,
          )})
        `,
        [self_user_id, ...toFetchContactIdFor],
      );

      contact_ids.map((r) => {
        newNumbersIds[r.phone_number_id] = r.id;
      });
    }

    return { newNumbersIds, userIds };
  }

  // TODO for special question keep that option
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
    exclude_user_list = [],
    exclude_number_list = [],
    lowPotentialNumbers = [],
    toKeepOptionsQuestionIdToUsersId = {},
  ) {
    const newPrevSuggestedUsers = [];
    const newPrevSuggestedUserScores = [];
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
        from_permanent_chances?: boolean;
        cat_val?: string;
        sub_cat_val?: string;
      }[];
    } = {};
    const userIdToNumberIdMap = {};
    for (let i = 0; i < questions.length; i++) {
      const que = questions[i];

      questionIdToSlot[que.id] = que.curr_slot - 1;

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
        from_permanent_chances?: boolean;
        cat_val?: string;
        sub_cat_val?: string;
      }[] = [];

      let optionIds = await this.getTopFourOptions(
        user_id,
        isNewUser,
        que.cat_val,
        que.sub_cat_val,
        contact_numbers,
        user,
        exclude_number_list,
        exclude_user_list,
        lowPotentialNumbers,
        que.curr_slot - 1, // curr slot is 1,2,3, shuffle is 0,1,2,3
        Math.floor(Math.random() * 2),
      );

      if (toKeepOptionsQuestionIdToUsersId[que.id]) {
        const data = await this.questionsRepo.query(
          `
        select
          um.phone_number_id
        from
          user_master um
        where
          um.id = $1
          and um.is_banned is not true
          and um.is_deactivated is not true
          `,
          [toKeepOptionsQuestionIdToUsersId[que.id]],
        );

        if (data[0].phone_number_id) {
          optionIds = [
            {
              id: data[0].phone_number_id,
              key_category: null,
              selected_from_category_type:
                selectedFromCategoryEnum.product_user,
            },
            ...optionIds,
          ];
        }
      }

      optionIds = optionIds.splice(0, 4);

      newPrevSuggestedUsers.push(...optionIds.map((r) => r.id.toString()));
      newPrevSuggestedUserScores.push(
        ...optionIds.map((r) => new Date().getTime()),
      );

      const optionsIdsNumberIdToDataMap: {
        [key: number]: {
          id: number;
          selected_from_category_type: selectedFromCategoryEnum;
          key_category: string;
          from_permanent_chances?: boolean;
        };
      } = {};
      optionIds.map((r) => {
        optionsIdsNumberIdToDataMap[r.id] = r;
      });

      if (optionIds.length) {
        exclude_number_list.push(...optionIds.map((r) => r.id));
        const data = await this.getNumberIdsOptionsData(
          optionIds.map((r) => r.id),
          user_id,
        );
        Object.keys(data.userIds).map((r) => {
          userIdToNumberIdMap[data.userIds[+r]] = +r;
          exclude_user_list.push(data.userIds[+r]);
          options.push({
            id: null,
            referrer_id: data.userIds[+r],
            type: OptionTypeEnum.friend,
            key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
            selected_from_category_type:
              optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
            from_permanent_chances:
              optionsIdsNumberIdToDataMap[+r]?.from_permanent_chances,
            cat_val: que.cat_val,
            sub_cat_val: que.sub_cat_val,
          });
        });

        Object.keys(data.newNumbersIds).map((r) => {
          options.push({
            id: +r, // number_id
            referrer_id: +r,
            type: OptionTypeEnum.contact,
            key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
            selected_from_category_type:
              optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
            from_permanent_chances:
              optionsIdsNumberIdToDataMap[+r]?.from_permanent_chances,
            cat_val: que.cat_val,
            sub_cat_val: que.sub_cat_val,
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

      options = shuffle(options.slice(0, 4));

      const {
        contact_ids: new_contact_ids,
        influencer_ids: new_influencer_ids,
        user_ids: new_user_ids,
      } = this.optionIdsToFetch(options);

      const { contact_data_dict, influencer_data_dict, user_data_dict } =
        await this.fetchOptionsData(
          new_user_ids,
          new_contact_ids,
          new_influencer_ids,
          user_id,
        );

      options = await this.optionsDataFormatter(
        options,
        contact_data_dict,
        user_data_dict,
        influencer_data_dict,
      );

      if (newPrevSuggestedUsers.length) {
        await this.pushPrevSuggestedNumbers(
          user.id,
          newPrevSuggestedUsers,
          newPrevSuggestedUserScores,
        );
      }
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
          opt.type == OptionTypeEnum.friend ||
          opt.type == OptionTypeEnum.incontact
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
            questionSeriesSlot(questionIdToSlot[+r]) * 4 - 3 + idx,
            opt_user_id,
            opt_contact_id,
            opt_influencerId,
            opt.selected_from_category_type,
            opt.key_category,
          ],
        );
      });
    });

    await this.questionsRepo.query(
      `
        with
          updt_bunch as (
            UPDATE
              activity
            set
              last_option_recreated_time = now()
            where
              id IN (${questions.map((r, idx) => `${r.id}`)})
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
      `,
      params,
    );

    let specialUserObj: OptionsPickedEventData[] = [];

    Object.keys(questionIdToOptionsMap).map((r) => {
      questionIdToOptionsMap[+r].map((opt) => {
        if (
          opt.selected_from_category_type == selectedFromCategoryEnum.special
        ) {
          specialUserObj.push({
            from_number_id: user.id,
            first_distance_key: opt.key_category,
            cat_val: opt.cat_val,
            sub_cat_val: opt.sub_cat_val,
            number_id:
              opt.type == OptionTypeEnum.contact
                ? opt.id
                : userIdToNumberIdMap[opt.referrer_id],
            time: new Date().toISOString(),
            picked_from_permanent_boost: opt.from_permanent_chances,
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

  async getPollsNew(
    jwtDecoded: jwtResponseInterface,
    req: any,
    rotated = false,
  ) {
    await redDotHeadersHandler(jwtDecoded.user_id, this.searchService, req);

    const colors = [
      '#1AD3FF',
      '#C87FFF',
      '#FC669E',
      '#FF8736',
      '#FF8736',
      '#FF8736',
    ];

    const user = await this.userService.findSelfUser(jwtDecoded.user_id);

    const last_poll_time = user.next_polls_in;
    // TODO can be converted to time spent threshold
    const newUser =
      new Date().getTime() - new Date(user.creation_datetime).getTime() >
      newUserTime;

    if (new Date().getTime() < new Date(last_poll_time).getTime()) {
      return {
        next_poll: new Date(last_poll_time).getTime(),
      };
    }
    await this.checkActivityKeyExists(jwtDecoded.user_id);

    const unAttemptedIds = await this.getUnattemptedIds(jwtDecoded.user_id);

    // low potential users
    const prevSuggestedUsers = await this.getPreviosSuggestedNumbers(user.id);

    const newPrevSuggestedUsers = [];
    const newPrevSuggestedUserScores = [];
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
        selected_from_type: selectedFromCategoryEnum;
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
        ab.selected_from_type,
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

      const unq_ids = {};
      unAttemptedQuestions.map((r) => {
        unq_ids[r.id] = 1;
      });
      if (
        Object.keys(unq_ids).length != unAttemptedIds.length &&
        rotated != true
      ) {
        await this.cacheHelperService.keyDelete(
          this.cacheHelperService.pendingQuestionsList + jwtDecoded.user_id,
        );
        return await this.getPollsNew(jwtDecoded, req, true);
      }

      let questionIdToTargetUserId = {};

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

      const recreteOptionsActivityIdsDict: {
        [key: number]: {
          id?: number;
          question_category_id: number;
          question_subcategory_id: number;
          cat_val: string;
          sub_cat_val: string;
          curr_slot: number;
        };
      } = {};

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
          que.shuffle_count == null &&
          que.selected_from_type == selectedFromCategoryEnum.product_user
        ) {
          questionIdToTargetUserId[que.id] = que.selected_from_type;
        }

        if (
          new Date().getTime() -
            new Date(que.last_option_recreated_time).getTime() >
          (newUser
            ? optionsRecreateTimeForNewUser
            : optionsRecreateTimeForOldUser)
        ) {
          recreteOptionsActivityIdsDict[que.id] = {
            id: que.id,
            question_category_id: que.question_category_id,
            question_subcategory_id: que.question_subcategory_id,
            cat_val: que.cat_val,
            sub_cat_val: que.sub_cat_val,
            curr_slot: questionSeriesSlot(que.shuffle_count),
          };
        }
        unAttemptedQuestionsDict[que.id] = {
          ...(unAttemptedQuestionsDict[que.id] || {}),
          id: que.id,
          can_rewind: true,
          color: colors[Math.floor(Math.random() * colors.length)],
          emoji: que.emoji,
          prompt: que.prompt,
          set_no: questionSeriesSlot(que.shuffle_count),
          img_url: emojiToUrl(que.emoji),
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

            const index = (que.order - (max - 3)) % 4;
            if (index >= 0) {
              unAttemptedQuestionsDict[que.id].options[index] = {
                id: que.option_id,
                referrer_id: que.user_id || que.contact_id || que.influencer_id,
                type: que.option_type,
              };
              activityIdToOptionIdDict[que.id][toCheckWithId] = 1;
            }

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
          recreteOptionsActivityIdsDict[data.id] = {
            id: data.id,
            question_category_id:
              questionIdToCatVals[data.id].question_category_id,
            question_subcategory_id:
              questionIdToCatVals[data.id].question_subcategory_id,
            cat_val: questionIdToCatVals[data.id].cat_val,
            sub_cat_val: questionIdToCatVals[data.id].sub_cat_val,
            curr_slot: questionIdToCatVals[data.id].curr_slot,
          };
        }
      }

      let recreateOptionsMap = {};

      Object.keys(recreteOptionsActivityIdsDict).map((r) => {
        recreteOptionsActivityIds.push(recreteOptionsActivityIdsDict[r]);
      });

      if (recreteOptionsActivityIds.length) {
        const numberIdsMap = await this.userService.getnumberIdFromUserId(
          currentExcludeListsMap.user_ids,
        );
        let allNumbersIds = currentExcludeListsMap.number_ids;
        currentExcludeListsMap.user_ids.map((r) => {
          allNumbersIds.push(numberIdsMap[r]);
        });
        allNumbersIds = allNumbersIds.filter((r) => r);
        recreateOptionsMap = await this.recreateOptions(
          recreteOptionsActivityIds,
          newUser,
          jwtDecoded.user_id,
          contactNumberIds.map((r) => r.number),
          user,
          [], // will be filled automatically
          allNumbersIds,
          prevSuggestedUsers,
          questionIdToTargetUserId,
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

    const productQuestionsToUserIdMap = {};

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
    // TODO questions subcategory distribution
    const productQuesrtions = await this.getProductQuestions(
      jwtDecoded.user_id,
    );

    productQuesrtions.map((r) => {
      productQuestionsToUserIdMap[r.prompt] = r.target_user_id;
    });

    let orderByString = ``;

    let paramn = 0;

    let params = [];

    if (seen_questions.length) {
      orderByString = `ORDER BY CASE`;

      seen_questions.map((r) => {
        orderByString += ` WHEN qq.id=$${++paramn} THEN 0.15\n`;
        params.push(r);
      });
    }

    if (orderByString.length) {
      orderByString += 'ELSE 1 END DESC;';
    }

    random_questions = await this.questionsRepo.query(
      `WITH ranked_questions AS (
        SELECT
          qq.*,
          qc.val AS cat_val,
          qsc.val AS sub_cat_val,
          ROW_NUMBER() OVER (PARTITION BY qsc.val ORDER BY RANDOM()) AS subcategory_rank,
          CASE WHEN qc.val = 'general' THEN 1 ELSE 0 END AS is_general
        FROM
          question qq
          LEFT JOIN question_category qc ON qc.id = qq.question_category_id
        inner JOIN question_sub_category qsc ON qsc.id = qq.question_subcategory_id
        ${orderByString}
      ),
      filtered_questions AS (
        SELECT *
        FROM ranked_questions
        WHERE subcategory_rank <= 2 -- originally 2 test for 20
      ),
      general_questions AS (
        SELECT *
        FROM filtered_questions
        WHERE is_general = 1
        ORDER BY RANDOM()
        LIMIT CEIL(($1::float * 0.6))
      ),
      non_general_questions AS (
        SELECT *
        FROM filtered_questions
        WHERE is_general = 0
        ORDER BY RANDOM()
        LIMIT FLOOR(($1::float * 0.4))
      )
      SELECT * FROM (
        SELECT * FROM general_questions
        UNION ALL
        SELECT * FROM non_general_questions
      ) combined_results
      ORDER BY RANDOM()
      LIMIT $1;`,
      [12 - productQuesrtions.length, ...params],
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
            from_permanent_chances?: boolean;
            cat_val?: string;
            sub_cat_val?: string;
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

    const excludeNumberList = [];
    const excludeUserList = [];
    excludeNumberList.push(user.phone_number.id);

    const userIdToNumberIdMap = {};

    for (let i = 0; i < random_questions.length; i++) {
      let question = random_questions[i];
      question.image_url = emojiToUrl(question.emoji);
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
        from_permanent_chances?: boolean;
        cat_val?: string;
        sub_cat_val?: string;
      }[] = [];
      // ! removed target gen logic

      prompt_to_id_dict[question.prompt] = question.id;

      let optionIds = await this.getTopFourOptions(
        jwtDecoded.user_id,
        newUser,
        question.cat_val,
        question.sub_cat_val,
        contactNumberIds.map((r) => r.number),
        user,
        excludeNumberList,
        excludeUserList,
        prevSuggestedUsers,
        0,
        i,
      );

      // const fs = require('fs');
      // fs.appendFileSync(
      //   'options_data',
      //   JSON.stringify({
      //     optionIds: optionIds,
      //     excludeNumberList,
      //     excludeUserList,
      //     prevSuggestedUsers,
      //     category: question.cat_val,
      //     subCategory: question.sub_cat_val,
      //   }) + '\n\n\n',
      // );

      newPrevSuggestedUsers.push(...optionIds.map((r) => r.id.toString()));
      newPrevSuggestedUserScores.push(
        ...optionIds.map((r) => new Date().getTime()),
      );

      optionIds = [
        {
          id: question.target_user_id,
          key_category: null,
          selected_from_category_type: selectedFromCategoryEnum.product_user,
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
          from_permanent_chances?: boolean;
        };
      } = {};
      optionIds.map((r) => {
        optionsIdsNumberIdToDataMap[r.id] = r;
      });

      if (optionIds.length) {
        excludeNumberList.push(...optionIds.map((r) => r.id));
        const data = await this.getNumberIdsOptionsData(
          optionIds.map((r) => r.id),
          jwtDecoded.user_id,
        );
        Object.keys(data.userIds).map((r) => {
          userIdToNumberIdMap[data.userIds[r]] = r;
          // excludeUserList.push(data.userIds[r]);
          options.push({
            id: null,
            referrer_id: data.userIds[r],
            type: OptionTypeEnum.friend,
            key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
            selected_from_category_type:
              optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
            from_permanent_chances:
              optionsIdsNumberIdToDataMap[+r]?.from_permanent_chances,
            cat_val: question.cat_val,
            sub_cat_val: question.sub_cat_val,
          });
        });

        Object.keys(data.newNumbersIds).map((r) => {
          options.push({
            id: +r, // number_id
            referrer_id: +r,
            type: OptionTypeEnum.contact,
            key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
            selected_from_category_type:
              optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
            from_permanent_chances:
              optionsIdsNumberIdToDataMap[+r]?.from_permanent_chances,
            cat_val: question.cat_val,
            sub_cat_val: question.sub_cat_val,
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

      options = shuffle(options.slice(0, 4));

      const {
        contact_ids: new_contact_ids,
        influencer_ids: new_influencer_ids,
        user_ids: new_user_ids,
      } = this.optionIdsToFetch(options);

      const { contact_data_dict, influencer_data_dict, user_data_dict } =
        await this.fetchOptionsData(
          new_user_ids,
          new_contact_ids,
          new_influencer_ids,
          jwtDecoded.user_id,
        );

      options = await this.optionsDataFormatter(
        options,
        contact_data_dict,
        user_data_dict,
        influencer_data_dict,
      );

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

      // fs.appendFileSync(
      //   'options_data',
      //   '\n\n' +
      //     JSON.stringify(to_return.result) +
      //     '\n**********************\n',
      // );
    }

    if (to_return.result.length) {
      const question_creation_time = new Date();
      let params = [];
      to_return.result.map((r) => {
        params.push(
          ...[
            jwtDecoded.user_id,
            prompt_to_id_dict[r.prompt],
            question_creation_time.toISOString(),
          ],
        );
      });
      let n = 0;

      let total_options = [];
      to_return.result.map((r) => total_options.push(...r.options));

      // const { contact_ids, influencer_ids, user_ids } =
      //   this.optionIdsToFetch(total_options);

      // const { contact_data_dict, influencer_data_dict, user_data_dict } =
      //   await this.fetchOptionsData(
      //     user_ids,
      //     contact_ids,
      //     influencer_ids,
      //     jwtDecoded.user_id,
      //   );

      // to_return.result.map((r) => {
      //   r.options = this.optionsDataFormatter(
      //     r.options,
      //     contact_data_dict,
      //     user_data_dict,
      //     influencer_data_dict,
      //   );
      // });

      await this.questionsRepo.manager.transaction(async (qq) => {
        const specialUserEvents: OptionsPickedEventData[] = [];

        let query_result = await qq.query(
          `
      INSERT INTO
        activity(attempter_user_id, question_id, creation_datetime)
      VALUES
        ${to_return.result.map(
          (r) => `($${++n},$${++n},$${++n})`,
        )} RETURNING id,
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

        await qq.query(
          `
          UPDATE
            user_master
          set
            last_activity_batch_time = $1,
            curr_session_activity_skip_count=0
          where
            id = $2
          `,
          [question_creation_time.toISOString(), jwtDecoded.user_id],
        );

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
            if (
              rr.selected_from_category_type == selectedFromCategoryEnum.special
            ) {
              specialUserEvents.push({
                from_number_id: jwtDecoded.user_id,
                first_distance_key: rr.key_category,
                cat_val: rr.cat_val,
                sub_cat_val: rr.sub_cat_val,
                number_id:
                  rr.type == OptionTypeEnum.contact
                    ? rr.id
                    : userIdToNumberIdMap[rr.referrer_id],
                time: new Date().toString(),
                picked_from_permanent_boost: rr.from_permanent_chances,
              });
            }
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

        let optionsData;
        try {
          optionsData = await qq.query(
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
        } catch (e) {
          // const fs = require('fs');
          // fs.writeFileSync(
          //   'ERROR questions',
          //   JSON.stringify({
          //     paramsOptions,
          //     to_return: to_return.result,
          //     question_id_to_activity_id_dict,
          //   }),
          // );
          globalLogger.error(
            `questions insert error: ${e} ${JSON.stringify(e)}`,
            e,
          );
          throw e;
        }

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

    if (newPrevSuggestedUsers.length) {
      await this.pushPrevSuggestedNumbers(
        user.id,
        newPrevSuggestedUsers,
        newPrevSuggestedUserScores,
      );
    }

    return to_return;
  }

  async sendYapAdmin() {
    const dict = {
      20000001: 49,
      20000002: 8,
      20000005: 9,
      20000006: 4,
    };

    const dripId = 12011;

    const keys = [];

    Object.keys(dict).map((r) => {
      keys.push(r);
    });

    for (let i = 0; i < keys.length; i++) {
      const instiId = +keys[i];
      const fromUserId = dict[instiId];
      const result = await this.questionsRepo.query(
        `
          select
           DISTINCT um.id
          from
            user_master um
            inner join phase_of_life pol on pol.id = um.curr_pol_id
            and pol.institution_id = $1
            
						left join activities_options ao on ao.user_id=um.id  and ao.selected
            left join activity aa on aa.id=ao.activity_id and aa.question_id=$3
            left join user_master attempt_um on attempt_um.id=aa.attempter_user_id
            left join phone_number pnr on pnr.id=attempt_um.phone_number_id and NOT pnr.number::text ~ '^1'
                
            where um.id!=$2 and aa.id is  null
        `,
        [instiId, fromUserId, dripId],
      );

      let promises = [];
      console.log(result.length);
      for (let j = 0; j < result.length; j++) {
        const ele = result[j].id;
        promises.push(
          this.sendYapDirectly(fromUserId, ele, dripId, undefined, undefined),
        );

        if (j != 0 && j % 2 == 0) {
          await Promise.all(promises);
          promises = [];
          console.log(`resolved promises: ${j}`);
        }
        const fs = require('fs');
        fs.appendFileSync('notifs_id', JSON.stringify(ele));
      }

      await Promise.all(promises);
    }
  }

  async sendYapEventTrigger() {
    const set = eventDataListenerNameEnum.drips_event_processed;
    const randomSufffix = Math.random();

    const appName = set + randomSufffix;
    const mainForRedis = set;

    const lastItem = (
      await this.cacheHelperService
        .runThroughReditClient()
        .zrange(appName, 0, new Date().getTime() - 10, 'BYSCORE')
    )[0];

    if (lastItem) {
      const singleDataKey = mainForRedis + lastItem + 'data';

      const eventData: dripSendEventInterface = JSON.parse(
        await this.cacheHelperService.redisFetch(singleDataKey),
      );

      let conditions = [];

      if (eventData) {
        if (eventData.user_signup_interval) {
          conditions.push(
            `now() - um.creation_datetime > interval '${eventData.user_signup_interval} seconds'`,
          );
        }

        if (eventData.institution_id) {
          conditions.push(`pol.institution_id='${eventData.institution_id}'`);
        }

        if (eventData.grade) {
          conditions.push(`pol.grade_status='${eventData.grade}'`);
        }

        if (eventData.user_ids) {
          conditions.push(
            `  um.id In (${eventData.user_ids.map((r) => `'${r}'`)})`,
          );
        }

        const users = await this.questionsRepo.query(`
        select
          um.id
        from
          user_master um
            inner join phase_of_life pol on pol.id=um.curr_pol_id
        where
        (um.last_our_user_drip_send_time is null OR now() - um.last_our_user_drip_send_time > interval '12 hours')
        ${conditions?.length ? `and ${conditions.join(' and ')}` : ''}
        `);

        let promises = [];
        let batches = 50;

        for (let i = 0; i < users.length; i++) {
          const user_id = users[i].id;
          const randomQuestionId = eventData.question_ids?.length
            ? eventData.question_ids[
                Math.floor(Math.random() * (eventData.question_ids.length - 1))
              ]
            : null;

          promises.push(
            this.sendYapUserHandler(
              user_id,
              eventData.from_yap_acc,
              randomQuestionId,
            ),
          );

          if (i % batches == 0 || i == users.length - 1) {
            await Promise.all(promises);
            promises = [];
          }
        }

        if (promises.length) {
          await Promise.allSettled(promises);
          promises = [];
        }
      }
    }
  }

  async sendYapNewUsersCron() {
    const interval = 15 * 1000;
    while (true) {
      const usersToSend = await this.questionsRepo.query(`
               SELECT
                  um.id,
                  um.total_from_our_id_yap_sent
                FROM
                  user_master um
                  left join user_detailed_data udd on udd.user_id=um.id
                WHERE
                  (
                    um.last_our_user_drip_send_time IS NULL
                    OR (
                      now() - um.last_our_user_drip_send_time > INTERVAL '3 hours'
                      AND (EXTRACT(
                        HOUR
                        FROM
                          (now() AT TIME ZONE 'America/Los_Angeles')
                      ) BETWEEN 7 AND 22 OR now() - udd.last_active_time < interval '30 minutes')
                    )
                  )
                  AND (
                    um.total_from_our_id_yap_sent IS NULL
                    OR um.total_from_our_id_yap_sent < 2
                  )
        `);

      let promises = [];

      let batches = 2;

      for (let i = 0; i < usersToSend.length; i++) {
        const user_id = usersToSend[i].id;
        const fromOurIdSent = usersToSend[i].total_from_our_id_yap_sent;

        promises.push(this.sendYapUserHandler(user_id, fromOurIdSent == null));

        if ((i > 0 && i % batches == 0) || i == usersToSend.length - 1) {
          console.log(`processing data: ${i}`);
          await Promise.all(promises);
          promises = [];
          console.log(`processed data: ${i}`);
        }
      }

      if (promises.length) {
        await Promise.all(promises);
        promises = [];
      }

      await randomRangeSleep(interval, interval);
    }
  }

  async sendYapUserHandler(
    user_id: number,
    fromYapAcc = false,
    question_id?: number,
  ) {
    await this.questionsRepo.manager.transaction(async (qq) => {
      const botId = fromYapAcc
        ? 140
        : await qq.query(
            `
      select
        bots.id
      from
        user_master bots
        inner join phase_of_life pol on pol.id = bots.curr_pol_id
        and pol.institution_id = (
          select
            pol.institution_id
          from
            user_master um
            inner join phase_of_life pol on pol.id = um.curr_pol_id
          where
            um.id = $1
        )
          
        order by random()
        limit 1
      `,
            [user_id],
          );

      question_id ??= (
        await qq.query(`
          select qq.id from question qq inner join question_category qc on qc.val='general' order by random() limit 1;
        `)
      )[0]?.id;

      await this.sendYapDirectly(
        botId,
        user_id,
        question_id,
        qq,
        false,
        undefined,
        undefined,
        fromYapAcc,
      );
      await qq.query(
        `UPDATE user_master set total_from_our_id_yap_sent=COALESCE(user_master.total_from_our_id_yap_sent,0) + 1,last_went_to_send_directly_yap_time=now() where id=$1`,
        [user_id],
      );
    });
  }

  async sendYapDirectly(
    from_user_id: number,
    to_user_id: number,
    question_id: number,
    manager?: EntityManager,
    sendNotifToFromUser = false,
    activity_id?: number,
    is_contact?: boolean,
    is_revealed?: boolean,
  ) {
    const toUserData = is_contact
      ? null
      : await this.userService.findSelfUser(to_user_id);
    const fromUserData = await this.userService.findSelfUser(from_user_id);

    const repo = manager ?? this.questionsRepo;

    if (!activity_id) {
      const data = (
        await repo.query(
          `
      select
        qq.*,
        qc.val as cat_val,
        qsc.val as sub_cat_val
      from
        question qq
        left join question_category qc on qc.id=qq.question_category_id
        left join question_sub_category qsc on qsc.id=qq.question_subcategory_id
        
        where qq.id = $1
      `,
          [question_id],
        )
      )[0];

      const isNewUser = fromUserData.creation_datetime
        ? new Date().getTime() -
            new Date(fromUserData.creation_datetime).getTime() <
          oneDayMilis * 2
        : false;

      const contactNumberIds = await this.searchService.getRandomContactsUser(
        from_user_id,
        'notOnApp',
        1000,
      );

      let optionIds = await this.getTopFourOptions(
        from_user_id,
        isNewUser,
        data.cat_val,
        data.sub_cat_val,
        contactNumberIds.map((r) => r.number),
        fromUserData,
        [to_user_id],
        [to_user_id, from_user_id],
        [],
        0,
        0,
        true,
      );

      optionIds = [
        {
          id: is_contact ? to_user_id : toUserData.phone_number.id,
          key_category: null,
          selected_from_category_type: null,
        },
        ...optionIds,
      ].slice(0, 4);

      optionIds = shuffle(optionIds);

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

      let options: {
        id?: number;
        referrer_id: number;
        type: OptionTypeEnum;
        key_category?: string;
        selected_from_category_type?: string;
      }[] = [];

      if (optionIds.length) {
        const data = await this.getNumberIdsOptionsData(
          optionIds.map((r) => r.id),
          from_user_id,
        );
        Object.keys(data.userIds).map((r) => {
          options.push({
            id: null,
            referrer_id: data.userIds[r],
            type: OptionTypeEnum.friend,
            key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
            selected_from_category_type:
              optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
          });
        });

        Object.keys(data.newNumbersIds).map((r) => {
          options.push({
            id: data.newNumbersIds[r],
            referrer_id: data.newNumbersIds[r],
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

      options = shuffle(options.slice(0, 4));

      const currTime = new Date().toISOString();

      const params = [];
      let paramn = 6;
      const paramStr = [];

      options.map((r, idx) => {
        paramStr.push(`((select
          id
        from
          insert_ac limit 1),$${++paramn},$${++paramn},$${++paramn},$${++paramn},$${++paramn},$${++paramn},$${++paramn},$${++paramn})`);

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
          ...[
            r.type,
            idx + 1,
            user_id,
            contact_id,
            to_user_id == user_id || r.id == to_user_id,
            influencer_id,
            r.key_category,
            r.selected_from_category_type,
          ],
        );
      });

      const result = (
        await repo.query(
          `
    WITH
  insert_ac as (
    INSERT INTO
      activity(
        action,
        selection_time,
        question_id,
        attempter_user_id,
        creation_datetime ${is_revealed ? ', name_revealed' : ''}
      )
    VALUES
      ($1, $2::timestamp, $3, $4, $2::timestamp ${
        is_revealed ? ', true' : ''
      }) RETURNING id
  ),
  insert_opts as (
    INSERT INTO
      activities_options(
        activity_id,
        option_type,
        "order",
        user_id,
        contact_id,
        selected,
        influencer_id,
        key_category,
        selected_from_type
      )
    VALUES
      ${paramStr.join(',')})
      select
        self_um.id as self_user_id,
        self_um.phone_number_id as self_user_pn_id,
        self_um.gender as self_user_gender,
        ii.name as self_user_insti_name,   
     (
        select
          id
        from
          insert_ac
      ) as activity_id,
        other_um.id as other_user_id,
        ${
          is_contact
            ? `pnr.id as other_user_pn_id`
            : `other_um.phone_number_id as other_user_pn_id`
        } ,
        other_um.first_name as other_user_first_name
        
      from
        user_master self_um
        left join phase_of_life pol on pol.id=self_um.curr_pol_id
        left join institution ii on ii.id=pol.institution_id
        left join user_master other_um on other_um.id = $6
        left join phone_number pnr on pnr.id=$6
      where
        self_um.id = $5
      `,
          [
            1,
            currTime,
            question_id,
            from_user_id,
            from_user_id,
            to_user_id,
            ...params,
          ],
        )
      )[0];

      if (result.other_user_pn_id) {
        const document = {
          id: result.activity_id,
          selected_user_id: result.other_user_id,
          selected_number_id: result.other_user_pn_id,
          from_user_id: from_user_id,
          from_number_id: result.self_user_pn_id,
          type: result.q_type,
          activity_id: result.activity_id,
          question_id: question_id,
          selected_time: new Date(currTime).getTime(),
        };
        await this.searchService.indexDocument(
          document,
          ElasticSearchEnumValues.activity_idx,
        );
      }
      await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.options_selected_events>(
        `selected_user_${Math.random()}_${from_user_id}`,
        {
          activity_id: result.activity_id,
          self_user_id: from_user_id,
          time: new Date().toISOString(),
        },
        eventDataListenerNameEnum.options_selected_events,
        new Date().getTime(),
      );
      if (result.other_user_id) {
        await this.userService.updatePersonalData(
          [result.other_user_id],
          [{ number_of_drips_by: 1 }],
          repo,
        );
        const yapNotif = notificationDataHandler.gotSelectedNotif(
          result.self_user_gender,
          result.self_user_insti_name,
        );
        await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
          `notif_${Math.random()}_${result.other_user_pn_id}`,
          {
            body: yapNotif.body,
            title: yapNotif.title,
            bypass_last_notification_send_duration: true,
            notification_type: 'yap_selected',
            notification_data: JSON.stringify({
              type: 'yap_selected',
              s_p: 'homeScreen10',
            }),
            retries: 10,
            sendDuringGoldenTime: undefined,
            user_id: result.other_user_id,
          },
          eventDataListenerNameEnum.notification_event,
        );

        const contactData =
          await this.contactBookService.bunchNumberIdDetailsFormatted(
            [to_user_id],
            from_user_id,
            true,
          );
        if (sendNotifToFromUser) {
          if (is_contact) {
            result.other_user_first_name = contactData[to_user_id]?.name;
          }
          if (result.other_user_first_name) {
            const fromUserNotif = notificationDataHandler.sendYapDirectly(
              result.other_user_first_name,
            );
            await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
              `notif_${Math.random()}_${result.other_user_pn_id}`,
              {
                body: fromUserNotif.body,
                title: fromUserNotif.title,
                bypass_last_notification_send_duration: true,
                notification_type: 'shop',
                notification_data: JSON.stringify({
                  type: 'shop',
                  s_p: 'homeScreen2',
                }),
                retries: 10,
                sendDuringGoldenTime: undefined,
                user_id: from_user_id,
              },
              eventDataListenerNameEnum.notification_event,
            );
          }
        }
      }
    } else {
      const contactData = is_contact
        ? await this.contactBookService.bunchNumberIdDetailsFormatted(
            [to_user_id],
            from_user_id,
            true,
          )
        : null;
      let contact_id = contactData?.[to_user_id]?.ci_id;

      const finalResponse = await this.questionsRepo.query(
        `
          with
            acc as (
              UPDATE
                activity
              set
                action = $8,
                send_directly = true
              where
                activity.id = $1
                and action is null
              RETURNING id
            )
          INSERT into
            activities_options(
              activity_id,
              option_type,
              "order",
              user_id,
              contact_id,
              selected,
              selected_from_type
            )
          select $1, $2, $3, $4, $5, $6, $7 from acc where acc.id is not null

          RETURNING id
        `,
        [
          activity_id,
          OptionTypeEnum.friend,
          Math.floor(22 + Math.random() * 5),
          is_contact ? null : to_user_id,
          is_contact ? contact_id : null,
          true,
          selectedFromCategoryEnum.send_directly,
          ActivtiesActionTypeEnum.ATTEMPTED,
        ],
      );
      if (finalResponse[0]?.id) {
        const data = {
          activity_id: activity_id,
          is_contact,
          to_user_id,
          activity_options_id: finalResponse[0]?.id,
        };
        await this.cacheHelperService.hset(
          this.cacheHelperService.sendYapDirectlyData +
            from_user_id +
            activity_id,
          data,
          60,
        );

        if (sendNotifToFromUser) {
          let name;
          if (is_contact) {
            name = contactData[to_user_id]?.name;
          } else {
            const fdata = await this.userService.findBulkOtherUsers([
              to_user_id,
            ]);
            name = fdata[to_user_id].first_name;
          }
          if (name) {
            const fromUserNotif = notificationDataHandler.sendYapDirectly(name);
            await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
              `notif_${Math.random()}_${name}_${from_user_id}_${to_user_id}`,
              {
                body: fromUserNotif.body,
                title: fromUserNotif.title,
                bypass_last_notification_send_duration: true,
                notification_type: 'shop',
                notification_data: JSON.stringify({
                  type: 'shop',
                  s_p: 'homeScreen2',
                }),
                retries: 10,
                sendDuringGoldenTime: undefined,
                user_id: from_user_id,
              },
              eventDataListenerNameEnum.notification_event,
            );
          }
        }
      }
    }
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

  async getCoinsQuestons() {
    const result: {
      max_result?: number;
      questions?: {
        id: number;
        prompt: string;
        emoji?: string;
        img_url?: string;
      }[];
    } = {
      max_result: 50,
      questions: [],
    };
    const data = await this.questionsRepo.query(`
      select
        *
      from
        question qq
      order by
        random()
      limit
        50
      `);

    data.map((r) => {
      result.questions.push({
        id: r.id,
        prompt: r.prompt,
        emoji: r.emoji,
        img_url: AllEmojis[Math.floor(Math.random() * AllEmojis.length)],
      });
    });

    return result;
  }

  // async getPolls(jwtDecoded: jwtResponseInterface) {
  //   const colors = [
  //     '#1AD3FF',
  //     '#C87FFF',
  //     '#FC669E',
  //     '#FF8736',
  //     '#FF8736',
  //     '#FF8736',
  //   ];
  //   let user_data = (
  //     await this.questionsRepo.query(
  //       `select um.next_polls_in,um.creation_datetime from user_master um where um.id=$1`,
  //       [jwtDecoded.user_id],
  //     )
  //   )[0];

  //   const last_poll_time = user_data.next_polls_in;
  //   const newUser =
  //     new Date(user_data.creation_datetime).getTime() - new Date().getTime() >
  //     24 * 60 * 60 * 1000;

  //   if (new Date().getTime() < new Date(last_poll_time).getTime()) {
  //     return {
  //       next_poll: new Date(last_poll_time).getTime(),
  //     };
  //   }

  //   await this.checkActivityKeyExists(jwtDecoded.user_id);

  //   const unAttemptedIds = await this.getUnattemptedIds(jwtDecoded.user_id);

  //   if (unAttemptedIds.length) {
  //     const unAttemptedQuestions: {
  //       id: number;
  //       last_option_recreated_time: Date;
  //       user_id: number;
  //       contact_id: number;
  //       influencer_id: number;
  //       order: number;
  //       option_type: OptionTypeEnum;
  //       prompt: string;
  //       emoji?: string;
  //       image_url?: string;
  //       shuffle_count?: number;
  //       option_id?: number;
  //     }[] = await this.questionsRepo.query(
  //       `
  //     select
  //       aa.id,
  //       aa.shuffle_count,
  //       aa.last_option_recreated_time,
  //       ab.user_id,
  //       ab.id as option_id,
  //       cb.phone_number_id as contact_id,
  //       ab.influencer_id,
  //       ab.order,
  //       ab.option_type,
  //       qq.prompt,
  //       qq.emoji,
  //       qq.image_url
  //     from
  //       activity aa
  //       inner join question qq on qq.id=aa.question_id
  //       inner join activities_options ab on ab.activity_id = aa.id
  //       left join contact_book cb on cb.id=ab.contact_id
  //     where
  //       aa.action is null
  //     and
  //       aa.id In(${unAttemptedIds.map((r, idx) => `$${idx + 1}`)});
  //       `,
  //       unAttemptedIds.map((r) => +r),
  //     );

  //     let to_return: {
  //       total_q: number;
  //       result: [
  //         {
  //           id?: number;
  //           emoji?: string;
  //           img_url?: string;
  //           total_options?: number;
  //           set_no?: number;
  //           prompt?: string;
  //           color?: string;
  //           can_rewind?: boolean;
  //           worth?: number;
  //           options?: {
  //             id?: number;
  //             type?: OptionTypeEnum;
  //             name?: string;
  //             img_url?: string;
  //             number?: number;
  //             initials?: string;
  //           }[];
  //         }?,
  //       ];
  //     } = {
  //       total_q: 12,
  //       result: [],
  //     };

  //     let unAttemptedQuestionsDict: {
  //       [id: number]: {
  //         id?: number;
  //         emoji?: string;
  //         img_url?: string;
  //         total_options?: number;
  //         set_no?: number;
  //         prompt?: string;
  //         color?: string;
  //         can_rewind?: boolean;
  //         worth?: number;
  //         options?: {
  //           id?: number;
  //           type?: OptionTypeEnum;
  //           name?: string;
  //           referrer_id: number;
  //           img_url?: string;
  //           number?: number;
  //           initials?: string;
  //         }[];
  //       };
  //     } = {};

  //     let activityIdToOptionIdDict = {};

  //     let to_fetch_user_ids = [];
  //     let to_fetch_contact_ids = [];
  //     let to_fetch_influencer_ids = [];

  //     let recreteOptionsActivityIds = [];

  //     for (let i = 0; i < unAttemptedQuestions.length; i++) {
  //       const que = unAttemptedQuestions[i];
  //       // if (
  //       //   new Date(que.last_option_recreated_time).getTime() -
  //       //     new Date().getTime() >
  //       //   (newUser ? 5 * 60 * 1000 : 30 * 60 * 1000)
  //       // ) {
  //       //   recreteOptionsActivityIds.push(que.id);
  //       //   continue;
  //       // }
  //       unAttemptedQuestionsDict[que.id] = {
  //         ...(unAttemptedQuestionsDict[que.id] || {}),
  //         id: que.id,
  //         can_rewind: true,
  //         color: colors[Math.floor(Math.random() * colors.length)],
  //         emoji: que.emoji,
  //         prompt: que.prompt,
  //         set_no: questionSeriesSlot(que.shuffle_count),
  //         img_url: AllEmojis[Math.floor(AllEmojis.length * Math.random())],
  //         total_options: 4,
  //         worth: 24,
  //       };

  //       let toCheckWithId = que.option_id;
  //       if (
  //         !activityIdToOptionIdDict[que.id] ||
  //         !activityIdToOptionIdDict[que.id]?.[toCheckWithId]
  //       ) {
  //         if (!activityIdToOptionIdDict[que.id]) {
  //           activityIdToOptionIdDict[que.id] = {};
  //         }
  //         if (!activityIdToOptionIdDict[que.id][toCheckWithId]) {
  //           if (unAttemptedQuestionsDict[que.id].options == null) {
  //             unAttemptedQuestionsDict[que.id].options = [];
  //           }
  //           let max = questionSeriesSlot(que.shuffle_count) * 4;

  //           unAttemptedQuestionsDict[que.id].options[
  //             (que.order - (max - 3)) % 4
  //           ] = {
  //             id: que.option_id,
  //             referrer_id: que.user_id || que.contact_id || que.influencer_id,
  //             type: que.option_type,
  //           };

  //           activityIdToOptionIdDict[que.id][toCheckWithId] = 1;

  //           switch (que.option_type) {
  //             case OptionTypeEnum.friend:
  //               to_fetch_user_ids.push(que.user_id);
  //               break;
  //             case OptionTypeEnum.contact:
  //               to_fetch_contact_ids.push(que.contact_id);
  //               break;
  //             case OptionTypeEnum.incontact:
  //               to_fetch_user_ids.push(que.user_id);
  //               break;
  //             case OptionTypeEnum.influencer:
  //               to_fetch_influencer_ids.push(que.influencer_id);
  //               break;
  //           }
  //         }
  //       }
  //     }

  //     const { contact_data_dict, influencer_data_dict, user_data_dict } =
  //       await this.fetchOptionsData(
  //         to_fetch_user_ids,
  //         to_fetch_contact_ids,
  //         to_fetch_influencer_ids,
  //         jwtDecoded.user_id,
  //       );

  //     let dict_keys = Object.keys(unAttemptedQuestionsDict).map((r) => r);
  //     for (let i = 0; i < dict_keys.length; i++) {
  //       let data = unAttemptedQuestionsDict[dict_keys[i]];
  //       try {
  //         data.options = await this.optionsDataFormatter(
  //           data.options,
  //           contact_data_dict,
  //           user_data_dict,
  //           influencer_data_dict,
  //         );
  //       } catch (e) {
  //         recreteOptionsActivityIds.push(data.id);
  //       }
  //     }

  //     if (recreteOptionsActivityIds.length) {
  //       // create options
  //     }

  //     for (let i = 0; i < dict_keys.length; i++) {
  //       let activity_id = dict_keys[i];
  //       to_return.result.push({
  //         ...unAttemptedQuestionsDict[activity_id],
  //         options: unAttemptedQuestionsDict[activity_id].options.map((r) => {
  //           return {
  //             id: r.id,
  //             type: r.type,
  //             name: r.name || 'dd',
  //             img_url: r.img_url,
  //             number: r.number,
  //             initials: r.initials,
  //           };
  //         }),
  //       });
  //     }

  //     // @ts-ignore
  //     to_return.result = shuffle(to_return.result);

  //     return to_return;
  //   }

  //   let crossGender = (
  //     await this.questionsRepo.query(
  //       `
  //   select
  //     um.gender
  //   from
  //     user_master um
  //   where
  //     um.id = $1
  //     `,
  //       [jwtDecoded.user_id],
  //     )
  //   )[0];

  //   let seen_questions = await this.cacheHelperService.Lrange(
  //     this.cacheHelperService.seenQuestionsList + jwtDecoded.user_id,
  //     0,
  //     -1,
  //   );

  //   // TODO:  product integration
  //   let random_questions = await this.questionsRepo.query(
  //     `select * from question qq ${
  //       seen_questions.length
  //         ? `where qq.id Not In (${seen_questions.map(
  //             (r, idx) => `$${idx + 1}`,
  //           )})`
  //         : ``
  //     } order by random() limit 12`,
  //     [...seen_questions],
  //   );

  //   let random_friends = await this.searchService.getRandomOrderFriends(
  //     jwtDecoded.user_id,
  //     RelationsStatusEnum.approved,
  //     144,
  //   );

  //   let random_contacts = await this.searchService.getRandomContactsUser(
  //     jwtDecoded.user_id,
  //     'both',
  //     144,
  //   );

  //   let to_return: {
  //     total_q: number;
  //     result?: [
  //       {
  //         id?: number;
  //         emoji?: string;
  //         img_url?: string;
  //         total_options?: number;
  //         set_no?: number;
  //         prompt?: string;
  //         options?: {
  //           id?: number;
  //           type?: OptionTypeEnum;
  //           name?: string;
  //           referrer_id: number;
  //           img_url?: string;
  //           number?: number;
  //         }[];
  //         color?: string;
  //         can_rewind?: boolean;
  //         worth?: number;
  //       }?,
  //     ];
  //   } = {
  //     total_q: 12,
  //     result: [],
  //   };

  //   let prompt_to_id_dict = {};

  //   for (let i = 0; i < random_questions.length; i++) {
  //     let question: Question = random_questions[i];
  //     question.image_url =
  //       AllEmojis[Math.floor(AllEmojis.length * Math.random())];
  //     let options: {
  //       id?: number;
  //       type?: OptionTypeEnum;
  //       name?: string;
  //       referrer_id: number;
  //       img_url?: string;
  //       number?: number;
  //       initials?: string;
  //     }[] = [];

  //     random_friends = shuffle(random_friends);
  //     random_contacts = shuffle(random_contacts);

  //     prompt_to_id_dict[question.prompt] = question.id;

  //     // target gender
  //     let genders = [];
  //     if (question.target == QuestionsTargetTypeEnum.ANY) {
  //       genders = [GenderEnum.female, GenderEnum.male, GenderEnum.nonbinary];
  //     } else if (question.target == QuestionsTargetTypeEnum.FEMALE) {
  //       genders = [GenderEnum.female];
  //     } else if (question.target == QuestionsTargetTypeEnum.MALE) {
  //       genders = [GenderEnum.male];
  //     } else {
  //       if (crossGender == GenderEnum.male) {
  //         genders = [GenderEnum.female];
  //       } else if (crossGender == GenderEnum.female) {
  //         genders = [GenderEnum.male];
  //       } else {
  //         genders = [GenderEnum.male, GenderEnum.female];
  //       }
  //     }

  //     // if (random_friends.length) {
  //     //   random_friends.slice(0, 4).map((r) => {
  //     //     options.push({
  //     //       id: null,
  //     //       referrer_id: r,
  //     //       type: OptionTypeEnum.friend,
  //     //     });
  //     //   });
  //     // }

  //     // if (options.length < 4) {
  //     //   random_contacts.slice(0, 4).map((r) => {
  //     //     options.push({
  //     //       referrer_id: r?.on_app_id || r?.number,
  //     //       id: null,
  //     //       type: r?.on_app_id
  //     //         ? OptionTypeEnum.incontact
  //     //         : OptionTypeEnum.contact,
  //     //     });
  //     //   });
  //     // }

  //     if (options.length < 4) {
  //       const influencers = await this.getInfluencerData([]);
  //       let influencers_list = [];
  //       Object.keys(influencers).map((r) =>
  //         influencers_list.push(influencers[r]),
  //       );
  //       influencers_list = shuffle(influencers_list);
  //       influencers_list = influencers_list.splice(0, 4);
  //       options.push(
  //         ...influencers_list,
  //         // ...[
  //         //   {
  //         //     referrer_id: 111,
  //         //     img_url:
  //         //       'https://portfolio.example.invalid/user_profile_pic/TAnmay.png',
  //         //     name: 'Tanmay Bhat',
  //         //     type: OptionTypeEnum.influencer,
  //         //     number: 999999999,
  //         //   },
  //         //   {
  //         //     referrer_id: 112,
  //         //     img_url:
  //         //       'https://portfolio.example.invalid/user_profile_pic/CArry.png',
  //         //     name: 'Carry  Minati',
  //         //     type: OptionTypeEnum.influencer,
  //         //     number: 9999999999,
  //         //   },
  //         //   {
  //         //     referrer_id: 113,
  //         //     img_url:
  //         //       'https://portfolio.example.invalid/user_profile_pic/Bb.png',
  //         //     name: 'Bhuvan Bam',
  //         //     type: OptionTypeEnum.influencer,
  //         //     number: 9999999999,
  //         //   },
  //         //   {
  //         //     referrer_id: 114,
  //         //     img_url:
  //         //       'https://portfolio.example.invalid/user_profile_pic/Sara.png',
  //         //     name: 'Sara Ali Khan',
  //         //     type: OptionTypeEnum.influencer,
  //         //     number: 9999999999,
  //         //   },
  //         // ],
  //       );
  //     }

  //     options = options.slice(0, 4);

  //     to_return.result.push({
  //       color: colors[Math.floor(Math.random() * colors.length)],
  //       emoji: question.emoji,
  //       img_url: question.image_url,
  //       prompt: question.prompt,
  //       options: options,
  //       set_no: 1,
  //       total_options: 4,
  //       worth: 6,
  //     });
  //   }

  //   if (to_return.result.length) {
  //     let params = [];
  //     to_return.result.map((r) => {
  //       params.push(...[jwtDecoded.user_id, prompt_to_id_dict[r.prompt]]);
  //     });
  //     let n = 0;

  //     let total_options = [];
  //     to_return.result.map((r) => total_options.push(...r.options));

  //     const { contact_ids, influencer_ids, user_ids } =
  //       this.optionIdsToFetch(total_options);

  //     const { contact_data_dict, influencer_data_dict, user_data_dict } =
  //       await this.fetchOptionsData(
  //         user_ids,
  //         contact_ids,
  //         influencer_ids,
  //         jwtDecoded.user_id,
  //       );

  //     to_return.result.map((r) => {
  //       r.options = this.optionsDataFormatter(
  //         r.options,
  //         contact_data_dict,
  //         user_data_dict,
  //         influencer_data_dict,
  //       );
  //     });

  //     await this.questionsRepo.manager.transaction(async (qq) => {
  //       let query_result = await qq.query(
  //         `
  //     INSERT INTO
  //       activity(attempter_user_id, question_id, creation_datetime)
  //     VALUES
  //       ${to_return.result.map((r) => `($${++n},$${++n},now())`)} RETURNING id,
  //       question_id;
  //         `,
  //         params,
  //       );
  //       const question_id_to_activity_id_dict = {};

  //       query_result.map((r) => {
  //         question_id_to_activity_id_dict[r.question_id] = r.id;
  //       });

  //       to_return.result.map((r) => {
  //         r.id = question_id_to_activity_id_dict[prompt_to_id_dict[r.prompt]];
  //       });

  //       n = 0;
  //       let paramsOptions = [];
  //       let query = [];
  //       to_return.result.map((r) => {
  //         r.options.map((rr, idx) => {
  //           let user_id = null;
  //           let contact_id = null;
  //           let influencer_id = null;
  //           switch (rr.type) {
  //             case OptionTypeEnum.friend:
  //               user_id = rr.referrer_id;
  //               break;
  //             case OptionTypeEnum.contact:
  //               contact_id = rr.referrer_id;
  //               break;
  //             case OptionTypeEnum.incontact:
  //               user_id = rr.referrer_id;
  //               break;
  //             case OptionTypeEnum.influencer:
  //               influencer_id = rr.referrer_id;
  //               break;
  //           }
  //           paramsOptions.push(
  //             r.id,
  //             rr.type,
  //             idx + 1,
  //             user_id,
  //             contact_id,
  //             influencer_id,
  //           );

  //           query.push(`($${++n},$${++n},$${++n},$${++n},$${++n},$${++n})`);
  //         });
  //       });

  //       let optionsData = await qq.query(
  //         `
  //       INSERT into
  //         activities_options(
  //           activity_id,
  //           option_type,
  //           "order",
  //           user_id,
  //           contact_id,
  //           influencer_id
  //         )VALUES ${query.join(',')} RETURNING id,activity_id,"order"
  //         `,
  //         paramsOptions,
  //       );

  //       const activityIdToOrderToOptionId = {};

  //       optionsData.map((r) => {
  //         if (!activityIdToOrderToOptionId[r.activity_id]) {
  //           activityIdToOrderToOptionId[r.activity_id] = {};
  //         }
  //         activityIdToOrderToOptionId[r.activity_id][r.order] = r.id;
  //       });

  //       to_return.result.map((r) => {
  //         r.options.map((rr, idx) => {
  //           rr.id = activityIdToOrderToOptionId[r.id][idx + 1];
  //           delete rr.referrer_id;
  //         });
  //       });

  //       const membersNotExists =
  //         (await this.cacheHelperService.sCard(
  //           this.cacheHelperService.pendingQuestionsList + jwtDecoded.user_id,
  //         )) == 0;

  //       if (membersNotExists == false) {
  //         throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
  //       }

  //       await this.cacheHelperService.addToSet(
  //         this.cacheHelperService.pendingQuestionsList + jwtDecoded.user_id,
  //         to_return.result.map((r) => r.id),
  //       );
  //     });
  //   }

  //   return to_return;
  // }

  async getTopFourOptions(
    user_id: number,
    is_new_user: boolean,
    question_type: string,
    question_sub_type: string,
    contact_number_ids: number[],
    user?: User,
    exclude_number_list = [],
    exclude_user_ids = [],
    low_potential_user = [],
    shuffle_count = 0,
    question_idx = 0,
    fromGetMoreOptions = false,
  ): Promise<
    {
      id: number;
      selected_from_category_type: selectedFromCategoryEnum;
      key_category: string;
      from_permanent_chances?: boolean;
    }[]
  > {
    exclude_number_list = exclude_number_list.map((r) => +r);
    exclude_user_ids = exclude_user_ids.map((r) => +r);
    low_potential_user = low_potential_user.map((r) => +r);
    let oppoGender = false;
    if (question_type == 'crush' || question_type == 'flirt') {
      oppoGender = true;
    }
    let hardExcludeList = [user.phone_number.id]; // * only numbers
    //* exclude list should also have this
    const blockedUsers = await this.searchService.getDirectRelations(user_id, [
      RelationsStatusEnum.got_blocked,
      RelationsStatusEnum.has_blocked,
    ]);
    const exclude = await this.userService.getnumberIdFromUserId(blockedUsers);
    const excludeUsers = await this.userService.getUserIdsFromNumberIds(
      exclude_number_list,
    );

    exclude_number_list.map((r) => {
      if (excludeUsers[r]) {
        exclude_user_ids.push(excludeUsers[r]);
      }
    });

    blockedUsers.map((r) => {
      if (exclude[r]) {
        hardExcludeList.push(exclude[r]);
      }
    });

    if (fromGetMoreOptions) {
      hardExcludeList.push(...exclude_number_list);
    }

    // basically exclude_number_list is present suggested users so kind of low potential
    // exclude_user_ids is just user form of exclude_number_list

    let options = await this.getTopFourOptionsHandler(
      user_id,
      is_new_user,
      question_type,
      question_sub_type,
      contact_number_ids,
      user,
      exclude_number_list,
      exclude_user_ids,
      low_potential_user,
      shuffle_count,
      question_idx,
      hardExcludeList,
      oppoGender,
    );

    if (options.length < 4) {
      const last30MinTime =
        (new Date().getTime() - 30 * 60 * 1000) / (60 * 1000);
      low_potential_user = await this.getPreviosSuggestedNumbers(
        user_id,
        is_new_user,
        true,
        last30MinTime,
      );
      let newOptions = await this.getTopFourOptionsHandler(
        user_id,
        is_new_user,
        question_type,
        question_sub_type,
        contact_number_ids,
        user,
        exclude_number_list,
        exclude_user_ids,
        low_potential_user,
        shuffle_count,
        question_idx,
        hardExcludeList,
        oppoGender,
      );

      options = [...options, ...newOptions].splice(0, 4);

      // fs.appendFileSync(
      //   'options_data',
      //   `\nmade_more_options:${JSON.stringify(options)}`,
      // );

      if (options.length < 4) {
        let newOptions = await this.getTopFourOptionsHandler(
          user_id,
          is_new_user,
          question_type,
          question_sub_type,
          contact_number_ids,
          user,
          exclude_number_list,
          exclude_user_ids,
          [],
          shuffle_count,
          question_idx,
          hardExcludeList,
          oppoGender,
        );

        options = [...options, ...newOptions].splice(0, 4);

        // fs.appendFileSync(
        //   'options_data',
        //   `\nmade_event_more_options:${JSON.stringify(options)}`,
        // );
      }
    }

    // const fs = require('fs');
    // fs.appendFileSync(
    //   'options_data',
    //   `\n\n***\n${JSON.stringify({
    //     options,
    //     is_new_user,
    //     question_type,
    //     question_sub_type,
    //     contact_number_ids,
    //     exclude_number_list,
    //     exclude_user_ids,
    //     low_potential_user,
    //     shuffle_count,
    //     question_idx,
    //     fromGetMoreOptions,
    //   })}\n***\n\n`,
    // );

    return options;
  }

  async getTopFourOptionsHandler(
    user_id: number,
    is_new_user: boolean,
    question_type: string,
    question_sub_type: string,
    contact_number_ids: number[],
    user?: User,
    exclude_number_list = [],
    exclude_user_ids = [],
    low_potential_user = [],
    shuffle_count = 0,
    question_idx = 0,
    hardExcludeList = [],
    oppoGender = false,
  ) {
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

    // make it using prob

    let [personalizedData, globalData, specialPeople, randomOrNewData] =
      await Promise.all([
        true
          ? this.getPersonalized(
              user_id,
              question_type,
              question_sub_type,
              8,
              exclude_number_list,
              low_potential_user,
              question_idx,
              hardExcludeList,
            )
          : [],
        true
          ? this.getGlobal(
              user_id,
              question_type,
              question_sub_type,
              contact_number_ids,
              8,
              exclude_number_list,
              low_potential_user,
              user,
              hardExcludeList,
              is_new_user,
              oppoGender,
            )
          : ([] as { number_id: number; category: string }[]),
        true
          ? this.getSpecialUsers(
              user_id,
              question_sub_type,
              contact_number_ids,
              user,
              exclude_number_list,
              low_potential_user,
              8,
              hardExcludeList,
              oppoGender,
            )
          : ([] as {
              number_id: number;
              categoryKey: string;
              from_permanent_chances: boolean;
            }[]),
        true
          ? this.getNewRandomPeople(
              user_id,
              question_sub_type,
              contact_number_ids,
              user,
              exclude_number_list,
              exclude_user_ids,
              low_potential_user,
              8,
              is_new_user,
              question_idx,
              hardExcludeList,
              oppoGender,
            )
          : [],
      ]);

    // let personalizedData = await this.getPersonalized(
    //   user_id,
    //   question_type,
    //   question_sub_type,
    //   8,
    //   exclude_number_list,
    //   low_potential_user,
    //   question_idx,
    //   hardExcludeList,
    // );
    // let globalData = await this.getGlobal(
    //   user_id,
    //   question_type,
    //   question_sub_type,
    //   contact_number_ids,
    //   8,
    //   exclude_number_list,
    //   low_potential_user,
    //   user,
    //   hardExcludeList,
    //   is_new_user,
    //   oppoGender,
    // );
    // let specialPeople = await this.getSpecialUsers(
    //   user_id,
    //   question_sub_type,
    //   contact_number_ids,
    //   user,
    //   exclude_number_list,
    //   low_potential_user,
    //   8,
    //   hardExcludeList,
    //   oppoGender,
    // );
    // let randomOrNewData = await this.getNewRandomPeople(
    //   user_id,
    //   question_sub_type,
    //   contact_number_ids,
    //   user,
    //   exclude_number_list,
    //   exclude_user_ids,
    //   low_potential_user,
    //   8,
    //   is_new_user,
    //   question_idx,
    //   hardExcludeList,
    //   oppoGender,
    // );

    const userDict = {};

    let options: {
      id: number;
      selected_from_category_type: selectedFromCategoryEnum;
      key_category: string;
      from_permanent_chances?: boolean;
    }[] = [];

    let n = 0;

    let iterations = 0;

    personalizedData = shuffle(personalizedData);
    globalData = shuffle(globalData);
    specialPeople = shuffle(specialPeople);
    randomOrNewData = shuffle(randomOrNewData);

    while (n <= 3 && iterations < 10) {
      iterations++;
      if (getGlobal && globalData[n] && !userDict[globalData[n].number_id]) {
        options.push({
          id: globalData[n].number_id,
          key_category: globalData[n].category,
          selected_from_category_type: selectedFromCategoryEnum.global,
        });
        userDict[globalData[n].number_id] = 1;
        if (options.length == 4) {
          break;
        }
      }
      if (
        getSpecialUsers &&
        specialPeople[n]?.number_id &&
        !userDict[specialPeople[n]?.number_id]
      ) {
        options.push({
          id: specialPeople[n]?.number_id,
          key_category: specialPeople[n]?.categoryKey,
          selected_from_category_type: selectedFromCategoryEnum.special,
          from_permanent_chances: specialPeople[+n]?.from_permanent_chances,
        });
        userDict[specialPeople[n]?.number_id] = 1;
        if (options.length == 4) {
          break;
        }
      }
      if (
        getPersonalized &&
        personalizedData[n] &&
        !userDict[personalizedData[n]]
      ) {
        options.push({
          id: personalizedData[n],
          key_category: null,
          selected_from_category_type: selectedFromCategoryEnum.personalized,
        });
        userDict[personalizedData[n]] = 1;
        if (options.length == 4) {
          break;
        }
      }

      if (
        getNewOrRandom &&
        randomOrNewData[n] &&
        !userDict[randomOrNewData[n].number_id]
      ) {
        options.push({
          id: randomOrNewData[n].number_id,
          key_category: randomOrNewData[n]?.categoryKey,
          selected_from_category_type: selectedFromCategoryEnum.newOrRandom,
        });
        userDict[randomOrNewData[n].number_id] = 1;
        if (options.length == 4) {
          break;
        }
      }
      ++n;
    }
    n = 0;
    iterations = 0;
    while (n <= 3 && iterations < 10 && options.length < 4) {
      iterations++;
      if (globalData[n] && !userDict[globalData[n].number_id]) {
        options.push({
          id: globalData[n].number_id,
          key_category: globalData[n].category,
          selected_from_category_type: selectedFromCategoryEnum.global,
        });
        userDict[globalData[n].number_id] = 1;
        if (options.length == 4) {
          break;
        }
      }
      if (
        specialPeople[n]?.number_id &&
        !userDict[specialPeople[n]?.number_id]
      ) {
        options.push({
          id: specialPeople[n]?.number_id,
          key_category: specialPeople[n]?.categoryKey,
          selected_from_category_type: selectedFromCategoryEnum.special,
        });
        userDict[specialPeople[n]?.number_id] = 1;
        if (options.length == 4) {
          break;
        }
      }
      if (personalizedData[n] && !userDict[personalizedData[n]]) {
        options.push({
          id: personalizedData[n],
          key_category: null,
          selected_from_category_type: selectedFromCategoryEnum.personalized,
        });
        userDict[personalizedData[n]] = 1;
        if (options.length == 4) {
          break;
        }
      }

      if (randomOrNewData[n] && !userDict[randomOrNewData[n].number_id]) {
        options.push({
          id: randomOrNewData[n].number_id,
          key_category: randomOrNewData[n]?.categoryKey,
          selected_from_category_type: selectedFromCategoryEnum.newOrRandom,
        });
        userDict[randomOrNewData[n].number_id] = 1;
        if (options.length == 4) {
          break;
        }
      }
      ++n;
    }

    options = shuffle(options);

    return options;
  }

  async checkPersonalizedKeyIfNotCreate(
    user_id: number,
    category: string,
    sub_category?: string,
  ) {
    const key = user_id + (sub_category ?? category);
    const exists = await this.cacheHelperService.keyExists(key);

    const elements = [];
    const scores = [];
    if (!exists) {
      if (sub_category) {
        const data = await this.questionsRepo.query(
          `
            select
              u2u.to_pn_id,u2u.score
            from
              user2_user_data u2u
              inner join question_sub_category qsc on qsc.id = u2u.question_subcategory_id
              and qsc.val = $2
            where
              u2u.user_1_id = $1
              and u2u.inactive is not true
            `,
          [user_id, sub_category],
        );

        if (data.length) {
          data.map((r) => {
            elements.push(r.to_pn_id);
            scores.push(+r.score);
          });
        }
      } else {
        const data = await this.questionsRepo.query(
          `
        select
          u2u.to_pn_id,u2u.score
        from
          user2_user_data u2u
          inner join question_category qc on qc.id = u2u.question_category_id
          and qc.val = $2
        where
          u2u.user_1_id = $1
          and u2u.inactive is not true
          `,
          [user_id, category],
        );

        if (data.length) {
          data.map((r) => {
            elements.push(r.to_pn_id);
            scores.push(+r.score);
          });
        }
      }

      if (elements.length) {
        await this.cacheHelperService.zaddMainRedis(key, scores, elements);
      }
    }
  }

  async getPersonalized(
    user_id: number,
    question_type: string,
    question_subtype: string,
    options: number,
    exclude_list: number[],
    lowPotentialNumbers: number[],
    question_idx = 0,
    hardExcludeList = [],
  ) {
    await this.checkPersonalizedKeyIfNotCreate(
      user_id,
      question_type,
      question_subtype,
    );
    let key = user_id + question_subtype;
    let total_items = await this.cacheHelperService.zcard(key);

    const fromButtomHalf = question_idx % 2 == 0 ? false : true;
    let start = fromButtomHalf ? Math.floor(total_items / 2) : 0;
    let end = fromButtomHalf ? -1 : Math.floor(total_items / 2);

    if (total_items < 5) {
      start = 0;
      end = -1;
    }
    // TODO: also from other suggested types ?? similar categories hai toh (would work on idea eventually)

    let allNumberIds = (
      await this.cacheHelperService.zrange(key, start, end)
    ).map((r) => +r);

    allNumberIds = shuffle(allNumberIds);

    const intialResult = weightedRandomSelect(
      allNumberIds,
      [...lowPotentialNumbers, ...exclude_list],
      [],
      hardExcludeList,
      options,
      0.9,
      true,
    )
      .splice(0, 4)
      .map((r) => +r);

    key = user_id + question_type;
    total_items = await this.cacheHelperService.zcard(key);
    start = fromButtomHalf ? Math.floor(total_items / 2) : 0;
    end = fromButtomHalf ? -1 : Math.floor(total_items / 2);
    end = end == 0 ? -1 : end;

    if (total_items < 5) {
      start = 0;
      end = -1;
    }

    let categoriesIds = (
      await this.cacheHelperService.zrange(key, start, end, false)
    ).map((r) => +r);

    categoriesIds = shuffle(categoriesIds);

    // TODO check which user get into this
    const mainCategoriesUsers = weightedRandomSelect(
      categoriesIds,
      lowPotentialNumbers,
      [],
      [...exclude_list, ...hardExcludeList],
      options,
      nonSubCategoryInverseSelectionPercetage,
      true,
    )
      .splice(0, 4)
      .map((r) => +r);

    const finalResult = [...intialResult, ...mainCategoriesUsers];

    return shuffle(finalResult);
  }

  getGenderKeysDesc(targetGender: GenderEnum, priorityOppositeGender = false) {
    const genders = [];
    if (!priorityOppositeGender) {
      genders.push(targetGender);
      [GenderEnum.female, GenderEnum.male, GenderEnum.nonbinary].map((r) => {
        if (!genders.includes(r)) {
          genders.push(r);
        }
      });
    } else {
      if (targetGender == GenderEnum.female) {
        genders.push(GenderEnum.male);
      } else if (targetGender == GenderEnum.male) {
        genders.push(GenderEnum.female);
      } else {
        genders.push(GenderEnum.nonbinary);
      }
      [GenderEnum.female, GenderEnum.male, GenderEnum.nonbinary].map((r) => {
        if (!genders.includes(r)) {
          genders.push(r);
        }
      });
    }

    return genders;
  }

  createDistanceKey(user: User, question_subtype: string, oppoGender = false) {
    const keys = [];
    const defKey = [
      user.curr_pol.institution.id,
      question_subtype,
      user.curr_pol.grade_status,
      user.gender,
    ].join('_');

    keys.push(defKey);

    // self gender first
    // because this is basically what from this gender people select in option which will be wrong
    const genders = this.getGenderKeysDesc(user.gender);

    [
      // TODO: similar categories extenstions too
      'gender',
      'grade',
    ].map((r) => {
      if (r == 'gender') {
        genders.map((r, idx) => {
          const fKey = [user.curr_pol.institution.id, question_subtype];
          if (r != user.gender) {
            fKey.push(user.curr_pol.grade_status, r);
            keys.push(fKey.join('_'));
          }
        });

        keys.push(
          [user.curr_pol.institution.id, user.curr_pol.grade_status].join('_'),
        );

        // only for my gender coz new user pushed in every gender
        keys.push(
          [
            user.curr_pol.institution.id,
            user.curr_pol.grade_status,
            user.gender,
          ].join('_'),
        );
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
    keys.push(user.curr_pol.institution.id);

    return keys;
  }

  async getGlobal(
    user_id: number,
    question_type: string,
    question_subtype: string,
    contact_ids: number[],
    total_options = 8,
    excludeList: number[],
    lowPotentialNumbers: number[],
    user?: User,
    hardExcludeList = [],
    is_new_user = false,
    oppoGender = false,
  ): Promise<{ number_id: number; category: string }[]> {
    // crush and flirt global?
    const noCrushAndFlirtGlobal = await this.cacheHelperService.redisFetch(
      'cfGlobalNo',
    );
    if (['crush', 'flirt'].includes(question_type) && noCrushAndFlirtGlobal) {
      return [];
    }

    lowPotentialNumbers = [...lowPotentialNumbers, ...excludeList];

    // excluding list so that user who have to be repeacted gets repeated
    excludeList = [];

    user ??= await this.userService.findSelfUser(user_id);

    const keys = this.createDistanceKey(user, question_subtype, oppoGender);

    const gendersKeysDesc = oppoGender
      ? this.getGenderKeysDesc(user.gender, oppoGender)
      : [];

    const esResult = await this.searchService.questionOptionsAdvance(
      keys,
      contact_ids,
      question_subtype,
      total_options,
      hardExcludeList,
      lowPotentialNumbers,
      is_new_user,
      gendersKeysDesc,
    );

    return esResult;
  }

  async getSpecialUsers(
    user_id: number,
    question_subtype: string,
    contact_ids: number[],
    user?: User,
    excludeList = [],
    lowPotentialnumbers = [],
    total_itms = 4,
    hardExcludeList = [],
    oppoGender = false,
  ): Promise<
    {
      number_id: number;
      categoryKey: string;
      from_permanent_chances: boolean;
    }[]
  > {
    user ??= await this.userService.findSelfUser(user_id);

    const keys = this.createDistanceKey(user, question_subtype, oppoGender);

    lowPotentialnumbers = [...lowPotentialnumbers, ...excludeList];
    // excluding list so that user who have to be repeacted gets repeated
    excludeList = [];

    const gendersKeysDesc = oppoGender
      ? this.getGenderKeysDesc(user.gender, oppoGender)
      : [];

    const esResult = await this.searchService.getSpecialUsers(
      keys,
      contact_ids,
      question_subtype,
      total_itms,
      undefined,
      hardExcludeList,
      lowPotentialnumbers,
      undefined,
      gendersKeysDesc,
    );

    return esResult;
  }

  async getNewRandomPeople(
    user_id: number,
    question_subtype: string,
    contact_number_ids: number[],
    user?: User,
    excludeNumberList = [],
    excludeUserList = [],
    lowPotentialNumbers = [],
    total_items = 4,
    is_new_user = false,
    question_idx = 0,
    hardExcludeList = [],
    oppoGender = false,
  ): Promise<{ number_id: number; categoryKey?: string }[]> {
    const createRandom = is_new_user
      ? true
      : question_idx % 2 == 0
      ? true
      : false;

    let funcResponse: { number_id: number; categoryKey?: string }[] = [];
    if (!createRandom) {
      user ??= await this.userService.findSelfUser(user_id);

      const keys = this.createDistanceKey(user, question_subtype, oppoGender);

      const gendersKeysDesc = oppoGender
        ? this.getGenderKeysDesc(user.gender, oppoGender)
        : [];

      funcResponse = await this.searchService.getSpecialUsers(
        keys,
        contact_number_ids,
        question_subtype,
        total_items,
        true,
        [...excludeNumberList, ...hardExcludeList],
        lowPotentialNumbers,
        true,
        gendersKeysDesc,
      );
    }

    excludeNumberList.push(
      ...funcResponse.map((r) => r.number_id),
      // ...hardExcludeList,
    );

    excludeUserList = [];

    const excludeNumbersDict = {};
    excludeNumberList.map((r) => {
      excludeNumbersDict[r] = 1;
    });

    const hardExcludeDict = {};
    hardExcludeList.map((r) => {
      hardExcludeDict[r] = 1;
    });
    const hardExcludeUsers = [];

    let createRandomLength = total_items - funcResponse.length;
    const lowPotentialUserDict = await this.userService.getUserIdsFromNumberIds(
      [...lowPotentialNumbers, ...excludeNumberList, ...hardExcludeList],
    );
    const lowPotentialNumbersFreq = {};
    lowPotentialNumbers.map((r) => {
      if (!lowPotentialNumbersFreq[r]) {
        lowPotentialNumbersFreq[r] = 1;
      } else {
        lowPotentialNumbersFreq[r] += 1;
      }
    });
    const lowPotentialUsers = [];
    Object.keys(lowPotentialUserDict).map((r) => {
      if (hardExcludeDict[r]) {
        hardExcludeUsers.push(lowPotentialUserDict[r]);
      } else if (excludeNumbersDict[r]) {
        excludeUserList.push(lowPotentialUserDict[r]);
      } else {
        for (let j = 0; j < lowPotentialNumbersFreq[r]; j++) {
          lowPotentialUsers.push(lowPotentialUserDict[r]);
        }
      }
    });
    const result = await this.CreateRandom(
      user_id,
      user,
      createRandomLength,
      hardExcludeUsers,
      hardExcludeList,
      [...lowPotentialNumbers, ...excludeNumberList],
      [...lowPotentialUsers, ...excludeUserList],
      oppoGender,
    );

    result.map((r) => {
      funcResponse.push({
        number_id: r,
        categoryKey: null,
      });
    });

    return funcResponse;
  }

  createRandomHandler(
    lowPotentialUsers: number[],
    friends: number[],
    fromSchool: number[],
    fromContactOnapp: number[],
  ) {
    let toReturn = [];
    let newFriends = [];
    let oldFriends = [];

    const lowPotentialUsersDict = {};
    lowPotentialUsers.map((r) => {
      lowPotentialUsersDict[r] = 1;
    });

    let toFillSpaces = 4;

    friends.map((r) => {
      if (!lowPotentialUsersDict[r]) {
        newFriends.push(r);
      } else {
        oldFriends.push(r);
      }
    });

    if (newFriends.length) {
      toFillSpaces -= newFriends.length;
      toReturn.push(...newFriends);
    }
    const toPushOtherFriends = oldFriends.slice(
      0,
      Math.max(0, Math.max(0, 2 - newFriends.length)),
    );

    if (toPushOtherFriends.length) {
      toFillSpaces = 2;
      toReturn.push(...toPushOtherFriends);
    }

    if (fromSchool.length) {
      toReturn.push(...fromSchool.slice(0, toFillSpaces));
    }

    if (fromContactOnapp.length) {
      const remaningSpace = Math.floor(toFillSpaces * 0.5);
      if (remaningSpace > 0) {
        toReturn = toReturn.slice(0, -remaningSpace);
        toReturn.push(...fromContactOnapp.slice(0, remaningSpace));
      }
    }

    return toReturn.slice(0, 4);
  }

  private async CreateRandom(
    user_id: number,
    user: User,
    total_len = 4,
    exclude_user_ids = [],
    exclude_number_ids = [],
    lowPotentialNumbers = [],
    lowPotentialUsers = [],
    oppoGender = false,
  ) {
    let user_ids = [];
    let numbers_ids = [];
    // low potential user only with probability when exhausted
    const gendersKeysDesc = oppoGender
      ? this.getGenderKeysDesc(user.gender, oppoGender)
      : [];

    const randomFriends = await this.searchService.getDirectRelations(
      user_id,
      [RelationsStatusEnum.approved],
      exclude_user_ids,
      'random',
      total_len,
      lowPotentialUsers,
      gendersKeysDesc,
    );

    // school nearest grades
    const esResult =
      await this.searchService.getSchoolUsersWithNearestNeighbours(
        user.curr_pol.institution.id,
        user.curr_pol.grade_status,
        user.curr_pol.grade_status.includes('grade')
          ? InstitutionTypeEnum.school
          : InstitutionTypeEnum.college,
        8,
        exclude_user_ids,
        lowPotentialUsers,
        gendersKeysDesc,
      );

    // contact on app
    const esResultContactOnApp =
      await this.searchService.getDistanceBasedTopContacts(
        user,
        8,
        exclude_number_ids,
        exclude_user_ids,
        lowPotentialNumbers,
        true,
        gendersKeysDesc,
      );

    user_ids = this.createRandomHandler(
      lowPotentialUsers,
      randomFriends,
      esResult,
      esResultContactOnApp,
    );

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

    if (total_len > 0) {
      const esResult = await this.searchService.getDistanceBasedTopContacts(
        user,
        8,
        exclude_number_ids,
        exclude_user_ids,
        lowPotentialNumbers,
      );
      esResult.map((r) => {
        numbers_ids.push(r.number_id);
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

    const questionsDone = {};

    data.map((r) => {
      if (!questionsDone[r.prompt]) {
        questionsDone[r.prompt] = 1;
        params.push(r.prompt, r.categories, r.sub_categories, r.emoji);
        paramsStr.push(
          `($${++paramsn},$${++paramsn},$${++paramsn},$${++paramsn})`,
        );
      } else {
        console.log('dublicate');
      }
      // paramsStr.push(`('${r.prompt}','${r.categories}',${})`)
    });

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
              insert_sub_cat_data
            where
              insert_sub_cat_data.val = input_data.sub_category
          )
        )
      from
        input_data

        ON CONFLICT (prompt) DO UPDATE set emoji=EXCLUDED.emoji,question_category_id=EXCLUDED.question_category_id,question_subcategory_id=EXCLUDED.question_subcategory_id
      `,
      params,
    );
  }
}
