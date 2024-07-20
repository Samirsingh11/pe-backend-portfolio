import { PartialType } from '@nestjs/mapped-types';
import { CreateUserProductRelationDto } from './create-user_product_relation.dto';

export class UpdateUserProductRelationDto extends PartialType(CreateUserProductRelationDto) {}
