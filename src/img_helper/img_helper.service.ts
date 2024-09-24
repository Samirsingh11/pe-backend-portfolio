import { BadRequestException, Injectable } from '@nestjs/common';
import { Storage } from '@google-cloud/storage';
import { configService } from '../utils/config_service.util';

export enum Bucket {
  GCS_MAIN_BUCKET_NAME = 'GCS_MAIN_BUCKET_NAME',
  GCS_MAIN_INVITE_BUCKET_NAME = 'GCS_MAIN_INVITE_BUCKET_NAME',
}

@Injectable()
export class ImgHelperService {
  private readonly gcsStorage: Storage;
  constructor() {
    this.gcsStorage = new Storage({
      projectId: configService.getValue('GCS_STORAGE_PROJECT_ID'),
      credentials: {
        client_email: configService.getValue('GCS_STORAGE_CLIENT_EMAIL'),
        private_key: Buffer.from(
          configService.getValue('GCS_STORAGE_PRIVATE_KEY'),
          'base64',
        ).toString('utf-8'),
      },
    });
  }

  async generatePreSignedPutUrl(fileName: string, fileType: string) {
    const URL_EXPIRATION_TIME = 60;
    const data = await this.gcsStorage
      .bucket(configService.getValue('GCS_MAIN_BUCKET_NAME'))
      .file('up/' + fileName)
      .getSignedUrl({
        version: 'v4',
        action: 'write',
        expires: Date.now() + URL_EXPIRATION_TIME * 1000,
      });

    return data[0];
  }

  async generatePreSignedPutUrlInvite(fileName: string, fileType: string) {
    try {
      const URL_EXPIRATION_TIME = 60;
      const data = await this.gcsStorage
        .bucket(configService.getValue('GCS_MAIN_INVITE_BUCKET_NAME'))
        .file(fileName)
        .getSignedUrl({
          version: 'v4',
          action: 'write',
          expires: Date.now() + URL_EXPIRATION_TIME * 1000,
        });

      return data[0];
    } catch (e) {
      throw new BadRequestException('try again later');
    }
  }

  async generatePreSignedRead(fileName: string, bucket: Bucket) {
    try {
      const URL_EXPIRATION_TIME = 60;
      const data = await this.gcsStorage
        .bucket(configService.getValue(bucket))
        .file(fileName)
        .getSignedUrl({
          version: 'v4',
          action: 'read',
          expires: Date.now() + 604799 * 1000,
        });

      return data[0];
    } catch (e) {
      throw new BadRequestException('try again later');
    }
  }
}
