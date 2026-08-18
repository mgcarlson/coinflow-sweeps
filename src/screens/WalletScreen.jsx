import { useEffect } from "react";
import { CheckCircle2, Clock, XCircle, Loader2, PlusCircle } from "lucide-react";
import Card from "../components/Card.jsx";
import TopBar from "../components/TopBar.jsx";
import MethodRow from "../components/MethodRow.jsx";
import { usd, coins } from "../lib/money.js";
import { statusLabel } from "../lib/seed.js";

const STATUS_ICON = {
  completed: CheckCircle2,
  pending: Clock,
  processing: Loader2,
  denied: XCircle,
  failed: XCircle,
};

// "Destinations" screen - where users manage where their money goes. Linked
// methods load automatically the moment this screen opens (no manual
// refresh button - see the useEffect below), and clicking a method jumps
// straight into the amount screen with that destination already chosen.
export default function WalletScreen({ state, nav, openBankAuth, linkingStatus, onRefreshLinkedMethods, onSelectMethod, onWithdrawFunds }) {
  const available = state.balanceCents - state.holdCents;
  const hasMethod = state.linkedMethods.length > 0;

  useEffect(() => {
    onRefreshLinkedMethods();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="screen">
      <TopBar title="Withdraw" subtitle={`${coins(available)} · ${usd(available)} available`} onBack={() => nav.pop()} />

      <Card
        kind="merchant"
        title="Linked Payout Methods"
      >
        {linkingStatus && linkingStatus.type !== "info" && (
          <div className={"toast " + linkingStatus.type}>{linkingStatus.text}</div>
        )}

        {!hasMethod && linkingStatus && linkingStatus.type === "info" ? (
          <div className="empty-state">Loading your linked accounts…</div>
        ) : !hasMethod ? (
          <div className="empty-state">No payout methods linked yet.</div>
        ) : (
          state.linkedMethods.map((m) => (
            <MethodRow key={m.id} method={m} onClick={() => onSelectMethod(m)} />
          ))
        )}

        <button className="btn coinflow" style={{ marginTop: 10 }} onClick={openBankAuth}>
          <PlusCircle size={16} /> Link New Payout Method
        </button>
        <button
          className="btn primary"
          style={{ marginTop: 10 }}
          onClick={onWithdrawFunds}
          disabled={!hasMethod}
        >
          Withdraw Funds
        </button>
        {!hasMethod && !linkingStatus && (
          <div className="card-note" style={{ marginTop: 8, marginBottom: 0 }}>
            Link a payout method above before you can withdraw.
          </div>
        )}
      </Card>

      <Card kind="merchant" title="Withdrawal History">
        {state.history.length === 0 ? (
          <div className="empty-state">No withdrawals yet.</div>
        ) : (
          state.history.map((h) => {
            const Icon = STATUS_ICON[h.status] || Clock;
            return (
              <div className="history-row" key={h.id}>
                <span className={"hr-icon status-" + h.status}>
                  <Icon size={16} />
                </span>
                <div className="hr-body">
                  <div className="hr-usd">{usd(h.amountCents)}</div>
                  <div className="hr-sc">{coins(h.amountCents)}</div>
                  <div className="hr-meta">{h.destination.alias} · {new Date(h.createdAt).toLocaleString()}</div>
                </div>
                <span className={"status-pill status-" + h.status}>{statusLabel(h.status)}</span>
              </div>
            );
          })
        )}
      </Card>
    </div>
  );
}
