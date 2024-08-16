import { forwardRef, Module, OnModuleInit } from '@nestjs/common';
import { KeyVaultService } from './key_vault.service';
import { KeyVaultController } from './key_vault.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { KeyVault } from './entities/key_vault.entity';
import { CacheHelperService } from '../../cache_helper/cache_helper.service';
import { CacheHelperModule } from '../../cache_helper/cache_helper.module';

@Module({
  imports: [forwardRef(() => CacheHelperModule)],
  controllers: [KeyVaultController],
})
export class KeyVaultModule {}
