import { useEffect, useState } from "react";
import { X } from "lucide-react";
import TopUpCheckout from "../components/TopUpCheckout.jsx";
import { coins } from "../lib/money.js";

export default function TopUpModal({
  merchantId,
  env,
  sessionKey,
  userId,
  savedCards,
  lastPaymentId,
  onDepositSuccess,
  onCardsSynced,
  onClose,
}) {
  const [successCents, setSuccessCents] = useState(null);

  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape" && successCents == null) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, successCents]);

  function handleSuccess(payload) {
    onDepositSuccess(payload);
    setSuccessCents(payload.creditedCents);
    window.setTimeout(() => onClose(), 1600);
  }

  return (
    <div className="topup-overlay" onClick={successCents == null ? onClose : undefined}>
      <div className="topup-sheet" onClick={(e) => e.stopPropagation()}>
        {successCents != null ? (
          <div className="topup-success">
            <div className="coin-burst" aria-hidden="true">
              {["✦", "●", "◆", "●", "✦", "◆"].map((s, i) => (
                <span key={i} className={"coin-particle p" + i}>
                  {s}
                </span>
              ))}
            </div>
            <div className="topup-success-amount">+{coins(successCents)}</div>
            <div className="topup-success-sub">Added to your balance — back to the game</div>
          </div>
        ) : (
          <>
            <div className="topup-sheet-head">
              <h2>Top up</h2>
              <button className="icon-btn" type="button" onClick={onClose} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <TopUpCheckout
              merchantId={merchantId}
              env={env}
              sessionKey={sessionKey}
              userId={userId}
              savedCards={savedCards}
              lastPaymentId={lastPaymentId}
              onDepositSuccess={handleSuccess}
              onCardsSynced={onCardsSynced}
              compact
            />
          </>
        )}
      </div>
    </div>
  );
}
