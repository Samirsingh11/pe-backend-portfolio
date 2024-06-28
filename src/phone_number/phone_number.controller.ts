import { Controller } from '@nestjs/common';
import { PhoneNumberService } from './phone_number.service';

@Controller('phone-number')
export class PhoneNumberController {
  constructor(private readonly phoneNumberService: PhoneNumberService) {}
}
