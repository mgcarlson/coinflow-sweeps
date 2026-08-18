// Deposit packs sold via Coinflow. 1 SC == 1 cent USD (see money.js).
export const DEPOSIT_PACKS = [
  { id: "pack_5", cents: 500, label: "$5", bonusLabel: null },
  { id: "pack_10", cents: 1000, label: "$10", bonusLabel: null },
  { id: "pack_25", cents: 2500, label: "$25", bonusLabel: "+5% bonus" },
  { id: "pack_50", cents: 5000, label: "$50", bonusLabel: "+10% bonus" },
];

export function packCreditCents(pack) {
  if (pack.cents >= 5000) return Math.round(pack.cents * 1.1);
  if (pack.cents >= 2500) return Math.round(pack.cents * 1.05);
  return pack.cents;
}
