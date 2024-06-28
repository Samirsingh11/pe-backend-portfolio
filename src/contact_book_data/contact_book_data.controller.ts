import { Controller } from '@nestjs/common';
import { ContactBookDataService } from './contact_book_data.service';

@Controller('contact-book-data')
export class ContactBookDataController {
  constructor(private readonly contactBookDataService: ContactBookDataService) {}
}
