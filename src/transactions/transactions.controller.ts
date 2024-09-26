import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Headers,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import {
  CreateTransactionDto,
  VerifyPaymentDto,
} from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { SkipAuth } from '../auth/decorators/skip_auth/skip_auth.decorator';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import { jwtDecode } from 'jwt-decode';
import { GetHeaderCustom } from '../auth/decorators/get_headers/get_header.decorator';
import { HeadersKeyEnum } from '../auth/enums/auth.enum';

@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post('pay')
  async pay(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() createTransactionDto: CreateTransactionDto,
    @GetHeaderCustom(HeadersKeyEnum.st) req_time: string,
    @GetHeaderCustom(HeadersKeyEnum.DEVICEID) DEVICEID: string,
  ) {
    return this.transactionsService.createPayment(
      jwtDecoded.user_id,
      createTransactionDto,
      req_time,
      DEVICEID,
    );
  }

  @Post('history')
  async historyData(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    return await this.transactionsService.transactionHistory(
      jwtDecoded.user_id,
    );
  }

  // @Post('verify')
  // verifyPayment(
  //   @JwtProcessed() jwtDecoded: jwtResponseInterface,
  //   @Body() verifyPaymentDto: VerifyPaymentDto,
  // ) {
  //   return this.transactionsService.verifyPayment(
  //     jwtDecoded.user_id,
  //     verifyPaymentDto.id,
  //   );
  // }

  // @Get('check')
  // async getId(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
  //   return this.transactionsService.processPendingPayments(jwtDecoded.user_id);
  // }

  // @SkipAuth()
  // @Get('capture')
  // async capturePay(@Query('token') token: string) {
  //   return this.transactionsService.capturePayment(token);
  // }

  // @SkipAuth()
  // @Post('aifnlafwlwfINFAUEFuefahuafaelfea1o32rouqwfb')
  // webhook(@Body() data: any, @Headers() headers: any) {
  //   this.transactionsService.webhookHandle(data, headers);
  // }

  @SkipAuth()
  @Post('asdjajsfksabfkjsfakjefbajeKBJFAEhafewbhabhaefhbKBHAFEBAKHEFBHKaef')
  webhookApple(@Body() bb: any, @Headers() hh) {
    return this.transactionsService.appleWebhook(bb);
  }

  @Post('iap')
  async verifyIap(
    @Body() data: any,
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @GetHeaderCustom(HeadersKeyEnum.st) req_time: string,
    @GetHeaderCustom(HeadersKeyEnum.DEVICEID) DEVICEID: string,
  ) {
    return await this.transactionsService.verifyIAP(
      jwtDecoded.user_id,
      data.purchase_details.serverVerificationData,
      data.purchase_details.purchase_id,
      req_time,
      DEVICEID,
    );
  }

  // @SkipAuth()
  // @Post('create-payment')
  // async createPayment(@Body() body: { amount: number; paymentType: string }) {
  //   try {
  //     let approvalUrl: string;

  //     if (body.paymentType === 'oneTime') {
  //       approvalUrl = await this.transactionsService.createOneTimePayment(
  //         body.amount,
  //       );
  //     } else if (body.paymentType === 'subscription') {
  //       approvalUrl = await this.transactionsService.createSubscription(
  //         body.amount,
  //       );
  //     } else {
  //       // throw new HttpException('Invalid payment type', HttpStatus.BAD_REQUEST);
  //     }

  //     return { approvalUrl };
  //   } catch (error) {
  //     console.log(error);
  //     // throw new HttpException(
  //     //   'Failed to create PayPal payment',
  //     //   HttpStatus.INTERNAL_SERVER_ERROR,
  //     // );
  //   }
  // }
}
