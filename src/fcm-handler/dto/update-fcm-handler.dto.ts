import { PartialType } from '@nestjs/mapped-types';
import { CreateFcmHandlerDto } from './create-fcm-handler.dto';

export class UpdateFcmHandlerDto extends PartialType(CreateFcmHandlerDto) {}
