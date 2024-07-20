import { Injectable } from '@nestjs/common';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import * as paypal from 'paypal-rest-sdk';
import { configService } from '../utils/config_service.util';

@Injectable()
export class TransactionsService {
  constructor() {
    paypal.configure({
      mode: configService.getValue('PAYPAL_MODE'),
      client_id: configService.getValue('PAYPAL_CLIENT_ID'),
      client_secret: configService.getValue('PAYPAL_CLIENT_SECRET'),
    });
  }
  async createOneTimePayment(amount: number): Promise<string> {
    const create_payment_json = {
      intent: 'sale',
      payer: {
        payment_method: 'paypal',
      },
      redirect_urls: {
        return_url: 'https://portfolio.example.invalid/success',
        cancel_url: 'https://portfolio.example.invalid/failed',
      },
      transactions: [
        {
          item_list: {
            items: [
              {
                name: 'item',
                sku: 'item',
                price: amount.toString(),
                currency: 'USD',
                quantity: 1,
              },
            ],
          },
          amount: {
            currency: 'USD',
            total: amount.toString(),
          },
          description: 'This is a one-time payment.',
        },
      ],
    };

    return new Promise((resolve, reject) => {
      paypal.payment.create(create_payment_json, (error, payment) => {
        if (error) {
          reject(error);
        } else {
          const approvalUrl = payment.links.find(
            (link) => link.rel === 'approval_url',
          ).href;
          resolve(approvalUrl);
        }
      });
    });
  }

  async createSubscription(amount: number): Promise<string> {
    const billingPlanAttributes = {
      name: 'Simple Plan',
      description:
        'Plan with one regular payment definition, minimal merchant preferences, and no shipping fees or tax.',
      type: 'INFINITE',
      payment_definitions: [
        {
          name: 'Regular payment definition',
          type: 'REGULAR',
          frequency: 'MONTH',
          frequency_interval: '1',
          amount: {
            value: '100',
            currency: 'USD',
          },
          cycles: '0',
        },
      ],
      merchant_preferences: {
        return_url: 'https://example.com',
        cancel_url: 'https://example.com/cancel',
      },
    };
    // const billingPlanAttributes = {
    //   name: 'Monthly Subscription',
    //   description: 'Monthly subscription plan',
    //   type: 'INFINITE',
    //   payment_definitions: [
    //     {
    //       name: 'Monthly Subscription',
    //       type: 'REGULAR',
    //       frequency: 'MONTH',
    //       frequency_interval: '1',
    //       amount: {
    //         currency: 'USD',
    //         value: amount.toString(),
    //       },
    //       cycles: '0',
    //     },
    //   ],
    //   merchant_preferences: {
    //     return_url: 'YOUR_SUCCESS_URL',
    //     cancel_url: 'YOUR_CANCEL_URL',
    //     auto_bill_amount: 'YES',
    //     initial_fail_amount_action: 'CONTINUE',
    //     max_fail_attempts: '3',
    //   },
    // };

    return new Promise((resolve, reject) => {
      paypal.billingPlan.create(billingPlanAttributes, (error, billingPlan) => {
        if (error) {
          reject(error);
        } else {
          paypal.billingPlan.update(
            billingPlan.id,
            [
              {
                op: 'replace',
                path: '/',
                value: {
                  state: 'ACTIVE',
                },
              },
            ],
            (error) => {
              if (error) {
                reject(error);
              } else {
                const subscriptionAttributes = {
                  name: 'Monthly Subscription Agreement',
                  description: 'Monthly subscription agreement',
                  start_date: new Date(
                    Date.now() + 24 * 60 * 60 * 1000,
                  ).toISOString(),
                  plan: {
                    id: billingPlan.id,
                  },
                  payer: {
                    payment_method: 'paypal',
                  },
                };

                paypal.billingAgreement.create(
                  subscriptionAttributes,
                  (error, billingAgreement) => {
                    if (error) {
                      reject(error);
                    } else {
                      const approvalUrl = billingAgreement.links.find(
                        (link) => link.rel === 'approval_url',
                      ).href;
                      resolve(approvalUrl);
                    }
                  },
                );
              }
            },
          );
        }
      });
    });
  }
}
