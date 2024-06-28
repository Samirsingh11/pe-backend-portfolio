import {
  BadRequestException,
  Inject,
  Injectable,
  forwardRef,
} from '@nestjs/common';
import { PhaseOfLifeDto, UpdateUserDto } from './dto/update-user.dto';
import {
  AuthInfoInterface,
  jwtResponseInterface,
} from '../auth/interfaces/jwt_response_interface';
import { CacheHelperService } from '../cache_helper/cache_helper.service';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { Repository } from 'typeorm';
import { booleanConverter } from '../utils/boolean_converter.util';
import { TokenInfo } from '../auth/interfaces/token_info.interface';
import { uuid } from 'uuidv4';
import { JwtService } from '@nestjs/jwt';
import { Constants } from '../auth/constants/jwt_constants.constant';
import { Role } from '../auth/decorators/roles/enum/role.enum';
import { VerifyOtpDto } from '../auth/dto/create-auth.dto';
import { ERROR_MESSAGE } from '../utils/error_message.util';

export const FIRST_NAME_CHANGE_COUNT = 2;
export const LAST_NAME_CHANGE_COUNT = 2;
export const GENDER_NAME_CHANGE_COUNT = 2;

@Injectable()
export class UserService {
  private readonly jwtService: JwtService;
  constructor(
    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,

    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {
    this.jwtService = new JwtService();
  }

  async login(number: number, app_version: string) {
    let user = await this.getUserUsingPhoneNumber(number);
    const payload: TokenInfo = {
      role: Role.USER,
      user_id: user.id,
      creation_datetime: new Date(),
    };
    let tokens = await this.getTokens(payload, undefined, app_version);

    return {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expiresIn: Constants.tokenExpiry,
      user: user,
    };
  }

  async selfUserRedisHashFormatter(self_user: any) {
    if (!self_user) {
      return null;
    }
    let user = new User();
    self_user['id'] = parseInt(self_user['id'], 10);
    self_user['creation_datetime'] = new Date(self_user['creation_datetime']);
    self_user['curr_pol'] = JSON.parse(self_user['curr_pol']);
    if (self_user['curr_pol']['instituion']) {
      self_user['curr_pol']['instituion'] = JSON.parse(
        self_user['curr_pol']['instituion'],
      );
    }

    self_user['deactivation_time'] = self_user['deactivation_time']
      ? new Date(self_user['deactivation_time'])
      : null;
    self_user['dob'] = self_user['dob'] ? new Date(self_user['dob']) : null;
    self_user['dob_count'] = +self_user['dob_count'];
    self_user['first_name_change_count'] =
      +self_user['first_name_change_count'];
    self_user['gender_change_count'] = +self_user['gender_change_count'];
    self_user['has_not_seen_onboarding_screen'] =
      booleanConverter[self_user['has_not_seen_onboarding_screen']];
    self_user['is_banned'] = booleanConverter[self_user['is_banned']];
    self_user['is_deactivated'] = booleanConverter[self_user['is_deactivated']];
    self_user['last_name_change_count'] = +self_user['last_name_change_count'];
    self_user['num_of_coins'] = +self_user['num_of_coins'];
    self_user['num_of_flames'] = +self_user['num_of_flames'];
    self_user['num_of_friends'] = +self_user['num_of_friends'];
    self_user['pending_payments'] = +self_user['pending_payments'];
    self_user['next_polls_in'] = self_user['next_polls_in']
      ? new Date(self_user['next_polls_in'])
      : null;
    self_user['phone_number'] = self_user['phone_number']
      ? JSON.parse(self_user['phone_number'])
      : null;
    self_user['profile_pic'] = self_user['profile_pic'];

    Object.keys(self_user).map((key) => {
      user[key] = self_user[key];
    });

    return user;
  }

  async findSelfUser(user_id: number) {
    let hashUser = await this.cacheHelperService.redisFetch(
      this.cacheHelperService.self_user_data + user_id,
    );
    let self_user = await this.selfUserRedisHashFormatter(hashUser);

    if (!self_user) {
      self_user = await this.userRepo.findOne({
        where: {
          id: user_id,
        },
        relations: {
          phone_number: true,
          curr_pol: {
            instituion: true,
          },
        },
        select: {
          id: true,
          first_name: true,
          creation_datetime: true,
          curr_pol: {
            id: true,
            grade_status: true,
            instituion: {
              id: true,
              name: true,
            },
          },
          deactivation_time: true,
          dob: true,
          dob_count: true,
          first_name_change_count: true,
          gender: true,
          gender_change_count: true,
          has_not_seen_onboarding_screen: true,
          is_banned: true,
          is_deactivated: true,
          last_name: true,
          last_name_change_count: true,
          num_of_coins: true,
          num_of_flames: true,
          num_of_friends: true,
          pending_payments: true,
          next_polls_in: true,
          phone_number: {
            id: true,
            number: true,
          },
          profile_pic: true,
        },
      });

      await this.cacheHelperService.hset(
        this.cacheHelperService.self_user_data + self_user.id,
        self_user,
        30 * 60 * 1000,
      );
    }

    return self_user;
  }

  async getTokens(
    payload: TokenInfo,
    expiresIn?: number,
    app_version?: string,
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
        })
        .returning('*')
        .execute()
        .then((response) => {
          return response.raw[0];
        });

      //SET IN REDIS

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
              deactivation_dt: updatedUser.deactivation_time,
              r_token: updatedUser.refresh_token,
              a_token: payload.ts,
              is_deactivated: updatedUser.is_deactivated,
              is_banned: updatedUser.is_banned,
            },
            updatedUser.id,
          );
    }

    return { access_token, refresh_token };
  }

  async setAuthInfo(data: AuthInfoInterface, user_id: number) {
    await this.cacheHelperService.hset(
      this.cacheHelperService.user_auth_data + user_id,
      data,
    );
  }

  async getUserUsingPhoneNumber(number: number) {
    let user_id = (
      await this.userRepo.query(
        `select uu.id from user uu inner join phone_number pnr on pnr.id=um.phone_number_id and pnr.phone_number=$1`,
        [number],
      )
    )[0]?.id;

    return await this.findSelfUser(user_id);
  }

  async userSignup(verifyOtpDto: VerifyOtpDto, app_version: string) {
    const { user_signup_obj, verification_data } = verifyOtpDto;
    const { otp, phone_number, type } = verification_data;
    const { age, grade_status, institution_id, lat, long } = user_signup_obj;

    let user_insert_data;

    try {
      user_insert_data = (
        await this.userRepo.query(
          `
      with insert_pnr as (
        INSERT INTO phone_number(number,not_valid,creation_datetime) VALUES ($1,false,now()) ON CONFLICT DO UPDATE SET not_valid=false returning id as pnr_id
      ),
      insert_user as (
        INSERT INTO user(age,phone_number_id,creation_datetime) VALUES ($2,select * from insert_pnr,now()) RETURNING id as um_id
      ),
      insert_pol as (INSERT INTO phase_of_life(grade_status,institution_id,user_id,creation_datetime) VALUES ($3,$4,select * from insert_user,now()) returning id as pol_id),
      insert_loc as (INSERT INSTO location(coordinates,user_id,creation_datetime) VALUES (ST_SetSRID(ST_MakePoint($5, $6), 4326)) returning id as loc_id)

      select * from insert_pnr,insert_user,insert_pol,insert_loc
      `,
          [phone_number, age, grade_status, institution_id, long, lat],
        )
      )[0];
    } catch (e) {
      // error handling
    }

    await this.userRepo.query(
      `UPDATE user(curr_pol_id,loc_id) VALUES ($1,$2) where id=$3`,
      [
        user_insert_data.pol_id,
        user_insert_data.loc_id,
        user_insert_data.um_id,
      ],
    );

    let user = new User();
    user.id = user_insert_data.um_id;
    user.curr_pol = {
      id: user_insert_data.pol_id,
      grade_status: grade_status,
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

    let tokens = await this.getTokens(payload, undefined, app_version);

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

  async update(jwtDecoded: jwtResponseInterface, updateUserDto: UpdateUserDto) {
    const { first_name, gender, last_name, profile_pic } = updateUserDto;

    let old_user_obj = await this.findSelfUser(jwtDecoded.user_id);

    let upsert_obj = new User();
    if (first_name !== undefined && old_user_obj.first_name != first_name) {
      if (old_user_obj.first_name_change_count < FIRST_NAME_CHANGE_COUNT) {
        upsert_obj['first_name'] = first_name;
      } else {
        throw new BadRequestException(ERROR_MESSAGE.CHANGE_COUNT('First name'));
      }
    }

    if (last_name !== undefined && old_user_obj.last_name != last_name) {
      if (old_user_obj.last_name_change_count < LAST_NAME_CHANGE_COUNT) {
        upsert_obj['last_name'] = last_name;
      } else {
        throw new BadRequestException(ERROR_MESSAGE.CHANGE_COUNT('Last name'));
      }
    }

    if (gender !== undefined && old_user_obj.gender != gender) {
      if (old_user_obj.gender_change_count < GENDER_NAME_CHANGE_COUNT) {
        upsert_obj['gender'] = gender;
      } else {
        throw new BadRequestException(ERROR_MESSAGE.CHANGE_COUNT('Gender'));
      }
    }

    if (profile_pic !== undefined && old_user_obj.profile_pic != profile_pic) {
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
          .execute()
          .then((response) => {
            return response.raw[0];
          });

        await this.cacheHelperService.hset(
          this.cacheHelperService.self_user_data + old_user_obj.id,
          propertiesToBeUpdated,
        );
      });
    }
  }

  async updatePol(
    jwtDecoded: jwtResponseInterface,
    phaseOfLifeDto: PhaseOfLifeDto,
  ) {
    const { grade_status, institution_id } = phaseOfLifeDto;

    await this.userRepo.query(`
  with
    pol_data as (
      INSERT INTO
        phase_of_life(grade_status, institution_id, user_id)
      VALUES
        ($1, $2, $3) ON CONFLICT (user_id, institution_id, grade_status)
      DO
        NOTHING RETURNING id
    ),
    updt_um as (UPDATE user_master set curr_pol_id=(select * from pol_data) where id=$1)
      `);
  }

  async getAuthInfo(user_id: number): Promise<AuthInfoInterface> {
    const data = await this.cacheHelperService.hgetAll(
      this.cacheHelperService.user_auth_data + user_id,
    );
    return {
      a_token: data.a_token,
      deactivation_dt: data.deactivation_dt
        ? new Date(data.deactivation_dt)
        : null,
      is_banned: booleanConverter[data.is_banned],
      is_deactivated: booleanConverter[data.is_deactivated],
      r_token: data.r_token,
    };
  }
}
