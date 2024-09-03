export function weightedRandomSelect(
  mainList: any[],
  lowPriorityList: any[],
  highPriorityList: any[],
  exclude_list: any[],
  count: number,
  fromMainListProb = 0.8,
) {
  const result = [];

  lowPriorityList = removeL1ToL2(exclude_list, lowPriorityList);
  highPriorityList = removeL1ToL2(
    [...lowPriorityList, ...exclude_list],
    highPriorityList,
  );
  mainList = removeL1ToL2(
    [...highPriorityList, ...lowPriorityList, ...exclude_list],
    mainList,
  );

  for (let i = 0; i < count; i++) {
    const randomChoise = Math.random();
    if (randomChoise < fromMainListProb && highPriorityList.length > 0) {
      const index = Math.floor(Math.random() * highPriorityList.length);
      result.push(highPriorityList.splice(index, 1)[0]);
    } else if (randomChoise > fromMainListProb && lowPriorityList.length > 0) {
      const index = Math.floor(Math.random() * lowPriorityList.length);
      result.push(lowPriorityList.splice(index, 1)[0]);
    } else if (mainList.length > 0) {
      const index = Math.floor(Math.random() * mainList.length);
      result.push(mainList.splice(index, 1)[0]);
    }
    if (
      mainList.length === 0 &&
      lowPriorityList.length === 0 &&
      highPriorityList.length === 0
    )
      break;
  }
  return result;
}

export function removeL1ToL2(l1: any[], l2: any[]) {
  return l2.filter((e) => !l1.includes(e));
}
