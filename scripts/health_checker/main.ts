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
// import { BadRequestException } from '@nestjs/common';

const execAsync = promisify(exec);
initializeConfig();

export const randomRangeSleep = async (max: number, min: number) => {
  return await new Promise<void>((resolve, reject) => {
    setInterval(() => {
      resolve();
    }, Math.floor(Math.random() * (max - min + 1) + min) * 1000);
  });
};

const healthCheckTime = 80 * 1000;
// const healthCheckTime = 30 * 1000;

const { IncomingWebhook } = require('@slack/webhook');

export enum slackChannels {
  slackTransaction,
  slackUserData,
  slackImg,
  healthChecks,
}

class SlackShareData {
  private slackTransaction;
  private slackUserData;
  private slackImg;
  private healthChecks;

  private static _instance;

  constructor() {
    this.slackTransaction = new IncomingWebhook(process.env.slack_transaction);
    this.slackUserData = new IncomingWebhook(process.env.slack_user_data);
    this.slackImg = new IncomingWebhook(process.env.slack_img);
    this.healthChecks = new IncomingWebhook(process.env.health_checks);
  }

  public static getInstance(): SlackShareData {
    if (SlackShareData._instance) {
      return SlackShareData._instance;
    }
    SlackShareData._instance = new SlackShareData();
    return SlackShareData._instance;
  }

  textFormatter(data: Object, level = 1) {
    let text = '';
    text += '\n';
    for (let i = 0; i < 24; i++) {
      text += `${level}`;
    }
    text += '\n';

    Object.keys(data).map((r) => {
      if (typeof data[r] == 'object') {
        text += this.textFormatter(data[r], level + 1);
      } else {
        text += `${r}: ${data[r]}\n`;
      }
    });

    text += '\n';
    for (let i = 0; i < 24; i++) {
      text += `${level}`;
    }
    text += '\n';

    return text;
  }

  async sendSlack(data: Object, channel: slackChannels, danger = false) {
    let text = this.textFormatter(data, 1);
    const message = {
      attachments: [
        {
          color: danger ? '#E01E5A' : '#2eb886',
          title: text,
        },
      ],
    };
    // @ts-ignore
    await this.slackClient(channel).send(message);
  }

  slackClient(channel: slackChannels) {
    switch (channel) {
      case slackChannels.slackTransaction:
        return this.slackTransaction;
      case slackChannels.slackUserData:
        return this.slackUserData;
      case slackChannels.slackImg:
        return this.slackImg;
      case slackChannels.healthChecks:
        return this.healthChecks;
    }
  }
}

export const slackShareInstance = SlackShareData.getInstance();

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
  constructor(
    private dataSource: DataSource,
    private redisClient: Redis,
    private esClient: ElasticsearchClient,
  ) {}

  async start() {
    console.log('Application starting main health checker...');
    await this.mainDistributer();
  }

  async mainDistributer() {
    while (true) {
      let keys = await this.redisClient.lrange('distribution_handler', 0, -1);
      if (!keys.length) {
        keys = [
          'new_user_event',
          'notification_event',
          'options_picked_events',
          'options_selected_events',
          'power_user_event',
          'u2u_events',
          'contacts_save_event',
          'device_local_events',
          //   'new_yaps',
          'power_user_cron',
          'decay_cron',
          'new_user_joined_notification_cron',
          'personalized_notification_cron',
          'gift_processor',
        ];
      }

      const interval = {
        decay_cron: 15 * 60 * 1000,
        power_user_cron: 10 * 60 * 1000,
      };

      let handeling = 0;

      const healths = {};

      while (true) {
        const key = keys[handeling];
        if (handeling >= keys.length) {
          break;
        }
        handeling = handeling + 1;

        if (!key) {
          break;
        }

        const serversHashDataKey = key + 'servers';
        const hashData = await this.redisClient.hgetall(serversHashDataKey);

        let activeServersLists = [];
        let activeServersBiases = [];

        const hashDataList = Object.keys(hashData).map((r) => r);
        if (!hashDataList.length) {
          healths[key] = 0;
        }
        for (let i = 0; i < hashDataList.length; i++) {
          const r = hashDataList[i];

          const data = JSON.parse(hashData[r]);
          const serverBias = data['bias'];
          const serverSortedSetKey = r;
          if (
            new Date().getTime() - new Date(data['healthCheck']).getTime() <
            (interval[key] ?? healthCheckTime)
          ) {
            activeServersLists.push(serverSortedSetKey);
            activeServersBiases.push(serverBias ?? 1);
          }
        }
        if (!healths[key]) healths[key] = activeServersLists.length > 0;
      }

      let isDanger = false;

      Object.keys(healths).map((r) => {
        if (!healths[r]) {
          isDanger = true;
        }
      });

      const sortedHealths = Object.fromEntries(
        Object.entries(healths).sort(([, a], [, b]) => {
          if (a === b) return 0;
          return a ? -1 : 1;
        }),
      );

      await slackShareInstance.sendSlack(
        sortedHealths,
        slackChannels.healthChecks,
        isDanger,
      );
      let time = [80, 120];
      if (isDanger) time = [15, 15];
      await randomRangeSleep(time[0], time[1]);
    }
  }

  async zaddToRedis(key: string, keys = [], scores = [], prevJobs?: any[]) {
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
      return;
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
    "@slack/webhook": "^7.0.3",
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

async function initializeConfig() {
  const envConfig = dotenv.parse(fs.readFileSync('.env'));

  for (const key in envConfig) {
    process.env[key] = envConfig[key];
  }
}

unfoldAndRun().catch(console.error);
