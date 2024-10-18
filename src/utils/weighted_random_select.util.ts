import { mainListProbability } from '../app.constants';

type Item = any;

export function weightedRandomSelect(
  mainList: Item[],
  lowPriorityList: Item[],
  highPriorityList: Item[],
  excludeList: Item[],
  count: number,
  fromMainListProb = mainListProbability,
  takeFromLowPriorityIfMainListExhausted = false,
): Item[] {
  if (!mainList.length) {
    return [];
  }
  const result: Item[] = [];

  let filteredLowPriorityList = removeItemsFromList(
    excludeList,
    lowPriorityList,
  );

  filteredLowPriorityList = subsetItemsOnly(mainList, lowPriorityList);

  let filteredHighPriorityList = removeItemsFromList(
    [...filteredLowPriorityList, ...excludeList],
    highPriorityList,
  );

  filteredHighPriorityList = subsetItemsOnly(
    mainList,
    filteredHighPriorityList,
  );

  const filteredMainList = removeItemsFromList(
    [...filteredHighPriorityList, ...filteredLowPriorityList, ...excludeList],
    mainList,
  );

  for (let i = 0; i < count; i++) {
    const randomChoice = Math.random();
    let selectedList: Item[];

    if (
      randomChoice < fromMainListProb &&
      filteredHighPriorityList.length > 0
    ) {
      selectedList = filteredHighPriorityList;
    } else if (
      (randomChoice >= fromMainListProb &&
        filteredLowPriorityList.length > 0) ||
      (takeFromLowPriorityIfMainListExhausted
        ? filteredMainList.length === 0
        : true)
    ) {
      selectedList = filteredLowPriorityList;
    } else if (filteredMainList.length > 0) {
      selectedList = filteredMainList;
    } else {
      selectedList = [];
    }

    const index = Math.floor(Math.random() * selectedList.length);
    const selectedItem = selectedList.splice(index, 1)[0];
    if (selectedItem !== undefined) {
      result.push(selectedItem);
    }
  }

  return result;
}

function subsetItemsOnly<T>(rootList: any[], sourceList: any[]) {
  const rootDict = {};
  rootList.map((r) => {
    rootDict[r] = 1;
  });

  return sourceList.filter((r) => rootDict[r]);
}

function removeItemsFromList<T>(itemsToRemove: T[], sourceList: T[]): T[] {
  return sourceList.filter((item) => !itemsToRemove.includes(item));
}
