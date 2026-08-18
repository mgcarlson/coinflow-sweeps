import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3001;
const COINFLOW_API_BASE = process.env.COINFLOW_API_BASE || "https://api-sandbox.coinflow.cash";
const MERCHANT_ID = process.env.COINFLOW_MERCHANT_ID || "";
const API_KEY = process.env.COINFLOW_API_KEY || "";
const COINFLOW_ENV = process.env.COINFLOW_ENV || "sandbox";
const ALLOWED_WITHDRAW_SPEEDS = process.env.COINFLOW_ALLOWED_WITHDRAW_SPEEDS || "standard,same_day,card";

const app = express();
app.use(express.json());

function requireConfig(res) {
  if (!MERCHANT_ID || !API_KEY) {
    res.status(500).json({
      error: "Server is missing COINFLOW_MERCHANT_ID or COINFLOW_API_KEY in .env",
    });
    return false;
  }
  return true;
}

function isNoWithdrawerError(message) {
  return /no withdrawer/i.test(String(message));
}

async function coinflowFetch(pathname, { userId, sessionKey, method = "GET", body, extraHeaders } = {}) {
  const headers = {
    Authorization: API_KEY,
    "Content-Type": "application/json",
    ...(extraHeaders || {}),
  };
  if (userId) headers["x-coinflow-auth-user-id"] = userId;
  if (sessionKey) headers["x-coinflow-auth-session-key"] = sessionKey;

  const res = await fetch(`${COINFLOW_API_BASE}${pathname}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text().catch(() => "");
  return { res, text };
}

function parseJsonSafe(text) {
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return null;
  }
}

function formatCoinflowError(data, text, status, statusText) {
  if (data == null) return `${status} ${statusText} ${text}`.trim();
  if (typeof data === "string") return data;
  if (typeof data.message === "string") return data.message;
  if (typeof data.error === "string") return data.error;
  if (Array.isArray(data.errors)) {
    return data.errors
      .map((e) => (typeof e === "string" ? e : e?.message || JSON.stringify(e)))
      .join("; ");
  }
  if (data.message != null) return JSON.stringify(data.message);
  if (data.error != null) return JSON.stringify(data.error);
  return `${status} ${statusText} ${text}`.trim();
}

function pickProtectionHeaders(raw = {}) {
  const out = {};
  for (const key of ["x-device-id", "x-session-id", "x-forter-token", "x-coinflow-referrer"]) {
    const value = raw[key];
    if (value != null && value !== "" && value !== "null" && value !== "undefined") {
      out[key] = String(value);
    }
  }
  return out;
}

function depositChargebackProtection(cents, packId, packLabel) {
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

app.get("/api/config", (_req, res) => {
  if (!requireConfig(res)) return;
  res.json({
    merchantId: MERCHANT_ID,
    env: COINFLOW_ENV,
    allowedWithdrawSpeeds: ALLOWED_WITHDRAW_SPEEDS,
  });
});

app.post("/api/session-key", async (req, res) => {
  if (!requireConfig(res)) return;
  const userId = String(req.body?.userId || "").trim();
  if (!userId) {
    res.status(400).json({ error: "userId is required" });
    return;
  }

  try {
    const { res: cfRes, text } = await coinflowFetch("/api/auth/session-key", { userId });
    if (!cfRes.ok) {
      res.status(cfRes.status).json({ error: `${cfRes.status} ${cfRes.statusText} ${text}`.trim() });
      return;
    }
    const data = JSON.parse(text);
    if (!data.key) {
      res.status(502).json({ error: "Coinflow response did not include a session key" });
      return;
    }
    res.json({ key: data.key });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/withdraw", async (req, res) => {
  if (!requireConfig(res)) return;
  const userId = String(req.query.userId || "").trim();
  if (!userId) {
    res.status(400).json({ error: "userId is required" });
    return;
  }

  try {
    const { res: cfRes, text } = await coinflowFetch("/api/withdraw", { userId });
    if (!cfRes.ok) {
      if (isNoWithdrawerError(text)) {
        res.json({ withdrawer: null });
        return;
      }
      res.status(cfRes.status).json({ error: `${cfRes.status} ${cfRes.statusText} ${text}`.trim() });
      return;
    }
    const data = JSON.parse(text);
    res.json({ withdrawer: data.withdrawer || null });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/checkout/jwt", async (req, res) => {
  if (!requireConfig(res)) return;
  const cents = Number(req.body?.cents);
  const email = String(req.body?.email || "").trim();
  if (!Number.isFinite(cents) || cents < 1) {
    res.status(400).json({ error: "cents must be a positive number" });
    return;
  }

  const body = {
    subtotal: { cents, currency: "USD" },
    chargebackProtectionData: depositChargebackProtection(cents),
    webhookInfo: { type: "sweeps_deposit", cents },
  };
  if (email) body.email = email;

  try {
    const { res: cfRes, text } = await coinflowFetch("/api/checkout/jwt-token", {
      method: "POST",
      body,
    });
    if (!cfRes.ok) {
      res.status(cfRes.status).json({ error: `${cfRes.status} ${cfRes.statusText} ${text}`.trim() });
      return;
    }
    const data = parseJsonSafe(text);
    const jwtToken = data?.checkoutJwtToken || data?.jwtToken || data?.token;
    if (!jwtToken) {
      res.status(502).json({ error: "Coinflow response did not include a checkout JWT" });
      return;
    }
    res.json({ jwtToken });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/checkout/card", async (req, res) => {
  if (!requireConfig(res)) return;
  const { sessionKey, cents, card, email } = req.body || {};
  if (!sessionKey || !card || !Number.isFinite(Number(cents)) || Number(cents) < 1) {
    res.status(400).json({ error: "sessionKey, card, and positive cents are required" });
    return;
  }

  const amount = Number(cents);
  const protectionHeaders = pickProtectionHeaders(req.body?.protectionHeaders || {});
  if (!protectionHeaders["x-device-id"]) {
    res.status(400).json({
      error:
        "x-device-id is required when chargeback protection is enabled. Ensure nSure is initialized with partnerId COINFTEST and retry.",
    });
    return;
  }

  const chargebackProtectionData =
    Array.isArray(req.body?.chargebackProtectionData) && req.body.chargebackProtectionData.length
      ? req.body.chargebackProtectionData
      : depositChargebackProtection(amount, req.body?.packId, req.body?.packLabel);

  let jwtToken = req.body?.jwtToken;
  if (!jwtToken) {
    try {
      const { res: jwtRes, text: jwtText } = await coinflowFetch("/api/checkout/jwt-token", {
        method: "POST",
        body: {
          subtotal: { cents: amount, currency: "USD" },
          email: email || card.email,
          chargebackProtectionData,
          webhookInfo: { type: "sweeps_deposit", cents: amount },
        },
      });
      if (!jwtRes.ok) {
        const jwtData = parseJsonSafe(jwtText);
        res.status(jwtRes.status).json({
          error: formatCoinflowError(jwtData, jwtText, jwtRes.status, jwtRes.statusText),
          details: jwtData,
        });
        return;
      }
      const jwtData = parseJsonSafe(jwtText);
      jwtToken = jwtData?.checkoutJwtToken || jwtData?.jwtToken || jwtData?.token;
    } catch (e) {
      res.status(500).json({ error: e.message });
      return;
    }
  }

  const checkoutBody = {
    subtotal: { cents: amount, currency: "USD" },
    card,
    jwtToken,
    chargebackProtectionData,
    webhookInfo: { type: "sweeps_deposit", cents: amount },
  };

  try {
    console.log("[checkout/card] forwarding protection headers", Object.keys(protectionHeaders));
    const { res: cfRes, text } = await coinflowFetch(`/api/checkout/card/${MERCHANT_ID}`, {
      method: "POST",
      sessionKey,
      body: checkoutBody,
      extraHeaders: protectionHeaders,
    });
    const data = parseJsonSafe(text);
    if (!cfRes.ok) {
      console.error("[checkout/card] Coinflow error", cfRes.status, text);
      res.status(cfRes.status).json({
        error: formatCoinflowError(data, text, cfRes.status, cfRes.statusText),
        details: data ?? text,
      });
      return;
    }
    res.json({
      paymentId: data?.paymentId,
      authorizationExpiration: data?.authorizationExpiration,
      token: data?.token || data?.cardToken || null,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/checkout/token", async (req, res) => {
  if (!requireConfig(res)) return;
  const { sessionKey, cents, token, email } = req.body || {};
  const amount = Number(cents);
  if (!sessionKey || !token || !Number.isFinite(amount) || amount < 1) {
    res.status(400).json({ error: "sessionKey, token, and positive cents are required" });
    return;
  }

  const protectionHeaders = pickProtectionHeaders(req.body?.protectionHeaders || {});
  if (!protectionHeaders["x-device-id"]) {
    res.status(400).json({
      error:
        "x-device-id is required when chargeback protection is enabled. Ensure nSure is initialized with partnerId COINFTEST and retry.",
    });
    return;
  }

  const chargebackProtectionData =
    Array.isArray(req.body?.chargebackProtectionData) && req.body.chargebackProtectionData.length
      ? req.body.chargebackProtectionData
      : depositChargebackProtection(amount, req.body?.packId, req.body?.packLabel);

  let jwtToken = req.body?.jwtToken;
  if (!jwtToken) {
    try {
      const { res: jwtRes, text: jwtText } = await coinflowFetch("/api/checkout/jwt-token", {
        method: "POST",
        body: {
          subtotal: { cents: amount, currency: "USD" },
          email,
          chargebackProtectionData,
          webhookInfo: { type: "sweeps_deposit", cents: amount },
        },
      });
      if (!jwtRes.ok) {
        const jwtData = parseJsonSafe(jwtText);
        res.status(jwtRes.status).json({
          error: formatCoinflowError(jwtData, jwtText, jwtRes.status, jwtRes.statusText),
          details: jwtData,
        });
        return;
      }
      const jwtData = parseJsonSafe(jwtText);
      jwtToken = jwtData?.checkoutJwtToken || jwtData?.jwtToken || jwtData?.token;
    } catch (e) {
      res.status(500).json({ error: e.message });
      return;
    }
  }

  try {
    console.log("[checkout/token] forwarding protection headers", Object.keys(protectionHeaders));
    const { res: cfRes, text } = await coinflowFetch(`/api/checkout/token/${MERCHANT_ID}`, {
      method: "POST",
      sessionKey,
      body: {
        subtotal: { cents: amount, currency: "USD" },
        token,
        jwtToken,
        chargebackProtectionData,
        webhookInfo: { type: "sweeps_deposit", cents: amount },
      },
      extraHeaders: protectionHeaders,
    });
    const data = parseJsonSafe(text);
    if (!cfRes.ok) {
      console.error("[checkout/token] Coinflow error", cfRes.status, text);
      res.status(cfRes.status).json({
        error: formatCoinflowError(data, text, cfRes.status, cfRes.statusText),
        details: data ?? text,
      });
      return;
    }
    res.json({
      paymentId: data?.paymentId,
      token: data?.token || token,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/customer", async (req, res) => {
  if (!requireConfig(res)) return;
  const sessionKey = String(req.query.sessionKey || "").trim();
  if (!sessionKey) {
    res.status(400).json({ error: "sessionKey is required" });
    return;
  }

  try {
    const { res: cfRes, text } = await coinflowFetch("/api/customer/v2", { sessionKey });
    const data = parseJsonSafe(text);
    if (!cfRes.ok) {
      if (cfRes.status === 404) {
        res.json({ customer: null, cards: [] });
        return;
      }
      res.status(cfRes.status).json({
        error: formatCoinflowError(data, text, cfRes.status, cfRes.statusText),
        details: data ?? text,
      });
      return;
    }
    const customer = data?.customer || data || null;
    const cards = Array.isArray(customer?.cards) ? customer.cards : [];
    res.json({ customer, cards });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/checkout/card-on-file", async (req, res) => {
  if (!requireConfig(res)) return;
  const { sessionKey, userId, cents, originalPaymentId, token, email } = req.body || {};
  const amount = Number(cents);
  if (!Number.isFinite(amount) || amount < 1) {
    res.status(400).json({ error: "positive cents are required" });
    return;
  }
  if (!originalPaymentId && !token) {
    res.status(400).json({ error: "originalPaymentId or token is required" });
    return;
  }
  if (!userId && !sessionKey) {
    res.status(400).json({ error: "userId or sessionKey is required" });
    return;
  }

  const protectionHeaders = pickProtectionHeaders(req.body?.protectionHeaders || {});
  if (!protectionHeaders["x-device-id"]) {
    res.status(400).json({
      error:
        "x-device-id is required when chargeback protection is enabled. Ensure nSure is initialized with partnerId COINFTEST and retry.",
    });
    return;
  }

  const chargebackProtectionData =
    Array.isArray(req.body?.chargebackProtectionData) && req.body.chargebackProtectionData.length
      ? req.body.chargebackProtectionData
      : depositChargebackProtection(amount, req.body?.packId, req.body?.packLabel);

  let jwtToken = req.body?.jwtToken;
  if (!jwtToken) {
    try {
      const { res: jwtRes, text: jwtText } = await coinflowFetch("/api/checkout/jwt-token", {
        method: "POST",
        body: {
          subtotal: { cents: amount, currency: "USD" },
          email,
          chargebackProtectionData,
          webhookInfo: { type: "sweeps_deposit", cents: amount },
        },
      });
      if (!jwtRes.ok) {
        const jwtData = parseJsonSafe(jwtText);
        res.status(jwtRes.status).json({
          error: formatCoinflowError(jwtData, jwtText, jwtRes.status, jwtRes.statusText),
          details: jwtData,
        });
        return;
      }
      const jwtData = parseJsonSafe(jwtText);
      jwtToken = jwtData?.checkoutJwtToken || jwtData?.jwtToken || jwtData?.token;
    } catch (e) {
      res.status(500).json({ error: e.message });
      return;
    }
  }

  const checkoutBody = {
    subtotal: { cents: amount, currency: "USD" },
    jwtToken,
    chargebackProtectionData,
    webhookInfo: { type: "sweeps_deposit", cents: amount },
  };
  if (originalPaymentId) checkoutBody.originalPaymentId = originalPaymentId;
  else checkoutBody.token = token;

  try {
    console.log("[checkout/card-on-file] forwarding protection headers", Object.keys(protectionHeaders));
    const { res: cfRes, text } = await coinflowFetch("/api/checkout/card-on-file", {
      method: "POST",
      userId: userId || undefined,
      sessionKey: sessionKey || undefined,
      body: checkoutBody,
      extraHeaders: protectionHeaders,
    });
    const data = parseJsonSafe(text);
    if (!cfRes.ok) {
      console.error("[checkout/card-on-file] Coinflow error", cfRes.status, text);
      res.status(cfRes.status).json({
        error: formatCoinflowError(data, text, cfRes.status, cfRes.statusText),
        details: data ?? text,
        expired: cfRes.status === 410,
        notEnabled: cfRes.status === 403,
      });
      return;
    }
    res.json({
      paymentId: data?.paymentId,
      token: data?.token || token || null,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/payout/delegated", async (req, res) => {
  if (!requireConfig(res)) return;
  const { userId, speed, account, amountCents } = req.body || {};
  if (!userId || !speed || !account || !amountCents) {
    res.status(400).json({ error: "userId, speed, account, and amountCents are required" });
    return;
  }

  const idempotencyKey =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `idem_${Date.now()}_${Math.random().toString(36).slice(2)}`;

  try {
    const { res: cfRes, text } = await coinflowFetch("/api/merchant/withdraws/payout/delegated", {
      method: "POST",
      body: {
        speed,
        account,
        userId,
        idempotencyKey,
        amount: { cents: amountCents },
      },
    });
    if (!cfRes.ok) {
      res.status(cfRes.status).json({ error: `${cfRes.status} ${cfRes.statusText} ${text}`.trim() });
      return;
    }
    const data = JSON.parse(text);
    if (!data.signature) {
      res.status(502).json({ error: "Coinflow response did not include a signature" });
      return;
    }
    res.json({ signature: data.signature, effectiveSpeed: data.effectiveSpeed || speed });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

if (process.env.NODE_ENV === "production") {
  const distPath = path.join(__dirname, "../dist");
  app.use(express.static(distPath));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(distPath, "index.html"));
  });
}

app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
  if (!MERCHANT_ID || !API_KEY) {
    console.warn("Warning: set COINFLOW_MERCHANT_ID and COINFLOW_API_KEY in .env");
  }
});
