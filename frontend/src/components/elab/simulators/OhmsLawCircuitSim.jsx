import React, { useEffect, useRef, useState } from "react";
import { Zap } from "lucide-react";

export default function OhmsLawCircuitSim({
  initialParams = {},
  playing,
  speed = 1,
  resetSignal,
  onTelemetry,
}) {
  const [voltage, setVoltage] = useState(() => Number(initialParams.voltage_init ?? 6));
  const [resistance, setResistance] = useState(() => Number(initialParams.resistance_ohm ?? 100));

  const canvasRef = useRef(null);
  const phaseRef = useRef(0);
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  useEffect(() => {
    setVoltage(Number(initialParams.voltage_init ?? 6));
    setResistance(Number(initialParams.resistance_ohm ?? 100));
  }, [resetSignal, initialParams.voltage_init, initialParams.resistance_ohm]);

  const currentAmp = voltage / Math.max(1, resistance);
  const currentMa = currentAmp * 1000;
  const powerWatt = voltage * currentAmp;

  useEffect(() => {
    onTelemetryRef.current?.({
      xLabel: "Intensité I (mA)",
      yLabel: "Tension U (V)",
      variables: {
        voltage_v: Number(voltage.toFixed(2)),
        resistance_ohm: resistance,
        current_ma: Number(currentMa.toFixed(2)),
        power_mw: Number((powerWatt * 1000).toFixed(1)),
      },
      measurement: {
        "U (V)": Number(voltage.toFixed(2)),
        "R (Ω)": resistance,
        "I (mA)": Number(currentMa.toFixed(2)),
        "P (mW)": Number((powerWatt * 1000).toFixed(1)),
      },
      point: {
        x: Number(currentMa.toFixed(2)),
        y: Number(voltage.toFixed(2)),
      },
    });
  }, [voltage, resistance, currentMa, powerWatt]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let rafId = null;
    let lastTs = performance.now();

    const render = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (playing) {
        // Electron drift velocity visually proportional to current I
        phaseRef.current = (phaseRef.current + dt * speed * (currentAmp * 6.5)) % 1;
      }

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

      // Circuit rectangle coordinates (left 60% of canvas)
      const left = 52;
      const right = Math.max(220, W * 0.58);
      const top = 56;
      const bottom = H - 56;

      // Wire loop
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 6;
      ctx.strokeRect(left, top, right - left, bottom - top);

      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.strokeRect(left, top, right - left, bottom - top);

      // Animated current charges along the perimeter
      const perim = 2 * ((right - left) + (bottom - top));
      const numDots = 24;
      const pointOnLoop = (dist) => {
        const w = right - left;
        const h = bottom - top;
        let d = ((dist % perim) + perim) % perim;
        if (d < w) return [left + d, top];
        d -= w;
        if (d < h) return [right, top + d];
        d -= h;
        if (d < w) return [right - d, bottom];
        d -= w;
        return [left, bottom - d];
      };

      if (voltage > 0.01) {
        ctx.fillStyle = "#fbbf24";
        for (let i = 0; i < numDots; i++) {
          const dist = ((i / numDots + phaseRef.current) % 1) * perim;
          const [px, py] = pointOnLoop(dist);
          ctx.beginPath();
          ctx.arc(px, py, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Voltage source (left wire center)
      const midY = (top + bottom) / 2;
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#6366f1";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(left, midY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${voltage.toFixed(1)}V`, left, midY + 4);
      ctx.fillText("Générateur", left, midY + 40);

      // Resistor (top wire center) with thermal glow proportional to power
      const midX = (left + right) / 2;
      const glow = Math.min(1, powerWatt / 1.5);
      ctx.fillStyle = `rgba(244,63,94,${0.2 + glow * 0.65})`;
      ctx.strokeStyle = glow > 0.4 ? "#fb7185" : "#94a3b8";
      ctx.lineWidth = 2;
      ctx.fillRect(midX - 36, top - 14, 72, 28);
      ctx.strokeRect(midX - 36, top - 14, 72, 28);
      ctx.fillStyle = "#fff";
      ctx.fillText(`${resistance} Ω`, midX, top + 4);

      // Ammeter (right wire center)
      ctx.fillStyle = "#064e3b";
      ctx.strokeStyle = "#10b981";
      ctx.beginPath();
      ctx.arc(right, midY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#6ee7b7";
      ctx.fillText(`${currentMa.toFixed(0)}mA`, right, midY + 4);
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("Ampèremètre", right, midY + 40);

      // Live U(I) characteristic plot on right 36% of canvas
      const gx = right + 44;
      const gw = Math.max(90, W - gx - 24);
      const gy = 48;
      const gh = H - 96;

      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(30,41,59,0.85)";
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = "rgba(148,163,184,0.25)";
      ctx.strokeRect(gx, gy, gw, gh);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "bold 11px sans-serif";
      ctx.fillText("Caractéristique U = f(I)", gx + 8, gy - 10);

      const maxI = Math.max(120, (12 / Math.max(10, resistance)) * 1000 * 1.15);
      const maxU = 12;

      // Line U = R * I
      const iAt12 = (12 / Math.max(1, resistance)) * 1000;
      ctx.strokeStyle = "#818cf8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx, gy + gh);
      ctx.lineTo(gx + Math.min(1, iAt12 / maxI) * gw, gy + gh - (12 / maxU) * gh);
      ctx.stroke();

      // Current operating point
      const cx = gx + Math.min(1, currentMa / maxI) * gw;
      const cy = gy + gh - (voltage / maxU) * gh;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = "#fbbf24";
      ctx.fill();

      ctx.fillStyle = "#94a3b8";
      ctx.font = "10px ui-monospace, monospace";
      ctx.fillText(`P = ${(powerWatt * 1000).toFixed(1)} mW`, gx + 8, gy + gh + 18);

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [playing, speed, voltage, resistance, currentAmp, currentMa, powerWatt]);

  return (
    <div className="space-y-4">
      <div className="relative w-full h-[320px] sm:h-[360px] rounded-2xl overflow-hidden border border-border/70 bg-slate-950">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <label className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span className="flex items-center gap-1"><Zap className="h-3.5 w-3.5 text-amber-500" /> Tension U (V)</span>
            <span className="font-mono font-semibold">{voltage.toFixed(1)} V</span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            step={0.5}
            value={voltage}
            onChange={(e) => setVoltage(Number(e.target.value))}
            className="w-full accent-indigo-500"
          />
        </label>

        <label className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span>Résistance R (Ω)</span>
            <span className="font-mono font-semibold">{resistance} Ω</span>
          </div>
          <input
            type="range"
            min={10}
            max={1000}
            step={10}
            value={resistance}
            onChange={(e) => setResistance(Number(e.target.value))}
            className="w-full accent-indigo-500"
          />
        </label>
      </div>
    </div>
  );
}
