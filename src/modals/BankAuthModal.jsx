import { useEffect } from "react";
import { buildBankAuthUrl } from "../lib/bankAuth.js";

export default function BankAuthModal({ bankAuth, onLinked, onClose }) {
  const url = buildBankAuthUrl(bankAuth);
  const hasSession = !!bankAuth.sessionKey;

  useEffect(() => {
    function handleMessage(e) {
      let data = e && e.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      if (data && data.data === "accountLinked") {
        onLinked(data.info && data.info.type);
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onLinked]);

  return (
    <div className="modal-overlay">
      <div className="bankauth-panel">
        <div className="browser-chrome">
          <span className="url">Secure account linking</span>
          <button onClick={onClose}>✕</button>
        </div>
        {hasSession ? (
          <iframe src={url} title="Link payout method" allow="clipboard-write" />
        ) : (
          <div className="bankauth-fallback">
            <div style={{ fontSize: 32 }}>🏦</div>
            <div>
              <strong>Preparing your session…</strong>
              <p style={{ color: "#666", fontSize: 13.5 }}>
                Go back and tap <strong>Withdraw Funds</strong> from your
                balance to start again.
              </p>
            </div>
            <button className="btn ghost" style={{ width: "auto" }} onClick={onClose}>Close</button>
          </div>
        )}
      </div>
    </div>
  );
}
