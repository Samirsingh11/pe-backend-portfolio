import { GCPLogger } from './GCPLogger';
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
const fsExtra = require('fs-extra');
const DailyRotateFile = require('winston-daily-rotate-file');
import * as winston from 'winston';
import { LoggingWinston } from '@google-cloud/logging-winston';

export interface GCPLoggerFactoryOptions {
  rootPath: string;
  level: LoggerLevel;
  log_name: string;
  projectId?: string;
  client_email?: string;
  private_key?: string;
  localBackup?: {
    isActive: boolean;
    dir: string;
    retentionDays: number;
  };
  printToConsole?: boolean;
}

@Injectable()
export class GCPLoggerFactory implements LoggerFactory, OnModuleDestroy {
  generate(options: LoggerFactoryGenerateOptions): Logger {
    return new GCPLogger({
      filePath: options.issuerFilename,
      rootPath: this.rootPath,
      winstonLogger: this.winstonLogger,
    });
  }

  onModuleDestroy(): Promise<void> {
    return this.flushAndExit();
  }

  constructor(
    @Inject(LoggerModuleOptionsIoCAnchor)
    private options: GCPLoggerFactoryOptions,
  ) {
    this.rootPath = options.rootPath;

    this.winstonLogger = createLogger({
      format: format.combine(format.timestamp(), format.json()),
      level: options.level,
      transports: [
        new LoggingWinston({
          logName: this.options.log_name,
          projectId: this.options.projectId,
          credentials: {
            client_email: this.options.client_email,
            private_key: this.options.private_key,
          },
        }),
      ],
    });

    if (options.localBackup?.isActive && options.localBackup?.dir) {
      fsExtra.ensureDirSync(options.localBackup?.dir, {
        mode: 0o2777,
      });

      this.winstonLogger.add(
        new DailyRotateFile({
          datePattern: 'YYYY-MM-DD',
          filename: `${options.localBackup?.dir}/combined-%DATE%.log`,
          maxFiles: `${options.localBackup.retentionDays}d`,
        }),
      );

      // this.winstonLogger.add(
      //   new DailyRotateFile({
      //     datePattern: 'YYYY-MM-DD',
      //     filename: `${options.localBackup?.dir}/error-%DATE%.log`,
      //     level: 'error',
      //     maxFiles: `${options.localBackup.retentionDays}d`,
      //   }),
      // );
    }

    if (options.printToConsole) {
      this.winstonLogger.add(
        new transports.Console({
          format: format.combine(
            format.colorize({
              colors: { info: 'blue', error: 'red', debug: 'yellow' },
            }),
            // format.prettyPrint(),
          ),
        }),
      );
    }
  }

  private readonly rootPath: string;
  private readonly winstonLogger: WinstonLogger;

  private flushAndExit(): Promise<void> {
    return new Promise((resolve) => {
      const transport: any = this.winstonLogger.transports.find(
        (t: any) => t.name === 'cloud messaging',
      );

      if (transport) {
        transport.kthxbye(() => {
          console.info('Logs were successfully flushed to GCP Cloud logs.');
          resolve();
        });
      } else {
        resolve();
      }
    });
  }
}
