import Card from "../components/Card.jsx";
import TopBar from "../components/TopBar.jsx";
import Row from "../components/Row.jsx";
import { dual } from "../lib/money.js";
import { SPEED_LABEL } from "../lib/mockCoinflow.js";

export default function FraudConsoleScreen({ nav, state, resolveRequest, onSignOut, isAdmin = false }) {
  const pending = state.history.filter((h) => h.status === "pending");
  return (
    <div className="screen">
      <TopBar
        title="Admin Review Queue"
        subtitle="Approve withdrawals to send payouts"
        onBack={isAdmin ? null : () => nav.pop()}
        right={onSignOut ? <button className="btn link" onClick={onSignOut}>Sign out</button> : null}
      />
      <div className="card-note" style={{ margin: "-4px 0 0" }}>
        Review pending withdrawal requests and approve or decline them.
      </div>
      {pending.length === 0 ? (
        <Card kind="merchant"><div className="empty-state">No withdrawals waiting on review right now.</div></Card>
      ) : (
        pending.map((req) => (
          <Card kind="merchant" title={`Request from ${req.userDisplayName || "user"}`} key={req.id}>
            <Row label="User ID" value={req.userId || "unknown"} />
            <Row label="Amount" value={dual(req.amountCents)} />
            <Row label="Destination" value={req.destination.alias} />
            <Row label="Requested speed" value={SPEED_LABEL[req.speed]} />
            <Row label="Submitted" value={new Date(req.createdAt).toLocaleString()} />
            <div className="btn-row" style={{ marginTop: 12 }}>
              <button className="btn primary" onClick={() => resolveRequest(req.id, "approve")}>Approve</button>
              <button className="btn danger" onClick={() => resolveRequest(req.id, "deny")}>Deny</button>
            </div>
          </Card>
        ))
      )}
    </div>
  );
}
