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
        />
      </div>

      {withdrawalError && <div className="toast error">{withdrawalError}</div>}
      {depositError && <div className="toast error">{depositError}</div>}

      <div>
        <div className="section-label">Play a game</div>
        <div className="games-grid">
          {GAMES.map((g) => (
            <GameCard key={g.id} game={g} onPlay={onPlayGame} />
          ))}
        </div>
      </div>

      <div className="card merchant">
        <h2>Recent Wins</h2>
        {state.recentWins.length === 0 ? (
          <div className="empty-state">Play a game to start your win history.</div>
        ) : (
          state.recentWins.map((w, i) => (
            <div className="row" key={i}>
              <div className="label">{w.game}</div>
              <div className="value" style={{ color: "var(--accent)" }}>+{coins(w.amountCents)}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
