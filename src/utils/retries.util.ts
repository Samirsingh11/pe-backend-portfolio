import { randomRangeSleep } from './sleep.util';

export async function Retries(
  func: () => Promise<any>,
  limit = 3,
  sleep_time = 0.5,
) {
  let resp: any;
  let success = false;
  let n = 0;
  let err: any;
  while (n < limit && !success) {
    try {
      resp = await func();
      success = true;
    } catch (e) {
      err = e;
      n += 1;
    }

    await randomRangeSleep(sleep_time, sleep_time);
  }

  if (!success) {
    throw err;
  }

  return resp;
}

export const mergeProducts = (oldDict: {}, newDict: {}) => {
  const now = new Date();
  oldDict = oldDict || {};
  newDict = newDict || {};
  Object.keys(newDict).map((r) => {
    let prevCount = oldDict[r]?.count;
    let prevExpiry = oldDict[r]?.expiry;
    let diff = newDict[r].expiry
      ? now.getTime() - new Date(newDict[r].expiry).getTime()
      : 0;
    let newCount = newDict[r].count;
    oldDict[r] = {
      count: newCount != null ? (prevCount || 0) + newCount : prevCount,
      expiry: diff ? (prevExpiry || now.getTime()) + diff : prevExpiry,
    };
  });

  return oldDict;
};
