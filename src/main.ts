import { NestFactory, Reflector } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { configService } from './utils/config_service.util';
import {
  appleVerifier,
  recieptExtractPurchaseId,
} from './utils/apple_iap_helper.util';
import { jwtDecode } from 'jwt-decode';
import { prepareKeys } from './utils/prepare_keys';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    cors: true,
  });
  app.enableCors();
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
  app.useGlobalPipes(new ValidationPipe({ transform: true }));
  app.use(json({ limit: '100mb' }));
  app.use(urlencoded({ extended: true, limit: '100mb' }));
  app.use(helmet());

  const port = process.env.PORT || 3000;

  await app.listen(port);
  console.log(new Date().getTime());
}
bootstrap();
