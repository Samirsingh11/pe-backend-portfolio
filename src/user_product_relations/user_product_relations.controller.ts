import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { UserProductRelationsService } from './user_product_relations.service';
import { CreateUserProductRelationDto } from './dto/create-user_product_relation.dto';
import { UpdateUserProductRelationDto } from './dto/update-user_product_relation.dto';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';

@Controller('product')
export class UserProductRelationsController {
  constructor(
    private readonly userProductRelationsService: UserProductRelationsService,
  ) {}

  @Get('owned')
  async userProductRelations(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    return this.userProductRelationsService.fetchCurrentProducts(
      jwtDecoded.user_id,
      undefined,
      true,
    );
  }
}
