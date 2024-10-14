import {
  BadRequestException,
  forwardRef,
  Inject,
  Injectable,
} from '@nestjs/common';
import { CreateUserProductRelationDto } from './dto/create-user_product_relation.dto';
import { UpdateUserProductRelationDto } from './dto/update-user_product_relation.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { UserProductRelation } from './entities/user_product_relation.entity';
import { EntityManager, Repository } from 'typeorm';
import {
  ExpiryPeriodTypeEnum,
  MainFeaturesEnum,
} from '../features/enums/features.enum';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import { expiryTimeCreator } from '../utils/expiry_time.util';
import { mergeProducts } from '../utils/retries.util';
import {
  CacheHelperService,
  eventDataListenerNameEnum,
  PowerUserEventTypes,
} from '../cache_helper/cache_helper.service';
import { QuestionsService } from '../questions/questions.service';
import { notificationDataHandler } from '../fcm-handler/fcm-handler.service';
import { UserService } from '../user/user.service';

@Injectable()
export class UserProductRelationsService {
  constructor(
    @InjectRepository(UserProductRelation)
    private readonly userProductRelationRepo: Repository<UserProductRelation>,

    @Inject(forwardRef(() => QuestionsService))
    private readonly questionService: QuestionsService,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,

    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,
  ) {}

  async alotProductInTransaction(
    transactionPlanId: number,
    user_id: number,
    target_user_id: number,
    question_id: number,
    is_coin_product: boolean,
    queryManager: EntityManager,
    fromTime: Date,
    overrideCount?: number,
    overrideExpiryDays?: number,
    activity_id?: number,
    is_contact?: boolean,
  ) {
    const productData: {
      id: number;
      expiry_period: number;
      expiry_period_type: ExpiryPeriodTypeEnum;
      count?: number;
      feature_name: string;
      feature_count: number;
      feature_expiry_period: number;
      feature_expiry_period_type: ExpiryPeriodTypeEnum;
      feature_category: MainFeaturesEnum;
    }[] = await queryManager.query(
      `
      select
        ff.id,
        tp.expiry_period,
        tp.expiry_period_type,
        tp.count,
        ff.feature_name,
        ff.count as feature_count,
        ff.expiry_period as feature_expiry_period,
        ff.expiry_period_type as feature_expiry_period_type,
        ff.feature_category
      from
        transaction_plan tp
        inner join transaction_plan_products_feature tppf on tppf."transactionPlanId" = tp.id
        inner join feature ff on ff.id = tppf."featureId"
      where
        tp.id = $1
      `,
      [transactionPlanId],
    );

    if (transactionPlanId == 6) {
      await this.userService.updatePersonalData(
        [user_id],
        [{ next_poll_time: null }],
        queryManager,
      );
      const notifData = notificationDataHandler.nextSetOfPollsUnlocked();
      await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.notification_event>(
        `notif_${Math.random()}_${user_id}`,
        {
          body: notifData.body,
          title: notifData.title,
          bypass_last_notification_send_duration: true,
          notification_type: 'shop',
          notification_data: JSON.stringify({
            type: 'shop',
            s_p: 'homeScreen2',
          }),
          retries: 10,
          sendDuringGoldenTime: undefined,
          user_id: user_id,
        },
        eventDataListenerNameEnum.notification_event,
      );
    } else if (transactionPlanId == 4) {
      await this.questionService.sendYapDirectly(
        user_id,
        target_user_id,
        question_id,
        queryManager,
        true,
        activity_id,
        is_contact,
      );
    }

    if (!productData?.length) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    const params = [];
    const queryStr = [];

    const mainFeatureCategoryMap = {};

    let n = 0;
    productData.map((r) => {
      mainFeatureCategoryMap[r.id] = r.feature_category;
      params.push(
        user_id,
        r.id,
        overrideExpiryDays ?? r.feature_expiry_period
          ? expiryTimeCreator(
              overrideExpiryDays ??
                (r.expiry_period || r.feature_expiry_period),
              overrideExpiryDays
                ? ExpiryPeriodTypeEnum.day
                : r.expiry_period_type || r.feature_expiry_period_type,
              fromTime || new Date(),
            )
          : null,
        overrideCount ?? (r.count || r.feature_count),
        is_contact ? null : target_user_id,
        is_contact ? target_user_id : null,
        question_id,
        is_coin_product,
      );
      queryStr.push(
        `($${++n},$${++n},$${++n},$${++n},$${++n},$${++n},$${++n},$${++n})`,
      );
    });

    const queryRes = await queryManager.query(
      `
        INSERT INTO
      user_product_relation(
        user_id,
        feature_id,
        expiry_time,
        count,
        target_user_id,
        target_number_id,
        question_id,
        is_coin_product
      )
    VALUES
      ${queryStr.join(',')} ON CONFLICT(feature_id, user_id)
    where
      is_coin_product is not true
    DO
    UPDATE
    SET
      count = (CASE WHEN user_product_relation.expiry_time IS NULL THEN user_product_relation.count ELSE 0 END) + excluded.count,
      expiry_time = excluded.expiry_time

      RETURNING feature_id,count,expiry_time
      `,
      params,
    );

    let result: { [key: string]: { count: number; expiry_time: number } } = {};

    const now = new Date();
    queryRes.map((r) => {
      let toAddTimeMilis = r.expiry_time
        ? now.getTime() - new Date(r.expiry_time).getTime()
        : 0;
      // result[mainFeatureCategoryMap[r.feature_id]] = {
      //   count: (mainFeatureCategoryMap[r.feature_id]?.count || 0) + r.count,
      //   expiry_time:
      //     (mainFeatureCategoryMap[r.feature_id]?.expiry_time || now.getTime()) +
      //     toAddTimeMilis,
      // };
      result = mergeProducts(result, {
        [mainFeatureCategoryMap[r.feature_id]]: {
          count: r.count,
          expiry: r.expiry_time,
        },
      });
    });

    return result;
  }

  async alotProducts(
    transactionPlanId: number,
    user_id: number,
    target_user_id?: number,
    question_id?: number,
    is_coin_product?: boolean,
    queryManager?: EntityManager,
    fromTime?: Date,
    activity_id?: number,
    is_contact?: boolean,
  ) {
    let result: { [key: string]: { count: number; expiry_time: number } } = {};
    if (queryManager != null) {
      result = await this.alotProductInTransaction(
        transactionPlanId,
        user_id,
        target_user_id,
        question_id,
        is_coin_product,
        queryManager,
        fromTime,
        undefined,
        undefined,
        activity_id,
        is_contact,
      );
    } else {
      await this.userProductRelationRepo.manager.transaction(async (qq) => {
        result = await this.alotProductInTransaction(
          transactionPlanId,
          user_id,
          target_user_id,
          question_id,
          is_coin_product,
          qq,
          fromTime,
          undefined,
          undefined,
          activity_id,
          is_contact,
        );
      });
    }

    return result;
  }

  async fetchCurrentProducts(
    userId: number,
    mainFeatureSub?: MainFeaturesEnum,
    fromFe = false,
  ) {
    let features;
    let params = [];
    if (fromFe) {
      features = await this.userProductRelationRepo.query(
        `
        select
          ff.feature_category,
          upr.count,
          upr.expiry_time
        from
          feature ff
          left join user_product_relation upr on upr.user_id = $1
          and upr.feature_id = ff.id
          and upr.is_coin_product is not true
        `,
        [userId],
      );
    } else {
      features = await this.userProductRelationRepo.query(
        `
      select
        ff.feature_category,
        upr.count,
        upr.expiry_time
      from
        user_product_relation upr
        inner join feature ff on ff.id = upr.feature_id ${
          mainFeatureSub ? `and ff.feature_category=$2` : ``
        }
      where
        upr.user_id = $1
        and upr.is_coin_product is not true
        and (
          CASE
            WHEN upr.expiry_time is not null THEN upr.expiry_time > now()
            ELSE true
          end
        )
        and (
          CASE
            WHEN upr.count is not null then upr.count > 0
            ELSE true
          end
        )
        `,
        [userId, mainFeatureSub].filter((r) => {
          if (r) return r;
        }),
      );
    }

    let result: { [key: string]: { count: number; expiry: number } } = {};

    features.map((r) => {
      // const old_count = result[r.feature_category]?.count || 0;
      // const old_expiry = result[r.feature_category]?.expiry;
      // result[r.feature_category] = {
      //   count: old_count + r.count,
      //   expiry: old_expiry || r.expiry_time,
      // };

      result = mergeProducts(result, {
        [r.feature_category]: {
          count: r.count,
          expiry: r.expiry_time,
        },
      });
    });

    return { result };
  }

  async productHandler(
    mainFeatureCategory: MainFeaturesEnum,
    userId: number,
    expend = 1,
    manager: EntityManager,
    from_question_screen?: boolean,
  ) {
    if (from_question_screen) {
      const result = (
        await this.userProductRelationRepo.query(
          `
        UPDATE
          user_master
        set
          free_send_yap_directly_count = GREATEST(
            COALESCE(user_master.free_send_yap_directly_count, 0) - 1,
            0
          )
        where
          id = $1
          and free_send_yap_directly_count > 0

          RETURNING id
        `,
          [userId],
        )
      )[0];

      if (result[0]?.id) {
        await this.userService.updatePersonalData(
          [userId],
          [{ free_send_yap_directly_count_by: -1 }],
          undefined,
          true,
        );

        return;
      }
    }
    let allZero = true;
    const data = await manager.query(
      `
        select
          upr.id,
          upr.count,
          upr.feature_id,
          feature_category,
          um.phone_number_id
        from
          user_product_relation upr
          inner join feature ff on ff.id = upr.feature_id
          and ff.feature_category = $2
          left join user_master um on um.id = $1
        where
          upr.user_id = $1
          and (
            CASE
              WHEN upr.expiry_time is not null THEN upr.expiry_time > now()
              ELSE true
            end
          )
          and (
            CASE
              WHEN upr.count is not null then upr.count > 0
              ELSE true
            end
          )
        order by
          CASE WHEN upr.expiry_time is not null THEN 1 ELSE 0 end desc,
          upr.expiry_time desc,
          upr.count desc
      `,
      [userId, mainFeatureCategory],
    );

    let totalValue = 0;
    data.map((r) => {
      totalValue += r.count;
    });

    if (totalValue < expend) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    data.map((r) => {
      if (r.count > expend) {
        r.count -= expend;
        expend = 0;
      } else {
        expend -= r.count;
        r.count = 0;
      }
    });

    if (expend > 0) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    data.map((r) => {
      allZero = r.count > 0 ? false : allZero;
    });

    let promises = [];

    data.map((r) => {
      promises.push(
        manager.query(
          `
    UPDATE
  user_product_relation
  set
    count = $1
  where
    id = $2
    RETURNING id
    `,
          [r.count, r.id],
        ),
      );
    });

    await Promise.all(promises);

    if (allZero) {
      await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.power_user_event>(
        `power_user_event_${userId}_${Math.random()}`,
        {
          event_type: PowerUserEventTypes.product_expired,
          for_number_id: data[0]?.phone_number_id,
          invited_number_id: null,
        },
        eventDataListenerNameEnum.power_user_event,
      );
    }
  }
}
