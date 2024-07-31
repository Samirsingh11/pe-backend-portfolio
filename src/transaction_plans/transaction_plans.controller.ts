import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { TransactionPlansService } from './transaction_plans.service';
import { CreateTransactionPlanDto } from './dto/create-transaction_plan.dto';
import { UpdateTransactionPlanDto } from './dto/update-transaction_plan.dto';

@Controller('transaction_plans')
export class TransactionPlansController {
  constructor(
    private readonly transactionPlansService: TransactionPlansService,
  ) {}

  @Get('product')
  async transactionPlan() {
    return this.transactionPlansService.productData();
  }

  @Get('coin_page_data')
  async coinsPageData() {
    return this.transactionPlansService.getCoinsPageData();
  }
}
