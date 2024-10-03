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

export enum RelationsStatusEnum {
  sent = 'sent',
  pending = 'pending',
  approved = 'approved',
  has_blocked = 'has_blocked',
  got_blocked = 'got_blocked',
  was_hidden = 'was_hidden',
  hid = 'hid',
}

export const randomRangeSleep = async (max: number, min: number) => {
  return await new Promise<void>((resolve, reject) => {
    setInterval(() => {
      resolve();
    }, Math.floor(Math.random() * (max - min + 1) + min) * 1000);
  });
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
  personalized_notification_cron = 'personalized_notification_cron',
}

enum UserLifeCycleEvents {
  new_user = 'new_user',
  old_user = 'old_user',
  gender_change = 'gender_change',
}

export interface NewUserEventData {
  from_user_id: number;
  from_pn_id: number;
  from_grade: string;
  from_gender: number;
  institution_id: number;
  event_type: UserLifeCycleEvents;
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
  funcToExec?: (manager, redisClient, esClient) => {};
}

const stringifyWithFunction = (obj: any): string => {
  const plainObj = { ...obj };

  if (typeof plainObj.funcToExec === 'function') {
    plainObj.funcToExec = plainObj.funcToExec.toString() as any;
  }

  return JSON.stringify(plainObj);
};
export interface OptionsPickedEventData {
  from_number_id: number;
  number_id: string;
  time: string;
  first_distance_key: string;
  cat_val: string;
  sub_cat_val: string;
  picked_from_permanent_boost: boolean;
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
  device_id?: string;
}

interface pollsNew {
  for_user_id: number;
}
interface CreateContactsInterface {
  for_user_id: number;
  contacts: any;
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
    : K extends eventDataListenerNameEnum.contacts_save_event
    ? CreateContactsInterface
    : never;
};

const TypetoNotifs = {
  1: (drip: string) => {
    const notifs = [
      {
        title: 'not finding your friends? 🤔',
        body: 'now select someone from contacts and send a YAP anonymously',
      },
      {
        title: 'vote anonymously on questions 🤔',
        body: 'your friends get notified but won’t know who picked them',
      },
      {
        title: drip,
        body: 'give your friends a compliment 💫',
      },
      {
        title: drip,
        body: 'send this to someone you know anonymously',
      },
    ];

    return notifs[Math.floor(Math.random() * notifs.length)];
  },
  2: (inner_type: string, invite_pending: number) => {
    const pollsNotifs = [
      {
        title: 'unlock more Yaps! invite friends 💌',
        body: '',
      },
      {
        title: 'rewards 🎁',
        body: 'invite friends to unlock new polls',
      },
      {
        title: 'invite now',
        body: 'bringing new friends is the key to unlock polls 🔑',
      },
      {
        title: 'start yapping about friends',
        body: 'refer your friends to get new set of Yaps',
      },
      {
        title: `invite ${invite_pending} ${
          invite_pending > 1 ? 'friends' : 'friend'
        }, bag 12 new Yaps 🤝`,
        body: '',
      },
      {
        title: `unlock new polls by inviting ${invite_pending} people 💝`,
      },
    ];

    const revealNotif = [
      {
        title: `${invite_pending} ${
          invite_pending > 1 ? 'invites' : 'invite'
        } = 1 reveals`,
        body: '',
      },
      {
        title: 'free reveals incoming 🎈',
        body: 'invite friends to get get free reveal',
      },
      {
        title: 'want to know who’s yapping? ',
        body: 'bring friends and unlock your reveal 💡',
      },
      {
        title: 'psst, someone’s been talking! ',
        body: 'grab a friend and reveal  👀',
      },
      {
        title: 'add friends, unlock your reveal 🔓',
        body: '',
      },
      {
        title: `get free reveals by inviting ${invite_pending} ${
          invite_pending > 1 ? 'friends' : 'friend'
        } 💡`,
        body: '',
      },
    ];

    if (inner_type == 'drips_invite_benefits') {
      return revealNotif[Math.floor(Math.random() * revealNotif.length)];
    } else {
      return pollsNotifs[Math.floor(Math.random() * pollsNotifs.length)];
    }
  },
  3: (drip: string) => {
    const notifs = [
      {
        title: drip,
        body: 'give your friends a compliment 💫',
      },
      {
        title: drip,
        body: 'send this to someone you know anonymously',
      },
    ];
    return notifs[Math.floor(Math.random() * notifs.length)];
  },
  4: (name: string, total_pending_requests: number) => {
    const notifs = [
      {
        title: `new friend request — don’t leave ‘em hangin' 👀`,
        body: '',
      },
      {
        title: 'don’t ghost ‘em!',
        body: `check ${name} request now 💌`,
      },
      {
        title: `${name} friend request pending! you in?`,
        body: ``,
      },
      {
        title: `❤️❤️❤️❤️❤️❤️`,
        body: `catch hearts from ${name}`,
      },
      {
        title: `you’re wanted! ${name} waiting for your reply 👤`,
        body: ``,
      },
      {
        title: `you’ve got ${total_pending_requests} friend ${
          total_pending_requests > 1 ? `requests` : 'request'
        }!`,
        body: `time to decide 🔔`,
      },
    ];

    return notifs[Math.floor(notifs.length * Math.random())];
  },
  5: (pending_yaps: number) => {
    const notifs = [
      {
        title: `${pending_yaps} YAP${
          pending_yaps > 1 ? 's' : ''
        } left to reveal! 🕵️‍♂️`,
        body: '',
      },
      {
        title: `you’ve got ${pending_yaps} YAP${
          pending_yaps > 1 ? 's' : ''
        } ready to reveal! let’s go 🚀`,
        body: '',
      },
      {
        title: `why keep secrets? `,
        body: `${pending_yaps} YAP${
          pending_yaps > 1 ? 's' : ''
        } begging to be revealed now 💫`,
      },
      {
        title: `tap to find out who's yapping about you 📢`,
        body: ``,
      },
      {
        title: `ready to reveal? tap to see who's talkin' 👀`,
        body: ``,
      },
    ];

    return notifs[Math.floor(Math.random() * notifs.length)];
  },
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
      Number.isNaN(score) ? new Date().getTime() : score,
      event_key,
    ];
    await this.redisClient.set(singleDataKey, JSON.stringify(event_data_obj));
    await this.redisClient.zadd(event_name, ...members);
  }

  async start() {
    const set = eventDataListenerNameEnum.personalized_notification_cron;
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

  getPlusMinus1Grade(currGrade: string) {
    const institutionType = currGrade.includes('grade') ? 'school' : 'college';

    const allGrades = [];

    if (institutionType == 'school') {
      allGrades.push(
        ...[
          GradeStatusEnum.GRADE9,
          GradeStatusEnum.GRADE10,
          GradeStatusEnum.GRADE11,
          GradeStatusEnum.GRADE12,
        ],
      );
    } else {
      allGrades.push(
        ...[
          GradeStatusEnum.YEAR1,
          GradeStatusEnum.YEAR2,
          GradeStatusEnum.YEAR3,
          GradeStatusEnum.YEAR4,
        ],
      );
    }

    const allGradesDict = {};
    allGrades.map((r) => {
      allGradesDict[r] = 1;
    });

    // console.log({ allGrades }, { allGradesDict });

    const nearGrades = [
      currGrade,
      ...(measure[institutionType][currGrade] || []),
    ];

    // console.log({ nearGrades });

    const allOrderedGrades = nearGrades;

    nearGrades.map((r) => {
      if (!allGradesDict[r]) {
        allOrderedGrades.push(r);
      }
    });

    return { nearGrades, allOrderedGrades };
  }

  randomDrips = [
    { concat: 'Success is in their veins 💝' },
    { concat: 'On Discord all night long 🎮' },
    { concat: "You're perfect to me and I want to make you feel that way 🌟" },
    { concat: 'Why the fudge are you so cute? 🥺' },
    { concat: 'I am never not thinking of you 🤔' },
    { concat: 'Always operates their phone on less than 10% battery 😳' },
    { concat: 'Long drives with them>>>> 🚗' },
    { concat: 'Always on their phone 😼' },
    { concat: 'If they are laughing, then everybody around them is too 😂' },
    { concat: 'They are a Hufflepuff for sure 🦡' },
    { concat: 'Let me cook you dinner 🍽️' },
    { concat: "Rules don't bend them, they bend the rules 🤠" },
    { concat: 'I like you say it back 🔫' },
    { concat: 'Flips hair perfectly 🤯' },
    { concat: 'The voices in my head say that we should kiss 😘' },
    { concat: 'The worst secret keeper 💝' },
    { concat: 'Has the PERFECT resting-b*tch face 😒' },
    { concat: 'Will definitely get into Harvard 🎓' },
    { concat: 'Dips their ramen in mayo 🥟' },
    { concat: "There's just one thing that you lack, my arms around you 🤗" },
    { concat: 'They always exceed your expectations 💝' },
    { concat: 'A total hater 💝' },
    { concat: 'Always carries candy 🍬' },
    { concat: 'Most likely to convince your parents to let you go out? 😙' },
    { concat: 'They never disappoint with their comebacks ☺️' },
    { concat: 'Spills too much tea 🙊' },
    { concat: 'Has the healthiest relationship with their mother 💝' },
    {
      concat:
        "Can't tell if they're playing hard-to-get or just aren't interested 🤔",
    },
    { concat: 'Always pulls up looking extra af 💝' },
    { concat: 'Them?? The jealous type??? Absolutely, yes. 💝' },
    { concat: 'Talks about nothing but going to Havard 💝' },
    { concat: 'Hi (with better rizz than anyone else) 😎' },
    { concat: 'I am such a BIG fan 😍' },
    {
      concat:
        'I am always staring at them unless they catch me in which case I look away 👀',
    },
    { concat: 'Their photography skills are out of this world 📸' },
    { concat: 'I purposefully sit beside them during the boring classes 🥱' },
    { concat: 'Cutest sneeze 🤧' },
    { concat: "Doesn't take life too seriously and I love that about them 🤪" },
    { concat: 'Cannot stand loud people 💝' },
    { concat: 'The chillest person ever 💝' },
    { concat: "Can't drive in a straight line for the life of them 😊" },
    { concat: "Let's get matching tattoos (this is not a request) 🙃" },
    { concat: "Has trauma from watching 'The Pursuit of Happyness' 💝" },
    { concat: 'Has expensive taste 💎' },
    { concat: 'They never let sh*t slide 👎' },
    { concat: 'Loves watching horror movies alone 💝' },
    { concat: 'Hey, can you leave some beauty for the rest of us? 😏' },
    { concat: 'Your kindness and generosity know no bounds. 🤗' },
    { concat: 'Makes my heart race 💓' },
    { concat: 'Knows me the best 💝' },
    { concat: 'A neat freak 💝' },
    { concat: 'People gossip about them the most 💝' },
    { concat: 'Our parents would get along reallly well 👪' },
    { concat: "If you think you're cool, they're still cooler 🤘" },
    { concat: "They don't believe in having a plan B 🙅‍♀️" },
    { concat: "Their jokes are so bad, they're actually kind of good. 😏" },
    { concat: 'Once they stop caring, they never look back 💝' },
    { concat: 'My favourite person for life ❤️' },
    { concat: 'Most likely to be a rockstar’s girlfriend/boyfriend 👨‍🎤' },
    { concat: 'I can gush about them all day long 🌪️' },
    { concat: "If someone doesn't like you they're losing at life 😤" },
    { concat: "Prefers Pizza Hut over Domino's 😔" },
    { concat: 'They have tea on EVERYONE 👂' },
    { concat: 'They make my soul happy 😊' },
    {
      concat: 'Hanging out with them ONCE makes me want to live life better 🌱',
    },
    { concat: 'I want to run a fan account about them online 😻' },
    { concat: 'They have a natural talent for making others happy. 😊' },
    { concat: '2023 is gonna be their year, I can feel it 💝' },
    { concat: 'Never has money in their wallet 💸' },
    { concat: 'Accepts me for who I am 💘' },
    { concat: 'They would absolutely slay a red carpet 💃' },
    {
      concat:
        'Sends multiple posts at once and expects me to reply to each one separately 😣',
    },
    { concat: 'Orders white-sauce pasta everywhere they go 🍝' },
    { concat: 'Purposefully makes conversations awkward 💝' },
    { concat: "Has crazy good metabolism (I'm jealous) 💝" },
    { concat: 'Cannot stand the taste of black coffee 😖' },
    { concat: 'Real-life Fleabag/Hot Priest energy 😇' },
    { concat: 'Pro at every sport 😑' },
    { concat: 'Always carries an emotional support water-bottle 💝' },
    { concat: 'They are a real-life Alexa ⚡' },
    { concat: 'I just KNOW that they will end up dating their best friend 🤨' },
    { concat: 'Hotter than Megan Fox in Transformers 2 🔥' },
    { concat: 'Wish they would ask for my number 📲' },
    { concat: 'All of their sentences are incomplete without irony 😑' },
    { concat: 'WAYYY TOO serious about placements 😨' },
    { concat: 'The least judgemental 😌' },
    { concat: 'They have the godliest features 🔥' },
    { concat: 'Probably still p*sses their bed 💝' },
    { concat: 'LOVES having people over 💝' },
    {
      concat:
        "You're so hot I should use you as a heated blanket to fall asleep 🔥",
    },
    { concat: 'Burger before baes, everyday 🍗' },
    { concat: 'Most likely to win a hotdog eating contest? 😱' },
    { concat: 'Says "IDC" but cares deeply 💝' },
    { concat: 'They look right through me when I hide something 😦' },
    { concat: 'Suddenly remembers their manners in front of my parents 💝' },
    { concat: 'How are you single? 😱' },
    { concat: "They're so silly but in a hot way 😜" },
    { concat: 'Incredibly academically gifted 💝' },
    { concat: 'They will lead everyone through a haunted house 🥶' },
    {
      concat: 'I find all of their embarrassing stuff extremely attractive 😳',
    },
  ];

  async pickedEvent() {
    let toRun = true;
    while (toRun) {
      await this.healthCheck();

      const lastPromotionalNotificationSendUsers = await this.dataSource.query(`
          select um.id from user_master um where now() - um.last_reactivation_notification < interval '1 hour'
        `);

      const lastPromotionalNotifUserIds = [];

      lastPromotionalNotificationSendUsers.map((r) => {
        lastPromotionalNotifUserIds.push(r.id);
      });

      const userDict = {};

      // skipped majority of question order by active user
      const skippedMajorityQuestoins = await this.dataSource.query(`
       select
          um.id,dd.prompt
        from
          user_master um
          left join user_notification_send uns on uns.user_id = um.id
          and uns.notif_name = 'question_skip_info'
          left join user_detailed_data udd on udd.user_id = um.id
          left join LATERAL (
            select
              qq.prompt
            from
              activity aa
            left join question qq on qq.id=aa.question_id
            where
              aa.attempter_user_id = um.id
            and aa.action is null
              
            order by aa.id desc
            limit 1
          ) as dd on true
          where
        (12 - um.pending_yaps_count) > 3
          and um.pending_yaps_count > 2
          and um.last_activity_batch_time > coalesce(um.last_went_to_send_directly_yap_time,now() - interval '1 year')
          and CASE
            WHEN (
              (now() - udd.last_active_time) > interval '10 minutes'
            ) THEN ${
              lastPromotionalNotifUserIds.length
                ? `um.id Not In (${lastPromotionalNotifUserIds.map(
                    (r) => `'${r}'`,
                  )})`
                : 'TRUE'
            } 
            ELSE TRUE
          end
          and (
            uns.id is null
            or (
              (now() - uns.last_notif_send_time) > (
                interval '1 hour' * least(40, coalesce(uns.total_send,1))
              )
            )
          )
          and um.curr_session_activity_skip_count > 3
        order by
          CASE
            WHEN udd.last_active_time is not null then now() - udd.last_active_time
            ELSE interval '10 days'
          END asc
        `);

      for (let i = 0; i < skippedMajorityQuestoins.length; i++) {
        const um = skippedMajorityQuestoins[i].id;
        const notif = TypetoNotifs[1](
          skippedMajorityQuestoins[i].prompt ??
            this.randomDrips[
              Math.floor(Math.random() * this.randomDrips.length)
            ].concat,
        );

        userDict[um] = {
          type: 1,
          type_str: 'question_skip_info',
          s_p: 'homeScreen2',
          title: notif.title,
          body: notif.body,
        };
      }

      // invite benefits notification
      const inviteBenefitsNotification = await this.dataSource.query(`
          select
           um.id,
           um.next_polls_in,
           dd.id as activity_id,
           3 - coalesce(um.invite_count,0) as invite_pending
         from
           user_master um
           left join LATERAL (
             select
               aa.id
             from
               activities_options ao
               left join contact_book cb on cb.id = ao.contact_id
               inner join activity aa on aa.id = ao.activity_id
               and aa.name_revealed is not true
             where
               (
                 ao.user_id = um.id
                 OR cb.phone_number_id = um.phone_number_id
               )
               and ao.selected
             order by
               aa.selection_time desc
             limit
               1
           ) as dd on true
           left join user_notification_send uns on uns.user_id = um.id
           and uns.notif_name IN ('questions_invite_benefits', 'drips_invite_benefits')
           left join user_detailed_data udd on udd.user_id=um.id
         where
                      coalesce(um.invite_count,0) < 3
           and (
             um.next_polls_in > (now() + interval '5 minutes')
             OR dd.id is not null
           )
           and (
             uns.id IS NULL
             OR (now() - uns.last_notif_send_time) > interval '2 hours'
           )
           and now() - um.creation_datetime > interval '1 minute'
   
           and udd.id is not null and (CASE WHEN now() - udd.last_active_time > INTERVAL '10 minutes' THEN ${
             lastPromotionalNotifUserIds.length
               ? `um.id NOT IN (${lastPromotionalNotifUserIds.map(
                   (r) => `'${r}'`,
                 )})`
               : 'true'
           }  ELSE TRUE END)
           `);

      inviteBenefitsNotification.map((r) => {
        if (!userDict[r.id]) {
          const type =
            r.activity_id != null
              ? 'drips_invite_benefits'
              : 'questions_invite_benefits';
          const notif = TypetoNotifs[2](type, r.invite_pending || 3);
          userDict[r.id] = {
            type: 2,
            drips_or_questions_unlock:
              r.activity_id != null ? 'drips' : 'questions',
            type_str: type,
            s_p:
              type == 'drips_invite_benefits'
                ? 'InboxQuestionView'
                : 'homeScreen2',
            s_p_id: r.activity_id,
            title: notif.title,
            body: notif.body,
          };
        }
      });

      // pending drips
      // pending friends
      // pending questions to attempt

      const data = await this.dataSource.query(`
   select
        um.id,
        um.pending_yaps_count,
        um.pending_friend_requests,
        um.not_revealed_inboxes
      from
        user_master um
        left join user_detailed_data udd on udd.user_id=um.id
      where
        (um.pending_yaps_count > 1
        or um.pending_friend_requests > 1
        or um.not_revealed_inboxes > 1)
        and (udd.id is null OR (now() - udd.last_active_time > interval '5 minutes'))
        and ${
          lastPromotionalNotifUserIds.length
            ? `um.id  NOT IN (${lastPromotionalNotifUserIds.map(
                (r) => `'${r}'`,
              )})`
            : 'TRUE'
        }
        `);

      for (let i = 0; i < data.length; i++) {
        const r = data[i];
        if (!userDict[r.id]) {
          const actions: {
            id: number;
            count: number;
            type: string;
            s_p: string;
            title: string;
            body?: string;
          }[] = [];
          if (r.pending_yaps_count) {
            const notif = TypetoNotifs[3](
              this.randomDrips[
                Math.floor(Math.random() * this.randomDrips.length)
              ].concat,
            );
            actions.push({
              id: 3,
              count: r.pending_yaps_count,
              type: 'pending_yaps',
              s_p: 'homeScreen2',
              title: notif.title,
              body: notif.body,
            });
          }
          if (r.pending_friend_requests) {
            const pendingFriend = await this.getDirectRelations(
              r.id,
              [RelationsStatusEnum.pending],
              undefined,
              'random',
              5,
            );
            if (pendingFriend.length) {
              const name = (
                await this.dataSource.query(`
                select
                  um.first_name
                from
                  user_master um
                where
                  um.id In (${pendingFriend.map((r) => r)})
                  and um.first_name is not null
                  and um.is_deactivated is not true
                            
                  limit 1
              `)
              )[0]?.first_name;
              const notif = TypetoNotifs[4](name, r.pending_friend_requests);
              actions.push({
                id: 4,
                count: r.pending_friend_requests,
                type: 'pending_friend_requests',
                s_p: 'homeScreen0',
                title: notif.title,
                body: notif.body,
              });
            }
          }
          if (r.not_revealed_inboxes) {
            const notif = TypetoNotifs[5](r.not_revealed_inboxes);
            actions.push({
              id: 5,
              count: r.not_revealed_inboxes,
              type: 'unrevealed_inboxes',
              s_p: 'homeScreen10',
              title: notif.title,
              body: notif.body,
            });
          }
          if (actions.length) {
            const picked = actions[Math.floor(actions.length * Math.random())];
            userDict[r.id] = {
              type: picked.id,
              count: picked.count,
              type_str: picked.type,
              s_p: picked.s_p,
              title: picked.title,
              body: picked.body,
            };
          }
        }
      }

      // insert
      const params = [];
      const paramsStr = [];
      let paramsN = 0;

      const params2 = [];
      const paramsStr2 = [];
      let paramsN2 = 0;

      console.log({ userDict });

      Object.keys(userDict).map((r) => {
        params.push(
          ...[r, userDict[r]['type_str'], new Date().toISOString(), 1],
        );
        paramsStr.push(
          `($${++paramsN},$${++paramsN},$${++paramsN},$${++paramsN})`,
        );

        params2.push([r, new Date().toISOString()]);
      });

      if (params.length) {
        await this.dataSource.query(
          `
        INSERT into
          user_notification_send(
            user_id,
            notif_name,
            last_notif_send_time,
            total_send
          )
        VALUES
          ${paramsStr.join(',')}

        ON CONFLICT (user_id,notif_name)
        DO UPDATE SET
        last_notif_send_time = now(),
        total_send = user_notification_send.total_send + 1
          `,
          params,
        );

        let promises = [];

        Object.keys(userDict).map((r) => {
          promises.push([
            this.dataSource.query(
              `
                UPDATE user_master set last_reactivation_notification=now() where id=$1
                `,
              [r],
            ),
            this.pushEvent<eventDataListenerNameEnum.notification_event>(
              `reactivate_${userDict[r].type}_${r}`,
              {
                body: userDict[r].body,
                bypass_last_notification_send_duration: true,
                notification_data: JSON.stringify({ s_p: userDict[r].s_p }),
                notification_type: `reactivation_${userDict[r].type}`,
                retries: 10,
                sendDuringGoldenTime: false,
                title: userDict[r].title,
                user_id: +r,
              },
              eventDataListenerNameEnum.notification_event,
            ),
          ]);
        });

        await Promise.allSettled(promises);

        // events push
      }

      await randomRangeSleep(40, 30);
    }
  }

  async getDirectRelations(
    user_id: number,
    status: RelationsStatusEnum[],
    exclude_list = [] as number[],
    last_updt_time_order?: 'asc' | 'desc' | 'random',
    size = 15,
    lowPotentialUsers = [],
    genderKeys = [],
  ): Promise<number[]> {
    let mustNot = {};

    if (exclude_list.length) {
      mustNot['must_not'] = [{ terms: { 'friends.friend_id': exclude_list } }];
    }

    const sort = { sort: [] };

    if (last_updt_time_order === 'random') {
      sort['sort'].push({
        _script: {
          type: 'number',
          script: {
            lang: 'painless',
            source: 'Math.random()',
          },
          order: 'asc',
        },
      });
    } else if (last_updt_time_order != null) {
      sort['sort'].push({
        'friends.last_updt_time': {
          order: last_updt_time_order,
        },
      });
    }

    const query = {
      index: ElasticSearchEnumValues.relations_idx,
      size: size,
      body: {
        query: {
          bool: {
            must: [
              { term: { id: user_id } },
              {
                nested: {
                  path: 'friends',
                  query: {
                    bool: {
                      must: [{ terms: { 'friends.status': status } }],
                      ...mustNot,
                    },
                  },
                  inner_hits: {
                    size: Math.min(size, 100),
                    _source: ['friends.friend_id'],
                  },
                },
              },
            ],
          },
        },
      },
      ...sort,
    };

    // const fs = require('fs');
    // fs.writeFileSync('ajsfasfkjksfajkjsaf', JSON.stringify(query));
    const body = await this.esClient.search(query);

    let friends =
      body?.hits?.hits[0]?.inner_hits?.friends?.hits?.hits.map(
        (r) => r?._source?.friend_id,
      ) || [];

    if (genderKeys.length) {
      const weightedResult = await this.esClient.search({
        index: ElasticSearchEnumValues.user_idx,
        _source: ['id'],
        query: {
          script_score: {
            query: {
              terms: {
                id: friends,
              },
            },
            script: {
              source: `
                Map genderScoreMap = params.genderKeysWithScore;

                def genderKey = doc['gender'].value;
                genderScore = 0.1;
                if(genderKey != null && genderScoreMap.containsKey(genderKey)){
                  genderScore = genderScoreMap[genderKey];
                }

                return genderScore;
              `,
              params: {
                genderKeysWithScore: (() => {
                  const dict = {};
                  genderKeys.map((r, idx) => {
                    dict[r] = (genderKeys.length - idx) * 0.5;
                  });

                  return dict;
                })(),
              },
            },
          },
        },
      });

      friends = [];
      weightedResult.hits.hits.map((r) => {
        friends.push(r._source['id']);
      });
    }

    return friends;
  }
  async removeRelation(user_id: number) {
    try {
      await this.esClient.updateByQuery({
        index: ElasticSearchEnumValues.relations_idx,
        body: {
          script: {
            source: `
              for (int i = 0; i < ctx._source.friends.size(); i++) {
                if (ctx._source.friends[i].friend_id == params.friendId) {
                  ctx._source.friends.remove(i);
                  break; // Exit loop after removing the element
                }
              }
            `,
            params: {
              friendId: user_id,
            },
          },
          query: {
            bool: {
              must: [
                {
                  nested: {
                    path: 'friend',
                    query: {
                      bool: {
                        must: [{ term: { 'friends.friend_id': user_id } }],
                      },
                    },
                  },
                },
              ],
            },
          },
        },
      });
    } catch (_) {}
  }

  exponentialNormalize(value: number, min: number, max: number, exp = 2) {
    let scaled = (value - min) / (max - min);

    let transformed = Math.pow(scaled, exp);

    return transformed;
  }

  calculatePercentage(
    maxValue = 25,
    min_value = 5,
    index: number,
    devider: number,
  ) {
    if (index < min_value) index = min_value;
    if (index > maxValue) index = maxValue;

    return this.exponentialNormalize(index / (maxValue / devider), 0, devider);
  }

  async createU2uEntriesBasedOnTopUsers(
    self_user_id: number,
    user_ids: number[],
    mutualsDict: {},
    nearGrades: string[],
  ) {
    if (!user_ids.length) {
      return;
    }

    let paramn = 1;
    const allEntries = await this.dataSource.query(
      `
         select
          u2u.user_1_id,
          u2u.to_pn_id,
          u2u.score,
          u2u.question_category_id,
          u2u.question_subcategory_id,
          qsc.val as sub_cat_val
        from
          user2_user_data u2u
          inner join question_category qc on qc.id = u2u.question_category_id
          and qc.val In ('general')
          inner join question_sub_category qsc on qsc.id = u2u.question_subcategory_id
          left join user_master um on um.phone_number_id=u2u.to_pn_id
          left join phase_of_life pol on pol.id=um.curr_pol_id 
          left join contact_book cb on cb.user_id=$1 and cb.phone_number_id=u2u.to_pn_id
          left join user2_user_data self_u2u on self_u2u.user_1_id=$1 and self_u2u.to_pn_id=u2u.to_pn_id
        where
          u2u.user_1_id In (${user_ids.map((r, idx) => `$${++paramn}`)})
          and u2u.inactive is not true
          and self_u2u.id is null
          and u2u.question_subcategory_id is not null
          and u2u.shared is not true
          and CASE WHEN um.id is not null and pol.grade_status IN (${nearGrades.map(
            (r) => `$${++paramn}`,
          )}) THEN true WHEN um.id is null and cb.id is not null then TRUE ELSE FALSE END
      `,
      [self_user_id, ...user_ids, ...nearGrades],
    );

    const userToScoreDict = {};

    const devider = 3;

    const perBlock = 100 / devider;

    const idToValMap = {};

    let maxMutuals = -Infinity;
    let minValue = Infinity;

    Object.keys(mutualsDict).map((r) => {
      maxMutuals = mutualsDict[r] > maxMutuals ? mutualsDict[r] : maxMutuals;
      minValue = mutualsDict[r] < minValue ? mutualsDict[r] : minValue;
    });

    allEntries.map((r) => {
      idToValMap[r.question_subcategory_id] = r.sub_cat_val;
      if (
        userToScoreDict[r.question_subcategory_id + '_____' + r.to_pn_id] ==
        null
      ) {
        userToScoreDict[r.question_subcategory_id + '_____' + r.to_pn_id] = 0;
      }
      let mutuals = Math.min(maxMutuals, mutualsDict[r.user_1_id]);
      mutuals = mutuals == 0 ? 1 : mutuals;
      const percentage = this.calculatePercentage(
        maxMutuals,
        minValue,
        mutuals,
        3,
      );

      userToScoreDict[r.question_subcategory_id + '_____' + r.to_pn_id] =
        Math.max(
          userToScoreDict[r.question_subcategory_id + '_____' + r.to_pn_id] ??
            0,
          Number((r.score * percentage).toFixed(2)),
        );
    });

    const paramsStr = [];
    const params = [];
    let paramsN = 0;

    const redisData = {};

    Object.keys(userToScoreDict).map((r) => {
      const subCatVal = self_user_id + idToValMap[r.split('_____')[0]];
      if (!redisData[subCatVal]) {
        redisData[subCatVal] = [];
      }
      redisData[subCatVal].push(...[userToScoreDict[r], r.split('_____')[1]]);

      paramsStr.push(
        `($${++paramsN}, $${++paramsN}, $${++paramsN}, $${++paramsN}, $${++paramsN}, $${++paramsN},true)`,
      );
      params.push(
        ...[
          self_user_id,
          r.split('_____')[1],
          Math.floor(userToScoreDict[r]),
          userToScoreDict[r],
          allEntries[0].question_category_id,
          r.split('_____')[0],
        ],
      );
    });

    if (paramsStr.length) {
      await this.dataSource.transaction(async (qq) => {
        await qq.query(
          `
          INSERT INTO
            user2_user_data(
              user_1_id,
              to_pn_id,
              count,
              score,
              question_category_id,
              question_subcategory_id,
              shared
            )
          VALUES
            ${paramsStr.join(',')}
          `,
          params,
        );

        let redisPromises = [];
        Object.keys(redisData).map((r) => {
          redisPromises.push(this.redisClient.zadd(r, redisData[r]));
        });

        await Promise.all(redisPromises);
      });
    }
  }

  async getTopMutualsUsers(
    user_id: number,
    institutionId: number,
    allGradeDistanceSorted: string[],
    fromGender: GenderEnum,
    size = 5,
  ) {
    const query = {
      index: ElasticSearchEnumValues.ci_idx,
      size: 0,
      query: {
        bool: {
          must: [
            {
              term: {
                from_user: user_id,
              },
            },
          ],
        },
      },
      aggs: {
        mutuals: {
          terms: {
            field: 'from_user',
            order: {
              _count: 'desc',
            },
            size: 1000,
          },
        },
      },
    };

    const topUsersContacts = await this.esClient.search(query);

    const userScoreDict = {};

    const gradeToScoreDict = {};

    const maxMultiply = allGradeDistanceSorted.length;

    const genderDecayScores = {};

    genderDecayScores[fromGender] = 1;

    switch (fromGender) {
      case GenderEnum.male:
        genderDecayScores[GenderEnum.female] = 0.75;
      case GenderEnum.female:
        genderDecayScores[GenderEnum.male] = 0.65;
      case GenderEnum.nonbinary:
        genderDecayScores[GenderEnum.female] = 0.5;
        genderDecayScores[GenderEnum.male] = 0.5;
    }

    allGradeDistanceSorted.map((r, idx) => {
      gradeToScoreDict[r] = 1 + Math.max(0, maxMultiply - 0.5 * (idx + 1));
    });

    topUsersContacts.aggregations['mutuals']['buckets'].map((r) => {
      if (r.key != user_id) userScoreDict[r.key] = r.doc_count;
    });

    // 0 to 25 (devided in 5 mutuals batch) 0 to 100

    const otherQuery = {
      index: ElasticSearchEnumValues.user_idx,
      size: size,
      _source: ['id'],
      query: {
        function_score: {
          query: {
            bool: {
              must: [
                {
                  terms: {
                    id: Object.keys(userScoreDict),
                  },
                },
                {
                  term: {
                    insti_id: institutionId,
                  },
                },
              ],
            },
          },
          functions: [
            {
              script_score: {
                script: {
                  source: `
                      double score = 1.0;
                      if (params.userScoreDict.containsKey(doc['id'].value)) {
                          score = params.userScoreDict[doc['id'].value];
                          if (params.gradeToScoreDict.containsKey(doc['grade'].value)) {
                              score *= params.gradeToScoreDict[doc['grade'].value];
                          }
                      }
                      if(params.genderDecayScores.containsKey(doc['gender'].value)){
                        score *= params.genderDecayScores[doc['gender'].value]
                      }else{
                        score *= 0.5
                      }
                      return score;
                    `,
                  params: {
                    userScoreDict,
                    gradeToScoreDict,
                    genderDecayScores,
                  },
                },
              },
            },
          ],
          boost_mode: 'replace',
        },
      },
      sort: [
        {
          _score: {
            order: 'desc',
          },
        },
      ],
    };

    const result = await this.esClient.search(otherQuery);

    let user_ids = [];
    const newUserScoreDict = {};
    result.hits.hits.map((r) => {
      user_ids.push(r._source['id']);
      newUserScoreDict[r._source['id']] = r._score;
    });
    user_ids = user_ids.slice(0, 4);
    return { user_ids, userScoreDict: newUserScoreDict };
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
