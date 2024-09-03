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
  },
  school: {
    grade9: ['grade10', 'grade11'],
    grade10: ['grade9', 'grade11'],
    grade11: ['grade10', 'grade12'],
    grade12: ['grade11', 'grade10'],
  },
};

export enum ElasticSearchEnumValues {
  user_idx = 'user_idx',
  relations_idx = 'relations_idx',
  ci_idx = 'ci_idx',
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

  async start() {
    // no set for it
    const set = 'decay_cron';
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

  async pickedEvent() {
    let lastRunTime: Date = null;
    let toRun = true;
    const interval = 2 * 60 * 60 * 1000;
    while (toRun) {
      lastRunTime = new Date();
      await this.healthCheck();

      const u2uParams = [];
      const u2uParamsStr = [];
      const u2uDeleteKeys = {};
      const u2uSSData = {};
      let u2un = 0;
      const globalParams = [];
      const globalParamsStr = [];
      const globalDeleteKeys = [];
      let globaln = 0;
      const bulkOperations = [];

      const u2uHoursTotalDecay =
        +(await this.redisClient.get('u2u_hours_decay')) ?? 12;

      const globalHoursTotalDecay =
        +(await this.redisClient.get('globals_hours_decay')) ?? 48;

      const singleDecayU2u = 1 - 1 / (u2uHoursTotalDecay / (interval / 60));
      const singleDecayGlobal =
        1 - 1 / (globalHoursTotalDecay / (interval / 60));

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
            user2_user_data.question_subcategory_id
          from
            user2_user_data
          where
            (user2_user_data.chances > 0
            or user2_user_data.reactivation_chance > 0) 
            and user2_user_data.inactive is null
        `);

      // user_1_id
      // to_pn_id
      // question_category_id
      // question_subcategory_id
      // score
      // chances
      // reactivation_chance

      u2uData.map((r) => {
        const newScore = Math.max(0, singleDecayU2u * r.score);
        if (r.reactivation_chance <= 3) {
          u2uParamsStr.push(
            `($${++u2un}, $${++u2un}, $${++u2un},$${++u2un},$${++u2un},$${++u2un},$${++u2un})`,
          );
          if (!u2uSSData[r.user_1_id + r.question_subcategory_id]) {
            u2uSSData[r.user_1_id + r.question_subcategory_id] = [];
          }
          u2uSSData[r.user_1_id + r.question_subcategory_id].push(
            ...[newScore, r.to_pn_id],
          );
          u2uParams.push(
            ...[
              r.user_1_id,
              r.to_pn_id,
              r.question_category_id,
              r.question_subcategory_id,
              newScore,
              0,
              0,
            ],
          );
        } else {
          if (!u2uDeleteKeys[r.user_1_id + r.question_subcategory_id]) {
            u2uDeleteKeys[r.user_1_id + r.question_subcategory_id] = [];
          }
          u2uDeleteKeys[r.user_1_id + r.question_subcategory_id].push(
            r.to_pn_id,
          );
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
          inner join question_sub_category qsc on qsc.id = upc.sub_category_id
          left join user_master um on um.id = upc.for_pn_id
          left join phase_of_life pol on pol.id = um.curr_pol_id
          inner join institution ii on ii.id=pol.institution_id
        where
          (upc.chances > 0 OR upc.reactivation_chance > 0)
          and upc.inactive is null
        `);

      // for_pn_id
      // main_category
      // sub_category_id
      // choses
      // score
      // chances
      // reactivation_chance
      let keys;

      globalData.map((r) => {
        const newScore = Math.max(0, singleDecayGlobal * r.score);
        if (r.reactivation_chance <= 3) {
          globalParamsStr.push(
            `($${++globaln}, $${++globaln}, $${++globaln},$${++globaln},$${++globaln},$${++globaln},$${++globaln})`,
          );

          keys = this.createDistanceKey(
            {
              gender: r.from_gender,
              grade_status: r.from_grade,
              insti_id: r.institution_id,
              insti_type: r.insti_type,
            },
            r.sub_cat,
          );
          bulkOperations.push({
            upsert: {
              doc: {
                _index: ElasticSearchEnumValues.global_scores_idx,
                id: r.for_pn_id + keys[0],
                number_id: r.for_pn_id,
                category: keys[0],
                score: newScore,
                count: r.count,
              },
              doc_as_upsert: true,
            },
          });

          globalParams.push(
            ...[
              r.user_1_id,
              r.to_pn_id,
              r.question_category_id,
              r.question_subcategory_id,
              newScore,
              0,
              0,
            ],
          );
        } else {
          bulkOperations.push({
            delete: {
              _index: ElasticSearchEnumValues.global_scores_idx,
              _id: r.for_pn_id + keys[0],
            },
          });
        }
      });

      await this.dataSource.transaction(async (qq) => {
        // u2u
        if (u2uParams.length)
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
              )
            DO
            UPDATE
            SET
              score = excluded.score,
              chances = excluded.chances,
              reactivation_chance = excluded.reactivation_chance,
              update_datetime = now()
          `,
            [u2uParams],
          );

        // global query

        if (globalParams.length)
          await qq.query(
            `
            INSERT INTO
              user_preferred_categories(
                for_pn_id,
                main_category,
                sub_category_id,
                choses,
                score,
                chances,
                reactivation_chance
              )
            VALUES
              ${globalParamsStr.join(
                ',',
              )} on conflict (for_pn_id, main_category, sub_category_id, choses)
            DO
            UPDATE
            SET
              score = excluded.score,
              chances = excluded.chances,
              reactivation_chance = excluded.reactivation_chance,
              update_datetime = now()
          `,
            globalParams,
          );
        // global es (more chances of failure)
        if (bulkOperations.length)
          await this.esClient.bulk(
            { body: bulkOperations },
            { maxRetries: 10 },
          );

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
      await randomRangeSleep(secondsToWait, secondsToWait - 10 * 60 * 1000);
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
    "target": "ES2021",
    "module": "ESNext",
    "moduleResolution": "node",
    "esModuleInterop": true,
    "strict": true,
    "outDir": "./dist",
    "rootDir": ".",
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true
  },
  "include": ["./**/*"],
  "exclude": ["node_modules"]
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
