import React, { useEffect, useRef } from "react";

/**
 * Reusable high-DPI 60fps HTML5 Canvas with automatic ResizeObserver
 * and guaranteed cancelAnimationFrame cleanup on unmount.
 */
export function SimCanvas({
  draw,
  playing = true,
  speed = 1,
  height = 360,
  className = "",
  onCanvasClick,
}) {
  const canvasRef = useRef(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, parent.clientWidth || 720);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    const frame = (ts) => {
      const rawDt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;
      const dt = playingRef.current ? rawDt * speedRef.current : 0;
      elapsed += dt;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (drawRef.current) {
        drawRef.current(ctx, w, h, dt, elapsed);
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
    };
  }, [height]);

  function handleClick(e) {
    if (!onCanvasClick || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    onCanvasClick({ x, y, width: rect.width, height: rect.height });
  }

  return (
    <div className={`w-full overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-950 ${className}`}>
      <canvas
        ref={canvasRef}
        onClick={handleClick}
        className={`block w-full ${onCanvasClick ? "cursor-crosshair" : ""}`}
      />
    </div>
  );
}

export function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  format,
}) {
  const display = format ? format(value) : `${value}${unit ? ` ${unit}` : ""}`;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className="font-mono font-semibold text-foreground">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-indigo-500 cursor-pointer"
      />
    </div>
  );
}

export function StatTile({ label, value, accent = "text-foreground" }) {
  return (
    <div className="rounded-xl border border-border/70 bg-muted/35 px-3 py-2">
      <div className="text-[11px] text-muted-foreground truncate">{label}</div>
      <div className={`font-mono text-sm font-bold truncate ${accent}`}>{value}</div>
    </div>
  );
}

export function SegControl({ options, value, onChange }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl border border-border/70 bg-muted/40 p-1">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
            value === opt.value
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/** Draw clean Cartesian axes + grid on dark slate canvas */
export function drawAxes(ctx, w, h, xMin, xMax, yMin, yMax, opts = {}) {
  const { xLabel = "x", yLabel = "y", gridColor = "rgba(148,163,184,0.12)" } = opts;
  const toX = (x) => ((x - xMin) / (xMax - xMin)) * w;
  const toY = (y) => h - ((y - yMin) / (yMax - yMin)) * h;

  ctx.fillStyle = "#0b1120";
  ctx.fillRect(0, 0, w, h);

  // Grid
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  const stepX = Math.max(1, Math.round((xMax - xMin) / 10));
  for (let x = Math.ceil(xMin); x <= xMax; x += stepX) {
    const px = toX(x);
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
  }
  const stepY = Math.max(1, Math.round((yMax - yMin) / 8));
  for (let y = Math.ceil(yMin); y <= yMax; y += stepY) {
    const py = toY(y);
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(w, py);
    ctx.stroke();
  }

  // Main axes
  ctx.strokeStyle = "rgba(226,232,240,0.45)";
  ctx.lineWidth = 1.5;
  if (yMin <= 0 && yMax >= 0) {
    const y0 = toY(0);
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(w, y0);
    ctx.stroke();
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillText(xLabel, w - 24, y0 - 6);
  }
  if (xMin <= 0 && xMax >= 0) {
    const x0 = toX(0);
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0, h);
    ctx.stroke();
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillText(yLabel, x0 + 6, 14);
  }

  return { toX, toY };
}

export function drawArrow(ctx, x1, y1, x2, y2, color = "#38bdf8", width = 2.5, label = "") {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const ang = Math.atan2(dy, dx);
  const head = Math.min(11, len * 0.35);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.42), y2 - head * Math.sin(ang - 0.42));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.42), y2 - head * Math.sin(ang + 0.42));
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(label, x2 + 6, y2 - 6);
  }
  ctx.restore();
}
