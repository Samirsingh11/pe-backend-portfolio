import {
  Inject,
  MiddlewareConsumer,
  Module,
  NestModule,
  OnModuleInit,
  ValidationPipe,
} from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import dbConfiguration from './utils/orm.config';
import { UserModule } from './user/user.module';
import { VerificaitonModule } from './verificaiton/verificaiton.module';
import { PhaseOfLifeModule } from './phase_of_life/phase_of_life.module';
import { InstitutionModule } from './institution/institution.module';
import { ActivityModule } from './activity/activity.module';
import { ImgHelperModule } from './img_helper/img_helper.module';
import { PhoneNumberModule } from './phone_number/phone_number.module';
import { QuestionsModule } from './questions/questions.module';
import { ContactBookModule } from './contact_book/contact_book.module';
import { ContactBookDataModule } from './contact_book_data/contact_book_data.module';
import { CacheHelperModule } from './cache_helper/cache_helper.module';
import { configService } from './utils/config_service.util';
import { RedisModule } from '@liaoliaots/nestjs-redis';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { LocationModule } from './location/location.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { Constants } from './auth/constants/jwt_constants.constant';
import { RelationsModule } from './relations/relations.module';
import { SearchModule } from './search/search.module';
import { LoggerFactory, LoggerFactoryIoCAnchor, LoggerModule } from '../lib';
import { UserProductRelationsModule } from './user_product_relations/user_product_relations.module';
import { TransactionsModule } from './transactions/transactions.module';
import { FeaturesModule } from './features/features.module';
import { TransactionPlansModule } from './transaction_plans/transaction_plans.module';
import { AllExceptionsFilter } from './middlewares/exception_handler';

import { FeedNotifsModule } from './feed_notifs/feed_notifs.module';
import { FcmHandlerModule } from './fcm-handler/fcm-handler.module';
import { ShareDataModule } from './share-data/share-data.module';
import { ReportModule } from './report/report.module';
import { LinksDataModule } from './links_data/links_data.module';
import { CryptoMiddleware } from './middlewares/crypto_middleware';
import { KeyVaultService } from './utils/key_vault/key_vault.service';
import { KeyVault } from './utils/key_vault/entities/key_vault.entity';
import { KeyVaultModule } from './utils/key_vault/key_vault.module';
import { KeyVaultController } from './utils/key_vault/key_vault.controller';
import { SlackHelperModule } from './slack_helper/slack_helper.module';
import { ConstantsModule } from './constants/constants.module';
import { LoggerMiddleware } from './middlewares/logger_middleware';
import { Activity } from './activity/entities/activity.entity';
import { ActivitiesOptions } from './activity/entities/activities_options.entity';

export let globalLogger: ReturnType<LoggerFactory['generate']>;

export function initGlobalLogger(loggerFactory: LoggerFactory) {
  globalLogger = loggerFactory.generate({
    issuerFilename: 'global',
  });
}

@Module({
  imports: [
    LoggerModule.forRoot({
      type: 'Gcp-Cloud-Logs',
      level: 'debug',
      log_name: configService.getValue('GCP_NETWORK_STREAM_NAME'),
      rootPath: __filename,
      projectId: configService.getValue('GCS_STORAGE_PROJECT_ID'),
      client_email: configService.getValue('GCS_STORAGE_CLIENT_EMAIL'),
      private_key: Buffer.from(
        configService.getValue('GCS_STORAGE_PRIVATE_KEY'),
        'base64',
      ).toString('utf-8'),
      printToConsole: configService.getValue('ENV') === 'dev' ? null : null,
    }),
    TypeOrmModule.forFeature([KeyVault]),
    AuthModule,
    UserModule,
    VerificaitonModule,
    PhaseOfLifeModule,
    InstitutionModule,
    CacheHelperModule,
    ActivityModule,
    ImgHelperModule,
    PhoneNumberModule,
    QuestionsModule,
    ContactBookModule,
    ContactBookDataModule,
    JwtModule.register({
      secret: Constants.jwt_secret,
      signOptions: { expiresIn: Constants.tokenExpiry },
    }),
    RedisModule.forRoot({
      config: [
        {
          host: configService.getValue('REDIS_YAP_IND_1_MASTER_HOST'),
          port: 6379,
          password: configService.getValue('REDIS_YAP_IND_1_AUTH_TOKEN'),
        },
        {
          namespace: 'replica',
          host: configService.getValue('REDIS_YAP_IND_1_READ_HOST'),
          port: 6379,
          password: configService.getValue('REDIS_YAP_IND_1_AUTH_TOKEN'),
        },
      ],
      readyLog: true,
      errorLog: true,
    }),
    ConfigModule.forRoot({
      isGlobal: true,
      load: [dbConfiguration],
    }),
    ConfigModule,
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => ({
        ...configService.get('database'),
        autoLoadEntities: true,
      }),
    }),
    LocationModule,
    RelationsModule,
    SearchModule,
    UserProductRelationsModule,
    TransactionsModule,
    FeaturesModule,
    TransactionPlansModule,

    FeedNotifsModule,

    FcmHandlerModule,

    ShareDataModule,

    ReportModule,

    LinksDataModule,

    SlackHelperModule,

    ConstantsModule,
  ],
  controllers: [AppController, KeyVaultController],
  providers: [
    AppService,
    KeyVaultService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_PIPE,
      useClass: ValidationPipe,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule implements NestModule, OnModuleInit {
  constructor(
    @Inject(LoggerFactoryIoCAnchor) private loggerFactory: LoggerFactory,
  ) {}

  onModuleInit() {
    initGlobalLogger(this.loggerFactory);
  }

  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CryptoMiddleware, LoggerMiddleware).forRoutes('*');
  }

  private logger = this.loggerFactory.generate({
    issuerFilename: __filename,
  });
}
