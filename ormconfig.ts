import { join } from 'path';
import { configService } from './src/utils/config_service.util';

const env = configService.getValue('ENV');

console.log(configService.getValue('YAP_DB_NEW_IND_LOCAL_2_DATABASE_PASSWORD'));

export default {
  type: 'postgres',

  host: configService.getValue('YAP_DB_NEW_IND_LOCAL_2_MASTER_DB_HOST'),
  port: +configService.getValue('YAP_DB_NEW_IND_LOCAL_2_MASTER_DB_PORT'),
  username: configService.getValue('YAP_DB_NEW_IND_LOCAL_2_DATABASE_USERNAME'),
  password: configService.getValue('YAP_DB_NEW_IND_LOCAL_2_DATABASE_PASSWORD'),
  database: configService.getValue('YAP_DB_NEW_IND_LOCAL_2_DATABASE_DEFAULTDB'),
  // logger: loggerFactory,
  logging: false,
  entities: [join(__dirname, '**', '*.entity.{ts,js}')],
  migrations: [join(__dirname, 'database/migrations/*{.ts,.js}')],
  cli: {
    migrationsDir: 'database/migrations',
  },
};
