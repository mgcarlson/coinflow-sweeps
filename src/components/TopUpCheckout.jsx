import { useEffect, useMemo, useRef, useState } from "react";
import {
  CoinflowApplePayButton,
  CoinflowCardForm,
  CoinflowCvvForm,
  CoinflowGooglePayButton,
  Currency,
  useCoinflowProtectionHeaders,
} from "@coinflowlabs/react";
import { CreditCard, Loader2, Zap } from "lucide-react";
import { coinflowApi } from "../lib/coinflowApi.js";
import { DEPOSIT_PACKS, packCreditCents } from "../lib/deposits.js";
import { coins, usd } from "../lib/money.js";
import {
  buildChargebackProtectionData,
  collectProtectionHeaders,
  initSandboxNSure,
  requireDeviceId,
} from "../lib/chargebackProtection.js";
import {
  formatSavedCard,
  last4FromToken,
  mapCustomerCards,
  mergeSavedCards,
} from "../lib/savedCards.js";

const CARD_THEME = {
  font: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif",
  fontSize: "15px",
  background: "#1a2030",
  textColor: "#f4f6fa",
  showCardIcon: true,
  cardNumberPlaceholder: "Card number",
  expirationPlaceholder: "MM / YY",
  cvvPlaceholder: "CVV",
};

export default function TopUpCheckout({
  merchantId,
  env,
  sessionKey,
  userId,
  savedCards = [],
  lastPaymentId,
  onDepositSuccess,
  onCardsSynced,
  compact = false,
}) {
  const cardRef = useRef(null);
  const cvvRef = useRef(null);
  const getProtectionHeaders = useCoinflowProtectionHeaders();
  const [packId, setPackId] = useState(DEPOSIT_PACKS[1].id);
  const [cards, setCards] = useState(savedCards);
  const [method, setMethod] = useState(savedCards.length ? "saved" : "card");
  const [selectedCardIdx, setSelectedCardIdx] = useState(0);
  const [savedPayMode, setSavedPayMode] = useState("cvv");
  const [saveCard, setSaveCard] = useState(false);
  const [showBilling, setShowBilling] = useState(false);
  const [email, setEmail] = useState(`${userId || "player"}@example.com`);
  const [firstName, setFirstName] = useState("Jordan");
  const [lastName, setLastName] = useState("Player");
  const [address1, setAddress1] = useState("201 E Randolph St");
  const [city, setCity] = useState("Chicago");
  const [state, setState] = useState("IL");
  const [zip, setZip] = useState("60601");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [appleHeight, setAppleHeight] = useState(48);
  const [googleHeight, setGoogleHeight] = useState(48);
  const [jwtToken, setJwtToken] = useState("");
  const [jwtReady, setJwtReady] = useState(false);
  const [deviceId, setDeviceId] = useState("");

  const pack = DEPOSIT_PACKS.find((p) => p.id === packId) || DEPOSIT_PACKS[0];
  const creditCents = packCreditCents(pack);
  const selectedCard = cards[selectedCardIdx] || cards[0];
  const canOneClick = Boolean(
    selectedCard?.originalPaymentId || (cards.length <= 1 && lastPaymentId)
  );
  const canCvv = Boolean(selectedCard?.token);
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
    setCards(mergeSavedCards(savedCards, cards));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedCards]);

  useEffect(() => {
    setSavedPayMode(canOneClick ? "oneclick" : "cvv");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCardIdx]);

  useEffect(() => {
    if ((env || "sandbox") !== "prod") {
      initSandboxNSure();
    }
    const tick = () => {
      const headers = {
        ...collectProtectionHeaders(),
        ...(getProtectionHeaders?.() || {}),
      };
      setDeviceId(headers["x-device-id"] || "");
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
        setError(e.message || "Couldn't prepare checkout");
        setJwtReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pack.cents, email]);

  useEffect(() => {
    if (!sessionKey) return undefined;
    let cancelled = false;
    coinflowApi
      .fetchCustomer(sessionKey)
      .then((data) => {
        if (cancelled) return;
        const remote = mapCustomerCards(data.cards?.length ? data.cards : data.customer);
        const next = mergeSavedCards(savedCards, remote);
        setCards(next);
        if (next.length && method === "card" && !cards.length) {
          setMethod("saved");
        }
        onCardsSynced?.(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  function gatherHeaders() {
    return {
      ...collectProtectionHeaders(),
      ...(getProtectionHeaders?.() || {}),
    };
  }

  function finishSuccess({ paymentId, methodName, savedCard, saveForNext }) {
    onDepositSuccess({
      paymentId,
      paidCents: pack.cents,
      creditedCents: creditCents,
      method: methodName,
      saveCard: Boolean(saveForNext),
      savedCard: savedCard || null,
    });
  }

  function syncCardsAfterPay(extra = []) {
    if (!sessionKey) return;
    coinflowApi
      .fetchCustomer(sessionKey)
      .then((data) => {
        const remote = mapCustomerCards(data.cards?.length ? data.cards : data.customer);
        onCardsSynced?.(mergeSavedCards(extra, remote));
      })
      .catch(() => {});
  }

  async function handleCardOnFilePay() {
    setError("");
    if (!sessionKey) {
      setError("Missing session key — close and try again.");
      return;
    }
    if (!selectedCard) {
      setError("No saved card on file.");
      return;
    }
    setSubmitting(true);
    try {
      const protectionHeaders = gatherHeaders();
      requireDeviceId(protectionHeaders);
      const originalPaymentId = selectedCard.originalPaymentId || lastPaymentId || undefined;
      const token = originalPaymentId ? undefined : selectedCard.token;
      const result = await coinflowApi.checkoutCardOnFile({
        sessionKey,
        userId,
        cents: pack.cents,
        originalPaymentId,
        token,
        email,
        jwtToken: jwtToken || undefined,
        protectionHeaders,
        chargebackProtectionData,
        packId: pack.id,
        packLabel: pack.label,
      });
      finishSuccess({
        paymentId: result.paymentId || "cof",
        methodName: "card-on-file",
        saveForNext: true,
        savedCard: {
          ...selectedCard,
          token: result.token || selectedCard.token,
          originalPaymentId: selectedCard.originalPaymentId || lastPaymentId,
        },
      });
    } catch (e) {
      if (canCvv) {
        setSavedPayMode("cvv");
        setError(
          e.expired || e.status === 410
            ? "Enter your CVV to verify this card."
            : e.notEnabled || e.status === 403
              ? "One-click isn’t available — enter CVV to pay."
              : e.message || "One-click failed. Enter CVV to continue."
        );
      } else {
        setMethod("card");
        setError(e.message || "One-click checkout failed");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSavedCvvPay() {
    setError("");
    if (!sessionKey) {
      setError("Missing session key — close and try again.");
      return;
    }
    if (!selectedCard?.token) {
      setError("This card needs to be re-entered.");
      setMethod("card");
      return;
    }
    setSubmitting(true);
    try {
      const protectionHeaders = gatherHeaders();
      requireDeviceId(protectionHeaders);
      const tokenData = await cvvRef.current?.tokenize();
      if (!tokenData?.token) throw new Error("Enter a valid CVV");
      if (tokenData.forterToken) {
        protectionHeaders["x-forter-token"] = tokenData.forterToken;
      }
      const result = await coinflowApi.checkoutToken({
        sessionKey,
        cents: pack.cents,
        token: tokenData.token,
        email,
        jwtToken: jwtToken || undefined,
        protectionHeaders,
        chargebackProtectionData,
        packId: pack.id,
        packLabel: pack.label,
      });
      finishSuccess({
        paymentId: result.paymentId || "saved",
        methodName: "saved-card",
        saveForNext: true,
        savedCard: {
          ...selectedCard,
          token: result.token || selectedCard.token,
          originalPaymentId: selectedCard.originalPaymentId || lastPaymentId || result.paymentId,
        },
      });
    } catch (e) {
      setError(e.message || "Saved card checkout failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCardPay() {
    setError("");
    if (!sessionKey) {
      setError("Missing session key — close and try again.");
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
      const saved = {
        last4: last4FromToken(tokenData.token),
        token: result.token || null,
        originalPaymentId: saveCard ? paymentId : null,
      };
      finishSuccess({
        paymentId,
        methodName: "card",
        saveForNext: saveCard,
        savedCard: saved,
      });
      syncCardsAfterPay([saved]);
    } catch (e) {
      setError(e.message || "Card checkout failed");
    } finally {
      setSubmitting(false);
    }
  }

  function handleWalletSuccess(args) {
    const paymentId = typeof args === "string" ? args : args?.paymentId;
    finishSuccess({
      paymentId: paymentId || "wallet",
      methodName: method,
      saveForNext: false,
    });
  }

  function handleWalletError(message) {
    setError(typeof message === "string" ? message : "Wallet payment failed");
  }

  const canRenderWallets = Boolean(merchantId && sessionKey && jwtReady);
  const payTabs = [
    ...(cards.length ? [{ id: "saved", label: "Saved" }] : []),
    { id: "card", label: cards.length ? "New" : "Card" },
    { id: "apple", label: "Apple" },
    { id: "google", label: "Google" },
  ];

  return (
    <div className={"topup-checkout" + (compact ? " compact" : "")}>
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
                setError("");
              }}
            >
              <div className="pack-price">{p.label}</div>
              <div className="pack-sc">{coins(credit)}{p.bonusLabel ? ` · ${p.bonusLabel}` : ""}</div>
            </button>
          );
        })}
      </div>

      <div className="pay-tabs">
        {payTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={"pay-tab" + (method === t.id ? " active" : "")}
            onClick={() => {
              setMethod(t.id);
              setError("");
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {method === "saved" && selectedCard && (
        <div className="saved-card-panel">
          {cards.map((card, idx) => (
            <button
              key={(card.token || card.last4) + idx}
              type="button"
              className={"saved-card-row" + (idx === selectedCardIdx ? " selected" : "")}
              onClick={() => {
                setSelectedCardIdx(idx);
                setError("");
              }}
            >
              <span className="saved-card-brand">{formatSavedCard(card)}</span>
            </button>
          ))}

          {(canOneClick || canCvv) && (
            <div className="saved-mode-tabs">
              {canOneClick && (
                <button
                  type="button"
                  className={"saved-mode" + (savedPayMode === "oneclick" ? " active" : "")}
                  onClick={() => {
                    setSavedPayMode("oneclick");
                    setError("");
                  }}
                >
                  One-click
                </button>
              )}
              {canCvv && (
                <button
                  type="button"
                  className={"saved-mode" + (savedPayMode === "cvv" ? " active" : "")}
                  onClick={() => {
                    setSavedPayMode("cvv");
                    setError("");
                  }}
                >
                  Enter CVV
                </button>
              )}
            </div>
          )}

          {savedPayMode === "cvv" && canCvv && (
            <>
              <label className="field-label">CVV</label>
              <div className="cf-cvv-form-host">
                {merchantId ? (
                  <CoinflowCvvForm
                    key={selectedCard.token}
                    ref={cvvRef}
                    merchantId={merchantId}
                    env={env || "sandbox"}
                    token={selectedCard.token}
                    theme={CARD_THEME}
                  />
                ) : (
                  <div className="empty-state">Preparing CVV…</div>
                )}
              </div>
              <button
                className="btn coinflow"
                disabled={submitting || !merchantId || !deviceId}
                onClick={handleSavedCvvPay}
              >
                {submitting ? <Loader2 size={16} className="spin" /> : <CreditCard size={16} />}
                {submitting ? "Processing…" : `Pay ${usd(pack.cents)}`}
              </button>
            </>
          )}

          {savedPayMode === "oneclick" && canOneClick && (
            <button
              className="btn coinflow"
              disabled={submitting || !merchantId || !deviceId}
              onClick={handleCardOnFilePay}
            >
              {submitting ? <Loader2 size={16} className="spin" /> : <Zap size={16} />}
              {submitting ? "Charging…" : `Pay ${usd(pack.cents)}`}
            </button>
          )}

          {!canOneClick && !canCvv && (
            <button className="btn ghost" type="button" onClick={() => setMethod("card")}>
              Enter card details
            </button>
          )}
        </div>
      )}

      {method === "card" && (
        <div className="new-card-panel">
          <div className="cf-card-form-host">
            {merchantId ? (
              <CoinflowCardForm
                merchantId={merchantId}
                ref={cardRef}
                env={env || "sandbox"}
                theme={CARD_THEME}
              />
            ) : (
              <div className="empty-state">Preparing card form…</div>
            )}
          </div>

          <button
            type="button"
            className="billing-toggle"
            onClick={() => setShowBilling((v) => !v)}
          >
            {showBilling ? "Hide billing" : "Billing details"}
          </button>
          {showBilling && (
            <div className="billing-fields">
              <input className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
              <div className="field-row">
                <div className="field-col">
                  <input className="field" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" />
                </div>
                <div className="field-col">
                  <input className="field" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" />
                </div>
              </div>
              <input className="field" value={address1} onChange={(e) => setAddress1(e.target.value)} placeholder="Address" />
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
            </div>
          )}

          <label className="save-card-consent">
            <input
              type="checkbox"
              checked={saveCard}
              onChange={(e) => setSaveCard(e.target.checked)}
            />
            <span>Save for one-click next time</span>
          </label>

          <button
            className="btn coinflow"
            disabled={submitting || !merchantId || !deviceId}
            onClick={handleCardPay}
          >
            {submitting ? <Loader2 size={16} className="spin" /> : <CreditCard size={16} />}
            {submitting ? "Processing…" : `Pay ${usd(pack.cents)}`}
          </button>
        </div>
      )}

      {method === "apple" && (
        <div className="wallet-pay-panel">
          {!canRenderWallets ? (
            <div className="empty-state">Preparing Apple Pay…</div>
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
        </div>
      )}

      {method === "google" && (
        <div className="wallet-pay-panel">
          {!canRenderWallets ? (
            <div className="empty-state">Preparing Google Pay…</div>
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
        </div>
      )}

      {error && <div className="toast error">{error}</div>}
    </div>
  );
}
