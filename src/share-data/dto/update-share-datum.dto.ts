import { PartialType } from '@nestjs/mapped-types';
import { CreateShareDatumDto } from './create-share-datum.dto';

export class UpdateShareDatumDto extends PartialType(CreateShareDatumDto) {}
