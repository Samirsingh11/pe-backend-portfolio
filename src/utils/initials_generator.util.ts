export const initialsGenerator = (
  first_name?: string,
  last_name?: string,
  full_name?: string,
) => {
  console.log({ full_name }, { first_name }, { last_name });
  if (full_name) {
    first_name = full_name.split(' ')[0];
    last_name = full_name.split(' ')[1] ?? '';
    return (
      first_name.charAt(0).toUpperCase() +
      (last_name.charAt(0).toUpperCase() || '')
    );
  } else if (first_name || last_name) {
    return (
      first_name.charAt(0).toUpperCase() +
      (last_name?.charAt(0)?.toUpperCase() || '')
    );
  }

  return null;
};
