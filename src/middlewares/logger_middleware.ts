import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NestMiddleware,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { classToPlain } from 'class-transformer';
import { LoggerFactory, LoggerFactoryIoCAnchor } from 'lib';
import { Logger } from '../../lib/index';
import { ConfigService } from '@nestjs/config';
import { configService } from '../utils/config_service.util';

class TooManyRequestsException extends HttpException {
  constructor() {
    super(
      'Too many requests! Please try again in some time.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  private logger: Logger;

  constructor(
    @Inject(LoggerFactoryIoCAnchor) private loggerFactory: LoggerFactory,
  ) {
    this.logger = this.loggerFactory.generate({
      issuerFilename: __filename,
    });
  }

  use(req: Request, res: Response, next: NextFunction) {
    const requestStart = Date.now();

    if (req['rate_limited']) {
      this.handleRateLimitedRequest(req, requestStart);
      return next(new TooManyRequestsException());
    }

    this.setupResponseLogging(res, req, requestStart);

    next();
  }

  private handleRateLimitedRequest(req: Request, requestStart: number) {
    const user = this.sanitizeUser(req.user);
    const responseLog = this.createResponseLog(
      req,
      429,
      requestStart,
      user,
      'Too many requests! Please try again in some time.',
    );
    this.logger.error(JSON.stringify(responseLog));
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

  private setupResponseLogging(
    res: Response,
    req: Request,
    requestStart: number,
  ) {
    const originalWrite = res.write;
    const originalEnd = res.end;
    const chunks: Buffer[] = [];

    res.write = function (chunk: any, ...args: any[]): boolean {
      if (chunk) {
        chunks.push(Buffer.from(chunk));
      }
      return originalWrite.apply(res, [chunk, ...args]);
    };

    res.end = function (chunk: any, ...args: any[]): Response {
      if (chunk) {
        chunks.push(Buffer.from(chunk));
      }
      const body = Buffer.concat(chunks).toString('utf8');
      const responseLog = this.createResponseLog(
        req,
        res.statusCode,
        requestStart,
        this.sanitizeUser(req.user),
        this.parseBody(body),
      );
      if (!req.originalUrl.includes('events')) this.logResponse(responseLog);
      return originalEnd.apply(res, [chunk, ...args]);
    }.bind(this);
  }

  private createResponseLog(
    req: Request,
    statusCode: number,
    requestStart: number,
    user: any,
    responseBody: any,
  ) {
    const isProd = configService.getValue('ENV') == 'prod';
    const data = {
      type: process.env.ENV,
      method: req.method,
      originalUrl: req.originalUrl,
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

    if (isProd) {
      delete data.request;
      delete data.request;
    }

    return data;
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
