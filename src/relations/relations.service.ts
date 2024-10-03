import {
  BadRequestException,
  Inject,
  Injectable,
  forwardRef,
} from '@nestjs/common';
import { InjectRedis } from '@liaoliaots/nestjs-redis';
import { InjectRepository } from '@nestjs/typeorm';
import { Relation } from './entities/relation.entity';
import { Repository } from 'typeorm';
import {
  RelationActionTypeEnum,
  RelationsStatusEnum,
} from './enums/relations.enum';
import { SearchModule } from '../search/search.module';
import { SearchService } from '../search/search.service';
import { ElasticSearchEnumValues } from '../search/enums/search.enum';
import {
  CacheHelperService,
  eventDataListenerNameEnum,
  U2uEventsTypes,
} from '../cache_helper/cache_helper.service';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import { UserService } from '../user/user.service';
import { paginationHandler } from '../utils/pagination_handler.util';
import { UserTile } from '../user/interfaces/user.interface';
import { initialsGenerator } from '../utils/initials_generator.util';
import { notificationDataHandler } from '../fcm-handler/fcm-handler.service';
import { globalLogger } from '../app.module';
import { LinkshorteningMessagingServiceDomainAssociationContextImpl } from 'twilio/lib/rest/messaging/v1/linkshorteningMessagingServiceDomainAssociation';

@Injectable()
export class RelationsService {
  constructor(
    @InjectRepository(Relation)
    private readonly relationsRepo: Repository<Relation>,

    @Inject(forwardRef(() => SearchService))
    private readonly searchService: SearchService,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,

    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,
  ) {}

  relationQueryHandler(action: RelationActionTypeEnum) {
    let obj: {
      status_1?: RelationsStatusEnum;
      status_2?: RelationsStatusEnum;
      type?: 'insert' | 'delete';
    } = {};
    switch (action) {
      case RelationActionTypeEnum.sent_req:
        obj['status_1'] = RelationsStatusEnum.sent;
        obj['status_2'] = RelationsStatusEnum.pending;
        obj['type'] = 'insert';
        break;
      case RelationActionTypeEnum.unsend_req:
        obj['status_1'] = RelationsStatusEnum.sent;
        obj['status_2'] = RelationsStatusEnum.pending;
        obj['type'] = 'delete';
        break;
      case RelationActionTypeEnum.approve:
        obj['status_1'] = RelationsStatusEnum.approved;
        obj['status_2'] = RelationsStatusEnum.approved;
        obj['type'] = 'insert';
        break;
      case RelationActionTypeEnum.block:
        obj['status_1'] = RelationsStatusEnum.has_blocked;
        obj['status_2'] = RelationsStatusEnum.got_blocked;
        obj['type'] = 'insert';
        break;
      case RelationActionTypeEnum.unblock:
        obj['status_1'] = RelationsStatusEnum.has_blocked;
        obj['status_2'] = RelationsStatusEnum.got_blocked;
        obj['type'] = 'delete';
        break;
      case RelationActionTypeEnum.unfriend_req:
        obj['status_1'] = RelationsStatusEnum.approved;
        obj['status_2'] = RelationsStatusEnum.approved;
        obj['type'] = 'delete';
        break;
      case RelationActionTypeEnum.hide:
        obj['status_1'] = RelationsStatusEnum.hid;
        obj['status_2'] = RelationsStatusEnum.was_hidden;
        obj['type'] = 'insert';
        break;
      case RelationActionTypeEnum.unhide:
        obj['status_1'] = RelationsStatusEnum.hid;
        obj['status_2'] = RelationsStatusEnum.was_hidden;
        obj['type'] = 'delete';
        break;
    }

    return obj;
  }

  async insertRelationHandler(
    self_user_id: number,
    friend_id: number,
    action_plan: {
      status_1?: RelationsStatusEnum;
      status_2?: RelationsStatusEnum;
      type?: 'insert' | 'delete';
    },
  ) {
    return await this.relationsRepo.manager.transaction(async (qq) => {
      let response = await qq.query(
        `with old_status as (
              select
                rr.user_1_id,
                rr.user_2_id,
                rr.status as old_st
              from
                relation rr
              where
                rr.user_1_id In ($1, $2)
                and rr.user_2_id In($1, $2)
        ),
u1 as (
  INSERT INTO
    relation(user_1_id, user_2_id, status)
  VALUES
    ($1, $2, CASE WHEN $3='approved'::relations_status_enum THEN 'sent'::relations_status_enum ELSE $3 END) ON CONFLICT (user_1_id, user_2_id)
  DO
  UPDATE
  SET
    status = (
      CASE
        WHEN $3 = 'sent' ::relations_status_enum THEN CASE
          WHEN relation.status = 'pending' THEN 'approved' ::relations_status_enum
          else relation.status
        END
        WHEN $3 = 'has_blocked' ::relations_status_enum THEN CASE
          WHEN relation.status = 'got_blocked' ::relations_status_enum THEN relation.status
          else $3
        END
        WHEN $3 = 'approved' ::relations_status_enum THEN CASE
          WHEN relation.status = 'pending' ::relations_status_enum THEN $3
          ELSE relation.status
        END
        ELSE relation.status
      END
    ) RETURNING status
),
u2 as (
  INSERT INTO
    relation(user_1_id, user_2_id, status)
  VALUES
    ($2, $1, CASE WHEN $4='approved'::relations_status_enum THEN 'pending'::relations_status_enum ELSE $4 END) ON CONFLICT (user_1_id, user_2_id)
  DO
  UPDATE
  SET
    status = (
      CASE
        WHEN (
          select
            *
          from
            u1
        ) = $3 THEN $4
        ELSE CASE WHEN (
          select
            *
          from
            u1
        ) = 'approved' THEN 'approved' ELSE relation.status END
      END
    ) RETURNING status as oppo_status
)
select
*
from
u1,old_status,u2;`,
        [self_user_id, friend_id, action_plan.status_1, action_plan.status_2],
      );

      if (response.length < 2) {
        if (response.findIndex((r) => r.user_1_id == self_user_id) == -1) {
          response.push({
            status:
              action_plan.status_1 == RelationsStatusEnum.approved
                ? RelationsStatusEnum.sent
                : action_plan.status_1,
            user_1_id: self_user_id,
            user_2_id: friend_id,
            old_st: null,
            oppo_status:
              action_plan.status_2 == RelationsStatusEnum.approved
                ? RelationsStatusEnum.pending
                : action_plan.status_2,
          });
        }
        if (response.findIndex((r) => r.user_1_id == friend_id) == -1) {
          response.push({
            status:
              action_plan.status_2 == RelationsStatusEnum.approved
                ? RelationsStatusEnum.pending
                : action_plan.status_2,
            user_2_id: self_user_id,
            user_1_id: friend_id,
            old_st: null,
            oppo_status:
              action_plan.status_1 == RelationsStatusEnum.approved
                ? RelationsStatusEnum.sent
                : action_plan.status_1,
          });
        }
        [self_user_id, friend_id].map((us) => {});
      }

      let result = {};
      response.map((r) => {
        result[r.user_1_id] = r.old_st;
      });

      // if (result[self_user_id]) {
      //   if (result[self_user_id] != response[0].status) {
      //     await this.searchService.updateFriendStatus(
      //       self_user_id,
      //       friend_id,
      //       response[0].status,
      //     );
      //   }
      // } else {
      //   await this.searchService.addOrUpsertElementToFriendsArray(
      //     self_user_id.toString(),
      //     [
      //       {
      //         friend_id: friend_id,
      //         status: response[0].status,
      //         last_updt_time: new Date().getTime(),
      //       },
      //     ],
      //     5,
      //   );
      // }
      await this.searchService.addOrUpsertElementToFriendsArray(
        self_user_id.toString(),
        [
          {
            friend_id: friend_id?.toString(),
            status: response[0].status,
            last_updt_time: new Date().getTime(),
          },
        ],
        5,
      );

      // user_2
      // adjust retries
      try {
        // if (result[friend_id]) {
        //   if (result[friend_id] != response[0].oppo_status) {
        //     await this.searchService.updateFriendStatus(
        //       friend_id,
        //       self_user_id,
        //       response[0].oppo_status,
        //     );
        //   }
        // } else {
        //   await this.searchService.addOrUpsertElementToFriendsArray(
        //     friend_id.toString(),
        //     [
        //       {
        //         friend_id: self_user_id,
        //         status: response[0].oppo_status,
        //         last_updt_time: new Date().getTime(),
        //       },
        //     ],
        //     15,
        //   );
        // }
        await this.searchService.addOrUpsertElementToFriendsArray(
          friend_id.toString(),
          [
            {
              friend_id: self_user_id?.toString(),
              status: response[0].oppo_status,
              last_updt_time: new Date().getTime(),
            },
          ],
          15,
        );
      } catch (e) {
        if (result[self_user_id]) {
          await this.searchService.updateFriendStatus(
            self_user_id,
            friend_id,
            result[self_user_id],
          );
        } else {
          await this.searchService.removeRelation(self_user_id, friend_id);
        }
      }

      const allUsers = [self_user_id, friend_id];

      if (
        result[self_user_id] &&
        result[self_user_id] != RelationsStatusEnum.approved &&
        response[0].status == RelationsStatusEnum.approved
      ) {
        await this.userService.updatePersonalData(
          allUsers,
          [{ number_of_friends_by: 1 }, { number_of_friends_by: 1 }],
          qq,
        );
      }

      // if (
      //   result[friend_id] &&
      //   result[friend_id] != RelationsStatusEnum.approved &&
      //   response[0].status == RelationsStatusEnum.approved
      // ) {
      //   await this.cacheHelperService.Hincrby(
      //     this.cacheHelperService.self_user_data + friend_id,
      //     'num_of_friends',
      //     1,
      //   );
      // }

      return response[0].status;
    });
  }

  async deleteRelationHandler(
    self_user_id,
    friend_id,
    action_plan: {
      status_1?: RelationsStatusEnum;
      status_2?: RelationsStatusEnum;
      type?: 'insert' | 'delete';
    },
  ) {
    return await this.relationsRepo.manager.transaction(async (qq) => {
      let resp = await qq.query(
        `
with
  old_data as (
    select
      rr.user_1_id,
      rr.user_2_id,
      rr.status
    from
      relation rr
    where
      rr.user_1_id In ($1, $2)
      and rr.user_2_id In ($1, $2)
  ),
  u1 as (
    delete from
      relation
    where
      relation.user_1_id = $1
      and relation.user_2_id = $2
      and relation.status = $3
      RETURNING true as del_1
  ),
  u2 as (
    delete from
      relation
    where
      relation.user_1_id = $2
      and relation.user_2_id = $1
      and relation.status = $4
      RETURNING true as del_2
  )
select * from old_data left join u1 on true left join u2 on true
      `,
        [self_user_id, friend_id, action_plan.status_1, action_plan.status_2],
      );

      let result = {};

      if (!resp || !resp?.[0]) {
        return;
      }

      resp.map((r) => {
        result[r.user_1_id] = r.status;
      });

      // play with retries
      if (resp[0].del_1)
        await this.searchService.removeRelation(self_user_id, friend_id);
      try {
        if (resp[0].del_2)
          await this.searchService.removeRelation(friend_id, self_user_id);
      } catch (e) {
        await this.searchService.addOrUpsertElementToFriendsArray(
          self_user_id.toString(),
          [{ friend_id: friend_id, status: result[self_user_id] }],
          5,
        );
      }

      const allUsers = [self_user_id, friend_id];

      if (
        resp[0].del_1 &&
        resp[0].del_2 &&
        result[self_user_id] &&
        result[self_user_id] == RelationsStatusEnum.approved &&
        result[friend_id] &&
        result[friend_id] == RelationsStatusEnum.approved
      ) {
        // await this.relationsRepo.query(
        //   `UPDATE user_master set num_of_friends=COALESCE(user_master.num_of_friends,0)-1 where id In (${allUsers.map(
        //     (r, idx) => `$${idx + 1}`,
        //   )})`,
        //   allUsers,
        // );
        // await this.cacheHelperService.Hincrby(
        //   this.cacheHelperService.self_user_data + self_user_id,
        //   'num_of_friends',
        //   -1,
        // );
        // await this.cacheHelperService.Hincrby(
        //   this.cacheHelperService.self_user_data + friend_id,
        //   'num_of_friends',
        //   -1,
        // );

        await this.userService.updatePersonalData(
          allUsers,
          [{ number_of_friends_by: -1 }, { number_of_friends_by: -1 }],
          qq,
        );
      }

      return !(resp[0].del_1 && resp[0].del_2) ? result[self_user_id] : null;
    });
  }

  async relationHandler(
    self_user_id: number,
    friend_id: number,
    action: RelationActionTypeEnum,
    pushPowerUserevent = true,
    req_time?: string,
    sendNotif = true,
    deviceId?: string,
  ) {
    if (self_user_id == friend_id) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    await this.cacheHelperService
      .pushEvent<eventDataListenerNameEnum.device_local_events>(
        `relation_data${self_user_id}_${Math.random()}`,
        {
          engagement_type: `relation_${action}`,
          eventTIme: new Date(req_time).toISOString(),
          currentPage: null,
          device_id: deviceId,
          end_session: false,
          isAppInForeground: false,
          social_apps: null,
          user_id: self_user_id,
        },
        eventDataListenerNameEnum.device_local_events,
      )
      .catch((e) =>
        globalLogger.error(`realtion event failed: ${e}, ${JSON.stringify(e)}`),
      );

    //  TODO engagement
    // await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.device_local_events>(
    //   `random_${Math.random()}_${self_user_id}`,
    //   {
    //     currentPage: action,
    //     eventTIme: req_time,
    //     isAppInForeground: false,
    //     social_apps: [],
    //     device_id: null,
    //     user_id: self_user_id,
    //   },
    //   eventDataListenerNameEnum.device_local_events,
    //   new Date().getTime(),
    // );
    let action_plan = this.relationQueryHandler(action);

    if (
      action_plan.status_1 == RelationsStatusEnum.sent &&
      action_plan.type == 'insert'
    ) {
      if (pushPowerUserevent && sendNotif)
        await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.u2u_events>(
          `${self_user_id}_${friend_id}`,
          {
            event_type: U2uEventsTypes.sentRequest,
            from_user_id: self_user_id,
            to_user_id: friend_id,
          },
          eventDataListenerNameEnum.u2u_events,
          new Date().getTime(),
        );
      const notif = notificationDataHandler.sendRequest();
      await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
        `friend_request_notification_${friend_id}_${Math.random()}`,
        {
          body: notif.body,
          bypass_last_notification_send_duration: true,
          notification_data: JSON.stringify({
            s_p: 'homeScreen0',
          }),
          notification_type: 'send_request',
          retries: 10,
          sendDuringGoldenTime: undefined,
          title: notif.title,
          user_id: friend_id,
        },
        eventDataListenerNameEnum.notification_event,
      );
    } else if (
      action_plan.status_1 == RelationsStatusEnum.approved &&
      action_plan.type == 'insert'
    ) {
      const notif = notificationDataHandler.acceptRequest();
      const otherEvents =
        pushPowerUserevent && sendNotif
          ? [
              this.cacheHelperService.pushEvent<eventDataListenerNameEnum.u2u_events>(
                `${self_user_id}_${friend_id}`,
                {
                  event_type: U2uEventsTypes.approvedReq,
                  from_user_id: self_user_id,
                  to_user_id: friend_id,
                },
                eventDataListenerNameEnum.u2u_events,
                new Date().getTime(),
              ),
              this.cacheHelperService.pushEvent<eventDataListenerNameEnum.u2u_events>(
                `${self_user_id}_${friend_id}`,
                {
                  event_type: U2uEventsTypes.approvedReq,
                  from_user_id: friend_id,
                  to_user_id: self_user_id,
                },
                eventDataListenerNameEnum.u2u_events,
                new Date().getTime(),
              ),
            ]
          : [];
      await Promise.all([
        ...otherEvents,
        this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
          `friend_request_notification_${friend_id}_${Math.random()}`,
          {
            body: notif.body,
            bypass_last_notification_send_duration: true,
            notification_data: JSON.stringify({
              s_p: 'homeScreen0',
            }),
            notification_type: 'accept_request',
            retries: 10,
            sendDuringGoldenTime: undefined,
            title: notif.title,
            user_id: friend_id,
          },
          eventDataListenerNameEnum.notification_event,
        ),
      ]);
    }

    let result = { relation: null };
    switch (action_plan.type) {
      case 'insert':
        let resp = await this.insertRelationHandler(
          self_user_id,
          friend_id,
          action_plan,
        );
        result['relation'] = resp;
        break;
      case 'delete':
        let del_resp = await this.deleteRelationHandler(
          self_user_id,
          friend_id,
          action_plan,
        );
        result['relation'] = del_resp;
        break;
    }

    return result;
  }

  async sendBucnhRequest(user_id: number, ids: number[]) {
    const usersWhoHaveInvitedThem = await this.relationsRepo.query(
      `
      select
        other_um.id
      from
        user_master um
        inner join contact_book cb on cb.phone_number_id = um.phone_number_id
        and cb.invite_time is not null
        inner join user_master other_um on other_um.id = cb.user_id
        and other_um.is_banned is not true
        and other_um.is_deactivated is not true
      where
        um.id = $1
      `,
      [user_id],
    );

    ids = ids.filter((r) => r != user_id);
    if (ids.length) {
      try {
        await this.relationsRepo.manager.transaction(async (qq) => {
          for (let i = 0; i < usersWhoHaveInvitedThem.length; i++) {
            const u_id = usersWhoHaveInvitedThem[i].id;
            await this.relationHandler(
              u_id,
              user_id,
              RelationActionTypeEnum.sent_req,
              true,
              undefined,
              false,
            ).catch((e) => e);
          }
          let q_result = await qq.query(
            `
with u1 as (
  INSERT INTO
    relation(user_1_id, user_2_id, status)
  VALUES
    ${ids.map(
      (r, idx) => `($3,$${idx + 4},$1)`,
    )} ON CONFLICT (user_1_id, user_2_id)
  DO
  UPDATE
  SET
    status = (
      CASE
        WHEN $1 = 'sent' ::relations_status_enum THEN CASE
          WHEN relation.status = 'pending' THEN 'approved' ::relations_status_enum
          else relation.status
        END
        WHEN $1 = 'has_blocked' ::relations_status_enum THEN CASE
          WHEN relation.status = 'got_blocked' ::relations_status_enum THEN relation.status
          else $1
        END
        WHEN $1 = 'approved' ::relations_status_enum THEN CASE
          WHEN relation.status = 'pending' ::relations_status_enum THEN $1
          ELSE relation.status
        END
      END
    ) RETURNING user_1_id,user_2_id,status
),
u2 as (
  INSERT INTO
    relation(user_1_id, user_2_id, status)
  VALUES
      ${ids.map(
        (r, idx) => `($${idx + 4},$3, $2)`,
      )} ON CONFLICT (user_1_id, user_2_id)
  DO
  UPDATE
  SET
    status = (
      CASE
        WHEN (
          select
            status
          from
            u1
            where u1.user_2_id=user_2_id and u1.user_1_id=user_1_id
        ) = $1 THEN $2
        ELSE CASE WHEN (
          select
            status
          from
            u1
            where u1.user_2_id=user_2_id and u1.user_1_id=user_1_id
        ) = 'approved' THEN 'approved' ELSE relation.status END
      END
    ) RETURNING user_1_id,user_2_id,status
),
self_usr_updt as (
    UPDATE
  user_master
set
  has_not_seen_onboarding_screen = null
where
  id = $3
)
select
*
from
u1
union all 
select * from u2;
          `,
            [
              RelationsStatusEnum.sent,
              RelationsStatusEnum.pending,
              user_id,
              ...ids,
            ],
          );

          let result = {};
          let result_keys = [];
          q_result.map((r) => {
            result_keys.push(r.user_1_id + '_' + r.user_2_id);
            result[r.user_1_id + '_' + r.user_2_id] = r.status;
          });

          let body = [];
          result_keys = [];
          Object.keys(result).map((r) => {
            result_keys.push(r);
          });

          for (let i = 0; i < result_keys.length; i++) {
            let key = result_keys[i];
            body.push({
              user_id: key.split('_')[0],
              elements: [
                {
                  friend_id: key.split('_')[1]?.toString(),
                  status: result[key],
                  last_updt_time: new Date().getTime(),
                },
              ],
            });
            // updt my relation too

            if (result[key] == RelationsStatusEnum.approved) {
              const allUsers = [user_id, key.split('_')[0]];
              const friend_id = key.split('_')[0];
              try {
                // await this.relationsRepo.query(
                //   `UPDATE user_master set num_of_friends=COALESCE(user_master.num_of_friends,0)+1 where id In ($${allUsers.map(
                //     (r, idx) => `$${idx + 1}`,
                //   )})`,
                //   allUsers,
                // );
                // await this.cacheHelperService.Hincrby(
                //   this.cacheHelperService.self_user_data + user_id,
                //   'num_of_friends',
                //   1,
                // );
                // await this.cacheHelperService.Hincrby(
                //   this.cacheHelperService.self_user_data + key.split('_')[0],
                //   'num_of_friends',
                //   1,
                // );
                const notif = notificationDataHandler.acceptRequest();
                await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
                  `friend_request_notification_${friend_id}_${Math.random()}`,
                  {
                    body: notif.body,
                    bypass_last_notification_send_duration: true,
                    notification_data: JSON.stringify({
                      s_p: 'homeScreen0',
                    }),
                    notification_type: 'accept_request',
                    retries: 10,
                    sendDuringGoldenTime: undefined,
                    title: notif.title,
                    user_id: friend_id,
                  },
                  eventDataListenerNameEnum.notification_event,
                );
                await this.userService.updatePersonalData(
                  allUsers,
                  [{ number_of_friends_by: 1 }, { number_of_friends_by: 1 }],
                  qq,
                );
              } catch (e) {
                // log
              }
            }
          }

          await this.searchService.bulkAddOrUpsertElementToFriendsArray(
            body,
            15,
          );
        });
      } catch (e) {
        globalLogger.error(
          `SEND BUNCH REQUEST ERROR: ${e} ${JSON.stringify(e)}`,
        );
      }
    }
    await this.relationsRepo.manager.query(
      `
        UPDATE
          user_master
          set
          has_not_seen_onboarding_screen = null
          where
          id = $1
      `,
      [user_id],
    );
    await this.cacheHelperService.hset(
      this.cacheHelperService.self_user_data + user_id,
      { has_not_seen_onboarding_screen: null },
    );

    await this.cacheHelperService.hset(
      this.cacheHelperService.user_auth_data + user_id,
      { onboarding: true },
    );

    const notifs = [
      {
        title: 'cha-ching! ⚡',
        body: 'you just got free 1000 coins💰',
      },
      {
        title: '1000 coins credited to your account 🟡',
        body: 'use coins to send a YAP to someone you know',
      },
    ];

    const notifToUse = notifs[Math.floor(Math.random() * notifs.length)];

    await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.gift_processor>(
      `onboarding_gift_${user_id}_${Math.random()}`,
      {
        notif_title: notifToUse.title,
        notig_subtitle: notifToUse.body,
        user_id: user_id,
        products: {
          18: {
            count: 1000,
            expiry: null,
          },
        },
      },
      eventDataListenerNameEnum.gift_processor,
    );
    return { waitlist: true };
  }

  async getFriend(self_user_id: number, user_id: number) {
    let [user, status] = await Promise.all([
      this.userService.findFriendUser(user_id),
      this.searchService.getUserRelations(self_user_id, [user_id]),
      this.cacheHelperService.pushEvent<eventDataListenerNameEnum.u2u_events>(
        `${self_user_id}_${user_id}`,
        {
          event_type: U2uEventsTypes.profile_seen,
          from_user_id: self_user_id,
          to_user_id: user_id,
        },
        eventDataListenerNameEnum.u2u_events,
        new Date().getTime(),
      ),
    ]);

    return {
      user,
      // @ts-ignore
      status: status ? status[0]?.status || null : null,
    };
  }

  async blockedUsers(user_id: number, pagination_key?: number) {
    const blockedUserTotalLength = 15;
    const key = this.cacheHelperService.blockedRelationsPagination + user_id;

    const result: {
      total_length: number;
      results: UserTile[];
    } = {
      results: [],
      total_length: blockedUserTotalLength,
    };

    const oldIds = await this.cacheHelperService.Lrange(key, 0, -1);
    const { prev_ids, prev_idx_dict } = paginationHandler(
      oldIds,
      pagination_key,
      blockedUserTotalLength,
    );

    const esResponse = await this.searchService.getDirectRelations(
      user_id,
      [RelationsStatusEnum.has_blocked],
      prev_ids,
      'desc',
      blockedUserTotalLength,
    );

    const userData = await this.userService.findBulkOtherUsers(
      esResponse,
      false,
      true,
    );

    const new_ids = [];
    esResponse.map((r) => {
      if (userData[+r]) {
        if (!prev_idx_dict[+r]) {
          new_ids.push(+r);
        }
        const user = userData[+r];
        result.results.push({
          id: user.id,
          gradient_num: Math.floor(Math.random() * 2),
          first_name: user.first_name,
          last_name: user.last_name,
          profile_pic: user.profile_pic,
          status: RelationsStatusEnum.has_blocked,
          is_crossable: false,
          initials: initialsGenerator(user.first_name, user.last_name),
          is_tick: false,
          subtitle: null,
        });
      }
    });

    if (!pagination_key) {
      await this.cacheHelperService.keyDelete(key);
    }

    if (new_ids.length) {
      await this.cacheHelperService.Lpush(key, new_ids, 20, true);
    }

    return result;
  }

  async relationFix() {
    const query = await this.relationsRepo.query(`
select
	*
from
  relation rr
      `);

    const toInsert = [];

    const listDict = {};

    const ids = [];

    query.map((r) => {
      if (!listDict[r.user_1_id]) {
        listDict[r.user_1_id] = [];
        ids.push(r.user_1_id);
      }

      listDict[r.user_1_id].push({
        friend_id: r.user_2_id?.toString(),
        last_updt_time: new Date(r.creation_datetime).getTime(),
        status: r.status,
      });
    });

    // const fs = require('fs');
    // fs.writeFileSync('asjdadsjnasdjndjsna', JSON.stringify(listDict));

    // await this.sear

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];

      await this.searchService.updateRelations(id, listDict[id]);
      console.log(`fixed for: ${id}`);
    }
  }
}
