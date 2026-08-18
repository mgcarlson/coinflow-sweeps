export function currentPageUrl() {
  if (typeof window === "undefined") return "https://example.com/coinflow-return";
  return window.location.origin + window.location.pathname;
}

export function buildBankAuthUrl({ merchantId, sessionKey, redirect, allowedWithdrawSpeeds }) {
  const base = "https://sandbox.coinflow.cash";
  const params = new URLSearchParams({
    sessionKey: sessionKey || "",
    bankAccountLinkRedirect: redirect || currentPageUrl(),
    allowedWithdrawSpeeds: allowedWithdrawSpeeds || "standard,same_day,card",
  });
  return `${base}/solana/withdraw/${merchantId || "YOUR_MERCHANT_ID"}?${params.toString()}`;
}
