import { DateTime } from 'luxon';
import { configService } from './config_service.util';
const ImageKit = require('imagekit');
import imageKitType from 'imagekit';

class ImageKitInstanceMainBucket {
  private static _instance;

  private constructor() {
    ImageKitInstanceMainBucket._instance = new ImageKit({
      privateKey: configService.getValue('IMAGE_KIT_PRIVATE_KEY'),
      publicKey: configService.getValue('IMAGE_KIT_PUBLIC_KEY'),
      urlEndpoint: configService.getValue('IMAGE_KIT_MAIN_BUCKET_URL_ENDPOINT'),
    });
  }

  public static getInstance(): imageKitType {
    if (ImageKitInstanceMainBucket._instance) {
      return ImageKitInstanceMainBucket._instance;
    }
    new ImageKitInstanceMainBucket();
    return ImageKitInstanceMainBucket._instance;
  }
}

const imageKitInstanceMainBucket = ImageKitInstanceMainBucket.getInstance();
export default imageKitInstanceMainBucket;

const crypto = require('crypto');

const ImagekitCustomExpiry = (
  img_url: string,
  base_url: string,
  remove_expiry = false,
) => {
  if (base_url[base_url.length - 1] != '/') {
    base_url = base_url + '/';
  }

  const expiryTimestamp =
    parseInt((new Date().getTime() / 1000).toString(), 10) +
    Math.floor(DateTime.now().plus({ month: 1 }).set({ day: 2 }).toSeconds());
  let str = img_url.replace(base_url, '');

  if (!remove_expiry) {
    str = str + expiryTimestamp;
  }

  const signature = crypto
    .createHmac('sha1', configService.getValue('IMAGE_KIT_PRIVATE_KEY'))
    .update(str)
    .digest('hex');

  let data = img_url + '?';
  if (!remove_expiry) {
    data = data + 'ik-t=' + expiryTimestamp + '&';
  }
  data = data + 'ik-s=' + signature;

  return data;
};

const imagekitYapEndpoint: string = configService.getValue(
  'IMAGE_KIT_YAP_ENDPOINT',
);

export enum BaseUrlEnum {
  YAP_MAIN_BUCKET,
}
export const getBucketNameFromBaseUrlEnum = (baseUrlEnum: BaseUrlEnum) => {
  if (baseUrlEnum === BaseUrlEnum.YAP_MAIN_BUCKET) {
    return configService.getValue('IMAGE_KIT_YAP_ENDPOINT');
  }
};

export const ImagekitCustomTransformer = (path: string, configs: {}) => {
  let base_url = getBucketNameFromBaseUrlEnum(BaseUrlEnum.YAP_MAIN_BUCKET);
  let data;

  if (!path) {
    return null;
  }

  if (path.includes('ik-t')) {
    return path;
  }
  if (path.includes('prod-yap1') || path.includes('yap-invites1')) {
    path = path.split('/').slice(1).join('/');
  }

  data = imageKitInstanceMainBucket.url({
    path: path,
    transformation: [
      {
        width: 104,
        height: 104,
        focus: 'auto',
        format: 'webp',
        progressive: true,
      },
    ],
  });

  const link = ImagekitCustomExpiry(data, base_url);
  return link;
};
