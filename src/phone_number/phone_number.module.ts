import { Module } from '@nestjs/common';
import { PhoneNumberService } from './phone_number.service';
import { PhoneNumberController } from './phone_number.controller';

@Module({
  controllers: [PhoneNumberController],
  providers: [PhoneNumberService]
})
export class PhoneNumberModule {}
