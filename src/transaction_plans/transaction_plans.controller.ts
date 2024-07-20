import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { TransactionPlansService } from './transaction_plans.service';
import { CreateTransactionPlanDto } from './dto/create-transaction_plan.dto';
import { UpdateTransactionPlanDto } from './dto/update-transaction_plan.dto';

@Controller('transaction-plans')
export class TransactionPlansController {
  constructor(private readonly transactionPlansService: TransactionPlansService) {}

  @Post()
  create(@Body() createTransactionPlanDto: CreateTransactionPlanDto) {
    return this.transactionPlansService.create(createTransactionPlanDto);
  }

  @Get()
  findAll() {
    return this.transactionPlansService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.transactionPlansService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateTransactionPlanDto: UpdateTransactionPlanDto) {
    return this.transactionPlansService.update(+id, updateTransactionPlanDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.transactionPlansService.remove(+id);
  }
}
