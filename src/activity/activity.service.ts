import {
  BadRequestException,
  forwardRef,
  Inject,
  Injectable,
} from '@nestjs/common';
import {
  CreateActivityDto,
  GetPollDataDto,
  InboxFriendsPagination,
  InboxYouPagination,
} from './dto/create-activity.dto';
import { UpdateActivityDto } from './dto/update-activity.dto';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { InjectRepository } from '@nestjs/typeorm';
import { Activity } from './entities/activity.entity';
import { Repository } from 'typeorm';
import { GenderEnum, GenderInboxTitle } from '../user/enums/user.enum';
import {
  GradeInboxTitle,
  GradeStatusEnum,
} from '../phase_of_life/enums/grade_status.enum';
import { SearchService } from '../search/search.service';
import { RelationsStatusEnum } from '../relations/enums/relations.enum';
import { nameFormatter } from '../utils/name_formatter.util';
import { OptionTypeEnum } from './enums/activity.enum';
import { jwtDecode } from 'jwt-decode';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import { QuestionsService } from '../questions/questions.service';
import { UserService } from '../user/user.service';
import { initialsGenerator } from '../utils/initials_generator.util';
import { AllEmojis } from '../questions/constants/questions.constants';
import { ActivityRevealType } from '../questions/enums/questions.enum';
import { UserProductRelation } from '../user_product_relations/entities/user_product_relation.entity';
import { UserProductRelationsService } from '../user_product_relations/user_product_relations.service';
import { MainFeaturesEnum } from '../features/enums/features.enum';
import { User } from '../user/entities/user.entity';
import { CacheHelperService } from '../cache_helper/cache_helper.service';
import { oneDayMilis } from '../utils/expiry_time.util';
import { ElasticSearchEnumValues } from '../search/enums/search.enum';
import { ActivitiesOptions } from './entities/activities_options.entity';
import { KeyVault } from '../utils/key_vault/entities/key_vault.entity';

const totalInboxLen = 15;
const totalInboxFriendsLen = 10;

@Injectable()
export class ActivityService {
  constructor(
    // @InjectRepository(ActivitiesOptions)
    // private readonly activityOptionsRepo: Repository<ActivitiesOptions>,

    @Inject(forwardRef(() => SearchService))
    private readonly searchService: SearchService,

    @Inject(forwardRef(() => QuestionsService))
    private readonly questionsService: QuestionsService,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,

    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,

    @Inject(forwardRef(() => UserProductRelationsService))
    private readonly userProductRelationsService: UserProductRelationsService,

    @InjectRepository(User)
    private readonly activityRepo: Repository<User>,
  ) {}

  inboxTitleGenerator(gender: GenderEnum, gradeStatus: GradeStatusEnum) {
    const title = `From ${GenderInboxTitle(gender)} in ${GradeInboxTitle(
      gradeStatus,
    )}`;
    return title;
  }

  async inbox(
    jwtDecoded: jwtResponseInterface,
    inboxYouPagination: InboxYouPagination,
  ) {
    const { user_id } = jwtDecoded;
    const { pagination_key } = inboxYouPagination;

    const response: {
      total_results?: number;
      count?: number;
      results?: [
        {
          id: number;
          title: string;
          gender: GenderEnum;
          creation_datetime: Date;
          seen: boolean;
        }?,
      ];
    } = { total_results: totalInboxLen, results: [] };

    const phone_number_id = (
      await this.activityRepo.query(
        `
        select
            um.phone_number_id
          from
            user_master um
          where
            um.id = $1
      `,
        [user_id],
      )
    )?.[0]?.phone_number_id;

    const inboxIds = await this.searchService.getInbox(
      user_id,
      phone_number_id,
      pagination_key ? new Date(pagination_key).getTime() : null,
    );

    if (!inboxIds?.length) {
      return response;
    }

    let data = await this.activityRepo.query(
      `
    select
     aa.id,
     aa.creation_datetime,
     um.gender,
     pol.grade_status,
     aa.has_not_seen,
     pnr.unseen_inbox_count
     
     from activity aa
     inner join activities_options ao on ao.activity_id = aa.id
     and ao.selected
     inner join user_master um on um.id = aa.attempter_user_id
     and um.is_banned is not true and um.is_deactivated is not true
     
     inner join user_master self_um on self_um.id=$1
     inner join phone_number pnr on pnr.id=self_um.phone_number_id
     
     inner join phase_of_life pol on pol.id=um.curr_pol_id

     where aa.id IN (${inboxIds.map((r, idx) => `$${idx + 2}`)})

     order by aa.creation_datetime desc

     limit ${totalInboxLen}
      `,
      [user_id, ...inboxIds],
    );

    const unseenInboxCount = data[0]?.unseen_inbox_count ?? 0;

    data.map((r) => {
      response.results.push({
        id: r.id,
        creation_datetime: r.creation_datetime,
        gender: r.gender,
        title: this.inboxTitleGenerator(r.gender, r.grade_status),
        seen: !r.has_not_seen,
      });
    });

    response.count = unseenInboxCount;

    // for auto refetch send true or not
    await this.setLastActivityFetchTime(user_id, new Date(), false, true);

    return response;
  }

  async lastActivityFetchTime(
    user_id: number,
    isActivity = true,
    onScreenFetch = true,
  ) {
    const key =
      (isActivity
        ? this.cacheHelperService.lastActivityFetchTimeKey
        : this.cacheHelperService.lastInboxFetchTimeKey) +
      user_id +
      onScreenFetch;
    let data = await this.cacheHelperService.redisFetch(key);

    if (!data) {
      const qrData = (
        await this.activityRepo.query(
          `
      select
        last_activity_fetch_time,
        last_inbox_fetch_time
      from
        phone_number pn
        inner join user_master um on um.phone_number_id = pn.id and um.id=$1
        `,
          [user_id],
        )
      )[0];

      data = isActivity
        ? qrData.last_activity_fetch_time
        : qrData.last_inbox_fetch_time;

      if (!data) {
        return null;
      }

      await this.cacheHelperService.redisAdd(
        key,
        new Date(data).toISOString(),
        oneDayMilis / 1000,
      );
    }

    if (data) {
      return new Date(data).getTime();
    }

    return data;
  }

  async setLastActivityFetchTime(
    user_id: number,
    time: Date,
    isActivity = true,
    onScreenFetch = true,
  ) {
    const key =
      (isActivity
        ? this.cacheHelperService.lastActivityFetchTimeKey
        : this.cacheHelperService.lastInboxFetchTimeKey) +
      user_id +
      onScreenFetch;

    await this.cacheHelperService.redisAdd(
      key,
      time.toISOString(),
      oneDayMilis / 1000,
    );

    if (onScreenFetch)
      await this.activityRepo.query(
        `
      UPDATE
        phone_number
      set
        ${
          isActivity ? `last_activity_fetch_time` : `last_inbox_fetch_time`
        } = $2
      where
        id = (
          select
            um.phone_number_id
          from
            user_master um
          where
            um.id = $1
        )
      `,
        [user_id, time],
      );
  }

  async inboxSeen(user_id: number, id: number) {
    await this.activityRepo.query(
      `
          UPDATE
            activity
          set
            activity.has_not_seen = null
          where
            activity.id = $1
            and EXISTS (
              select
                *
              from
                activities_options ao
              where
                ao.activity_id = $1 
                and ao.user_id = $2
                and ao.selected is true
            )
        `,
      [id, user_id],
    );
  }

  async mainFeed(
    user_id: number,
    inboxFriendsPagination: InboxFriendsPagination,
  ) {
    // console.log({ inboxFriendsPagination });
    const { pagination_key } = inboxFriendsPagination;
    const { activity, inbox } = await this.hasData(user_id);
    const results: {
      total_results?: number;
      count: number;
      results?: [
        {
          id: number;
          title?: string;
          sub_title?: string;
          hint_text?: string;
          hint_text_gender?: GenderEnum;
          type?: 'notif' | 'activity';
          user_ids?: number[];
          names?: string[];
          seen?: boolean;
          main_text_settings?: any;
          notif_title?: any;
          profile_pics?: string[];
          initials?: string[];
          defaultIconName?: string;
          creation_datetime?: Date;
        }?,
      ];
    } = { total_results: totalInboxFriendsLen, results: [], count: activity };

    const feed = await this.searchService.activityFeed(
      user_id,
      new Date(inboxFriendsPagination.pagination_key).getTime(),
      totalInboxFriendsLen,
    );

    const activity_ids = [];
    const notif_ids = [];

    if (!feed.length) {
      return results;
    }

    let lastFeedFetchTimeStr = await this.lastActivityFetchTime(user_id);
    let lastFeedFetchTime = lastFeedFetchTimeStr
      ? new Date(lastFeedFetchTimeStr).getTime()
      : null;

    feed.map((r) => {
      if (r.type == 'activity') {
        activity_ids.push(r.id);
      } else {
        notif_ids.push(r.id);
      }
    });

    const feedIdToDataDict = {};
    const notifIdToDataDict = {};

    if (activity_ids.length) {
      const feedData = await this.activityRepo.query(
        `
      select
        aa.id,
        aa.selection_time,
        um.gender as attempter_gender,
        selected_um.id as selected_u_id,
        selected_um.first_name as selected_u_first_name,
        selected_um.last_name as selected_u_last_name,
        pol.grade_status,
        qq.prompt
      from
        activity aa
        inner join question qq on qq.id=aa.question_id
        inner join user_master um on um.id = aa.attempter_user_id
        inner join activities_options ao on ao.activity_id = aa.id
        and ao.selected is true
        inner join user_master selected_um on selected_um.id=ao.user_id
        inner join phase_of_life pol on pol.id=um.curr_pol_id
      where
        aa.id In (${activity_ids.map((r, idx) => `$${idx + 1}`)})
        `,
        activity_ids,
      );

      feedData.map((r) => {
        feedIdToDataDict[r.id] = r;
      });
    }
    if (notif_ids.length) {
      const notifData = await this.activityRepo.query(
        `
      select
        fn.id,
        fns.text,
        fn.creation_datetime,
        um.id as um_id,
        um.first_name,
        um.last_name
      from
        feed_notif fn
        inner join feed_notif_single fns on fns.id = fn.feed_notif_single_id
        inner join feed_notif_single_affiliated_users_user_master fnsa on fnsa."feedNotifSingleId" = fns.id
        inner join user_master um on um.id = fnsa."userMasterId"
      where
        fn.id In (${notif_ids.map((r, idx) => `$${idx + 1}`)})
        `,
        notif_ids,
      );

      notifData.map((r) => {
        notifIdToDataDict[r.id] = {
          id: r.id,
          creation_datetime: r.creation_datetime,
          text: r.text,
          ids: [...(notifIdToDataDict[r.id]?.ids || []), r.um_id],
          names: [
            ...(notifIdToDataDict[r.id]?.names || []),
            nameFormatter(r.first_name, r.last_name),
          ],
        };
      });
    }

    feed.map((r) => {
      if (r.type == 'activity') {
        results.results.push({
          id: r.id * 77,
          creation_datetime: feedIdToDataDict[r.id].selection_time,
          hint_text: this.inboxTitleGenerator(
            feedIdToDataDict[r.id].attempter_gender,
            feedIdToDataDict[r.id].grade_status,
          ),
          hint_text_gender: feedIdToDataDict[r.id].attempter_gender,
          initials: [
            initialsGenerator(
              feedIdToDataDict[r.id].selected_u_first_name,
              feedIdToDataDict[r.id].selected_u_last_name,
            ),
          ],
          names: [
            nameFormatter(
              feedIdToDataDict[r.id].selected_u_first_name,
              feedIdToDataDict[r.id].selected_u_last_name,
            ),
          ],
          seen:
            lastFeedFetchTime >
            new Date(feedIdToDataDict[r.id].selection_time).getTime()
              ? true
              : false,
          sub_title: feedIdToDataDict[r.id].prompt,
          title: `{0} received`,
          type: 'activity',
          user_ids: [feedIdToDataDict[r.id].selected_u_id],
        });
      } else {
        // console.log({
        //   last_fetch: new Date(lastFeedFetchTime),
        //   creat: notifIdToDataDict[r.id].creation_datetime,
        // });
        const lastClosingBraceIndex =
          notifIdToDataDict[r.id].text.lastIndexOf('}');
        const highlighted = notifIdToDataDict[r.id].text.slice(
          0,
          lastClosingBraceIndex + 1,
        );
        const normalText = notifIdToDataDict[r.id].text.slice(
          lastClosingBraceIndex + 1,
        );
        results.results.push({
          id: r.id * 79,
          creation_datetime: notifIdToDataDict[r.id].creation_datetime,
          hint_text: null,
          hint_text_gender: null,
          names: notifIdToDataDict[r.id].names,
          seen:
            lastFeedFetchTime >
            new Date(notifIdToDataDict[r.id].creation_datetime).getTime()
              ? true
              : false,
          sub_title: null,
          title: notifIdToDataDict[r.id].text,
          type: 'notif',
          user_ids: notifIdToDataDict[r.id].ids,

          main_text_settings: {
            max_lines: 3,
            overflow: 'ellipsis',
          },
          notif_title: [
            {
              text: highlighted,
              color: '171717',
              opacity: 1,
              'font-size': '14',
              'font-weight': '500',
              height: 1.2,
            },
            {
              text: normalText,
              color: '717171',
              'font-size': '14',
              'font-weight': '400',
              height: 1.2,
            },
          ],
        });
      }
    });

    if (!pagination_key) {
      await this.setLastActivityFetchTime(
        user_id,
        new Date(),
        true,
        inboxFriendsPagination.on_screen,
      );
    }

    return results;
  }

  async friends(
    jwtDecoded: jwtResponseInterface,
    inboxFriendsPagination: InboxFriendsPagination,
  ) {
    const { user_id } = jwtDecoded;
    const { pagination_key } = inboxFriendsPagination;

    const direct_friends = await this.searchService.getDirectRelations(
      user_id,
      [RelationsStatusEnum.approved],
    );

    const response: {
      total_results?: number;
      results?: [
        {
          id: number;
          title?: string;
          sub_title?: string;
          hint_text?: string;
          hint_text_gender?: GenderEnum;
          type?: 'notif' | 'activity';
          user_ids?: number[];
          names?: string[];
          seen?: boolean;
          creation_datetime?: Date;
        }?,
      ];
    } = { total_results: totalInboxLen, results: [] };

    if (!direct_friends.length) {
      return response;
    }

    let data: {
      creation_datetime: string;
      gender: GenderEnum;
      grade_status: GradeStatusEnum;
      id: number;
      profile_pic: string;
      first_name: string;
      last_name: string;
      prompt: string;
    }[] = await this.activityRepo.query(
      `
      select
        aa.creation_datetime,
        um.gender,
        pol.grade_status,
        selected_um.id,
        selected_um.profile_pic,
        selected_um.first_name,
        selected_um.last_name,
        qq.prompt
      from
        activity aa
        inner join question qq on qq.id=aa.question_id 
        inner join activities_options ao on ao.activity_id = aa.id
        and ao.user_id IN (${direct_friends.map((r, idx) => `$${idx + 1}`)})
        and ao.selected
        inner join user_master selected_um on selected_um.id = ao.user_id
        inner join user_master um on um.id = aa.attempter_user_id
        and um.is_banned is not true
        and um.is_deactivated is not true
        inner join phase_of_life pol on pol.id = um.curr_pol_id
     ${
       pagination_key
         ? `where aa.creation_datetime > ${new Date(
             pagination_key,
           ).toISOString()}`
         : ``
     }

     order by aa.creation_datetime desc

     limit ${totalInboxFriendsLen}
      `,
      ...(direct_friends as any[]),
    );

    data.map((r) => {
      response.results.push({
        id: r.id,
        creation_datetime: new Date(r.creation_datetime),
        hint_text: this.inboxTitleGenerator(r.gender, r.grade_status),
        hint_text_gender: r.gender,
        names: [nameFormatter(r.first_name, r.last_name)],
        sub_title: r.prompt,
        title: `{0} received`,
        type: 'activity',
        user_ids: [r.id],
        seen: true,
      });
    });

    return data;
  }

  async inboxDataFormatter() {}

  async getPollData(user_id: number, getPollDataDto: GetPollDataDto) {
    const { activity_id } = getPollDataDto;

    let response: {
      id?: number;
      prompt?: string;
      attempter_gender?: number;
      title?: string;
      image_url?: string;
      emoji?: string;
      to_invite?: boolean;
      options?: {
        id?: number;
        type?: OptionTypeEnum;
        name?: string;
        img_url?: string;
        number?: number;
        initials?: string;
      }[];
      selected_idx?: number;
      hint_revealed?: string;
      name_revealed?: number;
      attempter_not_active?: boolean;
      from_anon?: boolean;
    } = {
      options: [],
    };

    let data = await this.activityRepo.query(
      `
        select
      aa.id,
      qq.prompt,
      ao_selected.order,
      aa.name_revealed,
      aa.hint_revealed,
      aa.is_anon,
      aa.has_not_seen,
      aa.attempter_user_id,
      ao.id as opt_id, 
      CASE WHEN ao.selected is true then 'friend' ELSE ao.option_type END,
      ao.order,
      CASE WHEN ao.selected is true THEN $1 ELSE ao.user_id END as user_id,
      CASE WHEN ao.selected is true THEN null ELSE ao.contact_id END as contact_id,
      ao.selected,
      ao.influencer_id,
      qq.emoji
    from
      activity aa
      inner join activities_options ao_selected on ao_selected.activity_id = aa.id
      and ao_selected.selected is true
      left join contact_book cb on cb.phone_number_id = ao_selected.contact_id
      inner join user_master um on um.id = $1
      and CASE WHEN cb.phone_number_id is not null then  um.phone_number_id = cb.phone_number_id ELSE true end
      inner join question qq on qq.id = aa.question_id
      inner join activities_options ao on ao.activity_id = aa.id
      and ao.order In (
        select
          generate_series(
            ((ceil(ao_selected.order::float / 4) * 4) - 3) ::int,
            (ceil(ao_selected.order::float / 4) * 4) ::int
          )
      )
    where
       aa.id = $2
      `,
      [user_id, activity_id],
    );

    if (!data.length || data.length != 4) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    data = data.sort((a, b) => a.order - b.order);

    if (data[0].has_not_seen) {
      await this.activityRepo.manager.transaction(async (qq) => {
        await qq.query(
          `
          UPDATE
            phone_number
          set
            unseen_inbox_count = GREATEST(coalesce(phone_number.unseen_inbox_count, 0) - 1,0)
          where
            id = (
              select
                um.phone_number_id
              from
                user_master um
              where
                um.id = $1
            )
          `,
          [user_id],
        );
        await qq.query(`UPDATE activity set has_not_seen=null where id=$1`, [
          getPollDataDto.activity_id,
        ]);
        await this.searchService.UpsertDocument(
          {
            id: getPollDataDto.activity_id,
            has_seen: true,
          },
          ElasticSearchEnumValues.activity_idx,
        );
      });
    }

    let userIdsTofetchDataForSet = new Set();
    let influencerIdsToFetchDataForSet = new Set();

    for (let i = 0; i < data.length; i++) {
      const singleData = data[i];
      userIdsTofetchDataForSet.add(singleData.attempter_user_id);
      influencerIdsToFetchDataForSet;
      if (
        [
          OptionTypeEnum.FRIEND,
          OptionTypeEnum.INCONTACT,
          OptionTypeEnum.INSTITUTION,
        ].includes(singleData.option_type)
      ) {
        userIdsTofetchDataForSet.add(singleData.user_id);
      } else if (OptionTypeEnum.INFLUENCER == singleData.option_type) {
        influencerIdsToFetchDataForSet.add(singleData.contact_id);
      }

      userIdsTofetchDataForSet.add(singleData.attempter_user_id);
    }

    const { influencer_data_dict, user_data_dict } =
      await this.questionsService.fetchOptionsData(
        [...userIdsTofetchDataForSet] as number[],
        [],
        [...influencerIdsToFetchDataForSet] as number[],
        user_id,
      );

    for (let i = 0; i < data.length; i++) {
      const singleData = data[i];
      let attempterDelete =
        singleData.hint_revealed || singleData.name_revealed
          ? user_data_dict[singleData.attempter_user_id] == null
            ? true
            : false
          : null;
      response = {
        id: singleData.id,
        emoji: singleData.emoji,
        image_url: null,
        title: user_data_dict[singleData.attempter_user_id]
          ? this.inboxTitleGenerator(
              user_data_dict[singleData.attempter_user_id].gender,
              user_data_dict[singleData.attempter_user_id].curr_pol
                .grade_status,
            )
          : 'from Someone',
        to_invite: true,
        attempter_gender: user_data_dict[singleData.attempter_user_id].gender,
        from_anon: singleData.is_anon,
        hint_revealed: singleData.hint_revealed
          ? user_data_dict[singleData.attempter_user_id]?.first_name?.[0]
          : null,
        name_revealed: singleData.name_revealed
          ? user_data_dict[singleData.attempter_user_id].id
          : null,
        prompt: singleData.prompt,
        selected_idx: singleData.selected
          ? (singleData.order - 1) % 4
          : response.selected_idx,
        options: [...(response?.options || [])],
        attempter_not_active: attempterDelete,
      };

      // aa.id,
      // qq.prompt,
      // ao_selected.order,
      // aa.name_revealed,
      // aa.hint_revealed,
      // aa.is_anon,
      // ao.id as user_id,
      // ao.option_type,
      // ao.user_id,
      // ao.order,
      // ao.user_id,
      // ao.contact_id,
      // ao.selected,
      // ao.influencer_id,
      // aa.attempter_user_id

      const mapId = singleData.user_id || singleData.influencer_id;
      response['options'].push({
        id: singleData.opt_id,
        img_url:
          user_data_dict[mapId]?.profile_pic ||
          influencer_data_dict[mapId]?.img_url,
        initials: initialsGenerator(
          user_data_dict[mapId]?.first_name ||
            influencer_data_dict[mapId]?.name.split(' ')[0],
          user_data_dict[mapId]?.last_name ||
            influencer_data_dict[mapId]?.name.split(' ')[1],
        ),
        name:
          nameFormatter(
            user_data_dict[mapId]?.first_name,
            user_data_dict[mapId]?.last_name,
          ) || influencer_data_dict[mapId]?.name,
        type:
          user_data_dict[mapId] == null
            ? OptionTypeEnum.CONTACT
            : singleData.option_type,
      });
    }

    return response;
  }

  async revealActivity(
    activityId: number,
    userId: number,
    type: ActivityRevealType,
  ) {
    const productCategory =
      type == ActivityRevealType.hintReveal
        ? MainFeaturesEnum.hint
        : MainFeaturesEnum.reveal;

    const result: { intials?: string; user_id?: number } = {};

    await this.activityRepo.manager.transaction(async (qq) => {
      const qryRes = (
        await this.activityRepo.query(
          `
      select
        aa.id,
        aa.is_anon,
        um.first_name,
        um.id as usr_id
      from
        activity aa
        inner join activities_options ao on ao.activity_id = aa.id
        and ao.selected is true
        left join contact_book cb on cb.id = ao.contact_id
        inner join user_master um2 on um2.id = $2
        and CASE
          WHEN cb.id is not null then um2.phone_number_id = cb.phone_number_id
          ELSE TRUE
        END
        left join user_master um on um.id = aa.attempter_user_id
        and um.is_deactivated is not true
        and um.is_banned is not true
      where
        aa.id = $1
            `,
          [activityId, userId],
        )
      )[0];

      if (!qryRes?.id) {
        throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
      }

      // we can ask user to invite this user, or we can invite this user using the user's name?
      if (!qryRes.usr_id) {
        throw new BadRequestException(ERROR_MESSAGE.user_not_found);
      }

      if (qryRes.is_anon) {
        const currentFeatures =
          await this.userProductRelationsService.fetchCurrentProducts(
            userId,
            MainFeaturesEnum.premium,
          );

        if (!currentFeatures[MainFeaturesEnum.premium]) {
          throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
        }
      }

      const data = await qq.query(
        `UPDATE activity set ${
          type == ActivityRevealType.hintReveal
            ? `hint_revealed=true`
            : `name_revealed=true`
        }  where id=$1 and ${
          type == ActivityRevealType.hintReveal
            ? 'hint_revealed is not true'
            : 'name_revealed is not true'
        } returning id`,
        [activityId],
      );

      if (data[1])
        await this.userProductRelationsService.productHandler(
          productCategory,
          userId,
          1,
          qq,
        );

      if (type == ActivityRevealType.hintReveal) {
        result.intials = qryRes.first_name[0].toUpperCase();
      } else {
        result.user_id = qryRes.usr_id;
      }
    });

    return result;
  }

  async hasData(user_id: number) {
    const inbox = (
      await this.activityRepo.query(
        `
        select
          count(DISTINCT aa.id) as total_new_inbox
        from
          activity aa
          left join user_master um on um.id = $1
          left join contact_book cb on cb.phone_number_id = um.phone_number_id
          inner join activities_options ao on (
            ao.user_id = um.id
            OR cb.id = ao.contact_id
          )
          and ao.selected
          and ao.activity_id = aa.id
        where
          aa.has_not_seen is true
      `,
        [user_id],
      )
    )[0]?.total_new_inbox;

    let activityLastFetchTime = await this.lastActivityFetchTime(user_id);
    const esResult =
      await this.searchService.getNewActivityAndNotificationCount(
        user_id,
        new Date(activityLastFetchTime).getTime(),
      );

    return { inbox: +inbox, activity: +esResult };
  }
}
