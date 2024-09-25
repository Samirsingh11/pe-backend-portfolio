export const ERROR_MESSAGE = {
  OTP_RATELIMIT: `⁠you've hit the rate limit 🚫take a breather for a few minutes before trying again`,
  INVALID_REQUEST: `uh-oh, something’s off with your request`,
  OTP_EXPIRED_PLEASE_SEND_NEW_OTP: `your OTP expired! 😬 request a new one`,
  RESENT_OTP_TOO_MANY_ATTEMPTS:
    'too many tries! 😕chill for a sec and click on resend',
  INCORRECT_OTP: `oops! Wrong OTP 🥹double-check and try again!`,
  CHANGE_COUNT: (key: string) =>
    `heads up! ${key.trim()} can only be changed once!🛑`,
  INTERNAL_SERVER_EXCEPTION: `looks like something broke🥴try again later, or hit up support if this keeps happening`,
  deactivated_error: `uh-oh, your account is deactivated!😬`,
  banned_error: `whoa, your account’s banned! 🚫contact support for help`,
  account_submitted_for_deletion: (time) =>
    `your account's in the queue for deletion, it'll be gone for good on ${time} 🗑️`,
  account_permanently_deleted: `your account’s permanently deleted ☹️`,
  account_logged_out: 'you’ve been logged out 😕',
  access_denied: 'access denied 🚫',
  account_with_this_phone_number_already_exists: `looks like there's already an account with this phone number!📱`,
  account_not_found: `oops! can't find that account 😕`,
  user_not_found: `user not found 😬try checking again!`,
  abusive_word: `oops! that word's not allowed 😬 please choose a different name`,
  image_moderation_error:
    'your profile picture wasn’t uploaded because it violates our guidelines',
};
