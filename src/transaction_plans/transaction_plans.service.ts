import { Injectable } from '@nestjs/common';
import { CreateTransactionPlanDto } from './dto/create-transaction_plan.dto';
import { UpdateTransactionPlanDto } from './dto/update-transaction_plan.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { TransactionPlan } from './entities/transaction_plan.entity';
import { Repository } from 'typeorm';
import { ProductTypeEnum } from '../transactions/enums/transaction.enum';
import { ImagekitCustomTransformer } from '../utils/imagekitCustomTransformer.util';
import { MainFeaturesEnum } from '../features/enums/features.enum';
// import { title } from 'process';

@Injectable()
export class TransactionPlansService {
  constructor(
    @InjectRepository(TransactionPlan)
    private readonly transactionPlanRepo: Repository<TransactionPlan>,
  ) {}

  async productData() {
    const products = await this.transactionPlanRepo.query(`
      select
  tp.id,
  tp.title_img,
  tp.product_name,
  tp.desc,
  tp.product_type,
  tp.price,
  tp.show_discount,
  tp.apple_product_id,
  tp.prefix_price_text,
  tp.suffic_price_text,
	ff.feature_category
from
  transaction_plan tp
  inner join feature ff on ff.id=tp.main_feature_id
where
  tp.inactive is not true
      `);

    // const products = await this.

    const result: {
      results: {
        id?: number;
        title: string;
        desc: string;
        title_img: string;
        icon_img: string; // only for micro transaction
        price: number;
        discounted_price: number;
        prefix_price_text: string;
        suffic_price_text: string;
        type: ProductTypeEnum;
        ref_product_id: string;
        product_main_category: MainFeaturesEnum;
        is_main_screen: boolean;
      }[];
    } = { results: [] };

    products.map((r) => {
      const priceArr = JSON.parse(r.price);
      const mainPrice = priceArr[priceArr.length - 1];
      const discountedPrice = r.show_discount
        ? priceArr[priceArr.length - 2]
        : null || null;

      result.results.push({
        id: r.id,
        title_img: ImagekitCustomTransformer(r.title_img, {}),
        desc: r.desc,
        icon_img: null,
        title: r.product_name,
        ref_product_id: r.apple_product_id,
        price: mainPrice,
        discounted_price: discountedPrice,
        is_main_screen: [1, 7, 8, 9, 16].includes(r.id),
        prefix_price_text: r.prefix_price_text || 'upgrade for',
        product_main_category: r.feature_category,
        suffic_price_text: r.suffic_price_text,
        type: r.product_type,
      });
    });

    return result;
  }

  async getCoinsPageData() {
    const result: {
      coins_page_title: string;
      coins_page_subtitle: string;
      button_above_text: string;
      products_data: {
        [key: string]: {
          que_page: { title: string; subtitle: string; btn_text: string };
          friends_page: {
            title: string;
            subtitle: string;
            search_field_page: string;
            btn_text: string;
          };
        };
      };
    } = {
      coins_page_subtitle: 'how do i get more coins?',
      coins_page_title: 'answer polls about your friends to win coins.',
      button_above_text: 'buy coins',
      products_data: {
        [MainFeaturesEnum.send_a_d]: {
          que_page: {
            title: 'send a YAP to someone directly',
            subtitle: 'select a YAP you want to send',
            btn_text: 'send',
          },
          friends_page: {
            title: 'send a DRIP to your crush directly',
            subtitle: 'select someone to send a YAP',
            search_field_page: 'search friends',
            btn_text: 'send',
          },
        },
        [MainFeaturesEnum.send_a_q]: {
          que_page: {
            title: 'send a question to someone',
            subtitle: 'select a question you want to send',
            btn_text: 'send',
          },
          friends_page: {
            title: 'send a question to someone',
            subtitle: 'select someone to send the question',
            search_field_page: 'search friends',
            btn_text: 'send',
          },
        },
      },
    };

    return { result };
  }
}
