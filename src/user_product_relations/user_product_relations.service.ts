import { Injectable } from '@nestjs/common';
import { CreateUserProductRelationDto } from './dto/create-user_product_relation.dto';
import { UpdateUserProductRelationDto } from './dto/update-user_product_relation.dto';

@Injectable()
export class UserProductRelationsService {
  create(createUserProductRelationDto: CreateUserProductRelationDto) {
    return 'This action adds a new userProductRelation';
  }

  findAll() {
    return `This action returns all userProductRelations`;
  }

  findOne(id: number) {
    return `This action returns a #${id} userProductRelation`;
  }

  update(
    id: number,
    updateUserProductRelationDto: UpdateUserProductRelationDto,
  ) {
    return `This action updates a #${id} userProductRelation`;
  }

  remove(id: number) {
    return `This action removes a #${id} userProductRelation`;
  }
}
