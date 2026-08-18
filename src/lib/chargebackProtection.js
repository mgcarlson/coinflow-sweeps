import nsureSDK from "@nsure-ai/web-client-sdk";
import { getCoinflowProtectionHeaders } from "@coinflowlabs/react";

// Per Coinflow chargeback-protection docs:
// https://docs.coinflow.cash/guides/checkout/payment-security-risk-management/fraud-protection/implement-chargeback-protection
export const NSURE_APP_ID = "9JBW2RHC7JNJN8ZQ";
export const SANDBOX_NSURE_PARTNER_ID = "COINFTEST";

let didInitSandbox = false;

/**
 * Explicitly init nSure with sandbox partnerId COINFTEST.
 * CoinflowPurchaseProtection also inits via merchant settings; this guarantees
 * COINFTEST even right after chargeback protection is first enabled.
 */
export function initSandboxNSure({ force = false } = {}) {
  if (typeof window === "undefined") return null;
  if (didInitSandbox && !force) return nsureSDK.getDeviceId();
  try {
    const deviceId = nsureSDK.init({
      appId: NSURE_APP_ID,
      partnerId: SANDBOX_NSURE_PARTNER_ID,
    });
    didInitSandbox = true;
    // Also expose on window for any callers using the script-style API.
    window.nSureSDK = nsureSDK;
    return deviceId;
  } catch (e) {
    console.warn("[chargeback] nSure init failed:", e);
    return null;
  }
}

export function buildChargebackProtectionData({ cents, packId, packLabel } = {}) {
  const amount = Number(cents) || 0;
  return [
    {
      productName: "Sweeps Coins",
      productType: "inGameProduct",
      quantity: 1,
      rawProductData: {
        productID: packId || `sc-pack-${amount}`,
        productDescription: packLabel || `${amount} SC deposit pack`,
        productCategory: "Virtual Currency",
        depositCents: amount,
      },
    },
  ];
}

/**
 * Collect protection headers for API checkout.
 * Prefer Coinflow's helper (device + session + forter), fall back to nSure directly.
 */
export function collectProtectionHeaders() {
  const headers = {};

  try {
    const fromSdk = getCoinflowProtectionHeaders?.() || {};
    for (const [key, value] of Object.entries(fromSdk)) {
      if (value != null && value !== "" && value !== "null") {
        headers[key] = String(value);
      }
    }
  } catch {
    // ignore — fall through to direct nSure read
  }

  if (!headers["x-device-id"]) {
    const deviceId =
      (typeof window !== "undefined" && window.nSureSDK?.getDeviceId?.()) ||
      nsureSDK.getDeviceId?.() ||
      null;
    if (deviceId) headers["x-device-id"] = String(deviceId);
  }

  return headers;
}

export function requireDeviceId(headers = collectProtectionHeaders()) {
  const deviceId = headers["x-device-id"];
  if (!deviceId) {
    throw new Error(
      "Chargeback protection device ID is missing. Wait a moment for nSure (COINFTEST) to initialize, then try again."
    );
  }
  return deviceId;
}
