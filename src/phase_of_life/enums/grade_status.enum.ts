import { GenderEnum } from '../../user/enums/user.enum';

export enum GradeStatusEnum {
  YEAR1 = 'year1',
  YEAR2 = 'year2',
  YEAR3 = 'year3',
  YEAR4 = 'year4',
  GRADE9 = 'grade9',
  GRADE10 = 'grade10',
  GRADE11 = 'grade11',
  GRADE12 = 'grade12',
  OTHERS = 'others',
}

export const GradeInboxTitle = (gradeStatusEnum: GradeStatusEnum) => {
  switch (gradeStatusEnum) {
    case GradeStatusEnum.YEAR1:
      return '1st year';
    case GradeStatusEnum.YEAR2:
      return '2nd year';
    case GradeStatusEnum.YEAR3:
      return '3rd year';
    case GradeStatusEnum.YEAR4:
      return '4th year';
    case GradeStatusEnum.GRADE9:
      return '9th grade';
    case GradeStatusEnum.GRADE10:
      return '10th grade';
    case GradeStatusEnum.GRADE11:
      return '11th grade';
    case GradeStatusEnum.GRADE12:
      return '12th grade';
    case GradeStatusEnum.OTHERS:
      return 'OTHERS';
  }
};
