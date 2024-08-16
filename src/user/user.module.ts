import { Module, OnModuleInit, forwardRef } from '@nestjs/common';
import { UserService } from './user.service';
import { UserController } from './user.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';
import { JwtModule } from '@nestjs/jwt';
import { Constants } from '../auth/constants/jwt_constants.constant';
import { SearchModule } from '../search/search.module';
import { KeyVaultService } from '../utils/key_vault/key_vault.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    forwardRef(() => CacheHelperModule),
    forwardRef(() => SearchModule),
  ],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
