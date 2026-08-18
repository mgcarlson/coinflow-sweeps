import { useEffect, useRef, useState } from "react";

const MULTIPLIERS = [5, 2, 1.5, 0.5, 0.2, 0.5, 1.5, 2, 5];
const ROWS = 8;
const COLS = 9;

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Weighted toward center bins so RTP stays playable for a demo.
function pickBin(rng) {
  const weights = [2, 4, 8, 14, 20, 14, 8, 4, 2];
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return 4;
}

export default function PlinkoBoard({ spinning, targetBin, onSettled }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const settledRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth;
    const cssH = 320;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pegR = 3.5;
    const padX = 18;
    const topY = 28;
    const bottomY = cssH - 42;
    const pegGapY = (bottomY - topY) / (ROWS + 1);
    const slotW = (cssW - padX * 2) / COLS;

    function pegPos(row, col) {
      const count = row + 3;
      const span = (count - 1) * (slotW * 0.72);
      const startX = (cssW - span) / 2;
      return {
        x: startX + col * (slotW * 0.72),
        y: topY + row * pegGapY,
      };
    }

    function drawBoard(ball) {
      ctx.clearRect(0, 0, cssW, cssH);
      const g = ctx.createLinearGradient(0, 0, 0, cssH);
      g.addColorStop(0, "#1a0a3a");
      g.addColorStop(0.45, "#12103a");
      g.addColorStop(1, "#0a1228");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cssW, cssH);

      for (let row = 0; row < ROWS; row++) {
        const count = row + 3;
        for (let col = 0; col < count; col++) {
          const { x, y } = pegPos(row, col);
          ctx.beginPath();
          ctx.arc(x, y, pegR, 0, Math.PI * 2);
          ctx.fillStyle = "#d4f7ff";
          ctx.shadowColor = "rgba(122, 240, 255, 0.9)";
          ctx.shadowBlur = 8;
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      for (let i = 0; i < COLS; i++) {
        const x = padX + i * slotW;
        const active = ball && ball.bin === i && ball.settled;
        const hot = i === 0 || i === COLS - 1;
        ctx.fillStyle = active
          ? "rgba(255, 214, 90, 0.35)"
          : hot
            ? "rgba(255, 94, 196, 0.22)"
            : "rgba(79, 140, 255, 0.18)";
        ctx.fillRect(x + 1, bottomY, slotW - 2, 34);
        ctx.strokeStyle = active ? "#ffd65a" : hot ? "#ff5ec4" : "#7af0ff";
        ctx.strokeRect(x + 1, bottomY, slotW - 2, 34);
        ctx.fillStyle = active ? "#ffd65a" : "#f4f6fa";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${MULTIPLIERS[i]}x`, x + slotW / 2, bottomY + 21);
      }

      if (ball) {
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = "#ffd65a";
        ctx.shadowColor = "rgba(255, 214, 90, 0.95)";
        ctx.shadowBlur = 16;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    drawBoard(null);

    if (!spinning || targetBin == null) return undefined;

    settledRef.current = false;
    const startX = cssW / 2 + (Math.random() - 0.5) * 20;
    const path = [];
    let x = startX;
    let y = 12;
    path.push({ x, y });

    // Bounce path that converges toward targetBin.
    for (let row = 0; row < ROWS; row++) {
      const progress = (row + 1) / ROWS;
      const targetX = padX + (targetBin + 0.5) * slotW;
      const noise = (Math.random() - 0.5) * slotW * (1 - progress) * 0.8;
      x = x * (1 - progress * 0.35) + (targetX + noise) * (progress * 0.35);
      y = topY + row * pegGapY + pegGapY * 0.55;
      path.push({ x, y });
    }
    path.push({ x: padX + (targetBin + 0.5) * slotW, y: bottomY + 10 });

    let i = 0;
    const start = performance.now();
    const duration = 1600;

    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 2);
      const idx = Math.min(path.length - 1.001, eased * (path.length - 1));
      const a = Math.floor(idx);
      const b = Math.min(path.length - 1, a + 1);
      const f = idx - a;
      const ball = {
        x: path[a].x + (path[b].x - path[a].x) * f,
        y: path[a].y + (path[b].y - path[a].y) * f,
        bin: targetBin,
        settled: t >= 1,
      };
      drawBoard(ball);
      if (t < 1) {
        animRef.current = requestAnimationFrame(frame);
      } else if (!settledRef.current) {
        settledRef.current = true;
        onSettled?.(targetBin, MULTIPLIERS[targetBin]);
      }
    }

    animRef.current = requestAnimationFrame(frame);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [spinning, targetBin, onSettled]);

  return <canvas ref={canvasRef} className="game-canvas" style={{ width: "100%", height: 320 }} />;
}

export function playPlinko(betCents, seed = Date.now()) {
  const rng = mulberry32(seed >>> 0);
  const bin = pickBin(rng);
  const multiplier = MULTIPLIERS[bin];
  const payout = Math.floor(betCents * multiplier);
  return { bin, multiplier, payout };
}
