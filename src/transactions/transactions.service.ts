import {
  BadRequestException,
  forwardRef,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import * as paypal from 'paypal-rest-sdk';
import { configService } from '../utils/config_service.util';
import { InjectRepository } from '@nestjs/typeorm';
import { Transaction } from './entities/transaction.entity';
import { EntityManager, Repository } from 'typeorm';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import {
  AppleEventFinalTypes,
  AppleMainNotificationEnum,
  AppleSubtypeNotification,
  ProductTypeEnum,
  TransactionPaypalEventTypes,
  TransactionStatusEnum,
  TransactionTypeEnum,
} from './enums/transaction.enum';
import {
  ExpiryPeriodTypeEnum,
  MainFeaturesEnum,
} from '../features/enums/features.enum';
import { UserProductRelationsService } from '../user_product_relations/user_product_relations.service';
import {
  CacheHelperService,
  eventDataListenerNameEnum,
  PowerUserEventTypes,
} from '../cache_helper/cache_helper.service';
import { mergeProducts } from '../utils/retries.util';
import { verifySignature } from '../utils/paypal_webhook_signature.util';
import { jwtDecode } from 'jwt-decode';
import {
  appleVerifier,
  recieptExtractPurchaseId,
} from '../utils/apple_iap_helper.util';
import { JWSRenewalInfoDecodedPayload } from '@apple/app-store-server-library';
import { expiryTimeCreator } from '../utils/expiry_time.util';
import {
  slackChannels,
  slackShareInstance,
} from '../utils/slack_share.service';
import { globalLogger } from '../app.module';
var iap = require('in-app-purchase');
const axios = require('axios');
const qs = require('qs');

const { IncomingWebhook } = require('@slack/webhook');

export enum FrontendTransactionStatus {
  success,
  pending,
  failed,
  gift,
}

@Injectable()
export class TransactionsService {
  private paypalToken: string;
  private tokenRetries: number;
  constructor(
    @InjectRepository(Transaction)
    private readonly transactionRepo: Repository<Transaction>,

    @Inject(forwardRef(() => UserProductRelationsService))
    private readonly userProductRelationsService: UserProductRelationsService,

    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,
  ) {
    iap.config({
      applePassword: configService.getValue('APPLE_IAP_SHARED_SECRET'),
      test: true,
    });
    iap.setup();
    // this.createToken();
    // this.tokenRetries = 0;
    // let interval = 15;
    // const now = new Date();
    // const minutes = now.getUTCMinutes();
    // const seconds = now.getUTCSeconds();
    // const milliseconds = now.getUTCMilliseconds();
    // const timeUntilNextTenSeconds =
    //   (interval - (minutes % interval)) * 60000 - seconds * 1000 - milliseconds;
    // setTimeout(() => {
    //   this.createToken();
    //   setInterval(this.createToken.bind(this), interval * 60000);
    // }, timeUntilNextTenSeconds);
  }

  async createPayment(
    user_id: number,
    createTransactionDto: CreateTransactionDto,
    req_time?: string,
    deviceId?: string,
  ) {
    let {
      amount,
      transaction_plan_id,
      question_id,
      target_user_id,
      activity_id,
      selected_contact,
      from_question_screen,
    } = createTransactionDto;

    let transactionId;
    // if (createTransactionDto.activity_id) {
    //   return;
    // }

    if (
      selected_contact &&
      [10, 11, 9, 8, 12].includes(target_user_id.toString().length)
    ) {
      const respp = (
        await this.transactionRepo.query(
          `
      select
        cb.id,pnr.id as pnr_id
      from
        contact_book cb
        inner join phone_number pnr on pnr.number = $2
      where
        cb.phone_number_id = pnr.id
        and cb.user_id = $1
        `,
          [user_id, target_user_id],
        )
      )[0];

      target_user_id = respp?.pnr_id;
      if (!target_user_id) {
        return;
      }
    }

    const result: {
      id?: number;
      features?: {
        [key: string]: {
          count: number;
          expiry_time: number;
        };
      };
      transaction_link?: string;
    } = {};

    const priceFetch = (
      await this.transactionRepo.query(
        `
      select
        tp.id,
        tp.desc,
        tp.paypal_plans,
        tp.product_name,
        tp.price,
        tp.show_discount,
        tp.transaction_type,
        tp.product_type,
        tp.expiry_period,
        tp.expiry_period_type,
        tp.count,
        tp.paypal_plan_id
      from
        transaction_plan tp
      where
        tp.id = $1
      `,
        [transaction_plan_id],
      )
    )[0];

    if (!priceFetch) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    const prices = JSON.parse(priceFetch.price) as number[];

    if (!prices.includes(amount)) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    const discountedPrice = priceFetch.show_discount
      ? +prices[prices.length - 2]
      : null;

    await this.transactionRepo.manager.transaction(async (qq) => {
      if (priceFetch.product_type != ProductTypeEnum.coinTransaction) {
        await qq.query(
          `UPDATE user_master set pending_payments=COALESCE(pending_payments,0)+1 where id=$1`,
          [user_id],
        );
      }

      let transactionLink: { link: string; id: string };

      if (ProductTypeEnum.coinTransaction == priceFetch.product_type) {
        await this.userProductRelationsService.productHandler(
          MainFeaturesEnum.coins,
          user_id,
          amount,
          qq,
          from_question_screen,
        );
        result['features'] =
          await this.userProductRelationsService.alotProducts(
            transaction_plan_id,
            user_id,
            target_user_id,
            question_id,
            true,
            qq,
            undefined,
            activity_id,
            selected_contact,
          );

        await this.cacheHelperService
          .pushEvent<eventDataListenerNameEnum.device_local_events>(
            `transaction_data${user_id}_${Math.random()}`,
            {
              engagement_type: `${transaction_plan_id}_${ProductTypeEnum.coinTransaction}_success`,
              eventTIme: new Date(req_time).toISOString(),
              currentPage: null,
              device_id: deviceId,
              end_session: false,
              isAppInForeground: false,
              social_apps: null,
              user_id: user_id,
            },
            eventDataListenerNameEnum.device_local_events,
          )
          .catch((e) =>
            globalLogger.error(
              `device local events error push: ${e} ${JSON.stringify(e)}`,
              e,
            ),
          );
      } else {
        throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
        // paypal working
        // const transactionType: TransactionTypeEnum =
        //   priceFetch.transaction_type;

        // switch (transactionType) {
        //   case TransactionTypeEnum.oneTime:
        //     transactionLink = await this.createOneTimePaymentPaypalProd(
        //       amount,
        //       priceFetch.product_name,
        //     );
        //     break;
        //   case TransactionTypeEnum.subscription:
        //     transactionLink = await this.startSubscription(
        //       priceFetch.paypal_plan_id,
        //     );

        //     break;
        // }

        // result['transaction_link'] = transactionLink.link;
      }

      transactionId = (
        await qq.query(
          `
    INSERT INTO
      transaction(
        user_id,
        transaction_plan_id,
        amount,
        discounted_amt,
        expiry_period,
        transaction_type,
        product_type,
        expiry_period_type,
        transaction_status

      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9
      )

    	RETURNING id;
      `,
          [
            user_id,
            transaction_plan_id,
            +amount,
            discountedPrice,
            priceFetch.expiry_period,
            priceFetch.transaction_type,
            priceFetch.product_type,
            priceFetch.expiry_period_type,
            priceFetch.product_type == ProductTypeEnum.coinTransaction
              ? TransactionStatusEnum.APPROVED
              : TransactionStatusEnum.CREATED,
          ],
        )
      )[0];
      result.id = transactionId.id;
    });

    return result;
  }
  // paypal working depreciated
  // async verifyPayment(userId: number, id: number) {
  //   const alreadyProcessing = await this.cacheHelperService.redisFetch(
  //     this.cacheHelperService.processingTransaction + id,
  //   );

  //   if (alreadyProcessing) {
  //     return;
  //   }
  //   await this.cacheHelperService.incrBy(
  //     this.cacheHelperService.processingTransaction + id,
  //   );

  //   let result: {
  //     message?: string;
  //     success?: boolean;
  //     features?: {
  //       [key: string]: {
  //         count: number;
  //         expiry_time: number;
  //       };
  //     };
  //   } = {};

  //   const productDetails = (
  //     await this.transactionRepo.query(
  //       `
  //     select
  //       tt.id,
  //       tt.transaction_status,
  //       tt.transaction_plan_id,
  //       tt.gateway_ref_id,
  //       tt.user_id,
  //       tt.transaction_type
  //     from
  //       transaction tt
  //     where
  //       tt.id=$1
  //     `,
  //       [id],
  //     )
  //   )[0];

  //   if (!productDetails) {
  //     throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
  //   }

  //   if (
  //     productDetails.transaction_status == TransactionStatusEnum.COMPLETED ||
  //     productDetails.transaction_status == TransactionStatusEnum.ACTIVE
  //   ) {
  //     const uprData = await this.transactionRepo.query(
  //       `
  //         select
  //           ff.feature_category,
  //           upr.count,
  //           upr.expiry_time
  //         from
  //           transaction t
  //           inner join transaction_plan_products_feature tppf on tppf."transactionPlanId" = t.transaction_plan_id
  //           inner join feature ff on ff.id = tppf."featureId"
  //           inner join user_product_relation upr on upr.user_id = $2
  //           and upr.feature_id = ff.id
  //         where
  //           t.id = $1
  //       `,
  //       [id, userId],
  //     );

  //     const now = new Date().getTime();
  //     uprData.map((r) => {
  //       // let prev_count = result.features[r.feature_category]?.count || 0;
  //       // let prev_expiry =
  //       //   result.features[r.feature_category]?.expiry_time || now;

  //       // let diff = r.expiry_time ? now - new Date(r.expiry_time).getTime() : 0;
  //       // result.features[r.feature_category] = {
  //       //   count: prev_count + r.count,
  //       //   expiry_time: prev_expiry + diff,
  //       // };

  //       result.features = mergeProducts(result.features, {
  //         [r.feature_category]: {
  //           count: r.count,
  //           expiry: r.expiry_time,
  //         },
  //       });
  //     });

  //     return result;
  //   }

  //   const status =
  //     productDetails.transaction_type == TransactionTypeEnum.subscription
  //       ? await this.getSubscriptionStatus(productDetails.gateway_ref_id)
  //       : await this.getOrderStatus(productDetails.gateway_ref_id);

  //   const data: {
  //     transaction_status?: TransactionStatusEnum;
  //     transaction_success_time?: string;
  //   } = {};

  //   await this.transactionRepo.manager.transaction(async (qq) => {
  //     let isFinalState = false;
  //     if (productDetails.transaction_type == TransactionTypeEnum.subscription) {
  //       if (
  //         status == TransactionStatusEnum.APPROVED ||
  //         status == TransactionStatusEnum.ACTIVE
  //       ) {
  //         data.transaction_status = status;
  //         data.transaction_success_time = new Date().toISOString();

  //         result.success = true;
  //         result.message = 'Payment successful';

  //         result.features = await this.userProductRelationsService.alotProducts(
  //           productDetails.transaction_plan_id,
  //           productDetails.user_id,
  //           undefined,
  //           undefined,
  //           false,
  //           qq,
  //         );
  //       } else {
  //         data.transaction_status = status;
  //         data.transaction_success_time = null;
  //         result.success = false;

  //         if (status == TransactionStatusEnum.APPROVAL_PENDING) {
  //           result.message = 'we are processing the payment! please hold on';
  //         } else {
  //           result.message = 'Payment failed';
  //         }
  //       }

  //       if (status != TransactionStatusEnum.APPROVAL_PENDING) {
  //         isFinalState = true;
  //       }
  //     } else {
  //       if (
  //         status == TransactionStatusEnum.APPROVED ||
  //         status == TransactionStatusEnum.COMPLETED
  //       ) {
  //         if (status == TransactionStatusEnum.APPROVED)
  //           await this.capturePayment(productDetails.gateway_ref_id);
  //         data.transaction_status = TransactionStatusEnum.COMPLETED;
  //         data.transaction_success_time = new Date().toISOString();

  //         result.success = true;
  //         result.message = 'Payment successful';

  //         result.features = await this.userProductRelationsService.alotProducts(
  //           productDetails.transaction_plan_id,
  //           productDetails.user_id,
  //           undefined,
  //           undefined,
  //           false,
  //           qq,
  //         );
  //       } else {
  //         data.transaction_status = status;
  //         data.transaction_success_time = null;
  //         result.success = false;

  //         if (status == TransactionStatusEnum.VOIDED) {
  //           result.message = 'Payment failed';
  //         } else {
  //           result.message = 'we are processing the payment! please hold on';
  //         }
  //       }

  //       if (
  //         [
  //           TransactionStatusEnum.COMPLETED,
  //           TransactionStatusEnum.VOIDED,
  //         ].includes(status)
  //       ) {
  //         isFinalState = true;
  //       }
  //     }

  //     if (isFinalState) {
  //       await qq.query(
  //         `UPDATE user_master set pending_payments=pending_payments-1 where id=$1`,
  //         [userId],
  //       );
  //     }

  //     await qq.update(
  //       Transaction,
  //       {
  //         id: id,
  //       },
  //       {
  //         ...data,
  //       },
  //     );
  //   });

  //   await this.cacheHelperService.keyDelete(
  //     this.cacheHelperService.processingTransaction + id,
  //   );

  //   return result;
  // }

  // paypal working pending transaction depriciated
  // async processPendingPayments(user_id: number) {
  //   const transactions = await this.transactionRepo.query(
  //     `
  //         select
  //           tt.id
  //         from
  //           transaction tt
  //         where
  //           tt.user_id = $1
  //           and (
  //             (
  //               tt.transaction_status not in ($2, $3)
  //               and tt.transaction_type = $4
  //             )
  //             OR (
  //               tt.transaction_status = $5
  //             )
  //           )
  //       `,
  //     [
  //       user_id,
  //       TransactionStatusEnum.COMPLETED,
  //       TransactionStatusEnum.VOIDED,
  //       TransactionTypeEnum.oneTime,
  //       TransactionStatusEnum.APPROVAL_PENDING,
  //     ],
  //   );

  //   let apiResponse: {
  //     resolved_payments?: number;
  //     features?: {
  //       [key: string]: {
  //         count: number;
  //         expiry_time: number;
  //       };
  //     };
  //   } = {};
  //   let resolvedPayments = 0;

  //   for (let i = 0; i < transactions.length; i++) {
  //     const response = await this.verifyPayment(user_id, transactions[i].id);
  //     if (response.success) {
  //       resolvedPayments += 1;
  //       apiResponse.features = mergeProducts(
  //         apiResponse.features,
  //         response.features,
  //       );
  //     }
  //   }

  //   apiResponse.resolved_payments = resolvedPayments;

  //   return apiResponse;
  // }

  async createInvoice() {}

  async subscriptionAlotProductAndCreateInvoice(
    transaction_plan_id: number,
    transaction_id: number,
    user_id: number,
  ) {
    await this.transactionRepo.manager.transaction(async (qq) => {
      await this.createInvoice();

      await this.userProductRelationsService.alotProducts(
        transaction_plan_id,
        user_id,
        undefined,
        undefined,
        undefined,
        qq,
      );

      const result = (
        await qq.query(
          `
      UPDATE
        transaction
      set
        subscription_last_renew_time = now()
      where
      id=$1
      and

        (
          tt.subscription_last_renew_time is null
          or tt.subscription_last_renew_time - now() > interval '5 day'
        ) RETURNING id
              `,
          [transaction_id],
        )
      )[0]?.id;

      if (!result) {
        throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
      }
    });
  }

  // paypal depreciated
  // async subscriptionWebhookHandler(
  //   event_type: TransactionPaypalEventTypes,
  //   id: string,
  // ) {
  //   const transactionDetais = (
  //     await this.transactionRepo.query(
  //       `
  //         select
  //         tt.id,
  //         tt.transaction_status,
  //         tt.transaction_success_time,
  //         tt.user_id,
  //         tt.transaction_plan_id
  //       from
  //         transaction tt
  //       where
  //         tt.gateway_ref_id = $1
  //     `,
  //       [id],
  //     )
  //   )[0];
  //   if (event_type == TransactionPaypalEventTypes.PAYMENT_SALE_COMPLETED) {
  //     await this.subscriptionAlotProductAndCreateInvoice(
  //       transactionDetais.transaction_plan_id,
  //       transactionDetais.id,
  //       transactionDetais.user_id,
  //     );
  //   } else {
  //     let status: TransactionStatusEnum = null;
  //     if (
  //       event_type == TransactionPaypalEventTypes.BILLING_SUBSCRIPTION_CANCELLED
  //     ) {
  //       status = TransactionStatusEnum.CANCELLED;
  //     } else if (
  //       event_type == TransactionPaypalEventTypes.BILLING_SUBSCRIPTION_EXPIRED
  //     ) {
  //       status = TransactionStatusEnum.EXPIRED;
  //     } else if (
  //       event_type ==
  //       TransactionPaypalEventTypes.BILLING_SUBSCRIPTION_PAYMENT_FAILED
  //     ) {
  //       status = TransactionStatusEnum.SUBSCRIPTION_PAYMENT_FAILED;
  //     } else if (
  //       event_type == TransactionPaypalEventTypes.BILLING_SUBSCRIPTION_SUSPENDED
  //     ) {
  //       status = TransactionStatusEnum.SUSPENDED;
  //     }
  //     if (status == null) {
  //       console.log(event_type);
  //       return;
  //     }
  //     await this.transactionRepo.update(
  //       { id: transactionDetais.id },
  //       { transaction_status: status },
  //     );
  //   }
  // }

  // private async webhookHandler(
  //   event_type: TransactionPaypalEventTypes,
  //   id: string,
  // ) {
  //   if (event_type == TransactionPaypalEventTypes.CHECKOUT_ORDER_APPROVED) {
  //     const transactionDetais = (
  //       await this.transactionRepo.query(
  //         `
  //         select
  //           tt.id,
  //           tt.transaction_status,
  //           tt.transaction_success_time,
  //           tt.user_id
  //         from
  //           transaction tt
  //         where
  //           tt.gateway_ref_id = $1
  //       `,
  //         [id],
  //       )
  //     )[0];
  //     if (!transactionDetais) {
  //       throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
  //     }
  //     return await this.verifyPayment(
  //       transactionDetais.user_id,
  //       transactionDetais.id,
  //     );
  //   }

  //   return await this.subscriptionWebhookHandler(event_type, id);
  // }

  // async webhookHandle(event: any, header: any) {
  //   console.log('verifying');
  //   console.log(header);
  //   const result = await verifySignature(event, '5WB254360J819274M', header);

  //   if (result) {
  //     const type = event.event_type as TransactionPaypalEventTypes;
  //     await this.webhookHandler(type, event.resource.id);
  //   }
  // }

  // async handleError(e) {
  //   if (
  //     (e?.message?.includes('token') ||
  //       e?.message?.includes('authentication')) &&
  //     this.tokenRetries < 20
  //   ) {
  //     this.tokenRetries += 1;
  //     this.createToken();
  //   } else if (this.tokenRetries > 20) {
  //     throw new InternalServerErrorException(
  //       ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,
  //     );
  //   } else {
  //     throw e;
  //   }
  // }

  // async createToken() {
  //   let client_id = configService.getValue('PAYPAL_CLIENT_ID');
  //   let secret = configService.getValue('PAYPAL_CLIENT_SECRET');
  //   let data = qs.stringify({
  //     grant_type: 'client_credentials',
  //     ignoreCache: 'true',
  //     return_authn_schemes: 'true',
  //     return_client_metadata: 'true',
  //     return_unconsented_scopes: 'true',
  //   });

  //   const auth = `${client_id}:${secret}`;

  //   let config = {
  //     method: 'post',
  //     maxBodyLength: Infinity,
  //     url: 'https://api-m.sandbox.paypal.com/v1/oauth2/token',
  //     headers: {
  //       'Content-Type': 'application/x-www-form-urlencoded',
  //       Authorization: `Basic ${Buffer.from(auth, 'utf-8').toString('base64')}`,
  //     },
  //     data: data,
  //   };

  //   const response = await axios.request(config);

  //   this.paypalToken = response.data.access_token;
  // }

  // async createOneTimePaymentPaypalProd(amount: number, product_name: string) {
  //   let data = JSON.stringify({
  //     intent: 'CAPTURE',
  //     purchase_units: [
  //       {
  //         items: [
  //           {
  //             name: product_name,
  //             quantity: '1',
  //             unit_amount: {
  //               currency_code: 'USD',
  //               value: amount.toString(),
  //             },
  //           },
  //         ],
  //         amount: {
  //           currency_code: 'USD',
  //           value: amount.toString(),
  //           breakdown: {
  //             item_total: {
  //               currency_code: 'USD',
  //               value: amount.toString(),
  //             },
  //           },
  //         },
  //       },
  //     ],
  //     application_context: {
  //       return_url: 'https://portfolio.example.invalid/transactions/success',
  //       cancel_url: 'https://portfolio.example.invalid/transactions/failed',
  //     },
  //   });

  //   let config = {
  //     method: 'post',
  //     maxBodyLength: Infinity,
  //     url: 'https://api-m.sandbox.paypal.com/v2/checkout/orders',
  //     headers: {
  //       'Content-Type': 'application/json',
  //       Authorization: `Bearer ${this.paypalToken}`,
  //     },
  //     data: data,
  //   };
  //   const response = await axios.request(config);

  //   const result: { id: string; link: string } = {
  //     id: response.data['id'],
  //     link: response.data['links'].find((r) => r?.href?.includes('checkoutnow'))
  //       .href,
  //   };

  //   console.log(result);

  //   return result;
  // }

  // async getOrderStatus(id: string) {
  //   const orderDetails = await this.getOrderDetails(id);

  //   return orderDetails.status as TransactionStatusEnum;
  // }

  // async getSubscriptionDetails(id: string) {
  //   let config = {
  //     method: 'get',
  //     maxBodyLength: Infinity,
  //     url: `https://api-m.sandbox.paypal.com/v1/billing/subscriptions/${id}`,
  //     headers: {
  //       Authorization: `Bearer ${this.paypalToken}`,
  //     },
  //   };

  //   const response = await axios.request(config);
  //   console.log(response.data);
  //   return response.data;
  // }

  // async getSubscriptionStatus(id: string) {
  //   const details = await this.getSubscriptionDetails(id);

  //   return details.status as TransactionStatusEnum;
  // }

  // async getOrderDetails(id: string) {
  //   let config = {
  //     method: 'get',
  //     maxBodyLength: Infinity,
  //     url: `https://api-m.sandbox.paypal.com/v2/checkout/orders/${id}`,
  //     headers: {
  //       Authorization: `Bearer ${this.paypalToken}`,
  //     },
  //   };

  //   const response = await axios.request(config);
  //   console.log(response.data);
  //   return response.data;
  // }

  // async capturePayment(id: string) {
  //   console.log(
  //     `https://api-m.sandbox.paypal.com/v2/checkout/orders/${id}/capture`,
  //   );
  //   console.log(this.paypalToken);

  //   await this.getOrderDetails(id);

  //   let config = {
  //     method: 'post',
  //     maxBodyLength: Infinity,
  //     url: `https://api-m.sandbox.paypal.com/v2/checkout/orders/${id}/capture`,
  //     headers: {
  //       'Content-Type': 'application/json',
  //       Prefer: 'return=representation',
  //       Authorization: `Bearer ${this.paypalToken}`,
  //     },
  //   };

  //   const response = await axios.request(config);

  //   console.log(response.data);
  // }

  // async createProduct() {
  //   let data = JSON.stringify({
  //     name: 'PREMIUM',
  //     type: 'DIGITAL',
  //     id: '1123123',
  //   });

  //   let config = {
  //     method: 'post',
  //     maxBodyLength: Infinity,
  //     url: 'https://api-m.sandbox.paypal.com/v1/catalogs/products',
  //     headers: {
  //       'Content-Type': 'application/json',
  //       Authorization: `Bearer ${this.paypalToken}`,
  //     },
  //     data: data,
  //   };

  //   try {
  //     const response = await axios.request(config);

  //     console.log(response.data);
  //   } catch (e) {
  //     console.log(e);
  //   }
  // }

  // async createPlan() {
  //   let data = JSON.stringify({
  //     product_id: '1123123',
  //     name: 'PREMIUM PLAN',
  //     status: 'ACTIVE',
  //     billing_cycles: [
  //       {
  //         frequency: {
  //           interval_unit: 'WEEK',
  //           interval_count: 1,
  //         },
  //         tenure_type: 'REGULAR',
  //         sequence: 1,
  //         total_cycles: 0,
  //         pricing_scheme: {
  //           fixed_price: {
  //             value: '4.99',
  //             currency_code: 'USD',
  //           },
  //         },
  //       },
  //     ],
  //     payment_preferences: {
  //       auto_bill_outstanding: true,
  //       setup_fee: {
  //         value: '4.99',
  //         currency_code: 'USD',
  //       },
  //       setup_fee_failure_action: 'CANCEL',
  //       payment_failure_threshold: 1,
  //     },
  //   });

  //   let config = {
  //     method: 'post',
  //     maxBodyLength: Infinity,
  //     url: 'https://api-m.sandbox.paypal.com/v1/billing/plans',
  //     headers: {
  //       'Content-Type': 'application/json',
  //       Prefer: 'return=representation',
  //       Authorization: `Bearer ${this.paypalToken}`,
  //     },
  //     data: data,
  //   };

  //   try {
  //     await axios.request(config);
  //   } catch (e) {
  //     console.log(e);
  //   }
  // }

  // async getPlans() {
  //   let config = {
  //     method: 'get',
  //     maxBodyLength: Infinity,
  //     url: 'https://api-m.sandbox.paypal.com/v1/billing/plans?page_size=10&page=1&total_required=true',
  //     headers: {
  //       Prefer: 'return=representation',
  //       Authorization: `Bearer ${this.paypalToken}`,
  //     },
  //   };
  //   try {
  //     const response = (await axios.request(config)).data;
  //     console.log(response);
  //   } catch (e) {
  //     console.log(e.response.data);
  //   }
  // }

  // async startSubscription(plan_id: string) {
  //   const axios = require('axios');
  //   const start_time = new Date(
  //     new Date().getTime() + 5 * 1000 * 60,
  //   ).toISOString();
  //   let data = JSON.stringify({
  //     plan_id: plan_id,
  //     start_time: start_time,
  //     application_context: {
  //       return_url: 'https://portfolio.example.invalid/transactions/success',
  //       cancel_url: 'https://portfolio.example.invalid/transactions/failed',
  //     },
  //   });

  //   let config = {
  //     method: 'post',
  //     maxBodyLength: Infinity,
  //     url: 'https://api-m.sandbox.paypal.com/v1/billing/subscriptions',
  //     headers: {
  //       'Content-Type': 'application/json',
  //       Prefer: 'return=representation',
  //       Authorization: `Bearer ${this.paypalToken}`,
  //     },
  //     data: data,
  //   };

  //   const response = await axios.request(config);

  //   const result: { id: string; link: string } = {
  //     id: response.data.id,
  //     link: response.data.links.find((r) => r.href.includes('webapps')).href,
  //   };

  //   return result;
  // }

  // inapp apple
  async createIapTransaction(
    user_id: number,
    iap_product_id: string,
    purchase_id: string,
    req_time?: string,
    device_id?: string,
  ) {
    let funcResponse: {
      message?: string;
      success?: boolean;
      features?: {
        [key: string]: {
          count: number;
          expiry: number;
        };
      };
    } = {};
    await this.transactionRepo.manager.transaction(async (qq) => {
      const priceFetch = (
        await qq.query(
          `
        select
          tp.id,
          tp.desc,
          tp.paypal_plans,
          tp.product_name,
          tp.price,
          tp.show_discount,
          tp.transaction_type,
          tp.product_type,
          tp.expiry_period,
          tp.expiry_period_type,
          tp.count,
          tp.paypal_plan_id
        from
          transaction_plan tp
        where
          tp.apple_product_id=$1
        `,
          [iap_product_id],
        )
      )[0];

      await this.cacheHelperService
        .pushEvent<eventDataListenerNameEnum.device_local_events>(
          `transaction_data_${user_id}_${Math.random()}`,
          {
            engagement_type: `${iap_product_id}_${priceFetch.product_type}_success`,
            eventTIme: new Date(req_time).toISOString(),
            currentPage: null,
            device_id: device_id,
            end_session: false,
            isAppInForeground: false,
            social_apps: null,
            user_id: user_id,
          },
          eventDataListenerNameEnum.device_local_events,
        )
        .catch((e) =>
          globalLogger.error(
            `device_local_events_fail_${e}_ ${JSON.stringify(e)}`,
            e,
          ),
        );

      const transaction_plan_id = priceFetch.id;
      const prices = JSON.parse(priceFetch.price);
      const amount = prices[prices.length - 1];
      const discountedPrice = priceFetch.show_discount
        ? +prices[prices.length - 2]
        : null;

      const prevTransaction = await qq.query(
        `
          select
          tt.transaction_status,
          ff.feature_category,
          upr.count,
          upr.expiry_time
        from
          transaction tt
          
          inner join transaction_plan_products_feature tppf on tppf."transactionPlanId" = tt.transaction_plan_id
          inner join feature ff on ff.id = tppf."featureId"
          inner join user_product_relation upr on upr.user_id = $2
        where
        tt.gateway_ref_id=$1
        and tt.transaction_status='COMPLETED' ::transaction_status_enum
        and  tt.user_id = $2
        `,
        [purchase_id, user_id],
      );

      if (prevTransaction.length) {
        prevTransaction.map((r) => {
          funcResponse.features = mergeProducts(funcResponse.features, {
            [r.feature_category]: {
              count: r.count,
              expiry: r.expiry_time,
            },
          });
        });

        funcResponse.success = true;

        return funcResponse;
      }

      const result = (
        await qq.query(
          `
    INSERT INTO
      transaction(
        user_id,
        transaction_plan_id,
        amount,
        discounted_amt,
        expiry_period,
        transaction_type,
        product_type,
        expiry_period_type,
        transaction_status,
        gateway_ref_id

      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10
      )
        ON CONFLICT (gateway_ref_id) DO UPDATE set transaction_status=EXCLUDED.transaction_status,user_id=EXCLUDED.user_id

    	RETURNING id,transaction_success_time;
      `,
          [
            user_id,
            transaction_plan_id,
            +amount,
            discountedPrice,
            priceFetch.expiry_period,
            priceFetch.transaction_type,
            priceFetch.product_type,
            priceFetch.expiry_period_type,
            TransactionStatusEnum.COMPLETED,
            purchase_id,
          ],
        )
      )[0];

      if (priceFetch.product_type != ProductTypeEnum.coinTransaction) {
        const productData = {
          purchased: priceFetch.product_name,
          price: +amount,
        };
        await slackShareInstance
          .sendSlack(productData, slackChannels.slackTransaction, false)
          .catch((e) =>
            globalLogger.error(
              `slack send transaction error: ${JSON.stringify(e)}`,
              e,
            ),
          );
      }

      await this.userProductRelationsService.alotProducts(
        transaction_plan_id,
        user_id,
        undefined,
        undefined,
        false,
        qq,
        new Date(result.transaction_success_time),
      );
      funcResponse.success = true;
    });

    funcResponse.features = (
      await this.userProductRelationsService.fetchCurrentProducts(user_id)
    ).result;

    return funcResponse;
  }

  async verifyIAP(
    user_id: number,
    token: string,
    purchase_id: string,
    req_time: string,
    device_id: string,
  ) {
    let funcResponse: {
      message?: string;
      success?: boolean;
      features?: {
        [key: string]: {
          count: number;
          expiry: number;
        };
      };
    } = {};
    const tokenData = await recieptExtractPurchaseId(token);
    const product = tokenData.transactions.find(
      (r) =>
        r.transactionId == purchase_id ||
        r.originalTransactionId == purchase_id,
    );

    if (product.originalTransactionId == tokenData.rootTransactionId) {
      funcResponse = await this.createIapTransaction(
        user_id,
        product.productId,
        purchase_id,
        req_time,
        device_id,
      );

      if (Object.keys(funcResponse.features).length) {
        const pnId = (
          await this.transactionRepo.query(
            `
            select
              um.phone_number_id
            from
              user_master um
            where
              um.id = $1
          `,
            [user_id],
          )
        )[0];

        await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.power_user_event>(
          `power_user_event_${purchase_id}_${Math.random()}`,
          {
            event_type: PowerUserEventTypes.product_purchased,
            for_number_id: pnId.phone_number_id,
            invited_number_id: null,
          },
          eventDataListenerNameEnum.power_user_event,
        );
      }
    } else {
      funcResponse.success = false;
      funcResponse.message = ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION;
    }
    return funcResponse;
  }

  isValidEvent(
    event_type: AppleMainNotificationEnum,
    subtype?: AppleSubtypeNotification,
  ) {
    let transactionStatus: TransactionStatusEnum;
    let valid = false;
    const validEvents = [
      AppleMainNotificationEnum.CONSUMPTION_REQUEST, // update the status and make transaction status issue
      AppleMainNotificationEnum.DID_CHANGE_RENEWAL_PREF, // upgrade start a new billing period, downgrade from next billing (not for us as of now)
      AppleMainNotificationEnum.DID_CHANGE_RENEWAL_STATUS,
      AppleMainNotificationEnum.DID_RENEW, // billing recovery failed billing succesed
      AppleMainNotificationEnum.EXPIRED, // BILLING_RETRY due to failed subscription, PRICE_INCREASE (will check)
      AppleMainNotificationEnum.ONE_TIME_CHARGE, // only for sandbox
      AppleMainNotificationEnum.SUBSCRIBED,
      AppleMainNotificationEnum.REFUND,
      AppleMainNotificationEnum.REFUND_DECLINED,
      AppleMainNotificationEnum.REFUND_REVERSED,
      AppleMainNotificationEnum.REVOKE, // not for us
      AppleMainNotificationEnum.DID_FAIL_TO_RENEW, // subtype is empty then stop the services
      AppleMainNotificationEnum.SUBSCRIBED,
    ];

    if (validEvents.includes(event_type)) {
      valid = true;
    }

    const validSubEvents = [
      AppleSubtypeNotification.ACCEPTED,
      AppleSubtypeNotification.AUTO_RENEW_DISABLED,
      AppleSubtypeNotification.AUTO_RENEW_ENABLED,
      AppleSubtypeNotification.INITIAL_BUY,
      AppleSubtypeNotification.BILLING_RECOVERY,
      AppleSubtypeNotification.BILLING_RETRY,
      AppleSubtypeNotification.PRICE_INCREASE,
      AppleSubtypeNotification.RESUBSCRIBE,
      AppleSubtypeNotification.VOLUNTARY,
    ];

    if (subtype) {
      if (validSubEvents.includes(subtype)) {
        valid = true;
      } else {
        valid = false;
      }
    }

    if (valid) {
      if (
        event_type == AppleMainNotificationEnum.DID_RENEW ||
        event_type == AppleMainNotificationEnum.SUBSCRIBED ||
        event_type == AppleMainNotificationEnum.ONE_TIME_CHARGE
      ) {
        transactionStatus = TransactionStatusEnum.APPROVED;
      } else if (event_type == AppleMainNotificationEnum.DID_FAIL_TO_RENEW) {
        transactionStatus = TransactionStatusEnum.SUBSCRIPTION_PAYMENT_FAILED;
      } else if (event_type == AppleMainNotificationEnum.EXPIRED) {
        transactionStatus = TransactionStatusEnum.EXPIRED;
      }
    }

    return { valid, transactionStatus };
  }

  async alotSubcriptionProducts(
    apple_product_id: string,
    transactionId: string,
    orgTransactionId: string,
    subscriptionEndTime: Date,
    successTime: Date,

    eventType: AppleMainNotificationEnum,
    subEventType: AppleSubtypeNotification,
    transactionStatus: TransactionStatusEnum,
  ) {
    const currTransactionDetails = (
      await this.transactionRepo.query(
        `
        select
          tp.id,
          tp.transaction_type,
          tp.product_type,
          tp.count,
          tp.expiry_period,
          tp.price,
          tp.show_discount,
          tp.transaction_expiry_type,
          tp.expiry_period_type,
          tt.user_id org_user_id,
          curr_tt.transaction_status as curr_status,
          um.phone_number_id
        from
        transaction_plan tp
          left join transaction tt on tt.gateway_ref_id = $2
          left join user_master um on um.id=tt.user_id
          left join transaction curr_tt on curr_tt.gateway_ref_id = $3 
        where
          tp.apple_product_id = $1
      `,
        [apple_product_id, orgTransactionId, transactionId],
      )
    )[0];

    if (!currTransactionDetails) {
      throw new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST);
    }

    transactionStatus = transactionStatus || currTransactionDetails.curr_status;

    const prices = JSON.parse(currTransactionDetails.price);

    const response = (
      await this.transactionRepo.query(
        `
        INSERT INTO
  "transaction"(
    transaction_plan_id,
    expiry_period,
    expiry_period_type,
    transaction_type,
    product_type,
    subscription_end_time,
    transaction_success_time,
    count,
    amount,
    discounted_amt,
    transaction_status,
    apple_event_type,
    apple_sub_event_type,
    gateway_ref_id,
    user_id
  )
VALUES
  (
    $1,
    $2,
    $3,
    $4,
    $5,
    $6,
    $7,
    $8,
    $9,
    $10,
    $11,
    $12,
    $13,
    $14,
    $15
  ) ON CONFLICT (gateway_ref_id)
DO
UPDATE
set
  apple_event_type = EXCLUDED.apple_event_type,
  apple_sub_event_type = EXCLUDED.apple_sub_event_type,
  transaction_status = CASE
    WHEN transaction.transaction_status != 'COMPLETED' ::transaction_status_enum THEN EXCLUDED.transaction_status
    ELSE transaction.transaction_status
  END RETURNING id;
          `,
        [
          currTransactionDetails.id,
          currTransactionDetails.expiry_period,
          currTransactionDetails.expiry_period_type,
          currTransactionDetails.transaction_type,
          currTransactionDetails.product_type,
          subscriptionEndTime,
          successTime,
          currTransactionDetails.count,
          prices[prices.length - 1],
          prices[prices.length - 2] || null,
          transactionStatus,
          eventType,
          subEventType,
          transactionId,
          currTransactionDetails.org_user_id,
        ],
      )
    )[0];

    if (currTransactionDetails.phone_number_id) {
      if (transactionStatus == TransactionStatusEnum.APPROVED) {
        await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.power_user_event>(
          `power_user_event_${currTransactionDetails.id}_${Math.random()}`,
          {
            event_type: PowerUserEventTypes.product_purchased,
            for_number_id: currTransactionDetails.phone_number_id,
            invited_number_id: null,
          },
          eventDataListenerNameEnum.power_user_event,
        );
      } else if (
        [
          TransactionStatusEnum.SUBSCRIPTION_PAYMENT_FAILED,
          TransactionStatusEnum.EXPIRED,
        ].includes(transactionStatus)
      ) {
        await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.power_user_event>(
          `power_user_event_${currTransactionDetails.id}_${Math.random()}`,
          {
            event_type: PowerUserEventTypes.product_expired,
            for_number_id: currTransactionDetails.phone_number_id,
            invited_number_id: null,
          },
          eventDataListenerNameEnum.power_user_event,
        );
      }
    }
  }

  async appleWebhook(signedBody: any) {
    const decoded = await appleVerifier.verifyAndDecodeNotification(
      signedBody.signedPayload,
    );

    const isValid = this.isValidEvent(
      decoded.notificationType as AppleMainNotificationEnum,
      decoded?.subtype as AppleSubtypeNotification,
    );

    // verify signature

    const signedTransactionInfo = decoded.data.signedTransactionInfo;
    const signedTransactionInfoDecoded =
      await appleVerifier.verifyAndDecodeTransaction(signedTransactionInfo);
    // const signedTransactionInfoDecoded = {
    //   transactionId: '2000000675266877',
    //   originalTransactionId: '2000000674478300',
    //   webOrderLineItemId: '2000000069603433',
    //   bundleId: 'portfolio.example.invalid',
    //   productId: '11',
    //   subscriptionGroupIdentifier: '21520125',
    //   purchaseDate: 1722616754000,
    //   originalPurchaseDate: 1722577358000,
    //   expiresDate: 1722616934000,
    //   quantity: 1,
    //   type: 'Auto-Renewable Subscription',
    //   inAppOwnershipType: 'PURCHASED',
    //   signedDate: 1722616718032,
    //   environment: 'Sandbox',
    //   transactionReason: 'RENEWAL',
    //   storefront: 'IND',
    //   storefrontId: '143467',
    //   price: 499000,
    //   currency: 'INR',
    // }

    let toCheckSub: JWSRenewalInfoDecodedPayload = {};

    if (decoded.data.signedRenewalInfo) {
      const signedRenewalInfo = decoded.data.signedRenewalInfo;
      toCheckSub = await appleVerifier.verifyAndDecodeRenewalInfo(
        signedRenewalInfo,
      );
      // const signedRenewalInfoDecoded = {
      //   originalTransactionId: '2000000674478300',
      //   autoRenewProductId: '11',
      //   productId: '11',
      //   autoRenewStatus: 0,
      //   signedDate: 1722616718032,
      //   environment: 'Sandbox',
      //   recentSubscriptionStartDate: 1722614774000,
      //   renewalDate: 1722616934000,
      // };
    }
    if (isValid.valid) {
      await this.alotSubcriptionProducts(
        signedTransactionInfoDecoded.productId,
        signedTransactionInfoDecoded.transactionId,
        signedTransactionInfoDecoded.originalTransactionId,
        signedTransactionInfoDecoded.expiresDate
          ? new Date(signedTransactionInfoDecoded.expiresDate)
          : null,
        new Date(),
        decoded.notificationType as AppleMainNotificationEnum,
        decoded.subtype as AppleSubtypeNotification,
        isValid.transactionStatus,
      );
    }
  }

  backendTransactionStatusToFrontend(status: TransactionStatusEnum) {
    switch (status) {
      case TransactionStatusEnum.COMPLETED:
        return FrontendTransactionStatus.success;
      case TransactionStatusEnum.APPROVED:
        return FrontendTransactionStatus.pending;
      case TransactionStatusEnum.SUBSCRIPTION_PAYMENT_FAILED:
        return FrontendTransactionStatus.failed;
      case TransactionStatusEnum.EXPIRED:
        return FrontendTransactionStatus.failed;
    }
  }

  async transactionHistory(user_id: number) {
    const status = [
      TransactionStatusEnum.COMPLETED,
      TransactionStatusEnum.APPROVED,
      TransactionStatusEnum.SUBSCRIPTION_PAYMENT_FAILED,
      TransactionStatusEnum.EXPIRED,
    ];
    const data = await this.transactionRepo.query(
      `
          select
            tt.id,tt.creation_datetime,tt.transaction_success_time,tt.transaction_status,tt.amount
          from
            transaction tt
          where
            tt.user_id = $1
            and tt.transaction_status In (${status.map(
              (r, idx) => `$${idx + 2}`,
            )})
      `,
      [user_id, ...status],
    );
    const toReturn: {
      id: string;
      status: FrontendTransactionStatus;
      subtitle: string;
      time: number;
    }[] = [];

    data.map((r) => {
      toReturn.push({
        id: (r.id * 3).toString(),
        status: this.backendTransactionStatusToFrontend(r.transaction_status),
        subtitle: `$${r.amount}`,
        time: new Date(
          r.transaction_success_time ?? r.creation_datetime,
        ).getTime(),
      });
    });
    return toReturn;
  }
}
