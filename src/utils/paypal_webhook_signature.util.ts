const crc32 = require('buffer-crc32');

import { promises as fs } from 'fs';
import fetch from 'node-fetch';

const CACHE_DIR = './cache'; // Make sure this directory exists

async function downloadAndCache(url: string, cacheKey?: string) {
  if (!cacheKey) {
    cacheKey = url.replace(/\W+/g, '-');
  }
  const filePath = `${CACHE_DIR}/${cacheKey}`;

  try {
    const cachedData = await fs.readFile(filePath, 'utf-8');
    return cachedData;
  } catch (error) {
    const response = await fetch(url);
    const data = await response.text();

    await fs.mkdir(CACHE_DIR, { recursive: true });

    await fs.writeFile(filePath, data, 'utf-8');

    return data;
  }
}
import * as crypto from 'crypto';

export async function verifySignature(
  event: any,
  WEBHOOK_ID: string,
  headers: any,
) {
  const transmissionId = headers['paypal-transmission-id'];
  const timeStamp = headers['paypal-transmission-time'];

  const eventString = typeof event === 'object' ? JSON.stringify(event) : event;

  const crc = parseInt('0x' + crc32(Buffer.from(eventString)).toString('hex'));

  const message = `${transmissionId}|${timeStamp}|${WEBHOOK_ID}|${crc}`;
  console.log(`Original signed message ${message}`);

  const certPem = await downloadAndCache(headers['paypal-cert-url']);

  const signatureBuffer = Buffer.from(
    headers['paypal-transmission-sig'],
    'base64',
  );

  const verifier = crypto.createVerify('SHA256');

  verifier.update(message);

  return verifier.verify(certPem, signatureBuffer);
}
