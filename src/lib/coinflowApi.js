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
    const err = new Error(data.error || text || res.statusText);
    err.status = res.status;
    err.expired = Boolean(data.expired) || res.status === 410;
    err.notEnabled = Boolean(data.notEnabled);
    throw err;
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

  fetchCustomer(sessionKey) {
    return apiJson(`/api/customer?sessionKey=${encodeURIComponent(sessionKey)}`);
  },

  checkoutToken({
    sessionKey,
    cents,
    token,
    email,
    jwtToken,
    protectionHeaders,
    chargebackProtectionData,
    packId,
    packLabel,
  }) {
    return apiJson("/api/checkout/token", {
      method: "POST",
      body: JSON.stringify({
        sessionKey,
        cents,
        token,
        email,
        jwtToken,
        protectionHeaders,
        chargebackProtectionData,
        packId,
        packLabel,
      }),
    });
  },

  checkoutCardOnFile({
    sessionKey,
    userId,
    cents,
    originalPaymentId,
    token,
    email,
    jwtToken,
    protectionHeaders,
    chargebackProtectionData,
    packId,
    packLabel,
  }) {
    return apiJson("/api/checkout/card-on-file", {
      method: "POST",
      body: JSON.stringify({
        sessionKey,
        userId,
        cents,
        originalPaymentId,
        token,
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
