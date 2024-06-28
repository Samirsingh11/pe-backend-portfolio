import { join } from 'path';
import { configService } from './src/utils/config_service.util';

const env = configService.getValue('ENV');

export default {
  type: 'postgres',

  host: configService.getValue('RDS_MASTER_DB_HOST'),
  port: +configService.getValue('RDS_MASTER_DB_PORT'),
  username: configService.getValue('RDS_DATABASE_USERNAME'),
  password: configService.getValue('RDS_DATABASE_PASSWORD'),
  database: configService.getValue('RDS_DATABASE_DEFAULTDB'),
  // logger: loggerFactory,
  logging: configService.getValue('ENV') == 'prod' ? false : true,
  entities: [join(__dirname, '**', '*.entity.{ts,js}')],
  migrations: [join(__dirname, 'database/migrations/*{.ts,.js}')],
  cli: {
    migrationsDir: 'database/migrations',
  },
};
