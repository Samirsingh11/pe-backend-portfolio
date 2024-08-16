import { InjectRedis } from '@liaoliaots/nestjs-redis';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';
import { LoggerFactory, LoggerFactoryIoCAnchor } from '../../lib';
import { ERROR_MESSAGE } from '../utils/error_message.util';

@Injectable()
export class CacheHelperService {
  constructor(
    @InjectRedis() private readonly cacheManager: Redis,
    @InjectRedis('replica') private readonly readCacheManager: Redis,

    @Inject(LoggerFactoryIoCAnchor) private loggerFactory: LoggerFactory,
  ) {}

  private logger = this.loggerFactory.generate({
    issuerFilename: __filename,
  });

  public sms_otp_key = 'sms_otp_key_';
  public self_user_data = 'self_user_data_';
  public user_auth_data = 'user_auth_data_';
  public pagination_list_maintainer = 'pagination_list_maintainer_';
  public contacts_worker_ss = 'contacts_worker_ss';
  public contacts_data_u = 'contacts_data_u_';
  public deleteRelationEsWorker = 'delete_relation_es_worker';
  public pending_friends_data = 'pending_friends_data_';
  public fof_data = 'fof_data_';
  public from_school_data = 'fs_data_';
  public from_contact_data = 'fc_data_';
  public contact_to_invite_data = 'ci_data_';
  public seenQuestionsList = 'seen_questions_list_';
  public contact_details = 'contact_details_';
  public numberIdToTokensMap = 'number_id_to_tokens_map_';
  public pendingQuestionsList = 'pending_questions_list_';
  public instiSearchList = 'insti_search_list_';
  public top_yaps = 'top_yaps_';
  public lastActivityFetchTime = 'last_activity_fetch_time-';
  public invitesPagination = 'invites_pagination_';
  public profileScreenSuggestionPagination = 'profile_screen_pagination-';
  public hideProfileSuggestions = 'hideProfileSuggestions_';
  public processingTransaction = 'processing_transaction_';
  public blockedRelationsPagination = 'blocked_relations_pagination_';
  public credsQuad = 'creds_quad_';
  public credsQuadEnc = 'creds_quad_enc_';
  public credsQuadEncTime = 'creds_quad_enc_time_';

  async redisAdd(key: string, value: string, seconds_ttl?: number) {
    if (seconds_ttl) {
      await this.cacheManager.setex(key, seconds_ttl, value);
      return;
    }
    await this.cacheManager.set(key, value);
  }

  async getTtl(key: string) {
    return await this.cacheManager.ttl(key);
  }

  async zaddMainRedis(
    set_key: string,
    scores: string[] | number[],
    members: string[],
  ) {
    let arr = [];
    if (scores.length != members.length) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }
    scores.map((r, idx) => {
      arr.push(r);
      arr.push(members[idx]);
    });
    try {
      if (arr.length) await this.cacheManager.zadd(set_key, ...arr);
    } catch (e) {
      this.logger.error(
        `REDIS: ZADD ERROR: set_key: ${set_key}, scores: ${scores}, members: ${members},arr: ${arr}`,
      );
    }
  }

  async keyDelete(key: string) {
    await this.cacheManager.del(key);
  }

  async redisFetch(key: string) {
    return await this.cacheManager.get(key);
  }

  async hset(key: string, data: {}, ttl?: number) {
    await this.cacheManager.hset(key, data);
    if (ttl) {
      await this.cacheManager.expire(key, ttl);
    }
  }

  async lRange(key: string, start: number, end: number) {
    return await this.cacheManager.lrange(key, start, end);
  }

  async checkKeyBeforeSetHash(key: string, data: {}, ttl?: number) {
    let key_exists = await this.keyExists(key);
    if (key_exists) {
      await this.hset(key, data, ttl);
    }
  }

  async Hincrby(
    key: string,
    field: string,
    increment_by = 1,
    check_hash_exists = true,
  ) {
    if (check_hash_exists) {
      let exists = await this.keyExists(key);
      if (exists) {
        await this.cacheManager.hincrby(key, field, increment_by);
      }
    } else {
      await this.cacheManager.hincrby(key, field, increment_by);
    }
  }

  async hgetallBunch(keys: any[]) {
    const pipeline = this.cacheManager.pipeline();
    keys.forEach((key) => {
      pipeline.hgetall(key);
    });
    const result = await pipeline.exec();
    return result.map(([_, value]) => value);
  }

  async hsetBunch(keys: any[], data: {}[]) {
    const pipeline = this.cacheManager.pipeline();
    keys.forEach((key, idx) => {
      pipeline.hset(key, data[idx]);
    });
    const result = await pipeline.exec();
  }

  async hgetAll(key: string) {
    return await this.cacheManager.hgetall(key);
  }

  async hget(key: string, inner_key: string, ttl?: number) {
    return await this.cacheManager.hget(key, inner_key);
  }

  async keyExists(key: string) {
    return await this.readCacheManager.exists(key);
  }

  async Lpush(key: string, list: any[], ttl?: number, increase_by = false) {
    await this.cacheManager.lpush(key, ...list);
    if (ttl) {
      if (!increase_by) {
        await this.cacheManager.expire(key, ttl);
      } else {
        let old_ttl = (await this.cacheManager.ttl(key)) || 0;
        old_ttl += ttl;
        await this.cacheManager.expire(key, ttl);
      }
    }
  }

  async LpushBucnh(keys: string[], lists: any[][], ttls: number[]) {
    const pipeline = this.cacheManager.pipeline();
    keys.forEach((key, idx) => {
      if (lists[idx]?.length) {
        pipeline.lpush(key, ...lists[idx]);
        if (ttls[idx]) pipeline.expire(key, ttls[idx]);
      }
    });
    await pipeline.exec();
  }

  async lpop(key: string, count: number) {
    await this.cacheManager.lpop(key, count);
  }

  async Lrange(key: string, start: number, end: number) {
    return await this.cacheManager.lrange(key, start, end);
  }

  async Rpush(key: string, values: any[]) {
    await this.cacheManager.rpush(key, ...values);
  }

  async ltrim(key: string, start: number, end: number) {
    await this.cacheManager.ltrim(key, start, end);
  }

  async addToSet(key: string, values: any[]) {
    await this.cacheManager.sadd(key, values);
    // 6 hours ttl
    await this.cacheManager.expire(key, 6 * 60 * 60);
  }

  async smembers(key: string) {
    return await this.cacheManager.smembers(key);
  }

  async sCard(key: string) {
    return await this.cacheManager.scard(key);
  }

  async sisMember(key: string, value: any) {
    return await this.cacheManager.sismember(key, value);
  }

  async sRem(key: string, value: any) {
    return await this.cacheManager.srem(key, value);
  }

  async lPushWithTtl(key: string, items: string[], ttl: number) {
    if (items?.length) {
      await this.cacheManager.lpush(key, ...items);
      await this.cacheManager.expire(key, ttl);
    }
  }

  async incrBy(key: string, incr_by = 1) {
    return await this.cacheManager.incrby(key, incr_by);
  }
}
