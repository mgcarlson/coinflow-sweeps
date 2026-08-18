import { useState } from "react";
import { Wallet, ChevronDown, ArrowDownToLine, Plus } from "lucide-react";
import { usd, coins } from "../lib/money.js";

export default function WalletPill({
  availableCents,
  onWithdraw,
  onDeposit,
  onSignOut,
  withdrawLoading = false,
  depositLoading = false,
  pulse = false,
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="wallet-pill-wrap">
      <button className={"wallet-pill" + (pulse ? " pulse" : "")} onClick={() => setOpen((o) => !o)}>
        <span className="wp-icon"><Wallet size={14} /></span>
        <span className="wp-text">
          <span className="wp-usd">{usd(availableCents)}</span>
          <span className="wp-sc">{coins(availableCents)}</span>
        </span>
        <span className="wp-chevron"><ChevronDown size={16} /></span>
      </button>

      {open && (
        <>
          <div className="dropdown-backdrop" onClick={() => setOpen(false)} />
          <div className="wallet-dropdown">
            <div className="wd-label">AVAILABLE BALANCE</div>
            <div className="wd-usd">{usd(availableCents)}</div>
            <div className="wd-sc">{coins(availableCents)} redeemable</div>
            <button
              className="btn coinflow"
              disabled={depositLoading}
              onClick={() => {
                setOpen(false);
                onDeposit();
              }}
            >
              <Plus size={16} /> {depositLoading ? "Preparing…" : "Get Coins"}
            </button>
            <button
              className="btn primary"
              style={{ marginTop: 8 }}
              disabled={withdrawLoading}
              onClick={() => {
                setOpen(false);
                onWithdraw();
              }}
            >
              <ArrowDownToLine size={16} /> {withdrawLoading ? "Preparing…" : "Withdraw Funds"}
            </button>
            {onSignOut && (
              <button
                className="btn link"
                style={{ marginTop: 8 }}
                onClick={() => {
                  setOpen(false);
                  onSignOut();
                }}
              >
                Sign out
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
