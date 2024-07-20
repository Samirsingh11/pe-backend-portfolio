import { forwardRef, Module } from '@nestjs/common';
import { QuestionsService } from './questions.service';
import { QuestionsController } from './questions.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Question } from './entities/question.entity';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';
import { SearchModule } from '../search/search.module';
import { ContactBookModule } from '../contact_book/contact_book.module';
import { UserModule } from '../user/user.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Question]),
    forwardRef(() => CacheHelperModule),
    forwardRef(() => SearchModule),
    forwardRef(() => ContactBookModule),
    forwardRef(() => UserModule),
  ],
  controllers: [QuestionsController],
  providers: [QuestionsService],
  exports: [QuestionsService],
})
export class QuestionsModule {}
