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
import * as dotenv from 'dotenv';
import * as fs from 'fs';

const specialUserChanceRateLimitUptoSeconds = 3 * 60 * 60;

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

const requiredEnvVars = [
  'REDIS_YAP_IND_1_MASTER_HOST',
  'REDIS_YAP_IND_1_AUTH_TOKEN',
  'ELASTIC_SEARCH_IND_1_YAP_ROUTE',
  'ELASTIC_SEARCH_IND_1_YAP_MAX_RETRIES',
  'ELASTIC_SEARCH_IND_1_YAP_USER',
  'ELASTIC_SEARCH_IND_1_YAP_PASSWORD',
  'ELASTIC_SEARCH_IND_1_YAP_TIMEOUT',
];

export enum pickedFromEnum {
  personalised = 'personalised',
  global = 'global',
  special = 'special',
  random = 'random',
}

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
}
interface OptionsPickedEventData {
  from_number_id: number;
  number_id: string;
  time: string;
  first_distance_key: string;
  cat_val: string;
  sub_cat_val: string;
  picked_from_permanent_boost: boolean;
}

type EventDataMapping = {
  [K in eventDataListenerNameEnum]: K extends eventDataListenerNameEnum.new_user_event
    ? NewUserEventData
    : K extends eventDataListenerNameEnum.notification_event
    ? NotificationEventData
    : K extends eventDataListenerNameEnum.options_picked_events
    ? OptionsPickedEventData[]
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

  async start() {
    const set = eventDataListenerNameEnum.options_picked_events;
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
    while (true) {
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
        // update last_datetime, count
        // update count in u2u
        const singleDataKey = this.mainForRedis + lastItem + 'data';
        //! only from special people are comming here
        const eventData: OptionsPickedEventData[] = JSON.parse(
          await this.redisClient.get(singleDataKey),
        );

        const bulkOps: {}[] = [];

        const paramsStr = [];
        let paramsN = 0;
        const params = [];

        const unq_numbers = {};

        const existsCheckPromises = [];
        for (let i = 0; i < eventData.length; i++) {
          const update = eventData[i];
          const key = `special_user_chance_rate_${update.from_number_id}_${update.number_id}`;
          const alreadyIncremented = (await this.redisClient.get(key))
            ? true
            : false;

          if (alreadyIncremented) {
            continue;
          }

          await this.redisClient.setex(
            key,
            specialUserChanceRateLimitUptoSeconds,
            1,
          );

          if (update.picked_from_permanent_boost) {
            if (!unq_numbers[+update.number_id]) {
              unq_numbers[+update.number_id] = 1;
              params.push(
                ...[+update.number_id, update.cat_val, update.sub_cat_val],
              );
              paramsStr.push(
                `($${++paramsN}::int, $${++paramsN}, $${++paramsN})`,
              );
            }
          }

          const idToCheck = update.first_distance_key ?? '';
          existsCheckPromises.push(
            esClient
              .exists({
                index: ElasticSearchEnumValues.special_user_scores_idx,
                id: idToCheck,
              })
              .then((exists) => ({
                exists,
                fallbackId: update.number_id,
                idToCheck,
                update,
                otherData: update,
              })),
          );
        }

        // const existsCheckPromises = eventData.map((update) => {
        //   const idToCheck =
        //     update.number_id + (update.first_distance_key ?? '');
        //   return esClient
        //     .exists({
        //       index: ElasticSearchEnumValues.special_user_scores_idx,
        //       id: idToCheck,
        //     })
        //     .then((exists) => ({
        //       exists,
        //       fallbackId: update.number_id,
        //       idToCheck,
        //       update,
        //     }));
        // });

        await Promise.all(existsCheckPromises)
          .then((results) => {
            results.forEach(
              ({ exists, fallbackId, idToCheck, update, otherData }) => {
                let idToUpdate = idToCheck;

                if (!exists) {
                  idToUpdate = fallbackId;
                }

                bulkOps.push(
                  {
                    update: {
                      _index: ElasticSearchEnumValues.special_user_scores_idx,
                      _id: idToUpdate,
                    },
                  },
                  {
                    script: {
                      source: `
                    ctx._source.total_picked += 1;
                    ctx._source.last_picked_time = params.current_time;
                  `,
                      params: {
                        current_time: new Date(update.time).getTime(),
                      },
                    },
                  },
                );
              },
            );
          })
          .catch((r) => console.log({ r }));

        try {
          await this.dataSource.manager.transaction(async (qq) => {
            if (paramsStr.length) {
              await qq.query(
                `
             WITH
          input_data AS (
            SELECT
              *
            FROM
              (
                VALUES
                  ${paramsStr.join(',')}
              ) AS dd(number_id, cat_val, sub_cat_val)
          ),
          updt_phone_number AS (
            INSERT INTO
              phone_number_total_picked (
                phone_number_id,
                type,
                total_picked,
                last_updated_at
              )
            select
              number_id,
              CONCAT(qc.id,'_', qsc.id),
              1,
              now()
            from
              input_data
              left join question_category qc on qc.val = cat_val
              left join question_sub_category qsc on qsc.val = sub_cat_val ON CONFLICT (phone_number_id, type)
            DO
            UPDATE SET
              total_picked = COALESCE(phone_number_total_picked.total_picked, 0) + 1,
              last_updated_at = now()
          ),
          updt_phone_number_only_cat as (
            INSERT INTO
              phone_number_total_picked (
                phone_number_id,
                type,
                total_picked,
                last_updated_at
              )
            select
              number_id,
              CONCAT(qc.id,'_', null),
              1,
              now()
            from
              input_data
              left join question_category qc on qc.val = cat_val
              left join question_sub_category qsc on qsc.val = sub_cat_val ON CONFLICT (phone_number_id, type)
            DO
            UPDATE SET
              total_picked = COALESCE(phone_number_total_picked.total_picked, 0) + 1,
              last_updated_at = now()
          ),
          updt_user_preferred_category AS (
            UPDATE
              user_preferred_categories
            SET
              total_picked = COALESCE(user_preferred_categories.total_picked, 0) + 1
            FROM
              input_data
              JOIN question_category qc ON qc.val = input_data.cat_val
              left join question_sub_category qsc ON qsc.val = input_data.sub_cat_val
            WHERE
              user_preferred_categories.for_pn_id = input_data.number_id
              AND user_preferred_categories.main_category_id = qc.id
              and (
                CASE
                  WHEN input_data.sub_cat_val is null then true
                  else user_preferred_categories.sub_category_id = qsc.id
                END
              )
          )
        SELECT
          'Updates completed' AS result;
              `,
                params,
              );
            }
            if (bulkOps.length) {
              const response = await this.esClient.bulk(
                { body: bulkOps },
                { maxRetries: 10, ignore: [404] },
              );
            }
          });
        } catch (e) {
          throw e;
        }
        await this.redisClient.zrem(this.appName, lastItem);
        await this.redisClient.del(singleDataKey);
      } else {
        await randomRangeSleep(10, 5);
      }
    }
  }

  async zaddToRedis(
    key: string,
    keys?: any[],
    scores?: any[],
    prevJobs?: any[],
  ) {
    const data = [];
    let valid = false;
    if (scores.length) {
      valid = !valid;
      scores.map((r, idx) => {
        data.push(r);
        data.push(keys[idx]);
      });
    }

    if (prevJobs?.length) {
      valid = !valid;
      for (let i = 1; i < prevJobs.length; i += 2) {
        data.push(prevJobs[i]);
        data.push(prevJobs[i - 1]);
      }
    }

    if (!valid) {
      // throw new BadRequestException('invalid');
    }

    await this.redisClient.zadd(key, ...data);
  }

  // async exampleDatabaseOperation() {
  //   const result = await this.dataSource.query('SELECT NOW()');
  //   console.log('Database operation result:', result);
  // }

  // async exampleRedisOperation() {
  //   await this.redisClient.set('key', 'value');
  //   const value = await this.redisClient.get('key');
  //   console.log('Redis operation result:', value);
  // }

  // async exampleElasticsearchOperation() {
  //   const result = await this.esClient.index({
  //     index: 'test',
  //     document: {
  //       title: 'Test Document',
  //       content: 'This is a test document',
  //     },
  //   });
  //   console.log('Elasticsearch operation result:', result);
  // }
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
