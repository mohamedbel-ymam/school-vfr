import React, { useEffect, useRef, useState } from "react";

export default function SimplePendulumSim({
  initialParams = {},
  playing,
  speed = 1,
  resetSignal,
  onTelemetry,
}) {
  const [lengthM, setLengthM] = useState(() => Number(initialParams.length_m ?? 1.0));
  const [massKg, setMassKg] = useState(() => Number(initialParams.mass_kg ?? 0.5));
  const [initAngleDeg, setInitAngleDeg] = useState(() => Number(initialParams.initial_angle ?? 25));
  const [gravity, setGravity] = useState(() => Number(initialParams.gravity_ms2 ?? 9.81));
  const [damping, setDamping] = useState(() => Number(initialParams.damping ?? 0.02));

  const canvasRef = useRef(null);
  const stateRef = useRef({ theta: (25 * Math.PI) / 180, omega: 0, t: 0, wave: [] });
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  useEffect(() => {
    stateRef.current = {
      theta: (initAngleDeg * Math.PI) / 180,
      omega: 0,
      t: 0,
      wave: [],
    };
  }, [initAngleDeg, lengthM, gravity, resetSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let rafId = null;
    let lastTs = performance.now();

    const render = (now) => {
      const rawDt = Math.min(0.04, (now - lastTs) / 1000);
      lastTs = now;
      const st = stateRef.current;

      if (playing) {
        const dt = rawDt * speed;
        const accel = (th, om) => -(gravity / Math.max(0.1, lengthM)) * Math.sin(th) - damping * om;
        // RK4 integration
        const k1t = st.omega;
        const k1o = accel(st.theta, st.omega);
        const k2t = st.omega + 0.5 * dt * k1o;
        const k2o = accel(st.theta + 0.5 * dt * k1t, k2t);
        const k3t = st.omega + 0.5 * dt * k2o;
        const k3o = accel(st.theta + 0.5 * dt * k2t, k3t);
        const k4t = st.omega + dt * k3o;
        const k4o = accel(st.theta + dt * k3t, k4t);

        st.theta += (dt / 6) * (k1t + 2 * k2t + 2 * k3t + k4t);
        st.omega += (dt / 6) * (k1o + 2 * k2o + 2 * k3o + k4o);
        st.t += dt;
        st.wave.push({ t: st.t, deg: (st.theta * 180) / Math.PI });
        if (st.wave.length > 220) st.wave.shift();
      }

      const periodTheo = 2 * Math.PI * Math.sqrt(lengthM / Math.max(0.5, gravity));
      const ke = 0.5 * massKg * (lengthM * st.omega) ** 2;
      const pe = massKg * gravity * lengthM * (1 - Math.cos(st.theta));
      const degNow = (st.theta * 180) / Math.PI;

      onTelemetryRef.current?.({
        xLabel: "Longueur L (m)",
        yLabel: "Période² T² (s²)",
        variables: {
          length_m: lengthM,
          mass_kg: massKg,
          gravity_ms2: gravity,
          angle_deg: Number(degNow.toFixed(1)),
          period_s: Number(periodTheo.toFixed(3)),
          kinetic_j: Number(ke.toFixed(3)),
          potential_j: Number(pe.toFixed(3)),
        },
        measurement: {
          "L (m)": lengthM,
          "m (kg)": massKg,
          "T (s)": Number(periodTheo.toFixed(3)),
          "T² (s²)": Number((periodTheo ** 2).toFixed(3)),
          "θ (°)": Number(degNow.toFixed(1)),
        },
        point: {
          x: Number(lengthM.toFixed(2)),
          y: Number((periodTheo ** 2).toFixed(3)),
        },
      });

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
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, W, H);

      // Left half: pendulum animation
      const pivotX = W * 0.28;
      const pivotY = 44;
      const rodPx = Math.min(H - 96, 60 + lengthM * 55);
      const bobX = pivotX + rodPx * Math.sin(st.theta);
      const bobY = pivotY + rodPx * Math.cos(st.theta);

      // Vertical reference line
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(148,163,184,0.3)";
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(pivotX, pivotY + rodPx + 18);
      ctx.stroke();
      ctx.restore();

      // Pivot bar
      ctx.fillStyle = "#475569";
      ctx.fillRect(pivotX - 36, pivotY - 6, 72, 6);

      // Rod & Bob
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();

      const radius = 10 + Math.min(10, massKg * 4);
      ctx.beginPath();
      ctx.arc(bobX, bobY, radius, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fill();

      // Right half: real-time harmonic wave θ(t)
      const wx = W * 0.54;
      const ww = W - wx - 20;
      const wy = 44;
      const wh = H - 110;
      ctx.fillStyle = "rgba(30,41,59,0.85)";
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeStyle = "rgba(148,163,184,0.25)";
      ctx.strokeRect(wx, wy, ww, wh);

      const midY = wy + wh / 2;
      ctx.strokeStyle = "rgba(148,163,184,0.25)";
      ctx.beginPath();
      ctx.moveTo(wx, midY);
      ctx.lineTo(wx + ww, midY);
      ctx.stroke();

      if (st.wave.length > 1) {
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 2;
        ctx.beginPath();
        st.wave.forEach((pt, idx) => {
          const px = wx + (idx / 220) * ww;
          const py = midY - (pt.deg / 65) * (wh * 0.45);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "11px ui-monospace, monospace";
      ctx.fillText(`Oscillation θ(t) — T = ${periodTheo.toFixed(2)} s`, wx + 8, wy - 10);
      ctx.fillText(`Ec = ${ke.toFixed(2)} J   Ep = ${pe.toFixed(2)} J`, wx + 8, wy + wh + 24);

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [playing, speed, lengthM, massKg, gravity, damping]);

  return (
    <div className="space-y-4">
      <div className="relative w-full h-[320px] sm:h-[360px] rounded-2xl overflow-hidden border border-border/70 bg-slate-950">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <label className="space-y-1">
          <div className="flex justify-between text-xs font-medium">
            <span>Longueur L</span>
            <span className="font-mono font-semibold">{lengthM.toFixed(2)} m</span>
          </div>
          <input type="range" min={0.2} max={3.0} step={0.1} value={lengthM} onChange={(e) => setLengthM(Number(e.target.value))} className="w-full accent-indigo-500" />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between text-xs font-medium">
            <span>Masse m</span>
            <span className="font-mono font-semibold">{massKg.toFixed(1)} kg</span>
          </div>
          <input type="range" min={0.2} max={3.0} step={0.1} value={massKg} onChange={(e) => setMassKg(Number(e.target.value))} className="w-full accent-indigo-500" />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between text-xs font-medium">
            <span>Angle initial θ₀</span>
            <span className="font-mono font-semibold">{initAngleDeg}°</span>
          </div>
          <input type="range" min={5} max={60} step={1} value={initAngleDeg} onChange={(e) => setInitAngleDeg(Number(e.target.value))} className="w-full accent-indigo-500" />
        </label>
        <label className="space-y-1">
          <div className="flex justify-between text-xs font-medium">
            <span>Amortissement</span>
            <span className="font-mono font-semibold">{damping.toFixed(2)}</span>
          </div>
          <input type="range" min={0} max={0.3} step={0.01} value={damping} onChange={(e) => setDamping(Number(e.target.value))} className="w-full accent-indigo-500" />
        </label>
      </div>
    </div>
  );
}
