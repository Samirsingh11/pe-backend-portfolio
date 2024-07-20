export const flatJson = (data: {}) => {
  Object.keys(data).map((r) => {
    if (data[r] instanceof Object) {
      data[r] = JSON.stringify(data[r]);
    }
  });

  return data;
};

export const unFlatJson = (data: {}) => {
  Object.keys(data).map((r) => {
    if (data[r].includes('{')) {
      data[r] = JSON.parse(data[r]);
    }
  });

  return data;
};
