import { useEffect, useState } from "react";

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export function colorOf(n) {
  if (n === 0) return "green";
  return RED.has(n) ? "red" : "black";
}

export function playRoulette(betCents, betType, seed = Date.now()) {
  const n = seed % 37;
  const color = colorOf(n);
  let multiplier = 0;
  if (betType === "green" && n === 0) multiplier = 14;
  else if (betType === color) multiplier = 2;
  const payout = Math.floor(betCents * multiplier);
  return { number: n, color, multiplier, payout };
}

export default function RouletteWheel({ spinning, resultNumber, onSettled }) {
  const [rotation, setRotation] = useState(0);
  const [label, setLabel] = useState("—");

  useEffect(() => {
    if (!spinning || resultNumber == null) return undefined;
    const segment = 360 / 37;
    const target = 360 * 6 + (360 - resultNumber * segment);
    setRotation(target);
    const t = setTimeout(() => {
      setLabel(String(resultNumber));
      onSettled?.(resultNumber);
    }, 3200);
    return () => clearTimeout(t);
  }, [spinning, resultNumber, onSettled]);

  return (
    <div className="roulette-wrap">
      <div className="roulette-pointer" />
      <div
        className="roulette-wheel"
        style={{
          transform: `rotate(${rotation}deg)`,
          transition: spinning ? "transform 3.2s cubic-bezier(0.12, 0.75, 0.08, 1)" : "none",
        }}
      >
        <div className="roulette-hub">{label}</div>
      </div>
    </div>
  );
}
