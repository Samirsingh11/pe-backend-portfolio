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

@Module({
  imports: [
    TypeOrmModule.forFeature([ActivitiesOptions, Activity]),
    forwardRef(() => SearchModule),
    forwardRef(() => UserModule),
    forwardRef(() => QuestionsModule),
  ],
  controllers: [ActivityController],
  providers: [ActivityService],
  exports: [ActivityService],
})
export class ActivityModule {}
