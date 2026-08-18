import { useEffect, useState } from "react";

const SYMBOLS = ["🍒", "🍋", "🔔", "💎", "7️⃣", "⭐"];

const PAYOUTS = {
  "7️⃣7️⃣7️⃣": 25,
  "💎💎💎": 12,
  "⭐⭐⭐": 8,
  "🔔🔔🔔": 6,
  "🍒🍒🍒": 5,
  "🍋🍋🍋": 4,
};

function randomSymbol(rng) {
  return SYMBOLS[Math.floor(rng() * SYMBOLS.length)];
}

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function playSlots(betCents, seed = Date.now()) {
  const rng = mulberry32(seed >>> 0);
  // Soften house edge for demo fun: ~18% chance of forcing a pair-friendly line.
  let reels;
  if (rng() < 0.18) {
    const s = randomSymbol(rng);
    reels = [s, s, rng() < 0.35 ? s : randomSymbol(rng)];
  } else {
    reels = [randomSymbol(rng), randomSymbol(rng), randomSymbol(rng)];
  }
  const key = reels.join("");
  let multiplier = PAYOUTS[key] || 0;
  if (!multiplier && reels[0] === reels[1]) multiplier = 1.5;
  if (!multiplier && reels[1] === reels[2]) multiplier = 1.2;
  const payout = Math.floor(betCents * multiplier);
  return { reels, multiplier, payout };
}

export default function SlotReels({ spinning, resultReels, onSettled }) {
  const [display, setDisplay] = useState(["❓", "❓", "❓"]);

  useEffect(() => {
    if (!spinning || !resultReels) return undefined;
    let tick = 0;
    const iv = setInterval(() => {
      tick += 1;
      setDisplay([
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
        SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
      ]);
      if (tick > 14) {
        clearInterval(iv);
        setDisplay(resultReels);
        onSettled?.(resultReels);
      }
    }, 90);
    return () => clearInterval(iv);
  }, [spinning, resultReels, onSettled]);

  return (
    <div className="slots-frame">
      {display.map((s, i) => (
        <div key={i} className={"slot-reel" + (spinning ? " spinning" : "")}>
          <span className="slot-symbol">{s}</span>
        </div>
      ))}
    </div>
  );
}
