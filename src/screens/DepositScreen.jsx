import { useEffect, useMemo, useRef, useState } from "react";
import {
  CoinflowApplePayButton,
  CoinflowCardForm,
  CoinflowGooglePayButton,
  Currency,
  useCoinflowProtectionHeaders,
} from "@coinflowlabs/react";
import { CreditCard, Loader2 } from "lucide-react";
import TopBar from "../components/TopBar.jsx";
import Card from "../components/Card.jsx";
import { coinflowApi } from "../lib/coinflowApi.js";
import { DEPOSIT_PACKS, packCreditCents } from "../lib/deposits.js";
import { coins, usd } from "../lib/money.js";
import {
  buildChargebackProtectionData,
  collectProtectionHeaders,
  initSandboxNSure,
  requireDeviceId,
} from "../lib/chargebackProtection.js";

export default function DepositScreen({
  nav,
  merchantId,
  env,
  sessionKey,
  userId,
  onDepositSuccess,
}) {
  const cardRef = useRef(null);
  const getProtectionHeaders = useCoinflowProtectionHeaders();
  const [packId, setPackId] = useState(DEPOSIT_PACKS[1].id);
  const [method, setMethod] = useState("card");
  const [email, setEmail] = useState(`${userId || "player"}@example.com`);
  const [firstName, setFirstName] = useState("Jordan");
  const [lastName, setLastName] = useState("Player");
  const [address1, setAddress1] = useState("201 E Randolph St");
  const [city, setCity] = useState("Chicago");
  const [state, setState] = useState("IL");
  const [zip, setZip] = useState("60601");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [appleHeight, setAppleHeight] = useState(48);
  const [googleHeight, setGoogleHeight] = useState(48);
  const [jwtToken, setJwtToken] = useState("");
  const [jwtReady, setJwtReady] = useState(false);
  const [deviceId, setDeviceId] = useState("");

  const pack = DEPOSIT_PACKS.find((p) => p.id === packId) || DEPOSIT_PACKS[0];
  const creditCents = packCreditCents(pack);
  const chargebackProtectionData = useMemo(
    () =>
      buildChargebackProtectionData({
        cents: pack.cents,
        packId: pack.id,
        packLabel: pack.label,
      }),
    [pack.cents, pack.id, pack.label]
  );

  useEffect(() => {
    if ((env || "sandbox") !== "prod") {
      initSandboxNSure();
    }
    const tick = () => {
      const headers = {
        ...collectProtectionHeaders(),
        ...(getProtectionHeaders?.() || {}),
      };
      const id = headers["x-device-id"] || "";
      setDeviceId(id);
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [env, getProtectionHeaders]);

  useEffect(() => {
    let cancelled = false;
    setJwtReady(false);
    setJwtToken("");
    coinflowApi
      .mintCheckoutJwt({ cents: pack.cents, email })
      .then((data) => {
        if (cancelled) return;
        setJwtToken(data.jwtToken);
        setJwtReady(true);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e.message || "Couldn't prepare checkout JWT");
        setJwtReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pack.cents, email]);

  function gatherHeaders() {
    return {
      ...collectProtectionHeaders(),
      ...(getProtectionHeaders?.() || {}),
    };
  }

  async function handleCardPay() {
    setError("");
    setSuccess("");
    if (!sessionKey) {
      setError("Missing session key — go back and try again.");
      return;
    }
    setSubmitting(true);
    try {
      const protectionHeaders = gatherHeaders();
      requireDeviceId(protectionHeaders);

      const tokenData = await cardRef.current?.tokenize();
      if (!tokenData?.token) throw new Error("Card tokenization failed");
      if (!tokenData.expMonth || !tokenData.expYear) {
        throw new Error("Card tokenization did not return expiration details.");
      }
      if (tokenData.forterToken) {
        protectionHeaders["x-forter-token"] = tokenData.forterToken;
      }

      const result = await coinflowApi.checkoutCard({
        sessionKey,
        cents: pack.cents,
        email,
        jwtToken: jwtToken || undefined,
        protectionHeaders,
        chargebackProtectionData,
        packId: pack.id,
        packLabel: pack.label,
        card: {
          cardToken: tokenData.token,
          expMonth: tokenData.expMonth,
          expYear: tokenData.expYear.slice(-2),
          email,
          firstName,
          lastName,
          address1,
          city,
          state,
          zip,
          country: "US",
        },
      });

      const paymentId = result.paymentId || "unknown";
      setSuccess(`Deposit successful · ${paymentId}`);
      onDepositSuccess({
        paymentId,
        paidCents: pack.cents,
        creditedCents: creditCents,
        method: "card",
      });
    } catch (e) {
      setError(e.message || "Card checkout failed");
    } finally {
      setSubmitting(false);
    }
  }

  function handleWalletSuccess(args) {
    const paymentId = typeof args === "string" ? args : args?.paymentId;
    setSuccess(`Deposit successful · ${paymentId || "ok"}`);
    onDepositSuccess({
      paymentId: paymentId || "wallet",
      paidCents: pack.cents,
      creditedCents: creditCents,
      method,
    });
  }

  function handleWalletError(message) {
    setError(typeof message === "string" ? message : "Wallet payment failed");
  }

  const canRenderWallets = Boolean(merchantId && sessionKey && jwtReady);

  return (
    <div className="screen">
      <TopBar title="Get Coins" subtitle="Add SC to your wallet" onBack={() => nav.pop()} />

      <Card kind="merchant" title="Choose a pack">
        <div className="pack-grid">
          {DEPOSIT_PACKS.map((p) => {
            const credit = packCreditCents(p);
            return (
              <button
                key={p.id}
                type="button"
                className={"pack-tile" + (p.id === packId ? " selected" : "")}
                onClick={() => {
                  setPackId(p.id);
                  setSuccess("");
                  setError("");
                }}
              >
                <div className="pack-price">{p.label}</div>
                <div className="pack-sc">{coins(credit)}</div>
                {p.bonusLabel && <div className="pack-bonus">{p.bonusLabel}</div>}
              </button>
            );
          })}
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <div className="label">You pay</div>
          <div className="value">{usd(pack.cents)}</div>
        </div>
        <div className="row">
          <div className="label">You receive</div>
          <div className="value" style={{ color: "var(--accent)" }}>{coins(creditCents)}</div>
        </div>
      </Card>

      <div className="pay-tabs">
        {[
          { id: "card", label: "Card" },
          { id: "apple", label: "Apple Pay" },
          { id: "google", label: "Google Pay" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={"pay-tab" + (method === t.id ? " active" : "")}
            onClick={() => {
              setMethod(t.id);
              setError("");
              setSuccess("");
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!deviceId && <div className="toast info">Preparing secure checkout…</div>}

      {method === "card" && (
        <Card
          kind="coinflow"
          title="Pay with card"
        >
          <label className="field-label">Card details</label>
          <div className="cf-card-form-host">
            {merchantId ? (
              <CoinflowCardForm
                merchantId={merchantId}
                ref={cardRef}
                env={env || "sandbox"}
                theme={{
                  font: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
                  fontSize: "15px",
                  background: "#1e2532",
                  textColor: "#f4f6fa",
                  showCardIcon: true,
                  cardNumberPlaceholder: "Card number",
                  expirationPlaceholder: "MM / YY",
                  cvvPlaceholder: "CVV",
                }}
              />
            ) : (
              <div className="empty-state">Preparing card form…</div>
            )}
          </div>

          <label className="field-label">Email</label>
          <input className="field" value={email} onChange={(e) => setEmail(e.target.value)} />

          <div className="field-row">
            <div className="field-col">
              <label className="field-label">First name</label>
              <input className="field" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div className="field-col">
              <label className="field-label">Last name</label>
              <input className="field" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>

          <label className="field-label">Billing address</label>
          <input className="field" value={address1} onChange={(e) => setAddress1(e.target.value)} />
          <div className="field-row">
            <div className="field-col">
              <input className="field" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" />
            </div>
            <div className="field-col" style={{ flex: "0 0 64px" }}>
              <input className="field" value={state} onChange={(e) => setState(e.target.value)} placeholder="ST" />
            </div>
            <div className="field-col" style={{ flex: "0 0 90px" }}>
              <input className="field" value={zip} onChange={(e) => setZip(e.target.value)} placeholder="ZIP" />
            </div>
          </div>

          <button
            className="btn coinflow"
            disabled={submitting || !merchantId || !deviceId}
            onClick={handleCardPay}
          >
            {submitting ? <Loader2 size={16} className="spin" /> : <CreditCard size={16} />}
            {submitting ? "Processing…" : `Pay ${usd(pack.cents)}`}
          </button>
        </Card>
      )}

      {method === "apple" && (
        <Card
          kind="coinflow"
          title="Apple Pay"
        >
          {!canRenderWallets ? (
            <div className="empty-state">{error || "Preparing Apple Pay…"}</div>
          ) : (
            <div className="wallet-btn-host" style={{ height: appleHeight }}>
              <CoinflowApplePayButton
                env={env || "sandbox"}
                sessionKey={sessionKey}
                merchantId={merchantId}
                subtotal={{ cents: pack.cents, currency: Currency.USD }}
                jwtToken={jwtToken}
                color="black"
                deviceId={deviceId || undefined}
                handleHeightChange={(h) => setAppleHeight(Number(h) || 48)}
                onSuccess={handleWalletSuccess}
                onError={handleWalletError}
                chargebackProtectionData={chargebackProtectionData}
                webhookInfo={{ type: "sweeps_deposit", packId: pack.id }}
              />
            </div>
          )}
        </Card>
      )}

      {method === "google" && (
        <Card
          kind="coinflow"
          title="Google Pay"
        >
          {!canRenderWallets ? (
            <div className="empty-state">{error || "Preparing Google Pay…"}</div>
          ) : (
            <div className="wallet-btn-host" style={{ height: googleHeight }}>
              <CoinflowGooglePayButton
                env={env || "sandbox"}
                sessionKey={sessionKey}
                merchantId={merchantId}
                subtotal={{ cents: pack.cents, currency: Currency.USD }}
                jwtToken={jwtToken}
                color="black"
                deviceId={deviceId || undefined}
                handleHeightChange={(h) => setGoogleHeight(Number(h) || 48)}
                onSuccess={handleWalletSuccess}
                onError={handleWalletError}
                chargebackProtectionData={chargebackProtectionData}
                webhookInfo={{ type: "sweeps_deposit", packId: pack.id }}
              />
            </div>
          )}
        </Card>
      )}

      {error && <div className="toast error">{error}</div>}
      {success && <div className="toast success">{success}</div>}
    </div>
  );
}
