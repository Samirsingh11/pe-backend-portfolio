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

// TODO: continious events group by for data processing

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

interface powerUserInterface {
  for_pn_id: number;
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

interface deviceEventsInterface {
  user_id?: number;
  currentPage?: string;
  eventTIme: string;
  isAppInForeground?: boolean;
  social_apps?: string[];
  device_id?: string;
  end_session?: boolean;
  engagement_type: string;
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
    const set = eventDataListenerNameEnum.device_local_events;
    const randomSufffix = Math.random();
    this.appName = set + randomSufffix;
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

  async pushEvent<K extends eventDataListenerNameEnum>(
    event_key: string,
    event_data_obj: EventDataMapping[K],
    event_name: K,
    score = new Date().getTime(),
  ) {
    const singleDataKey = event_name + event_key + 'data';

    const members = [
      !Number.isNaN(score) ? new Date().getTime() : score,
      event_key,
    ];
    if (event_name == eventDataListenerNameEnum.options_picked_events) {
    }

    await this.redisClient.set(singleDataKey, JSON.stringify(event_data_obj));
    await this.redisClient.zadd(event_name, ...members);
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
        // console.log(lastItem);
        const singleDataKey = this.mainForRedis + lastItem + 'data';
        const eventData: deviceEventsInterface = JSON.parse(
          await this.redisClient.get(singleDataKey),
        );

        // logic
        // ! only processing golden tiemzone
        // ! pending page pattern agg
        // ! updt social apps every x diff

        let skipEvent = false;

        if (eventData && eventData.user_id) {
          const userData = await this.dataSource.query(
            `
        select
          um.id
        from
          user_master um
          inner join phone_number pnr on pnr.id = um.phone_number_id
          and not pnr.number ::text ~ '^1'
                    
          where um.id=$1
            `,
            [eventData.user_id],
          );

          if (!userData[0]?.id) {
            skipEvent = true;
          }
        }

        if (eventData) {
          console.log({
            eventTIme: eventData.eventTIme,
            server_time: new Date().getTime(),
            eventTimeParsed: new Date(eventData.eventTIme).toISOString(),
          });
        }

        if (eventData && eventData.eventTIme && !skipEvent) {
          // push self event after 5 min mark session close
          if (!eventData.end_session) {
            await this.pushEvent<eventDataListenerNameEnum.device_local_events>(
              `terminate_session_events_${eventData.device_id}`,
              { ...eventData, end_session: true },
              eventDataListenerNameEnum.device_local_events,
              new Date(eventData.eventTIme).getTime() + 5 * 60 * 1000,
            );
          }

          // per user sorted set page start date desc
          const user_page_data_key = `user_page_events_${eventData.device_id}`;
          const lastPageData = await this.redisClient.zrevrange(
            user_page_data_key,
            0,
            0,
            'WITHSCORES',
          );

          const lastPage = lastPageData?.[0];
          const lastPageScore = +lastPageData?.[1];

          if (eventData && eventData.user_id) {
            await this.dataSource.query(
              `
            WITH
              input_params AS (
                SELECT
                  (select
                      um.phone_number_id
                    from
                      user_master um
                    where
                      um.id = $1::integer)::integer AS pn_id,
                  $2 AS day_of_the_week,
                  $3 ::timestamp AS event_time
              ),
              existing_data AS (
                SELECT
                golden_time_data.id,
                golden_time_data.pn_id,
                golden_time_data.day_of_the_week ::varchar,
                golden_time_data.last_active,
                golden_time_data.start_timestamp,
                golden_time_data.end_timestamp,
                golden_time_data.count
                FROM
                  golden_time_data
                WHERE
                  pn_id = (
                    SELECT
                      pn_id
                    FROM
                      input_params
                  )
                  AND day_of_the_week = (
                    SELECT
                      day_of_the_week
                    FROM
                      input_params
                  )
                  -- store only time not date
                  AND (start_timestamp >= (
                    SELECT
                      event_time
                    FROM
                      input_params
                  ) - interval '1 week' OR end_timestamp >= (select event_time from input_params))
              UNION ALL
                SELECT
                  nextval('golden_time_data_id_seq') as id,
                  pn_id as pn_id,
                  day_of_the_week as day_of_the_week,
                  event_time as last_active,
                  event_time as start_timestamp,
                  event_time as end_timestamp,
                  1 as count
                FROM
                  input_params
              ),
              time_windows AS (
                SELECT
                  id,
                  pn_id,
                  day_of_the_week,
                  start_timestamp,
                  end_timestamp,
                  last_active,
                  count,
                  CASE
                    WHEN lead(start_timestamp) OVER (
                      ORDER BY
                        start_timestamp
                    ) IS NOT NULL
                    AND lead(start_timestamp) OVER (
                      ORDER BY
                        start_timestamp
                    ) <= end_timestamp + interval '5 minutes' THEN 0
                    ELSE 1
                  END AS new_window
                FROM
                  existing_data
              ),
              clustered_windows AS (
                SELECT
                  id,
                  pn_id,
                  day_of_the_week,
                  start_timestamp,
                  end_timestamp,
                  last_active,
                  count,
                  sum(new_window) OVER (
                    ORDER BY
                      start_timestamp
                  ) AS cluster_id
                FROM
                  time_windows
              ),
              merged_windows AS (
                SELECT
                  (
                    ARRAY_AGG(
                      id
                      ORDER BY
                        count DESC
                    )
                  ) [1] AS id,
                  pn_id,
                  day_of_the_week,
                  min(start_timestamp) AS start_timestamp,
                  max(end_timestamp) AS end_timestamp,
                  max(last_active) AS last_active,
                  sum(count) AS total_count,
                  sum(
                    count * extract(
                      epoch
                      from
                        start_timestamp
                    )
                  ) / sum(count) AS weighted_start,
                  sum(
                    count * extract(
                      epoch
                      from
                        end_timestamp
                    )
                  ) / sum(count) AS weighted_end,
                  array_remove(
                    ARRAY_AGG(id),
                    (
                      ARRAY_AGG(
                        id
                        ORDER BY
                          count DESC
                      )
                    ) [1]
                  ) AS ids_to_delete
                FROM
                  clustered_windows
                GROUP BY
                  pn_id,
                  day_of_the_week,
                  cluster_id
              ),
              final_data AS (
                SELECT
                  id,
                  pn_id,
                  day_of_the_week,
                  -- off shiting if big diffference like 10 min
                  to_timestamp(
                    CASE
                      WHEN FALSE AND weighted_start < extract(
                        epoch
                        from
                          start_timestamp
                      ) - 600 THEN weighted_start
                      ELSE extract(
                        epoch
                        from
                          start_timestamp
                      )
                    END
                  ) AS start_timestamp,
                   -- off shiting if big diffference like 10 min
                  to_timestamp(
                    CASE
                      WHEN FALSE AND weighted_end > extract(
                        epoch
                        from
                          end_timestamp
                      ) + 600 THEN weighted_end
                      ELSE extract(
                        epoch
                        from
                          end_timestamp
                      )
                    END
                  ) AS end_timestamp,
                  last_active,
                  -- how many times reactivated in 12 hour window basically day wise right
                  CASE
                    WHEN (
                      SELECT
                        event_time
                      FROM
                        input_params
                    ) - last_active >= interval '12 hours' THEN total_count + 1
                    ELSE total_count
                  END AS count
                FROM
                  merged_windows
              ),
              updt_data as (
                INSERT INTO
                  golden_time_data (
                    id,
                    pn_id,
                    day_of_the_week,
                    start_timestamp,
                    end_timestamp,
                    last_active,
                    count
                  )
                SELECT
                  id,
                  pn_id,
                  day_of_the_week,
                  start_timestamp,
                  end_timestamp,
                  last_active,
                  count
                FROM
                  final_data ON CONFLICT (id)
                DO
                UPDATE
                SET
                  start_timestamp = LEAST(
                    golden_time_data.start_timestamp,
                    EXCLUDED.start_timestamp
                  ),
                  end_timestamp = GREATEST(
                    golden_time_data.end_timestamp,
                    EXCLUDED.end_timestamp
                  ),
                  last_active = GREATEST(
                    golden_time_data.last_active,
                    EXCLUDED.last_active
                  ),
                  count = CASE
                    WHEN EXCLUDED.last_active - golden_time_data.last_active >= interval '12 hours' THEN golden_time_data.count + 1
                    ELSE golden_time_data.count
                  END RETURNING *
              )
            DELETE FROM
              golden_time_data
            WHERE
              id = ANY(
                SELECT
                  unnest(ids_to_delete)
                FROM
                  merged_windows
              );
            `,
              [
                eventData.user_id,
                new Date(eventData.eventTIme).getDay().toString(),
                eventData.eventTIme,
              ],
            );
          }

          if (lastPage != eventData.currentPage || eventData.end_session) {
            if (eventData.engagement_type) {
              let lastPage = (
                await this.redisClient.zrevrange(
                  user_page_data_key,
                  0,
                  new Date(eventData.eventTIme).getTime(),
                )
              )[0];

              lastPage ??= 'NULL';

              eventData.currentPage = lastPage;

              if (eventData.end_session) {
                eventData.engagement_type = null;
              }
            }
            if (eventData.device_id || eventData.user_id) {
              await this.dataSource.query(
                `UPDATE user_detailed_data set user_id=null where user_id=$1 and (user_detailed_data.current_device_id!=$2 OR user_detailed_data.current_device_id is null)`,
                [eventData.user_id, eventData.device_id],
              );
              await this.dataSource.query(
                `
              with data as (
   
    INSERT INTO
      user_detailed_data(
        user_id,
        current_device_id,
        update_datetime,
        total_time_spent_cummulative_ms,
        last_sesstion_start_time,
        last_active_time,
        session_seq
      )
    VALUES
      ($5, $8, now(), 0, $2, $2, 1) ON CONFLICT (current_device_id)
    DO
    UPDATE
    set
      user_id = $5,
      total_time_spent_cummulative_ms = CASE
        WHEN $2 ::timestamp - user_detailed_data.last_active_time >= interval '5 minutes' THEN user_detailed_data.total_time_spent_cummulative_ms
        ELSE COALESCE(
          user_detailed_data.total_time_spent_cummulative_ms,
          0
        ) + (
          EXTRACT(
            EPOCH
            FROM
              (
                $2 ::timestamp - user_detailed_data.last_active_time
              )
          ) * 1000
        )
      END,
      last_sesstion_start_time = CASE
        WHEN $2 ::timestamp - user_detailed_data.last_active_time >= interval '5 minutes' THEN $2 ::timestamp
        ELSE user_detailed_data.last_sesstion_start_time
      END,
      last_active_time = $2 ::timestamp,
      session_seq = CASE
        WHEN $2 ::timestamp - user_detailed_data.last_active_time >= interval '5 minutes' THEN 0 ::integer
        ELSE COALESCE(user_detailed_data.session_seq, 0) + 1
      END RETURNING session_seq
  )
select
  update_page_stats(
    $1 ::varchar,
    $2 ::timestamp,
    $3 ::BIGINT,
    $4 ::varchar,
    $6 ::varchar,
    $7 ::boolean,
    data.session_seq ::INTEGER
  )
from
  data

                `,
                [
                  eventData.currentPage,
                  new Date(eventData.eventTIme).toISOString(),
                  eventData.engagement_type
                    ? null
                    : lastPageScore
                    ? new Date(eventData.eventTIme).getTime() -
                      new Date(lastPageScore).getTime()
                    : 0,
                  lastPage ?? 'start_app',
                  eventData.user_id,
                  eventData.engagement_type,
                  eventData.end_session,
                  eventData.device_id,
                ],
              );

              if (eventData.currentPage && eventData.currentPage != 'NULL')
                await this.redisClient.zadd(
                  user_page_data_key,
                  ...[
                    new Date(eventData.eventTIme).getTime(),
                    eventData.currentPage,
                  ],
                );

              // you data upto 1.5 hours
              await this.redisClient.expire(user_page_data_key, 1.5 * 60 * 60);
            }
          }

          //             await this.dataSource.query(
          //               `
          //            WITH
          //            insert_page_data as (
          // 	INSERT into page_data(page_name) VALUES ($4) on conflict (page_name) do nothing
          // ),
          //                    uddexists as (
          //         insert into
          //           "public"."user_detailed_data" (
          //             "current_device_id",
          //             "device_ids",
          //             "social_apps_installed",
          //             "update_datetime"
          //           )
          //         values
          //           ($5, '{}', '{}', now()) on conflict (current_device_id)
          //         do
          //           nothing
          //       ),
          //         input_data AS (
          //           SELECT
          //             dd.day_of_the_week,
          //             dd.event_time,
          //             dd.page_name,
          //             udd.last_page,
          //             udd.session_start_time,
          //             coalesce(udd.new_page_start_time,$3::timestamp) as new_page_start_time,
          //             coalesce(udd.last_page,'a') != dd.page_name AS is_page_switch,
          //             udd.session_page_pattern,
          //             udd.is_flushed,
          //             coalesce(udd.session_start_time,now() - interval '1 day') - dd.event_time::timestamp > INTERVAL '5 minutes' AS new_session
          //           FROM
          //             (
          //               VALUES
          //                 (
          //                   $2,
          //                   $3,
          //                   $4
          //                 )
          //             ) AS dd( day_of_the_week, event_time, page_name)
          //             LEFT JOIN user_detailed_data udd ON (udd.user_id = $1 OR udd.current_device_id = $5)
          //             limit 1
          //         ),
          //         update_pattern AS (
          //           UPDATE
          //             user_detailed_data
          //           SET
          //             session_page_pattern = CASE WHEN (select is_page_switch from input_data) is not true AND (select new_session from input_data) is not true THEN user_detailed_data.session_page_pattern ELSE (CASE
          //               WHEN (
          //                 SELECT
          //                   new_session
          //                 FROM
          //                   input_data
          //               ) IS TRUE THEN (
          //                 SELECT
          //                   id ::varchar
          //                 FROM
          //                   page_data pd
          //                 WHERE
          //                   pd.page_name = $4
          //               )
          //               ELSE CONCAT(
          //                 user_detailed_data.session_page_pattern,
          //                 '0',
          //                 (
          //                   SELECT
          //                     id ::varchar
          //                   FROM
          //                     page_data pd
          //                   WHERE
          //                     pd.page_name = $4
          //                 )
          //               )
          //             END) END,
          //             last_page=$4,
          //             session_start_time = CASE
          //               WHEN (
          //                 SELECT
          //                   new_session
          //                 FROM
          //                   input_data
          //               ) IS TRUE THEN $3::timestamp
          //               ELSE user_detailed_data.new_page_start_time
          //             END,
          //             last_active_time=$3::timestamp,
          //             new_page_start_time = CASE
          //               WHEN (
          //                 SELECT
          //                   is_page_switch
          //                 FROM
          //                   input_data
          //               ) is true THEN $3::timestamp
          //               ELSE user_detailed_data.new_page_start_time
          //             END
          //           WHERE
          //             (user_detailed_data.user_id = $1 OR user_detailed_data.current_device_id = $5)
          //         ),
          //        newins as (INSERT INTO
          //         page_pattern_data(pattern, freq, "lastUpdatedAt")
          //       SELECT
          //         (
          //           SELECT
          //             session_page_pattern
          //           FROM
          //             input_data
          //         ),
          //         1,
          //         $3::timestamp
          //       FROM
          //         input_data
          //       WHERE
          //         new_session IS TRUE
          //         and is_flushed is not true ON CONFLICT (pattern)
          //       DO
          //       UPDATE
          //       SET
          //         freq = page_pattern_data.freq + 1,
          //         "lastUpdatedAt" = $3::timestamp)
          //                   SELECT update_page_stats(
          //       $4 ::varchar,
          //       $3 ::timestamp,
          //       (
          //         EXTRACT(
          //           EPOCH
          //           FROM
          //             ($3::timestamp - idd.new_page_start_time)
          //         ) * 1000
          //       ) ::bigint,
          //       FALSE,
          //       FALSE
          //     )
          //           FROM
          //             input_data idd
          //           WHERE
          //             is_page_switch
          //             and ($3::timestamp - idd.new_page_start_time) > interval '0 milliseconds'
          //         ;
          //           `,
          //               [
          //                 eventData.user_id,
          //                 new Date().getDay(),
          //                 eventData.eventTIme,
          //                 eventData.currentPage,
          //                 eventData.device_id,
          //               ],
          //             );
        }

        await this.redisClient.zrem(this.appName, lastItem);
        await this.redisClient.del(singleDataKey);
      }
    }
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
