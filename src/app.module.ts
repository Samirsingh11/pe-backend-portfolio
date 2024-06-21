import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { VerificaitonModule } from './verificaiton/verificaiton.module';
import { PhaseOfLifeModule } from './phase_of_life/phase_of_life.module';
import { InstitutionModule } from './institution/institution.module';
import { CacheHelperModule } from './cache-helper/cache-helper.module';
import { ActivityModule } from './activity/activity.module';
import { CacheHelperModule } from './cache_helper/cache_helper.module';
import { ImgHelperModule } from './img_helper/img_helper.module';

@Module({
  imports: [AuthModule, UserModule, VerificaitonModule, PhaseOfLifeModule, InstitutionModule, CacheHelperModule, ActivityModule, ImgHelperModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
