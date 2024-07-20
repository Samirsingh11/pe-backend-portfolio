import { Module } from '@nestjs/common';
import { UserProductRelationsService } from './user_product_relations.service';
import { UserProductRelationsController } from './user_product_relations.controller';

@Module({
  controllers: [UserProductRelationsController],
  providers: [UserProductRelationsService]
})
export class UserProductRelationsModule {}
