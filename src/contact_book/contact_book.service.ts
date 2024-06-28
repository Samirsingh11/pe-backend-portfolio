import { Injectable } from '@nestjs/common';
import { CreateContactBookDto } from './dto/create-contact_book.dto';
import { UpdateContactBookDto } from './dto/update-contact_book.dto';

@Injectable()
export class ContactBookService {
  create(createContactBookDto: CreateContactBookDto) {
    return 'This action adds a new contactBook';
  }

  findAll() {
    return `This action returns all contactBook`;
  }

  findOne(id: number) {
    return `This action returns a #${id} contactBook`;
  }

  update(id: number, updateContactBookDto: UpdateContactBookDto) {
    return `This action updates a #${id} contactBook`;
  }

  remove(id: number) {
    return `This action removes a #${id} contactBook`;
  }
}
