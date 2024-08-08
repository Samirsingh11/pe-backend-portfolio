import { forwardRef, Module, OnModuleInit } from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { TransactionsController } from './transactions.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Transaction } from './entities/transaction.entity';
import { UserProductRelationsModule } from '../user_product_relations/user_product_relations.module';
import { configService } from '../utils/config_service.util';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Transaction]),
    forwardRef(() => UserProductRelationsModule),
    forwardRef(() => CacheHelperModule),
  ],
  controllers: [TransactionsController],
  providers: [TransactionsService],
})
export class TransactionsModule implements OnModuleInit {
  constructor(private readonly transactionService: TransactionsService) {}
  async onModuleInit() {
    // await this.transactionService.verifyIAP();
    // await this.transactionService.createOneTimePaymentPaypalProd(100, 'pre');
    // await this.transactionService.createProduct();
    // await this.transactionService.capturePayment('1DL290572B530111M');
    // await this.transactionService.getOrderDetails('1DL290572B530111M');
  }
}
// 81Y7349853304261W
