import Card from "../components/Card.jsx";
import TopBar from "../components/TopBar.jsx";
import Row from "../components/Row.jsx";
import { usd, dual } from "../lib/money.js";

export default function ConfirmScreen({ nav, draft, submitWithdrawal }) {
  if (!draft.method) return null;
  const { method, amountCents, option } = draft;

  return (
    <div className="screen">
      <TopBar title="Review & Submit" onBack={() => nav.pop()} />
      <Card kind="merchant" title="Confirm Withdrawal">
        <Row label="Destination" value={method.type === "bank" ? `Bank account •••• ${method.last4}` : `Debit card •••• ${method.last4}`} />
        <Row label="Amount redeemed" value={dual(amountCents)} />
        <Row label="Fee" value={usd(option.feeCents)} />
        <Row label="You will receive" value={usd(amountCents)} />
        <Row label="Estimated delivery" value={option.delivery} />
      </Card>

      <Card kind="merchant">
        <div style={{ color: "var(--warning)", fontSize: 14, fontStyle: "italic" }}>
          Withdrawals may be reviewed before processing. You will be notified
          when this request is approved or declined.
        </div>
      </Card>

      <button className="btn primary" onClick={submitWithdrawal}>Submit for Review</button>
    </div>
  );
}
