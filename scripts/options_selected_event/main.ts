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

// * DONE number of drips (user_master and phone number)

initializeConfig();
async function initializeConfig() {
  const envConfig = dotenv.parse(fs.readFileSync('.env'));

  for (const key in envConfig) {
    process.env[key] = envConfig[key];
  }
}

const crushTypeLevelUpThreshold = 5;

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

export enum GenderEnum {
  male,
  female,
  nonbinary,
}

const levelsToId = {
  1: 'clevel5',
  2: 'clevel4',
  3: 'clevel3',
  4: 'clevel2',
  5: 'clevel1',
  6: 'flevel5',
  7: 'flevel4',
  8: 'flevel3',
  9: 'flevel2',
  10: 'flevel1',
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

export interface NewUserEventData {
  from_user_id: number;
  from_pn_id: number;
  from_grade: string;
  from_gender: number;
  institution_id: number;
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
}
export interface OptionsPickedEventData {
  from_number_id: number;
  number_id: string;
  time: string;
  first_distance_key: string;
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
}

interface pollsNew {
  for_user_id: number;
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
    const set = eventDataListenerNameEnum.options_selected_events;
    const randomSufffix = Math.random();
    this.appName = set + randomSufffix;
    this.mainForRedis = set;

    console.log(`Application starting ${this.appName}...`);
    await this.pickedEvent();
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

    data.map((r: { id: string | number; val: any }) => {
      this.categories[r.id] = r.val;
    });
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

  async pickedEvent() {
    while (true) {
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
        // personalized score (increment) update count (will be decayed hourly)
        // update gloabal score by 1
        // update preferred category count + score
        // skip to attemp ratio
        // decrease special user power by 33.33%

        const singleDataKey = this.mainForRedis + lastItem + 'data';
        const eventData: {
          activity_id: number;
          self_user_id: number;
          time: string;
        } = JSON.parse(await this.redisClient.get(singleDataKey));

        const optionsData = await this.dataSource.query(
          `
           select
        pnr.id as number,
        um.id as user_master_id,
        self_um.gender,
        self_um.phone_number_id as self_pn_id,
        pol.grade_status,
        pol.institution_id,
        ao.selected,
        qsc.val as sub_cat,
        qsc.id as sub_cat_id,
        qc.val as cat,
        qc.id as cat_id,
        ii.type as insti_type,
        ao.selected_from_type,
        ao.key_category
      from
        activities_options ao
        left join activities_options aoo on aoo.activity_id = $1
        and aoo.selected = true
        left join user_master um on um.id = ao.user_id
        left join contact_book cb on cb.id = ao.contact_id
        inner join phone_number pnr on pnr.id = CASE
          WHEN um.id is not null then um.phone_number_id
          else cb.phone_number_id
        end
        inner join activity aa on aa.id = $1
        inner join question qq on qq.id = aa.question_id
        inner join question_category qc on qc.id = qq.question_category_id
        inner join question_sub_category qsc on qsc.id = qq.question_subcategory_id
        inner join user_master self_um on self_um.id = $2
        inner join phase_of_life pol on pol.id = self_um.curr_pol_id
        inner join institution ii on ii.id = pol.institution_id
      where
        ao.activity_id = $1
        and ao.order <= CASE WHEN aoo.order IS NOT NULL THEN aoo.order ELSE 4 END
            `,
          [eventData.activity_id, eventData.self_user_id],
        );

        if (optionsData.length) {
          const number_ids: any[] = [];
          let selectedNumberId;
          let selctedNumberSelectedFromType;
          let selectedNumberCategoryKey: any;
          let selectedUserMasterId;
          optionsData.map(
            (r: {
              selected: boolean;
              selected_from_type: any;
              number: any;
              key_category: any;
              user_master_id: any;
            }) => {
              if (r.selected == true) {
                selectedUserMasterId = r.user_master_id;
                selctedNumberSelectedFromType = r.selected_from_type;
                selectedNumberId = r.number;
                selectedNumberCategoryKey = r.key_category;
              }
              number_ids.push(r.number);
            },
          );

          const keys = this.createDistanceKey(
            {
              gender: optionsData[0].gender,
              grade_status: optionsData[0].grade_status,
              insti_id: optionsData[0].institution_id,
              insti_type: optionsData[0].insti_type,
            },
            optionsData[0].sub_cat,
          );

          let personalizedData = await this.personalizedData(
            eventData.self_user_id,
            optionsData[0].sub_cat,
            number_ids,
          );
          let globalData = await this.getGlobaldata(keys, number_ids);

          const finalScore = {};
          const personalScore = {};

          let maxScore = 0;
          number_ids.map((r) => {
            const score = personalizedData[r] ?? globalData[r] ?? 0;
            finalScore[r] = score;
            personalScore[r] = personalizedData[r] ?? 0;

            maxScore = maxScore > score ? score : maxScore;
          });

          // update score
          // could have used formula but agar select kiya to us bande se upar hi isma score hona chahiye?
          // flirt and crush handling
          let personalizedSubCategoryId = optionsData[0].sub_cat_id;
          let personalizedCategoryId = optionsData[0].cat_id;
          let delta = 0;
          // console.log({ cat: optionsData[0].cat });
          if (selectedNumberId) {
            if (optionsData[0].cat == 'crush') {
              delta = 1;
              // TODO: single user can update the score other might not like it fix it
              const thisCatFinalScore = personalScore[selectedNumberId] + 1;
              if (thisCatFinalScore > crushTypeLevelUpThreshold) {
                personalizedSubCategoryId = this.getNextEvent(
                  personalizedSubCategoryId,
                );
                delta = 0;
              }
            } else {
              delta = Math.abs(maxScore - finalScore[selectedNumberId]) + 1;
            }
          }

          let selectedAlreadyIncremented = false;
          let selectedAlreadyIncrementedForSpecial = false;

          await this.dataSource.transaction(async (qq) => {
            // TODO: inactive when reactivation limit is hit
            let promises = [];
            for (let i = 0; i < optionsData.length; i++) {
              const r = optionsData[i];

              const globalKey = `global_increment_from_${r.sub_cat_id}_${eventData.self_user_id}_${r.number}`;
              const alreadyIncremented = (await this.redisClient.get(globalKey))
                ? true
                : false;
              // const alreadyIncremented = (await this.redisClient.get(globalKey))
              //   ? false
              //   : false;
              if (!alreadyIncremented) {
                await this.redisClient.setex(globalKey, 6 * 60 * 60, 1);
              }

              if (r.selected) {
                const specialKey = `special_increment_from_${r.sub_cat_id}_${eventData.self_user_id}_${r.number}`;
                // const alreadyIncrementedSpecial = (await this.redisClient.get(
                //   specialKey,
                // ))
                //   ? false
                //   : false;
                const alreadyIncrementedSpecial = (await this.redisClient.get(
                  specialKey,
                ))
                  ? true
                  : false;
                if (!alreadyIncrementedSpecial) {
                  await this.redisClient.setex(specialKey, 3 * 60 * 60, 1);
                }
                selectedAlreadyIncrementedForSpecial =
                  alreadyIncrementedSpecial;
              }

              // const setForGlobal = await this.redisClient.set(`global_set_from: ${}`)

              if (!r.selected) {
                const param1 = [
                  eventData.self_user_id,
                  r.number,
                  r.cat_id,
                  r.sub_cat_id,
                ];
                const param2 = [
                  r.cat_id,
                  r.sub_cat_id,
                  r.number,
                  r.grade_status,
                  r.gender,
                ];
                promises.push(
                  ...[
                    qq.query(
                      `
                          UPDATE
                          user2_user_data
                        set
                          chances = user2_user_data.chances + 1,
                          reactivation_chance = CASE WHEN round(score) = 0 AND count > 0 THEN CASE WHEN user2_user_data.reactivation_chance + 1 = 3 THEN 4 ELSE user2_user_data.reactivation_chance + 1 END ELSE user2_user_data.reactivation_chance END,
                          last_reactivation_chance = CASE WHEN round(score) = 0 AND count > 0 THEN now() ELSE user2_user_data.last_reactivation_chance END,
                          inactive = CASE WHEN user2_user_data.reactivation_chance + 1 = 3 THEN true else null end
                        where
                          user2_user_data.user_1_id = $1
                          and user2_user_data.to_pn_id = $2
                          and user2_user_data.question_category_id = $3
                          and (user2_user_data.question_subcategory_id = $4 OR user2_user_data.question_subcategory_id IS NULL)
                          `,
                      param1,
                    ),
                    alreadyIncremented
                      ? null
                      : qq.query(
                          `
                        UPDATE
                          user_preferred_categories
                        set
                          chances = user_preferred_categories.chances + 1,
                          reactivation_chance = CASE WHEN round(score) = 0 AND count > 0 THEN CASE WHEN user_preferred_categories.reactivation_chance + 1=3 THEN 4 ELSE user_preferred_categories.reactivation_chance + 1 END ELSE user_preferred_categories.reactivation_chance END,
                          last_reactivation_chance = CASE WHEN round(score) = 0 AND count > 0  THEN now() ELSE user_preferred_categories.last_reactivation_chance END,
                          inactive = CASE WHEN user_preferred_categories.reactivation_chance + 1 = 3 THEN true else null end
                        where
                          user_preferred_categories.main_category_id = $1
                          and (user_preferred_categories.sub_category_id = $2 OR user_preferred_categories.sub_category_id is null)
                          and user_preferred_categories.for_pn_id = $3
                          and user_preferred_categories.from_grade = $4
                          and user_preferred_categories.from_gender = $5
                          `,
                          param2,
                        ),
                  ],
                );
              } else {
                selectedAlreadyIncremented = alreadyIncremented;
              }
            }

            // console.log('promseeing await');
            await Promise.all(promises);
            // personalized

            if (selectedNumberId) {
              await qq.query(
                `
          WITH yaps AS (
                UPDATE user_master
                SET num_of_flames = user_master.num_of_flames + 1
                WHERE user_master.phone_number_id = $1::int
              )
              INSERT INTO phone_invite_data (drips_count, institution_id, phone_number_id)
              VALUES (
                1,
                $2::int, 
                $1::int
              )
              ON CONFLICT (institution_id, phone_number_id)
              DO UPDATE
                SET
                drips_count = EXCLUDED.drips_count + 1
              `,
                [selectedNumberId, optionsData[0].institution_id],
              );
              await this.esClient.update(
                {
                  index: ElasticSearchEnumValues.ci_idx,
                  id: selectedNumberId,
                  body: {
                    script: {
                      source: `
                      if (ctx._source.containsKey('drips_count')) {
                        ctx._source.drips_count++;
                      } else {
                        ctx._source.drips_count = 1;
                      }
                    `,
                      lang: 'painless',
                    },
                  },
                },
                { ignore: [404], maxRetries: 100 },
              );
              let updatedScore = (
                await qq.query(
                  `
               INSERT INTO user2_user_data (
                  user_1_id,
                  to_pn_id,
                  question_category_id,
                  question_subcategory_id,
                  count,
                  score,
                  last_choosen_time
                ) VALUES (
                  $2,
                  $3,
                  $4,
                  $5,
                  1::int,
                  $1::float8,
                  now()
                )
                ON CONFLICT (user_1_id, to_pn_id, question_category_id, question_subcategory_id) where question_subcategory_id is not null
                DO UPDATE SET
                  count = user2_user_data.count + EXCLUDED.count,
                  score = user2_user_data.score + EXCLUDED.score,
                  chances = 0,
                  inactive = null,
                  reactivation_chance=0,
                  last_choosen_time=now()
                RETURNING score, count;

                `,
                  [
                    delta,
                    eventData.self_user_id,
                    selectedNumberId,
                    personalizedCategoryId ?? optionsData[0].cat_id,
                    personalizedSubCategoryId,
                  ],
                )
              )[0];

              // update redis
              await this.redisClient.zadd(
                eventData.self_user_id + optionsData[0].sub_cat,
                updatedScore.score,
                selectedNumberId,
              );

              // global update
              //   update es

              if (
                !selectedAlreadyIncrementedForSpecial &&
                selctedNumberSelectedFromType == 'special'
              ) {
                // console.log({ selectedNumberCategoryKey });
                try {
                  const result = await this.esClient.update(
                    {
                      index: ElasticSearchEnumValues.special_user_scores_idx,
                      id: selectedNumberCategoryKey,
                      script: {
                        source: `
                    Map typeToDataMap = params.typeToDataHash; Map productTypes = params.productTypes; List types = ctx._source.user_types; long score = 0; long leastTime = Long.MAX_VALUE; long maxTime = Long.MIN_VALUE; for (int i = 0; i < types.size(); i++) { String type = types.get(i); long typeInterval = 60L * 60L * 1000L; if (productTypes.containsKey(type)) { if (ctx._source.containsKey('product_chance_interval') && ctx._source.product_chance_interval != null) { typeInterval = ((Number) ctx._source.product_chance_interval).longValue(); } } else if (typeToDataMap.containsKey(type)) { def typeData = typeToDataMap.get(type); if (typeData instanceof Map && typeData.containsKey('interval') && typeData.interval != null) { typeInterval = ((Number) typeData.interval).longValue(); } } leastTime = (long)Math.min(leastTime, typeInterval); maxTime = (long)Math.max(maxTime, typeInterval); } long currentTime = System.currentTimeMillis(); ctx._source.last_picked_time = currentTime + Math.round(0.75 * (double) maxTime);`,
                        params: {
                          typeToDataHash: userBoostSettingsTypeMap,
                          productTypes: {
                            1: 1,
                            2: 2,
                            3: 3,
                          },
                        },
                      },
                    },
                    { ignore: [404], maxRetries: 100 },
                  );
                  // const fs = require('fs');
                  // fs.writeFileSync('ratata', JSON.stringify(result));
                  // console.log({ result });
                } catch (e) {
                  // console.log({ e });
                  throw e;
                }
              }
              if (!selectedAlreadyIncremented) {
                const dbResult = await qq.query(
                  `
            INSERT INTO user_preferred_categories (
              for_pn_id,
              main_category_id,
              sub_category_id,
              choses,
              from_grade,
              from_gender,
              count,
              score,
              last_choosen_time
            ) VALUES (
            $2,
            $3,
            $4,
            $5,
            $6,
            $7,
            1::int,
            $1::float8,
            now()
            )
            ON CONFLICT (for_pn_id, main_category_id, sub_category_id, choses) where sub_category_id is not null
            DO UPDATE SET
              count = user_preferred_categories.count + EXCLUDED.count,
              score = user_preferred_categories.score + EXCLUDED.score,
              last_choosen_time=now(),
              inactive=null,
              chances=GREATEST(0,user_preferred_categories.chances-1)
            WHERE 
              user_preferred_categories.from_grade = EXCLUDED.from_grade
              AND user_preferred_categories.from_gender = EXCLUDED.from_gender
            RETURNING count, score;

            `,
                  [
                    1,
                    selectedNumberId,
                    optionsData[0].cat_id,
                    optionsData[0].sub_cat_id,
                    false,
                    optionsData[0].grade_status,
                    optionsData[0].gender,
                  ],
                );

                // console.log('upserting');

                await this.esClient.update({
                  id: selectedNumberId + optionsData[0].sub_cat,
                  index: ElasticSearchEnumValues.global_scores_idx,
                  doc: {
                    id: selectedNumberId + optionsData[0].sub_cat,
                    number_id: selectedNumberId,
                    category: keys[0],
                    score: dbResult[0]?.score,
                    count: dbResult[0]?.count,
                    on_app_id: selectedUserMasterId,
                  },
                  doc_as_upsert: true,
                });

                await qq.query(
                  `
            INSERT INTO user_preferred_categories (
              for_pn_id,
              main_category_id,
              sub_category_id,
              choses,
              from_grade,
              from_gender,
              count,
              score,
              last_choosen_time
            ) VALUES (
            $2,
            $3,
            $4,
            $5,
            $6,
            $7,
            1::int,
            $1::float8,
            now()
            )
            ON CONFLICT (for_pn_id, main_category_id, sub_category_id, choses) where sub_category_id is not null
            DO UPDATE SET
              count = user_preferred_categories.count + EXCLUDED.count,
              score = user_preferred_categories.score + EXCLUDED.score,
              last_choosen_time=now(),
              inactive=null,
              chances=GREATEST(0,user_preferred_categories.chances-1)
            WHERE 
              user_preferred_categories.from_grade = EXCLUDED.from_grade
              AND user_preferred_categories.from_gender = EXCLUDED.from_gender
            RETURNING count, score;

            `,
                  [
                    1,
                    optionsData[0].self_pn_id,
                    optionsData[0].cat_id,
                    optionsData[0].sub_cat_id,
                    true,
                    optionsData[0].grade_status,
                    optionsData[0].gender,
                  ],
                );
              }

              await this.pushEvent<eventDataListenerNameEnum.power_user_event>(
                `power_user_event_check_${selectedNumberId}_${Math.random()}`,
                {
                  event_type: PowerUserEventTypes.product_purchased,
                  for_number_id: selectedNumberId,
                  invited_number_id: null,
                },
                eventDataListenerNameEnum.power_user_event,
                new Date().getTime() + 60 * 1000,
              );

              // skip to attempt ratio
              await qq.query(
                `
            INSERT INTO
              skip_to_attempt_data(
                user_id,
                main_category_id,
                sub_category_id,
                count,
                date_of_the_week
              )
            VALUES
              ($1, $2, $3, 1, $4) on conflict (
                user_id,
                main_category_id,
                sub_category_id,
                date_of_the_week
              )
            DO
            UPDATE
            set
              count = skip_to_attempt_data.count + 1
            `,
                [
                  eventData.self_user_id,
                  optionsData[0].cat_id,
                  optionsData[0].sub_cat_id,
                  new Date(eventData.time).getDay(),
                ],
              );
            }
          });
        }
        await this.redisClient.zrem(this.appName, lastItem);
        await this.redisClient.del(singleDataKey);
      } else {
        await randomRangeSleep(30, 20);
      }
    }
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
    let types: any[] = [];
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

    // TODO: test this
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
  totalScoreCalculator(
    feature = null,
    featureEndTime = null,
    has_invite = 0,
    has_been_invited = 0,
  ) {
    const productToCounts = {
      premium0: 15, // expired
      premium1: 10, // end week
      premium2: 5, // normal
      reveal0: 7,
      reveal1: 6,
      reveal2: 5,
      hint0: 2,
      hint1: 2,
      hint2: 2,
    };

    const productToExpiryDays = {
      premium: 3,
      reveal: 1,
      hint: 0.5,
    };

    const isInTheEnd = featureEndTime
      ? (new Date(featureEndTime).getTime() - new Date().getTime()) /
          (24 * 60 * 60 * 1000) >
        (productToExpiryDays[feature] ?? 1)
      : false;

    const isExpired = featureEndTime
      ? new Date(featureEndTime) < new Date()
      : false;

    let productKeyForCount = feature;
    if (isInTheEnd) {
      productKeyForCount += '0';
    } else if (isExpired) {
      productKeyForCount += '1';
    } else {
      productKeyForCount += '2';
    }

    let totalCount = 0;

    totalCount += feature ? productToCounts[productKeyForCount] : 0;

    totalCount += has_invite;
    totalCount += 2 * (has_been_invited ?? 0);

    return {
      totalCount,
      product_total_count: productToCounts[productKeyForCount],
    };
  }

  async getNextEvent(currEvent: number) {
    const maxLevel = 5;
    let newLevel = currEvent >= maxLevel ? currEvent : currEvent + 1;

    return { newLevel };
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
                def priorityMap = params.keys;
                def category = doc['category'].value;
                if (priorityMap.containsKey(category)) {
                  return priorityMap.get(category);
                }
                return 0;
              `,
              params: {
                keys: keys.reduce((acc, item, idx) => {
                  acc[item] = (keys.length - idx) * 100;
                  return acc;
                }, {}),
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

    return scores_data;
  }

  createDistanceKey(
    user: { insti_id: any; grade_status: any; gender: any; insti_type: any },
    question_subtype: any,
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
