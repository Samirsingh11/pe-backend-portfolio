import { DataSource } from 'typeorm';
import { Redis } from 'ioredis';
import {
  Client as ElasticsearchClient,
  HttpConnection,
} from '@elastic/elasticsearch';
import { writeFile, access } from 'fs/promises';
import { constants } from 'fs';
import { exec } from 'child_process';
import { promisify } from 'util';
import { join } from 'path';
import { BadRequestException, Param } from '@nestjs/common';
import { globalAgent } from 'http';
import * as dotenv from 'dotenv';
import * as fs from 'fs';

const maxNotifRetries = 10;
const oneDayMilis = 24 * 60 * 60 * 1000;

export enum RelationsStatusEnum {
  sent = 'sent',
  pending = 'pending',
  approved = 'approved',
  has_blocked = 'has_blocked',
  got_blocked = 'got_blocked',
  was_hidden = 'was_hidden',
  hid = 'hid',
}

export enum RelationActionTypeEnum {
  sent_req = 'sent_req',
  unsend_req = 'unsend_req',
  unfriend_req = 'unfriend_req',
  approve = 'approve',
  block = 'block',
  unblock = 'unblock',
  hide = 'hide',
  unhide = 'unhide',
}

initializeConfig();
async function initializeConfig() {
  const envConfig = dotenv.parse(fs.readFileSync('.env'));

  for (const key in envConfig) {
    process.env[key] = envConfig[key];
  }
}

const execAsync = promisify(exec);

export const randomRangeSleep = async (max: number, min: number) => {
  return await new Promise<void>((resolve, reject) => {
    setInterval(() => {
      resolve();
    }, Math.floor(Math.random() * (max - min + 1) + min) * 1000);
  });
};
export enum GradeStatusEnum {
  YEAR1 = 'year1',
  YEAR2 = 'year2',
  YEAR3 = 'year3',
  YEAR4 = 'year4',
  GRADE9 = 'grade9',
  GRADE10 = 'grade10',
  GRADE11 = 'grade11',
  GRADE12 = 'grade12',
  OTHERS = 'others',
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

export enum ElasticSearchEnumValues {
  user_idx = 'user_idx',
  relations_idx = 'relations_idx',
  ci_idx = 'ci_idx2',
  insti_idx = 'insti_index',
  activity_idx = 'activity_idx',
  notif_idx = 'notif_idx',
  global_scores_idx = 'gobal_score_idx',
  special_user_scores_idx = 'special_user_scores_idx',
}

export enum PowerUserEventTypes {
  premium_purchased,
  premium_expired,
  invite_done,
}

export enum GenderEnum {
  male,
  female,
  nonbinary,
}

const levelsToId = {
  1: 'level5',
  2: 'level4',
  3: 'level3',
  4: 'level2',
  5: 'level1',
};

const requiredEnvVars = [
  'REDIS_YAP_IND_1_MASTER_HOST',
  'REDIS_YAP_IND_1_AUTH_TOKEN',
  'ELASTIC_SEARCH_IND_1_YAP_ROUTE',
  'ELASTIC_SEARCH_IND_1_YAP_MAX_RETRIES',
  'ELASTIC_SEARCH_IND_1_YAP_USER',
  'ELASTIC_SEARCH_IND_1_YAP_PASSWORD',
  'ELASTIC_SEARCH_IND_1_YAP_TIMEOUT',
];

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    console.error(`Error: Environment variable ${envVar} is not set.`);
    process.exit(1);
  }
}

const AppDataSource = new DataSource({
  type: 'postgres',

  host: process.env.YAP_DB_NEW_IND_LOCAL_2_MASTER_DB_HOST,
  port: +process.env.YAP_DB_NEW_IND_LOCAL_2_MASTER_DB_PORT,
  username: process.env.YAP_DB_NEW_IND_LOCAL_2_DATABASE_USERNAME,
  password: process.env.YAP_DB_NEW_IND_LOCAL_2_DATABASE_PASSWORD,
  database: process.env.YAP_DB_NEW_IND_LOCAL_2_DATABASE_DEFAULTDB,

  logging: false,
  entities: [join(__dirname, '**', '*.entity.{ts,js}')],
  migrations: [join(__dirname, 'database/migrations/*{.ts,.js}')],
});

const redisClient = new Redis({
  host: process.env.REDIS_YAP_IND_1_MASTER_HOST,
  port: 6379,
  password: process.env.REDIS_YAP_IND_1_AUTH_TOKEN,
});

const esClient = new ElasticsearchClient({
  node: process.env.ELASTIC_SEARCH_IND_1_YAP_ROUTE,
  maxRetries: +process.env.ELASTIC_SEARCH_IND_1_YAP_MAX_RETRIES,
  Connection: HttpConnection,
  auth: {
    username: process.env.ELASTIC_SEARCH_IND_1_YAP_USER,
    password: `'${process.env.ELASTIC_SEARCH_IND_1_YAP_PASSWORD}'`,
  },
  requestTimeout: +process.env.ELASTIC_SEARCH_IND_1_YAP_TIMEOUT,
});

const enum eventDataListenerNameEnum {
  new_user_event = 'new_user_event',
  notification_event = 'notification_event',
  options_picked_events = 'options_picked_events',
  options_selected_events = 'options_selected_events',
  power_user_event = 'power_user_event',
  u2u_events = 'u2u_events',
  contacts_save_event = 'contacts_save_event',
  device_local_events = 'device_local_events',
  new_yaps = 'new_yaps',
}

interface NewUserEventData {
  from_user_id: number;
  from_pn_id: number;
  from_grade: string;
  from_gender: number;
  institution_id: number;
}

interface NotificationEventData {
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

type EventDataMapping = {
  [K in eventDataListenerNameEnum]: K extends eventDataListenerNameEnum.new_user_event
    ? NewUserEventData
    : K extends eventDataListenerNameEnum.notification_event
    ? NotificationEventData
    : never;
};

class App {
  public lastActivityFetchTimeKey = 'last_activity_fetch_time-';
  public lastInboxFetchTimeKey = 'last_inbox_fetch_time-';
  appName: string;
  mainForRedis: string;
  healthCheckLastTime: string;
  constructor(
    private dataSource: DataSource,
    private redisClient: Redis,
    private esClient: ElasticsearchClient,
  ) {}

  async start() {
    const set = eventDataListenerNameEnum.notification_event;
    const randomSufffix = Math.random();
    this.appName = set + randomSufffix;
    this.mainForRedis = set;

    console.log(`Application starting ${this.appName}...`);

    await this.pickedEvent();
  }

  async healthCheck() {
    if (
      this.healthCheckLastTime != null &&
      new Date().getTime() - new Date(this.healthCheckLastTime).getTime() <
        60 * 1000
    ) {
      return;
    }
    this.healthCheckLastTime = new Date().toISOString();
    const hashKey = this.mainForRedis + 'servers';

    const healthData = {
      bias: 1,
      healthCheck: this.healthCheckLastTime,
    };

    await this.redisClient.hset(hashKey, {
      [this.appName]: JSON.stringify(healthData),
    });
  }

  parseWithFunction = (str: string): NotificationEventData => {
    const parsedObj = JSON.parse(str);

    // if (parsedObj.funcToExec) {
    //   parsedObj.funcToExec = eval(`(${parsedObj.funcToExec})`);
    // }

    return parsedObj;
  };

  async pickedEvent() {
    const admin = require('firebase-admin');

    var serviceAccount = require('./not_to_ignore/fire.json');

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    const normalNotificationRateLimit = 60 * 1000;
    const goldenHourRateLimit = 30 * 1000;
    const activeRateLimit = 10 * 1000;

    let toRun = true;
    while (toRun) {
      await this.healthCheck();

      const lastItem = (
        await this.redisClient.zrange(
          this.appName,
          0,
          new Date().getTime() - 10,
          'BYSCORE',
          'WITHSCORES',
        )
      )[0];

      // console.log({ lastItem });
      if (lastItem) {
        const singleDataKey = this.mainForRedis + lastItem + 'data';
        const eventData: NotificationEventData = this.parseWithFunction(
          await this.redisClient.get(singleDataKey),
        );

        if (eventData) {
          eventData.notification_type ??= 'general';

          const notificationData = await this.getNotificationData(
            eventData.user_id,
          );

          let currentRateLimit = null;
          let keyLimitsPrefix = 'normal';

          if (notificationData) {
            if (notificationData.currently_active) {
              currentRateLimit = activeRateLimit;
              keyLimitsPrefix = 'active';
            } else if (
              notificationData.goldenTimeStampStart
                ? new Date(notificationData.goldenTimeStampStart) > new Date()
                : false
            ) {
              keyLimitsPrefix = 'golden';
              currentRateLimit = goldenHourRateLimit;
            } else {
              currentRateLimit = normalNotificationRateLimit;
            }

            const notifRateLimitKey = `notification_${keyLimitsPrefix}_${eventData.user_id}_${eventData.notification_type}`;
            const lastNotifSendData = await this.redisClient.get(
              notifRateLimitKey,
            );
            const valuesToAdd = await this.redisClient.ttl(notifRateLimitKey);

            if (
              !eventData.bypass_last_notification_send_duration &&
              lastNotifSendData &&
              valuesToAdd != -1
            ) {
              // console.log('by passing');
              await this.retrySameEvent(
                lastItem,
                valuesToAdd * 1000,
                eventData,
                singleDataKey,
                lastItem,
              );
              continue;
            }

            // if just turned off then wait for 60 seconds
            // ! idea if turned off boost of 5 minutes

            await this.redisClient.setex(
              notifRateLimitKey,
              currentRateLimit / 1000,
              1,
            );

            if (!notificationData.fcm_token) {
              await this.retrySameEvent(
                lastItem,
                30 * 60 * 1000,
                eventData,
                singleDataKey,
                lastItem,
                true,
              );
              continue;
            }
            try {
              let toContinue = false;
              await this.dataSource.manager.transaction(async (qq) => {
                // if (eventData.funcToExec != null) {
                //   console.log('excuting');
                //   try {
                //     await eventData.funcToExec(qq, redisClient, esClient);
                //   } catch (e) {
                //     console.log(e);
                //   }
                // }

                // afrd_do // add friend red dot
                // air_do // activity inbox reload
                // ara_do // activity activity reload

                const data = await this.getDataForAutoRefetchAndRedDots(
                  eventData.user_id,
                  true,
                  true,
                );

                let payloadToSend = {};
                if (data.redDotFriendsScreen != null) {
                  payloadToSend['afrd_do'] = data.redDotFriendsScreen;
                }
                if (data.refetchActivity == true) {
                  payloadToSend['ara_do'] = data.refetchActivity;
                }
                if (data.refetchInbox == true) {
                  payloadToSend['air_do'] = data.refetchInbox;
                }
                if (data.redDotFriendsScreenLastTime != null) {
                  payloadToSend['afs_do'] = data.redDotFriendsScreenLastTime;
                }

                Object.keys(payloadToSend).map((r) => {
                  if (payloadToSend[r] != undefined) {
                    payloadToSend[r] = payloadToSend[r]?.toString();
                  }
                });

                // if (Object.keys(payloadToSend).length) {
                // payloadToSend = JSON.stringify(payloadToSend);
                // }

                if (eventData.notification_data) {
                  const parsed = JSON.parse(eventData.notification_data);
                  Object.keys(parsed).map((r) => {
                    payloadToSend[r] = parsed[r]?.toString();
                  });
                }

                const resp = await admin.messaging().send({
                  token: notificationData.fcm_token,
                  data: payloadToSend,
                  android: {
                    notification: {
                      title: eventData.title,
                      body: eventData.body,
                    },
                  },
                  apns: {
                    payload: {
                      aps: {
                        alert: {
                          title: eventData.title,
                          body: eventData.body,
                        },
                        sound: 'default',
                      },
                    },
                  },
                  notification: {
                    title: eventData.title,
                    body: eventData.body,
                  },
                });
                // console.log({ resp });
              });

              if (toContinue) {
                continue;
              }
            } catch (e) {
              // console.log({ eroror: e });
              await this.retrySameEvent(
                lastItem,
                30 * 60 * 1000,
                eventData,
                singleDataKey,
                lastItem,
                true,
              );
              continue;
            }
          } else {
            await this.retrySameEvent(
              lastItem,
              60 * 60 * 1000,
              eventData,
              singleDataKey,
              lastItem,
              true,
            );
            continue;
          }
        }

        await this.redisClient.zrem(this.appName, lastItem);
        await this.redisClient.del(singleDataKey);
      } else {
        await randomRangeSleep(5, 1);
      }
    }
  }

  async retrySameEvent(
    key: string,
    timeToAdd: number,
    eventData: {
      user_id: number;
      title: string;
      body: string;
      notification_data: string;
      notification_type: string;
      sendDuringGoldenTime: boolean;
      bypass_last_notification_send_duration: boolean;
      retries: number;
    },
    single_data_key: string,
    set_key: string,
    increase_retries = false,
  ) {
    if (eventData.retries > maxNotifRetries) {
      // delete key
      await this.redisClient.zrem(this.appName, set_key);
      await this.redisClient.del(single_data_key);
      return;
    }

    const data = [new Date().getTime() + timeToAdd, key];
    if (increase_retries) {
      eventData.retries += 1;
      await this.redisClient.set(single_data_key, JSON.stringify(eventData));
    }
    await this.redisClient.zadd(this.appName, ...data);
  }

  async getNotificationData(user_id: number): Promise<{
    currently_active: boolean;
    goldenTimeStampStart: Date;
    fcm_token: string;
  }> {
    const cacheTime = 16 * 60 * 1000;

    // turning off cache
    const currentGoldenTimeDataKey = `user_notif_data_${user_id}`;
    const cachedData = await this.redisClient.hgetall(currentGoldenTimeDataKey);
    let jsonData: {
      start_time: string;
      end_time: string;
      currently_active: boolean;
      fcm_token: string;
      checkNextGoldenTime: string;
    } | null = cachedData as any;

    if (!jsonData || !Object.keys(cachedData).length || true) {
      const data = (
        await this.dataSource.query(
          `
           select
              fh.fcm_token,
              gtd.start_timestamp,
              gtd.end_timestamp,
              now() - udd.last_active_time < interval '5 minutes' as is_active
            from
              fcm_handler fh
              inner join user_master um on um.id = fh.user_id and um.is_deactivated is not true and um.is_banned is not true
              left join user_detailed_data udd on udd.user_id = um.id
              left join LATERAL (
                select
                  gtd.start_timestamp,
                  gtd.end_timestamp
                from
                  golden_time_data gtd
                where
                  gtd.pn_id = um.phone_number_id
                  and gtd.day_of_the_week = $2
                  and (
                    (
                      gtd.start_timestamp > now()
                      and gtd.start_timestamp - now() < interval '30 minutes'
                    )
                    OR gtd.end_timestamp > now()
                  )
                limit
                  1
              ) as gtd on true
            where
              fh.user_id = $1
        `,
          [user_id, new Date().getDay()],
        )
      )[0];

      if (!data) {
        return null;
      }

      jsonData = {
        currently_active: data.is_active,
        end_time: data.end_timestamp,
        fcm_token: data.fcm_token,
        start_time: data.start_timestamp,
        checkNextGoldenTime: data.end_timestamp
          ? null
          : new Date(new Date().getTime() + 30 * 1000).toISOString(),
      };

      if (data.fcm_token) {
        await this.redisClient.hset(
          currentGoldenTimeDataKey,
          jsonData,
          async () => {
            await this.redisClient.expire(currentGoldenTimeDataKey, cacheTime);
          },
        );
      }
    }
    if (
      (jsonData.end_time && new Date(jsonData.end_time) > new Date()) ||
      (jsonData.checkNextGoldenTime &&
        new Date() < new Date(jsonData.checkNextGoldenTime))
    ) {
      const newTimeStamp = (
        await this.dataSource.query(
          `
      select
        gtd.start_timestamp,
        gtd.end_timestamp
      from
        golden_time_data gtd
        inner join user_master um on um.id = $1
      where
        gtd.pn_id = um.phone_number_id
        and gtd.day_of_the_week = $2
        and (
          (
            gtd.start_timestamp > now()
            and gtd.start_timestamp - now() < interval '24 hours'
          )
          OR gtd.end_timestamp > now()
        )
      limit
        1
        `,
          [user_id, new Date().getDay()],
        )
      )[0];

      if (!newTimeStamp) {
        jsonData.checkNextGoldenTime = new Date(
          new Date().getTime() + 24 * 60 * 60 * 100,
        ).toISOString();
        jsonData.start_time = null;
        jsonData.end_time = null;
      } else {
        const distanceFromNow =
          new Date(newTimeStamp.start_timestamp).getTime() -
          new Date().getTime();

        if (distanceFromNow > 30 * 60 * 1000) {
          jsonData.checkNextGoldenTime = new Date(
            new Date().getTime() +
              Math.max(distanceFromNow, distanceFromNow - 60 * 60 * 1000),
          ).toISOString();
          jsonData.start_time = null;
          jsonData.end_time = null;
        } else {
          jsonData.checkNextGoldenTime = null;
          jsonData.start_time = newTimeStamp.start_timestamp;
          jsonData.end_time = newTimeStamp.end_timestamp;
        }
      }

      await this.redisClient.hset(
        currentGoldenTimeDataKey,
        jsonData,
        async () => {
          await this.redisClient.expire(currentGoldenTimeDataKey, cacheTime);
        },
      );
    }

    const result: {
      currently_active: boolean;
      goldenTimeStampStart: Date;
      fcm_token: string;
    } = {
      currently_active:
        // @ts-ignore
        jsonData.currently_active == 'true' ||
        jsonData.currently_active == true,
      fcm_token: jsonData.fcm_token,
      goldenTimeStampStart: new Date(jsonData.start_time),
    };

    return result;
  }

  async getDataForAutoRefetchAndRedDots(
    user_id: number,
    getActivityRedDotData = false,
    removeTtls = true,
  ) {
    const result = {
      refetchInbox: undefined,
      refetchActivity: undefined,
      redDotFriendsScreen: undefined,
      redDotFriendsScreenLastTime: undefined,
    };

    const lastActivityInboxRefetchTime = removeTtls
      ? null
      : await this.redisClient.get(
          `last_activity_inbox_refetch_controller_5_seconds_${user_id}`,
        );

    if (!lastActivityInboxRefetchTime) {
      const lastActivityFetchTime2MinKey = `last_activity_refetch_controller_2_min_${user_id}`;
      const activityLastRefetchHandler = removeTtls
        ? null
        : await this.redisClient.get(lastActivityFetchTime2MinKey);
      if (!activityLastRefetchHandler) {
        let offScreenFetchTime = await this.lastActivityFetchTime(
          user_id,
          true,
          false,
        );
        if (!offScreenFetchTime) {
          const onScreenFetchTime = await this.lastActivityFetchTime(
            user_id,
            true,
            true,
          );
          if (onScreenFetchTime)
            await this.setLastActivityFetchTime(
              user_id,
              new Date(onScreenFetchTime),
              true,
              false,
            );

          offScreenFetchTime = onScreenFetchTime;
        }
        const count = await this.getNewActivityAndNotificationCount(
          user_id,
          offScreenFetchTime ? new Date(offScreenFetchTime).getTime() : 0,
        );

        result.refetchActivity = count > 0;
        await this.redisClient.setex(
          lastActivityFetchTime2MinKey + 1,
          '1',
          2 * 60,
        );
      }

      // inbox check
      let inboxFetchTimeOffScreen = await this.lastActivityFetchTime(
        user_id,
        false,
        false,
      );
      if (!inboxFetchTimeOffScreen) {
        const inboxFetchTimeOnScreen = await this.lastActivityFetchTime(
          user_id,
          false,
          true,
        );

        if (inboxFetchTimeOnScreen) {
          await this.setLastActivityFetchTime(
            user_id,
            new Date(inboxFetchTimeOffScreen),
            false,
            false,
          );
        }
        inboxFetchTimeOffScreen = inboxFetchTimeOnScreen;
      }

      // any inbox after this time
      const toReloadInbox = await this.getNewInboxBoolean(
        user_id,
        inboxFetchTimeOffScreen
          ? new Date(inboxFetchTimeOffScreen).getTime()
          : 0,
      );

      result.refetchInbox = toReloadInbox;
    }

    if (getActivityRedDotData) {
      const activityResult = await this.getAnyPendingRequestBooleanAndTime(
        user_id,
      );
      result.redDotFriendsScreen = activityResult.hasData;
      result.redDotFriendsScreenLastTime = activityResult.hasDataLastUpdtTime;
    }

    return result;
  }

  async lastActivityFetchTime(
    user_id: number,
    isActivity = true,
    onScreenFetch = true,
  ) {
    const key =
      (isActivity
        ? this.lastActivityFetchTimeKey
        : this.lastInboxFetchTimeKey) +
      user_id +
      onScreenFetch;
    let data = await this.redisClient.get(key);

    if (!data) {
      const qrData = (
        await this.dataSource.query(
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

      await this.redisClient.setex(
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
        ? this.lastActivityFetchTimeKey
        : this.lastInboxFetchTimeKey) +
      user_id +
      onScreenFetch;

    await this.redisClient.setex(key, time.toISOString(), oneDayMilis / 1000);

    if (onScreenFetch)
      await this.dataSource.query(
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
            id
          from
            user_master um
          where
            um.id = $1
        )
      `,
        [user_id, time],
      );
  }

  async getAnyPendingRequestBooleanAndTime(user_id: number) {
    const hasData = await this.esClient.search({
      index: ElasticSearchEnumValues.relations_idx,
      size: 1,
      query: {
        bool: {
          filter: [
            {
              term: {
                id: user_id,
              },
            },
            {
              nested: {
                path: 'friends',
                query: {
                  term: {
                    'friends.status': RelationsStatusEnum.pending,
                  },
                },
              },
            },
          ],
        },
      },
      _source: false,
    });

    let lastTime: Date = new Date(
      new Date().getTime() - 24 * 24 * 60 * 60 * 1000,
    );
    hasData.hits.hits[0]?._source?.['friends']?.map((r) => {
      lastTime =
        lastTime < new Date(r['last_updt_time'])
          ? new Date(r['last_updt_time'])
          : lastTime;
    });

    return {
      hasData: hasData.hits.hits.length > 0,
      hasDataLastUpdtTime: lastTime.toISOString(),
    };
  }

  async getNewInboxBoolean(user_id: number, afterTime: number) {
    const hasData = await this.esClient.search({
      index: ElasticSearchEnumValues.activity_idx,
      size: 1,
      body: {
        query: {
          bool: {
            must: [
              {
                terms: {
                  selected_user_id: [user_id],
                },
              },
              {
                range: {
                  selected_time: {
                    gt: afterTime,
                  },
                },
              },
            ],
          },
        },
      },
    });

    return hasData.hits.hits.length > 0;
  }

  async getNewActivityAndNotificationCount(
    user_id: number,
    last_fetch_time: number,
  ): Promise<number> {
    const friends = await this.getDirectRelations(user_id, [
      RelationsStatusEnum.approved,
    ]);

    const [activityCount, notificationCount] = await Promise.all([
      this.esClient.count({
        index: ElasticSearchEnumValues.activity_idx,
        body: {
          query: {
            bool: {
              must: [
                {
                  terms: {
                    selected_user_id: friends,
                  },
                },
                {
                  range: {
                    selected_time: {
                      gt: last_fetch_time,
                    },
                  },
                },
              ],
            },
          },
        },
      }),
      this.esClient.count({
        index: ElasticSearchEnumValues.notif_idx,
        body: {
          query: {
            bool: {
              must: [
                {
                  term: {
                    for_user_id: user_id,
                  },
                },
                {
                  range: {
                    creation_datetime: {
                      gt: last_fetch_time,
                    },
                  },
                },
              ],
            },
          },
        },
      }),
    ]);

    return activityCount.count + notificationCount.count;
  }

  async getDirectRelations(
    user_id: number,
    status: RelationsStatusEnum[],
    exclude_list = [] as number[],
    last_updt_time_order?: 'asc' | 'desc' | 'random',
    size = 15,
    lowPotentialUsers = [],
  ): Promise<number[]> {
    let mustNot = {};

    if (exclude_list.length) {
      mustNot['must_not'] = [
        {
          terms: {
            id: exclude_list,
          },
        },
      ];
    }

    const sort = { sort: [] };

    if (last_updt_time_order === 'random') {
      sort['sort'].push({
        _script: {
          type: 'number',
          script: {
            lang: 'painless',
            source: 'Math.random()',
          },
          order: 'asc',
        },
      });
    } else if (last_updt_time_order != null) {
      sort['sort'].push({
        'friends.last_updt_time': {
          order: last_updt_time_order,
        },
      });
    }

    const body = await this.esClient.search({
      index: ElasticSearchEnumValues.relations_idx,
      size: size,
      body: {
        query: {
          bool: {
            must: [
              { term: { id: user_id } },
              {
                nested: {
                  path: 'friends',
                  query: {
                    bool: {
                      must: [{ terms: { 'friends.status': status } }],
                    },
                  },
                  inner_hits: {
                    _source: ['friends.friend_id'],
                  },
                },
              },
            ],
            ...mustNot,
          },
        },
      },
      ...sort,
    });

    let friends =
      body?.hits?.hits[0]?.inner_hits?.friends?.hits?.hits.map(
        (r) => r?._source?.friend_id,
      ) || [];

    return friends;
  }
}

async function main() {
  try {
    await AppDataSource.initialize();
    console.log('Data Source has been initialized!');

    try {
      await redisClient.connect();
    } catch (e) {
      if (!e.message?.includes('Redis is already connecting/connected')) {
        throw e;
      }
    }
    try {
      const info = await esClient.info();
      console.log('Connected to Elasticsearch', info);
    } catch (e) {
      console.log({ e });
      console.log('failed to connect to es');
    }

    const app = new App(AppDataSource, redisClient, esClient);
    await app.start();
  } catch (error) {
    console.error('Error during initialization', error);
  } finally {
    await AppDataSource.destroy();
    await redisClient.disconnect();
    await esClient.close();
  }
}

async function generateProject() {
  const files = {
    'package.json': `
{
  "name": "bun-ts-template",
  "module": "main.ts",
  "type": "module",
  "scripts": {
    "start": "bun run main.ts",
    "dev": "bun --watch run main.ts"
  },
  "devDependencies": {
    "@types/node": "^latest",
    "@types/ioredis": "^latest",
    "bun-types": "latest"
  },
  "peerDependencies": {
    "typescript": "^5.0.0"
  },
  "dependencies": {
    "@elastic/elasticsearch": "^8.11.0",
    "pg": "^latest",
    "ioredis": "^latest",
    "typeorm": "^latest"
  }
}
`,
    'tsconfig.json': `
{
  "compilerOptions": {
    "module": "commonjs",
    "declaration": true,
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "target": "es2017",
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "incremental": true,
    "skipLibCheck": true,
    "strictNullChecks": false,
    "noImplicitAny": false,
    "strictBindCallApply": false,
    "forceConsistentCasingInFileNames": false,
    "noFallthroughCasesInSwitch": false
  }
}

`,
  };

  for (const [filename, content] of Object.entries(files)) {
    await writeFile(filename, content.trim());
    console.log(`Generated ${filename}`);
  }

  console.log('Project generation complete!');
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function unfoldAndRun() {
  const requiredFiles = ['package.json', 'tsconfig.json'];
  let needsUnfolding = false;

  for (const file of requiredFiles) {
    if (!(await fileExists(file))) {
      needsUnfolding = true;
      break;
    }
  }

  if (needsUnfolding) {
    console.log('Necessary files not found. Unfolding project structure...');
    await generateProject();
    console.log('Installing dependencies...');
    await execAsync('bun install');
  }

  console.log('Running main application...');
  await main();
}

unfoldAndRun().catch(console.error);
