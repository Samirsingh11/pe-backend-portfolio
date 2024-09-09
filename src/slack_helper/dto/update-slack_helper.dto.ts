import { PartialType } from '@nestjs/mapped-types';
import { CreateSlackHelperDto } from './create-slack_helper.dto';

export class UpdateSlackHelperDto extends PartialType(CreateSlackHelperDto) {}
