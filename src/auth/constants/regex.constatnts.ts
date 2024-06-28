export const regexConstants = {
  mobile_regex:
    /^(?:(?:\+|0{0,2})91(\s*[\-]\s*)?|[0]?)?([6789]\d{9}|19000000\d{2}|18000000\d{2})$/,
  os_pn_only_test_regex: /^(?:(19000000\d{2}|18000000\d{2}))$/,
  name_check: /^[a-zA-Z0-9]+$/,
  user_name_check: /^[a-z0-9\._]+$/,
  version_number: /\d+\.\d+\.\d+\+\d+/,
  chat_deactivated_user_key_match:
    /^deactivated_user_[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i,
  user_profile_pic: /\/user_profile_pic\/[^/?]+/,
  rachit_img_compress: /\/rachit_img_compress\/[^/?]+/,
  os_img: /\/os\/([0-9a-fA-F-]+)_([0-9a-fA-F-]+)/,
  os_img_new: /\/os\/([0-9a-fA-F-]+)-([0-9a-fA-F-]+)/,
  user_name_length: 25,
  only_number: /^[0-9]+$/,
  otp: /^\d{6}$/,
  us_phone_numbers: /^\d{10}$/,
};
