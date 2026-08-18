// Client for this app's backend, which holds the Coinflow API key and
// proxies the real sandbox calls server-side.
async function apiJson(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  const text = await res.text().catch(() => "");
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(text || res.statusText);
  }
  if (!res.ok) {
    const detail =
      typeof data.details === "string"
        ? data.details
        : data.details
          ? JSON.stringify(data.details)
          : "";
    throw new Error([data.error || text || res.statusText, detail].filter(Boolean).join(" — "));
  }
  return data;
}

export const coinflowApi = {
  fetchConfig() {
    return apiJson("/api/config");
  },

  fetchSessionKey(userId) {
    return apiJson("/api/session-key", {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
  },

  async fetchWithdrawer(userId) {
    const data = await apiJson(`/api/withdraw?userId=${encodeURIComponent(userId)}`);
    return data.withdrawer ?? null;
  },

  initiatePayoutDelegatedReal({ userId, speed, account, amountCents }) {
    return apiJson("/api/payout/delegated", {
      method: "POST",
      body: JSON.stringify({ userId, speed, account, amountCents }),
    });
  },

  mintCheckoutJwt({ cents, email }) {
    return apiJson("/api/checkout/jwt", {
      method: "POST",
      body: JSON.stringify({ cents, email }),
    });
  },

  checkoutCard({
    sessionKey,
    cents,
    card,
    email,
    jwtToken,
    protectionHeaders,
    chargebackProtectionData,
    packId,
    packLabel,
  }) {
    return apiJson("/api/checkout/card", {
      method: "POST",
      body: JSON.stringify({
        sessionKey,
        cents,
        card,
        email,
        jwtToken,
        protectionHeaders,
        chargebackProtectionData,
        packId,
        packLabel,
      }),
    });
  },
};
