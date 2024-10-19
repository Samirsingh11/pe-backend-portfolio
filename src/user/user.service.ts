import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  forwardRef,
} from '@nestjs/common';
import { PhaseOfLifeDto, UpdateUserDto } from './dto/update-user.dto';
import e, { Request } from 'express';
import {
  AuthInfoInterface,
  jwtResponseInterface,
} from '../auth/interfaces/jwt_response_interface';
import {
  CacheHelperService,
  eventDataListenerNameEnum,
  UserLifeCycleEvents,
} from '../cache_helper/cache_helper.service';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { In, Raw, Repository } from 'typeorm';
import { booleanConverter } from '../utils/boolean_converter.util';
import { TokenInfo } from '../auth/interfaces/token_info.interface';
import { uuid } from 'uuidv4';
import { JwtService } from '@nestjs/jwt';
import { Constants } from '../auth/constants/jwt_constants.constant';
import { Role } from '../auth/decorators/roles/enum/role.enum';
import { VerifyOtpDto } from '../auth/dto/create-auth.dto';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import { flatJson } from '../utils/flat_json.util';
import { SearchService } from '../search/search.service';
import { ElasticSearchEnumValues } from '../search/enums/search.enum';
import { calculateYOBFromAge } from '../utils/get_dob_from_age.util';
import { ImagekitCustomTransformer } from '../utils/imagekitCustomTransformer.util';
import {
  numberIdToUserIdExpiry,
  userIdToNumberIdExpiry,
} from '../app.constants';
import { GenderEnum } from './enums/user.enum';
import { PhaseOfLife } from '../phase_of_life/entities/phase_of_life.entity';
import {
  findOtherUserInterface,
  findUserRelation,
  findUserSelect,
} from './interfaces/user.interface';
import { userAbusiveWords } from './constants/user.constants';
import { deepCopy } from '../utils/deepcopy.util';
import { EntityClassOrSchema } from '@nestjs/typeorm/dist/interfaces/entity-class-or-schema.type';
import {
  slackChannels,
  slackShareInstance,
} from '../utils/slack_share.service';
import { Bucket, ImgHelperService } from '../img_helper/img_helper.service';
import { globalLogger } from '../app.module';
import { defaultConstants } from '../app.controller';
import { RelationsStatusEnum } from '../relations/enums/relations.enum';
import { v4 } from 'uuid';
// const vision = require('@google-cloud/vision');
import { ImageAnnotatorClient } from '@google-cloud/vision';
import { configService } from '../utils/config_service.util';

export const FIRST_NAME_CHANGE_COUNT = 2;
export const LAST_NAME_CHANGE_COUNT = 2;
export const GENDER_NAME_CHANGE_COUNT = 2;

enum Likelihood {
  UNKNOWN = 'UNKNOWN',
  VERY_UNLIKELY = 'VERY_UNLIKELY',
  UNLIKELY = 'UNLIKELY',
  POSSIBLE = 'POSSIBLE',
  LIKELY = 'LIKELY',
  VERY_LIKELY = 'VERY_LIKELY',
}

@Injectable()
export class UserService {
  private readonly jwtService: JwtService;
  private readonly imageAnnotatorClient: ImageAnnotatorClient;
  constructor(
    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,

    @Inject(forwardRef(() => SearchService))
    private readonly searchService: SearchService,

    @Inject(forwardRef(() => ImgHelperService))
    private readonly imgHelperService: ImgHelperService,

    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {
    this.jwtService = new JwtService();
    this.imageAnnotatorClient = new ImageAnnotatorClient({
      projectId: configService.getValue('GCS_STORAGE_PROJECT_ID'),
      credentials: {
        client_email: configService.getValue('GCS_STORAGE_CLIENT_EMAIL'),
        private_key: Buffer.from(
          configService.getValue('GCS_STORAGE_PRIVATE_KEY'),
          'base64',
        ).toString('utf-8'),
      },
    });
  }

  async login(number: number, app_version: string, req: Request) {
    let user = await this.getUserUsingPhoneNumber(number);
    const payload: TokenInfo = {
      role: Role.USER,
      user_id: user.id,
      creation_datetime: new Date(),
    };

    let tokens = await this.getTokens(
      payload,
      req,
      undefined,
      app_version,
      true,
    );

    return {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expiresIn: Constants.tokenExpiry,
      user: user,
    };
  }

  async selfUserRedisHashFormatter(self_user: any) {
    if (!self_user || (self_user && !Object.keys(self_user).length)) {
      return null;
    }

    // if (Object.keys(self_user).findIndex((r) => r == 'invite_count') != -1) {
    // }
    self_user['invite_count'] = +(self_user?.invite_count ?? 0);

    let user = new User();
    self_user['id'] = parseInt(self_user['id'], 10);
    self_user['creation_datetime'] = new Date(self_user['creation_datetime']);
    (self_user['curr_pol'] = JSON.parse(self_user['curr_pol'])),
      (self_user['deactivation_time'] = self_user['deactivation_time']
        ? new Date(self_user['deactivation_time'])
        : null);

    self_user['hide_top_yaps'] = self_user['hide_top_yaps'] == true;
    self_user['yob'] = self_user['dob'] ? +self_user['dob'] : null;
    self_user['dob_count'] = +self_user['dob_count'];
    self_user['snap_id'] = self_user['snap_id'];

    self_user['share_count'] = +(self_user['share_count'] ?? 0);
    self_user['user_flows'] = +(self_user['user_flows'] ?? 0);
    self_user['share_count_inbox'] = +(self_user['share_count_inbox'] ?? 0);
    self_user['free_send_yap_directly_count'] = +(
      self_user['free_send_yap_directly_count'] ?? 0
    );
    self_user['share_count_yaps'] = +(self_user['share_count_yaps'] ?? 0);
    self_user['grade_change_count'] = +self_user['grade_change_count'];
    self_user['insti_change_count'] = +self_user['insti_change_count'];
    self_user['first_name_change_count'] =
      +self_user['first_name_change_count'];
    self_user['gender_change_count'] = +self_user['gender_change_count'];
    self_user['gender'] = +self_user['gender'];
    self_user['has_not_seen_onboarding_screen'] =
      booleanConverter[self_user['has_not_seen_onboarding_screen']] == null
        ? false
        : booleanConverter[self_user['has_not_seen_onboarding_screen']];
    self_user['is_banned'] = booleanConverter[self_user['is_banned']];
    self_user['is_deactivated'] = booleanConverter[self_user['is_deactivated']];
    self_user['last_name_change_count'] = +self_user['last_name_change_count'];
    self_user['num_of_coins'] = +self_user['num_of_coins'];
    self_user['num_of_flames'] = +self_user['num_of_flames'];
    self_user['num_of_friends'] = +self_user['num_of_friends'];
    self_user['pending_payments'] = +self_user['pending_payments'];
    self_user['gradient_num'] =
      self_user?.['phone_number']?.['gradient_number'] || 1;
    self_user['next_polls_in'] = self_user['next_polls_in']
      ? new Date(self_user['next_polls_in'])
      : null;
    self_user['phone_number'] = self_user['phone_number']
      ? JSON.parse(self_user['phone_number'])
      : null;
    self_user['profile_pic'] = ImagekitCustomTransformer(
      self_user['profile_pic'],
      {},
    );

    Object.keys(self_user).map((key) => {
      if (self_user[key] === '') {
        self_user[key] = null;
      }
      user[key] = self_user[key];
    });

    return user;
  }

  userObjtoFindOtherUserInterface(user: User) {
    if (!user) {
      return null;
    }
    return {
      first_name: user.first_name,
      gradient_num: user.gradient_num,
      id: user.id,
      curr_pol: user.curr_pol,
      gender: user.gender,
      last_name: user.last_name,
      num_of_yaps: user.num_of_flames ?? user['num_of_yaps'],
      num_of_friends: user.num_of_friends,
      profile_pic: user.profile_pic,
    } as findOtherUserInterface;
  }

  async findBulkOtherUsers(
    user_ids: number[],
    return_deactivated_or_banned_users = true,
    limited_object = false,
  ) {
    let result: { [key: number]: findOtherUserInterface } = {};
    if (!user_ids?.length) {
      return result;
    }
    let users = await this.cacheHelperService.hgetallBunch(
      user_ids.map((r) => this.cacheHelperService.self_user_data + r),
    );

    for (let i = 0; i < users.length; i++) {
      const user = await this.selfUserRedisHashFormatter(users[i]);
      result[user_ids[i]] = this.userObjtoFindOtherUserInterface(user);
    }

    let ids_to_find = [];
    user_ids.map((r, idx) => {
      if (!result[user_ids[idx]]) {
        ids_to_find.push(user_ids[idx]);
      }
    });

    let where_obj = {};
    if (!return_deactivated_or_banned_users) {
      where_obj = {
        is_deactivated: Raw((alias) => `${alias} is not true`),
        is_banned: Raw((alias) => `${alias} is not true`),
      };
    }

    if (ids_to_find.length) {
      let user_objs = await this.userRepo.find({
        where: {
          id: In(user_ids),
          ...where_obj,
        },
        relations: findUserRelation,
        select: findUserSelect,
      });
      for (let i = 0; i < user_objs.length; i++) {
        // @ts-ignore
        user_objs[i]['num_of_yaps'] = user_objs[i]['num_of_flames'];
        // @ts-ignore
        result[user_objs[i].id] = user_objs[i];
      }
    }

    let redis_keys = [];
    let redis_data = [];
    for (let i = 0; i < user_ids.length; i++) {
      if (result[user_ids[i]]) {
        let user = deepCopy(result[user_ids[i]]);
        let friend_obj = { ...user };

        friend_obj = this.userObjtoFindOtherUserInterface(user);

        if (limited_object) {
          delete friend_obj['gender'];
          delete friend_obj['num_of_friends'];
          delete friend_obj['num_of_yaps'];
          delete friend_obj['num_of_flames'];
          delete friend_obj['curr_pol'];
        }
        friend_obj['profile_pic'] = ImagekitCustomTransformer(
          friend_obj['profile_pic'],
          {},
        );

        result[user_ids[i]] = friend_obj;

        if (ids_to_find.includes(user.id)) {
          redis_keys.push(this.cacheHelperService.self_user_data + user.id);
          redis_data.push(flatJson({ ...user }));
        }
      } else {
        result[user_ids[i]] = null;
      }
    }

    await this.cacheHelperService.hsetBunch(redis_keys, redis_data);

    return result;
  }

  async findFriendUser(user_id: number, limited_object = false) {
    let user = (await this.findBulkOtherUsers([user_id]))[user_id];

    if (!user.id) {
      throw new BadRequestException(ERROR_MESSAGE.account_not_found);
    }

    let friend_obj = user;

    if (friend_obj?.curr_pol?.id) {
      friend_obj.curr_pol.id = Math.floor(Math.random() * 10000);
    }

    if (limited_object) {
      delete friend_obj['num_of_friends'];
      delete friend_obj['num_of_flames'];
      delete friend_obj['curr_pol'];
    }

    return friend_obj;
  }

  async findSelfUser(user_id: number, throw_error = true) {
    let hashUser = await this.cacheHelperService.hgetAll(
      this.cacheHelperService.self_user_data + user_id,
    );
    let self_user = await this.selfUserRedisHashFormatter(hashUser);

    if (!self_user) {
      self_user = await this.userRepo.findOne({
        where: {
          id: user_id,
        },
        relations: findUserRelation,
        select: findUserSelect,
      });

      if (self_user?.phone_number?.gradient_number != null) {
        self_user.gradient_num = self_user.phone_number.gradient_number;
      }

      if (self_user.has_not_seen_onboarding_screen == null) {
        self_user.has_not_seen_onboarding_screen = false;
      }

      await this.cacheHelperService.hset(
        this.cacheHelperService.self_user_data + self_user.id,
        flatJson({ ...self_user }),
        30 * 60,
      );

      self_user.profile_pic = ImagekitCustomTransformer(
        self_user.profile_pic,
        {},
      );
    }

    if (self_user.is_banned == true) {
      if (throw_error) {
        throw new BadRequestException(ERROR_MESSAGE.banned_error);
      } else {
        return null;
      }
    }

    if (self_user.deactivation_time != null) {
      try {
        await this.deleteAccHandler(self_user.id, false, self_user);
      } catch (e) {
        if (throw_error) {
          throw e;
        }
        return null;
      }
    }

    const instiLaunch = await this.cacheHelperService.redisFetch(
      `insti_launch_${self_user.curr_pol.institution.id}`,
    );

    self_user['from_waitlist'] =
      instiLaunch != null
        ? !instiLaunch
        : self_user.curr_pol.institution.waitlist_launch;

    self_user['num_of_yaps'] = self_user['num_of_flames'];

    const phone_numbers = {};

    if (phone_numbers[self_user?.phone_number?.number]) {
      self_user['from_waitlist'] = false;
    }

    if (
      self_user?.phone_number?.number?.[0] == '1' &&
      self_user?.phone_number?.number?.[0] != '3'
    ) {
      self_user['user_flows'] = 0;
    }

    return self_user;
  }

  async updatePersonalData(
    user_ids: number[],
    allData: {
      next_poll_time?: string;
      number_of_friends_by?: number;
      number_of_drips_by?: number;
      invite_count_by?: number;
      grade_change_count_increase_by?: number;
      insti_change_count_increase_by?: number;
      pending_yaps_count_increase_by?: number; // all 3 upto these 2 in the bottom
      pending_friend_requests_increase_by?: number;
      not_revealed_inboxes_increase_by?: number;
      share_count_inbox_by?: number;
      share_count_question_by?: number;
      free_send_yap_directly_count_by?: number;
    }[],
    manager?: any,
    only_redis = false,
  ) {
    for (let i = 0; i < user_ids.length; i++) {
      const user_id = user_ids[i];
      const data = allData[i];

      if (
        data.next_poll_time !== undefined ||
        data.number_of_drips_by ||
        data.number_of_friends_by ||
        data.invite_count_by ||
        data.grade_change_count_increase_by ||
        data.insti_change_count_increase_by ||
        data.share_count_inbox_by ||
        data.share_count_question_by ||
        data.free_send_yap_directly_count_by
      ) {
        const redisKey = this.cacheHelperService.self_user_data + user_id;
        await this.userRepo.manager.transaction(async (qq) => {
          qq = manager ?? qq;
          const redisItemsToUpdate = [];
          const queryParams = [];
          let paramn = 0;
          let params = [];

          if (data.next_poll_time !== undefined) {
            queryParams.push(`next_polls_in=$${++paramn}`);
            params.push(data.next_poll_time);
          }
          if (data.number_of_drips_by != null) {
            queryParams.push(
              `num_of_flames=COALESCE(user_master.num_of_flames,0) + $${++paramn}`,
            );
            params.push(data.number_of_drips_by);
          }

          if (data.number_of_friends_by != null) {
            queryParams.push(
              `num_of_friends=COALESCE(user_master.num_of_friends,0) + $${++paramn}`,
            );
            params.push(data.number_of_friends_by);
          }

          if (data.insti_change_count_increase_by) {
            queryParams.push(
              `insti_change_count=COALESCE(user_master.insti_change_count,0) + $${++paramn}`,
            );
            params.push(data.insti_change_count_increase_by);
          }

          if (data.grade_change_count_increase_by) {
            queryParams.push(
              `grade_change_count=COALESCE(user_master.grade_change_count,0) + $${++paramn}`,
            );
            params.push(data.grade_change_count_increase_by);
          }

          if (data.pending_yaps_count_increase_by) {
            queryParams.push(
              `pending_yaps_count=COALESCE(user_master.pending_yaps_count,0) + $${++paramn}`,
            );
            params.push(data.pending_yaps_count_increase_by);
          }

          if (data.pending_friend_requests_increase_by) {
            queryParams.push(
              `pending_friend_requests=COALESCE(user_master.pending_friend_requests,0) + $${++paramn}`,
            );
            params.push(data.pending_friend_requests_increase_by);
          }

          if (data.not_revealed_inboxes_increase_by) {
            queryParams.push(
              `not_revealed_inboxes=COALESCE(user_master.not_revealed_inboxes,0) + $${++paramn}`,
            );
            params.push(data.not_revealed_inboxes_increase_by);
          }

          if (data.share_count_inbox_by) {
            queryParams.push(
              `share_count_inbox=COALESCE(user_master.share_count_inbox,0) + $${++paramn}`,
            );
            params.push(data.share_count_inbox_by);
          }

          if (data.share_count_question_by) {
            queryParams.push(
              `share_count_yaps=COALESCE(user_master.share_count_yaps,0) + $${++paramn}`,
            );
            params.push(data.share_count_question_by);
          }

          if (data.share_count_question_by || data.share_count_inbox_by) {
            queryParams.push(
              `share_count=COALESCE(user_master.share_count,0) + $${++paramn}`,
            );
            params.push(
              data.share_count_question_by || data.share_count_inbox_by,
            );
          }

          const redisExists = await this.cacheHelperService.keyExists(redisKey);

          params.push(user_id);
          if (!only_redis)
            await qq.query(
              `UPDATE user_master set ${queryParams.join(
                ',',
              )} where id=$${++paramn}`,
              params,
            );
          if (redisExists) {
            if (data.next_poll_time !== undefined) {
              await this.cacheHelperService.hset(redisKey, {
                next_polls_in: data.next_poll_time,
              });
            }

            if (data.number_of_drips_by != null) {
              await this.cacheHelperService.Hincrby(
                redisKey,
                'num_of_flames',
                data.number_of_drips_by,
              );
            }

            let shareKey = null;
            let shareKeyBy = 0;

            if (data.share_count_inbox_by != null) {
              try {
                shareKey = 'share_count_inbox';
                shareKeyBy = data.share_count_inbox_by;
                await this.cacheHelperService.Hincrby(
                  redisKey,
                  'share_count_inbox',
                  data.share_count_inbox_by,
                );
              } catch (e) {
                await this.cacheHelperService.hset(redisKey, {
                  share_count_inbox: 1,
                });
              }
            }

            if (data.free_send_yap_directly_count_by != null) {
              try {
                await this.cacheHelperService.Hincrby(
                  redisKey,
                  'free_send_yap_directly_count',
                  data.free_send_yap_directly_count_by,
                );
              } catch (e) {
                console.log({ e });
              }
            }

            if (data.share_count_question_by != null) {
              try {
                shareKey = 'share_count_yaps';
                shareKeyBy = data.share_count_question_by;
                await this.cacheHelperService.Hincrby(
                  redisKey,
                  'share_count_yaps',
                  data.share_count_question_by,
                );
              } catch (e) {
                await this.cacheHelperService.hset(redisKey, {
                  share_count_yaps: 1,
                });
              }
            }

            if (shareKey) {
              try {
                await this.cacheHelperService.Hincrby(
                  redisKey,
                  shareKey,
                  shareKeyBy,
                );
              } catch (e) {
                await this.cacheHelperService.hset(redisKey, {
                  [shareKey]: shareKeyBy,
                });
              }
            }

            if (data.invite_count_by) {
              try {
                await this.cacheHelperService.Hincrby(
                  redisKey,
                  'invite_count',
                  data.invite_count_by,
                );
              } catch (e) {
                await this.cacheHelperService.hset(redisKey, {
                  invite_count: 1,
                });
              }
            }

            if (data.number_of_friends_by != null) {
              try {
                await this.cacheHelperService.Hincrby(
                  redisKey,
                  'num_of_friends',
                  data.number_of_friends_by,
                );
              } catch (e) {
                await this.cacheHelperService.hset(redisKey, {
                  num_of_friends: 1,
                });
              }
            }

            if (data.grade_change_count_increase_by != null) {
              try {
                await this.cacheHelperService.Hincrby(
                  redisKey,
                  'grade_change_count',
                  data.grade_change_count_increase_by,
                );
              } catch (e) {
                await this.cacheHelperService.hset(redisKey, {
                  grade_change_count: 1,
                });
              }
            }

            if (data.insti_change_count_increase_by != null) {
              try {
                await this.cacheHelperService.Hincrby(
                  redisKey,
                  'insti_change_count',
                  data.insti_change_count_increase_by,
                );
              } catch (e) {
                await this.cacheHelperService.hset(redisKey, {
                  insti_change_count: 1,
                });
              }
            }
          }
        });
      }
    }
  }

  async getTokens(
    payload: TokenInfo,
    req: Request,
    expiresIn?: number,
    app_version?: string,
    isLogin = false,
  ) {
    const access_secret = uuid();
    const refresh_secret = uuid();
    payload.ts = access_secret;
    payload.creation_datetime = new Date();
    try {
      delete payload['user'];
    } catch (e) {}
    const access_token = this.jwtService.sign(payload, {
      secret: Constants.jwt_secret,
      expiresIn: expiresIn || Constants.tokenExpiry,
    });
    let refresh_payload: TokenInfo = {
      role: payload.role,
      user_id: payload.user_id,
      creation_datetime: new Date(),
      ts: refresh_secret,
    };

    const refresh_token = this.jwtService.sign(refresh_payload, {
      secret: Constants.jwt_refresh_secret,
      expiresIn: expiresIn || Constants.refreshTokenExpiry,
    });

    let updatedUser: User;
    if (payload.role === Role.USER) {
      updatedUser = await this.userRepo
        .createQueryBuilder('user')
        .update(User)
        .where('id = :id', { id: payload.user_id })
        .set({
          access_token: payload.ts,
          app_version: app_version,
          refresh_token: refresh_payload.ts,
          is_deactivated: null,
          deactivation_time: null,
        })
        .returning('*')
        .execute()
        .then((response) => {
          return response.raw[0];
        });

      //TODO: CHECK HERE

      const checkKey = await this.cacheHelperService.keyExists(
        this.cacheHelperService.user_auth_data + payload.user_id,
      );

      checkKey
        ? await this.setAuthInfo(
            {
              a_token: payload.ts,
            },
            updatedUser.id,
          )
        : await this.setAuthInfo(
            {
              deactivation_dt: updatedUser.deactivation_time?.getTime(),
              r_token: updatedUser.refresh_token,
              a_token: payload.ts,
              is_deactivated: updatedUser.is_deactivated,
              is_banned: updatedUser.is_banned,
              onboarding: !updatedUser.has_not_seen_onboarding_screen,
              creation_datetime: updatedUser.creation_datetime,
            },
            updatedUser.id,
          );
    }

    req.res.setHeader('accessToken', access_token);
    req.res.setHeader('refreshToken', refresh_token);

    return { access_token, refresh_token };
  }

  async fetchAuthInfoDb(user_id: number) {
    let user = (
      await this.userRepo.query(
        `
select
  um.deactivation_time,
  um.refresh_token,
   um.access_token,
  um.is_deactivated,
  um.is_banned,
  um.has_not_seen_onboarding_screen
from
  user_master um
where
  um.id = $1
      `,
        [user_id],
      )
    )[0];

    if (!user) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    if (user.is_deactivated && !user.deactivation_time) {
      throw new BadRequestException(ERROR_MESSAGE.deactivated_error);
    }

    if (
      user.deactivation_time &&
      new Date().getTime() < new Date(user.deactivation_time).getTime()
    ) {
      throw new BadRequestException(
        ERROR_MESSAGE.account_submitted_for_deletion(
          new Date(user.deactivation_time).toISOString(),
        ),
      );
    } else if (
      user.deactivation_time &&
      new Date().getTime() > new Date(user.deactivation_time).getTime()
    ) {
      throw new BadRequestException(ERROR_MESSAGE.account_permanently_deleted);
    }

    if (user.is_banned) {
      throw new BadRequestException(ERROR_MESSAGE.banned_error);
    }

    let data: AuthInfoInterface = {
      a_token: user.access_token,
      is_banned: user.is_banned,
      deactivation_dt: user.deactivation_time,
      is_deactivated: user.is_deactivated,
      onboarding: !user.has_not_seen_onboarding_screen,
      r_token: user.refresh_token,
    };

    await this.setAuthInfo(data, user_id);

    return data;
  }

  async setAuthInfo(data: AuthInfoInterface, user_id: number) {
    await this.cacheHelperService.hset(
      this.cacheHelperService.user_auth_data + user_id,
      data,
      24 * 60 * 60 * 1000,
    );
  }

  async getUserUsingPhoneNumber(number: number) {
    let user_id = (
      await this.userRepo.query(
        `select um.id from user_master um inner join phone_number pnr on pnr.id=um.phone_number_id and pnr.number=$1`,
        [number],
      )
    )[0]?.id;

    if (!user_id) {
      throw new BadRequestException(ERROR_MESSAGE.account_not_found);
    }

    return await this.findSelfUser(user_id);
  }

  async handleDeleteAccount(number: number) {
    let acc = await this.userRepo.query(
      `
select
  um.id,
  um.deactivation_time
from
  user_master um
  inner join phone_number pnr on pnr.id = um.phone_number_id
  and pnr.number = $1
      `,
      [number],
    );

    if (
      acc[0]?.deactivation_time &&
      new Date().getTime() - new Date(acc[0]?.deactivation_time).getTime() >
        24 * 60 * 60 * 1000
    ) {
      await this.userRepo.query(
        `
UPDATE
  user_master
set
  first_name=null,
  last_name=null,
  phone_number_id=null,
  access_token=null,
  refresh_token=null,
  profile_pic=null
where
  id = $1
        `,
        [acc[0]?.id],
      );

      await this.userRepo.query(
        `
        UPDATE phone_number set gradient_number=gradient_numbers_generator_random() where id=$1
        `,
        [number],
      );

      // await this.searchService.removeDocumentFromIndex(
      //   acc[0]?.id,
      //   ElasticSearchEnumValues.user_idx,
      // );
      // await this.searchService.removeDocumentFromIndex(
      //   acc[0]?.id,
      //   ElasticSearchEnumValues.relations_idx,
      // );

      await this.cacheHelperService.keyDelete(
        this.cacheHelperService.self_user_data + acc[0]?.id,
      );

      // await this.cacheHelperService.zaddMainRedis(
      //   this.cacheHelperService.deleteRelationEsWorker,
      //   [new Date().getTime() / 1000],
      //   [acc[0]?.id],
      // );
    }
  }

  async userSignup(
    verifyOtpDto: VerifyOtpDto,
    app_version: string,
    device_id: string,
    req: Request,
  ) {
    const { user_signup_obj, verification_data } = verifyOtpDto;
    const { otp, phone_number, type } = verification_data;
    if (!user_signup_obj) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }
    const { age, grade_status, institution_id, lat, long } = user_signup_obj;

    let user_insert_data;

    try {
      await this.userRepo.manager.transaction(async (qq) => {
        user_insert_data = (
          await qq.query(
            `
        with insert_pnr as (
          INSERT INTO phone_number(number,country_code,not_valid,creation_datetime) VALUES ($1,1,false,now()) ON CONFLICT(number,country_code) where country_code is not null DO UPDATE SET not_valid=false,gradient_number=gradient_numbers_generator_random() returning id as pnr_id
        ),
        insert_user as (
          INSERT INTO user_master(yob,phone_number_id,creation_datetime) VALUES ($2,(select * from insert_pnr),now()) RETURNING id as um_id
        ),
        select_udd as (
          UPDATE
            user_detailed_data
          set
            user_id = (select um_id from insert_user)
          where
            user_detailed_data.current_device_id = $7

          RETURNING id
        ),
        insert_udd as (
            INSERT INTO "public"."user_detailed_data" ("device_ids", "current_device_id", "last_active_time", "social_apps_installed", "user_id")
              SELECT v.device_ids::text[], v.current_device_id, v.last_active_time, v.social_apps_installed::text[], v.user_id
              FROM (
                  VALUES ('{}', $1, NOW(), '{}', (SELECT um_id FROM insert_user))
              ) AS v(device_ids, current_device_id, last_active_time, social_apps_installed, user_id)
              LEFT JOIN select_udd ON true
            WHERE select_udd.id is null
        ),
        insert_pol as (INSERT INTO phase_of_life(grade_status,institution_id,user_id,creation_datetime) VALUES ($3,$4,(select * from insert_user),now()) returning id as pol_id),
        update_insti_count as (UPDATE
          institution
        set
          number_of_members = institution.number_of_members + 1
        where
          id = $4),
        insert_loc as (INSERT INTO location(coordinates,user_id) VALUES (ST_SetSRID(ST_MakePoint($5, $6), 4326),(select * from insert_user)) returning id as loc_id),
        sel_data as (select name from institution where id=$4)
  
        select * from sel_data,insert_pnr,insert_user,insert_pol,insert_loc
        `,
            [
              phone_number,
              calculateYOBFromAge(age),
              grade_status,
              institution_id,
              long,
              lat,
              device_id,
            ],
          )
        )[0];
        await qq.query(
          `UPDATE user_master set curr_pol_id=$1,loc_id=$2 where id=$3`,
          [
            user_insert_data.pol_id,
            user_insert_data.loc_id,
            user_insert_data.um_id,
          ],
        );
      });
      await this.searchService
        .updateEsNumber(
          institution_id.toString(),
          ['number_of_members'],
          ElasticSearchEnumValues.insti_idx,
          [1],
        )
        .catch((e) => globalLogger.error(`user signup error: ${e}`));
    } catch (e) {
      if (e.code == 23505) {
        throw new BadRequestException(
          ERROR_MESSAGE.account_with_this_phone_number_already_exists,
        );
      } else {
        throw new InternalServerErrorException(
          ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,
        );
      }
    }

    let user = new User();
    user.id = user_insert_data.um_id;
    user.curr_pol = {
      id: user_insert_data.pol_id,
      grade_status: grade_status,
      institution: {
        id: institution_id,
        name: user_insert_data.name,
      },
    };
    user.phone_number = {
      id: user_insert_data.pnr_id,
      number: phone_number,
    };

    const payload: TokenInfo = {
      role: Role.USER,
      user_id: user.id,
      creation_datetime: new Date(),
    };

    let tokens = await this.getTokens(payload, req, undefined, app_version);

    return {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      user,
    };
  }

  async updt_user_redis(data, user_id: number) {
    let key_exists = await this.cacheHelperService.keyExists(
      this.cacheHelperService.user_auth_data + user_id,
    );
    if (key_exists) {
      await this.cacheHelperService.hset(
        this.cacheHelperService.user_auth_data + user_id,
        data,
      );
    }
  }

  abusiveWordsHelper(first_name?: string, last_name?: string) {
    const abusiveWordsDict = {};
    userAbusiveWords.map((r) => {
      abusiveWordsDict[r.toLowerCase()] = 1;
    });
    const checkName = (name: string) => {
      name = name.toLowerCase();
      const lowercaseName = name.toLowerCase().replace(/\s+/g, '');
      if (abusiveWordsDict[lowercaseName]) {
        throw new BadRequestException(ERROR_MESSAGE.abusive_word);
      }

      for (const word of userAbusiveWords) {
        if (lowercaseName.includes(word.toLowerCase())) {
          throw new BadRequestException(ERROR_MESSAGE.abusive_word);
        }
      }
    };

    if (first_name) checkName(first_name);
    if (last_name) checkName(last_name);

    if (first_name && last_name) {
      checkName(first_name + last_name);
    }
  }

  async imageModeration(user_id: number, filePath: string) {
    const [result] = await this.imageAnnotatorClient.safeSearchDetection(
      `gs://${filePath}`,
    );
    const flag = [
      Likelihood.LIKELY.toString(),
      Likelihood.VERY_LIKELY.toString(),
    ];
    let throwError = false;
    if (
      result.safeSearchAnnotation.violence == 'LIKELY' ||
      result.safeSearchAnnotation.violence == 'VERY_LIKELY' ||
      result.safeSearchAnnotation.violence == 'POSSIBLE'
    ) {
      throwError = true;
    }

    if (
      result.safeSearchAnnotation.adult == 'LIKELY' ||
      result.safeSearchAnnotation.adult == 'VERY_LIKELY'
    ) {
      throwError = true;
    }

    if (
      result.safeSearchAnnotation.medical == 'LIKELY' ||
      result.safeSearchAnnotation.medical == 'VERY_LIKELY'
    ) {
      throwError = true;
    }
    if (throwError) {
      await this.userRepo.query(
        `
        insert into
          user_to_vulgar_img(
            img_path,
            "userId",
            creation_datetime
          )VALUES ($1,$2,now())
        `,
        [filePath, user_id],
      );
      throw new BadRequestException(ERROR_MESSAGE.image_moderation_error);
    }
  }

  async update(jwtDecoded: jwtResponseInterface, updateUserDto: UpdateUserDto) {
    let { first_name, gender, last_name, profile_pic, snapchat, top_yaps } =
      updateUserDto;

    let is_signup = false;

    let old_user_obj = await this.findSelfUser(jwtDecoded.user_id);

    let upsert_obj = new User();
    if (first_name !== undefined && old_user_obj.first_name != first_name) {
      if (old_user_obj.first_name_change_count < FIRST_NAME_CHANGE_COUNT) {
        upsert_obj['first_name'] = first_name;
        upsert_obj['first_name_change_count'] =
          old_user_obj.first_name_change_count + 1;
      } else {
        throw new BadRequestException(ERROR_MESSAGE.CHANGE_COUNT('First name'));
      }
    }

    if (top_yaps !== undefined && old_user_obj.hide_top_yaps != top_yaps) {
      upsert_obj['hide_top_yaps'] = top_yaps;
    }

    if (snapchat !== undefined && old_user_obj.snap_id != snapchat) {
      upsert_obj['snap_id'] = snapchat == '' ? null : snapchat;
    }

    if (last_name !== undefined && old_user_obj.last_name != last_name) {
      if (old_user_obj.last_name_change_count < LAST_NAME_CHANGE_COUNT) {
        upsert_obj['last_name'] = last_name;
        upsert_obj['last_name_change_count'] =
          old_user_obj.last_name_change_count + 1;
      } else {
        throw new BadRequestException(ERROR_MESSAGE.CHANGE_COUNT('Last name'));
      }
    }

    const fn = upsert_obj['first_name'] || old_user_obj.first_name;
    const ln = upsert_obj['last_name'] || old_user_obj.last_name;
    if (fn || ln) {
      this.abusiveWordsHelper(
        upsert_obj['first_name'] || old_user_obj.first_name,
        upsert_obj['last_name'] || old_user_obj.last_name,
      );
    }

    if (gender !== undefined && !old_user_obj.gender) {
      is_signup = true;
    }

    if (gender !== undefined && old_user_obj.gender != gender) {
      if (old_user_obj.gender_change_count < GENDER_NAME_CHANGE_COUNT) {
        upsert_obj['gender'] = gender;
        upsert_obj['gender_change_count'] =
          old_user_obj.gender_change_count + 1;
      } else {
        throw new BadRequestException(ERROR_MESSAGE.CHANGE_COUNT('Gender'));
      }
    }

    // TODO: img moderation
    if (profile_pic !== undefined && old_user_obj.profile_pic != profile_pic) {
      if (profile_pic) {
        await this.imageModeration(jwtDecoded.user_id, profile_pic);
        const url = await this.imgHelperService.generatePreSignedRead(
          profile_pic.split('/').slice(1).join('/'),
          Bucket.GCS_MAIN_BUCKET_NAME,
        );
        const data = {
          user_id: old_user_obj.id,
          name: old_user_obj.first_name,
          insti: old_user_obj.curr_pol.institution.name,
        };
        await slackShareInstance
          .sendSlack(data, slackChannels.slackImg, false, url)
          .catch((e) =>
            globalLogger.error(`slack img send: ${e} ${JSON.stringify(e)}`, e),
          );
        profile_pic = profile_pic.replace('prod-yap/', '');
      }
      upsert_obj['profile_pic'] = profile_pic;
    }

    let propertiesToBeUpdated = {};
    Object.keys(upsert_obj).map((key) => {
      if (upsert_obj[key] !== undefined) {
        propertiesToBeUpdated[key] = upsert_obj[key];
      }
    });

    if (Object.keys(propertiesToBeUpdated).length) {
      await this.userRepo.manager.transaction(async (qq) => {
        const result = await qq
          .createQueryBuilder()
          .update(User)
          .where('id = :id', { id: old_user_obj.id })
          .set({
            ...propertiesToBeUpdated,
          })
          .returning('*')
          .execute()
          .then((response) => {
            return response.raw[0];
          });

        await this.cacheHelperService.checkKeyBeforeSetHash(
          this.cacheHelperService.self_user_data + old_user_obj.id,
          propertiesToBeUpdated,
        );

        if (is_signup) {
          await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.new_user_event>(
            `new_user_${old_user_obj.id}`,
            {
              from_gender: gender,
              from_grade: old_user_obj.curr_pol.grade_status,
              from_pn_id: old_user_obj.phone_number.id,
              from_user_id: old_user_obj.id,
              institution_id: old_user_obj.curr_pol.institution.id,
              event_type: UserLifeCycleEvents.new_user,
            },
            eventDataListenerNameEnum.new_user_event,
          );
          let signup_obj_es = {
            user_name: last_name ? first_name + ' ' + last_name : first_name,
            id: old_user_obj.id,
            grade: old_user_obj.curr_pol.grade_status,
            insti_id: old_user_obj.curr_pol.institution.id,
            is_deactivate: false,
            is_banned: false,
            gender: gender,
          };
          await this.searchService.indexDocument(
            signup_obj_es,
            ElasticSearchEnumValues.user_idx,
          );

          let relations_doc = {
            id: old_user_obj.id,
            friends: [],
          };
          await this.searchService.indexDocument(
            relations_doc,
            ElasticSearchEnumValues.relations_idx,
          );

          await this.searchService.upsertContact(
            old_user_obj.phone_number.id,
            old_user_obj.id,
          );
        }

        if (!is_signup && propertiesToBeUpdated['gender']) {
          await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.new_user_event>(
            `new_user_${old_user_obj.id}`,
            {
              from_gender: propertiesToBeUpdated['gender'],
              from_grade: old_user_obj.curr_pol.grade_status,
              from_pn_id: old_user_obj.phone_number.id,
              from_user_id: old_user_obj.id,
              institution_id: old_user_obj.curr_pol.institution.id,
              event_type: UserLifeCycleEvents.gender_change,
            },
            eventDataListenerNameEnum.new_user_event,
          );
        }

        let esPropertiesToBeUpdated = {};
        if (
          Object.keys(propertiesToBeUpdated).includes('first_name') ||
          Object.keys(propertiesToBeUpdated).includes('last_name')
        ) {
          let name = result.last_name
            ? result.first_name + ' ' + result.last_name
            : result.first_name;

          esPropertiesToBeUpdated['user_name'] = name;
        }
        if (propertiesToBeUpdated['gender'] != null) {
          esPropertiesToBeUpdated['gender'] = result.gender;
        }

        if (Object.keys(esPropertiesToBeUpdated).length) {
          esPropertiesToBeUpdated['id'] = old_user_obj.id;
          await this.searchService.UpsertDocument(
            esPropertiesToBeUpdated,
            ElasticSearchEnumValues.user_idx,
          );
        }
      });
    }
  }

  async updatePol(
    jwtDecoded: jwtResponseInterface,
    phaseOfLifeDto: PhaseOfLifeDto,
  ) {
    const { grade_status, institution_id } = phaseOfLifeDto;

    const selfUser = await this.findSelfUser(jwtDecoded.user_id);
    let increaseGrade = false;
    if (selfUser.curr_pol.grade_status != grade_status) {
      increaseGrade = true;
      if (
        selfUser.grade_change_count > defaultConstants.lateInitGradeChangeCount
      ) {
        throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
      }
    }

    let increaseInsti = false;

    if (selfUser.curr_pol.institution.id != institution_id) {
      increaseInsti = true;
      if (
        selfUser.insti_change_count > defaultConstants.lateInitInstiChangeCount
      ) {
        throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
      }
    }

    await this.userRepo.manager.transaction(async (qq) => {
      let result = await qq.query(
        `
  WITH
  pol_data AS (
    INSERT INTO
      phase_of_life(grade_status, institution_id, user_id)
    VALUES
      ($3, $2, $1)
    ON CONFLICT (user_id, institution_id, grade_status)
    DO UPDATE set grade_status=EXCLUDED.grade_status
    RETURNING id
  ),
  updt_um AS (
    UPDATE
      user_master
    SET
      curr_pol_id = (SELECT id FROM pol_data)
    WHERE
      id = $1
    RETURNING
      curr_pol_id,
      (
        SELECT
          ii.name
        FROM
          institution ii
        WHERE
          ii.id = $2
      ) AS insti_name
  )
SELECT
  pol_data.id AS pol_id,
  updt_um.curr_pol_id,
  updt_um.insti_name
FROM
  pol_data,
  updt_um;

      `,
        [jwtDecoded.user_id, institution_id, grade_status],
      );

      let pol_data = {
        id: result[0].pol_id,
        grade_status: grade_status,
        institution: {
          id: institution_id,
          name: result[0].insti_name,
        },
      };

      await this.updatePersonalData(
        [jwtDecoded.user_id],
        [
          {
            grade_change_count_increase_by: increaseGrade ? 1 : 0,
            insti_change_count_increase_by: increaseInsti ? 1 : 0,
          },
        ],
        qq,
      );

      await this.cacheHelperService.checkKeyBeforeSetHash(
        this.cacheHelperService.self_user_data + jwtDecoded.user_id,
        flatJson({ curr_pol: pol_data }),
      );

      let updt_es = {
        grade: grade_status,
        insti_id: institution_id,
        id: jwtDecoded.user_id,
      };
      await this.searchService.UpsertDocument(
        updt_es,
        ElasticSearchEnumValues.user_idx,
      );
    });
  }

  async getAuthInfo(user_id: number): Promise<AuthInfoInterface> {
    let exists = await this.cacheHelperService.keyExists(
      this.cacheHelperService.user_auth_data + user_id,
    );
    if (exists) {
      const data = await this.cacheHelperService.hgetAll(
        this.cacheHelperService.user_auth_data + user_id,
      );

      return {
        a_token: data.a_token,
        deactivation_dt: data.deactivation_dt
          ? new Date(data.deactivation_dt).getTime()
          : null,
        is_banned: booleanConverter[data.is_banned],
        is_deactivated: booleanConverter[data.is_deactivated],
        r_token: data.r_token,
        onboarding: booleanConverter[data.onboarding],
        creation_datetime: new Date(data.creation_datetime),
      };
    } else {
      return await this.fetchAuthInfoDb(user_id);
    }
  }

  async logOut(userId: number) {
    await this.userRepo.manager.transaction(async (qq) => {
      await qq.query(
        `
        UPDATE
          user_master
        set
          access_token = null,
          refresh_token = null
        where
          id = $1
        `,
        [userId],
      );

      await this.setAuthInfo({ a_token: null, r_token: null }, userId);
    });
  }

  async deleteAccHandler(userId: number, toDelete = true, user?: User) {
    const selfUser = user ?? (await this.findSelfUser(userId));
    if (true) {
      if (!selfUser.deactivation_time && toDelete) {
        await this.cacheHelperService.keyDelete(
          this.cacheHelperService.numberIdToUserId + user.phone_number.id,
        );
        const selfUser = await this.findSelfUser(userId);
        const deleteTokenId = v4();
        await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.new_user_event>(
          `delete_user_${userId}_${deleteTokenId}`,
          {
            from_gender: selfUser.gender,
            from_grade: selfUser.curr_pol.grade_status,
            from_pn_id: selfUser.phone_number.id,
            from_user_id: selfUser.id,
            institution_id: selfUser.curr_pol.institution.id,
            event_type: UserLifeCycleEvents.old_user,
          },
          eventDataListenerNameEnum.new_user_event,
          new Date().getTime() + 50 * 60 * 60 * 1000,
        );
        await this.setAuthInfo(
          {
            deactivation_dt: new Date().getTime(),
            is_deactivated: true,
          },
          userId,
        );
        await this.userRepo.query(
          `UPDATE user_master set deactivation_time=now(),is_deactivated=true,delete_token='${deleteTokenId}' where id=$1`,
          [userId],
        );
        await this.cacheHelperService.keyDelete(
          this.cacheHelperService.self_user_data + userId,
        );
      } else if (
        new Date().getTime() - new Date(selfUser.deactivation_time).getTime() >
        48 * 60 * 60 * 1000
      ) {
        await this.deleteAccount(userId);
        throw new BadRequestException(
          ERROR_MESSAGE.account_permanently_deleted,
        );
      } else if (!toDelete) {
        await this.userRepo.manager.transaction(async (qq) => {
          await qq.query(
            `UPDATE user_master set deactivation_time=null,is_deactivated=false,delete_token=null where id=$1`,
            [userId],
          );
          await this.cacheHelperService.keyDelete(
            this.cacheHelperService.self_user_data + userId,
          );
          await this.setAuthInfo(
            {
              deactivation_dt: null,
              is_deactivated: false,
            },
            userId,
          );
        });
      }
    }
  }

  async deleteAccount(userId: number) {
    await this.userRepo.manager.transaction(async (qq) => {
      await qq.query(
        `UPDATE user_master set prev_attached_number_id=phone_number_id,phone_number_id=null,is_deactivated=true where id=$1`,
        [userId],
      );

      await this.cacheHelperService.keyDelete(
        this.cacheHelperService.self_user_data + userId,
      );
    });
  }

  async getUserIdsFromNumberIds(number_ids: number[]) {
    let promises = [];

    number_ids.map((r) => {
      promises.push(
        this.cacheHelperService.redisFetch(
          this.cacheHelperService.numberIdToUserId + r,
        ),
      );
    });

    const resolved = await Promise.all(promises);

    const toFetchFromDb = [];

    const toReturnMap = {};

    resolved.map((r, idx) => {
      if (!r) {
        toFetchFromDb.push(number_ids[idx]);
      } else {
        toReturnMap[number_ids[idx]] = +r;
      }
    });

    if (toFetchFromDb?.length) {
      const dbResult = await this.userRepo.query(
        `
      select
          um.id,
          um.phone_number_id
        from
          user_master um
        where
          um.phone_number_id In (${toFetchFromDb.map(
            (r, idx) => `$${idx + 1}`,
          )})
          and um.is_deactivated is not true
          and um.is_banned is not true
          `,
        toFetchFromDb,
      );

      promises = [];
      for (let i = 0; i < dbResult.length; i++) {
        const data = dbResult[i];
        promises.push(
          this.cacheHelperService.redisAdd(
            this.cacheHelperService.numberIdToUserId + data.phone_number_id,
            data.id,
            userIdToNumberIdExpiry,
          ),
        );

        toReturnMap[data.phone_number_id] = data.id;
      }
    }

    return toReturnMap;
  }

  async getnumberIdFromUserId(user_ids: number[]) {
    let promises = [];

    user_ids.map((r) => {
      promises.push(
        this.cacheHelperService.redisFetch(
          this.cacheHelperService.userIdToNumberId + r,
        ),
      );
    });

    const resolved = await Promise.all(promises);

    const toFetchFromDb = [];

    const toReturnMap = {};

    resolved.map((r, idx) => {
      if (!r) {
        toFetchFromDb.push(user_ids[idx]);
      } else {
        toReturnMap[user_ids[idx]] = r;
      }
    });

    if (toFetchFromDb?.length) {
      const dbResult = await this.userRepo.query(
        `

      select um.id,um.phone_number_id from user_master um where um.id In (${toFetchFromDb.map(
        (r, idx) => `$${idx + 1}`,
      )}) and um.is_deactivated is not true and um.is_banned is not true and um.has_not_seen_onboarding_screen is not true
          `,
        toFetchFromDb,
      );

      promises = [];
      for (let i = 0; i < dbResult.length; i++) {
        const data = dbResult[i];
        promises.push(
          this.cacheHelperService.redisAdd(
            this.cacheHelperService.userIdToNumberId + data.id,
            data.phone_number_id,
            numberIdToUserIdExpiry,
          ),
        );

        toReturnMap[data.id] = data.phone_number_id;
      }
    }

    return toReturnMap;
  }

  async deactivateAccount(userId: number) {
    await this.userRepo.manager.transaction(async (qq) => {
      await qq.query(
        `UPDATE user_master set deactivation_time=now(),is_deactivated=true where id=$1`,
        [userId],
      );

      await this.cacheHelperService.keyDelete(
        this.cacheHelperService.self_user_data + userId,
      );

      await this.setAuthInfo(
        {
          deactivation_dt: new Date().getTime(),
          is_deactivated: true,
        },
        userId,
      );
    });
  }

  async getYaps(self_user_id: number, userId: number, isNewUser: boolean) {
    const cacheData = await this.cacheHelperService.redisFetch(
      this.cacheHelperService.top_yaps + userId,
    );
    let finalResult = cacheData ? JSON.parse(cacheData) : [];
    if (!cacheData) {
      const numberId = (
        await this.userRepo.query(
          `select um.phone_number_id from user_master um where um.id=$1`,
          [userId],
        )
      )?.[0]?.phone_number_id;
      const result = (
        await this.searchService.getTopYaps(userId, numberId)
      )?.slice(0, 4);

      if (result.length) {
        finalResult = await this.userRepo.query(
          `
        select
          qq.id,qq.prompt,qq.emoji,qq.image_url
        from
          question qq
        where
          qq.id In (${result.map((r, idx) => `$${idx + 1}`)})
          `,
          result,
        );
        await this.cacheHelperService.redisAdd(
          this.cacheHelperService.top_yaps + userId,
          JSON.stringify(finalResult),
          isNewUser ? 15 * 60 : 4 * 60 * 60,
        );
      }
    }

    return finalResult;
  }
}
