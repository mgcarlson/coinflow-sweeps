import Card from "../components/Card.jsx";
import { usd, coins } from "../lib/money.js";

export default function PendingReviewScreen({ nav, activeRequest }) {
  if (!activeRequest) return null;
  return (
    <div className="screen">
      <Card kind="merchant" title="Withdrawal Submitted">
        <div style={{ fontWeight: 700, marginBottom: 2, fontSize: 18 }}>
          {usd(activeRequest.amountCents)} to {activeRequest.destination.alias}
        </div>
        <div style={{ color: "var(--text-mute)", fontSize: 12.5, marginBottom: 8 }}>
          {coins(activeRequest.amountCents)} redeemed
        </div>
        <div style={{ color: "var(--warning)", fontSize: 14, lineHeight: 1.6 }}>
          Your withdrawal is being reviewed. Funds are on hold while we process
          your request.
        </div>
        <button className="btn link" onClick={() => nav.popToRoot()}>Back to Home</button>
      </Card>
    </div>
  );
}
