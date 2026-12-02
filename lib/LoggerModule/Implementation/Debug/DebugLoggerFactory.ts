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

    const customFormat = format.printf(
      ({ level, message, timestamp, ms, ...metadata }) => {
        let parsedMessage;
        try {
          parsedMessage = JSON.parse(String(message));
        } catch (error) {
          parsedMessage = { message };
        }

        const colorize = (text: string, color: string) => {
          const colors = {
            blue: '\x1b[34m',
            red: '\x1b[31m',
            yellow: '\x1b[33m',
            reset: '\x1b[0m',
          };
          return `${colors[color]}${text}${colors.reset}`;
        };

        const levelColor =
          level === 'error' ? 'red' : level === 'warn' ? 'yellow' : 'blue';

        let output = `${colorize(`[${level.toUpperCase()}]`, levelColor)} `;
        output += `${timestamp} ${ms}\n`;
        output += `📁 ${metadata.loggingFilePath}\n`;

        if (
          parsedMessage.type &&
          parsedMessage.method &&
          parsedMessage.originalUrl
        ) {
          output += `📝 ${parsedMessage.type} ${parsedMessage.method} ${parsedMessage.originalUrl}\n`;
        }

        if (parsedMessage.statusCode) {
          output += `🔢 Status: ${colorize(
            parsedMessage.statusCode.toString(),
            levelColor,
          )}\n`;
        }

        if (parsedMessage.resp_time) {
          output += `⏱️  Response Time: ${parsedMessage.resp_time}\n`;
        }

        if (parsedMessage.request) {
          output += '📥 Request:\n';
          output += `   Headers: ${JSON.stringify(
            parsedMessage.request.headers,
            null,
            2,
          ).replace(/\n/g, '\n   ')}\n`;
          output += `   Query: ${JSON.stringify(
            parsedMessage.request.query,
            null,
            2,
          ).replace(/\n/g, '\n   ')}\n`;
          output += `   Params: ${JSON.stringify(
            parsedMessage.request.param,
            null,
            2,
          ).replace(/\n/g, '\n   ')}\n`;
          output += `   Body: ${JSON.stringify(
            parsedMessage.request.body,
            null,
            2,
          ).replace(/\n/g, '\n   ')}\n`;
        }

        if (parsedMessage.response) {
          output += '📤 Response:\n';
          output += `   Body: ${JSON.stringify(
            parsedMessage.response.body,
            null,
            2,
          ).replace(/\n/g, '\n   ')}\n`;
        }

        return output;
      },
    );

    this.winstonLogger = createLogger({
      format: format.combine(
        format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        format.ms(),
        customFormat,
      ),
      level: options.level,
      transports: [new transports.Console()],
    });

    // Uncomment these lines if you want to enable file logging
    // fsExtra.ensureDirSync(options.rootPath, { mode: 0o2777 });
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
