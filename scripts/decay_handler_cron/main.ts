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

const decayCronInterval = 10 * 60 * 1000; // 10 minutes
const defaultU2uHoursTotalDecay = 12;
const defaultGlobalHoursTotalDecay = 48;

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

class App {
  appName: string;
  mainForRedis: string;
  healthCheckLastTime: string;
  constructor(
    private dataSource: DataSource,
    private redisClient: Redis,
    private esClient: ElasticsearchClient,
  ) {}

  logMemoryUsage = () => {
    const used = process.memoryUsage();
    console.log(`Memory usage: ${(used.heapUsed / 1024 / 1024).toFixed(2)} MB`);
  };

  async start() {
    this.logMemoryUsage();

    // Your main application code here

    // no set for it
    const set = 'decay_cron';
    const randomSufffix = Math.random();
    this.appName = set + randomSufffix;
    this.mainForRedis = set;

    console.log(`Application starting ${this.appName}...`);
    await this.pickedEvent();
    this.logMemoryUsage();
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

  async pickedEvent() {
    let lastRunTime: Date = null;
    let toRun = true;
    const interval = decayCronInterval;
    const intervalInHoursFormat = interval / (60 * 1000) / 60;
    while (toRun) {
      this.logMemoryUsage();
      lastRunTime = new Date();
      await this.healthCheck();

      const u2uParams = [];
      const u2uParamsStr = [];
      let u2un = 0;
      const u2uSubCatNullParams = [];
      const u2uSubCatNullParamsStr = [];
      let u2uSunCatNulln = 0;
      const u2uDeleteKeys = {};
      const u2uSSData = {};
      const u2uSubCatNullSSData = {};
      const globalParams = [];
      const globalParamsStr = [];
      let globaln = 0;
      const globalSubCatNullParams = [];
      const globalSubCatNullParamsStr = [];
      let globalSunCatNulln = 0;
      const globalDeleteKeys = [];
      const bulkOperations = [];

      const u2uHoursTotalDecay =
        +(await this.redisClient.get('u2u_hours_decay')) ||
        defaultU2uHoursTotalDecay;

      const globalHoursTotalDecay =
        +(await this.redisClient.get('globals_hours_decay')) ||
        defaultGlobalHoursTotalDecay;

      const singleDecayU2u =
        (100 - 100 / (u2uHoursTotalDecay / intervalInHoursFormat)) / 100;
      const singleDecayGlobal =
        (100 - 100 / (globalHoursTotalDecay / intervalInHoursFormat)) / 100;

      // u2u decay
      const u2uData = await this.dataSource.query(`
          select
            user2_user_data.id,
            user2_user_data.chances,
            user2_user_data.reactivation_chance,
            user2_user_data.last_choosen_time,
            user2_user_data.score,
            user2_user_data.user_1_id,
            user2_user_data.to_pn_id,
            user2_user_data.question_category_id,
            user2_user_data.question_subcategory_id,
            user2_user_data.shared,
            qc.val as cat_val,
            qsc.val as sub_cat_val
          from
            user2_user_data
            left join question_category qc on qc.id=  user2_user_data.question_category_id
            left join question_sub_category qsc on qsc.id=user2_user_data.question_subcategory_id
          where
            (
              user2_user_data.chances > 0
              or (user2_user_data.chances = 0 and user2_user_data.reactivation_chance > 1 and user2_user_data.reactivation_chance < 5)
            )
            and (user2_user_data.inactive is null  OR (user2_user_data.inactive is not null AND user2_user_data.reactivation_chance >= 4))

        `);

      u2uData.map((r) => {
        let newScore = Number(
          (r.score * (r.shared == true ? 0.45 : 0.65)).toFixed(2),
        );
        newScore = newScore < 0.1 ? 0 : newScore;
        if (r.reactivation_chance <= 3) {
          if (r.question_subcategory_id) {
            u2uParamsStr.push(
              `($${++u2un}, $${++u2un}, $${++u2un},$${++u2un},$${++u2un},$${++u2un},$${++u2un})`,
            );
            const key = r.user_1_id + (r.sub_cat_val || r.cat_val);
            if (!u2uSSData[key]) {
              u2uSSData[key] = [];
            }
            u2uSSData[key].push(...[newScore, r.to_pn_id]);
            u2uParams.push(
              ...[
                r.user_1_id,
                r.to_pn_id,
                r.question_category_id,
                r.question_subcategory_id,
                newScore,
                r.chances > 0 ? r.chances - 1 : 0,
                r.reactivation_chance == 4
                  ? r.reactivation_chance - 1
                  : r.reactivation_chance,
              ],
            );
          } else {
            u2uSubCatNullParamsStr.push(
              `($${++u2uSunCatNulln}, $${++u2uSunCatNulln}, $${++u2uSunCatNulln},$${++u2uSunCatNulln},$${++u2uSunCatNulln},$${++u2uSunCatNulln},$${++u2uSunCatNulln})`,
            );
            const key = r.user_1_id + (r.sub_cat_val || r.cat_val);
            if (!u2uSSData[key]) {
              u2uSSData[key] = [];
            }
            u2uSSData[key].push(...[newScore, r.to_pn_id]);
            u2uSubCatNullParams.push(
              ...[
                r.user_1_id,
                r.to_pn_id,
                r.question_category_id,
                r.question_subcategory_id,
                newScore,
                r.chances > 0 ? r.chances - 1 : 0,
                r.reactivation_chance == 4
                  ? r.reactivation_chance - 1
                  : r.reactivation_chance,
              ],
            );
          }
        } else {
          const key = r.user_1_id + (r.sub_cat_val || r.cat_val);
          if (!u2uDeleteKeys[key]) {
            u2uDeleteKeys[key] = [];
          }
          u2uDeleteKeys[key].push(r.to_pn_id);
        }
      });

      // global decay
      const globalData = await this.dataSource.query(`
        select
          upc.main_category_id,
          upc.sub_category_id,
          upc.score,
          upc.count,
          upc.for_pn_id,
          um.id as user_master_id,
          upc.from_grade,
          upc.from_gender,
          upc.chances,
          upc.choses,
          upc.reactivation_chance,
          qsc.val as sub_cat,
          pol.institution_id,
          ii.type as insti_type
        from
          user_preferred_categories upc
          left join question_sub_category qsc on qsc.id = upc.sub_category_id
          left join user_master um on um.id = upc.for_pn_id
          left join phase_of_life pol on pol.id = um.curr_pol_id
          left join institution ii on ii.id=pol.institution_id
        where
          (upc.chances > 0
              or (upc.chances = 0 and upc.reactivation_chance > 1 and upc.reactivation_chance < 5)
              and (upc.inactive is null  OR (upc.inactive is not null AND upc.reactivation_chance = 4))) and upc.choses is not true
	
        `);

      // for_pn_id
      // main_category
      // sub_category_id
      // choses
      // score
      // chances
      // reactivation_chance

      globalData.map((r) => {
        let newScore = Number((r.score * 0.67).toFixed(2));
        newScore = newScore < 0.1 ? 0 : newScore;
        if (true) {
          if (r.reactivation_chance >= 4) {
            bulkOperations.push({
              delete: {
                _index: ElasticSearchEnumValues.global_scores_idx,
                _id: r.for_pn_id + r.sub_cat,
              },
            });
            bulkOperations.push({
              delete: {
                _index: ElasticSearchEnumValues.special_user_scores_idx,
                _id: r.for_pn_id + r.sub_cat + r.from_grade + r.from_gender,
              },
            });
          }
          // bulkOperations.push({
          //   upsert: {
          //     doc: {
          //       _index: ElasticSearchEnumValues.global_scores_idx,
          //       id: r.for_pn_id + r.sub_cat,
          //       number_id: r.for_pn_id,
          //       category: keys[0],
          //       score: newScore,
          //       count: r.count,
          //       on_app_id: r.user_master_id,
          //     },
          //     doc_as_upsert: true,
          //   },
          // });

          bulkOperations.push(
            {
              update: {
                _index: ElasticSearchEnumValues.global_scores_idx,
                _id: r.for_pn_id + r.sub_cat,
              },
            },
            {
              doc: {
                id: r.for_pn_id + r.sub_cat,
                number_id: r.for_pn_id,
                score: newScore,
                count: r.count,
                on_app_id: r.user_master_id,
              },
              doc_as_upsert: false,
            },
          );

          if (r.sub_category_id) {
            globalParamsStr.push(
              `($${++globaln}, $${++globaln},$${++globaln}, $${++globaln}, $${++globaln},$${++globaln},$${++globaln},$${++globaln},$${++globaln})`,
            );

            globalParams.push(
              ...[
                r.for_pn_id,
                r.from_gender,
                r.from_grade,
                r.main_category_id,
                r.sub_category_id,
                false,
                newScore,
                r.chances > 0 ? r.chances - 1 : 0,
                r.reactivation_chance == 4
                  ? r.reactivation_chance - 1
                  : r.reactivation_chance,
              ],
            );
          } else {
            globalSubCatNullParamsStr.push(
              `($${++globalSunCatNulln}, $${++globalSunCatNulln},$${++globalSunCatNulln}, $${++globalSunCatNulln}, $${++globalSunCatNulln},$${++globalSunCatNulln},$${++globalSunCatNulln},$${++globalSunCatNulln},$${++globalSunCatNulln})`,
            );

            globalSubCatNullParams.push(
              ...[
                r.for_pn_id,
                r.from_gender,
                r.from_grade,
                r.main_category_id,
                r.sub_category_id,
                false,
                newScore,
                r.chances > 0 ? r.chances - 1 : 0,
                r.reactivation_chance == 4
                  ? r.reactivation_chance - 1
                  : r.reactivation_chance,
              ],
            );
          }
        }
      });

      await this.dataSource.transaction(async (qq) => {
        // u2u
        if (u2uParams.length) {
          await qq.query(
            `
            INSERT INTO
              user2_user_data(
                user_1_id,
                to_pn_id,
                question_category_id,
                question_subcategory_id,
                score,
                chances,
                reactivation_chance
              )
            values
              ${u2uParamsStr.join(',')} on conflict (
                user_1_id,
                to_pn_id,
                question_category_id,
                question_subcategory_id
              ) where question_subcategory_id is not null
            DO
            UPDATE
            SET
              score = excluded.score,
              chances = excluded.chances,
              update_datetime = now(),
              inactive = CASE WHEN user2_user_data.reactivation_chance >= 4 THEN true ELSE user2_user_data.inactive END,
              reactivation_chance = CASE WHEN user2_user_data.reactivation_chance >= 4 THEN 3 ELSE user2_user_data.reactivation_chance END
          `,
            u2uParams,
          );
        }
        if (u2uSubCatNullParams.length) {
          await qq.query(
            `
            INSERT INTO
              user2_user_data(
                user_1_id,
                to_pn_id,
                question_category_id,
                question_subcategory_id,
                score,
                chances,
                reactivation_chance
              )
            values
              ${u2uSubCatNullParamsStr.join(',')} on conflict (
                user_1_id,
                to_pn_id,
                question_category_id
              ) where question_subcategory_id is null
            DO
            UPDATE
            SET
              score = excluded.score,
              chances = excluded.chances,
              update_datetime = now(),
              inactive = CASE WHEN user2_user_data.reactivation_chance >= 4 THEN true ELSE user2_user_data.inactive END,
              reactivation_chance = CASE WHEN user2_user_data.reactivation_chance >= 4 THEN 3 ELSE user2_user_data.reactivation_chance END
          `,
            u2uSubCatNullParams,
          );
        }

        // global query

        if (globalParams.length)
          await qq.query(
            `
            INSERT INTO
              user_preferred_categories(
                for_pn_id,
                from_gender,
                from_grade,
                main_category_id,
                sub_category_id,
                choses,
                score,
                chances,
                reactivation_chance
              )
            VALUES
              ${globalParamsStr.join(
                ',',
              )} on conflict (for_pn_id, from_gender, from_grade, main_category_id, sub_category_id, choses) where sub_category_id is not null
            DO
            UPDATE
            SET
              score = excluded.score,
              chances = excluded.chances,
              update_datetime = now(),
              inactive = CASE WHEN user_preferred_categories.reactivation_chance >= 4 THEN true ELSE user_preferred_categories.inactive END,
              reactivation_chance = CASE WHEN user_preferred_categories.reactivation_chance >= 4 THEN 3 ELSE user_preferred_categories.reactivation_chance END
          `,
            globalParams,
          );

        if (globalSubCatNullParams.length) {
          await qq.query(
            `
              INSERT INTO
                user_preferred_categories(
                  for_pn_id,
                  from_gender,
                  from_grade,
                  main_category_id,
                  sub_category_id,
                  choses,
                  score,
                  chances,
                  reactivation_chance
                )
              VALUES
                ${globalSubCatNullParamsStr.join(
                  ',',
                )} on conflict (for_pn_id, from_gender, from_grade, main_category_id, choses) where sub_category_id is null
              DO
              UPDATE
              SET
                score = excluded.score,
                chances = excluded.chances,
                update_datetime = now(),
                inactive = CASE WHEN user_preferred_categories.reactivation_chance >= 4 THEN true ELSE user_preferred_categories.inactive END,
                reactivation_chance = CASE WHEN user_preferred_categories.reactivation_chance >= 4 THEN 3 ELSE user_preferred_categories.reactivation_chance END
            `,
            globalSubCatNullParams,
          );
        }
        // global es (more chances of failure)
        if (bulkOperations.length) {
          const response = await this.esClient.bulk(
            { body: bulkOperations },
            { maxRetries: 10 },
          );

          // const fs = require('fs');
          // fs.appendFileSync('delete_decay', JSON.stringify(response));
        }

        // u2u redis
        let promises = [];
        const u2uSSDataKeys = Object.keys(u2uSSData).map((r) => r);
        for (let i = 0; i < u2uSSDataKeys.length; i++) {
          const key = u2uSSDataKeys[i];
          promises.push(this.redisClient.zadd(key, u2uSSData[key]));
        }

        await Promise.all(promises);
        promises = [];

        // delete expired redis keys
        const deleteU2uKeys = Object.keys(u2uDeleteKeys).map((r) => r);
        for (let i = 0; i < deleteU2uKeys.length; i++) {
          const singleKey = deleteU2uKeys[i];

          promises.push(
            this.redisClient.zrem(singleKey, u2uDeleteKeys[singleKey]),
          );
        }
        await Promise.all(promises);
      });

      const secondsToWait =
        (interval - (new Date().getTime() - lastRunTime.getTime())) / 1000;

      // console.log({ secondsToWait });
      // await randomRangeSleep(secondsToWait, secondsToWait - 10 * 60 * 1000);
      await randomRangeSleep(secondsToWait, secondsToWait);
    }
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
