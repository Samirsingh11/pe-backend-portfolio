import { AWSCloudWatchLoggerFactoryOptions } from './Implementation/AWS-CloudWatch/AWSCloudWatchLoggerFactory';
import { DebugLoggerFactoryOptions } from './Implementation/Debug/DebugLoggerFactory';
import { GCPLoggerFactoryOptions } from './Implementation/GCP-CloudWatch/GCPLoggerFactory';

interface AWSCloudWatchOptions extends AWSCloudWatchLoggerFactoryOptions {
  type: 'AWS-CloudWatch';
}

interface DebugOptions extends DebugLoggerFactoryOptions {
  type: 'Debug';
}

interface GcpCloudOptions extends GCPLoggerFactoryOptions {
  type: 'Gcp-Cloud-Logs';
}

export type LoggerModuleOptions =
  | AWSCloudWatchOptions
  | DebugOptions
  | GcpCloudOptions;

export const LoggerModuleOptionsIoCAnchor = Symbol(
  'LoggerModuleOptionsIoCAnchor',
);
