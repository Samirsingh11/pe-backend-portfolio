import { AppConstants, defaultEmojiUrl } from '../app.constants';

export function emojiToUrl(emoji) {
  return null;
  if (emoji.length === 0) return '';

  if (emoji.length === 2) {
    const highSurrogate = emoji.charCodeAt(0);
    const lowSurrogate = emoji.charCodeAt(1);

    if (
      0xd800 <= highSurrogate &&
      highSurrogate <= 0xdbff &&
      0xdc00 <= lowSurrogate &&
      lowSurrogate <= 0xdfff
    ) {
      const codePoint =
        (highSurrogate - 0xd800) * 0x400 + (lowSurrogate - 0xdc00) + 0x10000;
      const url = defaultEmojiUrl + codePoint.toString(16).toLowerCase();
      return url + '.png';
    }
  }

  const url =
    defaultEmojiUrl + +emoji.codePointAt(0).toString(16).toLowerCase();
  return url + '.png';
}
