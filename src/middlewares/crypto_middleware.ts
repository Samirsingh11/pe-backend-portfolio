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

@Injectable()
export class CryptoMiddleware implements NestMiddleware {
  constructor(
    @Inject(KeyVaultService) private readonly keyVaultService: KeyVaultService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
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
      if (res.statusCode >= 500) {
        globalLogger.error(
          `ERROR LOG: ${req.body} ${JSON.stringify(
            req.body,
          )} ,res body: ${JSON.stringify(body)}`,
        );
      }
      if (typeof body === 'object' && body !== null) {
        const auth = req.get('authorization')?.replace('Bearer', '').trim();
        if (auth) tokenInfo = jwtDecode(auth);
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

            originalJson({ encryptedData: encryptedBody });
          })
          .catch((error) => {
            res.setHeader('rs', 'true');
            originalJson(body);
          });

        return res;
      } else {
        return originalJson(body);
      }
    };

    next();
  }
}
