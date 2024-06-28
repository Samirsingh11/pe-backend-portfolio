import { BadRequestException } from '@nestjs/common';
import { regexConstants } from 'src/auth/constants/regex.constatnts';

export const VersionChecker = (user_version: string, to_check_with: string) => {
  if (
    !regexConstants.version_number.test(user_version) ||
    !regexConstants.version_number.test(to_check_with)
  ) {
    throw new BadRequestException('Invalid version number');
  }
  const user_version_numbers = user_version.split(/[.+]+/);
  const to_check_with_version_numbers = to_check_with.split(/[.+]+/);

  for (let i = 0; i < user_version_numbers.length; i++) {
    if (+user_version_numbers[i] > +to_check_with_version_numbers[i]) {
      return true;
    } else if (+user_version_numbers[i] < +to_check_with_version_numbers[i]) {
      return false;
    }
  }
  return true;
};
