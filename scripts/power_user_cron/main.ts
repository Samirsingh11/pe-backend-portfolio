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

// TODO add notification (becase we are boosting)

initializeConfig();
async function initializeConfig() {
  const envConfig = dotenv.parse(fs.readFileSync('.env'));

  for (const key in envConfig) {
    process.env[key] = envConfig[key];
  }
}

const tempChanceRotationTime = 6 * 60 * 60 * 1000;

const execAsync = promisify(exec);

export const randomRangeSleep = async (max: number, min: number) => {
  return await new Promise<void>((resolve, reject) => {
    setInterval(() => {
      resolve();
    }, Math.floor(Math.random() * (max - min + 1) + min) * 1000);
  });
};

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

interface powerUserInterface {
  for_pn_id: number;
  user_id?: number;
  features: { name: string; count: number; expire: string }[];
  total_invites?: number;
  total_invited?: number;
  creation_datetime: string;
  institution_id: string;
  golden_time_start: string;
  golden_time_end: string;
  next_golden_time_in: string;
  data: powerUserSingleInterfaceData[];
}
interface powerUserSingleInterfaceData {
  chances?: number;
  from_grade?: string;
  from_gender?: string;
  main_category_id: number;
  sub_category_id?: number;
  last_choosen_time?: string;
  has_invited: number;
  has_been_invited: number;
  cat_val: string;
  sub_cat_val?: string;
}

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

const productData = {
  premium: {
    endBoostAfter: 0.71,
    normal: {
      type: 1,
      chances: 7,
      interval: 60 * 60 * 1000,
      interval_reactivation_percentage_start: 90,
      untill: null,
    },
    endBoost: {
      type: 2,
      chances: 15,
      interval: 20 * 60 * 1000,
      interval_reactivation_percentage_start: 90,
      untill: null,
    },
    expired: {
      type: 3,
      chances: 25,
      interval: 60 * 60 * 1000,
      interval_reactivation_percentage_start: 90,
      untill: 2 * 24 * 60 * 60 * 1000,
    },
  },
  reveal: {
    endBoostAfter: 0.31,
    normal: {
      type: 1,
      chances: 2,
      interval: 60 * 60 * 1000,
      interval_reactivation_percentage_start: 90,
      untill: null,
    },
    endBoost: {
      type: 2,
      chances: 5,
      interval: 60 * 60 * 1000,
      interval_reactivation_percentage_start: 90,
      untill: null,
    },
    expired: {
      type: 3,
      chances: 7,
      interval: 60 * 60 * 1000,
      interval_reactivation_percentage_start: 90,
      untill: 24 * 60 * 60 * 1000,
    },
  },
  hint: {
    endBoostAfter: 0.71,
    normal: {
      type: 1,
      chances: 2,
      interval: 60 * 60 * 1000,
      interval_reactivation_percentage_start: 90,
      untill: null,
    },
    endBoost: {
      type: 2,
      chances: 3,
      interval: 60 * 60 * 1000,
      interval_reactivation_percentage_start: 90,
      untill: null,
    },
    expired: {
      type: 3,
      chances: 3,
      interval: 60 * 60 * 1000,
      interval_reactivation_percentage_start: 90,
      untill: 2 * 60 * 60 * 1000,
    },
  },
};

const userBoostSettings = {
  productExpired: {
    type: 1,
    chances: 96,
    interval: 45 * 60 * 1000,
    interval_reactivation_percentage_start: 80,
    untill: 2 * 60 * 60 * 1000,
  },
  productWeekendUser: {
    type: 1,
    chances: 10,
    interval: 15 * 60 * 1000,
    interval_reactivation_percentage_start: 80,
    untill: null,
  },
  productUser: {
    type: 3,
    chances: 7,
    interval: 60 * 60 * 1000,
    interval_reactivation_percentage_start: 90,
    untill: null,
  },
  JustTurnedOff: {
    type: 4,
    chances: 5,
    interval: 10 * 60 * 1000,
    interval_reactivation_percentage_start: 70,
    untill: 15 * 60 * 1000,
  },
  GoldenTimeReactivation: {
    type: 5,
    chances: 12,
    interval: 5 * 60 * 1000,
    interval_reactivation_percentage_start: 60,
    untill: null,
  },
  HasBeenInvited: {
    type: 6,
    chances: 2,
    interval: 10 * 60 * 1000 + 10,
    interval_reactivation_percentage_start: 70,
    untill: null,
  },
  HasInvited: {
    type: 7,
    chances: 1,
    interval: 3 * 60 * 60 * 1000 + 20,
    interval_reactivation_percentage_start: 90,
    untill: null,
  },
  NewUser: {
    type: 8,
    chances: 10,
    interval: 3 * 60 * 60 * 1000,
    interval_reactivation_percentage_start: 90,
    untill: 24 * 60 * 60 * 1000,
  },
};

const userBoostSettingsTypeMap = {
  '1': {
    type: 1,
    chances: 10,
    interval: 900000,
    interval_reactivation_percentage_start: 80,
    untill: null,
  },
  '3': {
    type: 3,
    chances: 7,
    interval: 3600000,
    interval_reactivation_percentage_start: 90,
    untill: null,
  },
  '4': {
    type: 4,
    chances: 5,
    interval: 600000,
    interval_reactivation_percentage_start: 70,
    untill: 900000,
  },
  '5': {
    type: 5,
    chances: 12,
    interval: 300000,
    interval_reactivation_percentage_start: 60,
    untill: null,
  },
  '6': {
    type: 6,
    chances: 2,
    interval: 600010,
    interval_reactivation_percentage_start: 70,
    untill: null,
  },
  '7': {
    type: 7,
    chances: 1,
    interval: 10800020,
    interval_reactivation_percentage_start: 90,
    untill: null,
  },
  '8': {
    type: 8,
    chances: 10,
    interval: 10800000,
    interval_reactivation_percentage_start: 90,
    untill: 86400000,
  },
};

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

class App {
  appName: string;
  mainForRedis: string;
  healthCheckLastTime: string;
  lastCategoriesRefresh: string;
  categories: {};
  constructor(
    private dataSource: DataSource,
    private redisClient: Redis,
    private esClient: ElasticsearchClient,
  ) {}

  async start() {
    // no set for it
    const set = 'power_user_cron';
    const randomSufffix = Math.random();
    this.appName = set + randomSufffix;
    this.mainForRedis = set;

    console.log(`Application starting ${this.appName}...`);
    await this.powerUserCron();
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

  async refreshAllCategories() {
    if (
      this.lastCategoriesRefresh != null &&
      new Date().getTime() - new Date(this.lastCategoriesRefresh).getTime() <
        60 * 1000
    ) {
      return;
    }

    this.categories = {};
    this.lastCategoriesRefresh = new Date().toISOString();

    const data = await this.dataSource.query(`
        select * from question_category;
      `);

    data.map((r) => {
      this.categories[r.id] = r.val;
    });
  }

  async powerUserCron() {
    let lastRunTime: Date = null;
    let toRun = true;

    const interval = 60 * 1000;

    while (toRun) {
      lastRunTime = new Date();
      await this.healthCheck();
      await this.refreshAllCategories();

      // number_id;
      // category;
      // last_choosen_time;
      // product_chance_interval;
      // total_chances_limit;
      // user_types: [];
      // total_picked;
      // last_temp_chances_update_at;
      // remove_key_at;

      const prevUsers = await this.esClient.search({
        size: 10000,
        query: {
          bool: {
            must: [
              {
                bool: {
                  should: [
                    {
                      range: {
                        last_temp_chances_update_at: {
                          lt: 'now-30m/m',
                        },
                      },
                    },
                    {
                      range: {
                        remove_key_at: {
                          lt: 'now-30m/m',
                        },
                      },
                    },
                  ],
                },
              },
              {
                script: {
                  script: {
                    source:
                      "doc['total_picked'].value >= doc['total_chances_limit'].value",
                    lang: 'painless',
                  },
                },
              },
            ],
          },
        },
      });

      const numberIdToCategoryDict = {};
      prevUsers.hits.hits.map((r) => {
        if (!numberIdToCategoryDict[r._source['number_id']]) {
          numberIdToCategoryDict[r._source['number_id']] = {};
        }
        numberIdToCategoryDict[r._source['number_id']][r._source['category']] =
          // @ts-ignore
          r._source.id;
      });
      const prevData = {};
      prevUsers.hits.hits.map((r) => {
        prevData[r._source['number_id']] = r._source;
      });

      const numberIdToCategory = {};

      // console.log({ prevData });
      const powerUsersData = await this.getPowerUserData(
        Object.keys(prevData).map((r) => +r),
      );

      // console.log({ powerUsersData });

      const ids = Object.keys(powerUsersData).map((r) => +r);

      const emptyDoneFor = {};

      const esBulkOperations = [];

      for (let i = 0; i < ids.length; i++) {
        const data = powerUsersData[ids[i]];

        for (let j = 0; j < data.data.length; j++) {
          const singleData = data.data[j];

          // console.log({ singleData });

          const {
            chances,
            productLeastInterval,
            types,
            rotating_chances,
            remove_until_timestamp_epoch,
          } = await this.totalChancesAndProductLeastIntervalCalculator(
            data.for_pn_id,
            {
              cat_id: singleData.main_category_id,
              gender: singleData.from_gender,
              grade: singleData.from_grade,
              sub_cat_id: singleData.sub_category_id,
            },
            data,
          );

          if (!singleData.sub_cat_val) {
            if (emptyDoneFor[data.for_pn_id] || !data.institution_id) {
              continue;
            }
            emptyDoneFor[data.for_pn_id] = true;
          }

          const categoryKeys = [
            data.institution_id,
            singleData.sub_cat_val,
            singleData.from_grade,
            singleData.from_gender,
          ];
          const category = categoryKeys.filter((r) => r != null).join('_');

          let totalPicked =
            singleData.chances != null
              ? Math.max(chances, singleData.chances)
              : 0;

          // rotate total picked
          if (
            prevData[data.for_pn_id]?.last_temp_chances_update_at &&
            new Date(prevData[data.for_pn_id]?.last_temp_chances_update_at) <
              new Date(new Date().getTime() - tempChanceRotationTime)
          ) {
            totalPicked -= Math.min(
              0,
              totalPicked - (chances - rotating_chances),
            );
          }
          const main_key = data.for_pn_id + (singleData.sub_cat_val ?? '');

          // console.log({ main_key });

          // console.log({ totalPicked, chances });

          delete numberIdToCategory[data.for_pn_id][category];

          if (totalPicked > chances) {
            esBulkOperations.push({
              update: {
                _index: ElasticSearchEnumValues.special_user_scores_idx,
                _id: main_key,
              },
              script: {
                source: `
                  ctx._source.['product_chance_interval'] = params.product_chance_interval;
                  ctx._source.['total_chances_limit'] = params.total_chances_limit;
                  ctx._source.['user_types'] = params.user_types;
                  ctx._source.['remove_key_at'] = params.remove_key_at;
                  ctx._source.['last_temp_chances_update_at'] = params.last_temp_chances_update_at
              `,
                params: {
                  product_chance_interval: productLeastInterval,
                  total_chances_limit: chances,
                  user_types: types,
                  remove_key_at:
                    emptyDoneFor[data.for_pn_id] == true
                      ? new Date().getTime() + 2 * 24 * 60 * 60 * 1000
                      : remove_until_timestamp_epoch,
                  last_temp_chances_update_at:
                    prevData[data.for_pn_id]?.last_temp_chances_update_at &&
                    new Date(
                      prevData[data.for_pn_id]?.last_temp_chances_update_at,
                    ) > new Date(new Date().getTime() - tempChanceRotationTime)
                      ? new Date()
                      : prevData[data.for_pn_id]?.last_temp_chances_update_at,
                },
              },
              upsert: {
                number_id: data.for_pn_id,
                last_picked_time: null,
                on_app_id: prevData[data.for_pn_id]?.on_app_id || data.user_id,
                category: category,
                last_choosen_time: null,
                product_chance_interval: productLeastInterval,
                total_chances_limit: chances,
                user_types: types,
                total_picked: Math.max(chances, singleData.chances) ?? 0,
                last_temp_chances_update_at: new Date().getTime(),
                remove_key_at: remove_until_timestamp_epoch,
              },
            });

            if (!emptyDoneFor[data.for_pn_id]) {
              emptyDoneFor[data.for_pn_id] = true;
              const categoryKeys = [
                data.institution_id,
                singleData.from_grade,
                singleData.from_gender,
              ];
              const category = categoryKeys.filter((r) => r != null).join('_');
              esBulkOperations.push({
                update: {
                  _index: ElasticSearchEnumValues.special_user_scores_idx,
                  _id: main_key,
                },
                script: {
                  source: `
                    ctx._source.['product_chance_interval'] = params.product_chance_interval;
                    ctx._source.['total_chances_limit'] = params.total_chances_limit;
                    ctx._source.['user_types'] = params.user_types;
                    ctx._source.['remove_key_at'] = params.remove_key_at;
                `,
                  params: {
                    product_chance_interval: productLeastInterval,
                    total_chances_limit: chances,
                    user_types: types,
                    remove_key_at:
                      emptyDoneFor[data.for_pn_id] == true
                        ? new Date().getTime() + 2 * 24 * 60 * 60 * 1000
                        : remove_until_timestamp_epoch,
                  },
                },
                upsert: {
                  number_id: data.for_pn_id,
                  on_app_id:
                    prevData[data.for_pn_id]?.on_app_id || data.user_id,
                  last_picked_time: null,
                  category: category,
                  last_choosen_time: null,
                  product_chance_interval: productLeastInterval,
                  total_chances_limit: chances,
                  user_types: types,
                  total_picked: Math.max(chances, singleData.chances) ?? 0,
                  last_temp_chances_update_at: new Date().getTime(),
                  remove_key_at: remove_until_timestamp_epoch,
                },
                doc_as_upsert: true,
              });
            }
          } else {
            if (
              !(types.includes(1) || types.includes(2) || types.includes(3))
            ) {
              esBulkOperations.push({
                delete: {
                  _index: ElasticSearchEnumValues.special_user_scores_idx,
                  _id: main_key,
                },
              });
            }
          }
        }

        const pendingKeys = Object.keys(numberIdToCategory[data.for_pn_id]);
        console.log({ pendingKeys });
        for (let j = 0; j < pendingKeys.length; j++) {
          const key = pendingKeys[i];
          Object.keys(numberIdToCategory[key]).map((r) => {
            esBulkOperations.push({
              delete: {
                _index: ElasticSearchEnumValues.special_user_scores_idx,
                _id: numberIdToCategory[key][r],
              },
            });
          });
        }
      }

      if (esBulkOperations?.length) {
        await this.esClient.bulk({ body: esBulkOperations }, { ignore: [404] });
      }

      const secondsToWait =
        (interval - (new Date().getTime() - lastRunTime.getTime())) / 1000;
      await randomRangeSleep(secondsToWait, secondsToWait);
    }
  }

  //   async pickedEvent() {
  //     let lastRunTime: Date = null;
  //     let toRun = true;
  //     const interval = 60 * 60 * 1000;
  //     while (toRun) {
  //       // 3 chances per invite recieved
  //       // per invite done chance
  //       // remove is_premium_removed_time > a week
  //       // update golden hours users
  //       lastRunTime = new Date();
  //       await this.healthCheck();

  //       //       "number_id":,
  //       //       "category":"schoolId_questionType_grade_gender", // random boost
  //       //       last_choosen_time:,
  //       //       is_premium:true,
  //       //       is_premium_week_end_time:Date,
  //       //       is_premium_removed_time:true,
  //       // reactivate_golden_time_start
  //       // reactivate_golden_time_end
  //       //       has_invited:numeric,
  //       //       has_been_invited:numeric,
  //       //       total_choosen:4,

  //       // fetch all the user whoes reactivation is within one hour
  //       const prevUsers = await this.esClient.search({
  //         size: 10000,
  //         query: {
  //           bool: {
  //             should: [
  //               {
  //                 exists: {
  //                   field: 'reactivate_golden_time_start',
  //                 },
  //               },
  //               {
  //                 range: {
  //                   reactivate_golden_time_end: {
  //                     lt: 'now+5m/m',
  //                   },
  //                 },
  //               },
  //               {
  //                 range: {
  //                   reactivate_product_max_time: {
  //                     lt: 'now-30m/m',
  //                   },
  //                 },
  //               },
  //               {
  //                 range: {
  //                   remove_key: {
  //                     lt: 'now-30m/m',
  //                   },
  //                 },
  //               },
  //             ],
  //           },
  //         },
  //       });

  //       const prevData = {};
  //       prevUsers.hits.hits.map((r) => {
  //         prevData[r._source['number_id']] = r._source;
  //       });

  //       const users = await this.dataSource.query(`
  //  select
  //   DISTINCT ON (pn_id) gtd.pn_id,
  //   gtd.start_timestamp,
  //   gtd.end_timestamp,
  //   upc_data.main_category_id,
  //   upc_data.sub_category_id,
  //   upc_data.from_grade,
  //   upc_data.institution_id,
  //   upc_data.from_gender,
  //   upc_data.sub_cat,
  //   upc_data.insti_type,
  //   upc_data.product_expiry_time,
  //   upc_data.has_product,
  //   upc_data.usr_invite_count,
  //   upc_data.feature_name,
  //   upc_data.number_invite_count
  // from
  //   golden_time_data gtd
  //   left join LATERAL (
  //     SELECT
  //       upc.main_category_id,
  //       upc.sub_category_id,
  //       upc.score,
  //       upc.from_grade,
  //       pol.institution_id,
  //       upc.from_gender,
  //       um.invite_count as usr_invite_count,
  //       pnr.invite_count as number_invite_count,
  //       ii.type as insti_type,
  //       qsc.val as sub_cat,
  //       CASE
  //         WHEN product_data_sub.count > 0
  //         OR product_data_sub.expiry_time > now() THEN TRUE
  //         ELSE FALSE
  //       END as has_product,
  //       product_data_sub.expiry_time as product_expiry_time,
  //       product_data_sub.feature_name
  //     FROM
  //       user_preferred_categories upc
  //       inner join question_sub_category qsc on qsc.id = upc.sub_category_id
  //       inner join phone_number pnr on pnr.id = upc.for_pn_id
  //       left join user_master um on um.phone_number_id = upc.for_pn_id
  //       left join user_product_relation upr on upr.user_id = um.id
  //       and upr.feature_id = 15
  //       left join lateral (
  //         select
  //           upr.count,
  //           upr.expiry_time,
  //           ff.feature_name
  //         from
  //           user_product_relation upr
  //           left join feature ff on ff.id = upr.feature_id
  //         where
  //           upr.user_id = um.id
  //           and (
  //             upr.count > 0
  //             OR upr.expiry_time > now()
  //           )
  //         order by
  //           CASE
  //             WHEN ff.feature_name = 'premium' THEN 30
  //             WHEN ff.feature_name = 'reveal' THEN 20
  //             WHEN ff.feature_name = 'hint' THEN 10
  //             ELSE 1
  //           END desc
  //         limit
  //           1
  //       ) as product_data_sub on true
  //       left join phase_of_life pol on pol.id = um.curr_pol_id
  //       left join institution ii on ii.id = pol.institution_id
  //     WHERE
  //       upc.for_pn_id = gtd.pn_id
  //       and upc.inactive is not true
  //   ) as upc_data on true
  // where
  //   (now() - gtd.start_timestamp < interval '1.2 hours')
  //   OR (gtd.end_timestamp > now() + interval '5 minutes')
  // order by
  //   pn_id,
  //   CASE
  //     WHEN gtd.day_of_the_week = '4' THEN 10
  //     else 5
  //   end desc
  //         `);

  //       const emptySet = {};
  //       const hasInputEmpty = {};

  //       const bulkOperations = [];
  //       users.map((r) => {
  //         const keys =
  //           r.institution_id && r.sub_cat
  //             ? this.createDistanceKey(
  //                 {
  //                   gender: r.from_gender,
  //                   grade_status: r.from_grade,
  //                   insti_id: r.institution_id,
  //                   insti_type: r.insti_type,
  //                 },
  //                 r.sub_cat,
  //               )
  //             : null;

  //         // {
  //         //   range: {
  //         //     reactivate_golden_time_end: {
  //         //       lt: 'now+5m/m',
  //         //     },
  //         //   },
  //         // },
  //         // {
  //         //   range: {
  //         //     reactivate_product_max_time: {
  //         //       lt: 'now-30m/m',
  //         //     },
  //         //   },
  //         // },
  //         // {
  //         //   range: {
  //         //     remove_key: {
  //         //       lt: 'now-30m/m',
  //         //     },
  //         //   },
  //         // },
  //         // },

  //         const hasExpired =
  //           this.hasExpired(r.reactivate_golden_time_end, 5 * 60 * 1000) ??
  //           this.hasExpired(r.reactivate_product_max_time, -(30 * 60 * 1000)) ??
  //           this.hasExpired(r.remove_key, -(30 * 60 * 1000));

  //         if (prevData[r.pn_id]) {
  //           // check to delete or not
  //           // else update

  //           const canDelete =
  //             (hasExpired ?? true) &&
  //             (!prevData[r.pn_id].product_end_time
  //               ? true
  //               : this.safeNewDate(prevData[r.pn_id].product_end_time) >
  //                   new Date() || !prevData[r.pn_id].reactivate_product_max_time
  //               ? true
  //               : this.safeNewDate(
  //                   prevData[r.pn_id].reactivate_product_max_time,
  //                 ) > new Date()) &&
  //             (prevData[r.pn_id].has_invited ?? 0) +
  //               (prevData[r.pn_id].has_been_invited ?? 0) <=
  //               (prevData[r.pn_id].total_premium_picked ?? 0) +
  //                 (prevData[r.pn_id].reduce_score ?? 0) +
  //                 (prevData[r.pn_id].total_picked ?? 0);

  //           // TODO: reset pending
  //           if (!canDelete) {
  //             delete prevData[r.pn_id];
  //             const prevDataSingle = prevData[r.pn_id];
  //             bulkOperations.push({
  //               update: {
  //                 _index: ElasticSearchEnumValues.special_user_scores_idx,
  //                 _id: prevDataSingle.id,
  //               },
  //               script: {
  //                 source: `
  //             ctx._source.reactivate_golden_time_start = params.reactivate_golden_time_start;
  //             ctx._source.reactivate_golden_time_end = params.reactivate_golden_time_end;
  //             ctx._source.reactivate_product_max_time = params.reactivate_product_max_time;
  //                 `,
  //                 params: {
  //                   reactivate_golden_time_start: this.hasExpired(
  //                     prevDataSingle.reactivate_golden_time_end,
  //                     5 * 60 * 1000,
  //                   )
  //                     ? null
  //                     : prevDataSingle.reactivate_golden_time_start,
  //                   reactivate_golden_time_end: this.hasExpired(
  //                     prevDataSingle.reactivate_golden_time_end,
  //                     5 * 60 * 1000,
  //                   )
  //                     ? null
  //                     : prevDataSingle.reactivate_golden_time_end,
  //                   reactivate_product_max_time: this.hasExpired(
  //                     prevDataSingle.reactivate_product_max_time,
  //                     -(30 * 60 * 1000),
  //                   )
  //                     ? null
  //                     : prevDataSingle.reactivate_product_max_time,
  //                 },
  //               },
  //             });
  //           }
  //         }

  //         if (!prevData[r.pn_id]) {
  //           let skip = false;
  //           if (!keys) {
  //             if (emptySet[r.pn_id]) {
  //               skip = true;
  //             }
  //             emptySet[r.pn_id] = true;
  //           }
  //           if (!skip) {
  //             bulkOperations.push({
  //               update: {
  //                 _index: ElasticSearchEnumValues.special_user_scores_idx,
  //                 _id: keys ? r.pn_id + keys[0] : r.pn_id,
  //               },
  //               script: {
  //                 source: `
  //                   ctx._source.reactivate_golden_time_start=params.reactivate_golden_time_start;
  //                   ctx._source.reactivate_golden_time_end = params.reactivate_golden_time_end;
  //                 `,
  //                 params: {
  //                   reactivate_golden_time_start: new Date(r.start_timestamp),
  //                   reactivate_golden_time_end: new Date(r.end_timestamp),
  //                 },
  //               },
  //               upsert: {
  //                 number_id: r.pn_id,
  //                 category: keys?.[0],
  //                 last_choosen_time: null,
  //                 main_product_type: r.feature_name,
  //                 product_end_time: this.getProductBoostEndTime(
  //                   r.feature_name,
  //                   r.product_expiry_time,
  //                 ),
  //                 reactivate_product_max_time: null,
  //                 reactivate_golden_time_start: new Date(
  //                   r.start_timestamp,
  //                 ).getTime(),
  //                 reactivate_golden_time_end: new Date(r.end_timestamp).getTime(),
  //                 has_invited: r.usr_invite_count,
  //                 has_been_invited: r.number_invite_count,
  //                 total_premium_picked: 0,
  //                 reduce_score: 0,
  //                 total_picked: 0,
  //                 remove_key: null,
  //               },
  //               doc_as_upsert: true,
  //             });
  //           }
  //           if (keys && !hasInputEmpty[r.pn_id]) {
  //             hasInputEmpty[r.pn_id] = 1;
  //             bulkOperations.push({
  //               update: {
  //                 _index: ElasticSearchEnumValues.special_user_scores_idx,
  //                 _id: r.pn_id,
  //               },
  //               script: {
  //                 source: `
  //                   ctx._source.reactivate_golden_time_start=params.reactivate_golden_time_start;
  //                   ctx._source.reactivate_golden_time_end = params.reactivate_golden_time_end;
  //                 `,
  //                 params: {
  //                   reactivate_golden_time_start: new Date(r.start_timestamp),
  //                   reactivate_golden_time_end: new Date(r.end_timestamp),
  //                 },
  //               },
  //               upsert: {
  //                 number_id: r.pn_id,
  //                 category: null,
  //                 last_choosen_time: null,
  //                 main_product_type: r.feature_name,
  //                 product_end_time: this.getProductBoostEndTime(
  //                   r.feature_name,
  //                   r.product_expiry_time,
  //                 ),
  //                 reactivate_product_max_time: null,
  //                 reactivate_golden_time_start: new Date(
  //                   r.start_timestamp,
  //                 ).getTime(),
  //                 reactivate_golden_time_end: new Date(r.end_timestamp).getTime(),
  //                 has_invited: r.usr_invite_count,
  //                 has_been_invited: r.number_invite_count,
  //                 total_premium_picked: 0,
  //                 reduce_score: 0,
  //                 total_picked: 0,
  //                 // auto delete after golden timestamp
  //                 remove_key: null,
  //               },
  //               doc_as_upsert: true,
  //             });
  //             // bulkOperations.push({
  //             //   update: {
  //             //     _index: ElasticSearchEnumValues.special_user_scores_idx,
  //             //     _id: keys ? r.pn_id + keys[0] : r.pn_id,
  //             //   },
  //             //   script: {
  //             //     source: `
  //             //       ctx._source.total_picked += 1;
  //             //       ctx._source.last_choosen_time = params.last_choosen_time;
  //             //       ctx._source.total_premium_picked += params.total_premium_picked;
  //             //     `,
  //             //     params: {
  //             //       last_choosen_time: new Date(update.time).getTime(),
  //             //       total_premium_picked: update.premium_choosen ? 1 : 0,
  //             //     },
  //             //   },
  //             //   upsert: {
  //             //     id: r.pn_id,
  //             //     number_id: r.pn_id,
  //             //     category: null,
  //             //     last_choosen_time: null,
  //             //     is_premium: r.has_premium,
  //             //     is_premium_week_end_time: r.has_premium
  //             //       ? r.premium_expiry
  //             //       : null,
  //             //     is_premium_removed_time: r.premium_expiry,
  //             //     reactivate_golden: true,
  //             //     has_invited: r.usr_invite_count,
  //             //     has_been_invited: r.number_invite_count,
  //             //     total_picked: 0,
  //             //   },
  //             //   doc_as_upsert: true,
  //             // });
  //           }
  //         }
  //       });

  //       Object.keys(prevData).map((r) => {
  //         // delete entry
  //         bulkOperations.push({
  //           delete: {
  //             _index: ElasticSearchEnumValues.special_user_scores_idx,
  //             number_id: r['number_id'],
  //           },
  //         });
  //       });

  //       await this.esClient.bulk({ body: bulkOperations }, { maxRetries: 10 });

  //       const secondsToWait =
  //         (interval - (new Date().getTime() - lastRunTime.getTime())) / 1000;
  //       await randomRangeSleep(secondsToWait, secondsToWait - 10 * 60 * 1000);
  //     }
  //   }

  async totalChancesAndProductLeastIntervalCalculator(
    phone_number_id: number,
    singlePowerUserData: {
      gender: string;
      grade: string;
      sub_cat_id?: number;
      cat_id: number;
    },
    data?: powerUserInterface,
  ) {
    let types = [];
    let remove_until_timestamp_epoch = Infinity;
    data ??= await this.getPowerUserData([phone_number_id])[phone_number_id];

    const powerUserSingleData = data.data.filter((r) => {
      return (
        r.from_gender == singlePowerUserData.gender &&
        r.from_grade == singlePowerUserData.grade &&
        (r.sub_category_id == singlePowerUserData.sub_cat_id ||
          (r.sub_category_id == null &&
            r.main_category_id == singlePowerUserData.cat_id))
      );
    })[0];

    let chances = 0;
    let rotating_chances = 0;
    let leastInterval = Infinity;

    if (new Date(data.golden_time_end) < new Date()) {
      types.push(userBoostSettings.GoldenTimeReactivation.type);
      chances += userBoostSettings.GoldenTimeReactivation.chances;
      leastInterval = Math.min(
        leastInterval,
        userBoostSettings.GoldenTimeReactivation.interval,
      );
      remove_until_timestamp_epoch = Math.min(
        remove_until_timestamp_epoch,
        new Date(data.golden_time_end).getTime(),
      );
    }

    const totalInvites = data.total_invited + 2 * data.total_invites;

    if (powerUserSingleData && totalInvites > powerUserSingleData.chances) {
      chances += totalInvites - powerUserSingleData.chances;
      if (data.total_invites > powerUserSingleData.chances) {
        types.push(userBoostSettings.HasBeenInvited.type);
        chances += 2 * data.total_invites;
        leastInterval = Math.min(
          leastInterval,
          userBoostSettings.HasBeenInvited.interval,
        );
      }
      if (data.total_invited > powerUserSingleData.chances) {
        types.push(userBoostSettings.HasInvited.type);
        chances += data.total_invited;
        leastInterval = Math.min(
          leastInterval,
          userBoostSettings.HasInvited.interval,
        );
      }
    }

    if (
      data.creation_datetime &&
      new Date(
        new Date(data.creation_datetime).getTime() + 24 * 60 * 60 * 1000,
      ) < new Date()
    ) {
      types.push(userBoostSettings.NewUser.type);
      chances += userBoostSettings.NewUser.chances;
      leastInterval = Math.min(
        leastInterval,
        userBoostSettings.NewUser.interval,
      );
      remove_until_timestamp_epoch = Math.min(
        remove_until_timestamp_epoch,
        new Date(data.creation_datetime).getTime(),
      );
    }

    let productLeastInterval = Infinity;

    if (data.features?.length) {
      data.features.map((r) => {
        const productChance = productData[r.name]['chances'] ?? 0;

        if (productChance) {
          const productCategory = this.getProductCategory(
            r.name,
            r.count,
            r.expire,
          );

          const singleProductData = productData['premium'][productCategory];

          if (productCategory == 'expired') {
            remove_until_timestamp_epoch = Math.min(
              remove_until_timestamp_epoch,
              new Date().getTime() + singleProductData.untill,
            );
          }

          types.push(singleProductData.type);

          chances += singleProductData.chances;
          rotating_chances += singleProductData.chances;

          productLeastInterval = Math.min(
            productLeastInterval,
            singleProductData.interval,
          );
        }
      });
    }

    const distinctTypes = {};
    types.map((r) => {
      distinctTypes[r] = 1;
    });

    types = [];

    Object.keys(distinctTypes).map((r) => {
      types.push(r);
    });

    types = types.sort((a, b) => {
      const aInterval = [1, 2, 3].includes(a)
        ? productLeastInterval
        : userBoostSettingsTypeMap[a].interval;
      const bInterval = [1, 2, 3].includes(a)
        ? productLeastInterval
        : userBoostSettingsTypeMap[a].interval;
      return aInterval - bInterval;
    });

    types = types.map((r) => +r);

    return {
      chances,
      productLeastInterval:
        productLeastInterval == Infinity ? null : productLeastInterval,
      types,
      remove_until_timestamp_epoch,
      rotating_chances,
    };
  }

  getProductCategory(
    product_name: string,
    product_count?: number,
    product_expiry?: string,
  ) {
    //     endBoostAfter
    // normal
    // endBoost
    // expired
    let type: 'normal' | 'endBoost' | 'expired' = 'normal';
    const productExpiryPercentage =
      productData[product_name].endBoostAfter ?? 0.71;
    switch (product_name) {
      case 'premium':
        const sevenDays = 7 * 24 * 60 * 60 * 1000;
        const expired = new Date(product_expiry) < new Date();
        const diff = expired
          ? 0
          : (sevenDays -
              new Date(product_expiry).getTime() -
              new Date().getTime()) /
            sevenDays;

        type = expired
          ? 'expired'
          : diff >= productExpiryPercentage
          ? 'endBoost'
          : 'normal';

        return type;

      case 'reveal':
        const totalReveals = 3;
        const pendingReveals = Math.max(3, product_count);
        let revalDiff = pendingReveals > 0 ? 0 : pendingReveals / totalReveals;

        type =
          revalDiff == 0
            ? 'expired'
            : revalDiff > productExpiryPercentage
            ? 'endBoost'
            : 'normal';

        return type;

      case 'hint':
        const totalHints = 3;
        const pendingHints = Math.max(3, product_count);
        let hintsDiff = pendingHints > 0 ? 0 : pendingHints / totalHints;

        type =
          hintsDiff == 0
            ? 'expired'
            : hintsDiff > productExpiryPercentage
            ? 'endBoost'
            : 'normal';

        return type;
      default:
        return 'normal';
    }
  }

  async getPowerUserData(
    for_number_ids: number[],
    refetch = false,
  ): Promise<{
    [key: number]: powerUserInterface;
  }> {
    if (!for_number_ids.length) {
      return {};
    }
    let promises: any[] = [];
    const powerUsersDataKey = 'power_user_data_';

    for_number_ids.map((r) => {
      promises.push(this.redisClient.get(powerUsersDataKey + r));
    });

    const toReturn: {
      [key: number]: powerUserInterface;
    } = {};

    const result = await Promise.all(promises);

    const toFetchFromDb = [];

    result.map((r, idx) => {
      r = r ? JSON.parse(r) : r;
      // TODO: removed caching as of now, will add once handling is added
      if (
        false &&
        ((r.golden_time_end && new Date(r.golden_time_end) > new Date()) ||
          (r.next_golden_time_in &&
            new Date(r.next_golden_time_in) > new Date())) &&
        !refetch
      ) {
        if (r.golden_time_end && new Date(r.golden_time_end) < new Date()) {
          r.golden_time_end = null;
          r.golden_time_start = null;
        }
        toReturn[for_number_ids[idx]] = r;
      } else {
        toFetchFromDb.push(for_number_ids[idx]);
      }
    });

    if (toFetchFromDb.length) {
      const dbResult = await this.dataSource.query(
        `
     SELECT
  pnr.id as for_number_id,
  um.id as user_master_id,
  upc.from_grade,
  upc.from_gender,
  upc.main_category_id,
  upc.sub_category_id,
  upc.last_choosen_time,
  upr.features,
  upr.counts,
  upr.expries,
  um.invite_count AS has_invited,
  pnr.invite_count AS has_been_invited,
  upc.score,
  -- think of taking score too help in boosting once again after sometime use score or count alternatively
  qsc.val AS sub_cat_val,
  qc.val AS cat_val,
  um.gender,
  pol.grade_status,
  pol.institution_id,
  um.creation_datetime,
  gtd_frst.start_timestamp AS frst_start_timestamp,
  gtd_frst.end_timestamp AS frst_end_timestamp,
  gtd_second.start_timestamp AS gtd_second_start_timestamp,
  gtd_second.end_timestamp AS gtd_second_end_timestamp,
  pnr_data.invite_from_data,
  pnr_data.instis
FROM
  phone_number pnr
  LEFT JOIN user_preferred_categories upc on upc.for_pn_id = pnr.id
  AND upc.inactive IS NOT TRUE
  AND upc.choses IS NOT TRUE
  left JOIN question_sub_category qsc ON qsc.id = upc.sub_category_id
  left JOIN question_category qc ON qc.id = upc.main_category_id
  LEFT JOIN user_master um ON um.phone_number_id = pnr.id -- Changed from um.phone_number_id to upc.for_pn_id
  LEFT JOIN phase_of_life pol ON pol.id = um.curr_pol_id
  LEFT JOIN LATERAL (
    SELECT
      array_agg(DISTINCT pid.invite_from_data) AS invite_from_data,
      array_agg(DISTINCT pid.institution_id) AS instis
    FROM
      phone_invite_data pid
    WHERE
      pid.phone_number_id = pnr.id
  ) AS pnr_data ON true
  LEFT JOIN LATERAL (
    SELECT
      gtd.id,
      gtd.start_timestamp,
      gtd.end_timestamp
    FROM
      golden_time_data gtd
    WHERE
      gtd.pn_id = pnr.id
      and gtd.day_of_the_week = $1
      AND (
        gtd.end_timestamp > now()
        OR (
          gtd.start_timestamp > now()
          AND now() - gtd.start_timestamp < interval '1 hour'
        )
      )
    ORDER BY
      gtd.start_timestamp ASC
    LIMIT
      1
  ) AS gtd_frst ON true
  LEFT JOIN LATERAL (
    SELECT
      gtd.start_timestamp,
      gtd.end_timestamp
    FROM
      golden_time_data gtd
    WHERE
      gtd.pn_id = pnr.id
      AND gtd.start_timestamp > gtd_frst.start_timestamp
      AND gtd.id != gtd_frst.id
      AND (
        gtd.end_timestamp > now()
        OR (
          gtd.start_timestamp > now()
          AND now() - gtd.start_timestamp < interval '1 hour'
        )
      )
    ORDER BY
      gtd.start_timestamp ASC
    LIMIT
      1
  ) AS gtd_second ON true
  LEFT JOIN LATERAL (
    select
      array_agg(ff.feature_name) as features,
      array_agg(upr.count) as counts,
      array_agg(upr.expiry_time) as expries
    from
      user_product_relation upr
      left join feature ff on ff.id = upr.feature_id
      and ff.feature_name IN ('premium', 'reveal', 'hint')
    where
      upr.user_id = um.id
      and (
        upr.count > 0
        OR upr.expiry_time > now()
      )
    limit
      1
  ) AS upr ON true
WHERE
  pnr.id IN (${for_number_ids.map((r, idx) => `$${idx + 2}`)})
  
`,
        [new Date().getDay(), ...for_number_ids],
      );

      const localData: {
        [key: number]: powerUserInterface;
      } = {};

      let userFeatures = {};

      const userData = {};

      let tempInstitutionId: any;

      const numberToInstitutionIdsPopularityGender = {};

      dbResult.map(
        (r: {
          for_number_id: string | number;
          invite_from_data: any;
          instis: never[];
        }) => {
          if (!numberToInstitutionIdsPopularityGender[r.for_number_id]) {
            numberToInstitutionIdsPopularityGender[r.for_number_id] = {};
          }
          const jsonData = r.invite_from_data;
          const institutions = r.instis || [];

          const institutions_score = {};

          institutions.map((insti: string | number) => {
            let total_score = 0;
            jsonData.map(
              (obj: { [x: string]: { [x: string]: string | number } }) => {
                Object.keys(obj).map((gradeKey) => {
                  Object.keys(obj[gradeKey]).map((genderKey) => {
                    total_score += +obj[gradeKey][genderKey] ?? 0;
                  });
                });
              },
            );
            institutions_score[insti] = total_score;
          });

          numberToInstitutionIdsPopularityGender[r.for_number_id] =
            institutions_score;
        },
      );

      dbResult.map((r: { institution_id: any }) => {
        tempInstitutionId = r.institution_id;
      });

      dbResult.map(
        (r: {
          for_number_id: string | number;
          grade_status: any;
          user_master_id: any;
          gender: any;
          institution_id: any;
          has_invited: any;
          creation_datetime: any;
          has_been_invited: any;
          frst_start_timestamp: any;
          frst_end_timestamp: any;
          gtd_second_start_timestamp: Date;
        }) => {
          if (!userData[r.for_number_id]) {
            userData[r.for_number_id] = {};
          }

          userData[r.for_number_id]['grade'] = r.grade_status;
          userData[r.for_number_id]['um_id'] = r.user_master_id;
          userData[r.for_number_id]['gender'] = r.gender;
          userData[r.for_number_id]['institution_id'] =
            r.institution_id ?? tempInstitutionId;
          userData[r.for_number_id]['invite_count'] = r.has_invited;
          userData[r.for_number_id]['creation_datetime'] = r.creation_datetime;
          userData[r.for_number_id]['has_been_invited_count'] =
            numberToInstitutionIdsPopularityGender[r.for_number_id][
              r.institution_id ?? tempInstitutionId
            ] ?? r.has_been_invited;
          userData[r.for_number_id]['golden_time_start'] =
            r.frst_start_timestamp;
          userData[r.for_number_id]['golden_time_end'] = r.frst_end_timestamp;
          userData[r.for_number_id]['next_golden_time_in'] =
            r.gtd_second_start_timestamp ??
            new Date(new Date().getTime() + 24 * 60 * 60 * 1000);
        },
      );

      dbResult.map(
        (r: {
          for_number_id: string | number;
          features: any;
          counts: any;
          expries: any;
        }) => {
          if (!userFeatures[r.for_number_id]) {
            const features = r.features;
            const counts = r.counts;
            const expries = r.expries;
            userFeatures[r.for_number_id] = [];

            features?.map((feature: any, idx: string | number) => {
              if (feature) {
                userFeatures[r.for_number_id].push({
                  name: feature,
                  count: counts[idx],
                  expire: expries[idx],
                });
              }
            });
          }
        },
      );

      const dataCheckForUser = {};

      promises = [];
      for (let i = 0; i < dbResult.length; i++) {
        const data = dbResult[i];

        if (!dataCheckForUser[data.for_number_id]) {
          dataCheckForUser[data.for_number_id] = {};
        }
        dataCheckForUser[data.for_number_id][data.main_category_id] = 1;

        if (!localData[data.for_number_id]) {
          // @ts-ignore
          localData[data.for_number_id] = {};
          localData[data.for_number_id].for_pn_id = data.for_number_id;

          localData[data.for_number_id].features =
            userFeatures[data.for_number_id] || [];

          localData[data.for_number_id].total_invites =
            userData[data.for_number_id].has_been_invited;

          localData[data.for_number_id].user_id =
            userData[data.for_number_id].um_id;

          localData[data.for_number_id].total_invited =
            userData[data.for_number_id].invite_count;

          localData[data.for_number_id].creation_datetime =
            userData[data.for_number_id].creation_datetime;

          localData[data.for_number_id].golden_time_start =
            userData[data.for_number_id]?.golden_time_start;

          localData[data.for_number_id].golden_time_end =
            userData[data.for_number_id]?.golden_time_end;

          localData[data.for_number_id].next_golden_time_in =
            userData[data.for_number_id]?.next_golden_time_in;

          localData[data.for_number_id]['data'] = [];
        }

        localData[data.for_number_id]['data'].push({
          chances: Math.floor(data.score),
          from_grade: data.from_grade,
          from_gender: data.from_gender,
          main_category_id: data.main_category_id,
          sub_category_id: data.sub_category_id,
          last_choosen_time: data.last_choosen_time,
          has_invited: data.has_invited,
          has_been_invited: data.has_been_invited,
          cat_val: data.cat_val,
          sub_cat_val: data.sub_cat_val,
        });
      }

      Object.keys(localData).map((r) => {
        toReturn[r] = localData[r];
      });

      for_number_ids.map((r) => {
        let missedCategories = [];
        if (!dataCheckForUser[r]) {
          Object.keys(this.categories).map((cate) => {
            missedCategories.push(cate);
          });
        } else {
          Object.keys(this.categories).map((cate) => {
            if (!dataCheckForUser[r][cate]) {
              missedCategories.push(cate);
            }
          });
        }

        if (missedCategories.length == Object.keys(this.categories).length) {
          toReturn[r] = {
            for_pn_id: r,
            user_id: userData[r].um_id,
            institution_id: userData[r]?.institution_id || tempInstitutionId,
            features: userFeatures[r]?.filter((r) => !r) || [],
            total_invites: userData[r]?.has_been_invited_count || 0,
            total_invited: userData[r]?.invite_count ?? 0,
            creation_datetime: userData[r]?.creation_datetime,
            golden_time_start: userData[r]?.golden_time_start,
            golden_time_end: userData[r]?.golden_time_end,
            next_golden_time_in:
              userData[r]?.next_golden_time_in ??
              new Date(new Date().getTime() + 3 * 60 * 60 * 1000),
            data: [],
          };
        }

        missedCategories.map((cate) => {
          toReturn[r]['data'].push({
            chances: 0,
            from_grade: userData[r]?.grade,
            from_gender: userData[r]?.gender,
            main_category_id: cate,
            sub_category_id: null,
            last_choosen_time: null,
            has_invited: userData[r]?.invite_count ?? 0,
            has_been_invited: userData[r]?.has_been_invited_count ?? 0,
            cat_val: this.categories[cate],
            sub_cat_val: null,
          });
        });
      });

      Object.keys(localData).map((r) => {
        promises.push(
          // TODO: caching only until a min, later will add more caching but to handle updates too
          this.redisClient.setex(
            powerUsersDataKey + r,
            60 * 1000,
            JSON.stringify(localData[r]),
          ),
        );
      });

      await Promise.all(promises);
    }

    return toReturn;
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
