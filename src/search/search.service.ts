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
import { RelationsStatusEnum } from '../relations/enums/relations.enum';
import e from 'express';
import { InstitutionTypeEnum } from '../institution/enums/institution_type.enum';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from '../user/entities/user.entity';
import { Repository } from 'typeorm';
import { GradeStatusEnum } from '../phase_of_life/enums/grade_status.enum';
import { UserService } from '../user/user.service';
import { inAppSuggestionsTitle } from '../contact_book/contact_book.service';

export const userResultLength = 20;
export const friendsOfFriendsLength = 10;
export const fromSchoolLength = 10;
export const fromContactLength = 10;
export const fromContactToInviteLength = 20;

export const totalInstiLength = 15;

@Injectable()
export class SearchService {
  private readonly elasticsearchService: Client;

  constructor(
    @Inject(LoggerFactoryIoCAnchor) private loggerFactory: LoggerFactory,
    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,

    @InjectRepository(User) private readonly userRepo: Repository<User>,
  ) {
    this.elasticsearchService = new Client({
      name: 'slick_es',
      node: configService.getValue('ELASTIC_SEARCH_YAP_ROUTE'),
      maxRetries: +configService.getValue('ELASTIC_SEARCH_YAP_MAX_RETRIES'),
      auth: {
        username: configService.getValue('ELASTIC_SEARCH_YAP_USER'),
        password: configService.getValue('ELASTIC_SEARCH_YAP_PASSWORD'),
      },
      requestTimeout: +configService.getValue('ELASTIC_SEARCH_YAP_TIMEOUT'),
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
    let promises = [];
    for (let i = 0; i < data.length; i++) {
      const doc = data[i];

      promises.push([
        this.userRepo.manager.transaction(async (qq) => {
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
        }),
      ]);

      if (i % 500 == 0 && i > 1) {
        console.log(`starting: ${i} ${data.length} ${i / data.length} `);
        await Promise.allSettled(promises);
        promises = [];
        console.log(`completing: ${i} ${data.length} ${i / data.length} `);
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
  ) {
    let data;
    try {
      data = await this.elasticsearchService.update({
        index: index,
        id: document_id,
        retry_on_conflict: retries,
        body: {
          script: {
            source: `ctx._source.${column}.addAll(params.data)`,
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
          _id: user_id,
          retry_on_conflict: retries,
        },
      });
      bulkBody.push({
        script: {
          source: `
          for (newFriend in params.data) {
              boolean exists = false;
              for (int i = 0; i < ctx._source.friends.size(); i++) {
                  if (ctx._source.friends[i].friend_id == newFriend.friend_id) {
                      ctx._source.friends[i].status = newFriend.status;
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
            data: elements,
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
    let column = 'friends';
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
            data: elements,
          },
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

  async removeDocumentFromIndex(id: string, index: ElasticSearchEnumValues) {
    let body = await this.elasticsearchService.delete({
      index: index,
      id: id,
    });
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
                        },
                      },
                      inner_hits: {
                        _source: ['friends.friend_id'],
                      },
                    },
                  },
                ],
                must_not: [
                  {
                    terms: { id: ids_to_ignore || [] },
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
  async getRandomContactsUser(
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
      const fs = require('fs');
      fs.writeFileSync('abccc', JSON.stringify(query));
      const result = await this.elasticsearchService.search({
        index: ElasticSearchEnumValues.ci_idx,
        _source: ['number', 'on_app_id'],
        size: limit,
        body: query,
      });

      return result.hits.hits.map(
        (r) => r._source as { number: number; on_app_id: number },
      );
    }

    return [];
  }

  async getDirectFriends(user_id: number, status: RelationsStatusEnum) {
    const body = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.relations_idx,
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
                      must: [{ term: { 'friends.status': status } }],
                    },
                  },
                  inner_hits: {
                    _source: ['friends.friend_id'],
                  },
                },
              },
            ],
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

  async getFriendsOfFriendsUser(
    user_id: number,
    exclude_list = [],
    pagination_result = friendsOfFriendsLength,
  ): Promise<{ user_id: number; mutuals: number }[]> {
    let direct_friends = await this.getDirectFriends(
      user_id,
      RelationsStatusEnum.pending,
    );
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
      self_data.hits.hits?.[0]?._source;

    if (!data?.insti_id || !data?.grade) {
      return [];
    }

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

    let frm_scl = await this.elasticsearchService.search({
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
                  source: `
                      if (doc['grade'].value == '${data.grade}') { 
                        return 100; 
                      } 
                      ${gradeScriptConditions}
                      else { return 10; }
                    `,
                },
              },
            },
          ],
          boost_mode: 'replace',
        },
      },
    });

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
    let getFof = await this.FriendsOfFriendsRanking(hits, [user_id]);
    let getFofDict = {};
    getFof.map((r) => {
      getFofDict[r.friend_id] = r.mutual_friends_count;
    });

    hits.map((r, idx) => {
      hits[idx]['mutuals'] = getFofDict[r.id] || 0;
      hits[idx]['user_id'] = hits[idx]['id'];
      delete hits[idx]['id'];
    });

    // @ts-ignore
    let result: { mutuals: number; user_id: number; grade: string }[] =
      hits.sort((a, b) => {
        if (a.grade != b.grade) {
          return gradeScores[b.grade] - gradeScores[a.grade];
        }
        return b['mutuals'] - a['mutuals'];
      });

    return result;
  }

  async bulkUpsertCreateContacts(
    user_id: number,
    contacts: { number: number; onAppId: number }[],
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
  ): Promise<{ number: number; mutuals: number }[]> {
    const result = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.ci_idx,
      _source: ['number'],
      size: 1000,
      body: {
        query: {
          bool: {
            must: [
              {
                match: {
                  from_user: user_id,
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

    const agg_result = await this.elasticsearchService.search({
      index: ElasticSearchEnumValues.ci_idx,
      size: 0,
      body: {
        query: {
          terms: {
            number: ids,
          },
        },
        aggs: {
          number_buckets: {
            terms: {
              field: 'number',
              size: pagination_result,
            },
            aggs: {
              exclude_user: {
                filter: {
                  bool: {
                    must_not: {
                      terms: { from_user: exclude_ids },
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
    });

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
                  break;
                }
              }
            `,
            params: {
              friendId: friend_id,
              newStatus: newStatus,
            },
          },
          query: {
            term: {
              id: user_id,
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
              friendId: friend_id,
            },
          },
          query: {
            term: {
              id: user_id,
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

  async userSearch(
    jwtDecoded: jwtResponseInterface,
    query: string,
    sequence_key?: string,
    pagination_key?: number,
    type?: string,
  ) {
    query = query.trim();
    if (!query) {
      return {};
    }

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
      _source: ['id'],
      size: userResultLength,
      query: {
        bool: {
          should: [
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
        },
      },
    });

    let all_ids = es_result.hits.hits.map((item: any) => item._source.id);

    let result: {
      [name: string]: {
        max_result?: number;
        pagination_result?: number;
        result?: any;
        continuous?: boolean;
        page_type?: number;
      };
    } = {};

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
      if (user_data) {
        const idx = Math.floor(Math.random() * titles.length);
        let key = titles[idx];
        if (!data_to_return[key]) {
          data_to_return[key] = {
            max_results: 5,
            pagination_result: 10,
            result: [],
            page_type: page_types[idx],
          };
        }
        data_to_return[key].result.push({
          id: user_data['id'],
          profile_pic: null,
          first_name: user_data['first_name'],
          last_name: user_data['last_name'],
          subtitle: user_data['test_subtitle'],
          status: user_data['status'],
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

    const fs = require('fs');
    fs.writeFileSync('sam', JSON.stringify(ff));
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
}
