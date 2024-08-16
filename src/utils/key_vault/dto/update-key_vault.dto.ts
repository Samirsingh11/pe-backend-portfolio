import { PartialType } from '@nestjs/mapped-types';
import { CreateKeyVaultDto } from './create-key_vault.dto';

export class UpdateKeyVaultDto extends PartialType(CreateKeyVaultDto) {}
