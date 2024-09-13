import {
  BadRequestException,
  ConsoleLogger,
  Inject,
  Injectable,
  NestMiddleware,
  InternalServerErrorException,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { KeyVaultService } from '../utils/key_vault/key_vault.service';
import { TokenInfo } from '../auth/interfaces/token_info.interface';
import { HeadersKeyEnum } from '../auth/enums/auth.enum';
import { jwtDecode } from 'jwt-decode';
import { ERROR_MESSAGE } from '../utils/error_message.util';

@Injectable()
export class CryptoMiddleware implements NestMiddleware {
  // private readonly logger = new ConsoleLogger(CryptoMiddleware.name);

  constructor(
    @Inject(KeyVaultService) private readonly keyVaultService: KeyVaultService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const exemptRoutes = ['/rs'];
    // this.logger.debug(`Handling enc/dec: ${req.path}`);

    console.log({ baseUrl: req.baseUrl });
    console.log({ path: req.path });
    if (exemptRoutes.includes(req.baseUrl)) {
      // this.logger.debug('Exempt route, skipping encryption/decryption', {
      //   path: req.path,
      // });
      console.log(`skipping: ${req.baseUrl}`);
      return next();
    }

    let tokenInfo: TokenInfo | undefined;
    const auth = req.get('authorization')?.replace('Bearer', '').trim();
    if (auth) {
      try {
        tokenInfo = jwtDecode(auth);
      } catch (e) {
        // this.logger.error('Failed to decode JWT', e);
        return this.handleError(
          res,
          new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST),
        );
      }
    }

    // Request Decryption
    if (req.body && Object.keys(req.body).length) {
      console.log({ body: req.body });
      if (req.body.encryptedData) {
        try {
          const sendT = req.headers['st'] as string;
          const decryptedData = await this.keyVaultService.decryptAes(
            req.body.encryptedData,
            tokenInfo?.user_id,
            (req.headers[HeadersKeyEnum.DEVICEID] as string) ?? '1',
            sendT ? new Date(sendT) : new Date(),
          );
          req.body = JSON.parse(decryptedData);
        } catch (e) {
          // this.logger.error('Decryption error', e);
          return this.handleError(
            res,
            new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST),
          );
        }
      } else {
        return this.handleError(
          res,
          new BadRequestException(ERROR_MESSAGE.INVALID_REQUEST),
        );
      }
    }

    // Response Encryption
    const originalJson = res.json.bind(res);
    res.json = (body: any) => {
      console.log(`response base url ${res.req.baseUrl}`);
      if (typeof body === 'object' && body !== null) {
        const endTime = new Date();
        this.keyVaultService
          .encryptAes(
            JSON.stringify(body),
            tokenInfo?.user_id,
            (req.headers[HeadersKeyEnum.DEVICEID] as string) ?? '1',
            endTime,
          )
          .then((encryptedBody) => {
            res.setHeader('ct', endTime.getTime());
            originalJson({ encryptedData: encryptedBody });
          })
          .catch((error) => {
            // this.logger.error('Encryption error', error);
            res.setHeader('rs', 'true');
            originalJson({ error: ERROR_MESSAGE.INVALID_REQUEST });
          });
        return res;
      } else {
        return originalJson(body);
      }
    };

    next();
  }

  private handleError(
    res: Response,
    error: BadRequestException | InternalServerErrorException,
  ) {
    const errorResponse = {
      statusCode: error.getStatus(),
      message: error.message,
    };

    this.keyVaultService
      .encryptAes(JSON.stringify(errorResponse), undefined, '1', new Date())
      .then((encryptedBody) => {
        res.status(error.getStatus()).json({ encryptedData: encryptedBody });
      })
      .catch((encryptionError) => {
        // this.logger.error('Failed to encrypt error response', encryptionError);
        res.setHeader('rs', 'true');
        res.status(error.getStatus()).json(errorResponse);
      });
  }
}
