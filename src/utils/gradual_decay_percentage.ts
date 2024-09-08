/** as curr_value reaches total_range function moves closer to 0 */
export const gradualDecayPercentage = (
  curr_value: number,
  total_range: number,
  reactivatePercentage = 1,
) => {
  const numeratorExponent = -(
    (Math.log(6.813) / (reactivatePercentage * total_range)) *
    curr_value
  );

  const denominatorExponent = -(Math.log(100) / 2.4);

  const numerator = 1 - Math.exp(numeratorExponent);
  const denominator = 1 - Math.exp(denominatorExponent);

  const power = 1 - numerator / denominator;

  return power;
};
