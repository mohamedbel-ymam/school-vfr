import React, { useEffect, useRef, useState } from "react";
import { SimCanvas, SliderField, StatTile, SegControl, drawArrow } from "../SimControls";

/* ============================================================================
 * 11. TECTONIQUE DES PLAQUES (Subduction, Dorsale, Faille transformante)
 * ============================================================================ */
export function PlateTectonicsSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [boundary, setBoundary] = useState(() => initialParams.boundary_type ?? "subduction");
  const [plateSpeed, setPlateSpeed] = useState(() => Number(initialParams.speed_cm_yr ?? 6.0));
  const [millionsYrs, setMillionsYrs] = useState(10);
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setPlateSpeed(Number(initialParams.speed_cm_yr ?? 6.0));
    setMillionsYrs(10);
  }, [resetSignal, initialParams]);

  const displacementKm = plateSpeed * millionsYrs * 10; // cm/yr * Ma -> 10 km per (cm/yr*Ma)
  const seismicDepth = boundary === "subduction" ? "0 à 670 km (Wadati-Benioff)" : boundary === "ridge" ? "0 à 15 km (superficiels)" : "0 à 30 km (coulissants)";

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Frontière": boundary === "subduction" ? "Subduction" : boundary === "ridge" ? "Dorsale océanique" : "Faille transformante",
        "Vitesse (cm/an)": plateSpeed,
        "Déplacement (km)": Math.round(displacementKm),
      },
      measurement: {
        Contexte: boundary,
        Vitesse_cm_an: plateSpeed,
        Duree_Ma: millionsYrs,
        Deplacement_km: Math.round(displacementKm),
        Foyers_sismiques: seismicDepth,
      },
      point: { x: millionsYrs, y: Math.round(displacementKm) },
      xLabel: "Durée (Ma)",
      yLabel: "Déplacement (km)",
    });
  }, [boundary, plateSpeed, millionsYrs, displacementKm, seismicDepth]);

  const draw = (ctx, w, h, _dt, elapsed) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Asthenosphere background
    ctx.fillStyle = "#7c2d12";
    ctx.fillRect(0, h * 0.56, w, h * 0.44);
    ctx.fillStyle = "#0c4a6e";
    ctx.fillRect(0, h * 0.25, w, h * 0.31);

    const shift = (elapsed * plateSpeed * 4) % 40;

    if (boundary === "subduction") {
      // Oceanic plate diving beneath continental plate
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.44);
      ctx.lineTo(w * 0.44, h * 0.44);
      ctx.lineTo(w * 0.72, h * 0.94);
      ctx.lineTo(w * 0.62, h * 0.94);
      ctx.lineTo(w * 0.38, h * 0.56);
      ctx.lineTo(0, h * 0.56);
      ctx.closePath();
      ctx.fill();

      // Continental overriding plate + volcanic arc
      ctx.fillStyle = "#92400e";
      ctx.beginPath();
      ctx.moveTo(w * 0.44, h * 0.44);
      ctx.lineTo(w * 0.56, h * 0.34);
      ctx.lineTo(w * 0.66, h * 0.18); // volcano peak
      ctx.lineTo(w * 0.74, h * 0.34);
      ctx.lineTo(w, h * 0.34);
      ctx.lineTo(w, h * 0.56);
      ctx.lineTo(w * 0.44, h * 0.56);
      ctx.closePath();
      ctx.fill();

      // Wadati-Benioff earthquake foci pulsing along slab
      for (let i = 0; i < 4; i++) {
        const fx = w * (0.45 + i * 0.06);
        const fy = h * (0.52 + i * 0.1);
        const r = 4 + ((elapsed * 6 + i * 3) % 7);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(fx, fy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Rising magma plume
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.ellipse(w * 0.66, h * 0.46, 10, 32, 0, 0, Math.PI * 2);
      ctx.fill();

      drawArrow(ctx, 40 + shift * 0.5, h * 0.49, 120 + shift * 0.5, h * 0.49, "#38bdf8", 3, "Plaque océanique");
      ctx.fillStyle = "#fef3c7";
      ctx.font = "bold 11px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText("Fosse", w * 0.4, h * 0.4);
      ctx.fillText("Arc volcanique", w * 0.6, h * 0.14);
    } else if (boundary === "ridge") {
      // Mid-ocean ridge diverging plates
      ctx.fillStyle = "#334155";
      ctx.fillRect(0, h * 0.44, w * 0.46, h * 0.14);
      ctx.fillRect(w * 0.54, h * 0.44, w * 0.46, h * 0.14);

      // Rising mantle magma
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.moveTo(w * 0.44, h);
      ctx.lineTo(w * 0.48, h * 0.42);
      ctx.lineTo(w * 0.52, h * 0.42);
      ctx.lineTo(w * 0.56, h);
      ctx.closePath();
      ctx.fill();

      drawArrow(ctx, w * 0.4, h * 0.51, w * 0.24 - shift * 0.3, h * 0.51, "#38bdf8", 3, "← Divergence");
      drawArrow(ctx, w * 0.6, h * 0.51, w * 0.76 + shift * 0.3, h * 0.51, "#38bdf8", 3, "Divergence →");
      ctx.fillStyle = "#fecaca";
      ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText("Rift & Accrétion océanique", w * 0.38, h * 0.34);
    } else {
      // Transform fault (top-down view)
      ctx.fillStyle = "#334155";
      ctx.fillRect(0, 0, w, h * 0.5);
      ctx.fillStyle = "#475569";
      ctx.fillRect(0, h * 0.5, w, h * 0.5);
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.stroke();

      drawArrow(ctx, w * 0.2 + shift, h * 0.3, w * 0.55 + shift, h * 0.3, "#38bdf8", 3, "Plaque Nord →");
      drawArrow(ctx, w * 0.8 - shift, h * 0.7, w * 0.45 - shift, h * 0.7, "#10b981", 3, "← Plaque Sud");
      ctx.fillStyle = "#fde047";
      ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText("Faille transformante (coulissage & séismes superficiels)", 18, 26);
    }
  };

  return (
    <div className="space-y-4">
      <SegControl
        value={boundary}
        onChange={setBoundary}
        options={[
          { value: "subduction", label: "Convergence : Subduction" },
          { value: "ridge", label: "Divergence : Dorsale" },
          { value: "transform", label: "Faille transformante" },
        ]}
      />
      <SimCanvas draw={draw} playing={playing} speed={speed} height={300} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <StatTile label="Déplacement calculé" value={`${Math.round(displacementKm)} km`} accent="text-sky-500" />
        <StatTile label="Foyers sismiques" value={seismicDepth} accent="text-amber-500" />
        <StatTile label="Vitesse relative" value={`${plateSpeed} cm/an`} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Vitesse des plaques v" value={plateSpeed} min={1} max={15} step={0.5} unit="cm/an" onChange={setPlateSpeed} />
        <SliderField label="Durée géologique Δt" value={millionsYrs} min={1} max={50} step={1} unit="Ma" onChange={setMillionsYrs} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 12. ONDES SISMIQUES (P, S, L) & LOCALISATION D'ÉPICENTRE (Triangulation)
 * ============================================================================ */
const STATIONS = [
  { id: "Station A", x: 18, y: 22, color: "#38bdf8" },
  { id: "Station B", x: 82, y: 28, color: "#10b981" },
  { id: "Station C", x: 46, y: 84, color: "#f472b6" },
];

export function SeismicWavesSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [epi, setEpi] = useState({
    x: Number(initialParams.epicenter_x ?? 62),
    y: Number(initialParams.epicenter_y ?? 42),
  });
  const [mag, setMag] = useState(() => Number(initialParams.magnitude ?? 5.8));
  const tRef = useRef(0);
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    tRef.current = 0;
  }, [epi.x, epi.y, mag, resetSignal]);

  // Scale: 100 map units = 300 km
  const kmPerUnit = 3.0;
  const vp = 6.0; // km/s
  const vs = 3.5; // km/s
  const stationData = STATIONS.map((s) => {
    const dKm = Math.hypot(s.x - epi.x, s.y - epi.y) * kmPerUnit;
    const tP = dKm / vp;
    const tS = dKm / vs;
    return { ...s, dKm, tP, tS, dtSP: tS - tP };
  });

  useEffect(() => {
    const sA = stationData[0];
    telRef.current?.({
      variables: {
        "Magnitude (Richter)": mag.toFixed(1),
        "Distance A (km)": Math.round(sA.dKm),
        "Δt(S-P) Station A": `${sA.dtSP.toFixed(1)} s`,
      },
      measurement: {
        Magnitude: mag,
        Dist_A_km: Math.round(stationData[0].dKm),
        dt_SP_A_s: Number(stationData[0].dtSP.toFixed(1)),
        Dist_B_km: Math.round(stationData[1].dKm),
        Dist_C_km: Math.round(stationData[2].dKm),
      },
      point: { x: Number(sA.dtSP.toFixed(1)), y: Math.round(sA.dKm) },
      xLabel: "Δt (S - P) (s)",
      yLabel: "Distance épicentrale (km)",
    });
  }, [epi.x, epi.y, mag, stationData]);

  const draw = (ctx, w, h, dt) => {
    if (dt > 0) {
      tRef.current = (tRef.current + dt * 10) % 75;
    }
    const t = tRef.current;

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const toX = (u) => (u / 100) * w;
    const toY = (u) => (u / 100) * h;
    const pxPerKm = Math.min(w, h) / 300;

    // Triangulation circles around each station
    stationData.forEach((s) => {
      ctx.strokeStyle = `${s.color}55`;
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(toX(s.x), toY(s.y), s.dKm * pxPerKm, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(toX(s.x), toY(s.y), 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.fillText(`${s.id}: Δt=${s.dtSP.toFixed(1)}s (${Math.round(s.dKm)}km)`, Math.min(w - 175, Math.max(8, toX(s.x) - 35)), toY(s.y) - 10);
    });

    // Propagating P, S, L wavefronts from epicenter
    const ex = toX(epi.x);
    const ey = toY(epi.y);
    [
      { v: 6.0, col: "#38bdf8", lbl: "P" },
      { v: 3.5, col: "#f59e0b", lbl: "S" },
      { v: 2.5, col: "#ef4444", lbl: "L" },
    ].forEach((wave) => {
      const r = t * wave.v * pxPerKm;
      if (r < w) {
        ctx.strokeStyle = wave.col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, ey, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // Epicenter star
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(ex, ey, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fef2f2";
    ctx.font = "bold 11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText("Épicentre (cliquez pour déplacer)", 12, h - 12);
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("Ondes : P (bleu, 6 km/s) • S (orange, 3,5 km/s) • L (rouge, 2,5 km/s)", 12, 20);
  };

  return (
    <div className="space-y-4">
      <SimCanvas
        draw={draw}
        playing={playing}
        speed={speed}
        height={320}
        onCanvasClick={({ x, y, width, height }) =>
          setEpi({
            x: Math.max(10, Math.min(90, Math.round((x / width) * 100))),
            y: Math.max(10, Math.min(90, Math.round((y / height) * 100))),
          })
        }
      />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {stationData.map((s) => (
          <StatTile key={s.id} label={`${s.id} — Δt(S-P)`} value={`${s.dtSP.toFixed(1)} s → ${Math.round(s.dKm)} km`} accent="text-sky-500" />
        ))}
      </div>
      <div className="rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Magnitude sur l'échelle de Richter" value={mag} min={3.0} max={8.5} step={0.1} onChange={setMag} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 13. CYCLE DES ROCHES (Diagramme Pression-Température)
 * ============================================================================ */
export function RockCycleSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [tempC, setTempC] = useState(() => Number(initialParams.temp_c ?? 450));
  const [pressKb, setPressKb] = useState(() => Number(initialParams.pressure_kb ?? 5.0));
  const [fastCool, setFastCool] = useState(() => Boolean(initialParams.cooling_fast ?? false));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setTempC(Number(initialParams.temp_c ?? 450));
    setPressKb(Number(initialParams.pressure_kb ?? 5.0));
  }, [resetSignal, initialParams]);

  const depthKm = pressKb * 3.3;
  let family = "Métamorphique";
  let rockName = "Micaschiste / Gneiss";
  if (tempC < 200 && pressKb < 2.5) {
    family = "Sédimentaire";
    rockName = pressKb < 0.8 ? "Sédiments meubles (érosion)" : "Grès / Calcaire (diagenèse)";
  } else if (tempC > 750 + pressKb * 12) {
    family = "Magmatique (Fusion)";
    rockName = fastCool ? "Basalte / Rhyolite (volcanique, microlithique)" : "Granite / Gabbro (plutonique, grenu)";
  } else if (pressKb > 7 && tempC < 500) {
    family = "Métamorphique HP/BT";
    rockName = "Schiste bleu / Éclogite (subduction)";
  }

  useEffect(() => {
    telRef.current?.({
      variables: {
        "T (°C)": tempC,
        "P (kbar)": Number(pressKb.toFixed(1)),
        "Profondeur": `${depthKm.toFixed(1)} km`,
        "Famille": family,
      },
      measurement: {
        Temp_C: tempC,
        Pression_kbar: Number(pressKb.toFixed(1)),
        Profondeur_km: Number(depthKm.toFixed(1)),
        Famille: family,
        Roche: rockName,
      },
      point: { x: tempC, y: Number(pressKb.toFixed(1)) },
      xLabel: "Température (°C)",
      yLabel: "Pression (kbar)",
    });
  }, [tempC, pressKb, depthKm, family, rockName]);

  const draw = (ctx, w, h) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const pad = { l: 54, r: 20, t: 30, b: 36 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const toX = (t) => pad.l + (t / 1100) * pw;
    const toY = (p) => pad.t + (p / 12) * ph; // Pressure increases DOWNWARD (depth!)

    // Domain colored zones
    // 1. Sedimentary (top-left)
    ctx.fillStyle = "rgba(245,158,11,0.22)";
    ctx.fillRect(toX(0), toY(0), toX(200) - toX(0), toY(2.5) - toY(0));
    // 2. Metamorphic (middle)
    ctx.fillStyle = "rgba(168,85,247,0.2)";
    ctx.beginPath();
    ctx.moveTo(toX(200), toY(0));
    ctx.lineTo(toX(750), toY(0));
    ctx.lineTo(toX(894), toY(12));
    ctx.lineTo(toX(0), toY(12));
    ctx.lineTo(toX(0), toY(2.5));
    ctx.lineTo(toX(200), toY(2.5));
    ctx.closePath();
    ctx.fill();
    // 3. Magmatic (right of solidus)
    ctx.fillStyle = "rgba(239,68,68,0.28)";
    ctx.beginPath();
    ctx.moveTo(toX(750), toY(0));
    ctx.lineTo(toX(1100), toY(0));
    ctx.lineTo(toX(1100), toY(12));
    ctx.lineTo(toX(894), toY(12));
    ctx.closePath();
    ctx.fill();

    // Solidus boundary line
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(toX(750), toY(0));
    ctx.lineTo(toX(894), toY(12));
    ctx.stroke();

    // Labels
    ctx.fillStyle = "#fcd34d";
    ctx.font = "bold 11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText("Sédimentaire", toX(15), toY(1.5));
    ctx.fillStyle = "#d8b4fe";
    ctx.fillText("Métamorphique (P, T élevées)", toX(260), toY(6.0));
    ctx.fillStyle = "#fca5a5";
    ctx.fillText("Fusion / Magma", toX(870), toY(5.5));

    // Current P-T point
    const px = toX(tempC);
    const py = toY(pressKb);
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.fillText(`T (0 → 1100 °C)  |  Roche : ${rockName}`, pad.l, 18);
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("Pression ↓ (0 → 12 kbar ≈ 40 km)", 8, h - 10);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <SegControl
          value={fastCool ? "fast" : "slow"}
          onChange={(v) => setFastCool(v === "fast")}
          options={[
            { value: "slow", label: "Refroidissement lent (Plutonique)" },
            { value: "fast", label: "Refroidissement rapide (Volcanique)" },
          ]}
        />
        <span className="text-xs font-semibold text-amber-500">{rockName}</span>
      </div>
      <SimCanvas draw={draw} playing={playing} speed={speed} height={300} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Température T" value={tempC} min={20} max={1080} step={10} unit="°C" onChange={setTempC} />
        <SliderField label="Pression P" value={pressKb} min={0.1} max={12.0} step={0.2} unit="kbar" onChange={setPressKb} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 14. VOLCANISME EFFUSIF VS EXPLOSIF
 * ============================================================================ */
export function VolcanismSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [silica, setSilica] = useState(() => Number(initialParams.silica_pct ?? 52));
  const [gas, setGas] = useState(() => Number(initialParams.gas_pct ?? 2.5));
  const [tempC, setTempC] = useState(() => Number(initialParams.magma_temp ?? 1120));
  const particlesRef = useRef([]);
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setSilica(Number(initialParams.silica_pct ?? 52));
    setGas(Number(initialParams.gas_pct ?? 2.5));
    setTempC(Number(initialParams.magma_temp ?? 1120));
    particlesRef.current = [];
  }, [resetSignal, initialParams]);

  // Viscosity index 0..100 (higher silica + lower temp = very viscous)
  const viscosity = Math.max(5, Math.min(100, Math.round((silica - 45) * 2.5 + (1200 - tempC) * 0.08)));
  const explosivity = Math.round(Math.min(100, viscosity * 0.65 + gas * 6.5));
  const eruptionType = explosivity >= 60 ? "Explosif (Plinien / Nuée ardente)" : explosivity >= 35 ? "Mixte (Strombolien)" : "Effusif (Coulées fluides)";
  const plumeKm = Number(((explosivity / 100) * 22).toFixed(1));

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Silice SiO₂": `${silica} %`,
        "Viscosité": `${viscosity} / 100`,
        "Explosivité": `${explosivity} %`,
        "Régime": eruptionType,
      },
      measurement: {
        SiO2_pct: silica,
        Gaz_pct: gas,
        Temp_C: tempC,
        Viscosite: viscosity,
        Panache_km: plumeKm,
        Regime: eruptionType,
      },
      point: { x: silica, y: explosivity },
      xLabel: "Teneur en SiO₂ (%)",
      yLabel: "Indice d'explosivité (%)",
    });
  }, [silica, gas, tempC, viscosity, explosivity, plumeKm, eruptionType]);

  const draw = (ctx, w, h, dt) => {
    const cx = w * 0.5;
    const peakY = h * 0.48;

    if (dt > 0) {
      const isExp = explosivity >= 60;
      const count = isExp ? 4 : 2;
      for (let i = 0; i < count; i++) {
        particlesRef.current.push({
          x: cx + (Math.random() - 0.5) * 18,
          y: peakY,
          vx: (Math.random() - 0.5) * (isExp ? 150 : 65),
          vy: -(isExp ? 140 + Math.random() * 140 : 35 + Math.random() * 45),
          life: 1,
          ash: isExp && Math.random() > 0.35,
        });
      }
      particlesRef.current.forEach((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.ash ? 25 : 140) * dt;
        p.life -= dt * (p.ash ? 0.45 : 0.75);
      });
      particlesRef.current = particlesRef.current.filter((p) => p.life > 0 && p.y < h);
    }

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Volcano cone (steeper for viscous stratovolcano, wider for shield)
    const halfBase = 115 + (100 - viscosity) * 1.1;
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.moveTo(cx - halfBase, h - 18);
    ctx.lineTo(cx - 18, peakY);
    ctx.lineTo(cx + 18, peakY);
    ctx.lineTo(cx + halfBase, h - 18);
    ctx.closePath();
    ctx.fill();

    // Magma chamber & conduit
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.ellipse(cx, h - 22, 58, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - 8, peakY, 16, h - 22 - peakY);

    // Effusive lava flows down flanks
    if (explosivity < 60) {
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 12, peakY + 4);
      ctx.lineTo(cx - halfBase * 0.72, h - 24);
      ctx.moveTo(cx + 12, peakY + 4);
      ctx.lineTo(cx + halfBase * 0.72, h - 24);
      ctx.stroke();
    }

    // Erupted particles / ash plume
    particlesRef.current.forEach((p) => {
      ctx.fillStyle = p.ash ? `rgba(148,163,184,${p.life * 0.8})` : `rgba(249,115,22,${p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.ash ? 7 : 4, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(`${eruptionType}   |   Panache ≈ ${plumeKm} km`, 14, 24);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => { setSilica(48); setGas(1.5); setTempC(1180); }} className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted">
          Préréglage : Effusif (Piton de la Fournaise)
        </button>
        <button type="button" onClick={() => { setSilica(70); setGas(6.5); setTempC(840); }} className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted">
          Préréglage : Explosif (Montagne Pelée)
        </button>
      </div>
      <SimCanvas draw={draw} playing={playing} speed={speed} height={300} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Teneur en silice SiO₂" value={silica} min={45} max={75} step={1} unit="%" onChange={setSilica} />
        <SliderField label="Teneur en gaz dissous" value={gas} min={0.5} max={8.0} step={0.2} unit="%" onChange={setGas} />
        <SliderField label="Température du magma" value={tempC} min={750} max={1220} step={10} unit="°C" onChange={setTempC} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 15. STRATIGRAPHIE & DATATION RELATIVE
 * ============================================================================ */
const STRATA_EVENTS = [
  { id: "A", order: 1, name: "Couche A — Calcaire à Trilobites", era: "Paléozoïque (-500 Ma)", color: "#475569", fossil: "Trilobite" },
  { id: "B", order: 2, name: "Couche B — Marnes à Ammonites", era: "Mésozoïque (-160 Ma)", color: "#0369a1", fossil: "Ammonite" },
  { id: "C", order: 3, name: "Couche C — Grès à Bélemnites", era: "Crétacé (-95 Ma)", color: "#b45309", fossil: "Bélemnite" },
  { id: "F", order: 4, name: "Faille normale F (recoupe A, B, C)", era: "Post-Crétacé", color: "#ef4444", fossil: "Principe de recoupement" },
  { id: "D", order: 5, name: "Couche D — Calcaire à Nummulites", era: "Cénozoïque (-45 Ma)", color: "#047857", fossil: "Nummulite (discordance)" },
  { id: "G", order: 6, name: "Intrusion granitique G (filon)", era: "Le plus récent (recoupe tout)", color: "#ec4899", fossil: "Recoupe A, B, C, F et D" },
];

export function StratigraphySim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [selectedId, setSelectedId] = useState("A");
  const [showOrder, setShowOrder] = useState(() => Boolean(initialParams.show_ages ?? false));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setSelectedId("A");
    setShowOrder(false);
  }, [resetSignal]);

  const active = STRATA_EVENTS.find((s) => s.id === selectedId) || STRATA_EVENTS[0];

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Élément inspecté": active.id,
        "Fossile / Indice": active.fossil,
        "Âge relatif": showOrder ? `#${active.order} (${active.era})` : "À déterminer",
      },
      measurement: {
        Code: active.id,
        Description: active.name,
        Indice: active.fossil,
        Rang_chronologique: active.order,
      },
      point: { x: active.order, y: 7 - active.order },
      xLabel: "Ordre chronologique (1=plus ancien)",
      yLabel: "Profondeur relative",
    });
  }, [active, showOrder]);

  const draw = (ctx, w, h) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Fault line splitting left (shifted down) and right
    const faultXTop = w * 0.42;
    const faultXBot = w * 0.56;
    const drawBand = (id, yLeft, yRight, thickness, col, label) => {
      const sel = selectedId === id;
      ctx.fillStyle = col;
      ctx.globalAlpha = sel ? 1 : 0.75;
      // Left block
      ctx.fillRect(20, yLeft, faultXTop - 20, thickness);
      // Right block (offset by fault)
      ctx.fillRect(faultXTop, yRight, w - 20 - faultXTop, thickness);
      ctx.globalAlpha = 1;
      if (sel) {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(20, yLeft, w - 40, thickness);
      }
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.fillText(label, 30, yLeft + thickness * 0.62);
    };

    drawBand("A", h - 68, h - 92, 46, "#475569", "A — Trilobites");
    drawBand("B", h - 114, h - 138, 46, "#0369a1", "B — Ammonites");
    drawBand("C", h - 160, h - 184, 46, "#b45309", "C — Bélemnites");

    // Fault F cutting A, B, C (stops at unconformity below D!)
    ctx.strokeStyle = selectedId === "F" ? "#fde047" : "#ef4444";
    ctx.lineWidth = selectedId === "F" ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(faultXTop, 96);
    ctx.lineTo(faultXBot, h - 22);
    ctx.stroke();

    // Unconformity & Top Layer D (horizontal, unaffected by fault F)
    ctx.fillStyle = "#047857";
    ctx.globalAlpha = selectedId === "D" ? 1 : 0.8;
    ctx.fillRect(20, 44, w - 40, 52);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ecfdf5";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.fillText("D — Calcaire à Nummulites (repose en discordance sur F)", 30, 74);

    // Igneous intrusion dike G cutting EVERYTHING including D!
    ctx.fillStyle = selectedId === "G" ? "#f472b6" : "#db2777";
    ctx.beginPath();
    ctx.moveTo(w * 0.72, h - 20);
    ctx.lineTo(w * 0.76, h - 20);
    ctx.lineTo(w * 0.79, 44);
    ctx.lineTo(w * 0.75, 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fdf2f8";
    ctx.fillText("G", w * 0.76, 66);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "bold 11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText("Coupe géologique — Cliquez les boutons ci-dessous pour inspecter chaque unité", 20, 26);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {STRATA_EVENTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedId(s.id)}
              className={`rounded-xl border px-3 py-1 text-xs font-bold transition-all ${
                selectedId === s.id ? "bg-primary text-primary-foreground border-primary" : "bg-muted/40 border-border hover:bg-muted"
              }`}
            >
              Unité {s.id}
            </button>
          ))}
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" checked={showOrder} onChange={(e) => setShowOrder(e.target.checked)} className="accent-emerald-500" />
          Afficher la correction chronologique
        </label>
      </div>
      <SimCanvas draw={draw} playing={playing} speed={speed} height={300} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <StatTile label="Unité inspectée" value={active.name} accent="text-sky-500" />
        <StatTile label="Fossile / Principe" value={active.fossil} accent="text-amber-500" />
        <StatTile label="Chronologie relative" value={showOrder ? `Rang #${active.order} / 6 — ${active.era}` : "Masquée (à déduire)"} accent="text-emerald-500" />
      </div>
    </div>
  );
}
