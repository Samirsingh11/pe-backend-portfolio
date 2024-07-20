import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { ContactBookService } from './contact_book.service';
import { CreateContactsInfoDto } from './dto/create-contact_book.dto';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';

@Controller('contacts')
export class ContactBookController {
  constructor(private readonly contactBookService: ContactBookService) {}

  @Post()
  async updateContactBook(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() createContactsInfoDto: CreateContactsInfoDto,
  ) {
    return this.contactBookService.upload_contacts(
      jwtDecoded,
      createContactsInfoDto,
    );
  }
}
