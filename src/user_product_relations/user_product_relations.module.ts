import { Module } from '@nestjs/common';
import { UserProductRelationsService } from './user_product_relations.service';
import { UserProductRelationsController } from './user_product_relations.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserProductRelation } from './entities/user_product_relation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([UserProductRelation])],
  controllers: [UserProductRelationsController],
  providers: [UserProductRelationsService],
  exports: [UserProductRelationsService],
})
export class UserProductRelationsModule {}
