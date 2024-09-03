import { NotFoundException } from '@nestjs/common';
import {
  TypeOrmModuleAsyncOptions,
  TypeOrmModuleOptions,
} from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import * as dotenv from 'dotenv';
import * as fs from 'fs';

class ConfigServiceMaintain {
  isInitialized = false;
  // TODO: dynamic configs
  public static configServiceMaintain: ConfigServiceMaintain;
  private constructor(private env: { [k: string]: string | undefined }) {}

  public static getInstance() {
    if (
      !(ConfigServiceMaintain.configServiceMaintain instanceof ConfigService)
    ) {
      ConfigServiceMaintain.configServiceMaintain = new ConfigServiceMaintain(
        process.env,
      );
      // ConfigServiceMaintain.configServiceMaintain.ensureValues([
      // ]);
    }
    return ConfigServiceMaintain.configServiceMaintain;
  }

  private envCache: NodeJS.ProcessEnv = {};

  public getValue(key: string, throwOnMissing = true) {
    if (!this.isInitialized) {
      this.initializeConfig();
    }

    const value = process.env[key];
    if (value == undefined && throwOnMissing) {
      throw new Error(`Config error - not found env.${key}`);
    }

    return value;
  }

  private initializeConfig() {
    this.isInitialized = true;
    const envConfig = dotenv.parse(fs.readFileSync('.env'));
    for (const key in envConfig) {
      process.env[key] = envConfig[key];
    }
  }

  public refreshConfig() {
    this.isInitialized = false;
    this.initializeConfig();
  }

  public ensureValues(keys: string[]) {
    keys.forEach((k) => this.getValue(k));

    return this;
  }

  public isProduction() {
    const ENV = this.getValue('ENV', false);
    return ENV == 'prod';
  }

  // public getRawTypeOrmConfig() {
  //   return {
  //     type: 'postgres',

  //     host: this.getValue('POSTGRES_HOST'),
  //     port: parseInt(this.getValue('POSTGRES_PORT')),
  //     username: this.getValue('POSTGRES_USER'),
  //     password: this.getValue('POSTGRES_PASSWORD'),
  //     database: this.getValue('POSTGRES_DATABASE'),
  //     logging: this.isProduction(),
  //     migrationsTableName: 'migration',

  //     entities: [join(__dirname, '**', '*.entity.{ts,js}')],
  //     migrations: [join(__dirname, 'database/migrations/*{.ts,.js}')],
  //     ssl: this.isProduction(),
  //   };
  // }

  // public getTypeOrmConfig(): TypeOrmModuleAsyncOptions {
  //   const config = {
  //     type: 'postgres',

  //     host: this.getValue('POSTGRES_HOST'),
  //     port: parseInt(this.getValue('POSTGRES_PORT')),
  //     username: this.getValue('POSTGRES_USER'),
  //     password: this.getValue('POSTGRES_PASSWORD'),
  //     database: this.getValue('POSTGRES_DATABASE'),
  //     logging: this.isProduction(),
  //     migrationsTableName: 'migration',

  //     entities: [join(__dirname, '**', '*.entity.{ts,js}')],
  //     migrations: [join(__dirname, 'database/migrations/*{.ts,.js}')],
  //     ssl: this.isProduction(),
  //   };
  //   const typeOrmConfigAsync: TypeOrmModuleAsyncOptions = {
  //     imports: [ConfigModule],
  //     useFactory: async (
  //       configService: ConfigService,
  //     ): Promise<TypeOrmModuleOptions> =>
  //       ConfigServiceMaintain.configServiceMaintain.getTypeOrmConfig(),
  //     inject: [ConfigService],
  //   };

  //   return typeOrmConfigAsync;
  // }
}

const configService = ConfigServiceMaintain.getInstance();
export { configService };
