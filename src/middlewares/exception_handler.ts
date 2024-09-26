import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Inject,
  NotImplementedException,
  InternalServerErrorException,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { AxiosError } from 'axios';
import { TypeORMError } from 'typeorm';
import { configService } from '../utils/config_service.util';
import { LoggerFactory, LoggerFactoryIoCAnchor } from '../../lib';
import { ERROR_MESSAGE } from '../utils/error_message.util';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    @Inject(LoggerFactoryIoCAnchor) private loggerFactory: LoggerFactory,
  ) {}
  // private logger = this.loggerFactory.generate({
  //   issuerFilename: __filename,
  // });
  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;

    const ctx = host.switchToHttp();

    if (configService.getValue('ENV') === 'dev' || true) {
      console.log({ exception });
    }

    let error_definition = {};

    if (exception instanceof TypeError || exception instanceof TypeORMError) {
      error_definition = {
        en: exception.name,
        md: exception.message,
        s: exception.stack,
      };
    } else if (exception instanceof AxiosError) {
      error_definition = {
        en: exception.name,
        code: exception.code,
        md: exception.message,
        s: exception.stack,
        e: exception.isAxiosError,
        r: exception.response,
      };
    }

    if (
      !(
        exception instanceof NotFoundException ||
        exception instanceof BadRequestException ||
        exception instanceof ForbiddenException ||
        exception instanceof UnauthorizedException ||
        exception instanceof InternalServerErrorException ||
        exception instanceof NotImplementedException
      )
    ) {
      // this.logger.error(
      //   `ERROR_ERROR: ${exception} ${JSON.stringify(exception)}`,
      // );
      console.log(`ERROR_ERROR: ${exception} ${JSON.stringify(exception)}`);
    }

    const httpStatus =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const responseBody = {
      sc: httpStatus,
      tp: new Date().toISOString(),
      path: httpAdapter.getRequestUrl(ctx.getRequest()),
      r:
        exception instanceof HttpException
          ? exception.getResponse()
          : ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,
      //   * need to log the errors somewhere.
      message:
        exception instanceof NotFoundException ||
        exception instanceof BadRequestException ||
        exception instanceof ForbiddenException ||
        exception instanceof UnauthorizedException ||
        exception instanceof InternalServerErrorException ||
        exception instanceof NotImplementedException
          ? exception.message
          : ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,

      ...error_definition,
    };

    // if you don't want to send message in exceptions add "null" in exception text, this way fontend will not show a banner
    if (responseBody['message'].toLocaleLowerCase() == 'null') {
      delete responseBody['message'];
    }

    httpAdapter.reply(ctx.getResponse(), responseBody, httpStatus);
  }
}
