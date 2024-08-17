import {
  BadRequestException,
  forwardRef,
  Inject,
  Injectable,
} from '@nestjs/common';
import { CreateKeyVaultDto } from './dto/create-key_vault.dto';
import { UpdateKeyVaultDto } from './dto/update-key_vault.dto';
import { CacheHelperService } from '../../cache_helper/cache_helper.service';
import {
  getQuadrant,
  prepareKeys,
  singleQuadTimeInMinutes,
  timeTillNextQuadrant,
} from '../prepare_keys';
import { InjectRepository } from '@nestjs/typeorm';
import { KeyVault } from './entities/key_vault.entity';
import { Repository } from 'typeorm';
import { ERROR_MESSAGE } from '../error_message.util';
const CryptoJS = require('crypto-js');
import * as Crypto from 'crypto';
import { randomRangeSleep } from '../sleep.util';

@Injectable()
export class KeyVaultService {
  constructor(
    @InjectRepository(KeyVault)
    private readonly keyVaultRepo: Repository<KeyVault>,
    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,
  ) {}

  aesEncryptor = new AESEncryptor();

  async getRS(user_id: number, device_id: string, time: Date) {
    const result = await this.getKey(user_id, device_id, time);

    return { key: result.encKey, time: result.keyTime };
  }

  async keyFinder(user_id: number, device_id: string, quad: number) {
    // preference to device

    const toUseDevicekey = device_id + quad;
    const redisDeviceKey = this.cacheHelperService.credsQuad + toUseDevicekey;
    const redisDeviceEncKey =
      this.cacheHelperService.credsQuadEnc + toUseDevicekey;
    const redisDeviceEncKeyTime =
      this.cacheHelperService.credsQuadEncTime + toUseDevicekey;

    const toUseUserkey = user_id + quad;
    const redisUserKey = this.cacheHelperService.credsQuad + toUseUserkey;
    const redisUserEncKey = this.cacheHelperService.credsQuadEnc + toUseUserkey;
    const redisUserEncKeyTime =
      this.cacheHelperService.credsQuadEncTime + toUseUserkey;

    // device keys fetch
    let Devicekey = await this.cacheHelperService.redisFetch(redisDeviceKey);
    let DeviceencKey = await this.cacheHelperService.redisFetch(
      redisDeviceEncKey,
    );
    let DeviceoldTimeStr = await this.cacheHelperService.redisFetch(
      redisDeviceEncKeyTime,
    );

    // user keys fetch
    let Userkey = await this.cacheHelperService.redisFetch(redisUserKey);
    let UserencKey = await this.cacheHelperService.redisFetch(redisUserEncKey);
    let UseroldTimeStr = await this.cacheHelperService.redisFetch(
      redisUserEncKeyTime,
    );

    let setForUser = false;
    let completeFetch = false;

    if (
      user_id &&
      device_id &&
      ((Devicekey && !Userkey) || (Devicekey != null && Devicekey != Userkey))
    ) {
      setForUser = true;
    } else if (DeviceencKey == Userkey) {
      setForUser = false;
    } else {
      completeFetch = true;
    }

    if (!Userkey || !DeviceencKey) {
      completeFetch = true;
    }
    const ttl = singleQuadTimeInMinutes * 60 + 50;

    const setForUserExec = async () => {
      if (
        timeTillNextQuadrant(new Date(DeviceoldTimeStr)) > 500 &&
        setForUser
      ) {
        await this.cacheHelperService.redisAdd(redisUserKey, Devicekey, ttl);
        await this.cacheHelperService.redisAdd(
          redisUserEncKey,
          DeviceencKey,
          ttl,
        );
        await this.cacheHelperService.redisAdd(
          redisUserEncKeyTime,
          DeviceoldTimeStr,
          ttl,
        );
      }
    };

    const setterUser = async (key: string, encKey: string, time: Date) => {
      await this.cacheHelperService.redisAdd(redisDeviceKey, key, ttl);
      await this.cacheHelperService.redisAdd(redisDeviceEncKey, encKey, ttl);
      await this.cacheHelperService.redisAdd(
        redisDeviceEncKeyTime,
        time.toISOString(),
        ttl,
      );
      await this.cacheHelperService.redisAdd(redisUserKey, key, ttl);
      await this.cacheHelperService.redisAdd(redisUserEncKey, encKey, ttl);
      await this.cacheHelperService.redisAdd(
        redisUserEncKeyTime,
        time.toISOString(),
        ttl,
      );
    };

    const finalKey = Devicekey ?? Userkey;
    const finalUserEncKey = DeviceencKey ?? UserencKey;
    const finalOldTimeStr = DeviceoldTimeStr ?? UseroldTimeStr;

    return {
      setterUser,
      setForUserExec,
      finalKey,
      finalUserEncKey,
      finalOldTimeStr,
      setForUser,
      completeFetch,
    };
  }

  async getKey(user_id: number, device_id: string, time: Date, retry = false) {
    if (new Date().getTime() - time.getTime() > 2 * 60 * 1000) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }
    const quad = getQuadrant(time);

    let {
      setterUser,
      setForUserExec,
      finalKey,
      finalOldTimeStr,
      finalUserEncKey,
      setForUser,
      completeFetch,
    } = await this.keyFinder(user_id, device_id, quad);

    if (setForUser) {
      await this.keyVaultRepo.manager.transaction(async (qq) => {
        // await qq.query(
        //   `
        // UPDATE
        //   key_vault
        // set
        //   user_id = $1
        // where
        //   ref_id = $2
        //   and quad = $3
        //   RETURNING creation_datetime
        //   `,
        //   [user_id, device_id, quad],
        // );
        try {
          await qq.upsert(
            KeyVault,
            {
              user_id: user_id,
              quad: quad,
              ref_id: device_id,
            },
            ['ref_id', 'quad'],
          );
        } catch (e) {
          await qq.query(`delete from key_vault where ref_id=$1 and quad=$2`, [
            device_id,
            quad,
          ]);

          await qq.upsert(
            KeyVault,
            {
              user_id: user_id,
              quad: quad,
              ref_id: device_id,
            },
            ['user_id', 'quad'],
          );
        }
        await setForUserExec();
      });
    }

    if (completeFetch) {
      if (
        (finalKey && timeTillNextQuadrant(new Date(finalOldTimeStr)) < 1000) ||
        !finalKey
      ) {
        const { encrypted, originalKey } = prepareKeys(time);
        finalKey = originalKey;
        finalOldTimeStr = time.toISOString();
        finalUserEncKey = encrypted;
      }
      try {
        await this.keyVaultRepo.manager.transaction(async (qq) => {
          await qq.query(
            `
      WITH
exists_data as (
select
  kv.id
from
  key_vault kv
where
  (
    kv.ref_id = $1
    or kv.user_id = $2
  )
    and quad=$4
    limit 1
),
insrt as (
INSERT INTO
  key_vault(ref_id, user_id, key, quad,creation_datetime)
SELECT
  $1,
  $2,
  $3,
  $4,
  $5::timestamp
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      exists_data
  )
),
del_old_data as (delete from key_vault where user_id=$2 and quad=$4),
updt_data as (
UPDATE
  key_vault
set
  key = $3,
  quad = $4,
  creation_datetime=$5::timestamp
where
  key_vault.id = (
    select
      *
    from
      exists_data
  )
)
select
*
from
exists_data;
      `,
            [
              device_id ?? null,
              user_id ?? null,
              finalKey,
              quad,
              new Date(finalOldTimeStr).toISOString(),
            ],
          );

          await setterUser(
            finalKey,
            finalUserEncKey,
            new Date(finalOldTimeStr),
          );
        });
      } catch (e) {
        if (!retry) {
          await randomRangeSleep(0.5, 0.5);
          return await this.getKey(user_id, device_id, time, true);
        }
        throw e;
      }
    }

    return { key: finalKey, encKey: finalUserEncKey, keyTime: finalOldTimeStr };
  }

  async encryptAes(data: any, user_id: number, device_id: string, time: Date) {
    const keyData = await this.getKey(user_id, device_id, time);
    const enc = await this.aesEncryptor.encrypt(data, keyData.key);
    return enc;
  }
  async decryptAes(data: any, user_id: number, device_id: string, time: Date) {
    const keyData = await this.getKey(user_id, device_id, time);
    return await this.aesEncryptor.decrypt(data, keyData.key);
  }

  async encryptAesTest(data: any, key: string) {
    const enc = await this.aesEncryptor.encrypt(data, key);
    return enc;
  }
  async decryptAesTest(data: any, key: string) {
    return await this.aesEncryptor.decrypt(data, key);
  }
}

export class AESEncryptor {
  generateRandomHexString(length: number) {
    return Crypto.randomBytes(length).toString('hex');
  }

  getIv() {
    let raw_text = this.generateRandomHexString(8);
    let iv = CryptoJS.enc.Utf8.parse(raw_text);

    return { iv, raw_text };
  }

  encrypt(text: string, key: string) {
    const iv = this.getIv();
    const encrypted = CryptoJS.AES.encrypt(
      CryptoJS.enc.Utf8.parse(text),
      CryptoJS.enc.Utf8.parse(key),
      {
        iv: iv.iv,
        mode: CryptoJS.mode.CTR,
      },
    );
    const encryptedString = encrypted.toString();

    const completeString = iv.raw_text + encrypted.toString();

    return completeString;
  }

  decrypt(encryptedText: string, key: string) {
    const iv = CryptoJS.enc.Utf8.parse(encryptedText.slice(0, 16));
    let toDecrypt = encryptedText.slice(16);

    const decrypted = CryptoJS.AES.decrypt(
      toDecrypt,
      CryptoJS.enc.Utf8.parse(key),
      {
        iv: iv,
        mode: CryptoJS.mode.CTR,
        padding: CryptoJS.pad.Pkcs7,
      },
    );
    return CryptoJS.enc.Utf8.stringify(decrypted);
  }
}
