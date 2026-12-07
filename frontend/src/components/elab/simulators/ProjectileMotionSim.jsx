import React, { useEffect, useRef, useState } from "react";
import { Wind, Compass } from "lucide-react";

const DRAG_COEFF = 0.018; // aerodynamic drag constant k/m (1/m)

function stepPhysics(state, dt, g, airResistance) {
  const speed = Math.hypot(state.vx, state.vy);
  const ax = airResistance ? -DRAG_COEFF * speed * state.vx : 0;
  const ay = -g - (airResistance ? DRAG_COEFF * speed * state.vy : 0);

  const vx = state.vx + ax * dt;
  const vy = state.vy + ay * dt;
  const x = state.x + vx * dt;
  const y = state.y + vy * dt;

  return { x, y, vx, vy, t: state.t + dt };
}

export default function ProjectileMotionSim({
  initialParams = {},
  playing,
  speed = 1,
  resetSignal,
  onTelemetry,
}) {
  const [v0, setV0] = useState(() => Number(initialParams.initial_velocity_ms ?? 25));
  const [angleDeg, setAngleDeg] = useState(() => Number(initialParams.angle_deg ?? 45));
  const [gravity, setGravity] = useState(() => Number(initialParams.gravity_ms2 ?? 9.81));
  const [airResistance, setAirResistance] = useState(false);

  const canvasRef = useRef(null);
  const simRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    t: 0,
    landed: false,
    maxHeight: 0,
    range: 0,
    trail: [{ x: 0, y: 0 }],
  });
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  // Reset projectile state when parameters or resetSignal change
  useEffect(() => {
    const rad = (angleDeg * Math.PI) / 180;
    const vx = v0 * Math.cos(rad);
    const vy = v0 * Math.sin(rad);
    simRef.current = {
      x: 0,
      y: 0,
      vx,
      vy,
      t: 0,
      landed: false,
      maxHeight: 0,
      range: 0,
      trail: [{ x: 0, y: 0 }],
    };
  }, [v0, angleDeg, gravity, airResistance, resetSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let rafId = null;
    let lastTs = performance.now();

    const render = (now) => {
      const rawDt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const sim = simRef.current;
      const rad = (angleDeg * Math.PI) / 180;

      // Analytical vacuum metrics for dynamic viewport scaling
      const theoRange = Math.max(20, (v0 * v0 * Math.sin(2 * rad)) / Math.max(0.5, gravity));
      const theoHeight = Math.max(10, (v0 * v0 * Math.sin(rad) ** 2) / (2 * Math.max(0.5, gravity)));
      const worldW = Math.max(30, theoRange * 1.18);
      const worldH = Math.max(15, theoHeight * 1.38);

      if (playing && !sim.landed) {
        const subSteps = 4;
        const dt = (rawDt * speed) / subSteps;
        for (let i = 0; i < subSteps; i++) {
          if (sim.landed) break;
          const next = stepPhysics(sim, dt, gravity, airResistance);
          if (next.y <= 0 && sim.t > 0.01) {
            // Interpolate exact ground impact
            const frac = sim.y / Math.max(1e-6, sim.y - next.y);
            sim.x = sim.x + (next.x - sim.x) * frac;
            sim.y = 0;
            sim.t = sim.t + dt * frac;
            sim.landed = true;
            sim.range = sim.x;
          } else {
            sim.x = next.x;
            sim.y = Math.max(0, next.y);
            sim.vx = next.vx;
            sim.vy = next.vy;
            sim.t = next.t;
            if (sim.y > sim.maxHeight) sim.maxHeight = sim.y;
            sim.range = sim.x;
          }
          if (sim.trail.length < 400) {
            const prev = sim.trail[sim.trail.length - 1];
            if (!prev || Math.hypot(sim.x - prev.x, sim.y - prev.y) > worldW * 0.008 || sim.landed) {
              sim.trail.push({ x: sim.x, y: sim.y });
            }
          }
        }
      }

      // Report live telemetry to Lab Bench
      const currentSpeed = Math.hypot(sim.vx, sim.vy);
      onTelemetryRef.current?.({
        xLabel: "Portée x (m)",
        yLabel: "Hauteur y (m)",
        variables: {
          v0_ms: v0,
          angle_deg: angleDeg,
          gravity_ms2: gravity,
          air_resistance: airResistance,
          time_s: Number(sim.t.toFixed(2)),
          speed_ms: Number(currentSpeed.toFixed(2)),
          max_height_m: Number(sim.maxHeight.toFixed(2)),
          range_m: Number(sim.range.toFixed(2)),
        },
        measurement: {
          "Angle (°)": angleDeg,
          "v₀ (m/s)": v0,
          "t (s)": Number(sim.t.toFixed(2)),
          "x (m)": Number(sim.x.toFixed(2)),
          "y (m)": Number(sim.y.toFixed(2)),
          "H_max (m)": Number(sim.maxHeight.toFixed(2)),
        },
        point: {
          x: Number(sim.x.toFixed(2)),
          y: Number(sim.y.toFixed(2)),
        },
      });

      // High-DPI canvas sizing
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const W = Math.max(300, rect.width);
      const H = Math.max(240, rect.height);
      if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(H * dpr)) {
        canvas.width = Math.floor(W * dpr);
        canvas.height = Math.floor(H * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Sky gradient background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#0f172a");
      bg.addColorStop(0.82, "#1e293b");
      bg.addColorStop(1, "#0f172a");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const padL = 46;
      const padR = 24;
      const padT = 24;
      const padB = 38;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;

      const toX = (wx) => padL + (wx / worldW) * plotW;
      const toY = (wy) => padT + plotH - (wy / worldH) * plotH;

      // Grid lines
      ctx.strokeStyle = "rgba(148,163,184,0.14)";
      ctx.lineWidth = 1;
      ctx.font = "10px ui-monospace, SFMono-Regular, monospace";
      ctx.fillStyle = "rgba(148,163,184,0.8)";
      for (let i = 0; i <= 5; i++) {
        const gy = padT + (plotH * i) / 5;
        ctx.beginPath();
        ctx.moveTo(padL, gy);
        ctx.lineTo(W - padR, gy);
        ctx.stroke();
        const valY = worldH * (1 - i / 5);
        ctx.fillText(`${valY.toFixed(0)}m`, 8, gy + 3);

        const gx = padL + (plotW * i) / 5;
        ctx.beginPath();
        ctx.moveTo(gx, padT);
        ctx.lineTo(gx, H - padB);
        ctx.stroke();
        const valX = (worldW * i) / 5;
        ctx.fillText(`${valX.toFixed(0)}m`, gx - 10, H - 14);
      }

      // Ground strip
      ctx.fillStyle = "rgba(16,185,129,0.22)";
      ctx.fillRect(padL, toY(0), plotW, 4);

      // Dashed theoretical vacuum parabola
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "rgba(99,102,241,0.5)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const totalTheoT = (2 * v0 * Math.sin(rad)) / Math.max(0.5, gravity);
      for (let i = 0; i <= 80; i++) {
        const tt = (totalTheoT * i) / 80;
        const tx = v0 * Math.cos(rad) * tt;
        const ty = v0 * Math.sin(rad) * tt - 0.5 * gravity * tt * tt;
        const px = toX(tx);
        const py = toY(Math.max(0, ty));
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      // Live trajectory trail
      if (sim.trail.length > 1) {
        ctx.strokeStyle = airResistance ? "#f59e0b" : "#38bdf8";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        sim.trail.forEach((pt, idx) => {
          const px = toX(pt.x);
          const py = toY(pt.y);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }

      // Cannon barrel at origin
      const ox = toX(0);
      const oy = toY(0);
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(-rad);
      ctx.fillStyle = "#64748b";
      ctx.fillRect(0, -4, 24, 8);
      ctx.restore();

      // Current projectile position
      const bx = toX(sim.x);
      const by = toY(sim.y);

      // Velocity vector overlay (v, vx, vy)
      if (!sim.landed) {
        const vecScale = 1.4;
        const drawArrow = (x1, y1, dx, dy, color, label) => {
          const x2 = x1 + dx;
          const y2 = y1 - dy;
          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          const ang = Math.atan2(y2 - y1, x2 - x1);
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - 7 * Math.cos(ang - 0.45), y2 - 7 * Math.sin(ang - 0.45));
          ctx.lineTo(x2 - 7 * Math.cos(ang + 0.45), y2 - 7 * Math.sin(ang + 0.45));
          ctx.closePath();
          ctx.fill();
          if (label) {
            ctx.font = "bold 10px sans-serif";
            ctx.fillText(label, x2 + 4, y2 - 4);
          }
        };
        drawArrow(bx, by, sim.vx * vecScale, 0, "#10b981", "vx");
        drawArrow(bx, by, 0, sim.vy * vecScale, "#f43f5e", "vy");
        drawArrow(bx, by, sim.vx * vecScale, sim.vy * vecScale, "#fbbf24", "v");
      }

      // Projectile sphere glow
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;

      // HUD telemetry overlay
      ctx.fillStyle = "rgba(15,23,42,0.78)";
      ctx.fillRect(W - 196, 12, 184, 72);
      ctx.strokeStyle = "rgba(148,163,184,0.25)";
      ctx.strokeRect(W - 196, 12, 184, 72);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "11px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText(`t     = ${sim.t.toFixed(2)} s`, W - 186, 30);
      ctx.fillText(`H_max = ${sim.maxHeight.toFixed(2)} m`, W - 186, 46);
      ctx.fillText(`Portée= ${sim.range.toFixed(2)} m`, W - 186, 62);
      ctx.fillText(`|v|   = ${currentSpeed.toFixed(1)} m/s`, W - 186, 78);

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [playing, speed, v0, angleDeg, gravity, airResistance]);

  return (
    <div className="space-y-4">
      <div className="relative w-full h-[320px] sm:h-[360px] rounded-2xl overflow-hidden border border-border/70 bg-slate-950">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* Parameter Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <label className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span className="flex items-center gap-1"><Compass className="h-3.5 w-3.5 text-sky-500" /> Angle de tir (α)</span>
            <span className="font-mono font-semibold text-foreground">{angleDeg}°</span>
          </div>
          <input
            type="range"
            min={5}
            max={85}
            step={1}
            value={angleDeg}
            onChange={(e) => setAngleDeg(Number(e.target.value))}
            className="w-full accent-indigo-500"
          />
        </label>

        <label className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span>Vitesse initiale (v₀)</span>
            <span className="font-mono font-semibold text-foreground">{v0} m/s</span>
          </div>
          <input
            type="range"
            min={5}
            max={50}
            step={1}
            value={v0}
            onChange={(e) => setV0(Number(e.target.value))}
            className="w-full accent-indigo-500"
          />
        </label>

        <label className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span>Gravité (g)</span>
            <span className="font-mono font-semibold text-foreground">{gravity.toFixed(2)} m/s²</span>
          </div>
          <input
            type="range"
            min={1.62}
            max={20}
            step={0.01}
            value={gravity}
            onChange={(e) => setGravity(Number(e.target.value))}
            className="w-full accent-indigo-500"
          />
          <div className="flex gap-1.5 pt-0.5">
            {[
              { label: "Lune", g: 1.62 },
              { label: "Mars", g: 3.71 },
              { label: "Terre", g: 9.81 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setGravity(p.g)}
                className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-background border border-border hover:bg-muted"
              >
                {p.label}
              </button>
            ))}
          </div>
        </label>

        <div className="flex items-center justify-between rounded-xl border border-border/60 bg-background/70 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <Wind className="h-4 w-4 text-amber-500" />
            <div>
              <p className="text-xs font-semibold text-foreground">Résistance de l'air</p>
              <p className="text-[11px] text-muted-foreground">Frottement quadratique</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAirResistance((a) => !a)}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
              airResistance
                ? "bg-amber-500 text-white"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {airResistance ? "Activée" : "Vide"}
          </button>
        </div>
      </div>
    </div>
  );
}
