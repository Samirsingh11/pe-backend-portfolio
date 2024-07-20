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

const jiffsBucket: string = configService.getValue('IMAGE_KIT_URL_ENDPOINT');
const mainBucket: string = configService.getValue(
  'IMAGE_KIT_MAIN_BUCKET_URL_ENDPOINT',
);
const discoveryBucket: string = configService.getValue(
  'IMAGE_KIT_DISCOVERY_URL_ENDPOINT',
);
const osBucket: string = configService.getValue('IMAGE_KIT_OS_URL_ENDPOINT');
const assetBucket: string = configService.getValue(
  'IMAGE_KIT_ASSET_BUCKET_URL_ENDPOINT',
);

const notesBukcet: string = configService.getValue(
  'IMAGE_KIT_MAIN_BUCKET_URL_ENDPOINT',
);

export enum BaseUrlEnum {
  JIFFS_BUCKET,
  MAIN_BUCKET,
  DISCOVERY_BUCKET,
  OS_BUCKET,
  ASSET_BUCKET,
  NOTES_BUCKET,
}
export const getBucketNameFromBaseUrlEnum = (baseUrlEnum: BaseUrlEnum) => {
  if (baseUrlEnum === BaseUrlEnum.DISCOVERY_BUCKET) {
    return configService.getValue('GCS_DISCOVERY_BUCKET_NAME');
  } else if (baseUrlEnum === BaseUrlEnum.JIFFS_BUCKET) {
    return configService.getValue('GCS_JIFFS_BUCKET_NAME');
  } else if (baseUrlEnum === BaseUrlEnum.MAIN_BUCKET) {
    return configService.getValue('GCS_MAIN_BUCKET_NAME');
  } else if (baseUrlEnum === BaseUrlEnum.OS_BUCKET) {
    return configService.getValue('GCS_FEED_BUCKET_NAME');
  } else if (baseUrlEnum === BaseUrlEnum.NOTES_BUCKET) {
    return configService.getValue('GCS_NOTES_BUCKET');
  }
};

export const ImagekitCustomTransformer = (path: string, configs: {}) => {
  let base_url;
  let data;

  if (!path) {
    return null;
  }

  data = imageKitInstanceMainBucket.url({
    path: path,
    transformation: [configs],
    signed: true,
  });

  return ImagekitCustomExpiry(path, base_url);
};
