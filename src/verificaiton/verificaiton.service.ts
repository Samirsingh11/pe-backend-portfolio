import {
  BadRequestException,
  Inject,
  Injectable,
  forwardRef,
} from '@nestjs/common';
import { CreateVerificaitonDto } from './dto/create-verificaiton.dto';
import { UpdateVerificaitonDto } from './dto/update-verificaiton.dto';
import { RequestOtp, VerifyOtpDto } from '../auth/dto/create-auth.dto';
import { CacheHelperService } from '../cache_helper/cache_helper.service';
import { generateOTP } from '../utils/create_otp.util';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import { OtpType } from './enums/verification.enum';
import { PhoneNumber } from '../phone_number/entities/phone_number.entity';
import { UserService } from '../user/user.service';
import { TokenInfo } from '../auth/interfaces/token_info.interface';
import { Role } from '../auth/decorators/roles/enum/role.enum';
import { Constants } from '../auth/constants/jwt_constants.constant';
import { flatJson } from '../utils/flat_json.util';
import { ConfigService } from '@nestjs/config';
import { configService } from '../utils/config_service.util';
import {
  slackChannels,
  slackShareInstance,
} from '../utils/slack_share.service';
const twilio = require('twilio');
const axios = require('axios');
const qs = require('querystring');

const accountSid = configService.getValue('ACC_S');
const authToken = configService.getValue('ACC');
const client = twilio(accountSid, authToken);
export interface OtpDataInterface {
  otp?: number;
  retries?: number;
  sent_time?: number;
  last_send_record?: { count: number; sent_time: number };
}

@Injectable()
export class VerificaitonService {
  constructor(
    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
  ) {}

  async getOtpData(phone_number: number, type: OtpType) {
    const rawOtpData: Record<string, string> =
      await this.cacheHelperService.hgetAll(
        this.cacheHelperService.sms_otp_key + phone_number + type,
      );

    if (!Object.keys(rawOtpData).length) {
      return {};
    }

    const otp_data: OtpDataInterface = {
      otp: parseInt(rawOtpData.otp, 10),
      retries: parseInt(rawOtpData.retries, 10),
      sent_time: parseInt(rawOtpData.sent_time, 10),
      last_send_record: JSON.parse(rawOtpData.last_send_record),
    };

    otp_data['last_send_record']['count'] = parseInt(
      otp_data['last_send_record']['count'].toString(),
      10,
    );

    otp_data['last_send_record']['sent_time'] = parseInt(
      otp_data['last_send_record']['sent_time'].toString(),
      10,
    );

    return otp_data;
  }

  async updateOtpDataRetries(phone_number: number, type: OtpType) {
    const key = this.cacheHelperService.sms_otp_key + phone_number + type;
    await this.cacheHelperService.Hincrby(key, 'retries', 1);
  }

  async createMessage(number: string, code: string) {
    try {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
      const config = {
        auth: {
          username: accountSid,
          password: authToken,
        },
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      };

      const phone_numbers = {};

      if (phone_numbers[number]) {
        return;
      }

      if (number[0] == '1') {
        await slackShareInstance.sendSlack(
          { [number]: code },
          slackChannels.otpChannels,
          false,
        );
        return;
      }

      // Request body
      const data = qs.stringify({
        To: `+1${number}`,
        From: '00000000000',
        Body: `your yap verification code is: ${code}`,
      });

      if (configService.getValue('ENV') == 'prod' && false) {
        const response = await axios.post(url, data, config);
      }
    } catch (e) {
      console.log({ e });
    }
  }

  async sendOtp(requestOtp: RequestOtp) {
    const { phone_number, type } = requestOtp;

    let old_otp: any = await this.getOtpData(phone_number, type);

    const minutesToBuffer = 0.5;

    // 10 second phle aya req toh naya req ki trha handle
    if (
      old_otp &&
      minutesToBuffer * (45 + Math.floor(5 + Math.random() * 5)) * 1000 -
        (new Date().getTime() - old_otp.sent_time)
    ) {
      let last_send_record: any = old_otp.last_send_record;
      if (
        new Date().getTime() - last_send_record.sent_time <
        1000 * 20 * (!last_send_record.count ? 1 : last_send_record.count + 1)
      ) {
        return {
          time_left: 5 * 60 * 1000 - (new Date().getTime() - old_otp.sent_time),
          resend_time_left:
            1000 *
              30 *
              (!last_send_record.count ? 1 : last_send_record.count + 1) -
            (new Date().getTime() - last_send_record.sent_time),
        };
      }

      old_otp.last_send_record.count = old_otp.last_send_record.count + 1;
      old_otp.last_send_record.sent_time = new Date().getTime();

      let time_left =
        minutesToBuffer * 60 * 1000 -
        (new Date().getTime() - old_otp.sent_time);

      if (time_left > 0) {
        await this.createMessage(phone_number.toString(), old_otp['otp']);
        old_otp['retries'] = 0;
        time_left = Math.floor(time_left / 1000);
        await this.cacheHelperService.hset(
          this.cacheHelperService.sms_otp_key + phone_number + type,
          flatJson(old_otp),
          time_left,
        );
        return { time_left };
      }
    }

    let new_otp = generateOTP();
    let sent_time = new Date().getTime();

    let verification_obj = {
      otp: new_otp,
      retries: 0,
      sent_time: sent_time,
      last_send_record: { count: 0, sent_time },
    };

    let time_left = 5 * 60;

    await this.cacheHelperService.hset(
      this.cacheHelperService.sms_otp_key + phone_number + type,
      flatJson(verification_obj),
      5 * 60,
    );

    if (configService.getValue('ENV') == 'prod')
      await this.createMessage(phone_number.toString(), new_otp);

    return { time_left };
  }

  async verifyOtp(verifyOtpDto: VerifyOtpDto) {
    const { user_signup_obj, verification_data } = verifyOtpDto;

    const phone_numbers = {};

    if (phone_numbers[verification_data.phone_number]) {
      if (
        phone_numbers[verification_data.phone_number] == verification_data.otp
      ) {
        return {
          result: '1',
          type: verification_data.type,
          number: verification_data.phone_number,
        };
      } else {
        return {
          result: '0',
          type: verification_data.type,
          number: verification_data.phone_number,
        };
      }
    }

    if (![OtpType.LOGIN, OtpType.SIGNUP].includes(verification_data.type)) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    let otp_data: OtpDataInterface = await this.getOtpData(
      verification_data.phone_number,
      verification_data.type,
    );

    if (!Object.keys(otp_data).length) {
      throw new BadRequestException(
        ERROR_MESSAGE.OTP_EXPIRED_PLEASE_SEND_NEW_OTP,
      );
    }

    if (otp_data.retries >= 3) {
      throw new BadRequestException(ERROR_MESSAGE.RESENT_OTP_TOO_MANY_ATTEMPTS);
    }

    otp_data.retries += otp_data.retries + 1;

    if (otp_data.otp != verification_data.otp) {
      await this.updateOtpDataRetries(
        verification_data.phone_number,
        verification_data.type,
      );
      return {
        result: '0',
        type: verification_data.type,
        number: verification_data.phone_number,
      };
    } else {
      await this.cacheHelperService.keyDelete(
        this.cacheHelperService.sms_otp_key +
          verification_data.phone_number +
          verification_data.type,
      );
      return {
        result: '1',
        type: verification_data.type,
        number: verification_data.phone_number,
      };
    }
  }
}
