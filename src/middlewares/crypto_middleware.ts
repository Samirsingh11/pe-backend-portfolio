import {
  ConsoleLogger,
  Inject,
  Injectable,
  NestMiddleware,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { KeyVaultService } from '../utils/key_vault/key_vault.service';
import { TokenInfo } from '../auth/interfaces/token_info.interface';
import { HeadersKeyEnum } from '../auth/enums/auth.enum';
import { jwtDecode } from 'jwt-decode';
import { globalLogger } from '../app.module';
import { LoggerMiddleware } from './logger_middleware';
import { configService } from '../utils/config_service.util';
import { Logger, LoggerFactory, LoggerFactoryIoCAnchor } from '../../lib';
import { classToPlain } from 'class-transformer';
import { CustomJwtStrategyVerifier } from '../utils/customJwtVerify.util';

@Injectable()
export class CryptoMiddleware implements NestMiddleware {
  private logger: Logger;
  constructor(
    @Inject(KeyVaultService) private readonly keyVaultService: KeyVaultService,
    @Inject(LoggerFactoryIoCAnchor) private loggerFactory: LoggerFactory,
  ) {
    this.logger = this.loggerFactory.generate({
      issuerFilename: __filename,
    });
  }

  async use(req: Request, res: Response, next: NextFunction) {
    const requestStart = Date.now();
    const exemptRoutes = ['/rs'];
    // console.log(`handling enc/desc: ${req.path}`);

    if (exemptRoutes.includes(req.baseUrl)) {
      return next();
    }
    const auth = req.get('authorization')?.replace('Bearer', '').trim();
    let tokenInfo: TokenInfo;
    if (auth) tokenInfo = jwtDecode(auth);

    if (req.body && req.body.encryptedData) {
      try {
        const sendT = req.headers['st'] as string;
        const decryptedData = await this.keyVaultService.decryptAes(
          req.body.encryptedData,
          tokenInfo?.user_id,
          req.headers[HeadersKeyEnum.DEVICEID] as string,
          new Date(sendT),
        );
        req.body = JSON.parse(decryptedData);
      } catch (e) {
        console.log(`error,${e}`);
        res.setHeader('rs', 'true');
        throw e;
      }
    }

    const originalJson = res.json.bind(res);

    res.json = (body: any) => {
      // log response
      const responseLog = this.createResponseLog(
        req,
        res.statusCode,
        requestStart,
        this.sanitizeUser(req.user),
        body,
      );
      if (!req.originalUrl.includes('events')) this.logResponse(responseLog);
      // if (res.statusCode >= 500) {
      //   globalLogger.error(
      //     `ERROR LOG: ${req.body} ${JSON.stringify(
      //       req.body,
      //     )} ,res body: ${JSON.stringify(body)}`,
      //   );
      // }
      if (typeof body === 'object' && body !== null) {
        const auth = req.get('authorization')?.replace('Bearer', '').trim();
        try {
          if (auth) tokenInfo = CustomJwtStrategyVerifier(auth);

          const endTime = new Date();
          this.keyVaultService
            .encryptAes(
              JSON.stringify(body),
              tokenInfo?.user_id,
              req.headers[HeadersKeyEnum.DEVICEID] as string,
              endTime,
            )
            .then((encryptedBody) => {
              res.setHeader('ct', endTime.getTime());

              originalJson({
                encryptedData: encryptedBody,
              });
            })
            .catch((error) => {
              console.log({ error });
              res.setHeader('rs', 'true');
              originalJson({});
            });
        } catch (e) {
          console.log({ e });
          res.setHeader('rs', 'true');
          originalJson({});
        }

        return res;
      } else {
        return originalJson(body);
      }
    };

    next();
  }

  private sanitizeUser(user: any) {
    if (user && user['user']) {
      const sanitizedUser = { ...user };
      sanitizedUser['user'] = { ...sanitizedUser['user'] };
      sanitizedUser['user']['hashed'] = sanitizedUser.user.access_token;
      delete sanitizedUser['user']['access_token'];
      return classToPlain(sanitizedUser);
    }
    return {};
  }

  sizeInKB = (obj) => Buffer.from(JSON.stringify(obj)).length / 1024;

  limitDataSize = (data, maxSizeKB = 255) => {
    let result = { ...data };
    let currentSize = this.sizeInKB(result);

    if (currentSize <= maxSizeKB) {
      return result;
    }

    if (result.response && result.response.body) {
      const responseBodyString = JSON.stringify(result.response.body);
      const excessKB = currentSize - maxSizeKB;
      const excessBytes = excessKB * 1024;

      const charsToRemove =
        Math.ceil(
          excessBytes *
            (responseBodyString.length /
              Buffer.from(responseBodyString).length),
        ) + 5;

      if (charsToRemove < responseBodyString.length) {
        const trimmedString =
          responseBodyString.slice(0, -charsToRemove) + '"..."';
        result.response.body = JSON.parse(trimmedString);
      } else {
        result.response.body = 'Response body too large to include';
      }

      currentSize = this.sizeInKB(result);

      if (currentSize > maxSizeKB) {
        delete result.request.body;
        delete result.request.headers;
      }
    }

    return result;
  };

  private createResponseLog(
    req: Request,
    statusCode: number,
    requestStart: number,
    user: any,
    responseBody: any,
  ) {
    const isProd = configService.getValue('ENV') == 'prod';
    const originalIp =
      req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    const data = {
      type: process.env.ENV,
      method: req.method,
      originalUrl: req.originalUrl,
      originalIp,
      userAgent,
      statusCode: statusCode,
      resp_time: `${Date.now() - requestStart}ms`,
      request: {
        headers: req.headers,
        query: req.query,
        param: req.params,
        body: req.body ? JSON.stringify(req.body).substring(0, 1000) : '',
        user: user,
      },
      response: {
        body: responseBody,
      },
    };

    return this.limitDataSize(data);
  }

  private parseBody(body: string) {
    try {
      return JSON.parse(body);
    } catch (e) {
      return body;
    }
  }

  private logResponse(responseLog: any) {
    const { statusCode } = responseLog;
    if (statusCode >= 200 && statusCode < 300) {
      this.logger.info(responseLog);
    } else if (statusCode >= 400 && statusCode < 500) {
      this.logger.warn(responseLog);
    } else if (statusCode >= 500) {
      this.logger.error(responseLog);
    }
  }
}
