export enum GenderEnum {
  male,
  female,
  nonbinary,
}

export const GenderInboxTitle = (gender: GenderEnum) => {
  switch (gender) {
    case GenderEnum.male:
      return 'a male';
    case GenderEnum.female:
      return 'a female';
    case GenderEnum.nonbinary:
      return 'someone';
  }
};
