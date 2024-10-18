import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  forwardRef,
} from '@nestjs/common';
import { CreateSearchDto, SearchInstitutionDto } from './dto/create-search.dto';
import { UpdateSearchDto } from './dto/update-search.dto';
import { ElasticSearchEnumValues } from './enums/search.enum';
import { Client } from '@elastic/elasticsearch';
import { configService } from '../utils/config_service.util';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import { LoggerFactory, LoggerFactoryIoCAnchor } from '../../lib';
import { getCircularReplacer } from '../utils/get_circular_replacer_json';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';
import { CacheHelperService } from '../cache_helper/cache_helper.service';
import {
  getInverseStatus,
  RelationActionTypeEnum,
  RelationsStatusEnum,
} from '../relations/enums/relations.enum';
import e from 'express';
import { InstitutionTypeEnum } from '../institution/enums/institution_type.enum';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from '../user/entities/user.entity';
import { Repository } from 'typeorm';
import { GradeStatusEnum } from '../phase_of_life/enums/grade_status.enum';
import { UserService } from '../user/user.service';
import { inAppSuggestionsTitle } from '../contact_book/contact_book.service';
import { randomRangeSleep } from '../utils/sleep.util';
import { urlToHttpOptions } from 'url';
import { paginationHandler } from '../utils/pagination_handler.util';
import {
  friendsOfFriendsLength,
  fromSchoolLength,
  fromContactLength,
  fromContactToInviteLength,
  userResultLength,
  totalInstiLength,
  profileSuggestionTotalLen,
  esGlobalMinScore,
  randomContactUserDecay,
  randomContactUserMinScoreLowPotentialUser,
  eleminatingAfterOnAppUserPowerProp,
  SchoolUsersWithNearestNeighboursDecay,
  SchoolUsersWithNearestNeighboursEleminatingBoostPowerProp,
  distanceBasedTopContactsNotOnAppDecay,
  SchoolUsersWithNearestNeighboursMinScoreLowPotentialUser,
  globalMaxDecay,
  specialUserMaxDecay,
  notSoSpecialUserMaxDecay,
  globalLowScoreProbability,
  specialLowScoreProbability,
  schoolUserRandomProp,
  friendUserRandomProp,
  randomContactRandomProp,
  nonSubCategoryInverseSelectionPercetage,
} from '../app.constants';
import { measure } from '../questions/questions.service';
import { shuffle } from '../utils/shuffle_arr.util';
import { GenderEnum } from '../user/enums/user.enum';
import { weightedRandomSelect } from '../utils/weighted_random_select.util';
import { ActivityService } from '../activity/activity.service';
import { redDotHeadersHandler } from '../utils/red_dot_headers_handler';
import { globalLogger } from '../app.module';

enum searchCategoriesEnum {
  from_contact = 'from contact',
  pending_friends = 'pending frieds',
  from_school = 'from school',
  people_you_may_know = 'people you may know',
  friends_of_friends = 'friends of friends',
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

@Injectable()
export class SearchService {
  private readonly elasticsearchService: Client;

  constructor(
    @Inject(LoggerFactoryIoCAnchor) private loggerFactory: LoggerFactory,
    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,

    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,

    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {
    this.elasticsearchService = new Client({
      name: 'slick_es',
      node: configService.getValue('ELASTIC_SEARCH_IND_1_YAP_ROUTE'),
      maxRetries: +configService.getValue(
        'ELASTIC_SEARCH_IND_1_YAP_MAX_RETRIES',
      ),
      auth: {
        username: configService.getValue('ELASTIC_SEARCH_IND_1_YAP_USER'),
        password:
          `'` +
          configService.getValue('ELASTIC_SEARCH_IND_1_YAP_PASSWORD') +
          `'`,
      },
      requestTimeout: +configService.getValue(
        'ELASTIC_SEARCH_IND_1_YAP_TIMEOUT',
      ),
    });
  }

  private logger = this.loggerFactory.generate({
    issuerFilename: __filename,
  });

  async initInstitution(
    data: {
      county: string;
      location: {
        lat: number;
        lon: number;
      };
      id: number;
      ins_type: InstitutionTypeEnum;
      institution_name: string;
      number_of_members: number;
      city: string;
    }[],
  ) {
    const doneDict = {};
    let promises = [];
    for (let i = 0; i < data.length; i++) {
      const doc = data[i];

      if (doneDict[doc.institution_name]) {
        continue;
      }
      doneDict[doc.institution_name] = true;

      promises.push([
        this.userRepo.manager
          .transaction(async (qq) => {
            await qq.query(
              `
INSERT INTO
  institution(
    id,
    name,
    number_of_members,
    type,
    not_verified,
    coordinates,
    county,
    city
  )
VALUES
  ($1, $2, $3, $4, $5,ST_SetSRID(ST_MakePoint($6, $7), 4326),$8,$9)
        `,
              [
                doc.id,
                doc.institution_name,
                doc.number_of_members,
                doc.ins_type,
                null,
                doc.location.lon,
                doc.location.lat,
                doc.county,
                doc.city,
              ],
            );

            this.indexDocument(doc, ElasticSearchEnumValues.insti_idx);
          })
          .catch((e) => console.log({ e })),
      ]);

      if (i % 500 == 0 && i > 1) {
        await randomRangeSleep(5, 5);
        await Promise.allSettled(promises);
        promises = [];
      }
    }

    if (promises.length) {
      await Promise.allSettled(promises);
    }
  }

  async indexDocument(document: any, index: ElasticSearchEnumValues) {
    if (!document.id) {
      throw new InternalServerErrorException(ERROR_MESSAGE.INVALID_REQUEST);
    }
    await this.elasticsearchService.index({
      index,
      id: document.id,
      body: document,
    });
  }

  async updateArray(
    document_id: any,
    elements: any[],
    column: string,
    index: ElasticSearchEnumValues,
    retries = 3,
    checkBeforeInsert = false,
  ) {
    let data;
    let script = `ctx._source.${column}.addAll(params.data)`;
    if (checkBeforeInsert) {
      script = `for (dd in params.data) {
              boolean exists = false;
              for (int i = 0; i < ctx._source.${column}.size(); i++) {
                  if (ctx._source.${column}[i] == dd) {
                      exists = true;
                      break;
                  }
              }
              if (!exists) {
                  ctx._source.${column}.add(dd);
              }
          }`;
    }
    try {
      data = await this.elasticsearchService.update({
        index: index,
        id: document_id,
        retry_on_conflict: retries,
        body: {
          script: {
            source: script,
            params: {
              data: elements,
            },
          },
        },
      });
    } catch (e) {
      await this.UpsertDocument(
        {
          id: document_id,
          [column]: elements,
        },
        index,
      );
    }

    return data;
  }

  async bulkAddOrUpsertElementToFriendsArray(
    userUpdates: { user_id: string; elements: any }[],
    retries = 5,
  ) {
    const bulkBody = [];

    for (const { user_id, elements } of userUpdates) {
      bulkBody.push({
        update: {
          _index: ElasticSearchEnumValues.relations_idx,
          _id: +user_id,
          retry_on_conflict: retries,
        },
      });
      bulkBody.push({
        script: {
          source: `
    if (ctx._source.friends == null) { ctx._source.friends = []; }
    for (def newFriend : params.data) {
      def existingFriend = ctx._source.friends.find(f -> f.friend_id == newFriend.friend_id);
      if (existingFriend != null) {
        existingFriend.status = newFriend.status;
      } else {
        ctx._source.friends.add(newFriend);
      }
    }
          `,
          params: {
            data: elements.map((r) => {
              r['friend_id'] = r.friend_id?.toString();
              return r;
            }),
          },
        },
      });
    }

    await this.elasticsearchService.bulk({
      body: bulkBody,
    });
  }

  async addOrUpsertElementToFriendsArray(
    user_id: string,
    elements: any[],
    retries = 3,
  ) {
    await this.elasticsearchService.update({
      index: ElasticSearchEnumValues.relations_idx,
      id: user_id,
      retry_on_conflict: retries,
      body: {
        script: {
          source: `
            for (newFriend in params.data) {
                boolean exists = false;
                for (int i = 0; i < ctx._source.friends.size(); i++) {
                    if (ctx._source.friends[i].friend_id == newFriend.friend_id) {
                        ctx._source.friends[i].status = newFriend.status;
                        ctx._source.friends[i].last_updt_time = new Date().getTime();
                        exists = true;
                        break;
                    }
                }
                if (!exists) {
                    ctx._source.friends.add(newFriend);
                }
            }
          `,
          params: {
            data: elements.map((r) => {
              r['friend_id'] = r.friend_id?.toString();
              return r;
            }),
          },
        },
        upsert: {
          id: +user_id,
          friends: elements.map((element) => ({
            friend_id: element.friend_id?.toString(),
            status: element.status,
            last_updt_time: new Date().getTime(),
          })),
        },
      },
    });
  }

  public async UpsertDocument(
    document: any,
    index: ElasticSearchEnumValues,
    retries = 3,
  ) {
    let body;
    let data1: any = document;
    try {
      body = await this.elasticsearchService.update<any>({
        index: index,
        id: document.id,
        retry_on_conflict: retries,
        body: { doc: data1 },
      });
    } catch (e) {
      this.logger.error(`ES ERROR: ${e} ${JSON.stringify(e)}`);
    }

    return body;
  }

  async questionOptions(
    user_id: number,
    number_id: number,
    insti_id: number,
    exclude_user_ids: number[],
    exclude_number_ids: number[],
    status: RelationsStatusEnum,
    genders: number[],
  ) {
    let users = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
      _source: ['id'],
      query: {
        bool: {
          must: [
            {
              term: {
                id: user_id,
              },
            },
            {
              nested: {
                path: 'friends',
                query: {
                  bool: {
                    must: [{ term: { 'friends.status': status } }],
                  },
                },
                inner_hits: {
                  size: 100,
                  _source: ['friends.friend_id'],
                },
              },
            },
          ],
        },
      },
    });

    // @ts-ignore
    let ids = users.hits.hits.map((r) => r._source.id);

    let result = [];
    if (ids.length) {
      let target_gender = await this.elasticsearchService.search({
        index: ElasticSearchEnumValues.user_idx,
        size: 4,
        _source: ['id'],
        body: {
          query: {
            bool: {
              must: [
                {
                  terms: {
                    id: ids,
                  },
                },
              ],
            },
          },
          script_fields: {
            score_multiplier: {
              script: {
                source: `
                  def genderList = params.genders;
                  def gender = ctx._source.gender;
                  def scoreMultiplier = 1.0;
                  
                  if (genderList.contains(gender)) {
                    scoreMultiplier = 2.0;
                  }

                  def randomMultiplier = Math.random() * 2.0 + 1.0
                  
                  return _score * scoreMultiplier * randomMultiplier;
                `,
                lang: 'painless',
                params: {
                  genders: genders,
                },
              },
            },
          },
        },
      });

      // @ts-ignore
      return target_gender.hits.hits.map((r) => r._source.id);
    }

    return [];
  }

  async getRandomOrderFriends(
    user_id: number,
    status: RelationsStatusEnum,
    limit = 20,
    ids_to_give_less_power?: { [id: number]: number },
    ids_to_ignore?: number[],
  ): Promise<number[]> {
    const body = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
      size: limit,
      body: {
        query: {
          script_score: {
            query: {
              bool: {
                must: [
                  { term: { id: user_id } },
                  {
                    nested: {
                      path: 'friends',
                      query: {
                        bool: {
                          must: [{ term: { 'friends.status': status } }],
                          must_not: [
                            {
                              term: {
                                'friends.friend_id': ids_to_ignore || [],
                              },
                            },
                          ],
                        },
                      },
                      inner_hits: {
                        size: Math.min(100, limit),
                        _source: ['friends.friend_id'],
                      },
                    },
                  },
                ],
              },
            },
            script: {
              source: '_score * Math.random()',
              // params: { ids_to_give_less_power: ids_to_give_less_power || {} },
            },
          },
        },
      },
    });

    const friends =
      body?.hits?.hits[0]?.inner_hits?.friends?.hits?.hits.map(
        (r) => r?._source?.friend_id,
      ) || [];

    return friends;
  }

  getGenderKeysDesc(targetGender: GenderEnum, priorityOppositeGender = false) {
    const genders = [];
    if (!priorityOppositeGender) {
      genders.push(targetGender);
      [GenderEnum.female, GenderEnum.male, GenderEnum.nonbinary].map((r) => {
        if (!genders.includes(r)) {
          genders.push(r);
        }
      });
    } else {
      if (targetGender == GenderEnum.female) {
        genders.push(GenderEnum.male);
      } else if (targetGender == GenderEnum.male) {
        genders.push(GenderEnum.female);
      } else {
        genders.push(GenderEnum.nonbinary);
      }
      [GenderEnum.female, GenderEnum.male, GenderEnum.nonbinary].map((r) => {
        if (!genders.includes(r)) {
          genders.push(r);
        }
      });
    }

    return genders;
  }

  createGradeGenderDistanceObjs(
    user: {
      grade_status: any;
      gender: any;
      insti_type: any;
    },
    isCrossGender = false,
    oppGenderOverride = false,
  ) {
    let result: { [key: string]: number } = {};

    const allGrades = [
      user.grade_status,
      ...(measure[user.insti_type]?.[user.grade_status] || []),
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

    const genders = this.getGenderKeysDesc(user.gender, oppGenderOverride);

    // const genders = [user.gender];

    // if (user.gender == GenderEnum.male) {
    //   genders.push(...[GenderEnum.female, GenderEnum.nonbinary]);
    // } else if (user.gender == GenderEnum.female) {
    //   genders.push(...[GenderEnum.male, GenderEnum.nonbinary]);
    // } else {
    //   genders.push(...[GenderEnum.male, GenderEnum.female]);
    // }

    let totalScore = 30;
    let decayFactor = 0.9;

    ['grade', 'gender'].map((root) => {
      if (root == 'grade') {
        genders.map((r, idx) => {
          result[`${user.grade_status}_${r}`] = totalScore;
          totalScore -= 1 + decayFactor ** ((idx / 3) * 0.5 * idx);
        });
      } else {
        allGrades.map((r, idx) => {
          genders.map((gen, idx2) => {
            result[`${r}_${gen}`] = totalScore;
            const totalIdx = idx + idx2;
            totalScore -= 1 + decayFactor ** ((totalIdx / 3) * 0.5 * totalIdx);
          });
        });
      }
    });

    return result;
  }

  async getDistanceBasedTopContacts(
    user: User,
    limit = 20,
    exclude_number_list = [],
    exclude_user_list = [],
    lowPotentialNumbers = [],
    on_app = false,
    gendersKeysDesc = [],
  ) {
    const instiUsers = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.user_idx,
      _source: ['id', 'gender', 'grade'],
      query: {
        term: {
          insti_id: user.curr_pol.institution.id,
        },
      },
    });

    const distanceKeys = this.createGradeGenderDistanceObjs({
      gender: user.gender,
      grade_status: user.curr_pol.grade_status,
      insti_type: user.curr_pol.institution.type,
    });

    // const fs = require('fs');
    // fs.writeFileSync(
    //   'distance_keys_top_contacts',
    //   JSON.stringify(distanceKeys),
    // );

    let scoreMultiplier: { user_id: number; score: number }[] = [];

    instiUsers.hits.hits.map((r) => {
      const userIdx: any = r._source;

      scoreMultiplier.push({
        user_id: userIdx.id,
        score: distanceKeys[`${userIdx.grade}_${userIdx.gender}`] ?? 1,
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

    const must = [];

    if (!on_app) {
      must_not.must_not.push({
        exists: {
          field: 'on_app_id',
        },
      });
    } else {
      must.push({
        exists: {
          field: 'on_app_id',
        },
      });
    }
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

    const body = {
      index: ElasticSearchEnumValues.ci_idx,
      size: limit + 50,
      query: {
        function_score: {
          query: {
            bool: {
              ...must_not,
              must: [
                ...must,
                {
                  exists: {
                    field: 'is_ten_digit',
                  },
                },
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
              Map scores = params.scores;
              double maxDecay = ${distanceBasedTopContactsNotOnAppDecay};
            Map lowPotentialNumbers = params.lowPotentialNumbers;
            int total = 0;
            for (def user : doc['from_user']) {
                def userStr = user.toString();
                if (scores.containsKey(userStr)) {
                    total += scores.get(userStr);
                }
            }

            if(doc['invited_users'].size() > 0){
            
            for (def user : doc['invited_users']) {
                def userStr = user.toString();
                if (scores.containsKey(userStr)) {
                    total += scores.get(userStr) * 2;
                }
              }
            }
            
            double finalScore =  total * 10000 + doc['from_user'].length;
            
            String numberKey = doc['number'].value.toString();
            if (lowPotentialNumbers.containsKey(numberKey)) {
              if(Math.random() < ${randomContactRandomProp}){
                finalScore = Math.random() * 0.1 * finalScore;
              }else{
                finalScore = Math.log10(finalScore);
                finalScore = finalScore * Math.pow(maxDecay,lowPotentialNumbers[numberKey]);
              }
            }

            finalScore = finalScore > 0 ? finalScore : 0;
            return finalScore;
              `,
              params: {
                scores: dataDict,
                lowPotentialNumbers: (() => {
                  const dict = {};

                  lowPotentialNumbers.map((r) => {
                    if (!dict[r]) {
                      dict[r] = 1;
                    } else {
                      dict[r] += 1;
                    }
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
      // _source: ['number', 'on_app_id'],
    };

    // fs.writeFileSync('dhahd', JSON.stringify(body));

    const result = await this.elasticsearchService.search(body);

    const finalResult = [];
    const finalResultNumberMap = {};

    result.hits.hits.map((r) => {
      finalResult.push({
        number_id: r._source['number'],
        on_app_id: r._source['on_app_id'],
      });

      finalResultNumberMap[r._source['on_app_id']] = r._source['number'];
    });

    if (gendersKeysDesc.length) {
      const userIds = [];
      result.hits.hits.map((r) => {
        userIds.push(r._source['on_app_id']);
      });
      const esResult = await this.elasticsearchService.search({
        index: ElasticSearchEnumValues.user_idx,
        _source: ['id'],
        query: {
          script_score: {
            query: {
              terms: {
                id: userIds,
              },
            },
            script: {
              source: `
                Map gendersKeysDesc = params.gendersKeysDesc;
                def genderKey = doc['gender'].value;

                def genderScore = 0.1;

                if(genderKey != null && gendersKeysDesc.containsKey(genderKey)){
                  genderScore = gendersKeysDesc[genderKey];
                }


                return genderScore;

              `,
              params: {
                gendersKeysDesc: (() => {
                  const dict = {};
                  gendersKeysDesc.map((r, idx) => {
                    dict[r] = (gendersKeysDesc.length - idx) * 0.5;
                  });

                  return dict;
                })(),
              },
            },
          },
        },
      });

      return esResult.hits.hits.map((r) => {
        return {
          // @ts-ignore
          number_id: finalResultNumberMap[r],
          on_app_id: r,
        };
      });
    }

    return finalResult;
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
                    exists: {
                      field: 'is_ten_digit',
                    },
                  },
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
              source: `
          double maxDecay = ${randomContactUserDecay};
          Map lowPotentialUsersDict = params.lowPotentialUserDict;
                      
          String numberKey = doc['number'].value.toString();
          boolean isLowPotentialUser = lowPotentialUsersDict.containsKey(numberKey);
          int isLowPotentialPower = 1;
                      
          if (isLowPotentialUser) {
              isLowPotentialPower = lowPotentialUsersDict[numberKey];
          }
                      
          double decay = isLowPotentialUser ? (Math.random() * Math.pow(maxDecay, isLowPotentialPower) : 1.0;
                      
          double baseScore = isLowPotentialUser ? maxDecay : maxDecay + Math.random();
                      
          double onAppIdBonus = 0.0;
          if (doc['on_app_id'].size() != 0 && doc['on_app_id'].value != null) {
              onAppIdBonus = Math.random() + 1;
              if (isLowPotentialUser && Math.random() > ${eleminatingAfterOnAppUserPowerProp}) {
                  onAppIdBonus = 0;
              }
          }
                      
          double totalScore = baseScore + onAppIdBonus;
                      
          double finalScore = totalScore * decay;
                      
          return finalScore;
            `,
              params: {
                lowPotentialUserDict: (() => {
                  const dict = {};
                  lowPotentialUsers.map((r) => {
                    if (!dict[r]) {
                      dict[r] = 1;
                    } else {
                      dict[r] += 1;
                    }
                  });

                  return dict;
                })(),
              },
            },
          },
        },
      };
    } else if (users == 'onApp') {
      query = {
        query: {
          script_score: {
            query: {
              bool: {
                must: [
                  {
                    exists: {
                      field: 'is_ten_digit',
                    },
                  },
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
            script: {
              source: `
          double maxDecay = ${randomContactUserDecay};
          Map lowPotentialUsersDict = params.lowPotentialUserDict;
                      
          String numberKey = doc['number'].value.toString();
          boolean isLowPotentialUser = lowPotentialUsersDict.containsKey(numberKey);
          int isLowPotentialPower = 1;
                      
          if (isLowPotentialUser) {
              isLowPotentialPower = lowPotentialUsersDict[numberKey];
          }
                      
          double decay = isLowPotentialUser ? Math.random() * Math.pow(maxDecay,isLowPotentialPower) : 1.0;
                      
          double baseScore = isLowPotentialUser ? maxDecay : maxDecay + Math.random();
                      
          double totalScore = baseScore;
                      
          double finalScore = totalScore * decay;
                      
          return finalScore;
            `,
              params: {
                lowPotentialUserDict: (() => {
                  const dict = {};
                  lowPotentialUsers.map((r) => {
                    if (!dict[r]) {
                      dict[r] = 1;
                    } else {
                      dict[r] += 1;
                    }
                  });

                  return dict;
                })(),
              },
            },
          },
        },
      };
    } else {
      query = {
        query: {
          script_score: {
            query: {
              bool: {
                must: [
                  {
                    exists: {
                      field: 'is_ten_digit',
                    },
                  },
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
            script: {
              source: `
          double maxDecay = ${randomContactUserDecay};
          Map lowPotentialUsersDict = params.lowPotentialUserDict;
                      
          String numberKey = doc['number'].value.toString();
          boolean isLowPotentialUser = lowPotentialUsersDict.containsKey(numberKey);
          int isLowPotentialPower = 1;
                      
          if (isLowPotentialUser) {
              isLowPotentialPower = lowPotentialUsersDict[numberKey];
          }
                      
          double decay = isLowPotentialUser ? Math.random() * Math.pow(maxDecay,isLowPotentialPower) : 1.0;
                      
          double baseScore = isLowPotentialUser ? maxDecay : maxDecay + Math.random();
                      
          double totalScore = baseScore;
                      
          double finalScore = totalScore * decay;
                      
          return finalScore;
            `,
              params: {
                lowPotentialUserDict: (() => {
                  const dict = {};
                  lowPotentialUsers.map((r) => {
                    if (!dict[r]) {
                      dict[r] = 1;
                    } else {
                      dict[r] += 1;
                    }
                  });

                  return dict;
                })(),
              },
            },
          },
        },
      };
    }

    if (Object.keys(query).length) {
      const result = await this.elasticsearchService.search({
        index: ElasticSearchEnumValues.ci_idx,
        _source: ['number', 'on_app_id'],
        min_score: randomContactUserMinScoreLowPotentialUser,
        size: limit,
        body: query,
      });

      return result.hits.hits.map(
        (r) => r._source as { number: number; on_app_id: number },
      );
    }

    return [];
  }

  async getAllRelations(user_id: number, withStatus = false) {
    const body = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
      query: {
        bool: {
          must: [
            {
              term: {
                id: user_id,
              },
            },
          ],
        },
      },
    });

    const relationsList = [];

    // @ts-ignore
    body.hits.hits[0]?._source?.friends?.map((r) => {
      if (withStatus) {
        relationsList.push(r.status);
      }
      relationsList.push(r.friend_id);
    });

    return relationsList || [];
  }

  async getTopPendingFriends(
    user_id: number,
    exclude_list: number[],
    total_len = 10,
  ) {
    const friend_ids = await this.getDirectRelations(
      user_id,
      [RelationsStatusEnum.pending],
      exclude_list,
      'desc',
      total_len,
    );

    const mutuals_dict = await this.calculateMutuals(user_id, friend_ids);
    // const mutuals = await this.FriendsOfFriendsRanking(friend_ids, [user_id]);
    // const mutuals_dict = {};
    // mutuals.map((r) => {
    //   mutuals_dict[r.friend_id] = r.mutual_friends_count;
    // });

    const result: { user_id: number; mutuals: number }[] = [];

    friend_ids.map((r) => {
      result.push({
        user_id: r,
        mutuals: mutuals_dict[r] || 0,
      });
    });

    return result;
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
      // FIX remove these people from id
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
    const body = await this.elasticsearchService.search(query);

    let friends =
      body?.hits?.hits[0]?.inner_hits?.friends?.hits?.hits.map(
        (r) => r?._source?.friend_id,
      ) || [];

    friends = shuffle(friends);

    if (genderKeys.length) {
      const body = {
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
                def genderScore = 0.1;
                if(genderKey != null && genderScoreMap.containsKey(genderKey)){
                  genderScore = genderScoreMap[genderKey];
                }

                return genderScore + Math.random();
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
      };

      // const fs = require('fs');
      // fs.writeFileSync('asfjasfnjsaf', JSON.stringify(body));
      const weightedResult = await this.elasticsearchService.search();

      friends = [];
      weightedResult.hits.hits.map((r) => {
        friends.push(r._source['id']);
      });
    }

    friends = weightedRandomSelect(
      friends.map((r) => +r),
      lowPotentialUsers,
      [],
      [],
      friends.length,
      friendUserRandomProp,
      true,
    );

    return friends;
  }

  async fromContactIntersection(
    user_id: number,
    intersection_user_ids: number[],
  ) {
    const result = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.ci_idx,
      _source: ['on_app_id'],
      query: {
        bool: {
          must: [
            {
              term: {
                from_user: user_id,
              },
            },
            {
              terms: {
                on_app_id: intersection_user_ids,
              },
            },
          ],
        },
      },
    });

    return result.hits.hits.map((r) => r._source['on_app_id']);
  }

  async getFriendsOfFriendsIntersection(
    user_id: number,
    intersection_list: number[],
  ): Promise<number[]> {
    const direct_friends = await this.getDirectRelations(user_id, [
      RelationsStatusEnum.pending,
    ]);

    const body = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
      size: intersection_list.length,
      _source: ['id'],
      body: {
        query: {
          bool: {
            must: [
              {
                terms: {
                  id: intersection_list,
                },
              },
              {
                nested: {
                  path: 'friends',
                  query: {
                    bool: {
                      must: [
                        { terms: { 'friends.friend_id': direct_friends } },
                        { term: { 'friends.status': 'approved' } },
                      ],
                    },
                  },
                },
              },
            ],
            must_not: [{ terms: { id: [...direct_friends, user_id] } }],
          },
        },
      },
    });

    // @ts-ignore
    return body.hits.hits.map((hit) => hit._source.id);
  }
  async getFriendsOfFriendsUser(
    user_id: number,
    exclude_list = [],
    pagination_result = friendsOfFriendsLength,
  ): Promise<{ user_id: number; mutuals: number }[]> {
    let direct_friends = await this.getDirectRelations(user_id, [
      RelationsStatusEnum.pending,
    ]);
    const body = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
      _source: ['id'],
      size: pagination_result,
      body: {
        size: 1,
        query: {
          bool: {
            must: [
              {
                nested: {
                  path: 'friends',
                  query: {
                    bool: {
                      must: [
                        { terms: { 'friends.friend_id': direct_friends } },
                      ],
                    },
                  },
                },
              },
            ],
            must_not: [
              { terms: { id: [...direct_friends, user_id, ...exclude_list] } },
            ],
          },
        },
        aggs: {
          friends_of_friends: {
            terms: {
              field: 'id',
              size: 50,
              order: {
                'mutual_friends_count>mutual_friends>doc_count': 'desc',
              },
            },
            aggs: {
              mutual_friends_count: {
                nested: { path: 'friends' },
                aggs: {
                  mutual_friends: {
                    filter: { terms: { 'friends.friend_id': direct_friends } },
                    aggs: {
                      doc_count: {
                        value_count: {
                          field: 'friends.friend_id',
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    // @ts-ignore
    const friendsOfFriends = body.aggregations.friends_of_friends.buckets.map(
      (bucket) => ({
        user_id: bucket.key,
        mutuals: bucket.mutual_friends_count.mutual_friends.doc_count.value,
      }),
    );

    return friendsOfFriends;
  }

  async FriendsOfFriendsRanking(from_user: number[], exclude_list = []) {
    const body = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
      _source: ['id'],
      size: friendsOfFriendsLength,
      body: {
        size: 1,
        query: {
          bool: {
            must: [
              {
                nested: {
                  path: 'friends',
                  query: {
                    bool: {
                      must: [{ terms: { 'friends.friend_id': from_user } }],
                    },
                  },
                },
              },
            ],
            must_not: [{ terms: { id: [...from_user, ...exclude_list] } }],
          },
        },
        aggs: {
          friends_of_friends: {
            terms: {
              field: 'id',
              size: 50,
              order: {
                'mutual_friends_count>mutual_friends>doc_count': 'desc',
              },
            },
            aggs: {
              mutual_friends_count: {
                nested: { path: 'friends' },
                aggs: {
                  mutual_friends: {
                    filter: { terms: { 'friends.friend_id': from_user } },
                    aggs: {
                      doc_count: {
                        value_count: {
                          field: 'friends.friend_id',
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const friendsOfFriends: {
      friend_id: number;
      mutual_friends_count: number;
      // @ts-ignore
    }[] = body.aggregations.friends_of_friends.buckets.map((bucket) => ({
      user_id: bucket.key,
      mutuals: bucket.mutual_friends_count.mutual_friends.doc_count.value,
    }));

    return friendsOfFriends;
  }

  async getFromSchool(
    user_id: number,
    exclude_ids: number[],
    pagination_result = fromSchoolLength,
    doGradeSorting = true,
  ) {
    // what we can do is instead calculate fof of from school
    let self_data = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.user_idx,
      _source: ['grade', 'insti_id'],
      query: {
        term: {
          id: user_id,
        },
      },
    });

    // @ts-ignore
    let data: { grade: string; insti_id: number } =
      self_data.hits.hits?.[0]?._source || {};

    if (!(data?.insti_id || !data?.grade) && doGradeSorting) {
      return [];
    }

    let userGrade;

    if (!doGradeSorting) {
      const relatedGrades = await this.userRepo.query(
        `
     WITH
  grade_data AS (
    SELECT
      jsonb_each.key AS grade,
      jsonb_object_keys(jsonb_each.value) AS inner_key,
      jsonb_each.value,pol.institution_id as insti_id
    FROM
      phone_invite_data
      CROSS JOIN jsonb_each(phone_invite_data.invite_from_data)
      INNER JOIN user_master um ON um.id = $1
      AND um.phone_number_id = phone_invite_data.phone_number_id
      LEFT JOIN phase_of_life pol ON pol.id = um.curr_pol_id
    WHERE
      phone_invite_data.institution_id = pol.institution_id
  ),
  grade_counts AS (
    SELECT
      grade,
    	grade_data.insti_id,
      COUNT(*) AS inner_count
    FROM
      grade_data
    GROUP BY
      grade,insti_id
  )
SELECT
  grade,
  insti_id
  inner_count
FROM
  grade_counts
ORDER BY
  inner_count DESC
LIMIT
  1;
        `,
        [user_id],
      );
      if (relatedGrades[0]?.grade && data) {
        data.grade = relatedGrades[0]?.grade;
        doGradeSorting = true;
      } else {
        const instiId = await this.userRepo.query(
          `
          select
            pol.institution_id,
            pol.grade_status
          from
            user_master um
            inner join phase_of_life pol on pol.id = um.curr_pol_id
            where um.id=$1
          `,
          [user_id],
        );

        if (!instiId[0]) {
          return [];
        }

        data.grade = instiId[0].grade_status;
        data.insti_id = instiId[0].institution_id;
        doGradeSorting = true;
      }
    }

    let keys = [data?.grade];
    const instiType = data?.grade?.includes('grade')
      ? InstitutionTypeEnum.school
      : InstitutionTypeEnum.college;
    keys = [...keys, ...(measure[instiType][data?.grade] || [])];

    const gradeScores = {
      grade8: 1,
      grade9: 2,
      grade10: 3,
      grade11: 4,
      grade12: 5,
      schoolothers: 6,
      bachelors1: 7,
      bachelors2: 8,
      bachelors3: 9,
      bachelors4: 10,
      bachelors5: 11,
      bachelors4plus: 12,
      bachelors5plus: 13,
      masters1: 14,
      masters2: 15,
      masters3: 16,
      masters3plus: 17,
      masters2plus: 18,
      uniothers: 19,
    };

    Object.keys(gradeScores).map((r) => {
      gradeScores;
    });

    const gradeScriptConditions = Object.entries(gradeScores)
      .map(
        ([grade, score]) =>
          `if (doc['grade'].value == '${grade}') { return ${score}; }`,
      )
      .join(' else ');

    const body = {
      index: ElasticSearchEnumValues.user_idx,
      size: pagination_result,
      _source: ['id', 'grade'],
      query: {
        function_score: {
          query: {
            bool: {
              must: [
                {
                  term: {
                    insti_id: data.insti_id,
                  },
                },
                {
                  bool: {
                    must_not: [
                      {
                        terms: {
                          id: exclude_ids,
                        },
                      },
                      {
                        term: {
                          id: user_id,
                        },
                      },
                      {
                        term: {
                          is_deactivated: true,
                        },
                      },
                      {
                        term: {
                          is_banned: true,
                        },
                      },
                    ],
                  },
                },
              ],
            },
          },
          functions: [
            {
              script_score: {
                script: {
                  source: `${
                    doGradeSorting
                      ? `if (doc['grade'].value == '${data.grade}') { 
                          return 100; 
                        } 
                        ${gradeScriptConditions}
                        else { return 10; }`
                      : `return Math.random()`
                  } `,
                },
              },
            },
          ],
          boost_mode: 'replace',
        },
      },
    };

    gradeScores[data.grade] = 100;

    let frm_scl = await this.elasticsearchService.search(body);

    let ordered_grade = [];
    let ordered_grade_maintained = {};
    let hits = frm_scl.hits.hits.map((r) => {
      if (r._source) {
        // @ts-ignore
        let sourceObj: { grade: string; id: number } = r._source;
        if (!ordered_grade_maintained[sourceObj.grade]) {
          ordered_grade.push(sourceObj.grade);
        }
        return sourceObj;
      }
    });

    // @ts-ignore
    let getFofDict = await this.calculateMutuals(
      user_id,
      hits.map((r) => r.id),
    );

    hits.map((r, idx) => {
      hits[idx]['mutuals'] = getFofDict[r.id] || 0;
      hits[idx]['user_id'] = hits[idx]['id'];
      delete hits[idx]['id'];
    });

    // @ts-ignore
    let result: { mutuals: number; user_id: number; grade: string }[] =
      hits.sort((a, b) => {
        if (a.grade != b.grade) {
          return doGradeSorting
            ? gradeScores[b.grade] - gradeScores[a.grade]
            : 1;
        }
        return b['mutuals'] - a['mutuals'];
      });

    return result;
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
      await this.elasticsearchService.updateByQuery({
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
      const result = await this.elasticsearchService.bulk({
        refresh: true,
        body: bulkOperations,
      });
    } catch (error) {
      throw new InternalServerErrorException(
        ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,
      );
    }
  }

  async upsertContact(number: number, onAppId: number) {
    try {
      const result = await this.elasticsearchService.updateByQuery({
        index: ElasticSearchEnumValues.ci_idx,
        refresh: true,
        body: {
          script: {
            source: 'ctx._source.on_app_id = params.on_app_id',
            params: {
              on_app_id: onAppId,
            },
          },
          query: {
            term: {
              number: number,
            },
          },
        },
      });

      if (result.updated === 0) {
        await this.elasticsearchService.index({
          index: ElasticSearchEnumValues.ci_idx,
          body: {
            number: number,
            from_user: [],
            on_app_id: onAppId,
          },
        });
      }
    } catch (error) {
      throw new InternalServerErrorException(
        ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,
      );
    }
  }

  async getFromContact(
    user_id: number,
    exclude_ids: number[],
    column_to_exclude: 'on_app_id' | 'number',
    pagination_result = fromContactLength,
  ): Promise<{ mutuals?: number; user_id?: number }[]> {
    const result = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.ci_idx,
      _source: ['number', 'on_app_id'],
      size: pagination_result,
      body: {
        query: {
          bool: {
            must: [
              {
                exists: {
                  field: 'is_ten_digit',
                },
              },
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
              {
                bool: {
                  must_not: [
                    {
                      terms: {
                        [column_to_exclude]: exclude_ids,
                      },
                    },
                    {
                      term: {
                        on_app_id: user_id,
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      },
    });

    let hits = result.hits.hits.map((r) => r._source);

    let mutuals = await this.FriendsOfFriendsRanking(
      // @ts-ignore
      hits.map((r) => r.on_app_id),
      [user_id],
    );

    let mutual_dict = {};
    mutuals.map((r) => {
      mutual_dict[r.friend_id] = r.mutual_friends_count;
    });

    hits.map((r) => {
      // @ts-ignore
      r['mutuals'] = mutual_dict[r.on_app_id] || 0;
      // @ts-ignore
      r['user_id'] = r.on_app_id;
      delete r['on_app_id'];
      delete r['number'];
    });

    return hits;
  }

  async getContactsToInvite(
    user_id: number,
    exclude_ids: number[],
    column_to_exclude: 'on_app_id' | 'number',
    pagination_result = fromContactToInviteLength,
    include_only?: number[],
  ): Promise<{ number: number; mutuals: number }[]> {
    const must = [];
    if (include_only?.length) {
      must.push({
        terms: {
          number: include_only,
        },
      });
    }
    const result = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.ci_idx,
      _source: ['number'],
      size: 1000,
      body: {
        query: {
          bool: {
            must: [
              {
                exists: {
                  field: 'is_ten_digit',
                },
              },
              {
                match: {
                  from_user: user_id,
                },
              },
              ...must,
              {
                bool: {
                  must_not: [
                    {
                      terms: {
                        [column_to_exclude]: exclude_ids,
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
            ],
          },
        },
      },
    });

    // @ts-ignore
    let ids = result.hits.hits.map((r) => r._source.number);

    const body = {
      index: ElasticSearchEnumValues.ci_idx,
      size: 0,
      body: {
        query: {
          bool: {
            must: [
              {
                exists: {
                  field: 'is_ten_digit',
                },
              },
              {
                terms: {
                  number: ids,
                },
              },
            ],
          },
        },
        aggs: {
          number_buckets: {
            terms: {
              field: 'number',
              size: 30,
            },
            aggs: {
              exclude_user: {
                filter: {
                  bool: {
                    must_not: {
                      terms: { from_user: [] },
                    },
                  },
                },
                aggs: {
                  from_user_count: {
                    value_count: {
                      field: 'from_user',
                    },
                  },
                },
              },
              sorted_buckets: {
                bucket_sort: {
                  sort: [{ 'exclude_user>from_user_count': { order: 'desc' } }],
                },
              },
            },
          },
        },
      },
    };

    // const fs = require('fs');
    // fs.writeFileSync('cde', JSON.stringify(body));

    const agg_result = await this.elasticsearchService.search(body);

    // @ts-ignore
    const buckets = agg_result.aggregations.number_buckets.buckets;
    return buckets.map((bucket) => ({
      number: bucket.key,
      mutuals: bucket.exclude_user.from_user_count.value,
    }));
  }

  async getUserRelations(user_id: number, friends: number[]) {
    let data = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
      size: 1,
      query: {
        bool: {
          must: [
            {
              term: {
                id: user_id,
              },
            },
            {
              nested: {
                path: 'friends',
                query: {
                  terms: {
                    'friends.friend_id': friends,
                  },
                },
                inner_hits: {
                  size: 100,
                  _source: ['friends.status'],
                },
              },
            },
          ],
        },
      },
    });

    let hits = data.hits.hits.map((r) => r);

    let result = hits[0]?.inner_hits?.friends?.hits?.hits.map(
      (rr) => rr._source,
    );

    return result;
  }

  async updateFriendStatus(
    user_id: number,
    friend_id: number,
    newStatus: RelationsStatusEnum,
  ) {
    try {
      const response = await this.elasticsearchService.updateByQuery({
        index: ElasticSearchEnumValues.relations_idx,
        body: {
          script: {
            source: `
              for (int i = 0; i < ctx._source.friends.size(); i++) {
                if (ctx._source.friends[i].friend_id == params.friendId) {
                  ctx._source.friends[i].status = params.newStatus;
                  ctx._source.friends[i].last_updt_time=new Date().getTime();
                  break;
                }
              }
            `,
            params: {
              friendId: friend_id?.toString(),
              newStatus: newStatus,
            },
          },
          query: {
            term: {
              id: +user_id,
            },
          },
        },
      });
    } catch (error) {
      throw new InternalServerErrorException(
        ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,
      );
    }
  }
  async removeRelation(user_id: number, friend_id: number) {
    try {
      let bb = await this.elasticsearchService.updateByQuery({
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
              friendId: friend_id?.toString(),
            },
          },
          query: {
            term: {
              id: +user_id,
            },
          },
        },
      });
    } catch (e) {
      throw new InternalServerErrorException(
        ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,
      );
    }
  }
  async updateEsNumber(
    document_id: string,
    columns: string[],
    index: ElasticSearchEnumValues,
    diff_by: number[],
  ) {
    let data;

    let scripts = [];

    if (!columns.length) {
      return;
    }

    columns.map((r, idx) => {
      scripts.push(`if (ctx._source.${r} == null) {
        ctx._source.${r} = ${diff_by[idx] || 1};
      } else {
        ctx._source.${r} += ${diff_by[idx] || 1};
      }`);
    });
    try {
      data = await this.elasticsearchService.update({
        index: index,
        id: document_id,
        retry_on_conflict: 3,
        body: {
          script: {
            source: scripts.join('\n'),
          },
        },
      });
    } catch (e) {
      this.logger.error(
        `ES UPDATE NUMBER ERROR ${JSON.stringify(e, getCircularReplacer())}`,
        e,
      );
    }

    return data;
  }

  async searchPaginationHandler(
    pagination_key: number,
    um_id: number | string,
    seq_key: string,
    total_len = 15,
    feed_cache_key?: string,
  ) {
    let prev_ids = [];
    let to_fetch_old_ids = [];

    if (!pagination_key) {
      return { prev_ids, to_fetch_old_ids, feed_per_call: total_len };
    }
    let feed_key =
      (feed_cache_key
        ? feed_cache_key
        : this.cacheHelperService.pagination_list_maintainer) +
      seq_key +
      um_id;

    let feed_per_call = total_len;

    if (pagination_key) {
      prev_ids = await this.cacheHelperService.lRange(feed_key, 0, -1);
      prev_ids = prev_ids.reverse();
      let idx = prev_ids.findIndex((r) => r === pagination_key) + 1;
      if (idx == 0) {
        if (!prev_ids?.length) {
          idx = prev_ids.length;
        } else {
          return {
            prev_ids,
            to_fetch_old_ids: [],
            pagination_key_returning: pagination_key,
            feed_per_call,
          };
        }
      }

      feed_per_call = Math.max(feed_per_call - (prev_ids.length - idx), 0);

      to_fetch_old_ids = prev_ids.slice(idx, idx + (total_len - feed_per_call));
    }

    return {
      prev_ids,
      to_fetch_old_ids,
      pagination_key_returning: pagination_key,
      feed_per_call,
    };
  }

  async relationIntersectionList(
    user_id: number,
    status: RelationsStatusEnum,
    intersection_user_ids: number[],
  ) {
    const inverseStatus = getInverseStatus(status);
    const data = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
      _source: ['id'],
      query: {
        bool: {
          must: [
            {
              terms: {
                id: intersection_user_ids,
              },
            },
            {
              nested: {
                path: 'friends',
                query: {
                  bool: {
                    must: [
                      { term: { 'friends.friend_id': user_id } },
                      { term: { 'friends.status': inverseStatus } },
                    ],
                  },
                },
              },
            },
          ],
        },
      },
    });

    return data.hits.hits.map((r) => r._source['id']);
  }

  async getRelationStatus(
    user_id: number,
    other_user_ids: number[],
  ): Promise<Record<number, RelationsStatusEnum>> {
    const result = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
      _source: ['friends'],
      query: {
        bool: {
          must: [
            {
              term: {
                id: user_id,
              },
            },
            {
              nested: {
                path: 'friends',
                query: {
                  terms: {
                    'friends.friend_id': other_user_ids,
                  },
                },
                inner_hits: {
                  size: 100,
                  _source: ['friends.friend_id', 'friends.status'],
                },
              },
            },
          ],
        },
      },
    });

    const statusMap: Record<number, RelationsStatusEnum> = {};

    if (result.hits.hits.length > 0) {
      const innerHits = result.hits.hits[0].inner_hits.friends.hits.hits;
      innerHits.forEach((hit) => {
        const friend = hit._source;
        statusMap[friend.friend_id] = friend.status;
      });
    }

    return statusMap;
  }

  // async calculateMutuals(user_id: number, other_user_ids: number) {
  //   // calculate friends mutuals
  //   const friendsMutuals = await this.elasticsearchService.search({
  //     index: ElasticSearchEnumValues.relations_idx,
  //     query: {
  //       bool: {
  //         must_not: [
  //           {
  //             term: {
  //               id: user_id,
  //             },
  //           },
  //         ],
  //         must: [
  //           {
  //             nested: {
  //               path: 'friends',
  //               query: {
  //                 terms:{
  //                   'friends.'
  //                 }
  //               },
  //             },
  //           },
  //         ],
  //       },
  //     },
  //   });
  //   // calculate contact mutuals
  // }

  async calculateMutuals(user_id: number, other_user_ids: number[]) {
    // friends mutuals
    if (!other_user_ids.length) {
      return {};
    }
    // uske friends aur mere friends ka intersection
    const friendEsData = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
      size: 0,
      query: {
        bool: {
          must: [
            {
              terms: {
                id: other_user_ids,
              },
            },
          ],
          filter: [
            {
              nested: {
                path: 'friends',
                query: {
                  terms: {
                    'friends.friend_id': {
                      index: 'relations_idx',
                      id: user_id.toString(),
                      path: 'friends.friend_id',
                    },
                  },
                },
              },
            },
          ],
        },
      },
      aggs: {
        mutual_friends: {
          terms: {
            field: 'id',
            size: other_user_ids.length,
          },
          aggs: {
            friend_count: {
              nested: {
                path: 'friends',
              },
              aggs: {
                mutual_count: {
                  filter: {
                    terms: {
                      'friends.friend_id': {
                        index: 'relations_idx',
                        id: user_id.toString(),
                        path: 'friends.friend_id',
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const friendsFreqData = {};

    friendEsData.aggregations['mutual_friends']['buckets'].map((r) => {
      friendsFreqData[r['key']] = r['friend_count']['doc_count'];
    });

    // contact mutuals
    const esResponse = await this.elasticsearchService.search({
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
          filter: {
            terms: {
              from_user: other_user_ids,
            },
          },
        },
      },
      aggs: {
        mutuals_count: {
          terms: {
            field: 'from_user',
            // @ts-ignore
            exclude: [user_id],
            size: 100,
            order: {
              _count: 'desc',
            },
          },
        },
      },
    });

    const contactResult = {};

    esResponse.aggregations['mutuals_count']['buckets'].map((r) => {
      contactResult[r.key] = r.doc_count;
    });

    const freqData = {};
    other_user_ids.map((r) => {
      if (
        contactResult[r.toString() || r] ||
        friendsFreqData[r.toString() || r]
      ) {
        const contactFreq = +(contactResult[r.toString() || r] ?? 0);
        const friendsFreq = +(friendsFreqData[r.toString() || r] ?? 0);
        freqData[r] = Math.max(contactFreq, friendsFreq);
      }
    });

    return freqData;
  }

  async subtitleFillterHelper(
    user_id: number,
    other_user_ids: number[],
    mutuals_number = false,
  ) {
    const [mutuals, userDetails] = await Promise.all([
      this.calculateMutuals(user_id, other_user_ids),
      this.userService.findBulkOtherUsers([user_id, ...other_user_ids]),
    ]);

    const result: {
      [key: string]: {
        mutuals?: string | number;
        gradeText: string;
        instiText: string;
      };
    } = {};

    const self_insti = userDetails[user_id];
    if (!self_insti) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    other_user_ids.map((r) => {
      let userInsti = userDetails[r].curr_pol?.institution?.id;
      let userInstiname = userDetails[r].curr_pol?.institution?.name;
      let sameInsti = self_insti.curr_pol?.institution.id == userInsti;
      let userGrade = userDetails[r].curr_pol?.grade_status;
      result[r] = {
        mutuals: mutuals[r],
        gradeText: sameInsti ? userGrade : null,
        instiText: sameInsti ? null : userInstiname,
      };
    });

    const sortedKeys = Object.keys(result).sort((a, b) => {
      if (
        result[b].mutuals != null &&
        result[a].mutuals != null &&
        result[b].mutuals !== result[a].mutuals
      ) {
        return +result[b].mutuals - +result[a].mutuals;
      }
      if (result[a].gradeText !== result[b].gradeText) {
        if (result[a].gradeText === null) return 1;
        if (result[b].gradeText === null) return -1;
        return result[a].gradeText.localeCompare(result[b].gradeText);
      }
      if (result[a].instiText !== result[b].instiText) {
        if (result[a].instiText === null) return 1;
        if (result[b].instiText === null) return -1;
        return result[a].instiText.localeCompare(result[b].instiText);
      }
      return 0;
    });

    Object.keys(result).map((r) => {
      if (result[+r].mutuals != null) {
        if (!mutuals_number) {
          // @ts-ignore
          result[+r].mutuals = `${+result[+r].mutuals} mutual ${
            +result[+r].mutuals > 1 ? 'friends' : 'friend'
          }`;
        }
      }
    });

    return { result, sortedKeys, userDetails };
  }

  async categoriesSearch(
    from_user_id: number,
    other_user_ids: { id: number; insti_id: number }[],
  ): Promise<
    {
      id: number;
      insti_id: number;
      category: number;
      relation: RelationsStatusEnum;
      freq?: number;
    }[]
  > {
    // also filter out my id
    const myData = other_user_ids.find((r) => r.id == from_user_id);
    if (!myData) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    const result: {
      id: number;
      insti_id: number;
      category: number;
      relation: RelationsStatusEnum;
      freq?: number;
    }[] = [];

    // priority
    // pending friends
    // from school
    // from contact
    // friends of friends
    // people you may know

    // friend category?

    // get friends of friends
    const [fofResult, fromContact, relationMap, freqDict] = await Promise.all([
      this.getFriendsOfFriendsIntersection(
        from_user_id,
        other_user_ids.map((r) => r.id),
      ),
      // from contact
      this.fromContactIntersection(
        from_user_id,
        other_user_ids.map((r) => r.id),
      ),
      this.getRelationStatus(
        from_user_id,
        other_user_ids.map((r) => r.id),
      ),
      this.calculateMutuals(
        from_user_id,
        other_user_ids.map((r) => r.id),
      ),
    ]);

    const blockedUserDict = {};
    Object.keys(relationMap).map((r) => {
      if (relationMap[r] == RelationsStatusEnum.got_blocked) {
        blockedUserDict[r] = 1;
      }
    });

    const pendingResultDict = {};
    Object.keys(relationMap).map((r) => {
      if (relationMap[r] == RelationsStatusEnum.pending) {
        pendingResultDict[r] = 1;
      }
    });

    const fofResultDict = {};
    fofResult.map((r) => {
      fofResultDict[r] = 1;
    });

    const fromContactDict = {};
    fromContact.map((r) => {
      fromContactDict[r] = 1;
    });

    other_user_ids.map((r) => {
      if (r.id != myData.id && !blockedUserDict[r.id]) {
        const localData = {
          id: r.id,
          insti_id: r.insti_id,
          category: 5,
          relation: relationMap[r.id],
          freq: freqDict[r.id],
        };
        if (pendingResultDict[r.id]) {
          localData.category = 0;
        } else if (r.insti_id == myData.insti_id) {
          localData.category = 2;
        } else if (fromContactDict[r.id]) {
          localData.category = 3;
        } else if (fofResultDict[r.id]) {
          localData.category = 1;
        }
        result.push(localData);
      }
    });

    return result;
  }

  async userSearch(
    jwtDecoded: jwtResponseInterface,
    query: string,
    sequence_key?: string,
    pagination_key?: number,
    type?: string,
    req?: any,
  ) {
    if (req) {
      await redDotHeadersHandler(jwtDecoded.user_id, this, req);
    }
    query = query.trim();
    if (!query) {
      return {};
    }

    // remove from user blocked

    let {
      feed_per_call,
      prev_ids,
      to_fetch_old_ids,
      pagination_key_returning,
    } = await this.searchPaginationHandler(
      pagination_key,
      jwtDecoded.user_id,
      sequence_key,
      userResultLength,
    );

    let es_result = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.user_idx,
      _source: ['id', 'insti_id', 'grade'],
      size: userResultLength,
      query: {
        bool: {
          should: [
            {
              term: {
                id: jwtDecoded.user_id,
              },
            },
            {
              match: {
                user_name: {
                  query,
                },
              },
            },
            {
              match_phrase: {
                user_name: {
                  query,
                },
              },
            },
          ],
          must_not: [
            {
              term: {
                is_deactivate: true,
              },
            },
            {
              term: {
                is_banned: true,
              },
            },
          ],
        },
      },
    });

    let all_ids = es_result.hits.hits.map((item: any) => item._source.id);
    const idsTodata = {};
    es_result.hits.hits.map((r) => {
      // @ts-ignore
      idsTodata[r._source.id] = r._source;
    });

    let result: {
      [name: string]: {
        max_result?: number;
        pagination_result?: number;
        result?: any;
        continuous?: boolean;
        page_type?: number;
      };
    } = {};

    const categoriesData = await this.categoriesSearch(
      jwtDecoded.user_id,
      es_result.hits.hits.map((item: any) => item._source),
    );

    const categoriesDataDict = {};

    categoriesData.map((r) => {
      categoriesDataDict[r.id] = r;
    });

    let all_data = await this.userService.findBulkOtherUsers(all_ids);
    // let titles = ['friends of friends', 'from school', 'from contact'];
    // inAppSuggestionsTitle[0][inAppSuggestionsTitle[0].length - 1]

    let titles = [];
    let page_types = [];

    Object.keys(inAppSuggestionsTitle).map((r) => {
      if (+r < 3) {
        titles.push(
          inAppSuggestionsTitle[+r][inAppSuggestionsTitle[+r].length - 1],
        );
        page_types.push(+r);
      }
    });

    let data_to_return = {};

    all_ids.map((r) => {
      const user_data = all_data[r];
      if (user_data && categoriesDataDict[r]) {
        const pageType = categoriesDataDict[r].category;
        const keys = inAppSuggestionsTitle[pageType];
        const key = keys[keys.length - 1];

        if (!data_to_return[key]) {
          data_to_return[key] = {
            max_results: 5,
            pagination_result: 10,
            result: [],
            page_type: pageType,
          };
        }
        const freqCount = categoriesDataDict[r]['freq'];
        data_to_return[key].result.push({
          id: user_data['id'],
          profile_pic: user_data['profile_pic'],
          first_name: user_data['first_name'],
          last_name: user_data['last_name'],
          subtitle:
            pageType == 2
              ? idsTodata[r]['grade']
              : pageType == 5
              ? user_data?.['curr_pol']?.['institution']?.['name']
              : freqCount > 0
              ? `${freqCount} mutual ${freqCount == 1 ? `friend` : 'friends'}`
              : '',
          status: categoriesDataDict[r]['relation'],
        });
      }
    });

    return data_to_return;
    //   {
    //     "id",
    //     "profile_pic",
    //     "first_name",
    //     "last_name",
    //     "subtitle",
    //     "title" -- optional if value is provided it will overide first_name + last_name value
    // }

    // {
    //   "friends of friends": {
    //     "max_results": 5,
    //     "pagination_result": 10,
    //     "results": []
    //   },
    //   "from contact": {
    //     "max_result": 5,
    //     "pagination_result": 10,
    //     "result": []
    //   },
    //   "contacts to invite":{
    //   "max_result": 5,
    //   "continuous": true,
    //   "type":'invite',
    //     "pagination_result": 10,
    //     "result": [
    //       {
    //           "number":999999999,subtitle:’’,hint_name:””
    //       }
    //     ]
    //   }
    // }
  }

  async searchInstitution(
    searchInstitutionDto: SearchInstitutionDto,
    device_id: string,
  ) {
    const { grade_status, latitude, longitude, pagination_key, query } =
      searchInstitutionDto;

    let type: InstitutionTypeEnum = InstitutionTypeEnum.college;

    if (
      [
        GradeStatusEnum.GRADE10,
        GradeStatusEnum.GRADE11,
        GradeStatusEnum.GRADE12,
        GradeStatusEnum.GRADE9,
      ].includes(grade_status)
    ) {
      type = InstitutionTypeEnum.school;
    }

    const {
      feed_per_call,
      prev_ids,
      to_fetch_old_ids,
      pagination_key_returning,
    } = await this.searchPaginationHandler(
      pagination_key,
      device_id,
      '1',
      15,
      this.cacheHelperService.instiSearchList,
    );

    const response: {
      total_result: number;
      result: {
        id: number;
        name: string;
        address: string;
        members: number;
        title?: string;
      }[];
    } = { result: [], total_result: totalInstiLength };

    const userLocation = {
      lat: latitude,
      lon: longitude,
    };

    const location_offset = 5;

    let mustNot = {
      must_not: [
        {
          terms: {
            'id.keyword': prev_ids,
          },
        },
      ],
    };

    let es_response = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.insti_idx,
      body: {
        size: 50,
        query: {
          function_score: {
            query: {
              bool: {
                must: [
                  query?.trim()
                    ? {
                        multi_match: {
                          query: query?.trim(),
                          fields: ['institution_name'],
                        },
                      }
                    : undefined,
                  {
                    term: {
                      'ins_type.keyword': {
                        value: type,
                        boost: 1,
                      },
                    },
                  },
                ],
                ...mustNot,
              },
            },
            functions: [
              {
                gauss: {
                  location: {
                    origin: userLocation,
                    scale:
                      (50 - location_offset <= 0
                        ? 5
                        : Math.min(2 * 50 - location_offset, 15)) + 'km',
                    offset: location_offset + 'km',
                    decay: 0.8,
                  },
                },
              },
              // {
              //   field_value_factor: {
              //     field: 'number_of_members',
              //     // factor: 0.001,
              //     modifier: 'ln1p',
              //   },
              // },
            ],
            score_mode: 'multiply',
            boost_mode: 'sum',
          },
        },
      },
    });

    const ff = {
      index: ElasticSearchEnumValues.insti_idx,
      body: {
        size: 50,
        query: {
          function_score: {
            query: {
              bool: {
                must: [
                  query?.trim()
                    ? {
                        multi_match: {
                          query: query?.trim(),
                          fields: ['institution_name'],
                        },
                      }
                    : undefined,
                  {
                    term: {
                      'ins_type.keyword': {
                        value: type,
                        boost: 1,
                      },
                    },
                  },
                ],
                ...mustNot,
              },
            },
            functions: [
              {
                gauss: {
                  location: {
                    origin: userLocation,
                    scale:
                      (50 - location_offset <= 0
                        ? 5
                        : Math.min(2 * 50 - location_offset, 15)) + 'km',
                    offset: location_offset + 'km',
                    decay: 0.8,
                  },
                },
              },
              // {
              //   field_value_factor: {
              //     field: 'number_of_members',
              //     // factor: 0.001,
              //     modifier: 'ln1p',
              //   },
              // },
            ],
            score_mode: 'multiply',
            boost_mode: 'sum',
          },
        },
      },
    };

    // const fs = require('fs');
    // fs.writeFileSync('sam', JSON.stringify(ff));
    const results = es_response.hits.hits.map((item: any) => item._source);

    if (!pagination_key) {
      await this.cacheHelperService.keyDelete(
        this.cacheHelperService.instiSearchList + '1' + device_id,
      );
    }

    if (results.length) {
      await this.cacheHelperService.lPushWithTtl(
        this.cacheHelperService.instiSearchList + '1' + device_id,
        results.map((r) => r.id),
        15 * 60,
      );
    }

    // function calculateDistance(lat1, lon1, lat2, lon2) {
    //   const R = 6371; // Radius of the Earth in kilometers
    //   const φ1 = toRadians(lat1);
    //   const φ2 = toRadians(lat2);
    //   const Δφ = toRadians(lat2 - lat1);
    //   const Δλ = toRadians(lon2 - lon1);

    //   const a =
    //     Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    //     Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

    //   const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    //   const distance = R * c; // Distance in kilometers

    //   return distance;
    // }

    // function toRadians(degrees) {
    //   return (degrees * Math.PI) / 180;
    // }

    results.map((r) => {
      response.result.push({
        id: r.id,
        name: r.institution_name,
        address: (r.county + ', ' || '') + r.city,
        members: r.number_of_members,
        // @ts-ignore
        // distance: calculateDistance(
        //   r.location.lat,
        //   r.location.lon,
        //   latitude,
        //   longitude,
        // ),
      });
    });

    return response;
  }

  async topDrips(userId: number) {
    const result = await this.elasticsearchService.search({
      size: 0,
      query: {
        bool: {
          must: [
            {
              term: {
                selected_user_id: userId,
              },
            },
          ],
        },
      },
      aggs: {
        top_questions: {
          terms: {
            field: 'question_id',
            size: 3,
            order: {
              _count: 'desc',
            },
          },
        },
      },
    });

    const data = result.aggregations['top_questions']?.['buckets']?.map(
      (r) => r.key,
    );

    return data;
  }

  async getDataForAutoRefetchAndRedDots(
    user_id: number,
    getActivityRedDotData = false,
  ) {
    const result = {
      refetchInbox: undefined,
      refetchActivity: undefined,
      redDotFriendsScreen: undefined,
      redDotFriendsScreenLastTime: undefined,
    };

    const lastActivityInboxRefetchTime =
      await this.cacheHelperService.redisFetch(
        `last_activity_inbox_refetch_controller_5_seconds_${user_id}`,
      );

    if (!lastActivityInboxRefetchTime) {
      const lastActivityFetchTime2MinKey = `last_activity_refetch_controller_2_min_${user_id}`;
      const activityLastRefetchHandler =
        await this.cacheHelperService.redisFetch(lastActivityFetchTime2MinKey);
      if (!activityLastRefetchHandler) {
        let offScreenFetchTime =
          await this.activityService.lastActivityFetchTime(
            user_id,
            true,
            false,
          );
        if (!offScreenFetchTime) {
          const onScreenFetchTime =
            await this.activityService.lastActivityFetchTime(
              user_id,
              true,
              true,
            );
          if (onScreenFetchTime)
            await this.activityService.setLastActivityFetchTime(
              user_id,
              new Date(onScreenFetchTime),
              true,
              false,
            );

          offScreenFetchTime = onScreenFetchTime;
        }
        const count = await this.getNewActivityAndNotificationCount(
          user_id,
          offScreenFetchTime ? new Date(offScreenFetchTime).getTime() : 0,
        );

        result.refetchActivity = count > 0;
        await this.cacheHelperService.redisAdd(
          lastActivityFetchTime2MinKey,
          '1',
          2 * 60,
        );
      }

      // inbox check
      let inboxFetchTimeOffScreen =
        await this.activityService.lastActivityFetchTime(user_id, false, false);
      if (!inboxFetchTimeOffScreen) {
        const inboxFetchTimeOnScreen =
          await this.activityService.lastActivityFetchTime(
            user_id,
            false,
            true,
          );

        if (inboxFetchTimeOnScreen) {
          await this.activityService.setLastActivityFetchTime(
            user_id,
            new Date(inboxFetchTimeOffScreen),
            false,
            false,
          );
        }
        inboxFetchTimeOffScreen = inboxFetchTimeOnScreen;
      }

      // any inbox after this time
      const toReloadInbox = await this.getNewInboxBoolean(
        user_id,
        inboxFetchTimeOffScreen
          ? new Date(inboxFetchTimeOffScreen).getTime()
          : 0,
      );

      result.refetchInbox = toReloadInbox;
    }

    if (getActivityRedDotData) {
      const activityResult = await this.getAnyPendingRequestBooleanAndTime(
        user_id,
      );
      result.redDotFriendsScreen = activityResult.hasData;
      result.redDotFriendsScreenLastTime = activityResult.hasDataLastUpdtTime;
    }

    return result;
  }

  async getAnyPendingRequestBooleanAndTime(user_id: number) {
    const hasData = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
      size: 1,
      query: {
        bool: {
          filter: [
            {
              term: {
                id: user_id,
              },
            },
            {
              nested: {
                path: 'friends',
                query: {
                  term: {
                    'friends.status': RelationsStatusEnum.pending,
                  },
                },
              },
            },
          ],
        },
      },
      _source: true,
    });

    let lastTime: Date = new Date(
      new Date().getTime() - 24 * 24 * 60 * 60 * 1000,
    );
    hasData.hits.hits[0]?._source?.['friends']?.map((r) => {
      lastTime =
        lastTime < new Date(r['last_updt_time'])
          ? new Date(r['last_updt_time'])
          : lastTime;
    });

    return {
      hasData: hasData.hits.hits.length > 0,
      hasDataLastUpdtTime: lastTime.toISOString(),
    };
  }

  async getPendingInboxFreq(user_id: number) {
    // const hasData = await this.elasticsearchService.search({});
  }

  async getInbox(
    user_id: number,
    number_id: number,
    before_time?: number,
    pagination_result = 15,
  ) {
    const paginationMust = [];

    if (before_time) {
      paginationMust.push({
        range: {
          selected_time: {
            lt: before_time,
          },
        },
      });
    }
    const result = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.activity_idx,
      size: pagination_result,
      _source: ['id'],
      query: {
        bool: {
          must: [
            {
              bool: {
                minimum_should_match: 1,
                should: [
                  {
                    term: {
                      selected_user_id: user_id,
                    },
                  },
                  {
                    term: {
                      selected_number_id: number_id,
                    },
                  },
                ],
              },
            },
            ...paginationMust,
          ],
        },
      },
    });

    return result.hits.hits.map((r) => r._source['id']);
  }

  async getNewInboxBoolean(user_id: number, afterTime: number) {
    const hasData = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.activity_idx,
      size: 1,
      body: {
        query: {
          bool: {
            must: [
              {
                terms: {
                  selected_user_id: [user_id],
                },
              },
              {
                range: {
                  selected_time: {
                    gt: afterTime,
                  },
                },
              },
            ],
          },
        },
      },
    });

    return hasData.hits.hits.length > 0;
  }

  async getNewActivityAndNotificationCount(
    user_id: number,
    last_fetch_time: number,
  ): Promise<number> {
    const friends = await this.getDirectRelations(user_id, [
      RelationsStatusEnum.approved,
    ]);

    const [activityCount, notificationCount] = await Promise.all([
      this.elasticsearchService.count({
        index: ElasticSearchEnumValues.activity_idx,
        body: {
          query: {
            bool: {
              must: [
                {
                  terms: {
                    selected_user_id: friends,
                  },
                },
                {
                  range: {
                    selected_time: {
                      gt: last_fetch_time,
                    },
                  },
                },
              ],
            },
          },
        },
      }),
      this.elasticsearchService.count({
        index: ElasticSearchEnumValues.notif_idx,
        body: {
          query: {
            bool: {
              must: [
                {
                  term: {
                    for_user_id: user_id,
                  },
                },
                {
                  range: {
                    creation_datetime: {
                      gt: last_fetch_time,
                    },
                  },
                },
              ],
            },
          },
        },
      }),
    ]);

    return activityCount.count + notificationCount.count;
  }

  async activityFeed(
    user_id: number,
    pagination_key: number,
    max_items: number,
  ) {
    const friends = await this.getDirectRelations(user_id, [
      RelationsStatusEnum.approved,
    ]);

    const must = [];
    const mustNotif = [];

    if (pagination_key) {
      must.push({
        range: {
          selected_time: {
            lt: pagination_key,
          },
        },
      });
      mustNotif.push({
        range: {
          creation_datetime: {
            lt: pagination_key,
          },
        },
      });
    }

    let [feed, notifs] = await Promise.all([
      this.elasticsearchService.search({
        index: ElasticSearchEnumValues.activity_idx,
        body: {
          size: max_items,
          _source: ['id', 'selected_time'],
          query: {
            bool: {
              must: [
                {
                  terms: {
                    selected_user_id: friends,
                  },
                },
                ...must,
              ],
            },
          },
          sort: [
            {
              selected_time: 'desc',
            },
          ],
        },
      }),
      this.elasticsearchService.search({
        index: ElasticSearchEnumValues.notif_idx,
        size: max_items,
        _source: ['id', 'creation_datetime'],
        body: {
          query: {
            bool: {
              must: [
                {
                  term: {
                    for_user_id: user_id,
                  },
                },
                ...mustNotif,
              ],
            },
          },
          sort: [
            {
              creation_datetime: 'desc',
            },
          ],
        },
      }),
    ]);

    const feed_data = feed.hits.hits.map((r) => {
      // @ts-ignore
      return {
        // @ts-ignore
        id: r._source.id,
        // @ts-ignore
        time: r._source.selected_time,
        type: 'activity',
      };
    });

    const notif_data = notifs.hits.hits.map((r) => {
      return {
        // @ts-ignore
        id: r._source.id,
        // @ts-ignore
        time: r._source.creation_datetime,
        type: 'notif',
      };
    });

    let result = [...feed_data, ...notif_data];

    result = result.sort((a, b) => b.time - a.time).splice(0, max_items);

    return result;
  }

  async fetchInvites(userId: number, ignore_numbers_ids: number[], size = 15) {
    let mustNot: any = {
      must_not: [
        {
          exists: {
            field: 'on_app_id',
          },
        },
        {
          term: {
            invited_users: userId,
          },
        },
      ],
    };

    if (ignore_numbers_ids.length) {
      mustNot.must_not.push({
        terms: {
          number: ignore_numbers_ids,
        },
      });
    }

    const result = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.ci_idx,
      runtime_mappings: {
        freq: {
          type: 'long',
          script: {
            source:
              "if (doc.containsKey('from_user') && doc['from_user'].size() > 0) {emit(doc['from_user'].size() + 1 + (1000 * doc['invited_users'].size() + (2 * doc['drips_count'].value) ));} else {emit(0);}",
          },
        },
      },
      query: {
        bool: {
          must: [
            {
              exists: {
                field: 'is_ten_digit',
              },
            },
            {
              term: {
                from_user: userId,
              },
            },
          ],
          ...mustNot,
        },
      },
      sort: [
        {
          freq: {
            order: 'desc',
          },
        },
      ],
      size: size,
      _source: ['number'],
      fields: ['freq'],
    });

    // const result = await this.elasticsearchService.search({
    //   index: ElasticSearchEnumValues.ci_idx,
    //   size: size,
    //   runtime_mappings: {
    //     freq: {
    //       type: 'long',
    //       script: {
    //         source: "emit(doc['from_users'].values.length)",
    //       },
    //     },
    //   },
    //   query: {
    //     bool: {
    //       must: [
    //         {
    //           term: {
    //             on_app_id: null,
    //           },
    //         },
    //         {
    //           term: {
    //             invited_users: userId,
    //           },
    //         },
    //         {
    //           term: {
    //             from_user: userId,
    //           },
    //         },
    //       ],
    //       ...mustNot,
    //     },
    //   },
    //   sort: [
    //     {
    //       freq: {
    //         order: 'desc',
    //       },
    //     },
    //   ],
    //   _source: ['number', 'freq'],
    // });

    return result.hits.hits.map((hit) => ({
      // @ts-ignore
      number: hit._source.number,
      // @ts-ignore
      freq: hit._source.freq,
    }));
  }

  async alreadyInvitedContacts(user_id: number) {
    const data = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.ci_idx,
      size: 3,
      _source: ['number'],
      query: {
        bool: {
          must: [
            {
              term: {
                invited_users: user_id,
              },
            },
          ],
        },
      },
    });

    // @ts-ignore
    return data.hits.hits.map((r) => r._source.number);
  }

  // friends
  async profileSuggestionPart1(
    user_id: number,
    other_user_id: number,
    exclude_ids: number[],
    feed_per_call: number,
    relations: [],
    myData: {
      insti_id: number;
      grade_status: string;
      type: string;
      gender: string;
    },
  ) {
    const toExcludeDict = {};

    [...exclude_ids, ...relations, user_id].map((r) => {
      toExcludeDict[r] = 1;
    });
    const result_ids = [];
    // their friends
    const theirFriendsQuery = {
      index: ElasticSearchEnumValues.relations_idx,
      query: {
        bool: {
          must: [
            {
              term: {
                id: other_user_id ?? user_id,
              },
            },
            {
              nested: {
                path: 'friends',
                query: {
                  term: {
                    'friends.status': RelationsStatusEnum.approved,
                  },
                },
              },
            },
          ],
        },
      },
    };
    const result = await this.elasticsearchService.search(theirFriendsQuery);

    const theirFriends = [];
    result.hits.hits[0]?._source?.['friends']?.map((r) => {
      theirFriends.push(r.friend_id);
    });

    // same insti users
    if (theirFriends.length) {
      const oppUserGender = (
        await this.userRepo.query(
          `select um.gender from user_master um where um.id=$1`,
          [other_user_id],
        )
      )[0]?.gender;
      const orderedGrade = this.createGradeGenderDistanceObjs({
        gender: oppUserGender,
        grade_status: myData.grade_status,
        insti_type: myData.type,
      });
      const gradeToScore = {};
      Object.keys(orderedGrade).map((r) => {
        if (gradeToScore[r] == null) {
          gradeToScore[r] = orderedGrade[r];
        }
      });
      const sameInstiQuery = {
        index: ElasticSearchEnumValues.user_idx,
        _source: ['id'],
        size: feed_per_call,
        query: {
          bool: {
            must_not: [
              {
                terms: {
                  id: [...exclude_ids, ...relations, user_id],
                },
              },
            ],
            must: [
              {
                terms: {
                  id: theirFriends,
                },
              },
              {
                term: {
                  insti_id: myData.insti_id,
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
                  Map gradeToScore = params.gradeToScore;
                  def gradeKey = doc['grade'].value;
                  def genderKey = doc['gender'].value;
                  def boostKey = gradeKey + '_' + genderKey;
                  def boostScore = gradeToScore.containsKey(boostKey) ? gradeToScore.get(boostKey) : 1;
                  return boostScore + Math.random();
                `,
                params: {
                  gradeToScore: gradeToScore,
                },
              },
              order: 'desc',
            },
          },
        ],
      };
      // const fs = require('fs');
      // fs.writeFileSync('asfbasfaskh', JSON.stringify(sameInstiQuery));
      const sameInstiResult = await this.elasticsearchService.search(
        sameInstiQuery,
      );

      sameInstiResult.hits.hits.map((r) => {
        result_ids.push(r._source['id']);
      });

      // uske dost jo mere dost ke dost hai mere ni
      if (feed_per_call - result_ids.length) {
        const friendOfMyFriends = await this.elasticsearchService.search({
          index: ElasticSearchEnumValues.relations_idx,
          _source: ['id'],
          size: feed_per_call - result_ids.length,
          query: {
            bool: {
              must: [
                {
                  terms: {
                    id: theirFriends,
                  },
                },
                {
                  nested: {
                    path: 'friends',
                    query: {
                      bool: {
                        must: [
                          {
                            terms: {
                              'friends.friend_id': relations,
                            },
                          },
                          {
                            term: {
                              'friends.status': RelationsStatusEnum.approved,
                            },
                          },
                        ],
                        must_not: {
                          term: {
                            'friends.friend_id': user_id,
                          },
                        },
                      },
                    },
                  },
                },
              ],
            },
          },
        });
        friendOfMyFriends.hits.hits.map((r) => {
          if (toExcludeDict[r._source['id']] == null) {
            result_ids.push(r._source['id']);
          }
        });
      }
    }

    return result_ids;
  }

  // contact
  async profileSuggestionsPart2(
    user_id: number,
    other_user_id: number,
    exclude_user_ids: number[],
    exclude_number_ids: number[],
    feed_per_call: number,
    relations: [],
    myData: {
      insti_id: number;
      grade_status: string;
    },
  ) {
    const result_user_ids = [];
    const result_number_ids = [];
    // contact mutuals on app jo mere dost ni
    // contact mutuals not on app drips count se

    const must = [];
    if (other_user_id) {
      must.push({
        term: {
          from_user: other_user_id,
        },
      });
    }

    // contact mutuals on app jo mere dost ni
    const contactOnAppNotMyFriends = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.ci_idx,
      size: feed_per_call,
      _source: ['on_app_id'],
      query: {
        bool: {
          must_not: [
            {
              terms: {
                on_app_id: relations,
              },
            },
          ],
          must: [
            {
              term: {
                is_ten_digit: true,
              },
            },
            {
              term: {
                from_user: user_id,
              },
            },
            ...must,
            {
              exists: {
                field: 'on_app_id',
              },
            },
          ],
        },
      },
    });

    contactOnAppNotMyFriends.hits.hits.map((r) => {
      result_user_ids.push(r._source['on_app_id']);
    });

    // contact mutuals not on app drips count se
    if (feed_per_call - result_user_ids.length) {
      const body = {
        index: ElasticSearchEnumValues.ci_idx,
        size: feed_per_call - result_user_ids.length,
        _source: ['number'],
        query: {
          script_score: {
            query: {
              bool: {
                must_not: [
                  {
                    exists: {
                      field: 'on_app_id',
                    },
                  },
                  {
                    terms: {
                      number: exclude_number_ids,
                    },
                  },
                ],
                must: [
                  {
                    term: {
                      from_user: user_id,
                    },
                  },
                  ...must,
                ],
              },
            },
            script: {
              source:
                "def dripCount = doc['drips_count'].size() > 0 ? doc['drips_count'].value : 0; def invitedUserCount = doc['invited_users'].size(); return ((Math.random() * 10.0 + 10.0) * (3.0 * Math.max(1, dripCount)) * (2.0 * Math.max(1, invitedUserCount)));",
            },
          },
        },
      };
      const contactNotOnApp = await this.elasticsearchService.search(body);

      contactNotOnApp.hits.hits.map((r) => {
        result_number_ids.push(r._source['number']);
      });
    }

    return { result_user_ids, result_number_ids };
  }

  // for me give high chances to relations in my u2u but not my friends, same school decay, sometimes from contact maybe add all the scores then give (Math.random() + 0.5)(updating the score by 50%)
  async profileSuggestion(
    user_id: number,
    other_user_id: number,
    exclude_user_list: number[],
    exclude_number_list: number[],
    feed_per_call: number,
  ) {
    try {
      const distinct_user_ids = [];
      const distinct_number_ids = [];
      const myData = (
        await this.userRepo.query(
          `
      select
        pol.institution_id as insti_id,
        pol.grade_status,
        ii.type,
        um.gender
      from
        user_master um
        inner join phase_of_life pol on pol.id = um.curr_pol_id
        inner join institution ii on ii.id=pol.institution_id
      where
        um.id = $1
      `,
          [user_id],
        )
      )[0];

      const allRelations: any = await this.getAllRelations(user_id);
      // friends mutuals, contact mutuals event invite
      const [allFriends, allContact] = await Promise.all([
        this.profileSuggestionPart1(
          user_id,
          other_user_id,
          exclude_user_list,
          feed_per_call,
          allRelations,
          myData,
        ),
        this.profileSuggestionsPart2(
          user_id,
          other_user_id,
          exclude_user_list,
          exclude_number_list,
          feed_per_call,
          allRelations,
          myData,
        ),
      ]);
      const setUsers = new Set();

      let totalRequired = 0;

      [...allFriends, ...allContact.result_user_ids].map((r) => {
        if (totalRequired != 0) {
          setUsers.add(r);
          ++totalRequired;
        }
      });

      distinct_number_ids.push(
        ...allContact.result_number_ids.slice(0, feed_per_call - totalRequired),
      );

      // @ts-ignore
      return { user_ids: [...setUsers], distinct_number_ids };
    } catch (e) {
      globalLogger.error(
        `PROFILE SUGGESTION ERROR: ${other_user_id} ${user_id} ${e} ${JSON.stringify(
          e,
        )}`,
      );

      return { user_ids: [], distinct_number_ids: [] };
    }
  }

  async numberSearch(user_id: number, numbers: string[]) {
    const response: { id: number; number: string; mutuals: string }[] = [];
    if (!numbers.length) {
      return response;
    }

    const result = await this.userRepo.query(
      `
        select
          pnr.id,
          pnr.number
        from
          phone_number pnr where pnr.number In (${numbers.map(
            (r, idx) => `$${idx + 1}`,
          )})
      `,
      numbers.map((r) => +r),
    );

    const queryResultDict = {};

    result.map((r) => {
      queryResultDict[r.id] = r.number;
    });

    if (!result.length) {
      return response;
    }

    const esResult = await this.getContactsToInvite(
      user_id,
      [],
      'number',
      undefined,
      result.map((r) => r.id),
    );

    esResult.map((r) => {
      response.push({
        id: r.number,
        mutuals: `${r.mutuals} mutual ${r.mutuals == 1 ? `friend` : 'friends'}`,
        number: queryResultDict[r.number]?.toString(),
      });
    });

    return response;
  }

  distanceKeyFormatterWithScore(keys: string[]) {
    const scale = 1.2; // 20% boost to perfect match in top list
    const decayFactor = 0.9; // gradual decay

    const resultDict = {};

    keys.map((r, i) => {
      resultDict[r] = 1 + scale * decayFactor ** ((i / 3) * 0.5 * i);
    });

    return resultDict;
  }

  async questionOptionsAdvance(
    keys: string[],
    contact_ids: number[],
    sub_cat_value: string,
    total_items = 8,
    exclude_list = [],
    lowPotentialUsers = [],
    is_new_user = false,
    gendersKeysDesc = [],
  ): Promise<{ number_id: number; category: string }[]> {
    const result: { number_id: number; category: string }[] = [];

    const keysResult = this.distanceKeyFormatterWithScore(keys);

    const useScore = is_new_user ? true : Math.random() > 0.5;

    const body = {
      size: total_items,
      min_score: esGlobalMinScore,
      index: ElasticSearchEnumValues.global_scores_idx,
      _source: ['number_id', 'category'],
      query: {
        bool: {
          must: [
            {
              terms: {
                category: keys,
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
                  Map keysResult = params.keysData;
                  double maxDecay = ${globalMaxDecay};
                  Map genderKeysDict = params.genderKeysDict;

                  double genderBoost = 1;
                  def genderKey = doc['gi'].size() > 0 ? doc['gi'].value : null;
                  if(genderKey != null && genderKeysDict.containsKey(genderKey)){
                    genderBoost = genderKeysDict[genderKey];
                  }
      
                  boolean isLowProbability = lowProbabilityMap.containsKey(doc['number_id'].value);
                  int lowProbabilityScore = 1;
                  if(isLowProbability){
                    lowProbabilityScore = lowProbabilityMap[doc['number_id'].value];
                  }

                  double boost = 1;
                  if(keysResult.containsKey(doc['category'].value)){
                    boost = keysResult[doc['category'].value];
                  }

                  double lowPotentialUserRandom = Math.random();
                  if(isLowProbability && lowPotentialUserRandom < ${globalLowScoreProbability}){
                    boost = (double) Math.max(1,Math.random() * (boost * 0.75)); // after 6 places before final grade level
                  }
                    
                    double prob = doc['category'].value == params.excludedKey || !doc['category'].value.contains(params.sub_cat_val) ? ${nonSubCategoryInverseSelectionPercetage} : ${globalLowScoreProbability};
                    if((isLowProbability && lowPotentialUserRandom < prob) || lowProbabilityScore > 6) {
                      boost = 0;
                      genderBoost = 0;
                    }
                    
                  if (isLowProbability) {
                    return boost * ((Math.random() * (Math.pow(maxDecay, lowProbabilityScore) ${
                      useScore ? `* doc['score'].value` : ''
                    }))) + genderBoost
                  } else {
                    return boost * ((Math.random() ${
                      useScore ? `* doc['score'].value` : ''
                    }) + maxDecay + boost) + genderBoost
                  }                    
                `,
              params: {
                genderKeysDict: (() => {
                  const dict = {};
                  gendersKeysDesc.map((r, idx) => {
                    dict[r] = (gendersKeysDesc.length - idx) * 0.5;
                  });

                  return dict;
                })(),
                excludedKey: keys[keys.length - 1],
                sub_cat_val: sub_cat_value,
                lowProbabilityMap: (() => {
                  const dict = {};
                  lowPotentialUsers.map((r) => {
                    if (!dict[r]) {
                      dict[r] = 1;
                    } else {
                      dict[r] += 1;
                    }
                  });
                  return dict;
                })(),

                keysData: keysResult,
              },
            },
            order: 'desc',
          },
        },
      ],
    };

    const fs = require('fs');
    // fs.writeFileSync('asdasdas', JSON.stringify(body));

    const esResult = await this.elasticsearchService.search(body);

    esResult.hits.hits.map((r) => {
      if (r?._source['number_id'] != null) {
        result.push({
          number_id: r?._source['number_id'],
          category: r?._source['category'],
        });
        total_items -= 1;
      }
    });

    return result;
  }

  async getSpecialUsers(
    keys: string[],
    contact_ids: number[],
    sub_cat_value: string,
    total_items = 4,
    is_new = false,
    excludeList = [],
    lowPotentialUsers = [],
    randomLowPotentialUserProbability = false,
    genderKeysDesc = [],
  ): Promise<
    {
      number_id: number;
      categoryKey: string;
      from_permanent_chances: boolean;
    }[]
  > {
    const result: {
      number_id: number;
      categoryKey: string;
      from_permanent_chances: boolean;
    }[] = [];

    const keysResult = this.distanceKeyFormatterWithScore(keys);
    // const fs = require('fs');
    // fs.writeFileSync('KeysResultSpecial', JSON.stringify(keysResult));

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
      const limit = n + r.chances;
      for (let jj = n; jj < limit; jj++) {
        recurringData[jj] = r;
        if (jj == limit - 1) {
          n += r.chances;
        }
        total_chances = n;
      }
    });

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

    const body = {
      size: total_items,
      _source: ['number_id', '_id'],
      index: ElasticSearchEnumValues.special_user_scores_idx,
      min_score: esGlobalMinScore,
      runtime_mappings: {
        from_permanent_chances: {
          type: 'boolean',
          script: {
            source:
              "emit(doc['total_picked'].value > doc['permanent_chances'].value ? false:true)",
            params: {
              total_score: total_chances,
            },
          },
        },
      },
      query: {
        function_score: {
          query: {
            bool: {
              must: [
                {
                  terms: {
                    category: keys,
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
                Map lowPotentialUsersMap = params.lowPotentialUsersMap;
                Map keysResult = params.keysResult;
                long total_score = params.total_score;
                long leastTime = Long.MAX_VALUE;
                double reactivatePercentage = 0;
                String userCategory = doc['category'].value;
                double maxDecay = ${specialUserMaxDecay};
                Map genderKeysDict = params.genderKeysDict;

                double genderBoost = 1;
                def genderKey = doc['gi'].size() > 0 ? doc['gi'].value : null;
                if(genderKey != null && genderKeysDict.containsKey(genderKey)){
                  genderBoost = genderKeysDict[genderKey];
                }
      

                long difference = doc['total_chances_limit'].value - doc['total_picked'].value;

                if (doc['total_picked'].value > total_score) { // check this logic
                    leastTime = doc['product_chance_interval'].value;
                    reactivatePercentage = 0.9;
                } else {
                    def pickedValue = doc['total_picked'].value.toString();
                    if (recurringData.containsKey(pickedValue)) {
                        leastTime = (long) recurringData[pickedValue].interval;
                        reactivatePercentage = ((double) recurringData[pickedValue].interval_reactivation_percentage_start/100);
                    }
                }

                if(leastTime == Long.MAX_VALUE) {
                  leastTime = (long) recurringData[total_score - 1].interval;
                  reactivatePercentage = ((double) recurringData[total_score - 1].interval_reactivation_percentage_start/100);
                }

                double distance;
                if (doc['last_picked_time'].size() > 0) {
                    long currentTime = System.currentTimeMillis();
                    long lastPickedTime = doc['last_picked_time'].value.toInstant().toEpochMilli();
                    distance = Math.max(1,leastTime - currentTime - lastPickedTime);
                } else {
                    distance = 0.1;
                }
                double numeratorExponent = -((Math.log(6.813) / (reactivatePercentage * leastTime)) * distance);

                double denominatorExponent = -(Math.log(100) / 2.4);

                double numerator = 1 - Math.exp(numeratorExponent);
                double denominator = 1 - Math.exp(denominatorExponent);

                double power = 1 - (numerator / denominator);

                if (power > 1) power = 1;
                if (power <= 0) power = 0.1;

                boolean isLowPotentialUser = lowPotentialUsersMap.containsKey(doc['number_id'].value);
                int lowPotentialUsersPower = 1;

                if(isLowPotentialUser){
                  lowPotentialUsersPower = lowPotentialUsersMap[doc['number_id'].value];
                }

                
                double boost = 1;
                if(keysResult.containsKey(userCategory)){
                  boost = keysResult[userCategory];
                }
                  double lowPotentialUserRandom = Math.random();
                if(isLowPotentialUser && lowPotentialUserRandom < ${specialLowScoreProbability}){
                  boost = Math.max(1,Math.random() * (boost * 0.75)); // after 6 places before final grade level
                }

                    
                double prob = doc['category'].value == params.excludedKey || !doc['category'].value.contains(params.sub_cat_value) ? ${nonSubCategoryInverseSelectionPercetage} : ${specialLowScoreProbability};
                if((isLowPotentialUser && lowPotentialUserRandom < prob) || lowPotentialUsersPower > 6) {
                  boost = 0;
                  genderBoost=0;
                }

                double customScore = Math.max(0,difference * boost * Math.pow(10, power) * (isLowPotentialUser ? ${
                  randomLowPotentialUserProbability ? `Math.random() * ` : ``
                } Math.pow(maxDecay, lowPotentialUsersPower) : 1));

                return Math.max(0.001,customScore + genderBoost);
                        `,
                  params: {
                    genderKeysDict: (() => {
                      const dict = {};
                      genderKeysDesc.map((r, idx) => {
                        dict[r] = (genderKeysDesc.length - idx) * 0.5;
                      });
                      return dict;
                    })(),
                    excludedKey: keys[keys.length - 1],
                    sub_cat_value: sub_cat_value,
                    recurringData: recurringData,
                    total_score: total_chances,
                    lowPotentialUsersMap: (() => {
                      const dict = {};
                      lowPotentialUsers.map((r) => {
                        if (!dict[r]) {
                          dict[r] = 1;
                        } else {
                          dict[r] += 1;
                        }
                      });

                      return dict;
                    })(),

                    keysResult: keysResult,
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
      fields: ['from_permanent_chances'],
    };

    // const fs = require('fs');
    // fs.writeFileSync('cafasfsasaf', JSON.stringify(body));

    // TODO pending
    //const isDifferenceGreater = hit.fields.is_difference_greater[0];
    const esResult = await this.elasticsearchService.search(body);

    esResult.hits.hits.map((r) => {
      if (r?._source['number_id'] != null) {
        result.push({
          number_id: r?._source['number_id'],
          categoryKey: r?._id,
          from_permanent_chances: r.fields['from_permanent_chances'][0],
        });
        total_items -= 1;
      }
    });

    return result;
  }

  async getSchoolUsersWithNearestNeighbours(
    insti_id: number,
    curr_grade: string,
    inti_type: string,
    size = 4,
    exclude_list = [],
    lowPotentialUsers = [],
    genderKeysDesc = [],
  ): Promise<number[]> {
    let keys = [curr_grade];
    keys = [...keys, ...(measure[inti_type][curr_grade] || [])];

    const must_not = [];

    if (exclude_list.length) {
      must_not.push({
        terms: {
          id: exclude_list,
        },
      });
    }

    try {
      const body = {
        size: size,
        _source: ['id'],
        index: ElasticSearchEnumValues.user_idx,
        query: {
          script_score: {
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
            script: {
              source: `
              Map lowPotentialUsersMap = params.lowPotentialUsersMap;
              double maxDecay = params.SchoolUsersWithNearestNeighboursDecay;
              Map genderKeysDict = params.genderKeysDict;

              def genderKey = doc['gender'].value;
              def genderScore = 0.1;
              if(genderKey != null && genderKeysDict.containsKey(genderKey)){
                genderScore = genderKeysDict[genderKey];
              }

              String userKey = doc['id'].value;
              boolean isLowPotentialUser = lowPotentialUsersMap.containsKey(userKey);
              double lowPotentialUserPower = 1;

              if(isLowPotentialUser){
                lowPotentialUserPower = ((Number) lowPotentialUsersMap.get(userKey)).doubleValue();
              }

              double decay = isLowPotentialUser ? Math.random() * Math.pow(maxDecay, lowPotentialUserPower) : 1;
              double baseScore = maxDecay;


              double gradeValue = ((Number) params.grade_map.get(doc['grade'].value)).doubleValue();

              gradeValue = gradeValue * Math.random() + gradeValue;


              // think of something else too
              double weightedScore = baseScore + gradeValue > 1 ? Math.log(baseScore + gradeValue) : baseScore + gradeValue;

              double finalScore = weightedScore * decay;


              if(isLowPotentialUser == true && Math.random() < ${schoolUserRandomProp}){
                finalScore = Math.random() * 0.1 * finalScore;
                genderScore = Math.random() * 0.1 * genderScore;
              }

              return finalScore + genderScore;
            `,
              params: {
                genderKeysDict: (() => {
                  const dict = {};
                  genderKeysDesc.map((r, idx) => {
                    dict[r] = (genderKeysDesc.length - idx) * 0.5;
                  });
                  return dict;
                })(),
                SchoolUsersWithNearestNeighboursDecay:
                  SchoolUsersWithNearestNeighboursDecay,
                SchoolUsersWithNearestNeighboursEleminatingBoostPowerProp:
                  SchoolUsersWithNearestNeighboursEleminatingBoostPowerProp,
                grade_map: (() => {
                  const dict = {};
                  keys.forEach((r, idx) => {
                    dict[r] = keys.length - idx;
                  });
                  return dict;
                })(),
                lowPotentialUsersMap: (() => {
                  const dict = {};
                  lowPotentialUsers.map((r) => {
                    if (!dict[r]) {
                      dict[r] = 1;
                    } else {
                      dict[r] += 1;
                    }
                  });

                  return dict;
                })(),
              },
            },
          },
        },
      };

      // const fs = require('fs');
      // fs.writeFileSync('asdkbasafsfjabkkabfs', JSON.stringify(body));
      const esResult = await this.elasticsearchService.search({
        min_score: 0,
        ...body,
      });
      let ids = esResult.hits.hits.map((r) => r._source['id'] as number);

      return ids;
    } catch (e) {
      throw e;
    }
  }

  async getNumberIdsBasedOnUserIds(user_ids = []) {
    if (!user_ids.length) {
      return {};
    }
    const esResult = await this.elasticsearchService.search({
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

  async removeDocumentFromIndex(
    id: string,
    index: ElasticSearchEnumValues,
  ): Promise<any> {
    let body = await this.elasticsearchService.delete({
      index: index,
      id: id,
    });
    return body;
  }

  async getUserGradeDesc(
    user_id: number,
    exclude_user_ids: number[],
    selfUserData?: { grade: string; insti_id: number },
    paginationResultSize = 10000,
  ): Promise<number[]> {
    if (!selfUserData || !selfUserData.grade || !selfUserData.insti_id) {
      const esData = await this.elasticsearchService.search({
        index: ElasticSearchEnumValues.user_idx,
        _source: ['id', 'grade', 'insti_id'],
        query: {
          term: {
            id: user_id,
          },
        },
      });
      if (!esData.hits.hits.length) {
        const qrData = (
          await this.userRepo.query(`
          select
            pol.grade_status,
            pol.institution_id
          from
            user_master um
            left join phase_of_life pol on pol.id = um.curr_pol_id
          where
            um.id = $1
            `)
        )[0];

        if (!qrData.grade_status) {
          throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
        }
        selfUserData = {
          grade: qrData.grade_status,
          insti_id: qrData.selfUserData,
        };
      } else {
        selfUserData = {
          grade: esData.hits.hits[0]._source['grade'],
          insti_id: esData.hits.hits[0]._source['insti_id'],
        };
      }
    }

    // console.log({ selfUserData });

    const institutionType = selfUserData.grade.includes('grade')
      ? InstitutionTypeEnum.school
      : InstitutionTypeEnum.college;

    const keys = [
      selfUserData.grade,
      ...measure[institutionType][selfUserData.grade],
    ];

    const body = {
      index: ElasticSearchEnumValues.user_idx,
      _source: ['id'],
      size: paginationResultSize,
      query: {
        script_score: {
          query: {
            bool: {
              must_not: [
                {
                  terms: {
                    id: exclude_user_ids,
                  },
                },
                {
                  term: {
                    is_deactivated: true,
                  },
                },
                {
                  term: {
                    is_banned: true,
                  },
                },
              ],
              must: [
                {
                  term: {
                    insti_id: selfUserData.insti_id,
                  },
                },
              ],
            },
          },
          script: {
            source: `
                Map gradeMap = params.gradeData;
                String gradeValue = doc['grade'].value;
                int score = gradeMap.containsKey(gradeValue) ? gradeMap[gradeValue] : 1;

                return Math.random() * score + score;
            `,
            params: {
              gradeData: (() => {
                const dict = {};

                keys.map((r, idx) => {
                  dict[r] = keys.length - idx;
                });

                return dict;
              })(),
            },
          },
        },
      },
    };

    const fs = require('fs');
    // fs.writeFileSync('ashdhashdashdas', JSON.stringify(body));

    const esResult = await this.elasticsearchService.search(body);

    return esResult.hits.hits.map((r) => r._source['id']);
  }

  async getSelfUserProfilRecommendationAlgo(
    user_id: number,
    u2uUsersSorted: { pn_id: number; score: number; user_id: number }[],
    myFriends: number[],
    userFromGradeDescSorted: number[],
    contactsOnAppRandom: number[],
    exclude_user_list: number[],
    paginationTotalResult = 15,
  ) {
    const fofNotMyFriends = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
      _source: ['id'],
      size: 250,
      query: {
        bool: {
          must_not: [
            {
              terms: {
                id: [user_id, ...myFriends],
              },
            },
          ],
          must: [
            {
              nested: {
                path: 'friends',
                query: {
                  terms: {
                    'friends.friend_id': myFriends,
                  },
                },
              },
            },
          ],
        },
      },
    });

    const userIdsSet = new Set();

    const friendsOfFriends = fofNotMyFriends.hits.hits.map(
      (r) => r._source['id'],
    );

    const fofDict = {};
    friendsOfFriends.map((r, idx) => {
      userIdsSet.add(r);
      fofDict[r] = friendsOfFriends.length - idx;
    });
    const u2udataDict = {};
    u2uUsersSorted.map((r, idx) => {
      // TODO: phone number processing pending
      if (r.user_id) {
        userIdsSet.add(r.user_id);
        u2udataDict[r.user_id] = r.score;
      }
    });
    const gradeScoreDict = {};
    userFromGradeDescSorted.map((r, idx) => {
      userIdsSet.add(r);
      gradeScoreDict[r] = userFromGradeDescSorted.length - idx;
    });
    const contactOnAppRandomDict = {};
    contactsOnAppRandom.map((r, idx) => {
      userIdsSet.add(r);
      contactOnAppRandomDict[r] = contactsOnAppRandom.length - idx;
    });

    const totalUserids = [...userIdsSet];

    const result: { user_id: number; score: number }[] = [];

    // fof - 2
    // u2u -> 3
    // grade -> 0.5 * (org_grade_score)
    // contact -> 1.2

    const exclude_user_list_dict = {};
    exclude_user_list.map((r) => {
      exclude_user_list_dict[r] = 1;
    });

    for (let i = 0; i < totalUserids.length; i++) {
      // @ts-ignore
      const userId: number = totalUserids[i];

      if (exclude_user_list_dict[userId]) {
        continue;
      }
      let fofScore = 1;
      let u2uScore = 1;
      let gradeScore = 1;
      let contactScore = 1;

      if (fofDict[userId]) {
        fofScore = 2;
      }

      if (u2udataDict[userId]) {
        u2uScore = 3;
      }

      if (gradeScoreDict[userId]) {
        gradeScore = gradeScoreDict[userId] * 0.5;
      }

      if (contactOnAppRandomDict) {
        contactScore = 1.2;
      }

      const score =
        Math.random() * (fofScore * u2uScore * gradeScore * contactScore);

      const finalScore = score > 1 ? Math.log(score) : score;

      result.push({
        user_id: userId,
        score: finalScore,
      });
    }

    return result
      .sort((a, b) => b.score - a.score)
      .splice(0, paginationTotalResult)
      .map((r) => r.user_id);
  }

  async getTopYaps(user_id: number, number_id: number) {
    const body = {
      size: 0,
      query: {
        bool: {
          minimum_should_match: 1,
          should: [
            {
              term: {
                selected_user_id: user_id,
              },
            },
            {
              term: {
                selected_number_id: number_id,
              },
            },
          ],
        },
      },
      aggs: {
        questions: {
          terms: {
            field: 'question_id',
            size: 1000,
          },
          aggs: {
            unique_users: {
              cardinality: {
                field: 'from_user_id',
              },
            },
            max_selected_time: {
              max: {
                field: 'selected_time',
              },
            },
            score: {
              bucket_script: {
                buckets_path: {
                  users: 'unique_users',
                  time: 'max_selected_time',
                },
                script: 'Math.max(params.users,10) * params.time',
              },
            },
            filtered_questions: {
              bucket_selector: {
                buckets_path: {
                  unique_users: 'unique_users',
                },
                script: 'params.unique_users >= 1',
              },
            },
          },
        },
      },
    };
    try {
      const result = await this.elasticsearchService.search(body);

      return result['aggregations']?.['questions']?.['buckets']
        ?.map((r) => r.key)
        ?.slice(0, 4);
    } catch (e) {
      globalLogger.error(
        `top yaps error: ${body} ${e} ${JSON.stringify(e)}`,
        e,
      );
      return [];
    }
  }

  async updateRelations(user_id: number, relations: any[]) {
    await this.elasticsearchService.update({
      index: ElasticSearchEnumValues.relations_idx,
      // @ts-ignore
      id: user_id,
      doc: {
        friends: relations,
      },
    });
  }
}
