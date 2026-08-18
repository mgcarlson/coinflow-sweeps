export function cardBrandLabel(type) {
  return (
    {
      VISA: "Visa",
      MSTR: "Mastercard",
      AMEX: "Amex",
      DISC: "Discover",
    }[type] ||
    type ||
    "Card"
  );
}

export function last4FromToken(token) {
  const digits = String(token || "").replace(/\D/g, "");
  return digits.slice(-4) || "";
}

export function mapCustomerCards(customerOrCards) {
  const cards = Array.isArray(customerOrCards)
    ? customerOrCards
    : customerOrCards?.cards || [];
  return cards
    .filter((c) => c && !c.isDeleted)
    .map((c) => ({
      last4: c.last4 || last4FromToken(c.token),
      token: c.token,
      type: c.type,
      expMonth: c.expMonth,
      expYear: c.expYear,
      originalPaymentId: c.originalPaymentId || null,
    }))
    .filter((c) => c.token || c.last4);
}

export function mergeSavedCards(local = [], remote = []) {
  const map = new Map();
  function add(card) {
    if (!card || card.isDeleted) return;
    const key = card.token || (card.last4 ? `last4:${card.last4}` : card.originalPaymentId);
    if (!key) return;
    const prev = map.get(key) || {};
    map.set(key, {
      ...prev,
      ...card,
      originalPaymentId: card.originalPaymentId || prev.originalPaymentId || null,
    });
  }
  local.forEach(add);
  remote.forEach(add);
  return [...map.values()];
}

export function upsertSavedCard(list, card) {
  return mergeSavedCards(list, [card]);
}

export function formatSavedCard(card) {
  const brand = cardBrandLabel(card?.type);
  const last4 = card?.last4 ? `•••• ${card.last4}` : "saved card";
  return `${brand} ${last4}`;
}
