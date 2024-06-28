import { PartialType } from '@nestjs/mapped-types';
import { CreateContactBookDto } from './create-contact_book.dto';

export class UpdateContactBookDto extends PartialType(CreateContactBookDto) {}
