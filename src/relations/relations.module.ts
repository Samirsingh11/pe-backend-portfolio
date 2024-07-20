import { Module, forwardRef } from '@nestjs/common';
import { RelationsService } from './relations.service';
import { RelationsController } from './relations.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Relation } from './entities/relation.entity';
import { SearchModule } from '../search/search.module';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';
import { UserModule } from '../user/user.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Relation]),
    forwardRef(() => SearchModule),
    forwardRef(() => CacheHelperModule),
    forwardRef(() => UserModule),
  ],
  controllers: [RelationsController],
  providers: [RelationsService],
})
export class RelationsModule {}
