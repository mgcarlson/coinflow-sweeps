import WalletPill from "../components/WalletPill.jsx";
import GameCard from "../components/GameCard.jsx";
import { coins } from "../lib/money.js";
import { GAMES } from "../lib/seed.js";

export default function HomeScreen({
  state,
  nav,
  onWithdraw,
  onDeposit,
  onPlayGame,
  withdrawalPreparing,
  depositPreparing,
  withdrawalError,
  depositError,
  onSignOut,
  balancePulse,
}) {
  const available = state.balanceCents - state.holdCents;

  return (
    <div className="screen">
      <div className="topbar">
        <div>
          <h1>COINFLOW SWEEPS</h1>
          <div className="sub">Welcome back, {state.userDisplayName}</div>
        </div>
        <div className="spacer" />
        <WalletPill
          availableCents={available}
          onWithdraw={onWithdraw}
          onDeposit={onDeposit}
          onSignOut={onSignOut}
          withdrawLoading={withdrawalPreparing}
          depositLoading={depositPreparing}
          pulse={balancePulse}
        />
      </div>

      {withdrawalError && <div className="toast error">{withdrawalError}</div>}
      {depositError && <div className="toast error">{depositError}</div>}

      {available === 0 && (
        <button type="button" className="get-coins-banner" onClick={onDeposit} disabled={depositPreparing}>
          <span className="get-coins-glow" />
          <span className="get-coins-title">{depositPreparing ? "Preparing…" : "Get Sweeps Coins"}</span>
        </button>
      )}

      <div className="games-grid">
        {GAMES.map((g) => (
          <GameCard key={g.id} game={g} onPlay={onPlayGame} />
        ))}
      </div>

      {state.recentWins.length > 0 && (
        <div className="card merchant">
          <h2>Recent Wins</h2>
          {state.recentWins.map((w, i) => (
            <div className="row" key={i}>
              <div className="label">{w.game}</div>
              <div className="value" style={{ color: "var(--accent)" }}>+{coins(w.amountCents)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
