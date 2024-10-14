import {
  BadRequestException,
  Inject,
  Injectable,
  forwardRef,
} from '@nestjs/common';
import {
  CreateContactsInfoDto,
  FriendsSuggestionsListDto,
  IndividualContactDto,
  ProfileSuggestionsDto,
  SuggestionsPaginationDto,
} from './dto/create-contact_book.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { ContactBook } from './entities/contact_book.entity';
import { In, Repository } from 'typeorm';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import {
  CacheHelperService,
  eventDataListenerNameEnum,
  PowerUserEventTypes,
} from '../cache_helper/cache_helper.service';
import { getUniqueKeyForNMiliseconds } from '../utils/unique_key_for_n_seconds.util';
import { ContactBookDataType } from './enums/contact_book.enum';
import { SearchModule } from '../search/search.module';
import { SearchService } from '../search/search.service';
import { UserService } from '../user/user.service';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import { DataOptemizer } from '../contact_book_data/entities/data_optemizer.entity';
import { initialsGenerator } from '../utils/initials_generator.util';
import {
  AppConstants,
  friendsOfFriendsLength,
  fromContactLength,
  fromContactToInviteLength,
  fromSchoolLength,
  profileSuggestionSeeAllLimit,
  profileSuggestionTotalLen,
} from '../app.constants';
import { paginationHandler } from '../utils/pagination_handler.util';
import { nameFormatter } from '../utils/name_formatter.util';
import { ElasticSearchEnumValues } from '../search/enums/search.enum';
import { MainFeaturesEnum } from '../features/enums/features.enum';
import { RelationsStatusEnum } from '../relations/enums/relations.enum';
import {
  findOtherUserInterface,
  UserTile,
} from '../user/interfaces/user.interface';
import { IsEmail, isEmail } from 'class-validator';
import { randomRangeSleep } from '../utils/sleep.util';
import { UserProductRelationsService } from '../user_product_relations/user_product_relations.service';
import { redDotHeadersHandler } from '../utils/red_dot_headers_handler';
import { notificationDataHandler } from '../fcm-handler/fcm-handler.service';
import { globalLogger } from '../app.module';

export const inAppSuggestionsTitle = {
  0: ['pending friends', 'Pending Friends'],
  1: ['friends of friends', 'Friends of Friends'],
  2: ['from school', 'From School'],
  3: ['from contact', 'From Contact'],
  4: ['contacts to invite', 'Invite Friends'],
  5: ['people you may know'],
};

export const sendYapUserScreenSuggestions = {
  0: ['friends'],
  1: ['friends of friends', 'Friends of Friends'],
  2: ['from school', 'From School'],
  3: ['from contact', 'From Contact'],
  4: ['contacts'],
  5: ['people you may know'],
};

export const inviteScreenLength = 10000;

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

    @Inject(forwardRef(() => UserProductRelationsService))
    private readonly userProductRelationsService: UserProductRelationsService,
  ) {
    this.inAppSuggestionsData = null;
  }

  async upload_contacts(
    jwtDecoded: jwtResponseInterface,
    createContactsInfoDto: CreateContactsInfoDto,
  ) {
    // const fs = require('fs');
    // fs.appendFileSync('contact_Data', JSON.stringify(createContactsInfoDto));
    await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.contacts_save_event>(
      `${Math.random()}_${jwtDecoded.user_id}`,
      { contacts: createContactsInfoDto, for_user_id: jwtDecoded.user_id },
      eventDataListenerNameEnum.contacts_save_event,
      jwtDecoded.user.onboarding || !createContactsInfoDto.force
        ? new Date().getTime() + 60 * 1000 // a minute delay for sync prioritising new user
        : new Date().getTime(),
    );

    if (jwtDecoded.user.onboarding) {
      return {};
    }

    // suggestions

    // invite grades

    // we do not have grade so only sort through mutuals
    try {
      const resultData = await this.inAppSuggestions(
        jwtDecoded.user_id,
        true,
        false,
        undefined,
        50,
        false,
      );
      let result = {};

      Object.keys(resultData).map((r) => {
        if ([1, 2, 3].includes(resultData[r].page_type)) {
          if (result[r] == null) {
            result[r] = [];
          }

          result[r] = resultData[r].results;
        }
      });

      return result;
    } catch (e) {
      globalLogger.error(`suggestions error: ${e} ${JSON.stringify(e)}`, e);
      return {};
    }
  }

  async uploadContactHandler(data: { user_id: number; contact: string }) {
    let user_id = data.user_id;
    let contacts_data: CreateContactsInfoDto = JSON.parse(data.contact);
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

    await this.contactBookRepo.manager.transaction(async (qq) => {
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

      await this.searchService.bulkUpsertCreateContacts(
        user_id,
        es_data,
        contacts_data.force,
      );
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

  async inAppSuggestionsUserObjHandler(
    data: any[],
    type: 'user' | 'number',
    defaultStatus = null,
  ) {
    let result: UserTile[] = [];

    if (!data.length) {
      return [];
    }
    if (type == 'user') {
      let user_objs = await this.userService.findBulkOtherUsers(
        data.map((r) => +r.user_id),
      );

      data.map((r) => {
        if (user_objs[r.user_id]) {
          let user = user_objs[r.user_id];
          result.push({
            id: user.id,
            status: defaultStatus,
            profile_pic: user.profile_pic,
            first_name: user.first_name,
            last_name: user.last_name ?? '',
            subtitle:
              r.grade ?? `${r.mutuals ? `${r.mutuals} mutual friends` : ''}`,
            initials: initialsGenerator(user.first_name, user.last_name),
            is_crossable: false,
            gradient_num: 1,
          });
        }
      });
    } else {
      let data_dict = {};
      let numbers = await this.contactBookRepo.query(
        `
      select
        pnr.number,
        pnr.id,
        pnr.gradient_number
      from
        phone_number pnr
      where
        pnr.id In (${data.map((r, idx) => `$${idx + 1}`)})
        `,
        [...data.map((r) => r.number)],
      );
      let numbers_dict = {};

      numbers.map((r) => {
        numbers_dict[r.id] = r;
      });

      const inviteType = Math.ceil(Math.random() * 3);
      data.map((r) => {
        result.push({
          id: +r.number,
          number: numbers_dict[r.number].number,
          subtitle: r.mutuals > 0 ? `${r.mutuals} mutual friends` : null,
          invite_type: inviteType,
          gradient_num: numbers_dict[r.number].gradient_number,
          is_crossable: false,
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
    defaultStatus = null,
    from_send_yap_screen = false,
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
              await this.inAppSuggestionsUserObjHandler(
                data,
                'user',
                defaultStatus,
              );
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
            if (from_send_yap_screen) {
              result[title]['main_title_subtitle'] =
                'they will receive yap once they are on app';
            }
          }
          break;
      }
    }

    return result;
  }

  async inAppSuggestions(
    user_id: number,
    remove_ci = false,
    toCache = true,
    req?: any,
    resultsLength = 15,
    doGradeSorting = true,
    fromSuggestion = false,
    from_yap_screen = false,
  ) {
    if (req) {
      await redDotHeadersHandler(user_id, this.searchService, req);
    }
    if (from_yap_screen) {
      return this.sendYapSuggestions(
        user_id,
        req,
        resultsLength,
        doGradeSorting,
        toCache,
      );
    }
    let getAllRelationsIds = await this.searchService.getAllRelations(user_id);

    getAllRelationsIds = [...getAllRelationsIds, user_id];
    const result: {
      [key: string]: {
        is_red_dot: boolean;
        max_results: number;
        pagination_result: number;
        page_type: 0 | 1 | 2 | 3 | 4;
        type?: 'invite';
        main_title_subtitle?: string;
        results: UserTile[];
      };
    } = {};

    let [pending_friends, fof, from_school, from_contact, ci] =
      await Promise.all([
        !from_yap_screen
          ? this.searchService.getTopPendingFriends(user_id, [], resultsLength)
          : [],

        this.searchService.getFriendsOfFriendsUser(
          user_id,
          getAllRelationsIds,
          resultsLength,
        ),

        this.searchService.getFromSchool(
          user_id,
          getAllRelationsIds,
          resultsLength,
          doGradeSorting,
        ),

        this.searchService.getFromContact(
          user_id,
          getAllRelationsIds,
          'on_app_id',
          resultsLength,
        ),

        this.searchService.getContactsToInvite(
          user_id,
          getAllRelationsIds,
          'number',
          resultsLength,
        ),
      ]);

    let keys = [];
    let lists = [];
    if (toCache) {
      keys.push(this.cacheHelperService.pending_friends_data + user_id);
      lists.push(pending_friends);

      keys.push(this.cacheHelperService.fof_data + user_id);
      lists.push(fof.map((r) => r.user_id));

      keys.push(this.cacheHelperService.from_school_data + user_id);
      lists.push(from_school.map((r) => r.user_id));

      keys.push(this.cacheHelperService.from_contact_data + user_id);
      lists.push(from_contact.map((r) => r.user_id));

      keys.push(this.cacheHelperService.contact_to_invite_data + user_id);
      lists.push(ci.map((r) => r.number));

      await this.cacheHelperService.LpushBucnh(
        keys,
        lists,
        [1, 2, 3, 4, 5].map((r) => 3 * 60 * 60 * 1000),
      );
    }

    await this.inAppSuggestionsDataHandler(
      result,
      inAppSuggestionsTitle[0][inAppSuggestionsTitle[0].length - 1],
      pending_friends,
      'user',
      0,
      RelationsStatusEnum.pending,
    );

    await this.inAppSuggestionsDataHandler(
      result,
      inAppSuggestionsTitle[1][inAppSuggestionsTitle[1].length - 1],
      fof,
      'user',
      1,
    );

    await this.inAppSuggestionsDataHandler(
      result,
      inAppSuggestionsTitle[2][inAppSuggestionsTitle[2].length - 1],
      from_school,
      'user',
      2,
    );

    await this.inAppSuggestionsDataHandler(
      result,
      inAppSuggestionsTitle[3][inAppSuggestionsTitle[3].length - 1],
      from_contact,
      'user',
      3,
    );

    if (!remove_ci) {
      await this.inAppSuggestionsDataHandler(
        result,
        from_yap_screen
          ? 'contacts'
          : inAppSuggestionsTitle[4][inAppSuggestionsTitle[4].length - 1],
        ci,
        'number',
        4,
        undefined,
        from_yap_screen,
      );
    }

    let types = [];
    Object.keys(result).map((r) => {
      types.push(r);
    });

    if (types.length) {
      result[types[types.length - 1]]['continuous'] = true;
    }

    if (fromSuggestion) {
      Object.keys(result).map((r) => {
        result[r]?.results?.map((_, idx) => {
          if (result[r]?.results[idx].subtitle == '') {
            result[r].results[idx].subtitle = null;
          }
        });
      });
    }

    return result;
  }

  async sendYapSuggestions(
    user_id: number,
    req: Request,
    resultsLength = 15,
    doGradeSorting = true,
    toCache = true,
  ) {
    if (req) {
      await redDotHeadersHandler(user_id, this.searchService, req);
    }
    let getAllRelationsIds = [];

    getAllRelationsIds = [...getAllRelationsIds, user_id];
    const result: {
      [key: string]: {
        is_red_dot: boolean;
        max_results: number;
        pagination_result: number;
        page_type: 0 | 1 | 2 | 3 | 4;
        type?: 'invite';
        main_title_subtitle?: string;
        results: UserTile[];
      };
    } = {};

    let [pending_friends, fof, from_school, from_contact, ci] =
      await Promise.all([
        this.searchService.getDirectRelations(user_id, [
          RelationsStatusEnum.approved,
          RelationsStatusEnum.sent,
          RelationsStatusEnum.pending,
        ]),

        this.searchService.getFriendsOfFriendsUser(
          user_id,
          getAllRelationsIds,
          resultsLength,
        ),

        this.searchService.getFromSchool(
          user_id,
          getAllRelationsIds,
          resultsLength,
          doGradeSorting,
        ),

        this.searchService.getFromContact(
          user_id,
          getAllRelationsIds,
          'on_app_id',
          resultsLength,
        ),

        this.searchService.getContactsToInvite(
          user_id,
          getAllRelationsIds,
          'number',
          resultsLength,
        ),
      ]);

    let keys = [];
    let lists = [];
    if (toCache) {
      keys.push(
        this.cacheHelperService.pending_friends_data + 'send_yap' + user_id,
      );
      lists.push(pending_friends);

      keys.push(this.cacheHelperService.fof_data + 'send_yap' + user_id);
      lists.push(fof.map((r) => r.user_id));

      keys.push(
        this.cacheHelperService.from_school_data + 'send_yap' + user_id,
      );
      lists.push(from_school.map((r) => r.user_id));

      keys.push(
        this.cacheHelperService.from_contact_data + 'send_yap' + user_id,
      );
      lists.push(from_contact.map((r) => r.user_id));

      keys.push(
        this.cacheHelperService.contact_to_invite_data + 'send_yap' + user_id,
      );
      lists.push(ci.map((r) => r.number));

      await this.cacheHelperService.LpushBucnh(
        keys,
        lists,
        [1, 2, 3, 4, 5].map((r) => 3 * 60 * 60 * 1000),
      );
    }

    const subtitleData = await this.searchService.subtitleFillterHelper(
      user_id,
      pending_friends,
      true,
    );

    await this.inAppSuggestionsDataHandler(
      result,
      sendYapUserScreenSuggestions[0][
        sendYapUserScreenSuggestions[0].length - 1
      ],
      pending_friends.map((r) => {
        return { user_id: r, mutuals: subtitleData.result[r].mutuals };
      }),
      'user',
      0,
      RelationsStatusEnum.pending,
    );

    await this.inAppSuggestionsDataHandler(
      result,
      sendYapUserScreenSuggestions[1][
        sendYapUserScreenSuggestions[1].length - 1
      ],
      fof,
      'user',
      1,
    );

    await this.inAppSuggestionsDataHandler(
      result,
      sendYapUserScreenSuggestions[2][
        sendYapUserScreenSuggestions[2].length - 1
      ],
      from_school,
      'user',
      2,
    );

    await this.inAppSuggestionsDataHandler(
      result,
      sendYapUserScreenSuggestions[3][
        sendYapUserScreenSuggestions[3].length - 1
      ],
      from_contact,
      'user',
      3,
    );

    await this.inAppSuggestionsDataHandler(
      result,
      sendYapUserScreenSuggestions[4][
        sendYapUserScreenSuggestions[4].length - 1
      ],
      ci,
      'number',
      4,
      undefined,
      true,
    );

    let types = [];
    Object.keys(result).map((r) => {
      types.push(r);
    });

    if (types.length) {
      result[types[types.length - 1]]['continuous'] = true;
    }

    if (true) {
      Object.keys(result).map((r) => {
        result[r]?.results?.map((_, idx) => {
          if (result[r]?.results[idx].subtitle == '') {
            result[r].results[idx].subtitle = null;
          }
        });
      });
    }

    return result;
  }

  tokenToName(tokenData: { [id: number]: string }, token: number | BigInt) {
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

  async bunchNumberIdDetailsFormatted(
    number_ids: number[],
    user_id: number,
    getGradientAndRawNumber = false,
  ) {
    let final_result: {
      [id: number]: {
        name: string;
        ci_id: number;
        gradient_num?: number;
        raw_number?: number;
        country_code?: string;
      };
    } = {};
    if (!number_ids.length) {
      return final_result;
    }
    const numberDetails = await this.numberIdUserIdToContactDetails(
      number_ids,
      user_id,
      getGradientAndRawNumber,
    );

    let total_set = new Set();

    Object.keys(numberDetails).forEach((r) => {
      (numberDetails[+r].name || 'Yap user')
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
        country_code: numberDetails[+r].country_code,
        gradient_num: numberDetails[+r].gradient_num,
        raw_number: numberDetails[+r].raw_number,
        name: this.tokenToName(tokensToDataDict, numberDetails[+r].name),
      };
    });

    Object.keys(final_result).map((r) => {
      final_result[+r].ci_id = +final_result[+r].ci_id;
      final_result[+r].gradient_num = +final_result[+r].gradient_num;
      final_result[+r].raw_number = +final_result[+r].raw_number;
    });

    return final_result;
  }

  async numberIdUserIdToContactDetails(
    number_ids: number[],
    user_id: number,
    getGradientAndRawNumber = false,
  ) {
    let promises = [];
    number_ids.map((r) => {
      promises.push(
        this.cacheHelperService.hgetAll(
          this.cacheHelperService.contact_details + r + user_id,
        ),
      );
    });

    const redisResult = await Promise.all(promises);

    const finalResultDict: {
      [id: number]: {
        name: number | BigInt;
        ci_id: number;
        gradient_num?: number;
        raw_number?: number;
        country_code?: string;
      };
    } = {};

    let to_fetch_from_db = [];
    redisResult.map((r, idx) => {
      if (
        r &&
        Object.keys(r).length &&
        (getGradientAndRawNumber ? r['raw_number'] != null : true)
      ) {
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
          phone_number: true,
        },
        select: {
          id: true,
          phone_number_id: true,
          data: true,
          phone_number: {
            id: true,
            gradient_number: true,
            number: true,
            country_code: true,
          },
        },
      });
      contacts.map((r) => {
        const row = r.data.find(
          (r) => r.order == 0 && r.type == ContactBookDataType.name,
        );
        if (row) {
          finalResultDict[r.phone_number_id] = {
            name: row.data || BigInt(row.big_data),
            ci_id: r.id,
            gradient_num: r.phone_number.gradient_number,
            raw_number: r.phone_number.number,
            country_code: r.phone_number.country_code,
          };
        }
      });

      promises = [];

      to_fetch_from_db.map((r) => {
        if (finalResultDict[r]) {
          promises.push(
            this.cacheHelperService.hset(
              this.cacheHelperService.contact_details + r + user_id,
              finalResultDict[r],
              12 * 60 * 60,
            ),
          );
        }
      });

      await Promise.all(promises);
    }

    return finalResultDict;
  }

  async inAppSuggestionsPaginationHelper(
    key: string,
    pagination_key: number,
    length: number,
  ) {
    let prev_ids = await this.cacheHelperService.Lrange(key, 0, -1);
    let pagination_data = paginationHandler(prev_ids, pagination_key, length);

    return pagination_data;
  }

  async inAppSuggestionsPagination(
    jwtDecoded: jwtResponseInterface,
    suggestionsPaginationDto: SuggestionsPaginationDto,
    req: any,
    fromSuggestion = false,
  ) {
    if (req) {
      await redDotHeadersHandler(jwtDecoded.user_id, this.searchService, req);
    }
    const { from_send_yap_screen, pagination_key, type } =
      suggestionsPaginationDto;
    if (from_send_yap_screen) {
      return this.sendYapUserScreenSuggestionsPagination(
        jwtDecoded,
        suggestionsPaginationDto,
        req,
        false,
      );
    }
    const allRelations = await this.searchService.getAllRelations(
      jwtDecoded.user_id,
    );
    let result = [];
    let key;
    let pagination_data: {
      prev_ids: any[];
      to_fetch_old_ids: any[];
      pagination_key_returning: number;
      feed_per_call: number;
      prev_idx_dict: {};
    };
    let data;
    switch (suggestionsPaginationDto.type) {
      case 0:
        key = this.cacheHelperService.pending_friends_data + jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          friendsOfFriendsLength,
        );
        data = await this.searchService.getDirectRelations(
          jwtDecoded.user_id,
          [RelationsStatusEnum.pending],
          [...pagination_data.prev_ids, ...allRelations],
        );
        result = await this.inAppSuggestionsUserObjHandler(
          data,
          'user',
          RelationsStatusEnum.pending,
        );
        break;
      case 1:
        key = this.cacheHelperService.fof_data + jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          friendsOfFriendsLength,
        );
        data = await this.searchService.getFriendsOfFriendsUser(
          jwtDecoded.user_id,
          [...pagination_data.prev_ids, ...allRelations],
        );
        result = await this.inAppSuggestionsUserObjHandler(data, 'user');
        break;
      case 2:
        key = this.cacheHelperService.from_school_data + jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          fromSchoolLength,
        );
        data = await this.searchService.getFromSchool(jwtDecoded.user_id, [
          ...pagination_data.prev_ids,
          ...allRelations,
        ]);
        result = await this.inAppSuggestionsUserObjHandler(data, 'user');
        break;
      case 3:
        key = this.cacheHelperService.from_contact_data + jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          fromContactLength,
        );
        data = await this.searchService.getFromContact(
          jwtDecoded.user_id,
          [...pagination_data.prev_ids, ...allRelations],
          'on_app_id',
        );
        result = await this.inAppSuggestionsUserObjHandler(data, 'user');
        break;
      case 4:
        key =
          this.cacheHelperService.contact_to_invite_data + jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          friendsOfFriendsLength,
        );
        data = await this.searchService.getContactsToInvite(
          jwtDecoded.user_id,
          [...pagination_data.prev_ids.map((r) => +r), ...allRelations],
          'number',
        );
        result = await this.inAppSuggestionsUserObjHandler(data, 'number');
        break;
      default:
        throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    const new_ids = [];
    result.map((r) => {
      if (!pagination_data.prev_idx_dict[r.user_id || r.id]) {
        new_ids.push(r.user_id || r.id);
      }
    });

    if (new_ids.length) {
      await this.cacheHelperService.Lpush(key, new_ids, 120, true);
    }

    if (fromSuggestion) {
      result?.map((_, idx) => {
        if (result?.[idx]?.subtitle == '') {
          result[idx].subtitle = null;
        }
      });
    }

    return result;
  }

  async sendYapUserScreenSuggestionsPagination(
    jwtDecoded: jwtResponseInterface,
    suggestionsPaginationDto: SuggestionsPaginationDto,
    req: any,
    fromSuggestion = false,
  ) {
    if (req) {
      await redDotHeadersHandler(jwtDecoded.user_id, this.searchService, req);
    }
    const allRelations = [];
    let result = [];
    let key;
    let pagination_data: {
      prev_ids: any[];
      to_fetch_old_ids: any[];
      pagination_key_returning: number;
      feed_per_call: number;
      prev_idx_dict: {};
    };
    let data;
    switch (suggestionsPaginationDto.type) {
      case 0:
        key =
          this.cacheHelperService.pending_friends_data +
          'send_yap' +
          jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          friendsOfFriendsLength,
        );
        data = await this.searchService.getDirectRelations(
          jwtDecoded.user_id,
          [
            RelationsStatusEnum.approved,
            RelationsStatusEnum.sent,
            RelationsStatusEnum.pending,
          ],
          [...pagination_data.prev_ids, ...allRelations],
        );
        result = await this.inAppSuggestionsUserObjHandler(
          data,
          'user',
          RelationsStatusEnum.pending,
        );
        break;
      case 1:
        key =
          this.cacheHelperService.fof_data + 'send_yap' + jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          friendsOfFriendsLength,
        );
        data = await this.searchService.getFriendsOfFriendsUser(
          jwtDecoded.user_id,
          [...pagination_data.prev_ids, ...allRelations],
        );
        result = await this.inAppSuggestionsUserObjHandler(data, 'user');
        break;
      case 2:
        key =
          this.cacheHelperService.from_school_data +
          'send_yap' +
          jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          fromSchoolLength,
        );
        data = await this.searchService.getFromSchool(jwtDecoded.user_id, [
          ...pagination_data.prev_ids,
          ...allRelations,
        ]);
        result = await this.inAppSuggestionsUserObjHandler(data, 'user');
        break;
      case 3:
        key =
          this.cacheHelperService.from_contact_data +
          'send_yap' +
          jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          fromContactLength,
        );
        data = await this.searchService.getFromContact(
          jwtDecoded.user_id,
          [...pagination_data.prev_ids, ...allRelations],
          'on_app_id',
        );
        result = await this.inAppSuggestionsUserObjHandler(data, 'user');
        break;
      case 4:
        key =
          this.cacheHelperService.contact_to_invite_data +
          'send_yap' +
          jwtDecoded.user_id;
        pagination_data = await this.inAppSuggestionsPaginationHelper(
          key,
          suggestionsPaginationDto.pagination_key,
          friendsOfFriendsLength,
        );
        data = await this.searchService.getContactsToInvite(
          jwtDecoded.user_id,
          [...pagination_data.prev_ids.map((r) => +r), ...allRelations],
          'number',
        );
        result = await this.inAppSuggestionsUserObjHandler(data, 'number');
        break;
      default:
        throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    const new_ids = [];
    result.map((r) => {
      if (!pagination_data.prev_idx_dict[r.user_id || r.id]) {
        new_ids.push(r.user_id || r.id);
      }
    });

    if (new_ids.length) {
      await this.cacheHelperService.Lpush(key, new_ids, 120, true);
    }

    if (fromSuggestion) {
      result?.map((_, idx) => {
        if (result?.[idx]?.subtitle == '') {
          result[idx].subtitle = null;
        }
      });
    }

    return result;
  }

  // give high chances to users in u2u for my profile or just friends of friends

  async profileSuggestionSelfUse(
    user_id: number,
    exclude_user_list: number[],
    paginationResult = 15,
  ) {
    const allRelations = await this.searchService.getAllRelations(
      user_id,
      true,
    );

    exclude_user_list = [...allRelations, ...exclude_user_list];

    const [u2uUsers, userFromGradeDesc, contactsOnApp] = await Promise.all([
      this.contactBookRepo.query(
        `
        select
          u2u.to_pn_id as pn_id,
          SUM(u2u.score) as score,
          um.id as user_id
        from
          user2_user_data u2u
          left join user_master um on um.phone_number_id=u2u.to_pn_id
        where
          u2u.user_1_id = $1
          and u2u.inactive is not true
        group by
          u2u.to_pn_id,um.id
        `,
        [user_id],
      ),
      this.searchService.getUserGradeDesc(user_id, exclude_user_list),
      this.searchService.getRandomContactsUser(
        user_id,
        'onApp',
        1000,
        exclude_user_list,
      ),
    ]);

    // friends of friends
    return await this.searchService.getSelfUserProfilRecommendationAlgo(
      user_id,
      u2uUsers,
      // as of now putting all relations
      allRelations,
      userFromGradeDesc,
      contactsOnApp.map((r) => r.on_app_id),
      exclude_user_list,
      paginationResult,
    );
  }
  async profileSuggestion(
    self_user_id: number,
    profileSuggestionsDto: ProfileSuggestionsDto,
    only_users = false,
  ) {
    const { pagination_key, other_user_id } = profileSuggestionsDto;
    const key =
      this.cacheHelperService.profileScreenSuggestionPagination +
      self_user_id +
      other_user_id;
    const keyNumber =
      this.cacheHelperService.profileScreenSuggestionNumberPagination +
      self_user_id +
      other_user_id;

    // other user id context

    let result: {
      max_results: number;
      not_showing_until?: number;
      pagination_result: number;
      results: UserTile[];
    } = {
      max_results: profileSuggestionSeeAllLimit,
      pagination_result: profileSuggestionTotalLen,
      results: [],
    };

    const hideUntil = await this.cacheHelperService.redisFetch(
      this.cacheHelperService.hideProfileSuggestions + self_user_id + 1,
    );
    if (hideUntil) {
      result.not_showing_until = +hideUntil;
      return result;
    }
    const paginationResult = await this.cacheHelperService.Lrange(key, 0, -1);
    const paginationResultNumber = await this.cacheHelperService.Lrange(
      keyNumber,
      0,
      -1,
    );

    const { prev_ids, prev_idx_dict } = paginationHandler(
      paginationResult,
      pagination_key,
      profileSuggestionTotalLen,
    );
    const { prev_ids: prev_ids_number, prev_idx_dict: prev_idx_dict_number } =
      paginationHandler(
        paginationResultNumber,
        pagination_key,
        profileSuggestionTotalLen,
      );

    // if non then our own recommendation should be showedx
    const [selfSearchResult, searchResult] = await Promise.all([
      self_user_id == other_user_id
        ? this.profileSuggestionSelfUse(
            self_user_id,
            [...prev_ids, self_user_id],
            15,
          )
        : [],

      this.searchService.profileSuggestion(
        self_user_id,
        other_user_id,
        [...prev_ids.map((r) => +r), self_user_id],
        [...prev_ids_number.map((r) => +r), self_user_id],
        profileSuggestionTotalLen,
      ),
    ]);

    const hasData =
      selfSearchResult.length ||
      searchResult.user_ids.length ||
      searchResult.distinct_number_ids.length;

    if (!hasData) {
      return result;
    }

    const allUserIds = [
      ...selfSearchResult,
      ...(searchResult.user_ids as number[]),
    ];

    // @ts-ignore
    let bulkUserData: { [key: number]: findOtherUserInterface } = {};
    if (allUserIds.length) {
      bulkUserData = await this.userService.findBulkOtherUsers(
        allUserIds,
        false,
      );
    }

    let numberIdToDataDict: {
      [id: number]: {
        name: string;
        ci_id: number;
        gradient_num?: number;
        raw_number?: number;
        country_code?: string;
      };
    } = {};

    if (searchResult.distinct_number_ids.length) {
      const bulkNumberData = await this.bunchNumberIdDetailsFormatted(
        searchResult.distinct_number_ids,
        self_user_id,
        true,
      );
      numberIdToDataDict = bulkNumberData;
    }

    const new_ids = [];
    const new_number_ids = [];
    allUserIds.map((r) => {
      if (bulkUserData[r]) {
        result.results.push({
          id: r,
          gradient_num: bulkUserData[+r].gradient_num,
          initials: initialsGenerator(
            bulkUserData[r].first_name,
            bulkUserData[r].last_name,
          ),
          is_crossable: true,
          title: nameFormatter(
            bulkUserData[r].first_name,
            bulkUserData[r].last_name,
          ),
          profile_pic: bulkUserData[r].profile_pic,
          subtitle: bulkUserData[r].curr_pol.institution.name,
          is_tick: null,
        });
      }

      if (bulkUserData[r] != null && !prev_idx_dict[r]) {
        new_ids.push(r);
      }
    });
    if (!only_users) {
      (searchResult.distinct_number_ids as number[]).map((r) => {
        if (numberIdToDataDict[r]) {
          result.results.push({
            id: r,
            number: numberIdToDataDict[r].raw_number.toString(),
            gradient_num: numberIdToDataDict[r].gradient_num,
            initials: initialsGenerator(null, null, numberIdToDataDict[r].name),
            is_crossable: true,
            title: numberIdToDataDict[r].name,
            profile_pic: null,
            subtitle: null,
            is_tick: null,
          });

          if (!prev_idx_dict_number[r]) {
            new_number_ids.push(r);
          }
        }
      });
    }

    // if (result.results.length < profileSuggestionTotalLen) {
    //   result.results.push({
    //     id: 1,
    //     initials: 'ab',
    //     title: 'abccc',
    //     gradient_num: Math.floor(Math.random() * 2),
    //     number: '1231231',
    //     is_crossable: false,
    //     is_tick: false,
    //     subtitle: null,
    //   });

    if (!pagination_key) {
      await this.cacheHelperService.keyDelete(key);
      await this.cacheHelperService.keyDelete(keyNumber);
    }

    if (new_ids.length) {
      await this.cacheHelperService.Lpush(
        key,
        new_ids,
        AppConstants.paginationTtl,
        true,
      );
    }
    if (new_number_ids.length) {
      await this.cacheHelperService.Lpush(
        keyNumber,
        new_number_ids,
        AppConstants.paginationTtl,
        true,
      );
    }

    // console.log(result.results);

    return result;
  }

  async bunchPhoneNumberData(number_id: number[]) {
    if (number_id.length == 0) {
      return {};
    }
    const numberData = await this.contactBookRepo.query(
      `
      select
        pn.id,pn.number,pn.country_code
      from
        phone_number pn
      where
        pn.id In (${number_id.map((r, idx) => `$${idx + 1}`)})
      `,
      number_id,
    );

    const numberDataDict = {};

    numberData.map((r) => {
      numberDataDict[r.id] = r.number;
    });

    return numberDataDict;
  }

  async getInviteSuggestion(user_id: number, pagination_key: number) {
    const key = this.cacheHelperService.invitesPagination + user_id;
    const paginationResult = await this.cacheHelperService.Lrange(key, 0, -1);

    const result: {
      total_result: number;
      results: {
        id?: number;
        number?: number;
        invite_type?: number;
      }[];
    } = { total_result: inviteScreenLength, results: [] };

    const { prev_ids, prev_idx_dict } = paginationHandler(
      paginationResult,
      pagination_key,
      inviteScreenLength,
    );

    const inviteResult = await this.searchService.fetchInvites(
      user_id,
      prev_ids,
      inviteScreenLength,
    );

    if (!inviteResult.length) {
      return result;
    }

    if (!paginationResult) {
      await this.cacheHelperService.keyDelete(key);
    }
    const new_ids = [];

    const numberDataDict = await this.bunchPhoneNumberData(
      inviteResult.map((r) => r.number),
    );

    inviteResult.map((r) => {
      if (!prev_idx_dict[r.number] && numberDataDict[r.number])
        new_ids.push(r.number);

      if (numberDataDict[r.number]) {
        result.results.push({
          id: r.number,
          number: numberDataDict[r.number],
          invite_type: Math.floor(Math.random() * 3) + 1,
        });
      }
    });

    await this.cacheHelperService.Lpush(
      key,
      new_ids,
      AppConstants.paginationTtl,
      true,
    );

    return result;
  }

  async hasShared(
    user_id: number,
    whichProductToAlot?: 'reveal' | 'questions',
  ) {
    let toReturn = {};
    await this.contactBookRepo.manager.transaction(async (qq) => {
      const key =
        whichProductToAlot == 'reveal'
          ? 'share_count_inbox_by'
          : 'share_count_question_by';
      await this.userService.updatePersonalData([user_id], [{ [key]: 1 }], qq);

      toReturn = await this.alotInviteProduct(
        whichProductToAlot,
        qq,
        user_id,
        new Date().getTime() + 20 * 1000,
      );
    });

    return toReturn;
  }

  async invite(
    user_id: number,
    num_id: number,
    whichProductToAlot?: 'reveal' | 'questions',
  ) {
    let toReturn = null;
    await this.contactBookRepo.manager.transaction(async (qq) => {
      let responseData;
      const result = await qq.query(
        `
      UPDATE
        contact_book
      set
        invite_time = now()
      where
        contact_book.user_id = $1
        and contact_book.phone_number_id = $2
        and invite_time is null
        RETURNING contact_book.phone_number_id
        `,
        [user_id, num_id],
      );
      if (result[0][0]?.phone_number_id || true) {
        responseData = (
          await qq.query(
            `
       WITH
  updt AS (
    UPDATE user_master
    SET invite_count = COALESCE(invite_count, 0) + 1
    WHERE id = $1
    RETURNING 
      invite_count,
      gender,
      (SELECT pol.grade_status
       FROM phase_of_life pol
       WHERE pol.id = user_master.curr_pol_id) AS grade,
      (SELECT pol.institution_id
       FROM phase_of_life pol
       WHERE pol.id = user_master.curr_pol_id) AS institution_id,
      user_master.phone_number_id
  ),
  updt_pn AS (
    UPDATE phone_number
    SET invite_count = COALESCE(invite_count, 0) + 1
    WHERE id = $2
    RETURNING id
  ),
  updt_pn_invite_data AS (
    INSERT INTO phone_invite_data (invite_from_data, institution_id, phone_number_id)
    VALUES (
      jsonb_build_object(
        (SELECT grade FROM updt),
        jsonb_build_object(
          (SELECT gender FROM updt),
          COALESCE(
            (SELECT (phone_invite_data.invite_from_data -> (select grade::text from updt) ->> (select gender from updt))::int
             FROM phone_invite_data
             WHERE institution_id = (select institution_id from updt)
               AND phone_number_id = $2),
            0
          ) + 1
        )
      ),
      (SELECT institution_id FROM updt),
      $2
    )
    ON CONFLICT (institution_id, phone_number_id)
    DO UPDATE SET
      invite_from_data = jsonb_set(
        phone_invite_data.invite_from_data,
        ARRAY[(SELECT grade::text FROM updt)],
        jsonb_set(
        COALESCE(phone_invite_data.invite_from_data->(SELECT grade::text FROM updt), '{}'::jsonb),
        ARRAY[(SELECT gender::text FROM updt)],
          to_jsonb(COALESCE(
            (phone_invite_data.invite_from_data -> (select grade::text from updt)::text ->> (select gender from updt)::text)::int,
            0
          ) + 1)
        )
      )
  )
SELECT *
FROM updt;

          `,
            [user_id, num_id],
          )
        )[0];
        await this.userService.updatePersonalData(
          [user_id],
          [{ invite_count_by: 1 }],
          qq,
          true,
        );
        await this.searchService.updateArray(
          num_id,
          [user_id],
          'invited_users',
          ElasticSearchEnumValues.ci_idx,
          10,
          true,
        );
        if (responseData) {
          if (responseData.invite_count == 3) {
            await qq.query(
              `
           UPDATE
            activity
          set
            hint_revealed = null
          where
            activity.id In (
              select
                DISTINCT ao.activity_id
              from
                activities_options ao
              where
                ao.user_id = $1
                and ao.selected
            )
            and activity.invite_revealed
            and activity.has_not_seen is true
              `,
              [user_id],
            );
            toReturn = await this.alotInviteProduct(
              whichProductToAlot,
              qq,
              user_id,
            );
          }
          await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.power_user_event>(
            `power_event_${Math.random()}_${user_id}${num_id}`,
            {
              event_type: PowerUserEventTypes.invite_done,
              for_number_id: responseData.phone_number_id,
              invited_number_id: num_id,
            },
            eventDataListenerNameEnum.power_user_event,
          );
        }
      }
    });

    return toReturn;
  }

  async alotInviteProduct(
    whichProductToAlot: 'reveal' | 'questions',
    manager: any,
    user_id: number,
    score?: number,
  ) {
    if (whichProductToAlot == 'reveal') {
      const data = await this.userProductRelationsService.alotProducts(
        13,
        user_id,
        undefined,
        undefined,
        undefined,
        manager,
      );

      const notifData = notificationDataHandler.oneRevealUnlocked();
      await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
        `notif_${Math.random()}_${user_id}`,
        {
          body: notifData.body,
          title: notifData.title,
          bypass_last_notification_send_duration: true,
          notification_type: 'invite_unlock',
          notification_data: JSON.stringify({
            type: 'invite_unlock',
            s_p: 'homeScreen10',
          }),
          retries: 10,
          sendDuringGoldenTime: undefined,
          user_id: user_id,
        },
        eventDataListenerNameEnum.notification_event,
        score,
      );

      return data;
    } else {
      await this.userService.updatePersonalData(
        [user_id],
        [{ next_poll_time: null }],
        manager,
      );
      const notifData = notificationDataHandler.nextSetOfPollsUnlocked();
      await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
        `notif_${Math.random()}_${user_id}`,
        {
          body: notifData.body,
          title: notifData.title,
          bypass_last_notification_send_duration: true,
          notification_type: 'invite_unlock',
          notification_data: JSON.stringify({
            type: 'invite_unlock',
            s_p: 'homeScreen2',
          }),
          retries: 10,
          sendDuringGoldenTime: undefined,
          user_id: user_id,
        },
        eventDataListenerNameEnum.notification_event,
        score,
      );
    }
  }

  async inviteScreenData(user_id: number) {
    const searchResult = await this.searchService.alreadyInvitedContacts(
      user_id,
    );

    const numberDataDict = await this.bunchPhoneNumberData(searchResult);

    const result = {
      page_title: 'invite Friends',
      total_invites: 5,
      title1: 'yap works',
      title_1_final_page: 'your friends have ',
      title2: 'better with friends',
      title_2_final_page: 'been invited.',
      final_page_btn_txt: 'continue', // change acc to from screen requested
      share_text: 'hey checkout this app!',
      subtitle: 'invite 5 friends',
      profile_pic_empty_state_text: 'no friends invited yet',
      search_text: 'search friends',
      results: [],
    };

    searchResult.map((r) => {
      if (numberDataDict[r]) {
        result.results.push(numberDataDict[r]);
      }
    });

    return result;
  }

  async hideProfileSuggestions(userId: number) {
    const untilMilis = (Math.random() * (2 * 60) + 30) * 60 * 10000;
    const now = new Date();
    const until = new Date(now.getTime() + untilMilis);
    await this.cacheHelperService.redisAdd(
      this.cacheHelperService.hideProfileSuggestions + userId,
      until.getTime().toString(),
      until.getTime(),
    );

    return { time: until.getTime().toString() };
  }

  async getProductSuggestedUsers(
    jwtDecoded: jwtResponseInterface,
    pagination_key: number,
    type: MainFeaturesEnum,
    query: string,
  ) {
    let result: {
      max_results: number;
      not_showing_until?: number;
      pagination_result: number;
      results: UserTile[];
    } = {
      max_results: profileSuggestionSeeAllLimit,
      pagination_result: profileSuggestionTotalLen,
      results: [],
    };

    if (!query) {
      return await this.profileSuggestion(jwtDecoded.user_id, {
        other_user_id: jwtDecoded.user_id,
        pagination_key: pagination_key,
      });
    }

    const data = await this.searchService.userSearch(
      jwtDecoded,
      query ?? '',
      '1',
      pagination_key,
    );

    Object.keys(data).map((r) => {
      data[r].result.map((obj) => {
        result.results.push(obj);
      });
    });

    return result;
  }

  async friendsList(
    self_user_id: number,
    friendsSuggestionsListDto: FriendsSuggestionsListDto,
  ) {
    const friendsListTotalLength = 2;
    const { pagination_key, user_id } = friendsSuggestionsListDto;

    const key =
      this.cacheHelperService.friendsListPaginationKey + self_user_id + user_id;

    const prevIds = await this.cacheHelperService.Lrange(key, 0, -1);

    const { feed_per_call, prev_ids } = paginationHandler(
      prevIds,
      pagination_key,
      friendsListTotalLength,
    );

    const finalResult: {
      total_result: number;
      results: UserTile[];
    } = {
      results: [],
      total_result: friendsListTotalLength,
    };

    const allRelations = await this.searchService.getDirectRelations(
      user_id,
      [RelationsStatusEnum.approved],
      prev_ids,
      'desc',
      350,
    );

    const { result, sortedKeys, userDetails } =
      await this.searchService.subtitleFillterHelper(
        self_user_id,
        allRelations,
      );

    // my relation with them
    const myRelation =
      self_user_id != user_id
        ? await this.searchService.getRelationStatus(
            self_user_id,
            Object.keys(result).map((r) => +r),
          )
        : {};

    sortedKeys.splice(0, friendsListTotalLength).map((r) => {
      if (userDetails[+r]?.id) {
        const details = userDetails[+r];
        finalResult.results.push({
          id: details.id,
          gradient_num: details.gradient_num,
          is_crossable: false,
          subtitle: (result[+r].mutuals ??
            result[+r].gradeText ??
            result[+r].instiText) as string,
          first_name: details.first_name,
          initials: initialsGenerator(details.first_name, details.last_name),
          last_name: details.last_name,
          profile_pic: details.profile_pic,
          status:
            self_user_id == user_id
              ? RelationsStatusEnum.approved
              : myRelation[+r],
          title: nameFormatter(details.first_name, details.last_name),
        });
      }
    });

    let newListids = [];
    finalResult.results.map((r) => {
      newListids.push(r.id);
    });

    if (!pagination_key) await this.cacheHelperService.keyDelete(key);

    if (newListids.length) {
      await this.cacheHelperService.Lpush(key, newListids, 600, true);
    }

    return finalResult;
  }
}
