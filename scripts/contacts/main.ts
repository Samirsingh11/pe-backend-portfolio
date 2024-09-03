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
import { globalAgent } from 'http';
import { isEmail } from 'class-validator';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import { query } from 'express';

const execAsync = promisify(exec);

initializeConfig();
async function initializeConfig() {
  const envConfig = dotenv.parse(fs.readFileSync('.env'));
  for (const key in envConfig) {
    process.env[key] = envConfig[key];
  }
}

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
  ci_idx = 'ci_idx',
  insti_idx = 'insti_index',
  activity_idx = 'activity_idx',
  notif_idx = 'notif_idx',
  global_scores_idx = 'gobal_score_idx',
  special_user_scores_idx = 'special_user_scores_idx',
}

export enum PowerUserEventTypes {
  product_purchased,
  product_expired,
  invite_done,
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

export enum ContactBookDataType {
  name,
  email,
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

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    console.error(`Error: Environment variable ${envVar} is not set.`);
    process.exit(1);
  }
}

export class IndividualContactDto {
  names: string[];

  phone: string;

  country_code: string;

  is_valid: boolean;

  is_active: boolean;

  emails: string[];
}
export class CreateContactsInfoDto {
  contacts: IndividualContactDto[];

  force: boolean;
}

const AppDataSource = new DataSource({
  type: 'postgres',

  host: process.env.YAP_DB_NEW_IND_LOCAL_2_MASTER_DB_HOST,
  port: +process.env.YAP_DB_NEW_IND_LOCAL_2_MASTER_DB_PORT,
  username: process.env.YAP_DB_NEW_IND_LOCAL_2_DATABASE_USERNAME,
  password: process.env.YAP_DB_NEW_IND_LOCAL_2_DATABASE_PASSWORD,
  database: process.env.YAP_DB_NEW_IND_LOCAL_2_DATABASE_DEFAULTDB,

  logging: true,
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

interface powerUsereventData {
  for_number_id: number;
  event_type: PowerUserEventTypes;
  invited_number_id: number;
}

interface CreateContactsInterface {
  for_user_id: number;
  contacts: CreateContactsInfoDto;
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
    : K extends eventDataListenerNameEnum.contacts_save_event
    ? CreateContactsInterface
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
    const set = eventDataListenerNameEnum.contacts_save_event;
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
    this.categories = {};
    if (
      this.lastCategoriesRefresh != null &&
      new Date().getTime() - new Date(this.lastCategoriesRefresh).getTime() <
        60 * 1000
    ) {
      return;
    }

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
        const eventData: CreateContactsInterface = JSON.parse(
          await this.redisClient.get(singleDataKey),
        );

        console.log({ eventData });

        const result = this.uploadContactHandler({
          contact: eventData.contacts,
          user_id: eventData.for_user_id,
        });

        if (result) {
          console.log({ result });
          // on complete create options
          await this.redisClient.zrem(this.appName, lastItem);
          await this.redisClient.del(singleDataKey);
        }
      }
    }
  }

  async uploadContactHandler(data: {
    user_id: number;
    contact: CreateContactsInfoDto;
  }) {
    const fs = require('fs');
    fs.writeFileSync('contact_sync_test', JSON.stringify(data.contact));
    let user_id = data.user_id;
    let contacts_data = data.contact;
    contacts_data.contacts = contacts_data.contacts;

    const phoneToContactData: { [key: number]: IndividualContactDto } = {};
    contacts_data.contacts.map((r) => {
      r.phone = r.phone.replace(/\D/g, '');
      if (phoneToContactData[r.phone]) {
        phoneToContactData[r.phone] += r;
      } else {
        phoneToContactData[r.phone] = r;
      }
    });

    let all_list = [];
    contacts_data.contacts.map((r) => {
      r.names = r.names.map((r) => r.toLowerCase());
      r.emails = r.emails.map((r) => r.toLowerCase());

      // removing redundant info
      r.names.map(
        (name) =>
          name
            .toLowerCase()
            .split(' ')
            .map((nm_sp) =>
              all_list.push(
                nm_sp
                  .trim()
                  .split(/\s/)
                  .filter((r) => r)
                  .join(' '),
              ),
            ),

        r.emails.map((email) => {
          if (isEmail(email)) {
            all_list.push(...email.trim().split('@'));
          }
        }),
      );
    });

    let names_set = new Set(all_list);
    all_list = [...names_set];

    let result = await this.dataSource.query(
      `
WITH check_data AS (
    SELECT
        dd.name,
        doo.id
    FROM
        (
            VALUES  
            ${all_list.map((r, idx) => `($${idx + 1})`)}
        ) AS dd(name)
        LEFT JOIN data_optemizer doo ON doo.data = dd.name
),
insert_data AS (
    INSERT INTO data_optemizer (data)
    SELECT name
    FROM check_data
    WHERE id IS NULL
    ON CONFLICT (data) DO UPDATE SET data = EXCLUDED.data
    RETURNING id, data
),
all_data as (SELECT
    name,
    id
FROM
    check_data where check_data.id is not null
UNION ALL
SELECT
    data AS name,
    id
FROM
    insert_data)
    
    select DISTINCT ON (name) * from all_data;

      `,
      [...all_list],
    );

    let tokens_dict = {};
    result.map((r) => {
      tokens_dict[r.name] = r.id;
    });

    contacts_data.contacts.map((contact, idx) => {
      contacts_data.contacts[idx]['names_compressed'] = [];
      contacts_data.contacts[idx]['emails_compressed'] = [];
      contact.names.map((name) => {
        let compressed_name = '';
        name.split(' ').map((nm_sp, idx) => {
          compressed_name +=
            nm_sp != '' && tokens_dict[nm_sp] ? tokens_dict[nm_sp] : '0';
          if (idx != name.split(' ').length - 1) {
            compressed_name += '0';
          }
        });
        contacts_data.contacts[idx]['names_compressed'].push(+compressed_name);
      });

      contact.emails.map((email) => {
        if (
          isEmail(email) &&
          tokens_dict[email.split('@')[0]] &&
          tokens_dict[email.split('@')[1]]
        ) {
          contacts_data.contacts[idx]['emails_compressed'].push(
            `${tokens_dict[email.split('@')[0]]}10${
              tokens_dict[email.split('@')[1]]
            }`,
          );
        } else {
          //! not correct format data
        }
      });
    });

    let final_data_name = {};
    let final_data_email = {};

    let order_dict = {};

    contacts_data.contacts.map((contact) => {
      contact.phone = contact.phone.replace(/\D/g, '');
      const dictKey = `${contact.country_code}_${contact.phone}`;
      order_dict[dictKey] = {};
      // @ts-ignore
      contact.names_compressed.map((name, idx) => {
        order_dict[dictKey][name] = idx;
        if (final_data_name[name]) {
          final_data_name[name].push(dictKey);
        } else {
          final_data_name[name] = [dictKey];
        }
      });
      // @ts-ignore
      contact.emails_compressed.map((email, idx) => {
        order_dict[dictKey][email] = idx;
        if (final_data_email[email]) {
          final_data_email[email].push(dictKey);
        } else {
          final_data_email[email] = [dictKey];
        }
      });
    });

    let insert_arr = [];
    let params = [];

    let n = 1;
    // for too large make seperate column with varchar and put into that
    Object.keys(final_data_name).map((r) => {
      final_data_name[r].map((codeWithNumber) => {
        const code = codeWithNumber.split('_')[0];
        const number = codeWithNumber.split('_')[1];
        const dictKey = `${code}_${number}`;
        insert_arr.push(
          `($${++n}::bigint,$${++n},$${++n}::bigint,$${++n},$${++n}::int,$${++n}::int,$${++n}::boolean)`,
        );
        const smallData = +r >= 9223372036854775800 ? null : +r;
        const bigData = +r < 9223372036854775800 ? null : +r;
        params.push(
          ...[
            number ?? 1,
            code,
            smallData,
            bigData,
            ContactBookDataType.name,
            order_dict[dictKey][r],
            phoneToContactData[number].is_active,
          ],
        );
      });
    });

    Object.keys(final_data_email).map((r) => {
      final_data_email[r].map((codeWithNumber) => {
        const code = codeWithNumber.split('_')[0];
        const number = codeWithNumber.split('_')[1];
        const dictKey = `${code}_${number}`;
        insert_arr.push(
          `($${++n}::bigint,$${++n},$${++n}::bigint,$${++n},$${++n}::int,$${++n}::int,$${++n}::boolean)`,
        );
        const smallData = +r >= 9223372036854775800 ? null : +r;
        const bigData = +r < 9223372036854775800 ? null : +r;
        params.push(
          ...[
            number,
            code,
            smallData,
            bigData,
            ContactBookDataType.email,
            order_dict[dictKey][r],
            phoneToContactData[number].is_active,
          ],
        );
      });
    });

    const qiuerr = `
    -- INSERT INTO contact_book(user_id,phone_number_id,inactive_time) 
    with
      format_data as (
        select
          pnr.id,
          dd.number,
          dd.country_code,
          dd.name,
          dd.big_data,
          dd.type,
          dd.order,
          is_active
        from
          (
            values
              ${insert_arr.join(',')}
          ) as dd(number, country_code,name,big_data,type,"order",is_active)
          left join phone_number pnr on pnr.number = dd.number and pnr.country_code = dd.country_code
      ),
          ${
            contacts_data.force
              ? `
        updt_cb as ( UPDATE
            contact_book
          set
            inactive_time = now()
          where
            contact_book.user_id = $1
            and contact_book.inactive_time is null RETURNING contact_book.id),
            updt_cbd as (
              UPDATE
        contact_book_data
      set
        inactive = true
      where
        contact_book_data.contact_book_id IN (select * from updt_cb)
            ),
            `
              : ``
          }
        insert_phone_number_with_code AS (
          INSERT INTO phone_number(number, country_code)
          SELECT DISTINCT number, country_code
          FROM format_data
          WHERE id IS NULL AND country_code IS NOT NULL
          ON CONFLICT ON CONSTRAINT (number,country_code) where country_code is not null
          DO UPDATE SET not_valid = NULL
          RETURNING number, country_code, id
        ),
        insert_phone_number_without_code AS (
          INSERT INTO phone_number(number, country_code)
          SELECT DISTINCT number, country_code
          FROM format_data
          WHERE id IS NULL AND country_code IS NULL
          ON CONFLICT ON CONSTRAINT (number) where country_code is null
          DO UPDATE SET not_valid = NULL
          RETURNING number, country_code, id
        ),
        insert_phone_number AS (
          SELECT * FROM insert_phone_number_with_code
          UNION ALL
          SELECT * FROM insert_phone_number_without_code
        ),
      user_data as (
              select
          DISTINCT ON (format_data.number)
          COALESCE(format_data.id,insert_phone_number.id) as id,
          format_data.number,
          um.id as um_id
        from
          format_data
          left join insert_phone_number on insert_phone_number.number = format_data.number and insert_phone_number.country_code=format_data.country_code
          left join user_master um on um.phone_number_id=COALESCE(format_data.id,insert_phone_number.id)
      ),
      insert_ci as (
        insert into
          contact_book(user_id, phone_number_id, inactive_time)
        select
          DISTINCT ON (format_data.number) $1,
          CASE
            WHEN format_data.id is not null then format_data.id
            ELSE insert_phone_number.id
          END,
          CASE WHEN format_data.is_active is true THEN null else now() end
        from
          format_data
          left join insert_phone_number on insert_phone_number.number = format_data.number on conflict(user_id, phone_number_id)
        do
        update
        set
          inactive_time = EXCLUDED.inactive_time RETURNING contact_book.id as contact_id,
           (
            select
              format_data.number
            from
              format_data
              left join insert_phone_number on insert_phone_number.number = format_data.number
            where
              COALESCE(format_data.id, insert_phone_number.id) = contact_book.phone_number_id limit 1
          ) as number
      ),
      insert_cid as (
        INSERT INTO
          contact_book_data(
            contact_book_id,
            data,
            type,
            "order"
          )
        
        select DISTINCT ON (insert_ci.contact_id,format_data.name,format_data.type) insert_ci.contact_id,format_data.name,format_data.type,format_data.order from format_data left join insert_ci on insert_ci.number=format_data.number where format_data.name is not null
        on conflict(contact_book_id,data,type) where data is not null do UPDATE set "order"=excluded.order,inactive=null
      ),
      insert_cid_big_data as (
            INSERT INTO
          contact_book_data(
            contact_book_id,
            big_data,
            type,
            "order"
          )
        
         select DISTINCT ON (insert_ci.contact_id,format_data.big_data,format_data.type) insert_ci.contact_id,format_data.big_data,format_data.type,format_data.order from format_data left join insert_ci on insert_ci.number=format_data.number where format_data.big_data is not null
        on conflict(contact_book_id,big_data,type) where big_data is not null do UPDATE set "order"=excluded.order,inactive=null
      )
      
      select * from user_data;
          `;

    // const fs = require('fs')
    fs.writeFileSync('dddasdad', qiuerr);

    return await this.dataSource.manager.transaction(async (qq) => {
      let qq_res = await qq.query(
        `
-- INSERT INTO contact_book(user_id,phone_number_id,inactive_time) 
with
  format_data as (
    select
      pnr.id,
      dd.number,
      dd.country_code,
      dd.name,
      dd.big_data,
      dd.type,
      dd.order,
      is_active
    from
      (
        values
          ${insert_arr.join(',')}
      ) as dd(number, country_code,name,big_data,type,"order",is_active)
      left join phone_number pnr on pnr.number = dd.number and pnr.country_code = dd.country_code
  ),
      ${
        contacts_data.force
          ? `
    updt_cb as ( UPDATE
        contact_book
      set
        inactive_time = now()
      where
        contact_book.user_id = $1
        and contact_book.inactive_time is null RETURNING contact_book.id),
        updt_cbd as (
          UPDATE
    contact_book_data
  set
    inactive = true
  where
    contact_book_data.contact_book_id IN (select * from updt_cb)
        ),
        `
          : ``
      }
    insert_phone_number_with_code AS (
      INSERT INTO phone_number(number, country_code)
      SELECT DISTINCT number, country_code
      FROM format_data
      WHERE id IS NULL AND country_code IS NOT NULL
      ON CONFLICT  (number,country_code) where country_code is not null
      DO UPDATE SET not_valid = NULL
      RETURNING number, country_code, id
    ),
    insert_phone_number_without_code AS (
      INSERT INTO phone_number(number, country_code)
      SELECT DISTINCT number, country_code
      FROM format_data
      WHERE id IS NULL AND country_code IS NULL
      ON CONFLICT  (number) where country_code is null
      DO UPDATE SET not_valid = NULL
      RETURNING number, country_code, id
    ),
    insert_phone_number AS (
      SELECT * FROM insert_phone_number_with_code
      UNION ALL
      SELECT * FROM insert_phone_number_without_code
    ),
  user_data as (
          select
      DISTINCT ON (format_data.number)
      COALESCE(format_data.id,insert_phone_number.id) as id,
      format_data.number,
      um.id as um_id
    from
      format_data
      left join insert_phone_number on insert_phone_number.number = format_data.number and insert_phone_number.country_code=format_data.country_code
      left join user_master um on um.phone_number_id=COALESCE(format_data.id,insert_phone_number.id)
  ),
  insert_ci as (
    insert into
      contact_book(user_id, phone_number_id, inactive_time)
    select
      DISTINCT ON (format_data.number) $1,
      CASE
        WHEN format_data.id is not null then format_data.id
        ELSE insert_phone_number.id
      END,
      CASE WHEN format_data.is_active is true THEN null else now() end
    from
      format_data
      left join insert_phone_number on insert_phone_number.number = format_data.number on conflict(user_id, phone_number_id)
    do
    update
    set
      inactive_time = EXCLUDED.inactive_time RETURNING contact_book.id as contact_id,
       (
        select
          format_data.number
        from
          format_data
          left join insert_phone_number on insert_phone_number.number = format_data.number
        where
          COALESCE(format_data.id, insert_phone_number.id) = contact_book.phone_number_id limit 1
      ) as number
  ),
  insert_cid as (
    INSERT INTO
      contact_book_data(
        contact_book_id,
        data,
        type,
        "order"
      )
    
    select DISTINCT ON (insert_ci.contact_id,format_data.name,format_data.type) insert_ci.contact_id,format_data.name,format_data.type,format_data.order from format_data left join insert_ci on insert_ci.number=format_data.number where format_data.name is not null
    on conflict(contact_book_id,data,type) where data is not null do UPDATE set "order"=excluded.order,inactive=null
  ),
  insert_cid_big_data as (
        INSERT INTO
      contact_book_data(
        contact_book_id,
        big_data,
        type,
        "order"
      )
    
     select DISTINCT ON (insert_ci.contact_id,format_data.big_data,format_data.type) insert_ci.contact_id,format_data.big_data,format_data.type,format_data.order from format_data left join insert_ci on insert_ci.number=format_data.number where format_data.big_data is not null
    on conflict(contact_book_id,big_data,type) where big_data is not null do UPDATE set "order"=excluded.order,inactive=null
  )
  
  select * from user_data;
      `,
        [user_id, ...params],
      );

      let es_data = [];
      qq_res.map((r) => {
        es_data.push({ number: r.id, onAppId: r.um_id });
      });

      return await this.bulkUpsertCreateContacts(
        user_id,
        es_data,
        contacts_data.force,
      );
    });
  }

  async bulkUpsertCreateContacts(
    user_id: number,
    contacts: { number: number; onAppId: number }[],
    force = false,
  ) {
    const bulkOperations = [];

    for (const contact of contacts) {
      bulkOperations.push({
        update: {
          _index: ElasticSearchEnumValues.ci_idx,
          _id: contact.number,
        },
      });

      bulkOperations.push({
        script: {
          source: `
          if (!ctx._source.from_user.contains(params.user_id)) {
                    ctx._source.from_user.add(params.user_id);
          }
          `,
          params: {
            user_id: user_id,
          },
        },
        upsert: {
          number: contact.number,
          from_user: [user_id],
          on_app_id: contact.onAppId,
          invited_users: [],
        },
      });
    }

    if (force) {
      await this.esClient.updateByQuery({
        index: ElasticSearchEnumValues.ci_idx,
        body: {
          script: {
            source: `
              ctx._source.from_user.removeIf(user -> user == params.user_id);
            `,
            params: {
              user_id: user_id,
            },
          },
          query: {
            bool: {
              must: [{ terms: { from_user: [user_id] } }],
              must_not: [{ terms: { number: contacts.map((r) => r.number) } }],
            },
          },
        },
      });
    }

    try {
      await this.esClient.bulk({
        refresh: true,
        body: bulkOperations,
      });
    } catch (error) {
      return false;
    }

    return true;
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
    "bun-types": "latest"
  },
  "peerDependencies": {
    "typescript": "^5.0.0"
  },
  "dependencies": {
    "pg": "^latest",
    "@elastic/elasticsearch": "^8.15.0",
    "class-validator": "^0.14.1",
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
