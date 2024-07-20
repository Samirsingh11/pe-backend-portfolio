import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { UserProductRelationsService } from './user_product_relations.service';
import { CreateUserProductRelationDto } from './dto/create-user_product_relation.dto';
import { UpdateUserProductRelationDto } from './dto/update-user_product_relation.dto';

@Controller('user-product-relations')
export class UserProductRelationsController {
  constructor(private readonly userProductRelationsService: UserProductRelationsService) {}

  @Post()
  create(@Body() createUserProductRelationDto: CreateUserProductRelationDto) {
    return this.userProductRelationsService.create(createUserProductRelationDto);
  }

  @Get()
  findAll() {
    return this.userProductRelationsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.userProductRelationsService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateUserProductRelationDto: UpdateUserProductRelationDto) {
    return this.userProductRelationsService.update(+id, updateUserProductRelationDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.userProductRelationsService.remove(+id);
  }
}
