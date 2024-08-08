import { ExpiryPeriodTypeEnum } from '../features/enums/features.enum';

export const oneDayMilis = 24 * 60 * 60 * 1000;

export const expiryTimeCreator = (
  expiryPeriod: number,
  expiryPeriodType: ExpiryPeriodTypeEnum,
  transaction_time: Date,
  addBufferInMilis = 1000 * 60 * 60 * 3,
) => {
  if (!expiryPeriod) {
    return null;
  }
  let dt = transaction_time;
  switch (expiryPeriodType) {
    case ExpiryPeriodTypeEnum.week:
      dt = new Date(
        transaction_time.getTime() +
          expiryPeriod * (7 * oneDayMilis) +
          addBufferInMilis,
      );
      break;
    case ExpiryPeriodTypeEnum.month:
      dt = new Date(
        transaction_time.getTime() +
          expiryPeriod * (30 * oneDayMilis) +
          addBufferInMilis,
      );
      break;
    case ExpiryPeriodTypeEnum.day:
      dt = new Date(
        transaction_time.getTime() +
          expiryPeriod * oneDayMilis +
          addBufferInMilis,
      );
      break;
    case ExpiryPeriodTypeEnum.year:
      dt = new Date(
        transaction_time.getTime() +
          expiryPeriod * (365 * oneDayMilis) +
          addBufferInMilis,
      );
      break;
  }

  return dt;
};
