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
import { BadRequestException } from '@nestjs/common';
import { globalAgent } from 'http';
import * as dotenv from 'dotenv';
import * as fs from 'fs';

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
}

enum UserLifeCycleEvents {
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
  currentPage: string;
  eventTIme: string;
  isAppInForeground: boolean;
  social_apps: string[];
  device_id?: string;
}

interface pollsNew {
  for_user_id: number;
}
interface CreateContactsInterface {
  for_user_id: number;
  contacts: any;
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
    : never;
};

class App {
  appName: string;
  mainForRedis: string;
  healthCheckLastTime: string;
  constructor(
    private dataSource: DataSource,
    private redisClient: Redis,
    private esClient: ElasticsearchClient,
  ) {}

  async pushEvent<K extends eventDataListenerNameEnum>(
    event_key: string,
    event_data_obj: EventDataMapping[K],
    event_name: K,
    score = new Date().getTime(),
  ) {
    if (event_name != 'device_local_events') {
      // console.log({ event_name });
    }
    const singleDataKey = event_name + event_key + 'data';

    const members = [
      !Number.isNaN(score) ? new Date().getTime() : score,
      event_key,
    ];
    await this.redisClient.set(singleDataKey, JSON.stringify(event_data_obj));
    await this.redisClient.zadd(event_name, ...members);
  }

  async start() {
    const set = eventDataListenerNameEnum.new_user_event;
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

  getPlusMinus1Grade(currGrade: string) {
    const institutionType = currGrade.includes('grade') ? 'school' : 'college';

    const allGrades = [];

    if (institutionType == 'school') {
      allGrades.push(
        ...[
          GradeStatusEnum.GRADE9,
          GradeStatusEnum.GRADE10,
          GradeStatusEnum.GRADE11,
          GradeStatusEnum.GRADE12,
        ],
      );
    } else {
      allGrades.push(
        ...[
          GradeStatusEnum.YEAR1,
          GradeStatusEnum.YEAR2,
          GradeStatusEnum.YEAR3,
          GradeStatusEnum.YEAR4,
        ],
      );
    }

    const allGradesDict = {};
    allGrades.map((r) => {
      allGradesDict[r] = 1;
    });

    // console.log({ allGrades }, { allGradesDict });

    const nearGrades = [
      currGrade,
      ...(measure[institutionType][currGrade] || []),
    ];

    // console.log({ nearGrades });

    const allOrderedGrades = nearGrades;

    nearGrades.map((r) => {
      if (!allGradesDict[r]) {
        allOrderedGrades.push(r);
      }
    });

    return { nearGrades, allOrderedGrades };
  }

  async pickedEvent() {
    let toRun = true;
    while (toRun) {
      await this.healthCheck();

      const lastItem = (
        await this.redisClient.zrange(
          this.appName,
          0,
          new Date().getTime() - 10,
          'BYSCORE',
        )
      )[0];

      if (lastItem) {
        // console.log({ lastItem });
        const singleDataKey = this.mainForRedis + lastItem + 'data';
        const eventData: {
          from_user_id: number;
          from_pn_id: number;
          from_grade: string;
          from_gender: number;
          institution_id: number;
          event_type: UserLifeCycleEvents;
        } = JSON.parse(await this.redisClient.get(singleDataKey));
        const allGrades = this.getPlusMinus1Grade(eventData.from_grade);

        // console.log({ eventData });

        let paramsn = 0;

        const paramsStr = [];
        const params = [];

        // console.log({ allGrades });

        if (eventData.event_type == UserLifeCycleEvents.new_user) {
          [1, 2, 3].map((categories_id) => {
            allGrades.nearGrades.map((grade) => {
              [GenderEnum.female, GenderEnum.male, GenderEnum.nonbinary].map(
                (gender) => {
                  paramsStr.push(
                    `($${++paramsn}::integer,$${++paramsn}::integer,$${++paramsn}::varchar,$${++paramsn}::integer)`,
                  );
                  params.push(
                    ...[categories_id, eventData.from_pn_id, grade, gender],
                  );
                },
              );
            });
          });
          await this.dataSource.transaction(async (qq) => {
            await qq.query(
              `
          with
          to_insert_data as (
            select
              dd.cat_id,
              dd.for_pn_id,
              dd.grade,
              dd.gender
            from
              (
                VALUES
                  ${paramsStr.join(',')} 
              ) as dd(cat_id, for_pn_id, grade, gender)
              left join user_preferred_categories upc on upc.main_category_id = dd.cat_id
              and upc.for_pn_id = dd.for_pn_id
            where
              upc.id is null
          )
        INSERT INTO
          user_preferred_categories(
            main_category_id,
            for_pn_id,
            from_grade,
            from_gender,
            choses,
            total_picked
          )
        select
          cat_id,
          for_pn_id,
          grade,
          gender,
          false,
            COALESCE(
            (select
                pntp.total_picked
              from
                phone_number_total_picked pntp
              where
                pntp.phone_number_id = for_pn_id
                and pntp.type=CONCAT(cat_id,null)
            )
            ,0)
        from
          to_insert_data
          ON CONFLICT (for_pn_id,from_grade,from_gender, main_category_id, choses) 
            WHERE sub_category_id IS NULL 
            DO NOTHING;
                  `,
              params,
            );
            const topThreeUsersIds = await this.getTopMutualsUsers(
              eventData.from_user_id,
              eventData.institution_id,
              allGrades.nearGrades,
              eventData.from_gender,
              5,
            );

            if (topThreeUsersIds?.user_ids?.length) {
              await this.createU2uEntriesBasedOnTopUsers(
                eventData.from_user_id,
                topThreeUsersIds.user_ids,
                topThreeUsersIds.userScoreDict,
                allGrades.nearGrades,
              );
              await this.redisClient.setex(
                `top_three_users_${eventData.from_user_id}`,
                24 * 60 * 60 * 1000,
                JSON.stringify(topThreeUsersIds),
              );
            }
            // update global es
            await this.esClient.updateByQuery({
              index: ElasticSearchEnumValues.global_scores_idx,
              script: {
                source:
                  'ctx._source.on_app_id = params.on_app_id;ctx._source.gi=params.gender',
                params: {
                  on_app_id: eventData.from_user_id,
                  gender: eventData.from_gender,
                },
              },
              query: {
                term: {
                  number_id: eventData.from_pn_id,
                },
              },
            });
            // update special user es
            await this.esClient.updateByQuery({
              index: ElasticSearchEnumValues.special_user_scores_idx,
              script: {
                source:
                  'ctx._source.on_app_id = params.on_app_id;ctx._source.gi=params.gender',
                params: {
                  on_app_id: eventData.from_user_id,
                  gender: eventData.from_gender,
                },
              },
              query: {
                term: {
                  number_id: eventData.from_pn_id,
                },
              },
            });
          });

          await this.pushEvent<eventDataListenerNameEnum.power_user_event>(
            `new_user_power_user_event_${
              eventData.from_user_id
            }_${Math.random()}`,
            {
              event_type: PowerUserEventTypes.product_purchased, // new user
              for_number_id: eventData.from_pn_id,
              invited_number_id: null,
            },
            eventDataListenerNameEnum.power_user_event,
            new Date().getTime(),
          );
        } else if (eventData.event_type == UserLifeCycleEvents.gender_change) {
          // update global es
          await this.esClient.updateByQuery({
            index: ElasticSearchEnumValues.global_scores_idx,
            script: {
              source: 'ctx._source.gender=params.gender',
              params: {
                gender: eventData.from_gender,
              },
            },
            query: {
              term: {
                number_id: eventData.from_pn_id,
              },
            },
          });
          // update special user es
          await this.esClient.updateByQuery({
            index: ElasticSearchEnumValues.special_user_scores_idx,
            script: {
              source: 'ctx._source.gender=params.gender',
              params: {
                gender: eventData.from_gender,
              },
            },
            query: {
              term: {
                number_id: eventData.from_pn_id,
              },
            },
          });
        } else {
          // reset phone number data
          const items = lastItem.split('_');
          const deleteToken = items[items.length - 1];
          const result = (
            await this.dataSource.query(
              `
            select
              um.id
            from
              user_master um
            where
              um.id = $1
              and um.delete_token = $2
            `,
              [eventData.from_user_id, deleteToken],
            )
          )[0]?.id;
          if (result.id) {
            await this.dataSource.query(
              `
              UPDATE
                phone_number
              set
                last_activity_fetch_time = null,
                last_inbox_fetch_time = null,
                last_delete_time = now(),
                unseen_inbox_count = 0,
                gradient_number = gradient_numbers_generator_random(),
                total_special_permanent_picked = Math.max(0, phone_number.total_special_permanent_picked -10)
              where
                id = $1
            `,
              [eventData.from_pn_id],
            );

            // update global es
            await this.esClient.updateByQuery({
              index: ElasticSearchEnumValues.global_scores_idx,
              script: {
                source:
                  'ctx._source.on_app_id = params.on_app_id;ctx._source.gender=null',
                params: {
                  on_app_id: null,
                },
              },
              query: {
                term: {
                  number_id: eventData.from_pn_id,
                },
              },
            });
            // update special user es
            await this.esClient.updateByQuery({
              index: ElasticSearchEnumValues.special_user_scores_idx,
              script: {
                source:
                  'ctx._source.on_app_id = params.on_app_id;ctx._source.gender=null',
                params: {
                  on_app_id: null,
                },
              },
              query: {
                term: {
                  number_id: eventData.from_pn_id,
                },
              },
            });

            await this.removeRelation(eventData.from_user_id);
          }
        }

        await this.redisClient.zrem(this.appName, lastItem);
        await this.redisClient.del(singleDataKey);
      } else {
        await randomRangeSleep(2, 1);
      }
    }
  }
  async removeRelation(user_id: number) {
    try {
      await this.esClient.updateByQuery({
        index: ElasticSearchEnumValues.relations_idx,
        body: {
          script: {
            source: `
              for (int i = 0; i < ctx._source.friends.size(); i++) {
                if (ctx._source.friends[i].friend_id == params.friendId) {
                  ctx._source.friends.remove(i);
                  break; // Exit loop after removing the element
                }
              }
            `,
            params: {
              friendId: user_id,
            },
          },
          query: {
            bool: {
              must: [
                {
                  nested: {
                    path: 'friend',
                    query: {
                      bool: {
                        must: [{ term: { 'friends.friend_id': user_id } }],
                      },
                    },
                  },
                },
              ],
            },
          },
        },
      });
    } catch (_) {}
  }

  exponentialNormalize(value: number, min: number, max: number, exp = 2) {
    let scaled = (value - min) / (max - min);

    let transformed = Math.pow(scaled, exp);

    return transformed;
  }

  calculatePercentage(
    maxValue = 25,
    min_value = 5,
    index: number,
    devider: number,
  ) {
    if (index < min_value) index = min_value;
    if (index > maxValue) index = maxValue;

    return this.exponentialNormalize(index / (maxValue / devider), 0, devider);
  }

  async createU2uEntriesBasedOnTopUsers(
    self_user_id: number,
    user_ids: number[],
    mutualsDict: {},
    nearGrades: string[],
  ) {
    if (!user_ids.length) {
      return;
    }

    let paramn = 1;
    const allEntries = await this.dataSource.query(
      `
         select
          u2u.user_1_id,
          u2u.to_pn_id,
          u2u.score,
          u2u.question_category_id,
          u2u.question_subcategory_id,
          qsc.val as sub_cat_val
        from
          user2_user_data u2u
          inner join question_category qc on qc.id = u2u.question_category_id
          and qc.val In ('general')
          inner join question_sub_category qsc on qsc.id = u2u.question_subcategory_id
          left join user_master um on um.phone_number_id=u2u.to_pn_id
          left join phase_of_life pol on pol.id=um.curr_pol_id 
          left join contact_book cb on cb.user_id=$1 and cb.phone_number_id=u2u.to_pn_id
          left join user2_user_data self_u2u on self_u2u.user_1_id=$1 and self_u2u.to_pn_id=u2u.to_pn_id
        where
          u2u.user_1_id In (${user_ids.map((r, idx) => `$${++paramn}`)})
          and u2u.inactive is not true
          and self_u2u.id is null
          and u2u.question_subcategory_id is not null
          and u2u.shared is not true
          and CASE WHEN um.id is not null and pol.grade_status IN (${nearGrades.map(
            (r) => `$${++paramn}`,
          )}) THEN true WHEN um.id is null and cb.id is not null then TRUE ELSE FALSE END
      `,
      [self_user_id, ...user_ids, ...nearGrades],
    );

    const userToScoreDict = {};

    const devider = 3;

    const perBlock = 100 / devider;

    const idToValMap = {};

    let maxMutuals = -Infinity;
    let minValue = Infinity;

    Object.keys(mutualsDict).map((r) => {
      maxMutuals = mutualsDict[r] > maxMutuals ? mutualsDict[r] : maxMutuals;
      minValue = mutualsDict[r] < minValue ? mutualsDict[r] : minValue;
    });

    allEntries.map((r) => {
      idToValMap[r.question_subcategory_id] = r.sub_cat_val;
      if (
        userToScoreDict[r.question_subcategory_id + '_____' + r.to_pn_id] ==
        null
      ) {
        userToScoreDict[r.question_subcategory_id + '_____' + r.to_pn_id] = 0;
      }
      let mutuals = Math.min(maxMutuals, mutualsDict[r.user_1_id]);
      mutuals = mutuals == 0 ? 1 : mutuals;
      const percentage = this.calculatePercentage(
        maxMutuals,
        minValue,
        mutuals,
        3,
      );

      userToScoreDict[r.question_subcategory_id + '_____' + r.to_pn_id] =
        Math.max(
          userToScoreDict[r.question_subcategory_id + '_____' + r.to_pn_id] ??
            0,
          Number((r.score * percentage).toFixed(2)),
        );
    });

    const paramsStr = [];
    const params = [];
    let paramsN = 0;

    const redisData = {};

    Object.keys(userToScoreDict).map((r) => {
      const subCatVal = self_user_id + idToValMap[r.split('_____')[0]];
      if (!redisData[subCatVal]) {
        redisData[subCatVal] = [];
      }
      redisData[subCatVal].push(...[userToScoreDict[r], r.split('_____')[1]]);

      paramsStr.push(
        `($${++paramsN}, $${++paramsN}, $${++paramsN}, $${++paramsN}, $${++paramsN}, $${++paramsN},true)`,
      );
      params.push(
        ...[
          self_user_id,
          r.split('_____')[1],
          Math.floor(userToScoreDict[r]),
          userToScoreDict[r],
          allEntries[0].question_category_id,
          r.split('_____')[0],
        ],
      );
    });

    if (paramsStr.length) {
      await this.dataSource.transaction(async (qq) => {
        await qq.query(
          `
          INSERT INTO
            user2_user_data(
              user_1_id,
              to_pn_id,
              count,
              score,
              question_category_id,
              question_subcategory_id,
              shared
            )
          VALUES
            ${paramsStr.join(',')}
          `,
          params,
        );

        let redisPromises = [];
        Object.keys(redisData).map((r) => {
          redisPromises.push(this.redisClient.zadd(r, redisData[r]));
        });

        await Promise.all(redisPromises);
      });
    }
  }

  async getTopMutualsUsers(
    user_id: number,
    institutionId: number,
    allGradeDistanceSorted: string[],
    fromGender: GenderEnum,
    size = 5,
  ) {
    const query = {
      index: ElasticSearchEnumValues.ci_idx,
      size: 0,
      query: {
        bool: {
          must: [
            {
              term: {
                from_user: user_id,
              },
            },
          ],
        },
      },
      aggs: {
        mutuals: {
          terms: {
            field: 'from_user',
            order: {
              _count: 'desc',
            },
            size: 1000,
          },
        },
      },
    };

    const topUsersContacts = await this.esClient.search(query);

    const userScoreDict = {};

    const gradeToScoreDict = {};

    const maxMultiply = allGradeDistanceSorted.length;

    const genderDecayScores = {};

    genderDecayScores[fromGender] = 1;

    switch (fromGender) {
      case GenderEnum.male:
        genderDecayScores[GenderEnum.female] = 0.75;
      case GenderEnum.female:
        genderDecayScores[GenderEnum.male] = 0.65;
      case GenderEnum.nonbinary:
        genderDecayScores[GenderEnum.female] = 0.5;
        genderDecayScores[GenderEnum.male] = 0.5;
    }

    allGradeDistanceSorted.map((r, idx) => {
      gradeToScoreDict[r] = 1 + Math.max(0, maxMultiply - 0.5 * (idx + 1));
    });

    topUsersContacts.aggregations['mutuals']['buckets'].map((r) => {
      if (r.key != user_id) userScoreDict[r.key] = r.doc_count;
    });

    // 0 to 25 (devided in 5 mutuals batch) 0 to 100

    const otherQuery = {
      index: ElasticSearchEnumValues.user_idx,
      size: size,
      _source: ['id'],
      query: {
        function_score: {
          query: {
            bool: {
              must: [
                {
                  terms: {
                    id: Object.keys(userScoreDict),
                  },
                },
                {
                  term: {
                    insti_id: institutionId,
                  },
                },
              ],
            },
          },
          functions: [
            {
              script_score: {
                script: {
                  source: `
                      double score = 1.0;
                      if (params.userScoreDict.containsKey(doc['id'].value)) {
                          score = params.userScoreDict[doc['id'].value];
                          if (params.gradeToScoreDict.containsKey(doc['grade'].value)) {
                              score *= params.gradeToScoreDict[doc['grade'].value];
                          }
                      }
                      if(params.genderDecayScores.containsKey(doc['gender'].value)){
                        score *= params.genderDecayScores[doc['gender'].value]
                      }else{
                        score *= 0.5
                      }
                      return score;
                    `,
                  params: {
                    userScoreDict,
                    gradeToScoreDict,
                    genderDecayScores,
                  },
                },
              },
            },
          ],
          boost_mode: 'replace',
        },
      },
      sort: [
        {
          _score: {
            order: 'desc',
          },
        },
      ],
    };

    const result = await this.esClient.search(otherQuery);

    let user_ids = [];
    const newUserScoreDict = {};
    result.hits.hits.map((r) => {
      user_ids.push(r._source['id']);
      newUserScoreDict[r._source['id']] = r._score;
    });
    user_ids = user_ids.slice(0, 4);
    return { user_ids, userScoreDict: newUserScoreDict };
  }
  getProductBoostEndTime(product: string, time?: string) {
    if (time) {
      return time;
    }
    switch (product) {
      case 'reveal':
        return new Date(new Date().getTime() + 3 * 60 * 60 * 1000).getTime();
      case 'hint':
        return new Date(new Date().getTime() + 60 * 60 * 1000).getTime();

      default:
        return null;
    }
  }

  async hasExpired(str, secondsData: number) {
    const currDate = this.safeNewDate(str);
    if (!currDate) {
      return null;
    }

    return currDate.getTime() < new Date().getTime() / 1000 + secondsData;
  }

  safeNewDate(str?: any) {
    if (!str) {
      return null;
    }
    new Date(str);
  }

  async getNextEvent(currEvent: number) {
    return currEvent <= 1 ? currEvent : currEvent - 1;
  }

  async personalizedData(user_id: number, subtype: string, number_ids: any[]) {
    const toGetidFor = {};
    number_ids.map((r) => {
      toGetidFor[r] = 1;
    });
    const key = user_id + subtype;

    const data = await this.redisClient.zrange(key, 0, -1, 'WITHSCORES');

    const scores_dict = {};
    for (let i = 0; i < data.length; i += 2) {
      const number_id = data[i];
      if (toGetidFor[number_id]) {
        scores_dict[number_id] = data[i + 1];
      }
    }

    return scores_dict;
  }

  async getGlobaldata(keys: string[], number_ids: any[]) {
    const scores_data = {};

    const esResult = await this.esClient.search({
      size: number_ids.length,
      index: ElasticSearchEnumValues.global_scores_idx,
      _source: ['number_id', 'count'],
      query: {
        bool: {
          must: [
            {
              terms: {
                category: keys,
              },
            },
            {
              terms: {
                number_id: number_ids,
              },
            },
          ],
        },
      },
      sort: [
        {
          _script: {
            type: 'number',
            script: {
              lang: 'painless',
              source: `
                          Map priorityMap = params.keys;
                          return priorityMap.containsKey(doc['category'].value);
                        `,
              params: {
                keys: (() => {
                  const dict = {};
                  keys.forEach(
                    (item, idx) => (dict[item] = (keys.length - idx) * 100),
                  );
                  return dict;
                })(),
              },
            },
            order: 'desc',
          },
        },
      ],
    });

    esResult.hits.hits.map((r) => {
      scores_data[r._source['number_id']] = r._source['score'];
    });
  }

  createDistanceKey(
    user: { insti_id: any; grade_status: any; gender: any; insti_type: any },
    question_subtype,
  ) {
    const keys = [];
    const defKey = [
      user.insti_id,
      question_subtype,
      user.grade_status,
      user.gender,
    ].join('_');

    keys.push(defKey);

    const genders = [GenderEnum.female, GenderEnum.male];

    // TODO: similar categories extenstions too
    ['grade', 'gender'].map((r) => {
      if (r == 'gender') {
        genders.map((r) => {
          const fKey = [user.insti_id, question_subtype];
          if (r != user.gender) {
            fKey.push(user.grade_status, r);
            keys.push(fKey.join('_'));
          }
        });
      } else {
        measure[user.insti_type]?.[user.grade_status].map((r) => {
          const fKey = [user.insti_id, question_subtype, r];

          keys.push([...fKey, user.gender].join('_'));
          genders.map((gen) => {
            if (gen != user.gender) {
              keys.push([...fKey, gen].join('_'));
            }
          });
        });
      }
    });

    return keys;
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
    console.log('Connected to Redis');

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
