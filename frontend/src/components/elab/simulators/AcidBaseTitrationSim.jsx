import React, { useEffect, useMemo, useRef, useState } from "react";
import { Droplets } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";

/**
 * Exact analytical charge-balance pH solver for monoprotic acid + strong base (NaOH).
 * Works continuously across strong and weak acids without discontinuities.
 */
function computeTitrationPh({ acidType, pka, ca, vaMl, cb, vbMl }) {
  const kw = 1e-14;
  const vTot = Math.max(1e-6, vaMl + vbMl);
  const cAcid = (ca * vaMl) / vTot;
  const cBase = (cb * vbMl) / vTot;

  if (acidType === "strong") {
    // [H+] - Kw/[H+] + cBase - cAcid = 0 -> [H+]^2 + (cBase - cAcid)[H+] - Kw = 0
    const diff = cBase - cAcid;
    const h = (-diff + Math.sqrt(diff * diff + 4 * kw)) / 2;
    return Math.max(0, Math.min(14, -Math.log10(Math.max(1e-15, h))));
  }

  // Weak acid: charge balance f(h) = h + cBase - kw/h - cAcid * Ka / (h + Ka) = 0
  const ka = Math.pow(10, -pka);
  let lo = 1e-14;
  let hi = 1.0;
  for (let i = 0; i < 60; i++) {
    const mid = Math.sqrt(lo * hi);
    const val = mid + cBase - kw / mid - (cAcid * ka) / (mid + ka);
    if (val > 0) hi = mid;
    else lo = mid;
  }
  const h = Math.sqrt(lo * hi);
  return Math.max(0, Math.min(14, -Math.log10(Math.max(1e-15, h))));
}

function indicatorColor(ph, indicator) {
  if (indicator === "phenolphthalein") {
    if (ph < 8.2) return "rgba(226, 232, 240, 0.35)";
    if (ph < 9.8) return "rgba(244, 114, 182, 0.55)";
    return "rgba(219, 39, 119, 0.8)";
  }
  if (indicator === "bbt") {
    if (ph < 6.0) return "rgba(250, 204, 21, 0.72)";
    if (ph < 7.6) return "rgba(34, 197, 94, 0.72)";
    return "rgba(37, 99, 235, 0.75)";
  }
  // Universal indicator
  if (ph < 3) return "rgba(239, 68, 68, 0.78)";
  if (ph < 5.5) return "rgba(249, 115, 22, 0.75)";
  if (ph < 6.6) return "rgba(234, 179, 8, 0.75)";
  if (ph < 7.5) return "rgba(34, 197, 94, 0.75)";
  if (ph < 9.5) return "rgba(14, 165, 233, 0.75)";
  return "rgba(124, 58, 237, 0.8)";
}

export default function AcidBaseTitrationSim({
  initialParams = {},
  playing,
  speed = 1,
  resetSignal,
  onTelemetry,
}) {
  const [acidType, setAcidType] = useState(initialParams.acid_type || "strong");
  const [ca, setCa] = useState(() => Number(initialParams.acid_conc_mol_l ?? 0.1));
  const [vaMl] = useState(() => Number(initialParams.acid_vol_ml ?? 20));
  const [cb, setCb] = useState(() => Number(initialParams.base_conc_mol_l ?? 0.1));
  const [pka] = useState(() => Number(initialParams.acid_pka ?? 4.75));
  const [vbMl, setVbMl] = useState(() => Number(initialParams.added_vol_ml ?? 0));
  const [indicator, setIndicator] = useState("bbt");
  const [dripping, setDripping] = useState(false);

  const maxBurette = Number(initialParams.max_burette_ml ?? 40);
  const canvasRef = useRef(null);
  const dropYRef = useRef(0);
  const stirRef = useRef(0);
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  useEffect(() => {
    setVbMl(0);
    setDripping(false);
  }, [resetSignal]);

  const currentPh = useMemo(
    () => computeTitrationPh({ acidType, pka, ca, vaMl, cb, vbMl }),
    [acidType, pka, ca, vaMl, cb, vbMl]
  );

  const eqVolume = (ca * vaMl) / Math.max(1e-4, cb);

  const curveData = useMemo(() => {
    const pts = [];
    const steps = 80;
    for (let i = 0; i <= steps; i++) {
      const v = (maxBurette * i) / steps;
      if (v > vbMl + 0.01) break;
      pts.push({
        v: Number(v.toFixed(2)),
        ph: Number(computeTitrationPh({ acidType, pka, ca, vaMl, cb, vbMl: v }).toFixed(2)),
      });
    }
    pts.push({ v: Number(vbMl.toFixed(2)), ph: Number(currentPh.toFixed(2)) });
    return pts;
  }, [acidType, pka, ca, vaMl, cb, vbMl, maxBurette, currentPh]);

  useEffect(() => {
    onTelemetryRef.current?.({
      xLabel: "Volume NaOH versé V_B (mL)",
      yLabel: "pH",
      variables: {
        acid_type: acidType,
        acid_conc_mol_l: ca,
        base_conc_mol_l: cb,
        volume_base_ml: Number(vbMl.toFixed(2)),
        ph: Number(currentPh.toFixed(2)),
      },
      measurement: {
        "V_B (mL)": Number(vbMl.toFixed(2)),
        pH: Number(currentPh.toFixed(2)),
        "Acide": acidType === "strong" ? "Fort (HCl)" : "Faible (CH₃COOH)",
      },
      point: {
        x: Number(vbMl.toFixed(2)),
        y: Number(currentPh.toFixed(2)),
      },
    });
  }, [acidType, ca, cb, vbMl, currentPh]);

  // Continuous burette drip when playing & dripping enabled
  useEffect(() => {
    if (!playing || !dripping) return;
    const id = setInterval(() => {
      setVbMl((prev) => {
        const next = Math.min(maxBurette, prev + 0.25 * speed);
        if (next >= maxBurette) setDripping(false);
        return Number(next.toFixed(2));
      });
    }, 120);
    return () => clearInterval(id);
  }, [playing, dripping, speed, maxBurette]);

  // 60fps Canvas lab apparatus animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let rafId = null;
    let lastTs = performance.now();

    const render = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      stirRef.current = (stirRef.current + dt * 5) % (Math.PI * 2);
      if (dripping && playing) {
        dropYRef.current = (dropYRef.current + dt * 190) % 78;
      } else {
        dropYRef.current = 0;
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const W = Math.max(220, rect.width);
      const H = Math.max(260, rect.height);
      if (canvas.width !== Math.floor(W * dpr) || canvas.height !== Math.floor(H * dpr)) {
        canvas.width = Math.floor(W * dpr);
        canvas.height = Math.floor(H * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, W, H);

      const cx = W / 2;

      // Burette body
      const burW = 24;
      const burTop = 18;
      const burH = 112;
      const fillFrac = Math.max(0, 1 - vbMl / maxBurette);
      ctx.fillStyle = "rgba(186, 230, 253, 0.35)";
      ctx.fillRect(cx - burW / 2 + 2, burTop + burH * (1 - fillFrac), burW - 4, burH * fillFrac);

      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - burW / 2, burTop, burW, burH);

      // Burette nozzle
      ctx.beginPath();
      ctx.moveTo(cx - 5, burTop + burH);
      ctx.lineTo(cx, burTop + burH + 18);
      ctx.lineTo(cx + 5, burTop + burH);
      ctx.stroke();

      // Falling drop
      if (dripping && playing) {
        ctx.fillStyle = "#7dd3fc";
        ctx.beginPath();
        ctx.arc(cx, burTop + burH + 22 + dropYRef.current, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Beaker
      const bkW = 116;
      const bkH = 92;
      const bkTop = H - bkH - 22;
      const liquidLevel = Math.min(0.86, 0.42 + (vbMl / maxBurette) * 0.4);
      const liqH = bkH * liquidLevel;
      const liqColor = indicatorColor(currentPh, indicator);

      ctx.fillStyle = liqColor;
      ctx.fillRect(cx - bkW / 2 + 3, bkTop + bkH - liqH, bkW - 6, liqH - 2);

      // Stirrer bar animation
      const stirW = 18 * Math.abs(Math.cos(stirRef.current));
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - stirW / 2, bkTop + bkH - 9, stirW, 5);

      // Beaker glass walls
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - bkW / 2, bkTop);
      ctx.lineTo(cx - bkW / 2, bkTop + bkH);
      ctx.lineTo(cx + bkW / 2, bkTop + bkH);
      ctx.lineTo(cx + bkW / 2, bkTop);
      ctx.stroke();

      // Digital pH badge
      ctx.fillStyle = "rgba(15,23,42,0.9)";
      ctx.fillRect(10, 12, 86, 44);
      ctx.strokeStyle = "rgba(148,163,184,0.3)";
      ctx.strokeRect(10, 12, 86, 44);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "10px sans-serif";
      ctx.fillText("pH-mètre", 18, 26);
      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 16px ui-monospace, monospace";
      ctx.fillText(currentPh.toFixed(2), 18, 46);

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [vbMl, maxBurette, currentPh, indicator, dripping, playing]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
        <div className="md:col-span-5 h-[300px] rounded-2xl overflow-hidden border border-border/70 bg-slate-950">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>

        <div className="md:col-span-7 h-[300px] rounded-2xl border border-border/70 bg-card p-3 flex flex-col">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-foreground">Courbe pH = f(V_B)</span>
            <span className="font-mono text-muted-foreground">V_E ≈ {eqVolume.toFixed(1)} mL</span>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curveData} margin={{ top: 6, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/50" />
                <XAxis dataKey="v" type="number" domain={[0, maxBurette]} tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 14]} tick={{ fontSize: 10 }} />
                <Tooltip />
                <ReferenceLine y={7} stroke="#94a3b8" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="ph" stroke="#0ea5e9" strokeWidth={2.5} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Burette & Solution Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <div className="sm:col-span-2 space-y-1.5">
          <div className="flex justify-between text-xs font-medium">
            <span className="flex items-center gap-1"><Droplets className="h-3.5 w-3.5 text-sky-500" /> Volume NaOH versé (V_B)</span>
            <span className="font-mono font-semibold">{vbMl.toFixed(2)} mL</span>
          </div>
          <input
            type="range"
            min={0}
            max={maxBurette}
            step={0.25}
            value={vbMl}
            onChange={(e) => setVbMl(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setDripping((d) => !d)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                dripping ? "bg-rose-600 text-white" : "bg-sky-600 text-white"
              }`}
            >
              {dripping ? "Fermer robinet" : "Goutte-à-goutte"}
            </button>
            {[0.5, 2, 5].map((inc) => (
              <button
                key={inc}
                type="button"
                onClick={() => setVbMl((v) => Number(Math.min(maxBurette, v + inc).toFixed(2)))}
                className="px-2 py-1 rounded-lg text-xs font-medium bg-background border border-border hover:bg-muted"
              >
                +{inc} mL
              </button>
            ))}
          </div>
        </div>

        <label className="space-y-1 text-xs">
          <span className="font-medium block">Type d'acide (20 mL)</span>
          <select
            value={acidType}
            onChange={(e) => setAcidType(e.target.value)}
            className="w-full h-9 rounded-xl border border-border bg-background px-2.5 text-xs"
          >
            <option value="strong">Acide fort (HCl)</option>
            <option value="weak">Acide faible (pKa {pka})</option>
          </select>
          <div className="flex items-center justify-between pt-1">
            <span className="text-muted-foreground">C_A: {ca.toFixed(2)} M</span>
            <input type="range" min={0.05} max={0.2} step={0.01} value={ca} onChange={(e) => setCa(Number(e.target.value))} className="w-20 accent-sky-500" />
          </div>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium block">Indicateur coloré</span>
          <select
            value={indicator}
            onChange={(e) => setIndicator(e.target.value)}
            className="w-full h-9 rounded-xl border border-border bg-background px-2.5 text-xs"
          >
            <option value="bbt">Bleu de bromothymol</option>
            <option value="phenolphthalein">Phénolphtaléine</option>
            <option value="universal">Indicateur universel</option>
          </select>
          <div className="flex items-center justify-between pt-1">
            <span className="text-muted-foreground">C_B: {cb.toFixed(2)} M</span>
            <input type="range" min={0.05} max={0.2} step={0.01} value={cb} onChange={(e) => setCb(Number(e.target.value))} className="w-20 accent-sky-500" />
          </div>
        </label>
      </div>
    </div>
  );
}
