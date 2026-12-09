import React, { useEffect, useRef, useState } from "react";
import { SimCanvas, SliderField, StatTile, SegControl, drawArrow } from "../SimControls";

/* ============================================================================
 * 3. CIRCUIT RC (Charge & Décharge d'un condensateur — Oscilloscope u_C(t))
 * ============================================================================ */
export function RCCircuitSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [emf, setEmf] = useState(() => Number(initialParams.emf_v ?? 10));
  const [rKohm, setRKohm] = useState(() => Number(initialParams.resistance_kohm ?? 10));
  const [cUf, setCUf] = useState(() => Number(initialParams.capacitance_uf ?? 220));
  const [phase, setPhase] = useState(() => initialParams.phase ?? "charge");

  const stateRef = useRef({ t: 0, history: [] });
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  const tau = (rKohm * 1000) * (cUf * 1e-6); // seconds

  useEffect(() => {
    stateRef.current = { t: 0, history: [] };
  }, [phase, resetSignal]);

  const draw = (ctx, w, h, dt) => {
    const st = stateRef.current;
    const tMax = Math.max(5, tau * 6);
    if (dt > 0) {
      st.t = st.t + dt;
      if (st.t > tMax) st.t = tMax;
      const uC = phase === "charge" ? emf * (1 - Math.exp(-st.t / tau)) : emf * Math.exp(-st.t / tau);
      const iMa = (phase === "charge" ? (emf - uC) : -uC) / rKohm;
      if (st.history.length === 0 || st.t - st.history[st.history.length - 1].t > tMax / 180) {
        st.history.push({ t: st.t, uC, iMa });
      }
    }

    const uNow = phase === "charge" ? emf * (1 - Math.exp(-st.t / tau)) : emf * Math.exp(-st.t / tau);
    const iNow = (phase === "charge" ? emf - uNow : -uNow) / rKohm;

    telRef.current?.({
      variables: {
        "t (s)": Number(st.t.toFixed(2)),
        "u_C (V)": Number(uNow.toFixed(2)),
        "i (mA)": Number(iNow.toFixed(3)),
        "τ = R·C (s)": Number(tau.toFixed(2)),
      },
      measurement: {
        Phase: phase === "charge" ? "Charge" : "Décharge",
        t_s: Number(st.t.toFixed(2)),
        uC_V: Number(uNow.toFixed(2)),
        i_mA: Number(iNow.toFixed(3)),
        tau_s: Number(tau.toFixed(2)),
      },
      point: { x: Number(st.t.toFixed(2)), y: Number(uNow.toFixed(2)) },
      xLabel: "Temps t (s)",
      yLabel: "u_C (V)",
    });

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Split: left schematic (36%), right oscilloscope (64%)
    const splitX = Math.round(w * 0.36);

    // --- Schematic ---
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2.5;
    const cx = splitX * 0.5;
    const cy = h * 0.5;
    const bw = Math.min(110, splitX * 0.36);
    const bh = 88;
    ctx.strokeRect(cx - bw, cy - bh, bw * 2, bh * 2);

    // Generator on left
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(cx - bw - 18, cy - 22, 36, 44);
    ctx.strokeStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(cx - bw, cy, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#e0f2fe";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(phase === "charge" ? `${emf}V` : "0V", cx - bw, cy + 4);

    // Resistor on top
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(cx - 26, cy - bh - 9, 52, 18);
    ctx.fillStyle = "#0b1120";
    ctx.fillText(`R=${rKohm}kΩ`, cx, cy - bh + 4);

    // Capacitor on right
    const chargeRatio = Math.max(0, Math.min(1, uNow / Math.max(1, emf)));
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(cx + bw - 18, cy - 16, 36, 32);
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx + bw - 16, cy - 8);
    ctx.lineTo(cx + bw + 16, cy - 8);
    ctx.moveTo(cx + bw - 16, cy + 8);
    ctx.lineTo(cx + bw + 16, cy + 8);
    ctx.stroke();

    // Charge bar inside capacitor
    ctx.fillStyle = `rgba(16,185,129,${0.25 + 0.75 * chargeRatio})`;
    ctx.fillRect(cx + bw - 14, cy - 5, 28 * chargeRatio, 10);
    ctx.fillStyle = "#a7f3d0";
    ctx.fillText(`C=${cUf}µF`, cx + bw, cy + 28);
    ctx.textAlign = "left";

    // --- Oscilloscope ---
    const ox = splitX + 16;
    const oy = 22;
    const ow = w - ox - 18;
    const oh = h - 54;

    ctx.fillStyle = "#020617";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.5;
    ctx.fillRect(ox, oy, ow, oh);
    ctx.strokeRect(ox, oy, ow, oh);

    // Graticule
    ctx.strokeStyle = "rgba(56,189,248,0.12)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      const gx = ox + (i / 6) * ow;
      ctx.beginPath();
      ctx.moveTo(gx, oy);
      ctx.lineTo(gx, oy + oh);
      ctx.stroke();
    }
    for (let j = 1; j < 4; j++) {
      const gy = oy + (j / 4) * oh;
      ctx.beginPath();
      ctx.moveTo(ox, gy);
      ctx.lineTo(ox + ow, gy);
      ctx.stroke();
    }

    const toX = (t) => ox + (t / tMax) * ow;
    const toY = (u) => oy + oh - (u / Math.max(1, emf * 1.12)) * oh;

    // Tau vertical marker
    ctx.strokeStyle = "rgba(251,191,36,0.55)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(toX(tau), oy);
    ctx.lineTo(toX(tau), oy + oh);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillText(`τ = ${tau.toFixed(2)}s`, toX(tau) + 4, oy + 14);

    // Theoretical reference curve (faint)
    ctx.strokeStyle = "rgba(56,189,248,0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const tt = (i / 120) * tMax;
      const uu = phase === "charge" ? emf * (1 - Math.exp(-tt / tau)) : emf * Math.exp(-tt / tau);
      if (i === 0) ctx.moveTo(toX(tt), toY(uu));
      else ctx.lineTo(toX(tt), toY(uu));
    }
    ctx.stroke();

    // Live traced u_C(t)
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    st.history.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(toX(pt.t), toY(pt.uC));
      else ctx.lineTo(toX(pt.t), toY(pt.uC));
    });
    ctx.stroke();

    // Live cursor dot
    ctx.fillStyle = "#34d399";
    ctx.beginPath();
    ctx.arc(toX(st.t), toY(uNow), 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(`Oscilloscope : u_C(t) = ${uNow.toFixed(2)} V   |   i(t) = ${iNow.toFixed(2)} mA`, ox + 10, h - 10);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <SegControl
          value={phase}
          onChange={setPhase}
          options={[
            { value: "charge", label: "Position 1 : Charge" },
            { value: "discharge", label: "Position 2 : Décharge" },
          ]}
        />
        <span className="text-xs font-mono text-amber-500 font-semibold">
          τ = R · C = {tau.toFixed(2)} s   |   5τ = {(5 * tau).toFixed(1)} s
        </span>
      </div>
      <SimCanvas draw={draw} playing={playing} speed={speed} height={330} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Tension générateur E" value={emf} min={2} max={24} step={1} unit="V" onChange={setEmf} />
        <SliderField label="Résistance R" value={rKohm} min={1} max={50} step={1} unit="kΩ" onChange={setRKohm} />
        <SliderField label="Capacité C" value={cUf} min={20} max={500} step={10} unit="µF" onChange={setCUf} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. OPTIQUE GÉOMÉTRIQUE : LENTILLES MINCES
 * ============================================================================ */
export function ThinLensesSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [lensType, setLensType] = useState(() => initialParams.lens_type ?? "converging");
  const [focal, setFocal] = useState(() => Number(initialParams.focal_cm ?? 12));
  const [objDist, setObjDist] = useState(() => Number(initialParams.object_dist_cm ?? 24));
  const [objH, setObjH] = useState(() => Number(initialParams.object_h_cm ?? 4));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setFocal(Number(initialParams.focal_cm ?? 12));
    setObjDist(Number(initialParams.object_dist_cm ?? 24));
    setObjH(Number(initialParams.object_h_cm ?? 4));
  }, [resetSignal, initialParams]);

  const fSigned = lensType === "converging" ? focal : -focal;
  const oa = -objDist;
  const invOaPrime = 1 / fSigned + 1 / oa;
  const atInfinity = Math.abs(invOaPrime) < 1e-4;
  const oaPrime = atInfinity ? null : 1 / invOaPrime;
  const gamma = oaPrime !== null ? oaPrime / oa : null;
  const imgH = gamma !== null ? objH * gamma : null;
  const imageNature = atInfinity
    ? "Image rejetée à l'infini"
    : oaPrime > 0
    ? "Image réelle, renversée"
    : "Image virtuelle, droite";

  useEffect(() => {
    telRef.current?.({
      variables: {
        "f' (cm)": Number(fSigned.toFixed(1)),
        "OA (cm)": Number(oa.toFixed(1)),
        "OA' (cm)": oaPrime !== null ? Number(oaPrime.toFixed(1)) : "∞",
        "Grandissement γ": gamma !== null ? Number(gamma.toFixed(2)) : "∞",
      },
      measurement: {
        Type: lensType === "converging" ? "Convergente" : "Divergente",
        f_prime_cm: Number(fSigned.toFixed(1)),
        OA_cm: Number(oa.toFixed(1)),
        OA_prime_cm: oaPrime !== null ? Number(oaPrime.toFixed(2)) : null,
        Grandissement: gamma !== null ? Number(gamma.toFixed(2)) : null,
        Nature: imageNature,
      },
      point: { x: Number(objDist.toFixed(1)), y: oaPrime !== null ? Number(oaPrime.toFixed(2)) : 0 },
      xLabel: "|OA| (cm)",
      yLabel: "OA' (cm)",
    });
  }, [fSigned, oa, oaPrime, gamma, lensType, imageNature, objDist]);

  const draw = (ctx, w, h) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.55;
    const pxPerCm = Math.min(w / 90, 9.5);
    const toX = (cm) => cx + cm * pxPerCm;
    const toY = (cm) => cy - cm * pxPerCm * 2.2;

    // Optical axis
    ctx.strokeStyle = "rgba(148,163,184,0.45)";
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(12, cy);
    ctx.lineTo(w - 12, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // Lens symbol
    const lensH = h * 0.36;
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - lensH);
    ctx.lineTo(cx, cy + lensH);
    ctx.stroke();

    // Lens arrowheads (converging outward, diverging inward)
    const dir = lensType === "converging" ? 1 : -1;
    [cy - lensH, cy + lensH].forEach((ey, idx) => {
      const s = idx === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(cx - 9, ey + s * dir * 10);
      ctx.lineTo(cx, ey);
      ctx.lineTo(cx + 9, ey + s * dir * 10);
      ctx.stroke();
    });

    // Foci F and F'
    const fObjX = toX(-fSigned);
    const fImgX = toX(fSigned);
    [
      [fObjX, "F"],
      [fImgX, "F'"],
    ].forEach(([fx, label]) => {
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(fx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.fillText(label, fx - 5, cy + 18);
    });

    // Object AB
    const ox = toX(oa);
    const oy = toY(objH);
    drawArrow(ctx, ox, cy, ox, oy, "#10b981", 3, "B");
    ctx.fillStyle = "#10b981";
    ctx.fillText("A", ox - 5, cy + 16);

    // 3 Characteristic Rays
    // Ray 1: Parallel to axis -> through F'
    ctx.strokeStyle = "rgba(251,191,36,0.85)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(cx, oy);
    const r1Slope = (cy - oy) / (fImgX - cx);
    ctx.lineTo(w - 12, oy + r1Slope * (w - 12 - cx));
    ctx.stroke();

    // Ray 2: Through optical center O (undeviated)
    ctx.strokeStyle = "rgba(56,189,248,0.85)";
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    const r2Slope = (cy - oy) / (cx - ox);
    ctx.lineTo(w - 12, oy + r2Slope * (w - 12 - ox));
    ctx.stroke();

    // Virtual backward extensions if oaPrime < 0
    if (oaPrime !== null && oaPrime < 0) {
      const ix = toX(oaPrime);
      const iy = toY(imgH);
      ctx.strokeStyle = "rgba(251,191,36,0.45)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, oy);
      ctx.lineTo(ix, iy);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Image A'B'
    if (oaPrime !== null && Math.abs(oaPrime) < 46 && Math.abs(imgH) < 16) {
      const ix = toX(oaPrime);
      const iy = toY(imgH);
      ctx.save();
      if (oaPrime < 0) ctx.setLineDash([4, 3]);
      drawArrow(ctx, ix, cy, ix, iy, oaPrime > 0 ? "#f472b6" : "#a855f7", 3, "B'");
      ctx.restore();
      ctx.fillStyle = oaPrime > 0 ? "#f472b6" : "#a855f7";
      ctx.fillText("A'", ix - 6, cy + 16);
    }

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(imageNature, 14, 24);
  };

  return (
    <div className="space-y-4">
      <SegControl
        value={lensType}
        onChange={setLensType}
        options={[
          { value: "converging", label: "Lentille convergente (f' > 0)" },
          { value: "diverging", label: "Lentille divergente (f' < 0)" },
        ]}
      />
      <SimCanvas draw={draw} playing={playing} speed={speed} height={330} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Distance focale f'" value={`${fSigned.toFixed(1)} cm`} accent="text-amber-500" />
        <StatTile label="Position OA'" value={oaPrime !== null ? `${oaPrime.toFixed(1)} cm` : "∞"} accent="text-pink-500" />
        <StatTile label="Grandissement γ" value={gamma !== null ? gamma.toFixed(2) : "∞"} accent="text-sky-500" />
        <StatTile label="Nature" value={imageNature} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Distance focale |f'|" value={focal} min={5} max={25} step={1} unit="cm" onChange={setFocal} />
        <SliderField label="Position objet |OA|" value={objDist} min={4} max={42} step={1} unit="cm" onChange={setObjDist} />
        <SliderField label="Hauteur objet AB" value={objH} min={1} max={7} step={0.5} unit="cm" onChange={setObjH} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. RÉFRACTION & LOIS DE SNELL-DESCARTES
 * ============================================================================ */
export function SnellRefractionSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [n1, setN1] = useState(() => Number(initialParams.n1 ?? 1.0));
  const [n2, setN2] = useState(() => Number(initialParams.n2 ?? 1.5));
  const [angleI, setAngleI] = useState(() => Number(initialParams.angle_i_deg ?? 40));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setN1(Number(initialParams.n1 ?? 1.0));
    setN2(Number(initialParams.n2 ?? 1.5));
    setAngleI(Number(initialParams.angle_i_deg ?? 40));
  }, [resetSignal, initialParams]);

  const radI = (angleI * Math.PI) / 180;
  const sinR = (n1 / n2) * Math.sin(radI);
  const tir = sinR > 1;
  const angleR = tir ? null : (Math.asin(Math.min(1, sinR)) * 180) / Math.PI;
  const criticalAngle = n1 > n2 ? (Math.asin(n2 / n1) * 180) / Math.PI : null;

  useEffect(() => {
    telRef.current?.({
      variables: {
        "n₁ / n₂": `${n1.toFixed(2)} / ${n2.toFixed(2)}`,
        "Incidence i₁ (°)": angleI,
        "Réfraction i₂ (°)": tir ? "Réflexion totale" : Number(angleR.toFixed(1)),
        "Angle limite (°)": criticalAngle ? Number(criticalAngle.toFixed(1)) : "—",
      },
      measurement: {
        n1: Number(n1.toFixed(2)),
        n2: Number(n2.toFixed(2)),
        i1_deg: angleI,
        i2_deg: tir ? null : Number(angleR.toFixed(2)),
        Reflexion_totale: tir ? "Oui" : "Non",
      },
      point: { x: angleI, y: tir ? 90 : Number(angleR.toFixed(2)) },
      xLabel: "Angle i₁ (°)",
      yLabel: "Angle i₂ (°)",
    });
  }, [n1, n2, angleI, angleR, tir, criticalAngle]);

  const draw = (ctx, w, h, _dt, elapsed) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const rayLen = Math.min(w, h) * 0.44;

    // Medium 1 (top) & Medium 2 (bottom)
    ctx.fillStyle = `rgba(14,165,233,${0.06 + (n1 - 1) * 0.14})`;
    ctx.fillRect(0, 0, w, cy);
    ctx.fillStyle = `rgba(56,189,248,${0.12 + (n2 - 1) * 0.22})`;
    ctx.fillRect(0, cy, w, h - cy);

    // Dioptre line & normal
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();

    ctx.strokeStyle = "rgba(226,232,240,0.45)";
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(cx, 12);
    ctx.lineTo(cx, h - 12);
    ctx.stroke();
    ctx.setLineDash([]);

    // Protractor circle
    ctx.strokeStyle = "rgba(148,163,184,0.22)";
    ctx.beginPath();
    ctx.arc(cx, cy, rayLen * 0.65, 0, Math.PI * 2);
    ctx.stroke();

    // Incident ray
    const ix = cx - rayLen * Math.sin(radI);
    const iy = cy - rayLen * Math.cos(radI);
    drawArrow(ctx, ix, iy, cx, cy, "#ef4444", 3, `i₁=${angleI}°`);

    // Reflected ray (stronger in TIR)
    const rfx = cx + rayLen * Math.sin(radI);
    const rfy = cy - rayLen * Math.cos(radI);
    drawArrow(ctx, cx, cy, rfx, rfy, tir ? "#ef4444" : "rgba(239,68,68,0.4)", tir ? 3 : 1.8, tir ? "Réflexion totale !" : "Réfléchi");

    // Refracted ray
    if (!tir) {
      const radR = (angleR * Math.PI) / 180;
      const rx = cx + rayLen * Math.sin(radR);
      const ry = cy + rayLen * Math.cos(radR);
      drawArrow(ctx, cx, cy, rx, ry, "#fbbf24", 3, `i₂=${angleR.toFixed(1)}°`);
    }

    // Animated photon pulse along incident ray
    const frac = (elapsed * 0.8) % 1;
    ctx.fillStyle = "#fca5a5";
    ctx.beginPath();
    ctx.arc(ix + (cx - ix) * frac, iy + (cy - iy) * frac, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.fillText(`Milieu 1 : n₁ = ${n1.toFixed(2)}`, 14, 24);
    ctx.fillText(`Milieu 2 : n₂ = ${n2.toFixed(2)}`, 14, cy + 24);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {[
          { label: "Air → Eau", a: 1.0, b: 1.33 },
          { label: "Air → Verre", a: 1.0, b: 1.5 },
          { label: "Verre → Air (RTI)", a: 1.5, b: 1.0 },
          { label: "Diamant → Air", a: 2.42, b: 1.0 },
        ].map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => { setN1(p.a); setN2(p.b); }}
            className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted"
          >
            {p.label}
          </button>
        ))}
      </div>
      <SimCanvas draw={draw} playing={playing} speed={speed} height={330} />
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <StatTile label="Angle d'incidence i₁" value={`${angleI}°`} accent="text-rose-500" />
        <StatTile label="Angle de réfraction i₂" value={tir ? "Réflexion totale" : `${angleR.toFixed(1)}°`} accent={tir ? "text-amber-500" : "text-sky-500"} />
        <StatTile label="Angle limite i_lim" value={criticalAngle ? `${criticalAngle.toFixed(1)}°` : "Non applicable"} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Indice milieu 1 (n₁)" value={n1} min={1.0} max={2.45} step={0.05} onChange={setN1} />
        <SliderField label="Indice milieu 2 (n₂)" value={n2} min={1.0} max={2.45} step={0.05} onChange={setN2} />
        <SliderField label="Angle d'incidence i₁" value={angleI} min={0} max={85} step={1} unit="°" onChange={setAngleI} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. ONDES MÉCANIQUES & INTERFÉRENCES
 * ============================================================================ */
export function WaveInterferenceSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [freq, setFreq] = useState(() => Number(initialParams.freq_hz ?? 1.5));
  const [lambda, setLambda] = useState(() => Number(initialParams.wavelength ?? 2.4));
  const amp1 = Number(initialParams.amp1 ?? 1.0);
  const [amp2, setAmp2] = useState(() => Number(initialParams.amp2 ?? 1.0));
  const [phaseDeg, setPhaseDeg] = useState(() => Number(initialParams.phase_deg ?? 0));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setFreq(Number(initialParams.freq_hz ?? 1.5));
    setLambda(Number(initialParams.wavelength ?? 2.4));
    setPhaseDeg(Number(initialParams.phase_deg ?? 0));
  }, [resetSignal, initialParams]);

  const phi = (phaseDeg * Math.PI) / 180;
  const ampRes = Math.sqrt(amp1 * amp1 + amp2 * amp2 + 2 * amp1 * amp2 * Math.cos(phi));
  const celerity = freq * lambda;
  const regime =
    ampRes > (amp1 + amp2) * 0.9
      ? "Constructive"
      : ampRes < Math.abs(amp1 - amp2) + 0.15
      ? "Destructive"
      : "Intermédiaire";

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Célérité c (m/s)": Number(celerity.toFixed(2)),
        "Déphasage φ (°)": phaseDeg,
        "Amplitude résultante": Number(ampRes.toFixed(2)),
        "Régime": regime,
      },
      measurement: {
        Frequence_Hz: Number(freq.toFixed(2)),
        Lambda_m: Number(lambda.toFixed(2)),
        Dephasage_deg: phaseDeg,
        Amplitude_res: Number(ampRes.toFixed(2)),
        Regime: regime,
      },
      point: { x: phaseDeg, y: Number(ampRes.toFixed(2)) },
      xLabel: "Déphasage φ (°)",
      yLabel: "Amplitude résultante",
    });
  }, [freq, lambda, celerity, phaseDeg, ampRes, regime]);

  const draw = (ctx, w, h, _dt, elapsed) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const k = (2 * Math.PI) / lambda;
    const omega = 2 * Math.PI * freq;
    const midY = h * 0.5;
    const scaleY = h * 0.18;

    ctx.strokeStyle = "rgba(148,163,184,0.22)";
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    const plotWave = (fn, color, lw, dash = []) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let px = 0; px <= w; px += 2) {
        const x = (px / w) * 10;
        const y = midY - fn(x) * scaleY;
        if (px === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    plotWave((x) => amp1 * Math.sin(k * x - omega * elapsed), "rgba(56,189,248,0.65)", 1.6, [4, 4]);
    plotWave((x) => amp2 * Math.sin(k * x - omega * elapsed + phi), "rgba(244,114,182,0.65)", 1.6, [4, 4]);
    plotWave(
      (x) => amp1 * Math.sin(k * x - omega * elapsed) + amp2 * Math.sin(k * x - omega * elapsed + phi),
      "#10b981",
      3
    );

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.fillText("— y₁ (bleu)   — y₂ (rose)   — Somme y₁ + y₂ (vert)", 14, 22);
  };

  return (
    <div className="space-y-4">
      <SimCanvas draw={draw} playing={playing} speed={speed} height={320} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Célérité c = λ·f" value={`${celerity.toFixed(2)} m/s`} accent="text-sky-500" />
        <StatTile label="Amplitude résultante" value={ampRes.toFixed(2)} accent="text-emerald-500" />
        <StatTile label="Déphasage φ" value={`${phaseDeg}°`} />
        <StatTile label="Interférence" value={regime} accent={regime === "Constructive" ? "text-emerald-500" : "text-amber-500"} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Fréquence f" value={freq} min={0.4} max={4.0} step={0.1} unit="Hz" onChange={setFreq} />
        <SliderField label="Longueur d'onde λ" value={lambda} min={0.8} max={5.0} step={0.1} unit="m" onChange={setLambda} />
        <SliderField label="Déphasage φ" value={phaseDeg} min={0} max={360} step={5} unit="°" onChange={setPhaseDeg} />
        <SliderField label="Amplitude onde 2 (A₂)" value={amp2} min={0.2} max={1.5} step={0.1} onChange={setAmp2} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 8. EFFET DOPPLER
 * ============================================================================ */
export function DopplerEffectSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [vSource, setVSource] = useState(() => Number(initialParams.source_speed ?? 80));
  const [cWave] = useState(() => Number(initialParams.wave_speed ?? 340));
  const [fEmit, setFEmit] = useState(() => Number(initialParams.freq_emit ?? 440));
  const stateRef = useRef({ sx: 80, t: 0, lastEmit: 0, fronts: [] });
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    stateRef.current = { sx: 80, t: 0, lastEmit: 0, fronts: [] };
  }, [resetSignal]);

  const mach = vSource / cWave;
  const fApproach = mach < 0.99 ? (fEmit * cWave) / (cWave - vSource) : null;
  const fRecede = (fEmit * cWave) / (cWave + vSource);

  useEffect(() => {
    telRef.current?.({
      variables: {
        "v_source (m/s)": vSource,
        "Mach": Number(mach.toFixed(2)),
        "f_approche (Hz)": fApproach ? Math.round(fApproach) : "Mur du son",
        "f_éloignement (Hz)": Math.round(fRecede),
      },
      measurement: {
        v_source_ms: vSource,
        Mach: Number(mach.toFixed(2)),
        f_emise_Hz: fEmit,
        f_approche_Hz: fApproach ? Math.round(fApproach) : null,
        f_eloignement_Hz: Math.round(fRecede),
      },
      point: { x: vSource, y: fApproach ? Math.round(fApproach) : 2000 },
      xLabel: "v_source (m/s)",
      yLabel: "f_approche (Hz)",
    });
  }, [vSource, mach, fEmit, fApproach, fRecede]);

  const draw = (ctx, w, h, dt) => {
    const st = stateRef.current;
    const scale = 0.32; // px per (m/s * s)
    if (dt > 0) {
      st.t += dt;
      st.sx += vSource * scale * dt;
      if (st.sx > w - 40) {
        st.sx = 60;
        st.fronts = [];
      }
      if (st.t - st.lastEmit > 0.28) {
        st.lastEmit = st.t;
        st.fronts.push({ x: st.sx, y: h * 0.5, r: 2 });
      }
      st.fronts.forEach((f) => {
        f.r += cWave * scale * dt;
      });
      st.fronts = st.fronts.filter((f) => f.r < w * 0.95);
    }

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Wavefronts
    st.fronts.forEach((f) => {
      const alpha = Math.max(0.08, 1 - f.r / (w * 0.9));
      ctx.strokeStyle = `rgba(56,189,248,${alpha})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Observers
    const obsL = { x: 28, y: h * 0.5 };
    const obsR = { x: w - 28, y: h * 0.5 };
    [
      [obsL, "#a855f7", `${Math.round(fRecede)} Hz`],
      [obsR, "#10b981", fApproach ? `${Math.round(fApproach)} Hz` : "Mach ≥ 1"],
    ].forEach(([pt, col, lbl]) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.fillText(lbl, pt.x < w / 2 ? pt.x + 10 : pt.x - 74, pt.y - 12);
    });

    // Moving source
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(st.sx, h * 0.5, 9, 0, Math.PI * 2);
    ctx.fill();
    drawArrow(ctx, st.sx, h * 0.5, st.sx + 28, h * 0.5, "#fef3c7", 2);
  };

  return (
    <div className="space-y-4">
      <SimCanvas draw={draw} playing={playing} speed={speed} height={320} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Fréquence émise f₀" value={`${fEmit} Hz`} />
        <StatTile label="Nombre de Mach" value={mach.toFixed(2)} accent={mach >= 1 ? "text-rose-500" : "text-amber-500"} />
        <StatTile label="Perçue à l'approche" value={fApproach ? `${Math.round(fApproach)} Hz` : "Onde de choc"} accent="text-emerald-500" />
        <StatTile label="Perçue à l'éloignement" value={`${Math.round(fRecede)} Hz`} accent="text-violet-500" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Vitesse de la source v_s" value={vSource} min={0} max={420} step={5} unit="m/s" onChange={setVSource} />
        <SliderField label="Fréquence émise f₀" value={fEmit} min={200} max={1000} step={10} unit="Hz" onChange={setFEmit} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 9. LOIS DE NEWTON & PLAN INCLINÉ
 * ============================================================================ */
export function InclinedPlaneSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [angleDeg, setAngleDeg] = useState(() => Number(initialParams.angle_deg ?? 28));
  const [mass, setMass] = useState(() => Number(initialParams.mass_kg ?? 4.0));
  const [mu, setMu] = useState(() => Number(initialParams.mu ?? 0.2));
  const g = 9.81;

  const stateRef = useRef({ s: 0, v: 0 });
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  const rad = (angleDeg * Math.PI) / 180;
  const pWeight = mass * g;
  const pTan = pWeight * Math.sin(rad);
  const rn = pWeight * Math.cos(rad);
  const fMax = mu * rn;
  const sliding = pTan > fMax;
  const fFriction = sliding ? fMax : pTan;
  const accel = sliding ? (pTan - fMax) / mass : 0;
  const critAngle = (Math.atan(mu) * 180) / Math.PI;

  useEffect(() => {
    stateRef.current = { s: 0, v: 0 };
  }, [angleDeg, mu, mass, resetSignal]);

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Angle α (°)": angleDeg,
        "Accélération a (m/s²)": Number(accel.toFixed(2)),
        "Poids P (N)": Number(pWeight.toFixed(1)),
        "Frottement f (N)": Number(fFriction.toFixed(1)),
      },
      measurement: {
        Angle_deg: angleDeg,
        Masse_kg: mass,
        mu: Number(mu.toFixed(2)),
        Accel_ms2: Number(accel.toFixed(2)),
        Etat: sliding ? "Glissement" : "Immobile",
      },
      point: { x: angleDeg, y: Number(accel.toFixed(2)) },
      xLabel: "Angle α (°)",
      yLabel: "Accélération a (m/s²)",
    });
  }, [angleDeg, mass, mu, accel, pWeight, fFriction, sliding]);

  const draw = (ctx, w, h, dt) => {
    const st = stateRef.current;
    if (dt > 0 && sliding) {
      st.v += accel * dt;
      st.s += st.v * dt;
      if (st.s > 8) {
        st.s = 0;
        st.v = 0;
      }
    }

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Ramp geometry
    const baseY = h - 38;
    const rampLen = Math.min(w * 0.72, 420);
    const xBottom = w * 0.84;
    const xTop = xBottom - rampLen * Math.cos(rad);
    const yTop = baseY - rampLen * Math.sin(rad);

    // Ramp wedge
    ctx.fillStyle = "rgba(51,65,85,0.75)";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xTop, yTop);
    ctx.lineTo(xBottom, baseY);
    ctx.lineTo(xTop, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Block along ramp
    const frac = 0.16 + (st.s / 8) * 0.68;
    const bx = xTop + (xBottom - xTop) * frac;
    const by = yTop + (baseY - yTop) * frac;

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(rad);
    ctx.fillStyle = "#38bdf8";
    ctx.strokeStyle = "#e0f2fe";
    ctx.lineWidth = 2;
    ctx.fillRect(-20, -34, 40, 34);
    ctx.strokeRect(-20, -34, 40, 34);
    ctx.restore();

    // Center of mass of block
    const cmx = bx + 17 * Math.sin(rad);
    const cmy = by - 17 * Math.cos(rad);

    // Force vectors
    const fScale = 1.6;
    drawArrow(ctx, cmx, cmy, cmx, cmy + Math.min(95, pWeight * fScale), "#ef4444", 2.6, `P=${pWeight.toFixed(0)}N`);
    drawArrow(ctx, cmx, cmy, cmx + Math.min(85, rn * fScale) * Math.sin(rad), cmy - Math.min(85, rn * fScale) * Math.cos(rad), "#10b981", 2.5, `R_N`);
    if (fFriction > 0.2) {
      drawArrow(
        ctx,
        cmx,
        cmy,
        cmx - Math.min(80, fFriction * fScale) * Math.cos(rad),
        cmy - Math.min(80, fFriction * fScale) * Math.sin(rad),
        "#f59e0b",
        2.5,
        `f=${fFriction.toFixed(1)}N`
      );
    }

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.fillText(`Angle critique α_c = ${critAngle.toFixed(1)}°   |   ${sliding ? `Glissement : a = ${accel.toFixed(2)} m/s²` : "Équilibre statique (a = 0)"}`, 14, 24);
  };

  return (
    <div className="space-y-4">
      <SimCanvas draw={draw} playing={playing} speed={speed} height={330} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Accélération a" value={`${accel.toFixed(2)} m/s²`} accent={sliding ? "text-sky-500" : "text-emerald-500"} />
        <StatTile label="Angle critique α_c" value={`${critAngle.toFixed(1)}°`} accent="text-amber-500" />
        <StatTile label="Composante P_t" value={`${pTan.toFixed(1)} N`} />
        <StatTile label="Frottement f" value={`${fFriction.toFixed(1)} N`} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Angle du plan α" value={angleDeg} min={5} max={65} step={1} unit="°" onChange={setAngleDeg} />
        <SliderField label="Coefficient de frottement μ" value={mu} min={0} max={0.9} step={0.02} onChange={setMu} />
        <SliderField label="Masse du bloc m" value={mass} min={1} max={12} step={0.5} unit="kg" onChange={setMass} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 10. GRAVITATION UNIVERSELLE & ORBITES DE KEPLER (Velocity-Verlet)
 * ============================================================================ */
export function KeplerOrbitsSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [centralMass, setCentralMass] = useState(() => Number(initialParams.central_mass ?? 1.0));
  const [initSpeed, setInitSpeed] = useState(() => Number(initialParams.init_speed ?? 1.08));

  const stateRef = useRef({ x: 1.0, y: 0, vx: 0, vy: 1.08, trail: [], rMin: 1.0, rMax: 1.0 });
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    stateRef.current = { x: 1.0, y: 0, vx: 0, vy: initSpeed, trail: [[1.0, 0]], rMin: 1.0, rMax: 1.0 };
  }, [centralMass, initSpeed, resetSignal]);

  const draw = (ctx, w, h, dt) => {
    const st = stateRef.current;
    const muG = centralMass; // GM in normalized AU/yr units

    if (dt > 0) {
      const sub = 6;
      const hStep = (dt * 0.9) / sub;
      for (let i = 0; i < sub; i++) {
        const r = Math.max(0.18, Math.hypot(st.x, st.y));
        const ax = (-muG * st.x) / (r * r * r);
        const ay = (-muG * st.y) / (r * r * r);
        const nx = st.x + st.vx * hStep + 0.5 * ax * hStep * hStep;
        const ny = st.y + st.vy * hStep + 0.5 * ay * hStep * hStep;
        const nr = Math.max(0.18, Math.hypot(nx, ny));
        const nax = (-muG * nx) / (nr * nr * nr);
        const nay = (-muG * ny) / (nr * nr * nr);
        st.vx += 0.5 * (ax + nax) * hStep;
        st.vy += 0.5 * (ay + nay) * hStep;
        st.x = nx;
        st.y = ny;
      }
      const rNow = Math.hypot(st.x, st.y);
      st.rMin = Math.min(st.rMin, rNow);
      st.rMax = Math.max(st.rMax, rNow);
      st.trail.push([st.x, st.y]);
      if (st.trail.length > 360) st.trail.shift();
    }

    const rNow = Math.hypot(st.x, st.y);
    const vNow = Math.hypot(st.vx, st.vy);
    const energy = 0.5 * vNow * vNow - muG / Math.max(0.1, rNow);
    const vEscape = Math.sqrt(2 * muG);
    const orbitType = energy >= 0 ? "Évasion (Hyperbolique)" : Math.abs(st.rMax - st.rMin) < 0.06 ? "Circulaire" : "Elliptique";

    telRef.current?.({
      variables: {
        "Distance r (UA)": Number(rNow.toFixed(2)),
        "Vitesse v": Number(vNow.toFixed(2)),
        "Énergie E": Number(energy.toFixed(2)),
        "Orbite": orbitType,
      },
      measurement: {
        Masse_M: centralMass,
        v0: initSpeed,
        r_UA: Number(rNow.toFixed(2)),
        v_inst: Number(vNow.toFixed(2)),
        Orbite: orbitType,
      },
      point: { x: Number(rNow.toFixed(2)), y: Number(vNow.toFixed(2)) },
      xLabel: "Distance r (UA)",
      yLabel: "Vitesse orbitale v",
    });

    ctx.fillStyle = "#020617";
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = Math.min(w, h) * 0.23;
    const toX = (x) => cx + x * scale;
    const toY = (y) => cy - y * scale;

    // Orbit trail
    ctx.strokeStyle = "rgba(56,189,248,0.65)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    st.trail.forEach(([tx, ty], i) => {
      if (i === 0) ctx.moveTo(toX(tx), toY(ty));
      else ctx.lineTo(toX(tx), toY(ty));
    });
    ctx.stroke();

    // Central star
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 24);
    grad.addColorStop(0, "#fef08a");
    grad.addColorStop(0.5, "#f59e0b");
    grad.addColorStop(1, "rgba(245,158,11,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();

    // Planet & velocity vector
    const px = toX(st.x);
    const py = toY(st.y);
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();
    drawArrow(ctx, px, py, px + st.vx * 30, py - st.vy * 30, "#34d399", 2, "v⃗");

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillText(`v_libération = ${vEscape.toFixed(2)}   |   ${orbitType}`, 14, 22);
  };

  return (
    <div className="space-y-4">
      <SimCanvas draw={draw} playing={playing} speed={speed} height={330} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Masse centrale M (M☉)" value={centralMass} min={0.4} max={2.5} step={0.1} onChange={setCentralMass} />
        <SliderField label="Vitesse initiale v₀" value={initSpeed} min={0.5} max={1.8} step={0.02} onChange={setInitSpeed} />
      </div>
    </div>
  );
}
