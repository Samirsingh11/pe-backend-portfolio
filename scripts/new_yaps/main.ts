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
import { isEmail } from 'class-validator';
export const newUserTime = 24 * 60 * 60 * 1000;
// import { User } from '../../src/user/entities/user.entity';

import * as dotenv from 'dotenv';
import * as fs from 'fs';

initializeConfig();
async function initializeConfig() {
  const envConfig = dotenv.parse(fs.readFileSync('.env'));

  for (const key in envConfig) {
    process.env[key] = envConfig[key];
  }
}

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

export enum InstitutionTypeEnum {
  college = 'college',
  school = 'school',
}
interface tempUser {
  id: number;
  next_polls_in: string;
  creation_datetime: string;
  institution_id: number;
  grade_status: GradeStatusEnum;
  gender: GenderEnum;
  type: InstitutionTypeEnum;
}

const execAsync = promisify(exec);

const userIdToNumberId = 'user_id_to_number_id_';
const seenQuestionsList = 'seen_questions_list_';
const numberIdToUserId = 'number_id_to_user_id_';

export const randomRangeSleep = async (max: number, min: number) => {
  return await new Promise<void>((resolve, reject) => {
    setInterval(() => {
      resolve();
    }, Math.floor(Math.random() * (max - min + 1) + min) * 1000);
  });
};

const ImagekitCustomTransformer = (path: string, data: any) => {
  return path;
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

export enum selectedFromCategoryEnum {
  global = 'global',
  special = 'special',
  newOrRandom = 'newOrRandom',
  personalized = 'personalized',
}

export enum QuestionsGenreTypeEnum {
  FLIRT = 'flirt',
  CRUSH = 'crush',
  GENERAL = 'general',
}

export enum QuestionsTargetTypeEnum {
  MALE = 'male',
  FEMALE = 'female',
  ANY = 'any',
  OPPOSITE = 'opposite',
}

export enum RelationsStatusEnum {
  sent = 'sent',
  pending = 'pending',
  approved = 'approved',
  has_blocked = 'has_blocked',
  got_blocked = 'got_blocked',
  was_hidden = 'was_hidden',
  hid = 'hid',
}

const AllEmojis = [
  'https://em-content.zobj.net/source/twitter/376/grinning-face_1f600.png',
  'https://em-content.zobj.net/source/twitter/376/grinning-face-with-big-eyes_1f603.png',
  'https://em-content.zobj.net/source/twitter/376/grinning-face-with-smiling-eyes_1f604.png',
  'https://em-content.zobj.net/source/twitter/376/beaming-face-with-smiling-eyes_1f601.png',
  'https://em-content.zobj.net/source/twitter/376/grinning-squinting-face_1f606.png',
  'https://em-content.zobj.net/source/twitter/376/grinning-face-with-sweat_1f605.png',
  'https://em-content.zobj.net/source/twitter/376/rolling-on-the-floor-laughing_1f923.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-tears-of-joy_1f602.png',
  'https://em-content.zobj.net/source/twitter/376/slightly-smiling-face_1f642.png',
  'https://em-content.zobj.net/source/twitter/376/upside-down-face_1f643.png',
  'https://em-content.zobj.net/source/twitter/376/melting-face_1fae0.png',
  'https://em-content.zobj.net/source/twitter/376/winking-face_1f609.png',
  'https://em-content.zobj.net/source/twitter/376/smiling-face-with-smiling-eyes_1f60a.png',
  'https://em-content.zobj.net/source/twitter/376/smiling-face-with-halo_1f607.png',
  'https://em-content.zobj.net/source/twitter/376/smiling-face-with-hearts_1f970.png',
  'https://em-content.zobj.net/source/twitter/376/smiling-face-with-heart-eyes_1f60d.png',
  'https://em-content.zobj.net/source/twitter/376/star-struck_1f929.png',
  'https://em-content.zobj.net/source/twitter/376/face-blowing-a-kiss_1f618.png',
  'https://em-content.zobj.net/source/twitter/376/kissing-face_1f617.png',
  'https://em-content.zobj.net/source/twitter/376/smiling-face_263a-fe0f.png',
  'https://em-content.zobj.net/source/twitter/376/kissing-face-with-closed-eyes_1f61a.png',
  'https://em-content.zobj.net/source/twitter/376/kissing-face-with-smiling-eyes_1f619.png',
  'https://em-content.zobj.net/source/twitter/376/smiling-face-with-tear_1f972.png',
  'https://em-content.zobj.net/source/twitter/376/face-savoring-food_1f60b.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-tongue_1f61b.png',
  'https://em-content.zobj.net/source/twitter/376/winking-face-with-tongue_1f61c.png',
  'https://em-content.zobj.net/source/twitter/376/zany-face_1f92a.png',
  'https://em-content.zobj.net/source/twitter/376/squinting-face-with-tongue_1f61d.png',
  'https://em-content.zobj.net/source/twitter/376/money-mouth-face_1f911.png',
  'https://em-content.zobj.net/source/twitter/376/hugging-face_1f917.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-hand-over-mouth_1f92d.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-open-eyes-and-hand-over-mouth_1fae2.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-peeking-eye_1fae3.png',
  'https://em-content.zobj.net/source/twitter/376/shushing-face_1f92b.png',
  'https://em-content.zobj.net/source/twitter/376/thinking-face_1f914.png',
  'https://em-content.zobj.net/source/twitter/376/saluting-face_1fae1.png',
  'https://em-content.zobj.net/source/twitter/376/zipper-mouth-face_1f910.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-raised-eyebrow_1f928.png',
  'https://em-content.zobj.net/source/twitter/376/neutral-face_1f610.png',
  'https://em-content.zobj.net/source/twitter/376/expressionless-face_1f611.png',
  'https://em-content.zobj.net/source/twitter/376/face-without-mouth_1f636.png',
  'https://em-content.zobj.net/source/twitter/376/dotted-line-face_1fae5.png',
  'https://em-content.zobj.net/source/twitter/376/face-in-clouds_1f636-200d-1f32b-fe0f.png',
  'https://em-content.zobj.net/source/twitter/376/smirking-face_1f60f.png',
  'https://em-content.zobj.net/source/twitter/376/unamused-face_1f612.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-rolling-eyes_1f644.png',
  'https://em-content.zobj.net/source/twitter/376/grimacing-face_1f62c.png',
  'https://em-content.zobj.net/source/twitter/376/face-exhaling_1f62e-200d-1f4a8.png',
  'https://em-content.zobj.net/source/twitter/376/lying-face_1f925.png',
  'https://em-content.zobj.net/source/twitter/376/shaking-face_1fae8.png',
  'https://em-content.zobj.net/source/twitter/376/relieved-face_1f60c.png',
  'https://em-content.zobj.net/source/twitter/376/pensive-face_1f614.png',
  'https://em-content.zobj.net/source/twitter/376/sleepy-face_1f62a.png',
  'https://em-content.zobj.net/source/twitter/376/drooling-face_1f924.png',
  'https://em-content.zobj.net/source/twitter/376/sleeping-face_1f634.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-medical-mask_1f637.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-thermometer_1f912.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-head-bandage_1f915.png',
  'https://em-content.zobj.net/source/twitter/376/nauseated-face_1f922.png',
  'https://em-content.zobj.net/source/twitter/376/face-vomiting_1f92e.png',
  'https://em-content.zobj.net/source/twitter/376/sneezing-face_1f927.png',
  'https://em-content.zobj.net/source/twitter/376/hot-face_1f975.png',
  'https://em-content.zobj.net/source/twitter/376/cold-face_1f976.png',
  'https://em-content.zobj.net/source/twitter/376/woozy-face_1f974.png',
  'https://em-content.zobj.net/source/twitter/376/dizzy-face_1f635.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-spiral-eyes_1f635-200d-1f4ab.png',
  'https://em-content.zobj.net/source/twitter/376/exploding-head_1f92f.png',
  'https://em-content.zobj.net/source/twitter/376/cowboy-hat-face_1f920.png',
  'https://em-content.zobj.net/source/twitter/376/partying-face_1f973.png',
  'https://em-content.zobj.net/source/twitter/376/disguised-face_1f978.png',
  'https://em-content.zobj.net/source/twitter/376/smiling-face-with-sunglasses_1f60e.png',
  'https://em-content.zobj.net/source/twitter/376/nerd-face_1f913.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-monocle_1f9d0.png',
  'https://em-content.zobj.net/source/twitter/376/confused-face_1f615.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-diagonal-mouth_1fae4.png',
  'https://em-content.zobj.net/source/twitter/376/worried-face_1f61f.png',
  'https://em-content.zobj.net/source/twitter/376/slightly-frowning-face_1f641.png',
  'https://em-content.zobj.net/source/twitter/376/frowning-face_2639-fe0f.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-open-mouth_1f62e.png',
  'https://em-content.zobj.net/source/twitter/376/hushed-face_1f62f.png',
  'https://em-content.zobj.net/source/twitter/376/astonished-face_1f632.png',
  'https://em-content.zobj.net/source/twitter/376/flushed-face_1f633.png',
  'https://em-content.zobj.net/source/twitter/376/pleading-face_1f97a.png',
  'https://em-content.zobj.net/source/twitter/376/face-holding-back-tears_1f979.png',
  'https://em-content.zobj.net/source/twitter/376/frowning-face-with-open-mouth_1f626.png',
  'https://em-content.zobj.net/source/twitter/376/anguished-face_1f627.png',
  'https://em-content.zobj.net/source/twitter/376/fearful-face_1f628.png',
  'https://em-content.zobj.net/source/twitter/376/anxious-face-with-sweat_1f630.png',
  'https://em-content.zobj.net/source/twitter/376/sad-but-relieved-face_1f625.png',
  'https://em-content.zobj.net/source/twitter/376/crying-face_1f622.png',
  'https://em-content.zobj.net/source/twitter/376/loudly-crying-face_1f62d.png',
  'https://em-content.zobj.net/source/twitter/376/face-screaming-in-fear_1f631.png',
  'https://em-content.zobj.net/source/twitter/376/confounded-face_1f616.png',
  'https://em-content.zobj.net/source/twitter/376/persevering-face_1f623.png',
  'https://em-content.zobj.net/source/twitter/376/disappointed-face_1f61e.png',
  'https://em-content.zobj.net/source/twitter/376/downcast-face-with-sweat_1f613.png',
  'https://em-content.zobj.net/source/twitter/376/weary-face_1f629.png',
  'https://em-content.zobj.net/source/twitter/376/tired-face_1f62b.png',
  'https://em-content.zobj.net/source/twitter/376/yawning-face_1f971.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-steam-from-nose_1f624.png',
  'https://em-content.zobj.net/source/twitter/376/pouting-face_1f621.png',
  'https://em-content.zobj.net/source/twitter/376/angry-face_1f620.png',
  'https://em-content.zobj.net/source/twitter/376/face-with-symbols-on-mouth_1f92c.png',
  'https://em-content.zobj.net/source/twitter/376/smiling-face-with-horns_1f608.png',
  'https://em-content.zobj.net/source/twitter/376/angry-face-with-horns_1f47f.png',
  'https://em-content.zobj.net/source/twitter/376/skull_1f480.png',
  'https://em-content.zobj.net/source/twitter/376/skull-and-crossbones_2620-fe0f.png',
  'https://em-content.zobj.net/source/twitter/376/pile-of-poo_1f4a9.png',
  'https://em-content.zobj.net/source/twitter/376/clown-face_1f921.png',
  'https://em-content.zobj.net/source/twitter/376/ogre_1f479.png',
  'https://em-content.zobj.net/source/twitter/376/goblin_1f47a.png',
  'https://em-content.zobj.net/source/twitter/376/ghost_1f47b.png',
  'https://em-content.zobj.net/source/twitter/376/alien_1f47d.png',
  'https://em-content.zobj.net/source/twitter/376/alien-monster_1f47e.png',
  'https://em-content.zobj.net/source/twitter/376/robot_1f916.png',
  'https://em-content.zobj.net/source/twitter/376/grinning-cat_1f63a.png',
  'https://em-content.zobj.net/source/twitter/376/grinning-cat-with-smiling-eyes_1f638.png',
  'https://em-content.zobj.net/source/twitter/376/cat-with-tears-of-joy_1f639.png',
  'https://em-content.zobj.net/source/twitter/376/smiling-cat-with-heart-eyes_1f63b.png',
  'https://em-content.zobj.net/source/twitter/376/cat-with-wry-smile_1f63c.png',
  'https://em-content.zobj.net/source/twitter/376/kissing-cat_1f63d.png',
  'https://em-content.zobj.net/source/twitter/376/weary-cat_1f640.png',
  'https://em-content.zobj.net/source/twitter/376/crying-cat_1f63f.png',
  'https://em-content.zobj.net/source/twitter/376/pouting-cat_1f63e.png',
  'https://em-content.zobj.net/source/twitter/376/see-no-evil-monkey_1f648.png',
  'https://em-content.zobj.net/source/twitter/376/hear-no-evil-monkey_1f649.png',
  'https://em-content.zobj.net/source/twitter/376/speak-no-evil-monkey_1f64a.png',
];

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
export enum OptionTypeEnum {
  friend = 'friend',
  contact = 'contact',
  incontact = 'incontact',
  influencer = 'influencer',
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
    : never;
};

const pendingQuestionsList = 'pending_questions_list_';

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
    const set = eventDataListenerNameEnum.new_yaps;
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
        const eventData: pollsNew = JSON.parse(
          await this.redisClient.get(singleDataKey),
        );

        // const result = this.uploadContactHandler({
        //   contact: eventData.contacts,
        //   user_id: eventData.for_user_id,
        // });

        const result = await this.getPollsNew(eventData.for_user_id);

        if (result) {
          await this.redisClient.zrem(this.appName, lastItem);
          await this.redisClient.del(singleDataKey);
        }
      }
    }
  }

  async getPollsNew(user_id: number) {
    const colors = [
      '#1AD3FF',
      '#C87FFF',
      '#FC669E',
      '#FF8736',
      '#FF8736',
      '#FF8736',
    ];

    const user = await this.findSelfUser(user_id);

    const prevShowUserKey = 'prev_show_users' + user_id;

    const last_poll_time = user.next_polls_in;
    const newUser =
      new Date(user.creation_datetime).getTime() - new Date().getTime() >
      newUserTime;

    if (new Date().getTime() < new Date(last_poll_time).getTime()) {
      return {
        next_poll: new Date(last_poll_time).getTime(),
      };
    }

    await this.checkActivityKeyExists(user_id);

    const unAttemptedIds = await this.getUnattemptedIds(user_id);

    // low potential users
    if (!unAttemptedIds.length) {
      return true;
    }

    const prevSuggestedUsers = await this.redisClient.lrange(
      prevShowUserKey,
      0,
      -1,
    );
    const contactNumberIds = await this.getRandomContactsUser(
      user_id,
      'notOnApp',
      1000,
    );

    let seen_questions = await this.redisClient.lrange(
      seenQuestionsList + user_id,
      0,
      -1,
    );

    // TODO: product integration
    // const productQuestions = await this.questionsRepo.query(`

    //   `)

    let random_questions: {
      id?: number;
      image_url?: string;
      prompt?: string;
      emoji?: string;
      target?: QuestionsTargetTypeEnum;
      genre?: QuestionsGenreTypeEnum;
      question_category_id: number;
      question_subcategory_id: number;
      creation_datetime?: Date;
      cat_val: string;
      sub_cat_val: string;
      target_user_id?: number;
      upr_id?: number;
    }[] = [];

    const productQuesrtions = await this.getProductQuestions(user_id);

    random_questions = await this.dataSource.query(
      `select
        qq.*,
        qc.val as cat_val,
        qsc.val as sub_cat_val
      from
        question qq
        left join question_category qc on qc.id=qq.question_category_id
        left join question_sub_category qsc on qsc.id=qq.question_subcategory_id ${
          seen_questions.length
            ? `where qq.id Not In (${seen_questions.map(
                (r, idx) => `$${idx + 1}`,
              )})`
            : ``
        } order by random() limit 12`,
      [...seen_questions],
    );

    random_questions = [...random_questions, ...productQuesrtions];

    random_questions = shuffle(random_questions);

    let to_return: {
      total_q: number;
      result?: [
        {
          id?: number;
          emoji?: string;
          img_url?: string;
          total_options?: number;
          set_no?: number;
          prompt?: string;
          options?: {
            id?: number;
            type?: OptionTypeEnum;
            name?: string;
            referrer_id: number;
            img_url?: string;
            number?: number;
            selected_from_category_type?: selectedFromCategoryEnum;
            key_category?: string;
          }[];
          color?: string;
          can_rewind?: boolean;
          worth?: number;
        }?,
      ];
    } = {
      total_q: 12,
      result: [],
    };

    let prompt_to_id_dict = {};

    const excludeUserIds = [];
    const excludeNumberIds = [];

    const userIdToNumberIdMap = {};

    for (let i = 0; i < random_questions.length; i++) {
      let question = random_questions[i];
      question.image_url =
        AllEmojis[Math.floor(AllEmojis.length * Math.random())];
      let options: {
        id?: number;
        type?: OptionTypeEnum;
        name?: string;
        referrer_id: number;
        img_url?: string;
        number?: number;
        initials?: string;
        selected_from_category_type?: selectedFromCategoryEnum;
        key_category?: string;
      }[] = [];
      // ! removed target gen logic

      let optionIds = await this.getTopFourOptions(
        user_id,
        newUser,
        question.cat_val,
        question.sub_cat_val,
        contactNumberIds.map((r) => r.number),
        user,
        excludeNumberIds,
        excludeUserIds,
        prevSuggestedUsers,
        0,
        i,
      );

      optionIds = [
        {
          id: question.target_user_id,
          key_category: null,
          selected_from_category_type: null,
        },
        ...optionIds,
      ]
        .filter((r) => r.id != null)
        .slice(0, 4);

      const optionsIdsNumberIdToDataMap: {
        [key: number]: {
          id: number;
          selected_from_category_type: selectedFromCategoryEnum;
          key_category: string;
        };
      } = {};
      optionIds.map((r) => {
        optionsIdsNumberIdToDataMap[r.id] = r;
      });

      if (optionIds.length) {
        excludeNumberIds.push(...optionIds.map((r) => r.id));
        const data = await this.getNumberIdsOptionsData(
          optionIds.map((r) => r.id),
          user_id,
        );
        Object.keys(data.userIds).map((r) => {
          userIdToNumberIdMap[data.userIds[r]] = r;
          excludeUserIds.push(data.userIds[+r]);
          options.push({
            id: null,
            referrer_id: data.userIds[r],
            type: OptionTypeEnum.friend,
            key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
            selected_from_category_type:
              optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
          });
        });

        Object.keys(data.newNumbersIds).map((r) => {
          options.push({
            id: +r,
            referrer_id: +r,
            type: OptionTypeEnum.contact,
            key_category: optionsIdsNumberIdToDataMap[+r]?.key_category,
            selected_from_category_type:
              optionsIdsNumberIdToDataMap[+r]?.selected_from_category_type,
          });
        });
      }

      if (optionIds.length < 4) {
        const influencers = await this.getInfluencerData([]);
        let influencers_list = [];
        Object.keys(influencers).map((r) =>
          influencers_list.push(influencers[r]),
        );
        influencers_list = shuffle(influencers_list);
        influencers_list = influencers_list.splice(0, 4);
        options.push(...influencers_list);
      }

      options = options.slice(0, 4);

      to_return.result.push({
        color: colors[Math.floor(Math.random() * colors.length)],
        emoji: question.emoji,
        img_url: question.image_url,
        prompt: question.prompt,
        options: options,
        set_no: 1,
        total_options: 4,
        worth: 6,
      });
    }

    if (to_return.result.length) {
      let params = [];
      to_return.result.map((r) => {
        params.push(...[user_id, prompt_to_id_dict[r.prompt]]);
      });
      let n = 0;

      let total_options = [];
      to_return.result.map((r) => total_options.push(...r.options));

      await this.dataSource.manager.transaction(async (qq) => {
        const specialUserEvents: OptionsPickedEventData[] = [];

        let query_result = await qq.query(
          `
      INSERT INTO
        activity(attempter_user_id, question_id, creation_datetime)
      VALUES
        ${to_return.result.map((r) => `($${++n},$${++n},now())`)} RETURNING id,
        question_id;
          `,
          params,
        );

        if (productQuesrtions.length) {
          await qq.query(
            `
        UPDATE
          user_product_relation
        set
          count = user_product_relation.count - 1
        where
          id IN (${productQuesrtions.map((r, idx) => `$${idx + 1}`)})
            `,
            productQuesrtions.map((r) => r.upr_id),
          );
        }

        const question_id_to_activity_id_dict = {};

        query_result.map((r) => {
          question_id_to_activity_id_dict[r.question_id] = r.id;
        });

        to_return.result.map((r) => {
          r.id = question_id_to_activity_id_dict[prompt_to_id_dict[r.prompt]];
        });

        n = 0;
        let paramsOptions = [];
        let query = [];
        to_return.result.map((r) => {
          r.options.map((rr, idx) => {
            specialUserEvents.push({
              first_distance_key: rr.key_category,
              number_id:
                rr.type == OptionTypeEnum.contact
                  ? rr.referrer_id
                  : userIdToNumberIdMap[rr.referrer_id],
              time: new Date().toString(),
            });
            let user_id = null;
            let contact_id = null;
            let influencer_id = null;
            switch (rr.type) {
              case OptionTypeEnum.friend:
                user_id = rr.referrer_id;
                break;
              case OptionTypeEnum.contact:
                contact_id = rr.referrer_id;
                break;
              case OptionTypeEnum.incontact:
                user_id = rr.referrer_id;
                break;
              case OptionTypeEnum.influencer:
                influencer_id = rr.referrer_id;
                break;
            }
            paramsOptions.push(
              r.id,
              rr.type,
              idx + 1,
              user_id,
              contact_id,
              influencer_id,
              rr.selected_from_category_type,
              rr.key_category,
            );

            query.push(
              `($${++n},$${++n},$${++n},$${++n},$${++n},$${++n},$${++n},$${++n})`,
            );
          });
        });

        let optionsData = await qq.query(
          `
        INSERT into
          activities_options(
            activity_id,
            option_type,
            "order",
            user_id,
            contact_id,
            influencer_id,
            selected_from_type,
            key_category
          )VALUES ${query.join(',')} RETURNING id,activity_id,"order"
          `,
          paramsOptions,
        );

        const activityIdToOrderToOptionId = {};

        optionsData.map((r) => {
          if (!activityIdToOrderToOptionId[r.activity_id]) {
            activityIdToOrderToOptionId[r.activity_id] = {};
          }
          activityIdToOrderToOptionId[r.activity_id][r.order] = r.id;
        });

        to_return.result.map((r) => {
          r.options.map((rr, idx) => {
            rr.id = activityIdToOrderToOptionId[r.id][idx + 1];
            delete rr.referrer_id;
          });
        });

        const membersNotExists =
          (await this.redisClient.scard(pendingQuestionsList + user_id)) == 0;

        if (membersNotExists == false) {
          return false;
        }

        await this.addToSet(
          pendingQuestionsList + user_id,
          to_return.result.map((r) => r.id),
        );

        if (specialUserEvents.length)
          await this.pushEvent<eventDataListenerNameEnum.options_picked_events>(
            `selected_user_${Math.random()}_${user_id}`,
            specialUserEvents,
            eventDataListenerNameEnum.options_picked_events,
          );
      });
    }

    return true;
  }

  async getProductQuestions(user_id: number) {
    const questions = await this.dataSource.query(
      `
        with
          dd as (
            select
              DISTINCT ON (upr.user_id) upr.id,
              upr.question_id,
              upr.user_id
            from
              user_product_relation upr
            where
              upr.target_user_id = $1
              and upr.feature_id = 5
              and upr.count > 0
            limit
              12
          ), updt_data as (
            UPDATE
              user_product_relation
            set
              count = user_product_relation.count - 1
            where
              id in (
                select
                  dd.id
                from
                  dd
              ) and false
          )
        select
          dd.id as upr_id,
          dd.user_id as target_user_id,
          qq.*,
          qc.val as cat_val,
          qsc.val as sub_cat_val
        from
          dd
          left join question qq on qq.id = dd.question_id
          left join question_category qc on qc.id = qq.question_category_id
          left join question_sub_category qsc on qsc.id = qq.question_subcategory_id
      `,
      [user_id],
    );

    const dataToReturn: {
      id?: number;
      image_url?: string;
      prompt?: string;
      emoji?: string;
      target?: QuestionsTargetTypeEnum;
      genre?: QuestionsGenreTypeEnum;
      question_category_id: number;
      question_subcategory_id: number;
      creation_datetime?: Date;
      cat_val: string;
      sub_cat_val: string;
      target_user_id?: number;
      upr_id?: number;
    }[] = [...questions];

    return dataToReturn;
  }

  async pushEvent<K extends eventDataListenerNameEnum>(
    event_key: string,
    event_data_obj: EventDataMapping[K],
    event_name: K,
    score = new Date().getTime(),
  ) {
    const singleDataKey = event_name + event_key + 'data';

    const members = [score, event_key];
    await this.redisClient.zadd(event_name, ...members);
    await this.redisClient.set(singleDataKey, JSON.stringify(event_data_obj));
  }

  async getInfluencerData(influencer_ids: number[]): Promise<{
    [id: number]: {
      id: number;
      img_url: string;
      name: string;
      type: OptionTypeEnum;
      number: number;
    };
  }> {
    let result: {
      [id: number]: {
        id: number;
        img_url: string;
        name: string;
        type: OptionTypeEnum;
        number: number;
      };
    } = {};
    let influencerData: {
      [id: number]: {
        id: number;
        referrer_id: number;
        img_url: string;
        name: string;
        type: OptionTypeEnum;
        number: number;
      };
    } = {
      111: {
        id: 111,
        referrer_id: 111,
        img_url: ImagekitCustomTransformer(
          'glif-realistic-photo-generator-yap-8e4d729a2c-n1y2lcvtv387wiouacjmes1n.jpg',
          {},
        ),
        name: 'Josh West',
        type: OptionTypeEnum.influencer,
        number: 999999999,
      },
      112: {
        id: 112,
        referrer_id: 112,
        img_url: ImagekitCustomTransformer(
          'glif-realistic-photo-generator-yap-8e4d729a2c-n3gkp4stthq8betqpywuyi4z.jpg',
          {},
        ),
        name: 'Ryan Adams',
        type: OptionTypeEnum.influencer,
        number: 9999999999,
      },
      113: {
        id: 113,
        referrer_id: 113,
        img_url: ImagekitCustomTransformer('ew4lzw4mmgfowqixenxl.jpg', {}),
        name: 'Sydney William',
        type: OptionTypeEnum.influencer,
        number: 9999999999,
      },
      114: {
        id: 114,
        referrer_id: 114,
        img_url: ImagekitCustomTransformer(
          'glif-realistic-photo-generator-yap-8e4d729a2c-f2ahr4gcoglgn598ufrmqduf.jpg',
          {},
        ),
        name: 'Iris Ray',
        type: OptionTypeEnum.influencer,
        number: 9999999999,
      },
      115: {
        id: 115,
        referrer_id: 115,
        img_url: ImagekitCustomTransformer(
          'glif-realistic-photo-generator-yap-8e4d729a2c-xwj509kkjhtbaq1u0afy3ysi.jpg',
          {},
        ),
        name: 'Timothy',
        type: OptionTypeEnum.influencer,
        number: 999999999,
      },
      116: {
        id: 116,
        referrer_id: 116,
        img_url: ImagekitCustomTransformer(
          'glif-realistic-photo-generator-yap-8e4d729a2c-y4lq5lqfil68lv0f63hm1ok8.jpg',
          {},
        ),
        name: 'Damian',
        type: OptionTypeEnum.influencer,
        number: 9999999999,
      },
      117: {
        id: 117,
        referrer_id: 117,
        img_url: ImagekitCustomTransformer(
          'glif-realistic-photo-generator-yap-8e4d729a2c-wooizjculr83kgxnjvsmuzkp.jpg',
          {},
        ),
        name: 'Hannah',
        type: OptionTypeEnum.influencer,
        number: 9999999999,
      },
      118: {
        id: 118,
        referrer_id: 118,
        img_url: ImagekitCustomTransformer('xjrmduxilqrk6ew2eby8.jpg', {}),
        name: 'Mia',
        type: OptionTypeEnum.influencer,
        number: 9999999999,
      },
    };

    if (!influencer_ids.length) {
      return influencerData;
    }

    return influencerData;
  }

  async getNumberIdsOptionsData(number_ids: number[], self_user_id: number) {
    const userIds = await this.getUserIdsFromNumberIds(number_ids);

    let newNumbersIds = {};
    const toFetchContactIdFor = [];
    number_ids.map((r) => {
      if (!userIds[r]) {
        toFetchContactIdFor.push(r);
      }
    });

    const contact_ids = await this.dataSource.query(
      `
      select
      	cb.id,cb.phone_number_id
      from
        contact_book cb
      where
        cb.user_id = $1
        and cb.phone_number_id IN (${toFetchContactIdFor.map(
          (r, idx) => `$${idx + 2}`,
        )})
      `,
      [self_user_id, ...toFetchContactIdFor],
    );

    contact_ids.map((r) => {
      newNumbersIds[r.phone_number_id] = r.id;
    });

    return { newNumbersIds, userIds };
  }

  async getUserIdsFromNumberIds(number_ids: number[]) {
    let promises = [];

    number_ids.map((r) => {
      promises.push(this.redisClient.get(numberIdToUserId + r));
    });

    const resolved = await Promise.all(promises);

    const toFetchFromDb = [];

    const toReturnMap = {};

    resolved.map((r, idx) => {
      if (!r) {
        toFetchFromDb.push(number_ids[idx]);
      } else {
        toReturnMap[number_ids[idx]] = r;
      }
    });

    if (toFetchFromDb?.length) {
      const dbResult = await this.dataSource.query(
        `

      select um.id,um.phone_number_id from user_master um where um.phone_number_id In (${toFetchFromDb.map(
        (r, idx) => `$${idx + 1}`,
      )}) and um.is_deactivated is not null and um.is_banned is not null and um.has_not_seen_onboarding_screen is not true
          `,
        [toFetchFromDb],
      );

      promises = [];
      for (let i = 0; i < dbResult.length; i++) {
        const data = dbResult[i];
        promises.push(
          this.redisClient.setex(
            numberIdToUserId + data.phone_number_id,
            30 * 60 * 1000,
            data.id,
          ),
        );

        toReturnMap[data.phone_number_id] = data.id;
      }
    }

    return toReturnMap;
  }

  async getTopFourOptions(
    user_id: number,
    is_new_user: boolean,
    question_type: string,
    question_sub_type: string,
    contact_number_ids: number[],
    user?: tempUser,
    exclude_number_list = [],
    exclude_user_ids = [],
    low_potential_numbers = [],
    shuffle_count = 0,
    question_idx = 0,
  ): Promise<
    {
      id: number;
      selected_from_category_type: selectedFromCategoryEnum;
      key_category: string;
    }[]
  > {
    //* exclude list should also have this
    const blockedUsers = await this.getDirectRelations(user_id, [
      RelationsStatusEnum.got_blocked,
      RelationsStatusEnum.has_blocked,
    ]);
    const exclude = await this.getnumberIdFromUserId(blockedUsers);

    exclude_user_ids.push(...blockedUsers);

    blockedUsers.map((r) => {
      if (exclude[r]) {
        exclude_number_list.push(exclude[r]);
      }
    });

    let getPersonalized = true;
    let getGlobal = true;
    let getNewOrRandom = true;
    let getSpecialUsers = true;

    switch (shuffle_count) {
      case 1:
        getGlobal = false;
        getSpecialUsers = false;
      case 2:
        getPersonalized = false;
        getNewOrRandom = false;
    }

    user ??= await this.findSelfUser(user_id);

    let [personalizedData, globalData, specialPeople, randomOrNewData] =
      await Promise.all([
        getPersonalized
          ? this.getPersonalized(
              user_id,
              question_type,
              question_sub_type,
              8,
              exclude_number_list,
              low_potential_numbers,
              question_idx,
            )
          : [],
        getGlobal
          ? this.getGlobal(
              user_id,
              question_type,
              question_sub_type,
              contact_number_ids,
              8,
              exclude_number_list,
              low_potential_numbers,
              user,
            )
          : [],
        getSpecialUsers
          ? this.getSpecialUsers(
              user_id,
              question_sub_type,
              contact_number_ids,
              user,
              exclude_number_list,
              low_potential_numbers,
              8,
            )
          : [],
        getNewOrRandom
          ? this.getNewRandomPeople(
              user_id,
              question_sub_type,
              contact_number_ids,
              user,
              exclude_number_list,
              exclude_user_ids,
              low_potential_numbers,
              8,
              is_new_user,
            )
          : [],
      ]);

    const userDict = {};

    let options: {
      id: number;
      selected_from_category_type: selectedFromCategoryEnum;
      key_category: string;
    }[] = [];

    let n = 0;

    let iterations = 0;

    personalizedData = shuffle(personalizedData);
    globalData = shuffle(globalData);
    specialPeople = shuffle(specialPeople);
    randomOrNewData = shuffle(randomOrNewData);

    while (n <= 3 && iterations < 10) {
      iterations++;
      if (globalData[n] && !userDict[globalData[n]]) {
        options.push({
          id: globalData[n],
          key_category: null,
          selected_from_category_type: selectedFromCategoryEnum.global,
        });
        userDict[globalData[n]] = 1;
      }
      if (
        specialPeople[n]?.number_id &&
        !userDict[specialPeople[n]?.number_id]
      ) {
        options.push({
          id: specialPeople[n]?.number_id,
          key_category: specialPeople[n]?.categoryKey,
          selected_from_category_type: selectedFromCategoryEnum.special,
        });
        userDict[specialPeople[n]?.number_id] = 1;
      }
      if (personalizedData[n] && !userDict[personalizedData[n]]) {
        options.push({
          id: personalizedData[n],
          key_category: null,
          selected_from_category_type: selectedFromCategoryEnum.personalized,
        });
        userDict[personalizedData[n]] = 1;
      }

      if (randomOrNewData[n] && !userDict[randomOrNewData[n].number_id]) {
        options.push({
          id: randomOrNewData[n].number_id,
          key_category: randomOrNewData[n]?.categoryKey,
          selected_from_category_type: selectedFromCategoryEnum.newOrRandom,
        });
        userDict[randomOrNewData[n].number_id] = 1;
      }
      ++n;
    }

    options = shuffle(options);

    return options;
  }

  async getPersonalized(
    user_id: number,
    question_type: string,
    question_subtype: string,
    options: number,
    exclude_list: number[],
    lowPotentialNumbers: number[],
    question_idx = 0,
  ) {
    let key = user_id + question_subtype;
    let total_items = await this.redisClient.zcard(key);

    const fromButtomHalf = question_idx % 2 == 0 ? false : true;
    let start = fromButtomHalf ? Math.floor(total_items / 2) : 0;
    let end = fromButtomHalf ? -1 : Math.floor(total_items / 2);
    // TODO: also from other suggested types ?? why
    // * DONE: close friend suggestionMimic

    let allNumberIds = await this.redisClient.zrange(key, start, end);

    if (allNumberIds.length < 4 || fromButtomHalf || Math.random() > 0.5) {
      key = user_id + question_type;
      total_items = await this.redisClient.zcard(key);
      start = fromButtomHalf ? Math.floor(total_items / 2) : 0;
      end = fromButtomHalf ? -1 : Math.floor(total_items / 2);
      end = end == 0 ? -1 : end;
      const categoriesIds = await this.redisClient.zrange(key, start, end);
      allNumberIds = [...allNumberIds, ...categoriesIds];
    }

    return weightedRandomSelect(
      allNumberIds,
      lowPotentialNumbers,
      [],
      exclude_list,
      options,
    )
      .splice(0, 4)
      .map((r) => +r);
  }

  createDistanceKey(user: tempUser, question_subtype: string) {
    const keys = [];
    const defKey = [
      user.institution_id,
      question_subtype,
      user.grade_status,
      user.gender,
    ].join('_');

    keys.push(defKey);

    const genders = [GenderEnum.female, GenderEnum.male];

    // TODO: similar categories extenstions too
    ['gender', 'grade'].map((r) => {
      if (r == 'gender') {
        genders.map((r) => {
          const fKey = [user.institution_id, question_subtype];
          if (r != user.gender) {
            fKey.push(user.grade_status, r);
            keys.push(fKey.join('_'));
          }
        });
      } else {
        measure[user.type]?.[user.grade_status].map((r) => {
          const fKey = [user.institution_id, question_subtype, r];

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

  async getGlobal(
    user_id: number,
    question_type: string,
    question_subtype: string,
    contact_ids: number[],
    total_options = 4,
    excludeList: number[],
    lowPotentialNumbers: number[],
    user?: tempUser,
  ): Promise<number[]> {
    // crush and flirt global?
    const crushAndFlirtGlobal = await this.redisClient.get('cfGlobal');
    if (['crush', 'flirt'].includes(question_type) && !crushAndFlirtGlobal) {
      return [];
    }

    user ??= await this.findSelfUser(user_id);

    const keys = this.createDistanceKey(user, question_subtype);

    const esResult = await this.questionOptionsAdvance(
      keys,
      contact_ids,
      total_options,
      excludeList,
      lowPotentialNumbers,
    );

    return esResult;
  }

  async getSpecialUsers(
    user_id: number,
    question_subtype: string,
    contact_ids: number[],
    user?: tempUser,
    excludeList = [],
    lowPotentialNumbers = [],
    total_itms = 4,
  ): Promise<{ number_id: number; categoryKey: string }[]> {
    user ??= await this.findSelfUser(user_id);

    const keys = this.createDistanceKey(user, question_subtype);

    const esResult = await this.getSpecialUsersEs(
      keys,
      contact_ids,
      total_itms,
      undefined,
      excludeList,
      lowPotentialNumbers,
    );

    return esResult;
  }

  async getNewRandomPeople(
    user_id: number,
    question_subtype: string,
    contact_number_ids: number[],
    user?: tempUser,
    excludeNumberList = [],
    excludeUserList = [],
    lowPotentialNumbers = [],
    total_items = 4,
    is_new_user = false,
    question_idx = 0,
  ): Promise<{ number_id: number; categoryKey?: string }[]> {
    const createRandom = is_new_user
      ? true
      : question_idx % 2 == 0
      ? true
      : false;
    if (!createRandom) {
      user ??= await this.findSelfUser(user_id);

      const keys = this.createDistanceKey(user, question_subtype);

      const esResult = await this.getSpecialUsersEs(
        keys,
        contact_number_ids,
        total_items,
        true,
        excludeNumberList,
        lowPotentialNumbers,
      );

      return esResult;
    } else {
      const result = await this.CreateRandom(
        user_id,
        user,
        4,
        excludeUserList,
        excludeNumberList,
        lowPotentialNumbers,
      );

      return result.map((r) => {
        return {
          number_id: r,
          categoryKey: null,
        };
      });
    }
  }

  private async CreateRandom(
    user_id: number,
    user: tempUser,
    total_len = 4,
    exclude_user_ids = [],
    exclude_number_ids = [],
    lowPotentialNumbers = [],
  ) {
    let user_ids = [];
    let numbers_ids = [];
    // low potential users no use
    const randomFriends = await this.getDirectRelations(
      user_id,
      [RelationsStatusEnum.approved],
      exclude_user_ids,
      'random',
      total_len,
    );

    randomFriends.map((r) => {
      user_ids.push(r);
      total_len -= 1;
    });

    if (total_len) {
      //TODO: +2 grade if no contacts then +4
      //  same school upto distance
      // low potential users no use
      const esResult = await this.getSchoolUsersWithNearestNeighbours(
        user.institution_id,
        user.grade_status,
        user.type,
        undefined,
        exclude_user_ids,
      );

      esResult.map((r) => {
        user_ids.push(r);
        total_len -= 1;
      });
    }

    if (total_len) {
      // low potential users no use
      const esResult = await this.getRandomContactsUser(
        user_id,
        'onApp',
        4,
        exclude_number_ids,
        lowPotentialNumbers,
      );

      esResult.map((r) => {
        user_ids.push(r.on_app_id);
        total_len -= 1;
      });
    }

    user_ids = user_ids.slice(0, 4);

    const numberIdsDict = await this.getNumberIdsBasedOnUserIds(user_ids);

    const localNumbers = [];

    user_ids.map((r) => {
      if (numberIdsDict[r]) {
        localNumbers.push(numberIdsDict[r]);
      }
    });

    numbers_ids = localNumbers;

    if (total_len) {
      const esResult = await this.getDistanceBasedTopContacts(
        user,
        8,
        exclude_number_ids,
        exclude_user_ids,
        lowPotentialNumbers,
      );
      esResult.map((r) => {
        numbers_ids.push(r.number_id);
        total_len -= 1;
      });
    }

    numbers_ids = numbers_ids.slice(0, 4);

    return numbers_ids;
  }
  async getnumberIdFromUserId(user_ids: number[]) {
    let promises = [];

    user_ids.map((r) => {
      promises.push(this.redisClient.get(userIdToNumberId + r));
    });

    const resolved = await Promise.all(promises);

    const toFetchFromDb = [];

    const toReturnMap = {};

    resolved.map((r, idx) => {
      if (!r) {
        toFetchFromDb.push(user_ids[idx]);
      } else {
        toReturnMap[user_ids[idx]] = r;
      }
    });

    if (toFetchFromDb?.length) {
      const dbResult = await this.dataSource.query(
        `

      select um.id,um.phone_number_id from user_master um where um.id In (${toFetchFromDb.map(
        (r, idx) => `$${idx + 1}`,
      )}) and um.is_deactivated is not true and um.is_banned is not true and um.has_not_seen_onboarding_screen is not true
          `,
        [toFetchFromDb],
      );

      promises = [];
      for (let i = 0; i < dbResult.length; i++) {
        const data = dbResult[i];
        promises.push(
          this.redisClient.setex(
            userIdToNumberId + data.id,
            30 * 60 * 1000,
            data.phone_number_id,
          ),
        );

        toReturnMap[data.id] = data.phone_number_id;
      }
    }

    return toReturnMap;
  }

  async getNumberIdsBasedOnUserIds(user_ids = []) {
    if (!user_ids.length) {
      return {};
    }
    const esResult = await this.esClient.search({
      index: ElasticSearchEnumValues.ci_idx,
      _source: ['number', 'on_app_id'],
      query: {
        terms: {
          on_app_id: user_ids,
        },
      },
    });

    const data = {};

    esResult.hits.hits.map((r) => {
      data[r._source['on_app_id']] = r._source['number'];
    });

    return data;
  }

  async getRandomContactsUserEs(
    user_id: number,
    users: 'both' | 'onApp' | 'notOnApp',
    limit = 20,
  ): Promise<{ number: number; on_app_id: number }[]> {
    let query = {};
    if (users == 'both') {
      query = {
        query: {
          script_score: {
            query: {
              bool: {
                must: [
                  {
                    match: {
                      from_user: user_id,
                    },
                  },
                ],
              },
            },
            script: {
              source: `if (doc['on_app_id'].size() != 0 && doc['on_app_id'].value != null){
                return _score * 100;
              }else{
              return _score;
            } `,
            },
          },
        },
      };
    } else if (users == 'onApp') {
      query = {
        query: {
          bool: {
            must: [
              {
                match: {
                  from_user: user_id,
                },
              },
              {
                exists: {
                  field: 'on_app_id',
                },
              },
            ],
          },
        },
      };
    } else {
      query = {
        query: {
          bool: {
            must: [
              {
                match: {
                  from_user: user_id,
                },
              },
            ],
            must_not: [
              {
                exists: {
                  field: 'on_app_id',
                },
              },
            ],
          },
        },
      };
    }

    if (Object.keys(query).length) {
      const result = await this.esClient.search({
        index: ElasticSearchEnumValues.ci_idx,
        _source: ['number', 'on_app_id'],
        size: limit,
        body: query,
        sort: {
          _script: {
            script: 'Math.random()',
          },
        },
      });

      return result.hits.hits.map(
        (r) => r._source as { number: number; on_app_id: number },
      );
    }

    return [];
  }

  async getSpecialUsersEs(
    keys: string[],
    contact_ids: number[],
    total_items = 4,
    is_new = false,
    excludeList = [],
    lowPotentialNumbers = [],
  ): Promise<
    {
      number_id: number;
      categoryKey: string;
    }[]
  > {
    const result: {
      number_id: number;
      categoryKey: string;
    }[] = [];

    let sortedIntervalBasedTypes = [];
    Object.keys(userBoostSettings).map((r) => {
      if (!r.includes('product')) {
        sortedIntervalBasedTypes.push(userBoostSettings[r]);
      }
    });

    sortedIntervalBasedTypes = sortedIntervalBasedTypes.sort(
      (a, b) => a.interval - b.interval,
    );

    let recurringData = {};

    let total_chances = 0;
    let n = 0;
    sortedIntervalBasedTypes.map((r) => {
      // recurringData[]
      for (let jj = n; jj < r.chances; jj++) {
        recurringData[jj] = r;
        total_chances = jj;
      }
    });

    for (let i = 0; i < keys.length; i++) {
      const must = [];
      if (is_new) {
        must.push({
          term: {
            user_types: userBoostSettings.NewUser.type,
          },
        });
      }

      const must_not = [];
      if (excludeList.length) {
        must_not.push({
          terms: {
            number_id: excludeList,
          },
        });
      }
      const esResult = await this.esClient.search({
        size: total_items,
        index: ElasticSearchEnumValues.special_user_scores_idx,
        _source: ['number_id', 'category'],
        query: {
          function_score: {
            query: {
              bool: {
                must: [
                  {
                    term: {
                      category: keys[i],
                    },
                  },
                  {
                    bool: {
                      should: [
                        {
                          exists: {
                            field: 'on_app_id',
                          },
                        },
                        {
                          terms: {
                            number_id: contact_ids,
                          },
                        },
                      ],
                      minimum_should_match: 1,
                    },
                  },
                  ...must,
                ],
                must_not: must_not,
              },
            },
            functions: [
              {
                script_score: {
                  script: {
                    lang: 'painless',
                    source: `
                      Map recurringData = params.recurringData;
                      Map lowPotentialNumbersMap = params.lowPotentialNumbersMap;
                      long total_score = params.total_score;
                      long leastTime = Long.MAX_VALUE;
                      double reactivatePercentage = 0;
      
                      long difference = doc['total_chances_limit'].value - doc['total_picked'].value;
      
                      if (difference > total_score) {
                          leastTime = doc['product_chance_interval'].value;
                          reactivatePercentage = 0.9;
                      } else {
                          leastTime = recurringData[doc['total_picked'].value].interval;
                          reactivatePercentage = recurringData[doc['total_picked'].value].interval_reactivation_percentage_start;
                      }
      
                      long distance = new Date().getTime() - doc['last_picked_time'].value;
                      double numeratorExponent = -((Math.log(6.813) / (reactivatePercentage * leastTime)) * distance);
                      double denominatorExponent = -(Math.log(100) / 2.4);
      
                      double numerator = 1 - Math.exp(numeratorExponent);
                      double denominator = 1 - Math.exp(denominatorExponent);
      
                      double power = 1 - (numerator / denominator);
      
                      if (power > 1) power = 1;
                      if (power <= 0) power = 0.1;
      
                      boolean isLowPotentialUser = lowPotentialNumbersMap.containsKey(doc['number_id'].value);
      
                      double customScore = doc['score'].value * Math.pow(10, power) * (isLowPotentialUser ? 0.01 : 1);
      
                      return customScore;
                    `,
                    params: {
                      recurringData: recurringData,
                      total_score: total_chances,
                      lowPotentialNumbersMap: lowPotentialNumbers.reduce(
                        (acc, r) => {
                          acc[r] = 1;
                          return acc;
                        },
                        {},
                      ),
                    },
                  },
                },
              },
            ],
            score_mode: 'multiply',
            boost_mode: 'multiply',
          },
        },
        sort: [
          {
            _score: {
              order: 'desc',
            },
          },
        ],
      });

      esResult.hits.hits.map((r) => {
        if (r?._source['number_id'] != null) {
          result.push({
            number_id: r?._source['number_id'],
            categoryKey: r?._source['category'],
          });
          total_items -= 1;
        }
      });
      if (total_items == 0) {
        break;
      }
    }

    return result;
  }

  async redisFetch(key: string) {
    return await this.redisClient.get(key);
  }

  async getDirectRelations(
    user_id: number,
    status: RelationsStatusEnum[],
    exclude_list = [] as number[],
    last_updt_time_order?: 'asc' | 'desc' | 'random',
    size = 15,
  ): Promise<number[]> {
    let mustNot = {};

    if (exclude_list.length) {
      mustNot['must_not'] = [
        {
          terms: {
            id: exclude_list,
          },
        },
      ];
    }

    const sort = {};

    if (last_updt_time_order === 'random') {
      sort['sort'] = [
        {
          _script: {
            type: 'number',
            script: {
              lang: 'painless',
              source: 'Math.random()',
            },
            order: 'asc',
          },
        },
      ];
    } else if (last_updt_time_order != null) {
      sort['sort'] = [
        {
          'friends.last_updt_time': {
            order: last_updt_time_order,
          },
        },
      ];
    }

    const body = await this.esClient.search({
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
                    },
                  },
                  inner_hits: {
                    _source: ['friends.friend_id'],
                  },
                },
              },
            ],
            ...mustNot,
          },
        },
      },
      ...sort,
    });

    const friends =
      body?.hits?.hits[0]?.inner_hits?.friends?.hits?.hits.map(
        (r) => r?._source?.friend_id,
      ) || [];

    return friends;
  }

  async getRandomContactsUser(
    user_id: number,
    users: 'both' | 'onApp' | 'notOnApp',
    limit = 20,
    exclude_list = [],
    lowPotentialUsers = [],
  ): Promise<{ number: number; on_app_id: number }[]> {
    let query = {};

    const must_not = { must_not: [] };
    if (exclude_list.length) {
      must_not['must_not'] = [
        {
          terms: {
            id: exclude_list,
          },
        },
      ];
    }
    if (users == 'both') {
      query = {
        query: {
          script_score: {
            query: {
              bool: {
                must: [
                  {
                    match: {
                      from_user: user_id,
                    },
                  },
                ],
                ...must_not,
              },
            },
            script: {
              source: `if (doc['on_app_id'].size() != 0 && doc['on_app_id'].value != null){
                return _score * 100;
              }else{
              return _score;
            } `,
            },
          },
        },
      };
    } else if (users == 'onApp') {
      query = {
        query: {
          bool: {
            must: [
              {
                match: {
                  from_user: user_id,
                },
              },
              {
                exists: {
                  field: 'on_app_id',
                },
              },
            ],
            ...must_not,
          },
        },
      };
    } else {
      query = {
        query: {
          bool: {
            must: [
              {
                match: {
                  from_user: user_id,
                },
              },
            ],
            must_not: [
              {
                exists: {
                  field: 'on_app_id',
                },
              },
              ...must_not['must_not'],
            ],
          },
        },
      };
    }

    if (Object.keys(query).length) {
      const result = await this.esClient.search({
        index: ElasticSearchEnumValues.ci_idx,
        _source: ['number', 'on_app_id'],
        size: limit,
        body: query,
        sort: [
          {
            _script: {
              type: 'number',
              script: {
                source: 'Math.random()',
              },
              order: 'asc',
            },
          },
        ],
      });

      return result.hits.hits.map(
        (r) => r._source as { number: number; on_app_id: number },
      );
    }

    return [];
  }

  async getUnattemptedIds(user_id: number) {
    const key = 'pending_questions_list_' + user_id;
    const keyExists = await this.redisClient.exists(key);

    if (keyExists) {
      return (await this.redisClient.smembers(key)).slice(0, 12);
    } else {
      return [];
    }
  }

  async checkActivityKeyExists(user_id: number) {
    const key = 'pending_questions_list_' + user_id;
    let exists = await this.redisClient.exists(key);

    if (!exists) {
      let result = await this.dataSource.query(
        `select
  id
from
  activity aa
where
  aa.action is null
  and aa.attempter_user_id = $1;`,
        [user_id],
      );
      if (result.length) {
        await this.addToSet(
          key,
          result.map((r) => r.id),
        );
      }
    }
  }
  async addToSet(key: string, values: any) {
    await this.redisClient.sadd(key, values);
    await this.redisClient.expire(key, 6 * 60 * 60);
  }

  async findSelfUser(user_id: number): Promise<tempUser> {
    // return await this.dataSource.manager.findOne(User, {
    //   where: {
    //     id: user_id,
    //   },
    //   relations: {
    //     phone_number: true,
    //     curr_pol: {
    //       institution: true,
    //     },
    //   },
    //   select: {
    //     id: true,
    //     first_name: true,
    //     snap_id: true,
    //     creation_datetime: true,
    //     curr_pol: {
    //       id: true,
    //       grade_status: true,
    //       institution: {
    //         id: true,
    //         type: true,
    //         name: true,
    //       },
    //     },
    //     deactivation_time: true,
    //     yob: true,
    //     dob_count: true,
    //     first_name_change_count: true,
    //     invite_count: true,
    //     grade_change_count: true,
    //     insti_change_count: true,
    //     gender: true,
    //     gender_change_count: true,
    //     has_not_seen_onboarding_screen: true,
    //     is_banned: true,
    //     is_deactivated: true,
    //     last_name: true,
    //     last_name_change_count: true,
    //     num_of_coins: true,
    //     num_of_flames: true,
    //     num_of_friends: true,
    //     pending_payments: true,
    //     next_polls_in: true,
    //     phone_number: {
    //       id: true,
    //       number: true,
    //     },
    //     profile_pic: true,
    //   },
    // });

    let result: tempUser = (
      await this.dataSource.query(`
      select
          um.id,
          um.next_polls_in,
          um.creation_datetime,
          pol.institution_id,
          pol.grade_status,
          um.gender,
          ii.type
        from
          user_master um
          left join phase_of_life pol on pol.id = um.curr_pol_id
          left join institution ii on ii.id = pol.institution_id
        where
          um.id = $1
      `)
    )[0];
    return result;
  }

  async questionOptionsAdvance(
    keys: string[],
    contact_ids: number[],
    total_items = 4,
    exclude_list = [],
    lowPotentialNumbers = [],
  ): Promise<number[]> {
    const result = [];
    for (let i = 0; i < keys.length; i++) {
      const esResult = await this.esClient.search({
        size: total_items,
        min_score: 0.15,
        index: ElasticSearchEnumValues.global_scores_idx,
        _source: ['number_id'],
        query: {
          bool: {
            must: [
              {
                term: {
                  category: keys[i],
                },
              },
            ],
            must_not: [
              {
                terms: {
                  number_id: exclude_list,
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
                  Map lowProbabilityMap = params.lowProbabilityMap;
      
                  boolean isLowProbability = lowProbabilityMap.containsKey(doc['number_id'].value);
      
                  if (isLowProbability) {
                    return Math.random() * 0.2;
                  } else {
                    return Math.random() + 0.2;
                  }
                `,
                params: {
                  lowProbabilityMap: (() => {
                    const dict = {};
                    lowPotentialNumbers.forEach((item) => (dict[item] = 1));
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
        if (r?._source['number_id'] != null) {
          result.push(r?._source['number_id']);
          total_items -= 1;
        }
      });
      if (total_items == 0) {
        break;
      }
    }

    return result;
  }

  createGradeGenderDistanceObjs(user: {
    grade_status: any;
    gender: any;
    insti_type: any;
  }) {
    let result: { [key: string]: number } = {};

    const allGrades = [
      user.grade_status,
      ...measure[user.insti_type]?.[user.grade_status],
    ];
    const allGradesDict = {};
    allGrades.map((r) => {
      allGradesDict[r] = 1;
    });
    if (user.insti_type == InstitutionTypeEnum.school) {
      [
        GradeStatusEnum.GRADE10,
        GradeStatusEnum.GRADE11,
        GradeStatusEnum.GRADE12,
        GradeStatusEnum.GRADE9,
      ].map((r) => {
        if (!allGradesDict[r]) {
          allGrades.push(r);
        }
      });
    }

    const genders = [user.gender];

    if (user.gender == GenderEnum.male) {
      genders.push(...[GenderEnum.female, GenderEnum.nonbinary]);
    } else if (user.gender == GenderEnum.female) {
      genders.push(...[GenderEnum.male, GenderEnum.nonbinary]);
    } else {
      genders.push(...[GenderEnum.male, GenderEnum.female]);
    }

    let totalScore = 150;

    ['grade', 'gender'].map((root) => {
      if (root == 'grade') {
        genders.map((r) => {
          result[`${user.grade_status}_${r}`] = totalScore;
          totalScore -= 50;
        });
      } else {
        allGrades.map((r) => {
          genders.map((gen) => {
            result[`${user.grade_status}_${gen}`] = totalScore;
            totalScore -= 50;
          });
        });
      }
    });

    return result;
  }

  async getDistanceBasedTopContacts(
    user: tempUser,
    limit = 20,
    exclude_number_list = [],
    exclude_user_list = [],
    lowPotentialNumbers = [],
  ) {
    const instiUsers = await this.esClient.search({
      index: ElasticSearchEnumValues.user_idx,
      _source: ['id', 'gender', 'grade'],
      query: {
        term: {
          insti_id: user.institution_id,
        },
      },
    });

    const distanceKeys = this.createGradeGenderDistanceObjs({
      gender: user.gender,
      grade_status: user.grade_status,
      insti_type: user.type,
    });

    let scoreMultiplier: { user_id: number; score: number }[] = [];

    instiUsers.hits.hits.map((r) => {
      const userIdx: any = r._source;

      scoreMultiplier.push({
        user_id: userIdx.id,
        score: distanceKeys[`${userIdx.grade}_${userIdx.gender}`] ?? 10,
      });
    });

    // scoreMultiplier = scoreMultiplier.sort((a, b) => b.score - a.score);

    const dataDict = {};
    scoreMultiplier.map((r) => {
      dataDict[r.user_id] = r.score;
    });

    let must_not = {
      must_not: [],
    };

    must_not.must_not.push({
      exists: {
        field: 'on_app_id',
      },
    });
    if (exclude_number_list.length) {
      must_not['must_not'].push({
        terms: {
          number: exclude_number_list,
        },
      });
    }
    if (exclude_user_list.length) {
      must_not['must_not'].push({
        terms: {
          on_app_id: exclude_user_list,
        },
      });
    }

    const result = await this.esClient.search({
      index: ElasticSearchEnumValues.ci_idx,
      size: limit,
      query: {
        function_score: {
          query: {
            bool: {
              ...must_not,
              must: [
                {
                  term: {
                    from_user: user.id,
                  },
                },
              ],
            },
          },
          // @ts-ignore
          script_score: {
            script: {
              lang: 'painless',
              source: `
                def scores = params.scores;
                def lowPotentialNumbers = params.lowPotentialNumbers
                def total = 0;
                for (def user : doc['from_user']) {
                  def userStr = user.toString();
                  if (scores.containsKey(userStr)) {
                    total += scores[userStr];
                  }
                }

              if(lowPotentialNumbers.containsKey(doc['number'])){
                total *= 0.001
              }

                return total * 1000000 + doc['from_user'].length;
              `,
              params: {
                scores: dataDict,
                lowPotentialNumbers: (() => {
                  const dict = {};

                  lowPotentialNumbers.map((r) => {
                    dict[r] = 1;
                  });

                  return dict;
                })(),
              },
            },
          },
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
      _source: ['number', 'on_app_id'],
    });

    return result.hits.hits.map((r) => {
      return {
        number_id: r._source['number'],
        on_app_id: r._source['on_app_id'],
      };
    });
  }

  async getSchoolUsersWithNearestNeighbours(
    insti_id: number,
    curr_grade: string,
    inti_type: string,
    size = 4,
    exclude_list = [],
  ): Promise<number[]> {
    let keys = [curr_grade];
    keys = [...keys, ...shuffle(measure[inti_type][curr_grade] || [])];

    const must_not = [];

    if (exclude_list.length) {
      must_not.push({
        terms: {
          id: exclude_list,
        },
      });
    }

    const esResult = await this.esClient.search({
      size: size,
      _source: ['id'],
      index: ElasticSearchEnumValues.user_idx,
      query: {
        bool: {
          must: [
            {
              terms: {
                grade: keys,
              },
            },
            {
              term: {
                insti_id: insti_id,
              },
            },
          ],
          must_not: must_not,
        },
      },
      sort: [
        {
          _script: {
            type: 'number',
            script: {
              lang: 'painless',
              source: `
              int gradeValue = params.grade_map.get(doc['grade'].value);
              return gradeValue * Math.random() + gradeValue;
            `,
              params: {
                grade_map: (() => {
                  const dict = {};
                  keys.forEach((r, idx) => {
                    dict[r] = keys.length - idx;
                  });
                  return dict;
                })(),
              },
            },
            order: 'desc',
          },
        },
      ],
    });

    return esResult.hits.hits.map((r) => r._source['id'] as number);
  }

  async uploadContactHandler(data: {
    user_id: number;
    contact: CreateContactsInfoDto;
  }) {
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
            order_dict[number][r],
            phoneToContactData[number].is_active,
          ],
        );
      });
    });

    Object.keys(final_data_email).map((r) => {
      final_data_email[r].map((codeWithNumber) => {
        const code = codeWithNumber.split('_')[0];
        const number = codeWithNumber.split('_')[1];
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
            order_dict[number][r],
            phoneToContactData[number].is_active,
          ],
        );
      });
    });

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
  insert_phone_number as (
    INSERT INTO
      phone_number(number,country_code)
    select
      DISTINCT number,country_code
    from
      format_data
    where
      id is null on conflict(number,country_code) where (country_code is not null OR country_code is null) THEN
    do
    update set
      not_valid = null RETURNING number,country_code
      id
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

export function weightedRandomSelect(
  mainList: any[],
  lowPriorityList: any[],
  highPriorityList: any[],
  exclude_list: any[],
  count: number,
  fromMainListProb = 0.8,
) {
  const result = [];

  lowPriorityList = removeL1ToL2(exclude_list, lowPriorityList);
  highPriorityList = removeL1ToL2(
    [...lowPriorityList, ...exclude_list],
    highPriorityList,
  );
  mainList = removeL1ToL2(
    [...highPriorityList, ...lowPriorityList, ...exclude_list],
    mainList,
  );

  for (let i = 0; i < count; i++) {
    const randomChoise = Math.random();
    if (randomChoise < fromMainListProb && highPriorityList.length > 0) {
      const index = Math.floor(Math.random() * highPriorityList.length);
      result.push(highPriorityList.splice(index, 1)[0]);
    } else if (randomChoise > fromMainListProb && lowPriorityList.length > 0) {
      const index = Math.floor(Math.random() * lowPriorityList.length);
      result.push(lowPriorityList.splice(index, 1)[0]);
    } else if (mainList.length > 0) {
      const index = Math.floor(Math.random() * mainList.length);
      result.push(mainList.splice(index, 1)[0]);
    }
    if (
      mainList.length === 0 &&
      lowPriorityList.length === 0 &&
      highPriorityList.length === 0
    )
      break;
  }
  return result;
}

export function removeL1ToL2(l1: any[], l2: any[]) {
  return l2.filter((e) => !l1.includes(e));
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export const shuffle = (array: any[]) => {
  let currentIndex = array.length;
  let temporaryValue: any;
  let randomIndex: number;

  while (0 !== currentIndex) {
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex -= 1;

    temporaryValue = array[currentIndex];
    array[currentIndex] = array[randomIndex];
    array[randomIndex] = temporaryValue;
  }

  return array;
};

function questionSeriesSlot(n: number) {
  if (n % 3 === 0) {
    return 1;
  } else if (n % 3 === 1) {
    return 2;
  } else if (n % 3 === 2) {
    return 3;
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
