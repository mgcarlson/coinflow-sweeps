import { useCallback, useMemo, useRef, useState } from "react";
import TopBar from "../components/TopBar.jsx";
import Card from "../components/Card.jsx";
import { BET_PRESETS } from "../lib/seed.js";
import { coins } from "../lib/money.js";
import PlinkoBoard, { playPlinko } from "../games/PlinkoBoard.jsx";
import RouletteWheel, { playRoulette } from "../games/RouletteWheel.jsx";
import SlotReels, { playSlots } from "../games/SlotReels.jsx";

export default function GameScreen({ game, availableCents, onSpend, onWin, onTopUp, nav }) {
  const [bet, setBet] = useState(BET_PRESETS[1]);
  const [spinning, setSpinning] = useState(false);
  const [message, setMessage] = useState("");
  const [outcome, setOutcome] = useState(null);
  const [rouletteBet, setRouletteBet] = useState("red");
  const pendingRef = useRef(null);

  const canPlay = availableCents >= bet && !spinning;

  const settle = useCallback(
    (detail) => {
      const pending = pendingRef.current;
      pendingRef.current = null;
      setSpinning(false);
      if (!pending) return;
      if (pending.payout > 0) {
        onWin(pending.payout, game.title);
        setMessage(`You won ${coins(pending.payout)}! ${detail || ""}`.trim());
      } else {
        setMessage(`No win this time. ${detail || ""}`.trim());
      }
    },
    [game.title, onWin]
  );

  function startPlay() {
    if (!canPlay) return;
    setMessage("");
    const ok = onSpend(bet);
    if (!ok) {
      setMessage("Not enough SC for that bet.");
      return;
    }

    const seed = Date.now() + Math.floor(Math.random() * 1e6);
    let result;
    if (game.id === "plinko") result = playPlinko(bet, seed);
    else if (game.id === "roulette") result = playRoulette(bet, rouletteBet, seed);
    else result = playSlots(bet, seed);

    pendingRef.current = result;
    setOutcome(result);
    setSpinning(true);
  }

  const subtitle = useMemo(
    () => `${coins(availableCents)} available · bet ${coins(bet)}`,
    [availableCents, bet]
  );

  return (
    <div className="screen">
      <TopBar
        title={game.title}
        subtitle={subtitle}
        onBack={() => nav.pop()}
        right={
          <button type="button" className="btn coinflow btn-chip" onClick={onTopUp}>
            Get Coins
          </button>
        }
      />

      <Card kind="coinflow">
        {game.id === "plinko" && (
          <PlinkoBoard
            spinning={spinning}
            targetBin={outcome?.bin ?? null}
            onSettled={(_bin, mult) => settle(`${mult}x`)}
          />
        )}

        {game.id === "roulette" && (
          <>
            <RouletteWheel
              spinning={spinning}
              resultNumber={outcome?.number ?? null}
              onSettled={() => {
                const o = pendingRef.current || outcome;
                settle(o ? `Landed ${o.number} (${o.color})` : "");
              }}
            />
            <div className="bet-type-row">
              {["red", "black", "green"].map((t) => (
                <button
                  key={t}
                  type="button"
                  className={"bet-type " + t + (rouletteBet === t ? " selected" : "")}
                  disabled={spinning}
                  onClick={() => setRouletteBet(t)}
                >
                  {t === "green" ? "0 · 14x" : `${t} · 2x`}
                </button>
              ))}
            </div>
          </>
        )}

        {game.id === "slots" && (
          <SlotReels
            spinning={spinning}
            resultReels={outcome?.reels ?? null}
            onSettled={() => {
              const o = pendingRef.current || outcome;
              settle(o?.multiplier ? `${o.multiplier}x` : "");
            }}
          />
        )}

        <div className="bet-row">
          {BET_PRESETS.map((b) => (
            <button
              key={b}
              type="button"
              className={"bet-chip" + (bet === b ? " selected" : "")}
              disabled={spinning}
              onClick={() => setBet(b)}
            >
              {coins(b)}
            </button>
          ))}
        </div>

        <button className="btn primary play-btn" style={{ marginTop: 12 }} disabled={!canPlay} onClick={startPlay}>
          {spinning ? "Playing…" : `Play · ${coins(bet)}`}
        </button>

        {message && (
          <div className={"toast " + (message.includes("won") ? "success" : "info")} style={{ marginTop: 12 }}>
            {message}
          </div>
        )}
        {availableCents < bet && !spinning && (
          <button className="btn link need-coins-link" type="button" onClick={onTopUp}>
            Need more SC? Top up
          </button>
        )}
      </Card>
    </div>
  );
}
