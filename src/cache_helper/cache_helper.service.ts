import { InjectRedis } from '@liaoliaots/nestjs-redis';
import { Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';

@Injectable()
export class CacheHelperService {
  constructor(
    @InjectRedis() private readonly cacheManager: Redis,
    @InjectRedis('replica') private readonly readCacheManager: Redis,
  ) {}

  public sms_otp_key = 'sms_otp_key_';
  public self_user_data = 'self_user_data_';
  public user_auth_data = 'user_auth_data_';

  async redisAdd(key: string, value: string, seconds_ttl?: number) {
    if (seconds_ttl) {
      await this.cacheManager.setex(key, seconds_ttl, value);
      return;
    }
    await this.cacheManager.set(key, value);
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

  async hgetAll(key: string) {
    return await this.cacheManager.hgetall(key);
  }

  async hget(key: string, inner_key: string, ttl?: number) {
    return await this.cacheManager.hget(key, inner_key);
  }

  async keyExists(key: string) {
    return await this.readCacheManager.exists(key);
  }
}
