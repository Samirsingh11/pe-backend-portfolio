import { configService } from './config_service.util';

const { IncomingWebhook } = require('@slack/webhook');

export enum slackChannels {
  slackTransaction,
  slackUserData,
  slackImg,
  healthChecks,
  otpChannels,
}

class SlackShareData {
  private slackTransaction;
  private slackUserData;
  private slackImg;
  private healthChecks;
  private otpChannel;

  private static _instance;

  constructor() {
    this.slackTransaction = new IncomingWebhook(
      configService.getValue('slack_transaction'),
    );
    this.slackUserData = new IncomingWebhook(
      configService.getValue('slack_user_data'),
    );
    this.slackImg = new IncomingWebhook(configService.getValue('slack_img'));
    this.healthChecks = new IncomingWebhook(
      configService.getValue('health_checks'),
    );
    this.otpChannel = new IncomingWebhook(
      configService.getValue('otp_channels'),
    );
  }

  public static getInstance(): SlackShareData {
    if (SlackShareData._instance) {
      return SlackShareData._instance;
    }
    SlackShareData._instance = new SlackShareData();
    return SlackShareData._instance;
  }

  textFormatter(data: Object, level = 1, root_name = '') {
    let text = '';
    text += '\n';
    for (let i = 0; i < 24; i++) {
      if (level == 1) text += `*`;
    }
    text += '\n';

    // buffer
    if (root_name) {
      text += root_name + '\n';
    }

    Object.keys(data).map((r) => {
      if (level > 1) {
        for (let i = 0; i < level * 2; i++) {
          text += ' ';
        }
      }
      if (typeof data[r] == 'object') {
        text += `${this.textFormatter(data[r], level + 1, r)}`;
      } else {
        text += `${r}: ${data[r]}\n`;
      }
    });

    text += '\n';
    for (let i = 0; i < 24; i++) {
      if (level == 1) text += `*`;
    }
    text += '\n';

    return text;
  }

  async sendSlack(
    data: Object,
    channel: slackChannels,
    danger = false,
    image_url = null,
  ) {
    let text = this.textFormatter(data, 1);
    const message = {
      attachments: [
        {
          color: danger ? '#E01E5A' : '#2eb886',
          title: text,
          image_url,
        },
      ],
    };
    // @ts-ignore
    await this.slackClient(channel).send(message);
  }

  slackClient(channel: slackChannels) {
    switch (channel) {
      case slackChannels.slackTransaction:
        return this.slackTransaction;
      case slackChannels.slackUserData:
        return this.slackUserData;
      case slackChannels.slackImg:
        return this.slackImg;
      case slackChannels.healthChecks:
        return this.healthChecks;
      case slackChannels.otpChannels:
        return this.otpChannel;
    }
  }
}

export const slackShareInstance = SlackShareData.getInstance();
