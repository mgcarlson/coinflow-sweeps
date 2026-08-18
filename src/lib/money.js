// Money helpers. 1 Sweeps Coin (SC) == 1 cent of USD redemption value.
export function usd(cents) {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const s = (abs / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (negative ? "-$" : "$") + s;
}

export function coins(cents) {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  return (negative ? "-" : "") + abs.toLocaleString() + " SC";
}

// Leads with the real dollar amount, SC in parens - for anywhere a user is
// deciding to withdraw or seeing what actually landed. In a real sweeps
// site the SC balance is the "game" number; the dollar figure is what
// people actually care about the moment money is involved.
export function dual(cents) {
  return `${usd(cents)} (${coins(cents)})`;
}
