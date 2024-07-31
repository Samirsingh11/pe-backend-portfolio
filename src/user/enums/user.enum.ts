export enum GenderEnum {
  male,
  female,
  nonbinary,
}

export const GenderInboxTitle = (gender: GenderEnum) => {
  switch (gender) {
    case GenderEnum.male:
      return 'a boy';
    case GenderEnum.female:
      return 'a girl';
    case GenderEnum.nonbinary:
      return 'someone';
  }
};
