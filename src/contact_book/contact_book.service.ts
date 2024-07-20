import {
  BadRequestException,
  Inject,
  Injectable,
  forwardRef,
} from '@nestjs/common';
import {
  CreateContactsInfoDto,
  ProfileSuggestionsDto,
  SuggestionsPaginationDto,
} from './dto/create-contact_book.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { ContactBook } from './entities/contact_book.entity';
import { In, Repository } from 'typeorm';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { CacheHelperService } from '../cache_helper/cache_helper.service';
import { getUniqueKeyForNMiliseconds } from '../utils/unique_key_for_n_seconds.util';
import { ContactBookDataType } from './enums/contact_book.enum';
import { SearchModule } from '../search/search.module';
import {
  SearchService,
  friendsOfFriendsLength,
  fromContactLength,
  fromContactToInviteLength,
  fromSchoolLength,
} from '../search/search.service';
import { UserService } from '../user/user.service';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import { DataOptemizer } from '../contact_book_data/entities/data_optemizer.entity';
import { initialsGenerator } from '../utils/initials_generator.util';

export const inAppSuggestionsTitle = {
  0: ['friends of friends', 'Friends of Friends'],
  1: ['from school', 'From School'],
  2: ['from contact', 'From Contact'],
  3: ['contacts to invite', 'Invite Friends'],
};

@Injectable()
export class ContactBookService {
  public inAppSuggestionsData: {};
  constructor(
    @InjectRepository(ContactBook)
    private readonly contactBookRepo: Repository<ContactBook>,

    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,

    @Inject(forwardRef(() => SearchService))
    private readonly searchService: SearchService,
  ) {
    this.inAppSuggestionsData = null;
  }

  // assign a worker
  // recommend here
  async upload_contacts(
    jwtDecoded: jwtResponseInterface,
    createContactsInfoDto: CreateContactsInfoDto,
  ) {
    // this func will be ran using worker
    await this.uploadContactHandler({
      user_id: jwtDecoded.user_id,
      contact: JSON.stringify(createContactsInfoDto),
    });
    let key =
      this.cacheHelperService.contacts_data_u +
      jwtDecoded.user_id +
      getUniqueKeyForNMiliseconds(2 * 60 * 1000);

    await this.cacheHelperService.zaddMainRedis(
      this.cacheHelperService.contacts_worker_ss,
      [new Date().getTime() / 1000],
      [key],
    );
    await this.cacheHelperService.redisAdd(
      key,
      JSON.stringify({
        user_id: jwtDecoded.user_id,
        contacts: createContactsInfoDto,
      }),
    );

    if (jwtDecoded.user.onboarding) {
      // return null;
    }

    // suggestions generation

    let result = {
      '2 friends found': [
        {
          id: 1,
          profile_pic: null,
          initials: 'SS',
          first_name: 'Samir',
          last_name: 'Singh',
          subtitle: '11 mutual friends',
          tick: true,
        },
        {
          id: 2,
          profile_pic: null,
          initials: 'S',
          first_name: 'Samir',
          last_name: null,
          subtitle: '10 mutual friends',
          tick: true,
        },
        {
          id: 3,
          profile_pic: null,
          initials: 'A',
          first_name: 'Aryan',
          last_name: null,
          subtitle: '5 mutual friends',
          tick: true,
        },
        {
          id: 4,
          profile_pic: null,
          initials: 'R',
          first_name: 'Romil',
          last_name: 'Singh',
          subtitle: '1 mutual friends',
          tick: true,
        },
      ],
    };

    return result;
  }

  async uploadContactHandler(data: { user_id: number; contact: string }) {
    let user_id = data.user_id;
    let contacts_data: CreateContactsInfoDto = JSON.parse(data.contact);

    let contacts_name_word_tokenized = {};

    let all_list = [];
    contacts_data.contacts.map((r) => {
      r.names = r.names.map((r) => r.toLowerCase());
      r.emails = r.emails.map((r) => r.toLowerCase());

      r.names.map(
        (name) =>
          name
            .toLowerCase()
            .split(' ')
            .map((nm_sp) => all_list.push(nm_sp)),

        r.emails.map((email) => {
          all_list.push(...email.split('@'));
        }),
      );
    });

    let names_set = new Set(all_list);
    all_list = [...names_set];

    let result = await this.contactBookRepo.query(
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
          compressed_name += nm_sp != '' ? tokens_dict[nm_sp] : '0';
          if (idx != name.split(' ').length - 1) {
            compressed_name += '0';
          }
        });
        contacts_data.contacts[idx]['names_compressed'].push(+compressed_name);
      });

      contact.emails.map((email) => {
        contacts_data.contacts[idx]['emails_compressed'].push(
          `${tokens_dict[email.split('@')[0]]}10${
            tokens_dict[email.split('@')[1]]
          }`,
        );
      });
    });

    let final_data_name = {};
    let final_data_email = {};

    let order_dict = {};

    contacts_data.contacts.map((contact) => {
      order_dict[contact.phone] = {};
      // @ts-ignore
      contact.names_compressed.map((name, idx) => {
        order_dict[contact.phone][name] = idx;
        if (final_data_name[name]) {
          final_data_name[name].push(contact.phone);
        } else {
          final_data_name[name] = [contact.phone];
        }
      });
      // @ts-ignore
      contact.emails_compressed.map((email, idx) => {
        order_dict[contact.phone][email] = idx;
        if (final_data_email[email]) {
          final_data_email[email].push(contact.phone);
        } else {
          final_data_email[email] = [contact.phone];
        }
      });
    });

    let insert_arr = [];
    let params = [];

    let n = 1;
    Object.keys(final_data_name).map((r) => {
      final_data_name[r].map((number) => {
        insert_arr.push(
          `($${++n}::bigint,$${++n}::int,$${++n}::int,$${++n}::int)`,
        );
        params.push(
          ...[number, +r, ContactBookDataType.name, order_dict[number][r]],
        );
      });
    });

    Object.keys(final_data_email).map((r) => {
      final_data_email[r].map((number) => {
        insert_arr.push(
          `($${++n}::bigint,$${++n}::int,$${++n}::int,$${++n}::int)`,
        );
        params.push(
          ...[number, +r, ContactBookDataType.email, order_dict[number][r]],
        );
      });
    });

    await this.contactBookRepo.manager.transaction(async (qq) => {
      let qq_res = await qq.query(
        `
-- INSERT INTO contact_book(user_id,phone_number_id,inactive_time) 
with
  format_data as (
    select
      pnr.id,
      dd.number,
      dd.name,
      dd.type,
      dd.order
    from
      (
        values
          ${insert_arr.join(',')}
      ) as dd(number, name,type,"order")
      left join phone_number pnr on pnr.number = dd.number
  ),
      ${
        contacts_data.force
          ? `
    updt_cb as ( UPDATE
        contact_book
      set
        inactive_time = now()
      where
        contact_book.user_id = 6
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
      phone_number(number)
    select
      DISTINCT number
    from
      format_data
    where
      id is null on conflict(number)
    do
    update set
      not_valid = null RETURNING number,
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
      left join insert_phone_number on insert_phone_number.number = format_data.number 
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
      null
    from
      format_data
      left join insert_phone_number on insert_phone_number.number = format_data.number on conflict(user_id, phone_number_id)
    do
    update
    set
      inactive_time = null RETURNING contact_book.id as contact_id,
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
    
    select insert_ci.contact_id,format_data.name,format_data.type,format_data.order from format_data left join insert_ci on insert_ci.number=format_data.number
    on conflict(contact_book_id,data,type) do UPDATE set "order"=excluded.order,inactive=null
  )
  
  select * from user_data;
      `,
        [user_id, ...params],
      );

      let es_data = [];
      qq_res.map((r) => {
        es_data.push({ number: r.id, onAppId: r.um_id });
      });

      await this.searchService.bulkUpsertCreateContacts(user_id, es_data);
    });
  }

  async calFriendsOfFriends(user_id: string, to_exclude: number[]) {
    // let friends = await this.
  }

  async dataFormatter(
    data: number[],
    type: 'user_id' | 'number',
    mutuals: number[],
  ) {
    if (type == 'user_id') {
      // let user_data =
    }
  }

  async inAppSuggestionsUserObjHandler(data: any[], type: 'user' | 'number') {
    let result = [];

    if (!data.length) {
      return [];
    }
    if (type == 'user') {
      let user_objs = await this.userService.findBulkOtherUsers(
        data.map((r) => r.user_id),
      );

      data.map((r) => {
        if (user_objs[r.user_id]) {
          let user = user_objs[r.user_id];
          result.push({
            id: user.id,
            profile_pic: user.profile_pic,
            first_name: user.first_name,
            last_name: user.last_name,
            // subtitle: `${r.mutuals ? `${r.mutuals} mutual friends` : null}`,
            subtitle: `25 mutual friends`,
            initials: initialsGenerator(user.first_name, user.last_name),
          });
        }
      });
    } else {
      let data_dict = {};
      let numbers = await this.contactBookRepo.query(
        `
      select
        pnr.number,
        pnr.id
      from
        phone_number pnr
      where
        pnr.id In (${data.map((r, idx) => `$${idx + 1}`)})
        `,
        [...data.map((r) => r.number)],
      );
      let numbers_dict = {};

      numbers.map((r) => {
        numbers_dict[r.id] = r.number;
      });

      data.map((r) => {
        result.push({
          id: +r.number,
          number: numbers_dict[r.number],
          subtitle: `${r.mutuals} mutual friends`,
        });
      });
    }

    return result;
  }

  async inAppSuggestionsDataHandler(
    result: {},
    title: string,
    data: any,
    type: 'user' | 'number',
    page_type: number,
  ) {
    if (data.length) {
      switch (type) {
        case 'user':
          if (data.length) {
            result[title] = {};
            result[title]['max_results'] = 5;
            result[title]['pagination_result'] = friendsOfFriendsLength;
            result[title]['page_type'] = page_type;
            result[title]['results'] =
              await this.inAppSuggestionsUserObjHandler(data, 'user');
          }
          break;
        case 'number':
          if (data.length) {
            result[title] = {};
            result[title]['max_results'] = 5;
            result[title]['pagination_result'] = fromContactToInviteLength;
            result[title]['type'] = 'invite';
            result[title]['page_type'] = page_type;
            result[title]['results'] =
              await this.inAppSuggestionsUserObjHandler(data, 'number');
          }
          break;
      }
    }

    return result;
  }

  async inAppSuggestions(jwtDecoded: jwtResponseInterface) {
    const result = {};

    let [fof, from_school, from_contact, ci] = await Promise.all([
      this.searchService.getFriendsOfFriendsUser(jwtDecoded.user_id),

      this.searchService.getFromSchool(jwtDecoded.user_id, []),

      this.searchService.getFromContact(
        jwtDecoded.user_id,
        [jwtDecoded.user_id],
        'on_app_id',
      ),

      this.searchService.getContactsToInvite(jwtDecoded.user_id, [], 'number'),
    ]);

    let keys = [];
    let lists = [];

    keys.push(this.cacheHelperService.fof_data + jwtDecoded.user_id);
    lists.push(fof.map((r) => r.user_id));

    keys.push(this.cacheHelperService.from_school_data + jwtDecoded.user_id);
    lists.push(from_school.map((r) => r.user_id));

    keys.push(this.cacheHelperService.from_contact_data + jwtDecoded.user_id);
    lists.push(from_contact.map((r) => r.user_id));

    keys.push(
      this.cacheHelperService.contact_to_invite_data + jwtDecoded.user_id,
    );
    lists.push(ci.map((r) => r.number));

    await this.cacheHelperService.LpushBucnh(
      keys,
      lists,
      [1, 2, 3, 4].map((r) => 3 * 60 * 60 * 1000),
    );

    await this.inAppSuggestionsDataHandler(
      result,
      inAppSuggestionsTitle[0][inAppSuggestionsTitle[0].length - 1],
      fof,
      'user',
      0,
    );

    await this.inAppSuggestionsDataHandler(
      result,
      inAppSuggestionsTitle[1][inAppSuggestionsTitle[1].length - 1],
      from_school,
      'user',
      1,
    );

    await this.inAppSuggestionsDataHandler(
      result,
      inAppSuggestionsTitle[2][inAppSuggestionsTitle[2].length - 1],
      from_contact,
      'user',
      2,
    );

    await this.inAppSuggestionsDataHandler(
      result,
      inAppSuggestionsTitle[3][inAppSuggestionsTitle[3].length - 1],
      ci,
      'number',
      3,
    );

    let types = [];
    Object.keys(result).map((r) => {
      types.push(r);
    });

    result[types[types.length - 1]]['continuous'] = true;

    return result;
  }

  tokenToName(tokenData: { [id: number]: string }, token: number) {
    return token
      .toString()
      .split('0')
      .map((r) => {
        if (r == '') {
          return ' ';
        } else if (tokenData[r] == null) {
          // not possible
          throw new BadRequestException(
            ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,
          );
        } else {
          return tokenData[r];
        }
      })
      .join(' ');
  }

  async bunchNumberIdDetailsFormatted(number_ids: number[], user_id: number) {
    let final_result: { [id: number]: { name: string; ci_id: number } } = {};
    if (!number_ids.length) {
      return final_result;
    }
    const numberDetails = await this.numberIdUserIdToContactDetails(
      number_ids,
      user_id,
    );

    let total_set = new Set();

    Object.keys(numberDetails).forEach((r) => {
      numberDetails[+r].name
        .toString()
        .split('0')
        .map((rr) => {
          total_set.add(+rr);
        });
    });

    let total_ids = [...total_set] as number[];

    let promises = [];

    total_ids.map((r) => {
      promises.push(
        this.cacheHelperService.redisFetch(
          this.cacheHelperService.numberIdToTokensMap + r,
        ),
      );
    });

    let redisResult = await Promise.all(promises);

    let tokensToDataDict = {};
    let ids_to_fetch = [];
    redisResult.map((r, idx) => {
      if (r) {
        tokensToDataDict[total_ids[idx]] = r;
      } else {
        ids_to_fetch.push(total_ids[idx]);
      }
    });

    if (ids_to_fetch.length) {
      let dbResult = await this.contactBookRepo.manager.find(DataOptemizer, {
        where: {
          id: In(ids_to_fetch),
        },
      });

      dbResult.map((r) => {
        tokensToDataDict[r.id] = r.data;
      });

      promises = [];

      ids_to_fetch.map((r) => {
        promises.push(
          this.cacheHelperService.redisAdd(
            this.cacheHelperService.numberIdToTokensMap + r,
            tokensToDataDict[r],
            24 * 60 * 60,
          ),
        );
      });

      await Promise.all(promises);
    }

    Object.keys(numberDetails).map((r) => {
      final_result[+r] = {
        ci_id: numberDetails[+r].ci_id,
        name: this.tokenToName(tokensToDataDict, numberDetails[+r].name),
      };
    });

    return final_result;
  }

  async numberIdUserIdToContactDetails(number_ids: number[], user_id: number) {
    let promises = [];
    number_ids.map((r) => {
      promises.push(
        this.cacheHelperService.hgetAll(
          this.cacheHelperService.contact_details + r + user_id,
        ),
      );
    });

    const redisResult = await Promise.all(promises);

    const finalResultDict: { [id: number]: { name: number; ci_id: number } } =
      {};

    let to_fetch_from_db = [];
    redisResult.map((r, idx) => {
      if (r && Object.keys(r).length) {
        finalResultDict[number_ids[idx]] = r;
      } else {
        to_fetch_from_db.push(number_ids[idx]);
      }
    });

    if (to_fetch_from_db.length) {
      const contacts = await this.contactBookRepo.find({
        where: {
          phone_number_id: In(to_fetch_from_db),
          user_id: user_id,
        },
        relations: {
          data: true,
        },
        select: {
          id: true,
          phone_number_id: true,
          data: true,
        },
      });
      contacts.map((r) => {
        finalResultDict[r.phone_number_id] = {
          name: r.data.find(
            (r) => r.order == 0 && r.type == ContactBookDataType.name,
          ).data,
          ci_id: r.id,
        };
      });

      promises = [];

      to_fetch_from_db.map((r) => {
        promises.push(
          this.cacheHelperService.hset(
            this.cacheHelperService.contact_details + r + user_id,
            finalResultDict[r],
            12 * 60 * 60,
          ),
        );
      });

      await Promise.all(promises);
    }

    return finalResultDict;
  }

  async paginationHandler(
    prev_ids: any[],
    pagination_key: number,
    total_len = friendsOfFriendsLength,
  ) {
    let to_fetch_old_ids = [];
    let feed_per_call = total_len;
    if (pagination_key) {
      prev_ids = prev_ids.reverse();
      let idx = prev_ids.findIndex((r) => r == pagination_key) + 1;
      if (idx == 0) {
        idx = prev_ids.length;
        // if (!prev_ids?.length) {
        //   idx = prev_ids.length;
        // } else {
        //   if (search_from === searchFromFunction.slick_user) {
        //     idx = prev_ids.length;
        //   } else if (search_from === searchFromFunction.os_user) {
        //     return {
        //       prev_ids,
        //       to_fetch_old_ids: [],
        //       pagination_key_returning: pagination_key,
        //       feed_per_call,
        //     };
        //   } else {
        //     throw new BadRequestException('invalid request');
        //   }
        // }
      }

      feed_per_call = Math.max(feed_per_call - (prev_ids.length - idx), 0);

      to_fetch_old_ids = prev_ids.slice(idx, idx + (total_len - feed_per_call));
      prev_ids = prev_ids.slice(0, idx);
    }

    return {
      prev_ids,
      to_fetch_old_ids,
      pagination_key_returning: pagination_key,
      feed_per_call,
    };
  }

  async inAppSuggestionsPaginationHelper(
    key: string,
    pagination_key: number,
    length: number,
  ) {
    let prev_ids = await this.cacheHelperService.Lrange(key, 0, -1);
    let pagination_data = await this.paginationHandler(
      prev_ids,
      pagination_key,
      length,
    );

    return pagination_data;
  }

  async inAppSuggestionsPagination(
    jwtDecoded: jwtResponseInterface,
    suggestionsPaginationDto: SuggestionsPaginationDto,
  ) {
    let result = [];
    let key;
    let pagination_data: {
      prev_ids: any[];
      to_fetch_old_ids: any[];
      pagination_key_returning: number;
      feed_per_call: number;
    };
    let data;
    switch (suggestionsPaginationDto.type) {
      case 0:
        key = this.cacheHelperService.fof_data + jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          friendsOfFriendsLength,
        );
        data = await this.searchService.getFriendsOfFriendsUser(
          jwtDecoded.user_id,
          pagination_data.prev_ids,
        );
        result = await this.inAppSuggestionsUserObjHandler(data, 'user');
        break;
      case 1:
        key = this.cacheHelperService.from_school_data + jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          fromSchoolLength,
        );
        data = await this.searchService.getFromSchool(
          jwtDecoded.user_id,
          pagination_data.prev_ids,
        );
        result = await this.inAppSuggestionsUserObjHandler(data, 'user');
        break;
      case 2:
        key = this.cacheHelperService.from_contact_data + jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          fromContactLength,
        );
        data = await this.searchService.getFromContact(
          jwtDecoded.user_id,
          pagination_data.prev_ids,
          'on_app_id',
        );
        result = await this.inAppSuggestionsUserObjHandler(data, 'user');
        break;
      case 3:
        key =
          this.cacheHelperService.contact_to_invite_data + jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          friendsOfFriendsLength,
        );
        data = await this.searchService.getContactsToInvite(
          jwtDecoded.user_id,
          pagination_data.prev_ids,
          'number',
        );
        result = await this.inAppSuggestionsUserObjHandler(data, 'number');
        break;
      default:
        throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    if (pagination_data.to_fetch_old_ids.length) {
      await this.cacheHelperService.lpop(
        key,
        pagination_data.to_fetch_old_ids.length,
      );
    }

    if (result.length) {
      await this.cacheHelperService.Lpush(
        key,
        result.map((r) => r.user_id || r.number),
        20,
        true,
      );
    }

    return result;
  }

  async profileSuggestion(
    jwtDecoded: jwtResponseInterface,
    profileSuggestionsDto: ProfileSuggestionsDto,
  ) {
    let result = {
      max_result_without_see_all: 5,
      pagination_result: 15,
      results: [
        {
          id: 1,
          profile_pic: null,
          first_name: 'test_1',
          last_name: null,
          initials: 't',
          subtitle: 'CMS',
        },
      ],
    };

    return { result };
  }
}
