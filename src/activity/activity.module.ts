import { forwardRef, Module } from '@nestjs/common';
import { ActivityService } from './activity.service';
import { ActivityController } from './activity.controller';
import { TypeORMError } from 'typeorm';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivitiesOptions } from './entities/activities_options.entity';
import { Activity } from './entities/activity.entity';
import { SearchModule } from '../search/search.module';
import { UserModule } from '../user/user.module';
import { QuestionsModule } from '../questions/questions.module';
import { UserProductRelationsModule } from '../user_product_relations/user_product_relations.module';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';
import { User } from '../user/entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([User]),

    forwardRef(() => SearchModule),
    forwardRef(() => UserModule),
    forwardRef(() => QuestionsModule),
    forwardRef(() => UserProductRelationsModule),
    forwardRef(() => CacheHelperModule),
  ],
  controllers: [ActivityController],
  providers: [ActivityService],
  exports: [ActivityService],
})
export class ActivityModule {}
