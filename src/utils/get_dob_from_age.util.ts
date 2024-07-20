export const calculateYOBFromAge = (ageInYears: number) => {
  const currentDate = new Date();

  const year = currentDate.getFullYear() - ageInYears;

  return year;
};
