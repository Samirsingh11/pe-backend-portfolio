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
import { GoldenTimeData } from './entities/golden_time.entity';
import { RevealToCategoryData } from './entities/reveal_to_category.entity';
import { SkipToAttemptData } from './entities/skip_to_attempt.entity';
import { UserPreferredCategories } from './entities/user_preferred_categories.entity';
import { QuestionCategory } from '../questions/entities/questions_category.entity';
import { ImgHelperModule } from '../img_helper/img_helper.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      GoldenTimeData,
      RevealToCategoryData,
      SkipToAttemptData,
      UserPreferredCategories,
    ]),
    forwardRef(() => CacheHelperModule),
    forwardRef(() => SearchModule),
    forwardRef(() => ImgHelperModule),
  ],
  controllers: [UserController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
