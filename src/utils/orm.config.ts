import { registerAs } from '@nestjs/config';
import ormconfig from '../../ormconfig';

export default registerAs('database', () => {
  return ormconfig;
});
