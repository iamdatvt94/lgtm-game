const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const signedDollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
  signDisplay: 'exceptZero',
});

/** With a true minus sign, which is as wide as the plus. */
const write = (format: Intl.NumberFormat) => (amount: number) =>
  format.format(amount).replace('-', '−');

export const formatMoney = write(dollars);
export const formatChange = write(signedDollars);
