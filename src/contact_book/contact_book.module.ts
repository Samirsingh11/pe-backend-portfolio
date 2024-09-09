import { Module, OnModuleInit, forwardRef } from '@nestjs/common';
import { ContactBookService } from './contact_book.service';
import { ContactBookController } from './contact_book.controller';
import { suggestionsController } from './suggestions.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContactBook } from './entities/contact_book.entity';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';
import { SearchModule } from '../search/search.module';
import { UserModule } from '../user/user.module';
import { UserProductRelation } from '../user_product_relations/entities/user_product_relation.entity';
import { UserProductRelationsModule } from '../user_product_relations/user_product_relations.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ContactBook]),
    forwardRef(() => CacheHelperModule),
    forwardRef(() => SearchModule),
    forwardRef(() => UserModule),
    forwardRef(() => UserProductRelationsModule),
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
