import { BadRequestException } from '@nestjs/common';
import { ERROR_MESSAGE } from './error_message.util';

export function questionSeriesSlot(n: number) {
  if (n % 3 === 0) {
    return 1;
  } else if (n % 3 === 1) {
    return 2;
  } else if (n % 3 === 2) {
    return 3;
  }
}
