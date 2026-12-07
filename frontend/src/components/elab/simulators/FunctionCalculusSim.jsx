import React, { useEffect, useMemo, useRef, useState } from "react";
import { compileMathExpression } from "../utils/mathParser";

const PRESETS = [
  { label: "x³ - 3x + 2", expr: "x^3 - 3*x + 2" },
  { label: "x² - 2x - 3", expr: "x^2 - 2*x - 3" },
  { label: "2 sin(x)", expr: "2*sin(x)" },
  { label: "exp(-x²/4)", expr: "exp(-(x^2)/4)" },
];

export default function FunctionCalculusSim({
  initialParams = {},
  playing,
  speed = 1,
  resetSignal,
  onTelemetry,
}) {
  const defaultExpr = useMemo(() => {
    if (initialParams.expr) return String(initialParams.expr);
    if (initialParams.coeff_a !== undefined && initialParams.coeff_d === undefined) {
      const a = Number(initialParams.coeff_a ?? 1);
      const b = Number(initialParams.coeff_b ?? -2);
      const c = Number(initialParams.coeff_c ?? -3);
      return `${a}*x^2 + (${b})*x + (${c})`;
    }
    return "x^3 - 3*x + 2";
  }, [initialParams]);

  const [expr, setExpr] = useState(defaultExpr);
  const [x0, setX0] = useState(() => Number(initialParams.tangent_x ?? 1.0));
  const [showDerivative, setShowDerivative] = useState(
    initialParams.show_derivative !== false
  );
  const [showIntegral, setShowIntegral] = useState(true);
  const [boundA, setBoundA] = useState(-1);
  const [boundB, setBoundB] = useState(2);
  const [partitions, setPartitions] = useState(12);
  const [riemannMode, setRiemannMode] = useState("mid"); // left | mid | right

  const canvasRef = useRef(null);
  const x0Ref = useRef(x0);
  x0Ref.current = x0;
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  useEffect(() => {
    setExpr(defaultExpr);
    setX0(Number(initialParams.tangent_x ?? 1.0));
    setBoundA(-1);
    setBoundB(2);
    setPartitions(12);
  }, [resetSignal, defaultExpr, initialParams.tangent_x]);

  const fn = useMemo(() => compileMathExpression(expr), [expr]);

  // Numerical central derivative f'(x)
  const deriv = useMemo(() => {
    if (!fn) return null;
    const h = 1e-4;
    return (x) => (fn(x + h) - fn(x - h)) / (2 * h);
  }, [fn]);

  // Riemann sum definite integral approximation
  const riemannSum = useMemo(() => {
    if (!fn || boundB === boundA) return 0;
    const n = Math.max(1, partitions);
    const dx = (boundB - boundA) / n;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const sampleX =
        riemannMode === "left"
          ? boundA + i * dx
          : riemannMode === "right"
          ? boundA + (i + 1) * dx
          : boundA + (i + 0.5) * dx;
      const y = fn(sampleX);
      if (Number.isFinite(y)) sum += y * dx;
    }
    return sum;
  }, [fn, boundA, boundB, partitions, riemannMode]);

  const fx0 = fn ? fn(x0) : NaN;
  const dfx0 = deriv ? deriv(x0) : NaN;

  useEffect(() => {
    if (!Number.isFinite(fx0)) return;
    onTelemetryRef.current?.({
      xLabel: "Abscisse x₀",
      yLabel: "f(x₀)",
      variables: {
        expression: expr,
        x0: Number(x0.toFixed(2)),
        fx0: Number(fx0.toFixed(3)),
        dfx0: Number.isFinite(dfx0) ? Number(dfx0.toFixed(3)) : null,
        integral_a: boundA,
        integral_b: boundB,
        riemann_n: partitions,
        integral_approx: Number(riemannSum.toFixed(3)),
      },
      measurement: {
        "x₀": Number(x0.toFixed(2)),
        "f(x₀)": Number(fx0.toFixed(3)),
        "f'(x₀)": Number.isFinite(dfx0) ? Number(dfx0.toFixed(3)) : "—",
        "∫f(x)dx": Number(riemannSum.toFixed(3)),
      },
      point: {
        x: Number(x0.toFixed(2)),
        y: Number(fx0.toFixed(3)),
      },
    });
  }, [expr, x0, fx0, dfx0, boundA, boundB, partitions, riemannSum]);

  // Animate tangent scrubber when Play is active
  useEffect(() => {
    if (!playing) return;
    let rafId = null;
    let lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      setX0((prev) => {
        const next = prev + dt * speed * 1.2;
        return next > 4.5 ? -4.5 : Number(next.toFixed(2));
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [playing, speed]);

  // Render high-DPI coordinate plane + curves + tangent + Riemann rectangles
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const W = Math.max(300, rect.width);
    const H = Math.max(260, rect.height);
    if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(H * dpr)) {
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
    }

    const xMin = -5;
    const xMax = 5;
    const yMin = -6;
    const yMax = 6;
    const toX = (x) => ((x - xMin) / (xMax - xMin)) * W;
    const toY = (y) => H - ((y - yMin) / (yMax - yMin)) * H;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, W, H);

    // Coordinate grid
    ctx.strokeStyle = "rgba(148,163,184,0.14)";
    ctx.lineWidth = 1;
    ctx.font = "10px ui-monospace, monospace";
    ctx.fillStyle = "rgba(148,163,184,0.65)";

    for (let gx = Math.ceil(xMin); gx <= xMax; gx++) {
      const px = toX(gx);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, H);
      ctx.stroke();
      if (gx !== 0) ctx.fillText(String(gx), px + 2, toY(0) + 12);
    }
    for (let gy = Math.ceil(yMin); gy <= yMax; gy++) {
      const py = toY(gy);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(W, py);
      ctx.stroke();
      if (gy !== 0) ctx.fillText(String(gy), toX(0) + 4, py - 3);
    }

    // Main axes
    ctx.strokeStyle = "rgba(226,232,240,0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, toY(0));
    ctx.lineTo(W, toY(0));
    ctx.moveTo(toX(0), 0);
    ctx.lineTo(toX(0), H);
    ctx.stroke();

    if (fn) {
      // Riemann sum rectangles for ∫_a^b f(x) dx
      if (showIntegral && boundB > boundA) {
        const n = Math.max(1, partitions);
        const dx = (boundB - boundA) / n;
        for (let i = 0; i < n; i++) {
          const xl = boundA + i * dx;
          const xr = xl + dx;
          const sampleX =
            riemannMode === "left" ? xl : riemannMode === "right" ? xr : (xl + xr) / 2;
          const y = fn(sampleX);
          if (!Number.isFinite(y)) continue;
          const pxL = toX(xl);
          const pxR = toX(xr);
          const py0 = toY(0);
          const pyY = toY(Math.max(yMin - 2, Math.min(yMax + 2, y)));
          ctx.fillStyle = y >= 0 ? "rgba(16,185,129,0.24)" : "rgba(244,63,94,0.24)";
          ctx.strokeStyle = y >= 0 ? "rgba(16,185,129,0.6)" : "rgba(244,63,94,0.6)";
          ctx.lineWidth = 1;
          ctx.fillRect(pxL, Math.min(py0, pyY), pxR - pxL, Math.abs(pyY - py0));
          ctx.strokeRect(pxL, Math.min(py0, pyY), pxR - pxL, Math.abs(pyY - py0));
        }
      }

      // Derivative curve f'(x)
      if (showDerivative && deriv) {
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = "#f472b6";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        let started = false;
        for (let px = 0; px <= W; px += 2) {
          const x = xMin + (px / W) * (xMax - xMin);
          const y = deriv(x);
          if (!Number.isFinite(y) || Math.abs(y) > 40) {
            started = false;
            continue;
          }
          const py = toY(y);
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      // Function curve f(x)
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      let started = false;
      for (let px = 0; px <= W; px += 1.5) {
        const x = xMin + (px / W) * (xMax - xMin);
        const y = fn(x);
        if (!Number.isFinite(y) || Math.abs(y) > 40) {
          started = false;
          continue;
        }
        const py = toY(y);
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.stroke();

      // Tangent line at x0
      if (Number.isFinite(fx0) && Number.isFinite(dfx0)) {
        const tx1 = x0 - 2.2;
        const tx2 = x0 + 2.2;
        const ty1 = fx0 + dfx0 * (tx1 - x0);
        const ty2 = fx0 + dfx0 * (tx2 - x0);

        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(toX(tx1), toY(ty1));
        ctx.lineTo(toX(tx2), toY(ty2));
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(toX(x0), toY(fx0), 5.5, 0, Math.PI * 2);
        ctx.fillStyle = "#fbbf24";
        ctx.fill();
      }
    }

    // HUD box
    ctx.fillStyle = "rgba(15,23,42,0.85)";
    ctx.fillRect(10, 10, 210, 66);
    ctx.strokeStyle = "rgba(148,163,184,0.25)";
    ctx.strokeRect(10, 10, 210, 66);
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillStyle = "#38bdf8";
    ctx.fillText(`f(${x0.toFixed(2)})  = ${Number.isFinite(fx0) ? fx0.toFixed(3) : "—"}`, 18, 28);
    ctx.fillStyle = "#fbbf24";
    ctx.fillText(`f'(${x0.toFixed(2)}) = ${Number.isFinite(dfx0) ? dfx0.toFixed(3) : "—"}`, 18, 45);
    ctx.fillStyle = "#34d399";
    ctx.fillText(`∫[${boundA},${boundB}] ≈ ${riemannSum.toFixed(3)} (n=${partitions})`, 18, 62);

    ctx.restore();
  }, [fn, deriv, x0, fx0, dfx0, showDerivative, showIntegral, boundA, boundB, partitions, riemannMode, riemannSum]);

  return (
    <div className="space-y-4">
      <div className="relative w-full h-[330px] sm:h-[370px] rounded-2xl overflow-hidden border border-border/70 bg-slate-950">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* Expression + Calculus Controls */}
      <div className="space-y-3.5 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <div className="flex-1 flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-1.5">
            <span className="font-mono text-xs font-bold text-sky-500">f(x) =</span>
            <input
              type="text"
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              placeholder="ex: x^3 - 3*x + 2"
              className="flex-1 bg-transparent text-xs font-mono focus:outline-none text-foreground"
            />
            {!fn && <span className="text-[10px] text-rose-500 font-semibold">Syntaxe invalide</span>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setExpr(p.expr)}
                className="px-2 py-1 rounded-lg text-[11px] font-mono bg-background border border-border hover:bg-muted"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <label className="space-y-1">
            <div className="flex justify-between text-xs font-medium">
              <span>Point de tangence x₀</span>
              <span className="font-mono font-semibold">{x0.toFixed(2)}</span>
            </div>
            <input type="range" min={-4.5} max={4.5} step={0.05} value={x0} onChange={(e) => setX0(Number(e.target.value))} className="w-full accent-amber-500" />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between text-xs font-medium">
              <span>Partitions Riemann (n)</span>
              <span className="font-mono font-semibold">{partitions}</span>
            </div>
            <input type="range" min={2} max={60} step={1} value={partitions} onChange={(e) => setPartitions(Number(e.target.value))} className="w-full accent-emerald-500" />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs space-y-1">
              <span className="text-muted-foreground">Borne a: {boundA}</span>
              <input type="range" min={-4} max={boundB - 0.5} step={0.5} value={boundA} onChange={(e) => setBoundA(Number(e.target.value))} className="w-full accent-emerald-500" />
            </label>
            <label className="text-xs space-y-1">
              <span className="text-muted-foreground">Borne b: {boundB}</span>
              <input type="range" min={boundA + 0.5} max={4} step={0.5} value={boundB} onChange={(e) => setBoundB(Number(e.target.value))} className="w-full accent-emerald-500" />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <button
            type="button"
            onClick={() => setShowDerivative((v) => !v)}
            className={`px-2.5 py-1 rounded-lg font-semibold ${
              showDerivative ? "bg-pink-600 text-white" : "bg-background border border-border text-muted-foreground"
            }`}
          >
            Dérivée f'(x)
          </button>
          <button
            type="button"
            onClick={() => setShowIntegral((v) => !v)}
            className={`px-2.5 py-1 rounded-lg font-semibold ${
              showIntegral ? "bg-emerald-600 text-white" : "bg-background border border-border text-muted-foreground"
            }`}
          >
            Intégrale ∫ f(x)dx
          </button>
          {showIntegral && (
            <div className="inline-flex rounded-lg bg-background border border-border p-0.5">
              {[
                { key: "left", label: "Gauche" },
                { key: "mid", label: "Milieu" },
                { key: "right", label: "Droite" },
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setRiemannMode(m.key)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                    riemannMode === m.key ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
