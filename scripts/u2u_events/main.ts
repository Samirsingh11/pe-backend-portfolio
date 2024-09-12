import { DataSource, DriverPackageNotInstalledError } from 'typeorm';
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

// TODO: send notification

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

export enum InstitutionTypeEnum {
  college = 'college',
  school = 'school',
}

interface powerUserInterface {
  for_pn_id: number;
  user_id: number;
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

export enum U2uEventsTypes {
  profile_seen = 'profile_seen',
  share_profile = 'share_profile',
  sentRequest = 'sentRequest',
  approvedReq = 'approvedReq',
}

const U2uEventsToCategoryPowerPercentage = {
  profile_seen: {
    min: 0,
    max: 5,
  },
  share_profile: {
    min: 0,
    max: 3,
  },
  sentRequest: {
    min: 0,
    max: 7,
  },
  approvedReq: {
    min: 0,
    max: 15,
  },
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

const enum boostSettingsEnum {
  productExpired = 'productExpired',
  productWeekendUser = 'productWeekendUser',
  productUser = 'productUser',
  JustTurnedOff = 'JustTurnedOff',
  GoldenTimeReactivation = 'GoldenTimeReactivation',
  HasBeenInvited = 'HasBeenInvited',
  HasInvited = 'HasInvited',
  NewUser = 'NewUser',
}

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
  number_id: string;
  time: string;
  first_distance_key: string;
}

interface OptionsSelectedEventData {
  activity_id: number;
  self_user_id: number;
  time: string;
}

export enum PowerUserEventTypes {
  product_purchased,
  product_expired,
  invite_done,
}

interface powerUsereventData {
  for_number_id: number;
  event_type: PowerUserEventTypes;
  invited_number_id: number;
}

interface u2uEventsData {
  from_user_id: number;
  to_user_id: number;
  event_type: U2uEventsTypes;
}

type EventDataMapping = {
  [K in eventDataListenerNameEnum]: K extends eventDataListenerNameEnum.new_user_event
    ? NewUserEventData
    : K extends eventDataListenerNameEnum.notification_event
    ? NotificationEventData
    : K extends eventDataListenerNameEnum.options_picked_events
    ? OptionsPickedEventData
    : K extends eventDataListenerNameEnum.options_selected_events
    ? OptionsSelectedEventData
    : K extends eventDataListenerNameEnum.power_user_event
    ? powerUsereventData
    : K extends eventDataListenerNameEnum.u2u_events
    ? u2uEventsData
    : never;
};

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
    const set = eventDataListenerNameEnum.u2u_events;
    const randomSufffix = Math.random();
    this.appName = set + '1';
    this.mainForRedis = set;

    console.log(`Application starting ${this.appName}...`);
    await this.pickedEventNew();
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

  async pickedEventNew() {
    let toRun = true;
    while (toRun) {
      await this.healthCheck();
      await this.refreshAllCategories();

      const lastItem = (
        await this.redisClient.zrange(
          this.appName,
          0,
          new Date().getTime() - 10,
          'BYSCORE',
        )
      )[0];

      if (lastItem) {
        const singleDataKey = this.mainForRedis + lastItem + 'data';
        const eventData: {
          from_user_id: number;
          to_user_id: number;
          event_type: U2uEventsTypes;
        } = JSON.parse(await this.redisClient.get(singleDataKey));

        // every 3 hours limit
        // update redis and u2u table
        // update u2u if data is available by 12, if cross gender then add to crush and flirt
        // update data is not available based on distances from upc add to it u2u

        // if cross gender add to crush and flirt
        // if grade + 2 then add with 50% else 5 percent of all scores (all normalized)
        // TODO: random boost u2u

        const key = `u2u_direct_score_increase_${eventData.from_user_id}_${eventData.to_user_id}_${eventData.event_type}`;

        const hasAlreadyIncremented = await this.redisClient.get(
          key,
          async () => {
            const ttl = await this.redisClient.ttl(key);
            if (!ttl) await this.redisClient.expire(key, 24 * 60 * 60);
          },
        );

        if (!hasAlreadyIncremented) {
          await this.redisClient.setex(key, 3 * 60 * 60, 1);

          const preProcessingData: {
            phone_number_id: number;
            gender: GenderEnum;
            self_gender: GenderEnum;
            self_grade: GradeStatusEnum;
            self_insti: number;
            self_insti_type: InstitutionTypeEnum;
            other_user_insti: number;
            other_user_grade_status: GradeStatusEnum;
          } = (
            await this.dataSource.query(
              `
                  select
                  um.phone_number_id,
                  um.gender,
                  self_um.gender self_gender,
                	pol.grade_status as self_grade,
                  pol.institution_id as self_insti,
                	ii.type as self_insti_type,
                  pol_other_usr.institution_id as other_user_insti,
                  pol_other_usr.grade_status as other_user_grade_status
                from
                  user_master um
                  left join phase_of_life pol_other_usr on pol_other_usr.id=um.curr_pol_id
                  left join user_master self_um on self_um.id = $2
                  left join phase_of_life pol on pol.id=self_um.curr_pol_id
                  left join institution ii on ii.id=pol.institution_id
                where
                  um.id = $1
            `,
              [eventData.to_user_id, eventData.from_user_id],
            )
          )[0];

          const data = (
            await this.getPowerUserData(
              [preProcessingData.phone_number_id],
              undefined,
            )
          )[preProcessingData.phone_number_id];

          // const data = await this.dataSource.query(
          //   `
          //   select
          //     um.gender,
          //     pol.grade_status,
          //     pol.institution_id,
          //     upc.sub_category_id,
          //     upc.main_category_id,
          //     upc.sub_cat_val,
          //     upc.score,
          //     um.gender as self_gender,
          //     self_pol.grade_status as self_grade_status,
          //     pol.institution_id as self_insti_id,
          //     ii.type,
          //     um.phone_number_id
          //   from
          //     user_master um
          //     left join user_master self_um on self_um.id = $2
          //     left join phase_of_life self_pol on self_pol.id = um.curr_pol_id
          //     left join institution ii on ii.id=pol.institution_id
          //     left join phase_of_life pol on pol.id = um.curr_pol_id
          //     left join lateral (
          //       select
          //         upc.sub_category_id,
          //         upc.main_category_id,
          //         qsc.val as sub_cat_val.upc.score
          //       from
          //         user_preferred_categories upc
          //         left join question_sub_category qsc on qsc.id = upc.sub_category_id
          //       where
          //         upc.for_pn_id = um.phone_number_id
          //         and upc.inactive is not true
          //         and upc.sub_category_id is not null
          //     ) as upc
          //   where
          //     um.id = $1
          //   `,
          //   [eventData.to_user_id, eventData.from_user_id],
          // );

          // console.log({ data });

          const { mainCategoriesToScoreMap, subCategoryIdToScoreMap } =
            this.getScoreToCategory(
              data,
              eventData.event_type,
              preProcessingData,
            );

          const params = [];
          let paramn = 0;
          const paramsStr = [];

          data.data.map((r) => {
            params.push(
              ...[
                eventData.from_user_id,
                preProcessingData.phone_number_id,
                r.main_category_id,
                r.main_category_id != 1
                  ? mainCategoriesToScoreMap[r.main_category_id]
                  : r.sub_category_id,
                subCategoryIdToScoreMap[r.sub_cat_val] || 1,
                subCategoryIdToScoreMap[r.sub_cat_val] || 1,
              ],
            );
            paramsStr.push(
              `($${++paramn}::int,$${++paramn}::int,$${++paramn}::int,$${++paramn}::int,$${++paramn}::float,$${++paramn}::float)`,
            );
          });

          const subCatIdToVal = {};
          const catIdToval = {};

          data.data.map((r) => {
            subCatIdToVal[r.sub_category_id] = r.sub_cat_val;
          });

          if (data.data.length)
            await this.dataSource.transaction(async (qq) => {
              const dbResponse = await qq.query(
                `
              with
                updt_existing_relations as (
                  update
                    user2_user_data
                  set
                    score = user2_user_data.score + 1,
                    count = user2_user_data.count + 1, inactive = null
                  where
                    user2_user_data.user_1_id = $1
                    and user2_user_data.to_pn_id = $2 returning user2_user_data.question_category_id,user2_user_data.question_subcategory_id,
                    user2_user_data.score
                ),
                format_query AS (
                    SELECT * FROM (
                      VALUES ${paramsStr.join(',')}  
                    ) AS t(user_1_id, to_pn_id, question_category_id, question_subcategory_id, count, score)
                  ),
                  insrt_new_relations_not_null AS (
                    INSERT INTO user2_user_data(
                      user_1_id,
                      to_pn_id,
                      question_category_id,
                      question_subcategory_id,
                      count,
                      score
                    )
                    SELECT * FROM format_query where question_subcategory_id IS NOT NULL
                    ON CONFLICT (user_1_id, to_pn_id, question_category_id, question_subcategory_id)
                      WHERE question_subcategory_id IS NOT NULL
                      DO NOTHING
                    RETURNING question_category_id,question_subcategory_id, score
                  ),
                  insrt_new_relations_null AS (
                    INSERT INTO user2_user_data(
                      user_1_id,
                      to_pn_id,
                      question_category_id,
                      question_subcategory_id,
                      count,
                      score
                    )
                    SELECT * FROM format_query where question_subcategory_id IS NULL
                    ON CONFLICT (user_1_id, to_pn_id, question_category_id)
                      WHERE question_subcategory_id IS NULL
                      DO NOTHING
                    RETURNING question_category_id,question_subcategory_id, score
                  )
                   select
                     *
                   from
                     updt_existing_relations
                 union all
                 select * from insrt_new_relations_not_null
                 union all
                 select * from insrt_new_relations_null
                  `,
                params,
              );

              let promises = [];
              dbResponse.map((r) => {
                const key =
                  eventData.from_user_id +
                  (subCatIdToVal[r.question_subcategory_id] ||
                    this.categories[r.question_category_id]);

                const body = [r.score, preProcessingData.phone_number_id];
                promises.push(this.redisClient.zadd(key, ...body));
              });

              await Promise.all(promises);
            });
        }

        await this.redisClient.zrem(this.appName, lastItem);
        await this.redisClient.del(singleDataKey);
      }
    }
  }

  getScoreToCategory(
    data: powerUserInterface,
    event_type: U2uEventsTypes,
    preProcessingData: {
      phone_number_id: number;
      gender: GenderEnum;
      self_gender: GenderEnum;
      self_grade: GradeStatusEnum;
      self_insti: number;
      self_insti_type: InstitutionTypeEnum;
      other_user_insti: number;
      other_user_grade_status: GradeStatusEnum;
    },
  ) {
    const subCategoryIdToScoreMap = {};
    const mainCategoriesToScoreMap = {};

    let sameGender = false;

    const distanceKeysObjs = this.createGradeGenderDistanceObjs({
      gender: preProcessingData.self_gender,
      grade_status: preProcessingData.self_grade,
      insti_type: preProcessingData.self_insti_type,
    });

    const orderDict: {
      [key: string]: {
        grade: string;
        gender: GenderEnum;
        score: number;
      };
    } = {};
    distanceKeysObjs.map((r, idx) => {
      orderDict[r.grade + '_' + r.gender] = r;
    });

    data.data.map((r) => {
      const grades = [
        preProcessingData.self_grade,
        ...(measure[preProcessingData.self_insti_type][
          preProcessingData.self_grade
        ] || []),
      ];
      const { max, min } = U2uEventsToCategoryPowerPercentage[event_type];
      const distance =
        preProcessingData.other_user_insti != preProcessingData.self_insti
          ? 0.05
          : (100 -
              this.calculatePercentage(
                max,
                min,
                grades.findIndex(
                  (grade) => grade == preProcessingData.other_user_grade_status,
                ),
                1,
              )) /
            100;
      if (r.main_category_id == 1) {
        subCategoryIdToScoreMap[r.sub_cat_val] =
          (subCategoryIdToScoreMap[r.sub_cat_val] ?? 0) +
          r.chances *
            distance *
            (orderDict[r.from_grade + '_' + r.from_gender]?.score ?? 1);
      }
    });

    // as of now adding crush and flirt to +1 if cross gender
    //! add condition of same grade when seems neccesary

    if (
      (preProcessingData.gender == GenderEnum.male &&
        preProcessingData.self_gender == GenderEnum.female) ||
      (preProcessingData.gender == GenderEnum.female &&
        preProcessingData.self_gender == GenderEnum.male)
    ) {
      Object.keys(this.categories).map((r) => {
        if (this.categories[r] != 'general') {
          mainCategoriesToScoreMap[r] = 23;
        }
      });
    }

    return { subCategoryIdToScoreMap, mainCategoriesToScoreMap };
  }

  calculatePercentage(
    maxValue = 25,
    min_value = 5,
    index: number,
    devider: number,
  ) {
    if (index < min_value) index = min_value;
    if (index > maxValue) index = maxValue;

    const perBlock = 100 / devider;

    return (index / (maxValue / devider)) * perBlock;
  }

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

    return {
      chances,
      productLeastInterval:
        productLeastInterval == Infinity ? null : productLeastInterval,
      types,
      remove_until_timestamp_epoch,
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

  // little different tempGrade too just becase of invite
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
      let tempGrade: any;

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

      dbResult.map((r: { institution_id: any; grade_status: any }) => {
        tempInstitutionId = tempInstitutionId ?? r.institution_id;
        tempGrade = tempGrade ?? r.grade_status;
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

        // console.log({ tempGrade });

        missedCategories.map((cate) => {
          toReturn[r]['data'].push({
            chances: 0,
            from_grade: userData[r]?.grade ?? tempGrade,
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

  createGradeGenderDistanceObjs(user: {
    grade_status: any;
    gender: any;
    insti_type: any;
  }) {
    let result: { grade: string; gender: GenderEnum; score: number }[] = [];

    const allGenders = [];

    const genders = [user.gender];

    if (user.gender == GenderEnum.male) {
      genders.push(...[GenderEnum.female, GenderEnum.nonbinary]);
    } else if (user.gender == GenderEnum.female) {
      genders.push(...[GenderEnum.male, GenderEnum.nonbinary]);
    } else {
      genders.push(...[GenderEnum.male, GenderEnum.female]);
    }

    ['grade', 'gender'].map((root) => {
      if (root == 'grade') {
        genders.map((r) => {
          result.push({ grade: user.grade_status, gender: r, score: 1 });
        });
      } else {
        measure[user.insti_type]?.[user.grade_status].map((r) => {
          genders.map((gen) => {
            result.push({ gender: gen, grade: r, score: 0 });
          });
        });
      }
    });

    const max = 25;
    const min = 0;

    result.map((r, idx) => {
      if (!r.score) {
        const percentage = this.calculatePercentage(
          result.length - 3,
          0,
          idx,
          2,
        );

        r.score = percentage * max;
      }
    });

    return result;
  }

  createDistanceKey(
    user: { insti_id: any; grade_status: any; gender: any; insti_type: any },
    question_subtype,
  ) {
    const dict = {};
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

    const info = await esClient.info();
    console.log('Connected to Elasticsearch', info);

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
