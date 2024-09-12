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
import { weightedRandomSelect } from './utils/weighted_random_select.util';
import createInvoice from './utils/invoice.util';
var serialize = require('serialize-javascript');

import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class ExecutionTrackerInterceptor implements NestInterceptor {
  private static executionOrder: string[] = [];

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const now = Date.now();
    const req = context.switchToHttp().getRequest();

    // Clear execution order at the start of each request
    ExecutionTrackerInterceptor.executionOrder = [];

    // Log middleware execution (assuming middleware has already run)
    req.middlewares?.forEach((middleware: string) => {
      ExecutionTrackerInterceptor.executionOrder.push(
        `Middleware: ${middleware}`,
      );
    });

    // Log guard execution
    context.getClass().name &&
      ExecutionTrackerInterceptor.executionOrder.push(
        `Guard: ${context.getClass().name}`,
      );

    // Log interceptor (this one) execution
    ExecutionTrackerInterceptor.executionOrder.push(
      `Interceptor: ${this.constructor.name}`,
    );

    return next.handle().pipe(
      tap(() => {
        // Log route handler execution
        ExecutionTrackerInterceptor.executionOrder.push(
          `Route Handler: ${context.getHandler().name}`,
        );

        // Log execution order and time
        console.log(
          'Execution Order:',
          ExecutionTrackerInterceptor.executionOrder,
        );
        console.log(`Request-Response Time: ${Date.now() - now}ms`);
      }),
    );
  }
}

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
  const lla = 'samir';
  const test = () => {
    console.log({ lla });
  };
  await app.listen(port);
  console.log(new Date().getTime());

  console.log(
    weightedRandomSelect(
      [1, 2, 3, 4],
      [4.664, 23, 123, 4, 1],
      [9392, 13, 41, 1],
      [1, 2],
      3,
    ),
  );
}
bootstrap();
