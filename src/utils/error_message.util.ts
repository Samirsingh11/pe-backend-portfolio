export const ERROR_MESSAGE = {
  OTP_RATELIMIT: `You has surpassed the rate limit, please wait for minutes before requesting a new otp`,
  INVALID_REQUEST: `invalid_request`,
  OTP_EXPIRED_PLEASE_SEND_NEW_OTP: `otp expired! please request new otp to continue`,
  RESENT_OTP_TOO_MANY_ATTEMPTS: 'Too many attempts! Please resend OTP.',
  INCORRECT_OTP: `Incorrect OTP, Please try again!`,
  CHANGE_COUNT: (key: string) => `${key.trim()} can be changed only once!`,
  INTERNAL_SERVER_EXCEPTION:
    'Oops, something went wrong. Please try again later or contact support if the issue continues.',
  deactivated_error: `You account is deactivated!`,
  banned_error: `You account is banned!`,
  account_submitted_for_deletion: (time) =>
    `Your account is submitted for deletion! will be permanently delete on ${time}`,
  account_permanently_deleted: 'Your account is permanently delete!',
  account_logged_out: 'You are logged out.',
  access_denied: 'Access Denied.',
  account_with_this_phone_number_already_exists:
    'Accoutn with this phone number already exists',
  account_not_found: 'Account not found',
  user_not_found: 'User not found',
};
