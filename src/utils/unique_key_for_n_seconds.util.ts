export const getUniqueKeyForNMiliseconds = (milis: number) => {
  const currentTime = new Date().getTime();
  const tenMinutesInMillis = milis;

  const roundedTime = currentTime - (currentTime % tenMinutesInMillis);

  return roundedTime;
};
