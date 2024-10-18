import { InjectRedis } from '@liaoliaots/nestjs-redis';
import {
  BadRequestException,
  Inject,
  Injectable,
  OnModuleInit,
  Param,
} from '@nestjs/common';
import { Redis } from 'ioredis';
import { LoggerFactory, LoggerFactoryIoCAnchor } from '../../lib';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import { RedisGraphNodes, RedisGraphRelations } from './enum/cache_helper.enum';
import { createClient, Graph } from 'redis';
import { RedisClientType } from '@redis/client';
import { configService } from '../utils/config_service.util';
import { RelationsStatusEnum } from '../relations/enums/relations.enum';
import { CreateContactsInfoDto } from '../contact_book/dto/create-contact_book.dto';

export enum eventDataListenerNameEnum {
  new_user_event = 'new_user_event',
  notification_event = 'notification_event',
  options_picked_events = 'options_picked_events',
  options_selected_events = 'options_selected_events',
  power_user_event = 'power_user_event',
  u2u_events = 'u2u_events',
  contacts_save_event = 'contacts_save_event',
  device_local_events = 'device_local_events',
  new_yaps = 'new_yaps',
  gift_processor = 'gift_processor',
  new_user_joined_drips_cron = 'new_user_joined_drips_cron',
  drips_event_processed = 'drips_event_processed',
}

export enum UserLifeCycleEvents {
  new_user = 'new_user',
  old_user = 'old_user',
  gender_change = 'gender_change',
}

export interface NewUserEventData {
  from_user_id: number;
  from_pn_id: number;
  from_grade: string;
  from_gender: number;
  institution_id: number;
  event_type: UserLifeCycleEvents;
}

export interface dripSendEventInterface {
  send_time: Date;
  user_signup_interval: number;
  question_ids: number[];
  institution_id?: number;
  grade?: string;
  user_ids: number[];
  from_yap_acc?: boolean;
  from_user_id_respective_insti: number[];
  randomly_from_ids: number[];
}

interface giftProcessorInterface {
  products: {
    [feature_id: string]: {
      expiry: string;
      count: number;
    };
  };
  user_id: number;
  notif_title: string;
  notig_subtitle: string;
}

export interface NotificationEventData {
  user_id: number;
  title: string;
  body: string;
  notification_data: string;
  notification_type: string;
  sendDuringGoldenTime: boolean;
  bypass_last_notification_send_duration: boolean;
  retries: number;
  funcToExec?: (manager, redisClient, esClient) => {};
}

const stringifyWithFunction = (obj: any): string => {
  const plainObj = { ...obj };

  if (typeof plainObj.funcToExec === 'function') {
    plainObj.funcToExec = plainObj.funcToExec.toString() as any;
  }

  return JSON.stringify(plainObj);
};
export interface OptionsPickedEventData {
  from_number_id: number;
  number_id: string;
  time: string;
  first_distance_key: string;
  cat_val: string;
  sub_cat_val: string;
  picked_from_permanent_boost: boolean;
}

export interface OptionsSelectedEventData {
  activity_id: number;
  self_user_id: number;
  time: string;
}

export enum PowerUserEventTypes {
  product_purchased,
  product_expired,
  invite_done,
}

export interface powerUsereventData {
  for_number_id: number;
  event_type: PowerUserEventTypes;
  invited_number_id?: number;
}

export enum U2uEventsTypes {
  profile_seen = 'profile_seen',
  share_profile = 'share_profile',
  sentRequest = 'sentRequest',
  approvedReq = 'approvedReq',
}

export interface u2uEventsData {
  from_user_id: number;
  to_user_id: number;
  event_type: U2uEventsTypes;
}

interface deviceEventsInterface {
  user_id?: number;
  currentPage?: string;
  eventTIme: string;
  isAppInForeground?: boolean;
  social_apps?: string[];
  device_id?: string;
  end_session?: boolean;
  engagement_type?: string;
}

interface pollsNew {
  for_user_id: number;
}
interface CreateContactsInterface {
  for_user_id: number;
  contacts: CreateContactsInfoDto;
}

type EventDataMapping = {
  [K in eventDataListenerNameEnum]: K extends eventDataListenerNameEnum.new_user_event
    ? NewUserEventData
    : K extends eventDataListenerNameEnum.notification_event
    ? NotificationEventData
    : K extends eventDataListenerNameEnum.options_picked_events
    ? OptionsPickedEventData[]
    : K extends eventDataListenerNameEnum.options_selected_events
    ? OptionsSelectedEventData
    : K extends eventDataListenerNameEnum.power_user_event
    ? powerUsereventData
    : K extends eventDataListenerNameEnum.u2u_events
    ? u2uEventsData
    : K extends eventDataListenerNameEnum.new_yaps
    ? pollsNew
    : K extends eventDataListenerNameEnum.device_local_events
    ? deviceEventsInterface
    : K extends eventDataListenerNameEnum.contacts_save_event
    ? CreateContactsInterface
    : K extends eventDataListenerNameEnum.gift_processor
    ? giftProcessorInterface
    : K extends eventDataListenerNameEnum.drips_event_processed
    ? dripSendEventInterface
    : never;
};

@Injectable()
export class CacheHelperService implements OnModuleInit {
  graph: Graph;
  constructor(
    @InjectRedis() private readonly cacheManager: Redis,
    @InjectRedis('replica') private readonly readCacheManager: Redis,

    @Inject(LoggerFactoryIoCAnchor) private loggerFactory: LoggerFactory,
  ) {}

  async onModuleInit() {
    // const redisGraphClient = createClient({
    //   socket: {
    //     host: configService.getValue('REDIS_GRAPH_IND_1_HOST'),
    //     port: +configService.getValue('REDIS_GRAPH_INT_1_PORT'),
    //   },
    //   // password: '1234',
    //   // username: 'username',
    // });
    // await redisGraphClient.connect();
    // this.graph = new Graph(redisGraphClient, 'yapp');
  }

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
  public lastActivityFetchTimeKey = 'last_activity_fetch_time-';
  public lastInboxFetchTimeKey = 'last_inbox_fetch_time-';
  public invitesPagination = 'invites_pagination_';
  public profileScreenSuggestionPagination = 'profile_screen_pagination-';
  public profileScreenSuggestionNumberPagination =
    'profile_screen_pagination_number-';
  public hideProfileSuggestions = 'hideProfileSuggestions_';
  public processingTransaction = 'processing_transaction_';
  public blockedRelationsPagination = 'blocked_relations_pagination_';
  public credsQuad = 'creds_quad_';
  public credsQuadEnc = 'creds_quad_enc_';
  public credsQuadEncTime = 'creds_quad_enc_time_';
  public numberIdToUserId = 'number_id_to_user_id_';
  public userIdToNumberId = 'user_id_to_number_id_';
  public friendsListPaginationKey = 'friends_page_pagination_key_';
  public sendYapDirectlyData = 'send_yap_directly_data';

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

  async zrange(
    key: string,
    start: number,
    end: number,
    byScore = true,
    withScore = false,
  ) {
    const suffix = [];
    if (byScore) {
      suffix.push('BYSCORE');
      end = end == -1 ? new Date().getTime() : end;
    }
    if (withScore) {
      suffix.push('WITHSCORES');
    }
    return await this.cacheManager.zrange(key, start, end, ...suffix);
  }

  async zaddMainRedis(
    set_key: string,
    scores: string[] | number[],
    members: string[],
    ttl?: number,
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
      if (ttl) {
        await this.cacheManager.expire(set_key, ttl);
      }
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

  async addToSet(key: string, values: any[], ttl?: number) {
    await this.cacheManager.sadd(key, values);
    if (ttl) {
      await this.cacheManager.expire(key, ttl);
    }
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

  async incrBy(key: string, incr_by = 1, expiry_seconds?: number) {
    return await this.cacheManager.incrby(key, incr_by, async () => {
      if (expiry_seconds) {
        await this.cacheManager.expire(key, expiry_seconds);
      }
    });
  }

  async zcard(key: string) {
    return await this.cacheManager.zcard(key);
  }

  // graph services
  async graphUpsertNode(
    data: { id?: any; nId?: any },
    NodeType = RedisGraphNodes.Person,
  ) {
    const matchClause = Object.keys(data)
      .map((key) => `a.${key} = $${key}`)
      .join(' OR ');

    const query = `
      OPTIONAL MATCH (a:${NodeType})
      WHERE ${matchClause}
      WITH a, $data AS data
      MERGE (b:${NodeType} {id: COALESCE(a.id, $id), nId: COALESCE(a.nId, $nId)})
      ON CREATE SET b += data, b.creation_datetime = timestamp()
      ON MATCH SET b += data
      RETURN b
    `;

    const resp = await this.graph.query(query, { params: { ...data, data } });
  }

  async graphUpdateNote(
    where_clause: { id?: any; nId?: any },
    data: { id: any; nId: any },
    NodeType = RedisGraphNodes.Person,
  ) {
    const matchClause = Object.keys(where_clause)
      .map((key) => `${key}: $${key}`)
      .join(', ');

    const query = `
      MERGE (a:${NodeType} {${matchClause}})
      ON CREATE set e += $data
      ON MATCH SET e += $data
    `;

    await this.graph.query(query, { params: { data, ...where_clause } });
  }

  async graphDeleteNode(
    where_clause: { id?: any; nId?: any },
    delete_with_relations = false,
    NodeType: RedisGraphNodes.Person,
  ) {
    const matchClause = Object.keys(where_clause)
      .map((key) => `${key}: $${key}`)
      .join(', ');

    let query = `
      MATCH (a:${NodeType} {${matchClause}})
    `;

    if (delete_with_relations) {
      query += `
        OPTIONAL MATCH (a)-[r:${RedisGraphRelations.relation}]-()
        DELETE r, a
      `;
    } else {
      query += `DETACH DELETE a`;
    }

    await this.graph.query(query, {
      params: where_clause,
    });
  }

  async graphCreateOrUpdateRelations(
    where_clause_one: { nId?: any; id?: any; NodeType?: RedisGraphNodes }[],
    relationType: RedisGraphRelations,
    relations?: RelationsStatusEnum[],
  ) {
    let query = ``;
    const objParams: { [key: string]: any } = {};

    where_clause_one.forEach((r, idx) => {
      const nodeType = r.NodeType || RedisGraphNodes.Person;
      delete r.NodeType;
      const matchClause = Object.keys(r)
        .map((key) => {
          objParams[`${key}${idx}`] = r[key];
          return `${key}: $${key}${idx}`;
        })
        .join(', ');

      query += `MERGE (a${idx}:${nodeType} {${matchClause}}) `;
    });

    where_clause_one.forEach((r, idx) => {
      let relationsMatchStr = ``;
      if (relations[idx]) {
        relationsMatchStr += `type: $type${idx}`;
        objParams[`type${idx}`] = relations[idx];
      }
      query += `MERGE (a${idx})-[r${idx}:${relationType} ${
        relationsMatchStr ? `{${relationsMatchStr}}` : ''
      }]->(a${idx === 0 ? idx + 1 : idx - 1}) `;
    });

    where_clause_one.forEach((_, idx) => {
      query += `ON CREATE SET r${idx}.creation_datetime = timestamp() `;
    });

    const result = await this.graph.query(query, {
      params: { ...objParams },
    });
  }

  async pushEvent<K extends eventDataListenerNameEnum>(
    event_key: string,
    event_data_obj: EventDataMapping[K],
    event_name: K,
    score = new Date().getTime(),
  ) {
    const singleDataKey = event_name + event_key + 'data';

    const members = [
      Number.isNaN(score) ? new Date().getTime() : score,
      event_key,
    ];

    if (event_name == eventDataListenerNameEnum.notification_event) {
      // console.log({ event_name }, { members });
    }

    await this.cacheManager.set(singleDataKey, JSON.stringify(event_data_obj));
    await this.cacheManager.zadd(event_name, ...members);
  }

  async zdelByScore(key: string, deleteBeforeScore: number) {
    await this.cacheManager.zremrangebyscore(key, 0, deleteBeforeScore);
  }

  async getUserCurrScreen(device_id: number, time: Date) {
    const user_page_data_key = `user_page_events_${device_id}`;
    const lastPageData = await this.cacheManager.zrevrange(
      user_page_data_key,
      0,
      0,
      'WITHSCORES',
    );

    const lastPage = lastPageData?.[0];
    const lastPageScore = +lastPageData?.[1];

    return { lastPage, lastPageScore };
  }

  runThroughReditClient() {
    return this.cacheManager;
  }
}
