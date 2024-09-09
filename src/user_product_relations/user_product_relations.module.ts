import { forwardRef, Module } from '@nestjs/common';
import { UserProductRelationsService } from './user_product_relations.service';
import { UserProductRelationsController } from './user_product_relations.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserProductRelation } from './entities/user_product_relation.entity';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';
import { QuestionsModule } from '../questions/questions.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserProductRelation]),
    forwardRef(() => CacheHelperModule),
    forwardRef(() => QuestionsModule),
  ],
  controllers: [UserProductRelationsController],
  providers: [UserProductRelationsService],
  exports: [UserProductRelationsService],
})
export class UserProductRelationsModule {}
