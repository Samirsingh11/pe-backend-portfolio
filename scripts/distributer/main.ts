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

const healthCheckTime = 80 * 1000;
// const healthCheckTime = 30 * 1000;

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
    console.log('Application starting main distributer...');
    await this.mainDistributer();
  }

  async mainDistributer() {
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
        'new_yaps',
        'gift_processor',
      ];
    }

    let handeling = 0;
    while (true) {
      const key = keys[handeling];
      handeling = handeling + 1 >= keys.length ? 0 : handeling + 1;

      if (!key) {
        break;
      }

      const serversHashDataKey = key + 'servers';
      const hashData = await this.redisClient.hgetall(serversHashDataKey);

      let activeServersLists = [];
      let activeServersBiases = [];

      let prevJobs = [];

      let deleteServersSortedSetList = [];

      const hashDataList = Object.keys(hashData).map((r) => r);
      for (let i = 0; i < hashDataList.length; i++) {
        const r = hashDataList[i];

        const data = JSON.parse(hashData[r]);
        const serverBias = data['bias'];
        const serverSortedSetKey = r;

        if (
          new Date().getTime() - new Date(data['healthCheck']).getTime() <
          healthCheckTime
        ) {
          activeServersLists.push(serverSortedSetKey);
          activeServersBiases.push(serverBias ?? 1);
        } else {
          await this.redisClient.hdel(serversHashDataKey, r);
          const data = await this.redisClient.zrange(
            serverSortedSetKey,
            0,
            -1,
            'WITHSCORES',
          );

          deleteServersSortedSetList.push(serverSortedSetKey);

          for (let i = 0; i < data.length - 1; i += 2) {
            prevJobs.push(...[data[i], data[i + 1]]);
          }
        }
      }

      if (activeServersLists?.length) {
        const allJobsWithScores = await this.redisClient.zrange(
          key,
          0,
          -1,
          'WITHSCORES',
        );

        const allJobs = [];
        const allScores = [];
        allJobsWithScores.map((r, idx) => {
          if (idx % 2 == 0) {
            allJobs.push(r);
          } else {
            allScores.push(r);
          }
        });

        let totalBiases = 0;
        activeServersBiases.map((r) => {
          totalBiases += r;
        });

        for (let i = 0; i < activeServersLists.length; i++) {
          const limit = Math.round((allJobs.length * (i || 1)) / totalBiases);
          const jobs = allJobs.splice(0, limit);
          const jobscores = allScores.splice(0, limit);

          if (jobs.length) {
            await this.zaddToRedis(activeServersLists[i], jobs, jobscores);
            await this.redisClient.zrem(key, jobs);
          }
        }
      }

      if (prevJobs.length) {
        await this.zaddToRedis(key, undefined, undefined, prevJobs);
      }

      if (deleteServersSortedSetList.length) {
        await this.redisClient.del(deleteServersSortedSetList);
      }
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
