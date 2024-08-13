import { PartialType } from '@nestjs/mapped-types';
import { CreateLinksDatumDto } from './create-links_datum.dto';

export class UpdateLinksDatumDto extends PartialType(CreateLinksDatumDto) {}
