import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { ContactBookService } from './contact_book.service';
import { CreateContactBookDto } from './dto/create-contact_book.dto';
import { UpdateContactBookDto } from './dto/update-contact_book.dto';

@Controller('contact-book')
export class ContactBookController {
  constructor(private readonly contactBookService: ContactBookService) {}

  @Post()
  create(@Body() createContactBookDto: CreateContactBookDto) {
    return this.contactBookService.create(createContactBookDto);
  }

  @Get()
  findAll() {
    return this.contactBookService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.contactBookService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateContactBookDto: UpdateContactBookDto) {
    return this.contactBookService.update(+id, updateContactBookDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.contactBookService.remove(+id);
  }
}
