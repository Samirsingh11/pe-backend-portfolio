export const nameFormatter = (first_name: string, last_name: string) => {
  if (last_name) {
    return first_name + ' ' + last_name;
  }
  return first_name;
};
