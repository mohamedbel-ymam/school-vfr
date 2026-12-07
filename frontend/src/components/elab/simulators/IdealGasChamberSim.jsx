import React, { useEffect, useRef, useState } from "react";
import { Flame, Snowflake } from "lucide-react";

const R_ATM = 0.08206; // L·atm/(mol·K)

function createParticles(count) {
  return Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2;
    return {
      x: 0.1 + Math.random() * 0.8,
      y: 0.1 + Math.random() * 0.8,
      ux: Math.cos(angle),
      uy: Math.sin(angle),
      r: 3.5,
    };
  });
}

export default function IdealGasChamberSim({
  initialParams = {},
  playing,
  speed = 1,
  resetSignal,
  onTelemetry,
}) {
  const [moles, setMoles] = useState(() => Number(initialParams.moles_n ?? 1.0));
  const [tempK, setTempK] = useState(() => Number(initialParams.temperature_k ?? 300));
  const [volumeL, setVolumeL] = useState(() => Number(initialParams.volume_l ?? 24.6));

  const canvasRef = useRef(null);
  const particlesRef = useRef(createParticles(32));
  const wallFlashRef = useRef(0);
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  useEffect(() => {
    setMoles(Number(initialParams.moles_n ?? 1.0));
    setTempK(Number(initialParams.temperature_k ?? 300));
    setVolumeL(Number(initialParams.volume_l ?? 24.6));
  }, [resetSignal, initialParams.moles_n, initialParams.temperature_k, initialParams.volume_l]);

  // Adjust particle count smoothly as moles change
  useEffect(() => {
    const targetCount = Math.max(8, Math.min(120, Math.round(moles * 24)));
    const cur = particlesRef.current;
    if (cur.length < targetCount) {
      particlesRef.current = [...cur, ...createParticles(targetCount - cur.length)];
    } else if (cur.length > targetCount) {
      particlesRef.current = cur.slice(0, targetCount);
    }
  }, [moles]);

  const pressureAtm = (moles * R_ATM * tempK) / Math.max(1, volumeL);
  const pressureKpa = pressureAtm * 101.325;

  useEffect(() => {
    onTelemetryRef.current?.({
      xLabel: "Volume V (L)",
      yLabel: "Pression P (atm)",
      variables: {
        moles_n: moles,
        temperature_k: tempK,
        volume_l: volumeL,
        pressure_atm: Number(pressureAtm.toFixed(3)),
        pressure_kpa: Number(pressureKpa.toFixed(1)),
      },
      measurement: {
        "n (mol)": moles,
        "T (K)": tempK,
        "V (L)": volumeL,
        "P (atm)": Number(pressureAtm.toFixed(3)),
        "P·V": Number((pressureAtm * volumeL).toFixed(2)),
      },
      point: {
        x: Number(volumeL.toFixed(2)),
        y: Number(pressureAtm.toFixed(3)),
      },
    });
  }, [moles, tempK, volumeL, pressureAtm, pressureKpa]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let rafId = null;
    let lastTs = performance.now();

    const render = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const W = Math.max(300, rect.width);
      const H = Math.max(240, rect.height);
      if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(H * dpr)) {
        canvas.width = Math.floor(W * dpr);
        canvas.height = Math.floor(H * dpr);
      }

      // Chamber bounds (piston moves horizontally based on Volume)
      const chLeft = 40;
      const maxChW = Math.max(160, W * 0.56);
      const volFrac = Math.max(0.18, Math.min(1, volumeL / 50));
      const chW = maxChW * volFrac;
      const chTop = 44;
      const chH = H - 104;

      // Speed proportional to sqrt(T)
      const vel = Math.sqrt(tempK / 300) * 0.55 * speed;

      if (playing) {
        wallFlashRef.current = Math.max(0, wallFlashRef.current - dt * 4);
        for (const p of particlesRef.current) {
          p.x += p.ux * vel * dt / volFrac;
          p.y += p.uy * vel * dt;

          if (p.x <= 0.03) {
            p.x = 0.03;
            p.ux = Math.abs(p.ux);
            wallFlashRef.current = Math.min(1, wallFlashRef.current + 0.2);
          } else if (p.x >= 0.97) {
            p.x = 0.97;
            p.ux = -Math.abs(p.ux);
            wallFlashRef.current = Math.min(1, wallFlashRef.current + 0.25);
          }

          if (p.y <= 0.04) {
            p.y = 0.04;
            p.uy = Math.abs(p.uy);
          } else if (p.y >= 0.96) {
            p.y = 0.96;
            p.uy = -Math.abs(p.uy);
          }
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, W, H);

      // Cylinder track
      ctx.fillStyle = "rgba(30,41,59,0.4)";
      ctx.fillRect(chLeft, chTop, maxChW + 18, chH);

      // Active gas chamber
      const tempNorm = Math.max(0, Math.min(1, (tempK - 150) / 450));
      const chamberTint = `rgba(${Math.round(56 + tempNorm * 185)}, ${Math.round(189 - tempNorm * 110)}, ${Math.round(248 - tempNorm * 190)}, 0.14)`;
      ctx.fillStyle = chamberTint;
      ctx.fillRect(chLeft, chTop, chW, chH);

      ctx.strokeStyle = wallFlashRef.current > 0.3 ? "#fbbf24" : "#94a3b8";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(chLeft, chTop, chW, chH);

      // Movable piston head
      ctx.fillStyle = "#64748b";
      ctx.fillRect(chLeft + chW, chTop, 16, chH);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(chLeft + chW + 16, chTop + chH / 2 - 7, maxChW - chW + 14, 14);

      // Thermal burner / cooler base under chamber
      ctx.fillStyle = tempK > 340 ? "rgba(249,115,22,0.55)" : tempK < 250 ? "rgba(56,189,248,0.55)" : "rgba(100,116,139,0.35)";
      ctx.fillRect(chLeft, chTop + chH + 10, chW, 12);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "10px ui-monospace, monospace";
      ctx.fillText(`T = ${tempK} K (${(tempK - 273.15).toFixed(0)} °C)`, chLeft, chTop + chH + 38);

      // Gas particles colored by temperature
      const pColor = tempK > 420 ? "#fb7185" : tempK > 320 ? "#fbbf24" : "#38bdf8";
      ctx.fillStyle = pColor;
      for (const p of particlesRef.current) {
        const px = chLeft + p.x * chW;
        const py = chTop + p.y * chH;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Live Pressure Gauge on right panel
      const gx = chLeft + maxChW + 48;
      const gw = Math.max(110, W - gx - 18);
      if (gw >= 95) {
        ctx.fillStyle = "rgba(30,41,59,0.9)";
        ctx.fillRect(gx, chTop, gw, chH);
        ctx.strokeStyle = "rgba(148,163,184,0.25)";
        ctx.strokeRect(gx, chTop, gw, chH);

        const gcx = gx + gw / 2;
        const gcy = chTop + 76;
        const gr = Math.min(46, gw * 0.36);

        ctx.beginPath();
        ctx.arc(gcx, gcy, gr, Math.PI * 0.75, Math.PI * 2.25);
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 8;
        ctx.stroke();

        const pFrac = Math.min(1, pressureAtm / 10);
        const needleAngle = Math.PI * 0.75 + pFrac * Math.PI * 1.5;
        ctx.beginPath();
        ctx.arc(gcx, gcy, gr, Math.PI * 0.75, needleAngle);
        ctx.strokeStyle = pFrac > 0.7 ? "#f43f5e" : "#10b981";
        ctx.lineWidth = 8;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(gcx, gcy);
        ctx.lineTo(gcx + (gr - 10) * Math.cos(needleAngle), gcy + (gr - 10) * Math.sin(needleAngle));
        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = "#f8fafc";
        ctx.font = "bold 15px ui-monospace, monospace";
        ctx.fillText(`${pressureAtm.toFixed(2)} atm`, gcx, gcy + gr + 24);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "10px ui-monospace, monospace";
        ctx.fillText(`${pressureKpa.toFixed(1)} kPa`, gcx, gcy + gr + 40);
        ctx.fillText(`PV = nRT`, gcx, gcy + gr + 58);
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [playing, speed, volumeL, tempK, pressureAtm, pressureKpa]);

  return (
    <div className="space-y-4">
      <div className="relative w-full h-[320px] sm:h-[360px] rounded-2xl overflow-hidden border border-border/70 bg-slate-950">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <label className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span>Volume piston (V)</span>
            <span className="font-mono font-semibold">{volumeL.toFixed(1)} L</span>
          </div>
          <input type="range" min={5} max={50} step={0.5} value={volumeL} onChange={(e) => setVolumeL(Number(e.target.value))} className="w-full accent-indigo-500" />
        </label>

        <label className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span className="flex items-center gap-1">
              {tempK >= 300 ? <Flame className="h-3.5 w-3.5 text-orange-500" /> : <Snowflake className="h-3.5 w-3.5 text-sky-400" />}
              Température (T)
            </span>
            <span className="font-mono font-semibold">{tempK} K</span>
          </div>
          <input type="range" min={150} max={600} step={5} value={tempK} onChange={(e) => setTempK(Number(e.target.value))} className="w-full accent-orange-500" />
        </label>

        <label className="space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span>Quantité (n)</span>
            <span className="font-mono font-semibold">{moles.toFixed(1)} mol</span>
          </div>
          <input type="range" min={0.2} max={5.0} step={0.1} value={moles} onChange={(e) => setMoles(Number(e.target.value))} className="w-full accent-emerald-500" />
        </label>
      </div>
    </div>
  );
}
