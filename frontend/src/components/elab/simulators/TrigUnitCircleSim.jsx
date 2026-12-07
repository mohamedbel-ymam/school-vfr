import React, { useEffect, useRef, useState } from "react";

const SPECIAL_ANGLES = [0, 30, 45, 60, 90, 120, 150, 180, 270, 360];

export default function TrigUnitCircleSim({
  initialParams = {},
  playing,
  speed = 1,
  resetSignal,
  onTelemetry,
}) {
  const [angleDeg, setAngleDeg] = useState(() => Number(initialParams.angle_deg ?? 30));
  const [showTan, setShowTan] = useState(initialParams.show_tangent !== false);

  const canvasRef = useRef(null);
  const angleRef = useRef(angleDeg);
  angleRef.current = angleDeg;
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  useEffect(() => {
    setAngleDeg(Number(initialParams.angle_deg ?? 30));
  }, [resetSignal, initialParams.angle_deg]);

  const rad = (angleDeg * Math.PI) / 180;
  const cosVal = Math.cos(rad);
  const sinVal = Math.sin(rad);
  const tanVal = Math.abs(cosVal) < 1e-4 ? null : sinVal / cosVal;

  useEffect(() => {
    onTelemetryRef.current?.({
      xLabel: "Angle θ (°)",
      yLabel: "sin(θ)",
      variables: {
        angle_deg: Number(angleDeg.toFixed(1)),
        angle_rad: Number(rad.toFixed(3)),
        cos: Number(cosVal.toFixed(4)),
        sin: Number(sinVal.toFixed(4)),
        tan: tanVal !== null ? Number(tanVal.toFixed(4)) : null,
      },
      measurement: {
        "θ (°)": Number(angleDeg.toFixed(1)),
        "θ (rad)": Number(rad.toFixed(3)),
        "cos(θ)": Number(cosVal.toFixed(3)),
        "sin(θ)": Number(sinVal.toFixed(3)),
        "tan(θ)": tanVal !== null ? Number(tanVal.toFixed(3)) : "∞",
      },
      point: {
        x: Number(angleDeg.toFixed(1)),
        y: Number(sinVal.toFixed(3)),
      },
    });
  }, [angleDeg, rad, cosVal, sinVal, tanVal]);

  // 60fps continuous rotation when playing
  useEffect(() => {
    if (!playing) return;
    let rafId = null;
    let lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      setAngleDeg((prev) => Number(((prev + dt * speed * 45) % 360).toFixed(1)));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [playing, speed]);

  // Draw synchronized Unit Circle (left) + Live Sin/Cos Wave Graph (right)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const W = Math.max(320, rect.width);
    const H = Math.max(260, rect.height);
    if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(H * dpr)) {
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, W, H);

    // Left: Unit Circle
    const cx = Math.min(160, W * 0.27);
    const cy = H / 2;
    const R = Math.min(96, cx - 32, H * 0.36);

    // Circle axes
    ctx.strokeStyle = "rgba(148,163,184,0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - R - 20, cy);
    ctx.lineTo(cx + R + 20, cy);
    ctx.moveTo(cx, cy - R - 20);
    ctx.lineTo(cx, cy + R + 20);
    ctx.stroke();

    // Unit circle ring
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    const px = cx + R * cosVal;
    const py = cy - R * sinVal;

    // Angle arc
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, -rad, true);
    ctx.strokeStyle = "rgba(251,191,36,0.7)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // cos(θ) horizontal projection (blue)
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px, cy);
    ctx.stroke();

    // sin(θ) vertical projection (emerald)
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, cy);
    ctx.lineTo(px, py);
    ctx.stroke();

    // tan(θ) tangent segment at x = 1 (amber)
    if (showTan && tanVal !== null && Math.abs(tanVal) < 4) {
      const tx = cx + R;
      const ty = cy - R * tanVal;
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = "rgba(245,158,11,0.5)";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    }

    // Radius line + point M
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(px, py);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#fbbf24";
    ctx.fill();

    // Right: Synchronized Wave Graph (0..360°)
    const wx = cx + R + 46;
    const ww = Math.max(100, W - wx - 20);
    if (ww >= 90) {
      ctx.fillStyle = "rgba(30,41,59,0.6)";
      ctx.fillRect(wx, cy - R - 10, ww, R * 2 + 20);
      ctx.strokeStyle = "rgba(148,163,184,0.22)";
      ctx.strokeRect(wx, cy - R - 10, ww, R * 2 + 20);

      // Center zero line
      ctx.beginPath();
      ctx.moveTo(wx, cy);
      ctx.lineTo(wx + ww, cy);
      ctx.stroke();

      // cos(θ) wave
      ctx.strokeStyle = "rgba(56,189,248,0.65)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const d = (360 * i) / 180;
        const x = wx + (d / 360) * ww;
        const y = cy - R * Math.cos((d * Math.PI) / 180);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // sin(θ) wave
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const d = (360 * i) / 180;
        const x = wx + (d / 360) * ww;
        const y = cy - R * Math.sin((d * Math.PI) / 180);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Connector dashed line from unit circle M to sin wave point
      const curWaveX = wx + ((angleDeg % 360) / 360) * ww;
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(16,185,129,0.55)";
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(curWaveX, py);
      ctx.stroke();
      ctx.restore();

      // Current points on sin & cos waves
      ctx.beginPath();
      ctx.arc(curWaveX, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#10b981";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(curWaveX, cy - R * cosVal, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fill();

      // Legend & live readout
      ctx.font = "11px ui-monospace, monospace";
      ctx.fillStyle = "#10b981";
      ctx.fillText(`sin(${angleDeg.toFixed(0)}°) = ${sinVal.toFixed(3)}`, wx + 8, 22);
      ctx.fillStyle = "#38bdf8";
      ctx.fillText(`cos(${angleDeg.toFixed(0)}°) = ${cosVal.toFixed(3)}`, wx + 8, 38);
      if (showTan) {
        ctx.fillStyle = "#f59e0b";
        ctx.fillText(
          `tan(${angleDeg.toFixed(0)}°) = ${tanVal !== null ? tanVal.toFixed(3) : "∞"}`,
          wx + 160,
          22
        );
      }
    }

    ctx.restore();
  }, [angleDeg, rad, cosVal, sinVal, tanVal, showTan]);

  return (
    <div className="space-y-4">
      <div className="relative w-full h-[320px] sm:h-[360px] rounded-2xl overflow-hidden border border-border/70 bg-slate-950">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      <div className="space-y-3 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <label className="space-y-1.5 block">
          <div className="flex justify-between text-xs font-medium">
            <span>Angle θ (degrés / radians)</span>
            <span className="font-mono font-semibold">
              {angleDeg.toFixed(1)}° ({rad.toFixed(3)} rad)
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={360}
            step={1}
            value={angleDeg}
            onChange={(e) => setAngleDeg(Number(e.target.value))}
            className="w-full accent-indigo-500"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {SPECIAL_ANGLES.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAngleDeg(a)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-mono ${
                  Math.round(angleDeg) === a
                    ? "bg-primary text-primary-foreground"
                    : "bg-background border border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {a}°
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowTan((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
              showTan ? "bg-amber-500 text-white" : "bg-background border border-border text-muted-foreground"
            }`}
          >
            Afficher tan(θ)
          </button>
        </div>
      </div>
    </div>
  );
}
