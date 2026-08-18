import { useState } from "react";
import { Pencil } from "lucide-react";
import Card from "../components/Card.jsx";
import TopBar from "../components/TopBar.jsx";
import MethodRow from "../components/MethodRow.jsx";
import { usd, coins } from "../lib/money.js";
import { MockCoinflow, METHOD_SPEEDS } from "../lib/mockCoinflow.js";

export default function WithdrawAmountScreen({ state, nav, draft, setDraft }) {
  const available = state.balanceCents - state.holdCents;

  // Arriving here from clicking a destination directly on the Wallet
  // screen means draft.method is already set - skip the picker and show a
  // compact summary instead, with a "Change" affordance if they change
  // their mind.
  const [methodId, setMethodId] = useState(draft.method?.id || state.linkedMethods[0]?.id || null);
  const [pickerOpen, setPickerOpen] = useState(!draft.method);
  const [amount, setAmount] = useState("");
  const [quote, setQuote] = useState(null);
  const [speed, setSpeed] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const method = state.linkedMethods.find((m) => m.id === methodId);
  const amountCents = Math.round((parseFloat(amount) || 0) * 100);

  async function handleGetQuote() {
    setError("");
    setQuote(null);
    setSpeed(null);
    if (!method) { setError("Select a payout method first."); return; }
    const dollars = parseFloat(amount);
    if (isNaN(dollars) || dollars <= 0) { setError("Enter a valid amount."); return; }
    const cents = Math.round(dollars * 100);
    if (cents > available) { setError("Amount exceeds your available balance."); return; }
    setLoading(true);
    const options = await MockCoinflow.getQuote(cents);
    setLoading(false);
    const allowed = options.filter((o) => METHOD_SPEEDS[method.type].includes(o.speed));
    setQuote({ cents, options: allowed });
  }

  function handleContinue() {
    if (!method || !quote || !speed) return;
    const option = quote.options.find((o) => o.speed === speed);
    setDraft({ method, amountCents: quote.cents, option });
    nav.push("confirm");
  }

  return (
    <div className="screen">
      <TopBar title="Withdraw Funds" onBack={() => nav.pop()} />
      <Card kind="merchant" title="Choose Destination & Amount">
        <label className="field-label">Send to:</label>
        {!pickerOpen && method ? (
          <div style={{ marginBottom: 10 }}>
            <MethodRow method={method} showChevron={false} onClick={() => {}} />
            <button
              className="btn link"
              style={{ marginTop: -4 }}
              onClick={() => setPickerOpen(true)}
            >
              <Pencil size={12} /> Change destination
            </button>
          </div>
        ) : (
          state.linkedMethods.map((m) => (
            <MethodRow
              key={m.id}
              method={m}
              selected={m.id === methodId}
              showChevron={false}
              onClick={() => {
                setMethodId(m.id);
                setPickerOpen(false);
              }}
            />
          ))
        )}

        <label className="field-label" style={{ marginTop: 8 }}>
          Amount to withdraw in USD (max {usd(available)} · {coins(available)}):
        </label>
        <input className="field" type="number" step="0.01" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
        {amountCents > 0 && (
          <div className="card-note" style={{ marginTop: -6 }}>= {coins(amountCents)}</div>
        )}

        {error && <div className="toast error">{error}</div>}

        <button className="btn ghost" onClick={handleGetQuote} disabled={loading}>
          {loading ? "Fetching quote..." : "Get Quote"}
        </button>

        {quote && (
          <div style={{ marginTop: 12 }}>
            {quote.options.map((o) => (
              <div
                key={o.speed}
                className={"quote-option" + (speed === o.speed ? " selected" : "")}
                onClick={() => setSpeed(o.speed)}
              >
                <div className="qo-left">{o.label}</div>
                <div className="qo-right">fee {usd(o.feeCents)}<br />{o.delivery}</div>
              </div>
            ))}
          </div>
        )}

        <button className="btn primary" style={{ marginTop: 12 }} disabled={!speed} onClick={handleContinue}>
          Continue
        </button>
      </Card>
    </div>
  );
}
