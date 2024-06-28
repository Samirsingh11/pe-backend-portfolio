import { SetMetadata } from '@nestjs/common';
import { FeatureVersionsCheckEnum } from './enum/versions.enum';

export const VERSION_CHECK_KEY = 'versionKey';
export const VersionCheckerDecorator = (
  ...checks: FeatureVersionsCheckEnum[]
) => SetMetadata(VERSION_CHECK_KEY, checks);
