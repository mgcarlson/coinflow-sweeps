// Mock Coinflow service. Quote and fallback payout remain mocked; real
// Coinflow calls go through coinflowApi.js → the backend (see server/).
import { coinflowApi } from "./coinflowApi.js";

export const MockCoinflow = {
  // Mirrors GET /api/withdraw/quote
  getQuote(amountCents) {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve([
          { speed: "card", label: "Instant (Debit Card)", feeCents: 300, delivery: "Instant" },
          { speed: "asap", label: "RTP (Instant)", feeCents: 250, delivery: "Today by 5 PM" },
          { speed: "same_day", label: "Same-Day ACH", feeCents: 150, delivery: "Today by 11:59 PM" },
          { speed: "standard", label: "Standard ACH", feeCents: 50, delivery: "In 3 business days" },
        ]);
      }, 500);
    });
  },

  // Mirrors POST /api/merchant/withdraws/payout/delegated - mock fallback
  // when the destination has no real token from GET /api/withdraw.
  initiatePayoutDelegated(request) {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (request.amountCents === 66600) {
          reject(new Error("insufficient_wallet_balance"));
          return;
        }
        let effectiveSpeed = request.speed;
        if (effectiveSpeed === "same_day" && request.amountCents > 100000000) {
          effectiveSpeed = "standard";
        }
        const hex = Array.from({ length: 6 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
        resolve({ signature: "3045…" + hex, effectiveSpeed });
      }, 1100);
    });
  },

  fetchSessionKey(userId) {
    return coinflowApi.fetchSessionKey(userId).then((data) => data.key);
  },

  fetchWithdrawer(userId) {
    return coinflowApi.fetchWithdrawer(userId);
  },

  initiatePayoutDelegatedReal({ userId, speed, account, amountCents }) {
    return coinflowApi.initiatePayoutDelegatedReal({ userId, speed, account, amountCents });
  },
};

// Maps a real GET /api/withdraw "withdrawer" object into the flat
// { id, type, last4, alias } shape this demo's screens already expect.
export function mapWithdrawerToMethods(withdrawer) {
  const methods = [];
  (withdrawer.bankAccounts || []).forEach((b) => {
    if (b.isDeleted) return;
    methods.push({
      id: b.token || b.accountHash || b.reference || ("bank_" + b.last4),
      type: "bank",
      last4: b.last4 || "----",
      alias: b.alias || "Bank account",
      token: b.token,
    });
  });
  (withdrawer.cards || []).forEach((c) => {
    if (c.isDeleted) return;
    methods.push({
      id: c.token || ("card_" + c.last4),
      type: "card",
      last4: c.last4 || "----",
      alias: c.nameOnCard || c.type || "Debit card",
      token: c.token,
    });
  });
  return methods;
}

export const SPEED_LABEL = {
  card: "Instant (Debit Card)",
  asap: "RTP (Instant)",
  same_day: "Same-Day ACH",
  standard: "Standard ACH",
};

export const METHOD_SPEEDS = {
  bank: ["standard", "same_day", "asap"],
  card: ["card"],
};
