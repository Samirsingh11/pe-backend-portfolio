const crypto = require('crypto');
const fs = require('fs');
const CryptoJS = require('crypto-js');
const { promisify } = require('util');

function getQuadrant(hour) {
  if (hour >= 0 && hour < 6) {
    return 1;
  } else if (hour >= 6 && hour < 12) {
    return 2;
  } else if (hour >= 12 && hour < 18) {
    return 3;
  } else {
    return 4;
  }
}

function generateOffshiftNumber() {
  const now = new Date();

  const isEvenDate = now.getDate() % 2 === 0;

  const quadrant = getQuadrant(now.getHours());

  const seed = `${now.getFullYear()}${(now.getMonth() + 1)
    .toString()
    .padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}${quadrant}`;

  function seededRandom(seed) {
    let x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  }

  let randomValue = seededRandom(parseInt(seed));
  let number = Math.floor(randomValue * 100) + 1;

  if (isEvenDate) {
    if (number % 2 === 0) {
      number += 1;
      if (number > 100) {
        number -= 2;
      }
    }
  } else {
    if (number % 2 !== 0) {
      number += 1;
      if (number > 100) {
        number -= 2;
      }
    }
  }

  return { number, now };
}

function generateAES256Key() {
  // Generate a random 256-bit (32 bytes) key
  const key = crypto.randomBytes(16);

  // Convert the key to a hex string
  const hexKey = key.toString('hex');

  return hexKey;
}

let new_aes_key = generateAES256Key();

let offShiftNumber = generateOffshiftNumber();

const generateKeyPairAsync = promisify(crypto.generateKeyPair);

const keyOptions = {
  modulusLength: 796, // Increased key size for longer key strength
  publicKeyEncoding: {
    type: 'spki', // Public key format
    format: 'pem', // PEM encoded
  },
  privateKeyEncoding: {
    type: 'pkcs8', // Private key format
    format: 'pem', // PEM encoded
    cipher: 'aes-256-cbc', // Optional encryption for private key
    passphrase: '', // Optional passphrase for encryption
  },
};

async () => {
  const dd = await generateKeyPairAsync('rsa', keyOptions);

  return dd;
};

console.log({ publicKey }, { privateKey });
