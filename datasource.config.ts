import { join } from 'path';
import { configService } from './src/utils/config_service.util';
import { DataSource } from 'typeorm';

const env = configService.getValue('ENV');

export const AppDataSource_new = new DataSource({
  type: 'postgres',
  // replication: {
  //   master: {
  //     host: configService.getValue('YAP_DB_MASTER_DB_HOST'),
  //     port: +configService.getValue('YAP_DB_MASTER_DB_PORT'),
  //     username: configService.getValue('YAP_DB_DATABASE_USERNAME'),
  //     password: configService.getValue('YAP_DB_DATABASE_PASSWORD'),
  //     database: configService.getValue('YAP_DB_DATABASE_DEFAULTDB'),
  //   },
  //   slaves: [
  //     {
  //       host: configService.getValue('YAP_DB_MASTER_DB_HOST'),
  //       port: +configService.getValue('YAP_DB_MASTER_DB_PORT'),
  //       username: configService.getValue('YAP_DB_DATABASE_USERNAME'),
  //       password: configService.getValue('YAP_DB_DATABASE_PASSWORD'),
  //       database: configService.getValue('YAP_DB_DATABASE_DEFAULTDB'),
  //     },
  //   ],
  // },
  ssl: true,
  host: configService.getValue('YAP_DB_MASTER_DB_HOST'),
  port: +configService.getValue('YAP_DB_MASTER_DB_PORT'),
  username: configService.getValue('YAP_DB_DATABASE_USERNAME'),
  password: configService.getValue('YAP_DB_DATABASE_PASSWORD'),
  database: configService.getValue('YAP_DB_DATABASE_DEFAULTDB'),
  logging: true,
  entities: [join(__dirname, '**', '*.entity.{ts,js}')],
  migrations: [join(__dirname, 'database/migrations/*{.ts,.js}')],
});
