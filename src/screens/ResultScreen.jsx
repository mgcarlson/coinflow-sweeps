import Card from "../components/Card.jsx";
import Row from "../components/Row.jsx";
import { usd, coins } from "../lib/money.js";
import { SPEED_LABEL } from "../lib/mockCoinflow.js";

export default function ResultScreen({ nav, activeRequest }) {
  if (!activeRequest) return null;
  const r = activeRequest;

  if (r.status === "completed") {
    return (
      <div className="screen">
        <Card kind="merchant" title="Withdrawal Complete">
          <div style={{ color: "var(--accent)", fontWeight: 700, marginBottom: 4 }}>
            Withdrawal approved.
          </div>
          <div style={{ fontSize: 26, fontWeight: 700, margin: "6px 0 2px" }}>{usd(r.amountCents)}</div>
          <div style={{ color: "var(--text-mute)", fontSize: 12.5, marginBottom: 10 }}>
            {coins(r.amountCents)} redeemed to the destination below.
          </div>
          <Row label="Destination" value={r.destination.alias} />
          <Row label="Requested speed" value={SPEED_LABEL[r.speed]} />
          <Row label="Effective speed" value={SPEED_LABEL[r.effectiveSpeed]} />
          <Row label="Confirmation" value={r.signature} />
        </Card>
        <button className="btn primary" onClick={() => nav.popToRoot()}>Back to Home</button>
      </div>
    );
  }

  if (r.status === "denied") {
    return (
      <div className="screen">
        <Card kind="merchant" title="Withdrawal Declined">
          <div style={{ color: "var(--danger)", fontWeight: 700, marginBottom: 10 }}>Withdrawal declined.</div>
          <Row label="Amount" value={`${usd(r.amountCents)} (${coins(r.amountCents)})`} />
          <Row label="Reason" value={r.denyReason} />
          <div className="card-note" style={{ marginTop: 10 }}>
            Your held funds have been released back to your available balance.
          </div>
        </Card>
        <button className="btn primary" onClick={() => nav.popToRoot()}>Back to Home</button>
      </div>
    );
  }

  return (
    <div className="screen">
      <Card kind="merchant" title="Withdrawal Failed">
        <div style={{ color: "var(--danger)", fontWeight: 700, marginBottom: 10 }}>We couldn't process this withdrawal.</div>
        <Row label="Amount" value={`${usd(r.amountCents)} (${coins(r.amountCents)})`} />
        <Row label="Error" value={r.denyReason} />
        <div className="card-note" style={{ marginTop: 10 }}>Your held funds have been released back to your available balance.</div>
      </Card>
      <button className="btn primary" onClick={() => nav.popToRoot()}>Back to Home</button>
    </div>
  );
}
