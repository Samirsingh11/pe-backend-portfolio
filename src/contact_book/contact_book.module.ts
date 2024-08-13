import { Module, OnModuleInit, forwardRef } from '@nestjs/common';
import { ContactBookService } from './contact_book.service';
import { ContactBookController } from './contact_book.controller';
import { suggestionsController } from './suggestions.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContactBook } from './entities/contact_book.entity';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';
import { SearchModule } from '../search/search.module';
import { UserModule } from '../user/user.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ContactBook]),
    forwardRef(() => CacheHelperModule),
    forwardRef(() => SearchModule),
    forwardRef(() => UserModule),
  ],
  controllers: [ContactBookController, suggestionsController],
  providers: [ContactBookService],
  exports: [ContactBookService],
})
export class ContactBookModule implements OnModuleInit {
  constructor(private contactBookService: ContactBookService) {}

  async onModuleInit() {
  }
}
