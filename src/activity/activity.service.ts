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

const totalInboxLen = 15;
const totalInboxFriendsLen = 12;

@Injectable()
export class ActivityService {
  constructor(
    @InjectRepository(Activity)
    private readonly activityRepo: Repository<Activity>,

    @Inject(forwardRef(() => SearchService))
    private readonly searchService: SearchService,

    @Inject(forwardRef(() => QuestionsService))
    private readonly questionsService: QuestionsService,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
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
      results?: [
        {
          id: number;
          title: string;
          gender: GenderEnum;
          creation_datetime: Date;
          is_seen: boolean;
        }?,
      ];
    } = { total_results: totalInboxLen, results: [] };

    let data = await this.activityRepo.query(
      `
    select
     aa.id,
    aa.creation_datetime,
     um.gender,
     pol.grade_status,
     aa.has_not_seen
     
     from activity aa
     inner join activities_options ao on ao.activity_id = aa.id
     and ao.user_id = $1
     and ao.selected
     inner join user_master um on um.id = aa.attempter_user_id
     and um.is_banned is not true and um.is_deactivated is not true
     
     inner join phase_of_life pol on pol.id=um.curr_pol_id

     ${
       pagination_key
         ? `where aa.creation_datetime > ${new Date(
             pagination_key,
           ).toISOString()}`
         : ``
     }

     order by aa.creation_datetime desc

     limit ${totalInboxLen}
      `,
      [user_id],
    );

    data.map((r) => {
      response.results.push({
        id: r.id,
        creation_datetime: r.creation_datetime,
        gender: r.gender,
        title: this.inboxTitleGenerator(r.gender, r.grade_status),
        is_seen: !r.has_not_seen,
      });
    });

    return response;
  }

  async friends(
    jwtDecoded: jwtResponseInterface,
    inboxFriendsPagination: InboxFriendsPagination,
  ) {
    const { user_id } = jwtDecoded;
    const { pagination_key } = inboxFriendsPagination;

    const direct_friends = await this.searchService.getDirectFriends(
      user_id,
      RelationsStatusEnum.approved,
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
      ...direct_friends,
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
      title?: string;
      image_url?: string;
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
    user_id = 52;

    const data = await this.activityRepo.query(
      `
        select
      aa.id,
      qq.prompt,
      ao_selected.order,
      aa.name_revealed,
      aa.hint_revealed,
      aa.is_anon,
      aa.attempter_user_id,
      ao.id as opt_id, ao.option_type,
      ao.order,
      ao.user_id,
      ao.contact_id,
      ao.selected,
      ao.influencer_id
    from
      activity aa
      inner join activities_options ao_selected on ao_selected.activity_id = aa.id
      and ao_selected.selected is true and ao_selected.user_id=$1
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
      [user_id, getPollDataDto.activity_id],
    );

    if (!data.length || data.length != 4) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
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
        image_url: AllEmojis[Math.floor(AllEmojis.length * Math.random())],
        title: user_data_dict[singleData.attempter_user_id]
          ? this.inboxTitleGenerator(
              user_data_dict[singleData.attempter_user_id].gender,
              user_data_dict[singleData.attempter_user_id].curr_pol
                .grade_status,
            )
          : 'from Someone',
        from_anon: singleData.is_anon,
        hint_revealed: singleData.hint_revealed
          ? user_data_dict[singleData.attempter_user_id]?.first_name?.[0]
          : null,
        name_revealed: user_data_dict[singleData.attempter_user_id].id,
        prompt: singleData.prompt,
        selected_idx: singleData.selected
          ? singleData.order % 4
          : singleData.selected_idx,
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
        type: singleData.option_type,
      });
    }

    return response;
  }
}
