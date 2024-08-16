const crypto = require('crypto');

function generateAES256Key() {
  const key = crypto.randomBytes(16);

  const hexKey = key.toString('hex');

  return hexKey;
}

export const totalCycles = 144;

export const singleQuadTimeInMinutes = 1440 / totalCycles;

function getMinutesUntilNowSinceLastMidnight(time: Date) {
  const minutesUntilMidnight = time.getHours() * 60 + time.getMinutes();
  return minutesUntilMidnight;
}

export const timeTillNextQuadrant = (date: Date) => {
  const minutes = getMinutesUntilNowSinceLastMidnight(date);
  const singleQuad = 1440 / totalCycles;

  const currQuad = Math.floor(minutes / singleQuad);

  const nextQuadStart = (currQuad + 1) * singleQuad;

  const timeUntilNextQuadMinutes = nextQuadStart - minutes;

  const timeUntilNextQuadMilliseconds = timeUntilNextQuadMinutes * 60 * 1000;

  return timeUntilNextQuadMilliseconds;
};

export const getQuadrant = (date: Date) => {
  let minutes = getMinutesUntilNowSinceLastMidnight(date);
  const singleQuad = 1440 / totalCycles;
  const currQuad = Math.floor(minutes / singleQuad);
  return currQuad + 1;
};

export const generateOffshiftNumber = (now: Date, maxValue = 26655) => {
  let minVal = 10000;
  if (maxValue < minVal || maxValue > 26655) {
    maxValue = 26655;
  }

  const isEvenDate = now.getDate() % 2 === 0;

  const quadrant = getQuadrant(now);

  const seed = `${now.getFullYear()}${(now.getMonth() + 1)
    .toString()
    .padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}${quadrant}`;

  function seededRandom(seed) {
    let x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  }

  let randomValue = seededRandom(parseInt(seed));
  let number = Math.floor(randomValue * (maxValue - minVal)) + minVal;

  return { number: number, now };
};

function generateRandomString(length) {
  const characters =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  return result;
}

function seededRandom(seed: number) {
  let x = Math.sin(seed) * 10000;
  const data = x - Math.floor(x);

  return data;
}

function generateSeed(time: Date, idx: number) {
  return +`${time.getFullYear()}${(time.getMonth() + 1)
    .toString()
    .padStart(2, '0')}${time.getDate().toString().padStart(2, '0')}${time
    .getHours()
    .toString()
    .padStart(2, '0')}${time.getMinutes().toString().padStart(2, '0')}${idx}`;
}

function encryptCodeNew(codes: string[], time: Date) {
  let finalStr = '';
  const singleCodeLength = codes[0].length;
  const codeBlocLength = 79;
  codes.map((r, idx) => {
    let textBlock = generateRandomString(codeBlocLength);
    const seed = generateSeed(time, idx);

    const randomIdx = Math.floor(seededRandom(seed) * (textBlock.length - 4));

    textBlock =
      textBlock.slice(0, randomIdx) +
      r +
      textBlock.slice(randomIdx + singleCodeLength);

    finalStr += textBlock;
  });

  return finalStr;
}

// function encryptCode(codes: string[], time: Date) {
//   const codeLength = codes[0].length;
//   const minTextBlockLength = codes.length * (codeLength + 2);
//   const textBlockLength = Math.max(800);
//   let textBlock = generateRandomString(textBlockLength);
//   let availablePositions = {};

//   const finalStr = '';

//   for (let i = 0; i <= textBlockLength - codeLength; i++) {
//     availablePositions[i] = true;
//   }

//   codes.forEach((code, idx) => {
//     const seed = generateSeed(time, idx);

//     const availableKeys = Object.keys(availablePositions);

//     const randomIndex = Math.floor(seededRandom(seed) * availableKeys.length);

//     const randomPosition = parseInt(availableKeys[randomIndex]);

//     textBlock =
//       textBlock.slice(0, randomPosition) +
//       code +
//       textBlock.slice(randomPosition + codeLength);

//     for (let i = randomPosition; i < randomPosition + codeLength; i++) {
//       delete availablePositions[i];
//     }
//   });

//   return textBlock;
// }

export const prepareKeys = (time: Date, key?: string) => {
  const offShiftNumber = generateOffshiftNumber(time);

  const newAesKeys = key ?? generateAES256Key();

  const parts = [];
  const newpParts = [];
  for (let i = 0; i < 32; i += 4) {
    parts.push(newAesKeys.slice(i, i + 4));
  }

  parts.map((r, idx) => {
    const base36Val = parseInt(r, 36);
    let newVal = base36Val + offShiftNumber.number;
    if (idx % 2 === 0) {
      newVal = (base36Val + offShiftNumber.number) % 1679616;
    } else {
      newVal = (base36Val - offShiftNumber.number + 1679616) % 1679616;
    }
    newpParts.push(newVal.toString(36).padStart(4, '0'));
  });

  return {
    encrypted: encryptCodeNew(newpParts, time),
    originalKey: newAesKeys,
  };
};

function decryptCode(time: Date, textBlock: string) {
  const codes = [];
  const codeLength = 4;
  let availablePositions = {};

  for (let i = 0; i <= textBlock.length - codeLength; i++) {
    availablePositions[i] = true;
  }

  for (let idx = 0; idx < 8; idx++) {
    const seed = generateSeed(time, idx);
    const availableKeys = Object.keys(availablePositions);

    const randomIndex = Math.floor(seededRandom(seed) * availableKeys.length);
    const randomPosition = parseInt(availableKeys[randomIndex]);

    const extractedCode = textBlock.slice(
      randomPosition,
      randomPosition + codeLength,
    );
    codes.push(extractedCode);

    for (let i = randomPosition; i < randomPosition + codeLength; i++) {
      delete availablePositions[i];
    }
  }

  return codes;
}
