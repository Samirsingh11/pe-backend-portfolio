export const ERROR_MESSAGE = {
  OTP_RATELIMIT: `You has surpassed the rate limit, please wait for minutes before requesting a new otp`,
  INVALID_REQUEST: `invalid_request`,
  OTP_EXPIRED_PLEASE_SEND_NEW_OTP: `otp expired! please request new otp to continue`,
  RESENT_OTP_TOO_MANY_ATTEMPTS: 'Too many attempts! Please resend OTP.',
  INCORRECT_OTP: `Incorrect OTP, Please try again!`,
  CHANGE_COUNT: (key: string) => `${key.trim()} can be changed only once!`,
};
