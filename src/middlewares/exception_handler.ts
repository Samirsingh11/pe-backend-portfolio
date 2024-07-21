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
import { LoggerFactory, LoggerFactoryIoCAnchor } from 'lib';
import { TypeORMError } from 'typeorm';
import { configService } from '../utils/config_service.util';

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
        name: exception.name,
        message_dev: exception.message,
        stack: exception.stack,
      };
    } else if (exception instanceof AxiosError) {
      error_definition = {
        name: exception.name,
        code: exception.code,
        message_dev: exception.message,
        stack: exception.stack,
        exception: exception.isAxiosError,
        response: exception.response,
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
      statusCode: httpStatus,
      timestamp: new Date().toISOString(),
      path: httpAdapter.getRequestUrl(ctx.getRequest()),
      response:
        exception instanceof HttpException
          ? exception.getResponse()
          : 'something went wrong',
      //   * need to log the errors somewhere.
      message:
        exception instanceof NotFoundException ||
        exception instanceof BadRequestException ||
        exception instanceof ForbiddenException ||
        exception instanceof UnauthorizedException ||
        exception instanceof InternalServerErrorException ||
        exception instanceof NotImplementedException
          ? exception.message
          : 'Something went wrong. Please try again in sometime.',

      ...error_definition,
    };

    // if you don't want to send message in exceptions add "null" in exception text, this way fontend will not show a banner
    if (responseBody['message'].toLocaleLowerCase() == 'null') {
      delete responseBody['message'];
    }

    httpAdapter.reply(ctx.getResponse(), responseBody, httpStatus);
  }
}
