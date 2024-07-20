import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { SkipAuth } from '../auth/decorators/skip_auth/skip_auth.decorator';

@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @SkipAuth()
  @Post('create-payment')
  async createPayment(@Body() body: { amount: number; paymentType: string }) {
    try {
      let approvalUrl: string;

      if (body.paymentType === 'oneTime') {
        approvalUrl = await this.transactionsService.createOneTimePayment(
          body.amount,
        );
      } else if (body.paymentType === 'subscription') {
        approvalUrl = await this.transactionsService.createSubscription(
          body.amount,
        );
      } else {
        // throw new HttpException('Invalid payment type', HttpStatus.BAD_REQUEST);
      }

      return { approvalUrl };
    } catch (error) {
      console.log(error);
      // throw new HttpException(
      //   'Failed to create PayPal payment',
      //   HttpStatus.INTERNAL_SERVER_ERROR,
      // );
    }
  }
}
