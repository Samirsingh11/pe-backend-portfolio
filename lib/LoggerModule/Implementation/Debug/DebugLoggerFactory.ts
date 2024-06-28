import { DebugLogger } from './DebugLogger';
import { Logger, LoggerLevel } from '../../Logger';
import {
  LoggerFactory,
  LoggerFactoryGenerateOptions,
} from '../../LoggerFactory';
import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { LoggerModuleOptionsIoCAnchor } from '../../LoggerModuleOptions';
import {
  createLogger,
  format,
  Logger as WinstonLogger,
  transports,
} from 'winston';

const DailyRotateFile = require('winston-daily-rotate-file');
const fsExtra = require('fs-extra');

export interface DebugLoggerFactoryOptions {
  rootPath: string;
  level: LoggerLevel;
}

@Injectable()
export class DebugLoggerFactory implements LoggerFactory, OnModuleDestroy {
  generate(options: LoggerFactoryGenerateOptions): Logger {
    return new DebugLogger({
      filePath: options.issuerFilename,
      rootPath: this.rootPath,
      winstonLogger: this.winstonLogger,
    });
  }

  onModuleDestroy(): void {
    console.log(`Debug logger factory disposed.`);
  }

  constructor(
    @Inject(LoggerModuleOptionsIoCAnchor)
    private options: DebugLoggerFactoryOptions,
  ) {
    this.rootPath = options.rootPath;

    this.winstonLogger = createLogger({
      format: format.combine(
        format.colorize({
          colors: { info: 'blue', error: 'red', debug: 'yellow' },
        }),
        format.timestamp(),
        format.ms(),
        format.simple(),
        format.prettyPrint(),
        format.json({ space: 2 }),
      ),
      level: options.level,
      transports: [new transports.Console()],
    });

    // fsExtra.ensureDirSync(options.rootPath, {
    //   mode: 0o2777,
    // });

    // this.winstonLogger.add(
    //   new DailyRotateFile({
    //     datePattern: 'YYYY-MM-DD',
    //     filename: `${options.rootPath}/combined-samir-%DATE%.log`,
    //     maxFiles: `1d`,
    //   }),
    // );
  }

  private readonly rootPath: string;
  private readonly winstonLogger: WinstonLogger;
}
