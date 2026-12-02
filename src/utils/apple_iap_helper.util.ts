import {
  AppStoreServerAPIClient,
  Environment,
  GetTransactionHistoryVersion,
  HistoryResponse,
  JWSTransactionDecodedPayload,
  Order,
  ProductType,
  ReceiptUtility,
  SendTestNotificationResponse,
  SignedDataVerifier,
  TransactionHistoryRequest,
} from '@apple/app-store-server-library';
import { jwtDecode } from 'jwt-decode';
import { configService } from './config_service.util';
const fs = require('fs');
const axios = require('axios');
const path = require('path');

const APPLE_PKI_URL = 'https://www.apple.com/certificateauthority/';
const ROOT_CA_NAMES = [
  'AppleRootCA-G3',
  'AppleRootCA-G2',
  'AppleIncRootCertificate',
  'AppleComputerRootCertificate',
];
const DOWNLOAD_DIR = './apple_root_certs';

async function downloadCertificate(
  url: string,
  filename: string,
): Promise<void> {
  const response = await axios.get(url, { responseType: 'arraybuffer' });
  fs.writeFileSync(path.join(DOWNLOAD_DIR, filename), response.data);
}

function loadRootCAs(): Buffer[] {
  if (!fs.existsSync(DOWNLOAD_DIR)) {
    fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
  }

  const rootCAs: Buffer[] = [];

  for (const caName of ROOT_CA_NAMES) {
    const filename = `${caName.replace(/ /g, '_')}.cer`;
    const filePath = path.join(DOWNLOAD_DIR, filename);

    if (!fs.existsSync(filePath)) {
      // console.log(`Downloading ${caName}...`);
      // await downloadCertificate(`${APPLE_PKI_URL}${filename}`, filename);
    }

    rootCAs.push(fs.readFileSync(filePath));
  }

  return rootCAs;
}

let appleRootCAs: Buffer[] = [];

appleRootCAs = loadRootCAs();

const issuerId = configService.getValue('APPLE_IAP_ISSUER_ID');
const keyId = configService.getValue('APPLE_IAP_KEY_ID');
const bundleId = configService.getValue('APPLE_IAP_BUNDLE_ID');
const filePath = configService.getValue('APPLE_IAP_PRIVATE_KEY_PATH');
const encodedKey = fs.readFileSync(filePath, 'utf8');
const environment =
  configService.getValue('APPLE_IAP_ENVIRONMENT', false) === 'production'
    ? Environment.PRODUCTION
    : Environment.SANDBOX;
const appAppleId = Number(configService.getValue('APPLE_IAP_APP_ID'));
const enableOnlineChecks = true;

const appleClient = new AppStoreServerAPIClient(
  encodedKey,
  keyId,
  issuerId,
  bundleId,
  environment,
);
export const appleVerifier = new SignedDataVerifier(
  appleRootCAs,
  enableOnlineChecks,
  environment,
  bundleId,
  appAppleId,
);

export const appleVerifyAndDecodeNotification = async (payload: any) => {
  return await appleVerifier.verifyAndDecodeNotification(payload);
};

export const recieptExtractPurchaseId = async (payload: any) => {
  const appReceipt = payload;
  const receiptUtil = new ReceiptUtility();
  const transactionId =
    receiptUtil.extractTransactionIdFromAppReceipt(appReceipt);
  let transactions: JWSTransactionDecodedPayload[] = [];
  if (transactionId != null) {
    const transactionHistoryRequest: TransactionHistoryRequest = {
      sort: Order.DESCENDING,
    };
    let response: HistoryResponse | null = null;

    do {
      const revisionToken =
        response !== null && response.revision !== null
          ? response.revision
          : null;
      response = await appleClient.getTransactionHistory(
        transactionId,
        revisionToken,
        transactionHistoryRequest,
        GetTransactionHistoryVersion.V2,
      );
      if (response.signedTransactions) {
        transactions = transactions.concat(
          response.signedTransactions.map((r) => jwtDecode(r)),
        );
      }
    } while (response.hasMore);
  }
  return { rootTransactionId: transactionId, transactions: transactions };
};
