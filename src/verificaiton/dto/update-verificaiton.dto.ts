import { PartialType } from '@nestjs/mapped-types';
import { CreateVerificaitonDto } from './create-verificaiton.dto';

export class UpdateVerificaitonDto extends PartialType(CreateVerificaitonDto) {}
