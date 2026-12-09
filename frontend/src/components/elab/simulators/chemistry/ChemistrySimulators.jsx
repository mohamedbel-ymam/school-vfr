import React, { useEffect, useMemo, useRef, useState } from "react";
import { SimCanvas, SliderField, StatTile, SegControl, drawArrow } from "../SimControls";

/* ============================================================================
 * 3. TABLEAU PÉRIODIQUE INTERACTIF & CONFIGURATION ÉLECTRONIQUE (Z = 1..36)
 * ============================================================================ */
const ELEMENTS_36 = [
  { z: 1, sym: "H", name: "Hydrogène", mass: 1.008, en: 2.2, rad: 53, shells: [1], cat: "Non-métal" },
  { z: 2, sym: "He", name: "Hélium", mass: 4.003, en: 0, rad: 31, shells: [2], cat: "Gaz noble" },
  { z: 3, sym: "Li", name: "Lithium", mass: 6.94, en: 0.98, rad: 167, shells: [2, 1], cat: "Alcalin" },
  { z: 4, sym: "Be", name: "Béryllium", mass: 9.01, en: 1.57, rad: 112, shells: [2, 2], cat: "Alcalino-terreux" },
  { z: 5, sym: "B", name: "Bore", mass: 10.81, en: 2.04, rad: 87, shells: [2, 3], cat: "Métalloïde" },
  { z: 6, sym: "C", name: "Carbone", mass: 12.01, en: 2.55, rad: 67, shells: [2, 4], cat: "Non-métal" },
  { z: 7, sym: "N", name: "Azote", mass: 14.01, en: 3.04, rad: 56, shells: [2, 5], cat: "Non-métal" },
  { z: 8, sym: "O", name: "Oxygène", mass: 16.0, en: 3.44, rad: 48, shells: [2, 6], cat: "Non-métal" },
  { z: 9, sym: "F", name: "Fluor", mass: 19.0, en: 3.98, rad: 42, shells: [2, 7], cat: "Halogène" },
  { z: 10, sym: "Ne", name: "Néon", mass: 20.18, en: 0, rad: 38, shells: [2, 8], cat: "Gaz noble" },
  { z: 11, sym: "Na", name: "Sodium", mass: 22.99, en: 0.93, rad: 190, shells: [2, 8, 1], cat: "Alcalin" },
  { z: 12, sym: "Mg", name: "Magnésium", mass: 24.31, en: 1.31, rad: 145, shells: [2, 8, 2], cat: "Alcalino-terreux" },
  { z: 13, sym: "Al", name: "Aluminium", mass: 26.98, en: 1.61, rad: 118, shells: [2, 8, 3], cat: "Métal pauvre" },
  { z: 14, sym: "Si", name: "Silicium", mass: 28.09, en: 1.9, rad: 111, shells: [2, 8, 4], cat: "Métalloïde" },
  { z: 15, sym: "P", name: "Phosphore", mass: 30.97, en: 2.19, rad: 98, shells: [2, 8, 5], cat: "Non-métal" },
  { z: 16, sym: "S", name: "Soufre", mass: 32.06, en: 2.58, rad: 88, shells: [2, 8, 6], cat: "Non-métal" },
  { z: 17, sym: "Cl", name: "Chlore", mass: 35.45, en: 3.16, rad: 79, shells: [2, 8, 7], cat: "Halogène" },
  { z: 18, sym: "Ar", name: "Argon", mass: 39.95, en: 0, rad: 71, shells: [2, 8, 8], cat: "Gaz noble" },
  { z: 19, sym: "K", name: "Potassium", mass: 39.1, en: 0.82, rad: 243, shells: [2, 8, 8, 1], cat: "Alcalin" },
  { z: 20, sym: "Ca", name: "Calcium", mass: 40.08, en: 1.0, rad: 194, shells: [2, 8, 8, 2], cat: "Alcalino-terreux" },
  { z: 26, sym: "Fe", name: "Fer", mass: 55.85, en: 1.83, rad: 156, shells: [2, 8, 14, 2], cat: "Métal de transition" },
  { z: 29, sym: "Cu", name: "Cuivre", mass: 63.55, en: 1.9, rad: 145, shells: [2, 8, 18, 1], cat: "Métal de transition" },
  { z: 30, sym: "Zn", name: "Zinc", mass: 65.38, en: 1.65, rad: 142, shells: [2, 8, 18, 2], cat: "Métal de transition" },
  { z: 35, sym: "Br", name: "Brome", mass: 79.9, en: 2.96, rad: 94, shells: [2, 8, 18, 7], cat: "Halogène" },
  { z: 36, sym: "Kr", name: "Krypton", mass: 83.8, en: 3.0, rad: 88, shells: [2, 8, 18, 8], cat: "Gaz noble" },
];
const SHELL_NAMES = ["K", "L", "M", "N"];

export function PeriodicTableSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [selectedZ, setSelectedZ] = useState(() => Number(initialParams.atomic_number ?? 6));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setSelectedZ(Number(initialParams.atomic_number ?? 6));
  }, [resetSignal, initialParams]);

  const el = ELEMENTS_36.find((e) => e.z === selectedZ) || ELEMENTS_36[5];
  const shellText = el.shells.map((n, i) => `(${SHELL_NAMES[i]})${n}`).join(" ");
  const valence = el.shells[el.shells.length - 1];

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Élément": `${el.sym} (${el.name})`,
        "Numéro atomique Z": el.z,
        "Couches": shellText,
        "Électronégativité χ": el.en || "—",
        "Rayon (pm)": el.rad,
      },
      measurement: {
        Symbole: el.sym,
        Z: el.z,
        Couches: shellText,
        Valence: valence,
        Electronegativite: el.en,
        Rayon_pm: el.rad,
      },
      point: { x: el.z, y: el.en || 0 },
      xLabel: "Numéro atomique Z",
      yLabel: "Électronégativité χ",
    });
  }, [el, shellText, valence]);

  const draw = (ctx, w, h, _dt, elapsed) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.min(w, h) * 0.41;

    // Nucleus
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0b1120";
    ctx.font = "bold 14px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(el.sym, cx, cy + 5);

    // Shells K, L, M, N
    el.shells.forEach((count, sIdx) => {
      const r = 42 + (sIdx / Math.max(1, el.shells.length)) * (maxR - 30);
      const isOuter = sIdx === el.shells.length - 1;
      ctx.strokeStyle = isOuter ? "rgba(56,189,248,0.65)" : "rgba(148,163,184,0.32)";
      ctx.lineWidth = isOuter ? 2 : 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Shell label
      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.fillText(SHELL_NAMES[sIdx], cx + r + 8, cy + 4);

      // Orbiting electrons
      const omega = (sIdx % 2 === 0 ? 1 : -1) * (1.2 / (sIdx + 1));
      for (let eIdx = 0; eIdx < count; eIdx++) {
        const ang = (eIdx / count) * Math.PI * 2 + elapsed * omega;
        const ex = cx + r * Math.cos(ang);
        const ey = cy + r * Math.sin(ang);
        ctx.fillStyle = isOuter ? "#38bdf8" : "#a7f3d0";
        ctx.beginPath();
        ctx.arc(ex, ey, isOuter ? 5.5 : 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.textAlign = "left";
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(`${el.name} (Z = ${el.z}) — ${el.cat}`, 14, 24);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "12px ui-monospace, monospace";
    ctx.fillText(`Structure : ${shellText}   |   M = ${el.mass} g/mol`, 14, h - 14);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-5 sm:grid-cols-9 gap-1.5">
        {ELEMENTS_36.map((item) => (
          <button
            key={item.z}
            type="button"
            onClick={() => setSelectedZ(item.z)}
            className={`rounded-xl border px-2 py-1.5 text-left transition-all ${
              item.z === el.z
                ? "border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-300 shadow-xs"
                : "border-border/70 bg-muted/30 hover:bg-muted"
            }`}
          >
            <div className="text-[10px] text-muted-foreground font-mono">{item.z}</div>
            <div className="text-sm font-bold leading-tight">{item.sym}</div>
          </button>
        ))}
      </div>
      <SimCanvas draw={draw} playing={playing} speed={speed} height={310} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Configuration" value={shellText} accent="text-sky-500" />
        <StatTile label="Électrons de valence" value={`${valence} e⁻`} accent="text-emerald-500" />
        <StatTile label="Électronégativité (Pauling)" value={el.en ? el.en.toFixed(2) : "Gaz noble"} accent="text-amber-500" />
        <StatTile label="Rayon atomique" value={`${el.rad} pm`} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. CINÉTIQUE CHIMIQUE & FACTEURS CINÉTIQUES
 * ============================================================================ */
export function ReactionKineticsSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [c0, setC0] = useState(() => Number(initialParams.initial_conc_mol_l ?? 0.6));
  const [tempC, setTempC] = useState(() => Number(initialParams.temperature_c ?? 25));
  const [catalyst, setCatalyst] = useState(() => Boolean(initialParams.catalyst_enabled ?? false));
  const [order, setOrder] = useState(() => Number(initialParams.reaction_order ?? 1));

  const stateRef = useRef({ t: 0 });
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    stateRef.current = { t: 0 };
  }, [c0, tempC, catalyst, order, resetSignal]);

  // Arrhenius k(T)
  const ea = catalyst ? 32000 : 50000;
  const tK = tempC + 273.15;
  const k = 0.08 * Math.exp((-ea / 8.314) * (1 / tK - 1 / 298.15)) * (catalyst ? 2.4 : 1);
  const tHalf = order === 1 ? Math.LN2 / k : 1 / (k * Math.max(0.05, c0));
  const v0 = order === 1 ? k * c0 : k * c0 * c0;

  const concAt = (t) => (order === 1 ? c0 * Math.exp(-k * t) : c0 / (1 + k * c0 * t));

  const draw = (ctx, w, h, dt) => {
    const st = stateRef.current;
    const tMax = Math.max(15, Math.min(120, tHalf * 5));
    if (dt > 0) {
      st.t = Math.min(tMax, st.t + dt * 3);
    }

    const cNow = concAt(st.t);
    const pNow = c0 - cNow;

    telRef.current?.({
      variables: {
        "T (°C)": tempC,
        "t₁/₂ (s)": Number(tHalf.toFixed(2)),
        "[A](t) (mol/L)": Number(cNow.toFixed(3)),
        "v₀ (mol/L·s)": Number(v0.toFixed(4)),
      },
      measurement: {
        Temp_C: tempC,
        Catalyseur: catalyst ? "Oui" : "Non",
        Ordre: order,
        t_demi_s: Number(tHalf.toFixed(2)),
        v0: Number(v0.toFixed(4)),
      },
      point: { x: tempC, y: Number(tHalf.toFixed(2)) },
      xLabel: "Température (°C)",
      yLabel: "Temps t₁/₂ (s)",
    });

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const pad = { l: 48, r: 20, t: 28, b: 36 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const toX = (t) => pad.l + (t / tMax) * pw;
    const toY = (c) => pad.t + ph - (c / Math.max(0.2, c0 * 1.1)) * ph;

    // Grid
    ctx.strokeStyle = "rgba(148,163,184,0.14)";
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (i / 4) * ph;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
    }

    // Half-life dashed markers
    if (tHalf <= tMax) {
      ctx.strokeStyle = "rgba(251,191,36,0.6)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.l, toY(c0 / 2));
      ctx.lineTo(toX(tHalf), toY(c0 / 2));
      ctx.lineTo(toX(tHalf), pad.t + ph);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.fillText(`t₁/₂ = ${tHalf.toFixed(1)} s`, toX(tHalf) + 5, toY(c0 / 2) - 6);
    }

    // [A](t) curve
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const tt = (i / 120) * tMax;
      if (i === 0) ctx.moveTo(toX(tt), toY(concAt(tt)));
      else ctx.lineTo(toX(tt), toY(concAt(tt)));
    }
    ctx.stroke();

    // [B](t) product curve
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const tt = (i / 120) * tMax;
      if (i === 0) ctx.moveTo(toX(tt), toY(c0 - concAt(tt)));
      else ctx.lineTo(toX(tt), toY(c0 - concAt(tt)));
    }
    ctx.stroke();

    // Live markers
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(toX(st.t), toY(cNow), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#10b981";
    ctx.beginPath();
    ctx.arc(toX(st.t), toY(pNow), 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.fillText(`— [A](t) Réactif (${cNow.toFixed(2)} mol/L)   — [B](t) Produit (${pNow.toFixed(2)} mol/L)`, pad.l, 18);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegControl
          value={order}
          onChange={setOrder}
          options={[
            { value: 1, label: "Ordre 1" },
            { value: 2, label: "Ordre 2" },
          ]}
        />
        <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" checked={catalyst} onChange={(e) => setCatalyst(e.target.checked)} className="accent-emerald-500" />
          Activer le catalyseur (abaisse E_a)
        </label>
      </div>
      <SimCanvas draw={draw} playing={playing} speed={speed} height={320} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Constante k" value={k.toFixed(4)} accent="text-sky-500" />
        <StatTile label="Temps de demi-réaction t₁/₂" value={`${tHalf.toFixed(2)} s`} accent="text-amber-500" />
        <StatTile label="Vitesse initiale v₀" value={`${v0.toFixed(4)} mol/L·s`} accent="text-emerald-500" />
        <StatTile label="Énergie d'activation E_a" value={`${ea / 1000} kJ/mol`} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Température T" value={tempC} min={10} max={80} step={1} unit="°C" onChange={setTempC} />
        <SliderField label="Concentration initiale [A]₀" value={c0} min={0.1} max={1.5} step={0.05} unit="mol/L" onChange={setC0} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. ÉQUILIBRE CHIMIQUE & PRINCIPE DE LE CHATELIER (N₂ + 3H₂ ⇌ 2NH₃, ΔH < 0)
 * ============================================================================ */
export function ChemicalEquilibriumSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [tempC, setTempC] = useState(() => Number(initialParams.temp_c ?? 400));
  const [pressure, setPressure] = useState(() => Number(initialParams.pressure_atm ?? 20));
  const [n2Init, setN2Init] = useState(() => Number(initialParams.n2_conc ?? 1.0));
  const [h2Init, setH2Init] = useState(() => Number(initialParams.h2_conc ?? 3.0));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setTempC(Number(initialParams.temp_c ?? 400));
    setPressure(Number(initialParams.pressure_atm ?? 20));
    setN2Init(Number(initialParams.n2_conc ?? 1.0));
    setH2Init(Number(initialParams.h2_conc ?? 3.0));
  }, [resetSignal, initialParams]);

  // Van 't Hoff approximation for Haber-Bosch equilibrium yield
  const kEq = Math.exp(10.5 - 0.021 * tempC);
  // Solve equilibrium extent x numerically via bisection
  const xMax = Math.min(n2Init, h2Init / 3);
  const { xEq, nh3Eq, n2Eq, h2Eq, yieldPct } = useMemo(() => {
    let lo = 0;
    let hi = xMax * 0.999;
    for (let iter = 0; iter < 40; iter++) {
      const x = 0.5 * (lo + hi);
      const n2 = n2Init - x;
      const h2 = h2Init - 3 * x;
      const nh3 = 2 * x;
      const nTot = n2 + h2 + nh3;
      const pN2 = (n2 / nTot) * pressure;
      const pH2 = (h2 / nTot) * pressure;
      const pNH3 = (nh3 / nTot) * pressure;
      const qp = (pNH3 * pNH3) / Math.max(1e-9, pN2 * pH2 * pH2 * pH2);
      if (qp < kEq) lo = x;
      else hi = x;
    }
    const x = 0.5 * (lo + hi);
    return {
      xEq: x,
      n2Eq: n2Init - x,
      h2Eq: h2Init - 3 * x,
      nh3Eq: 2 * x,
      yieldPct: xMax > 0 ? (x / xMax) * 100 : 0,
    };
  }, [n2Init, h2Init, xMax, pressure, kEq]);

  const shiftLabel =
    yieldPct > 55 ? "Sens direct favorisé (→ NH₃)" : yieldPct < 25 ? "Sens inverse favorisé (← N₂ + 3H₂)" : "Équilibre intermédiaire";

  useEffect(() => {
    telRef.current?.({
      variables: {
        "T (°C)": tempC,
        "Pression (atm)": pressure,
        "Rendement NH₃": `${yieldPct.toFixed(1)} %`,
        "K_p(T)": Number(kEq.toFixed(3)),
      },
      measurement: {
        Temp_C: tempC,
        P_atm: pressure,
        n_N2: Number(n2Eq.toFixed(2)),
        n_H2: Number(h2Eq.toFixed(2)),
        n_NH3: Number(nh3Eq.toFixed(2)),
        Rendement_pct: Number(yieldPct.toFixed(1)),
      },
      point: { x: pressure, y: Number(yieldPct.toFixed(1)) },
      xLabel: "Pression (atm)",
      yLabel: "Rendement NH₃ (%)",
    });
  }, [tempC, pressure, yieldPct, kEq, n2Eq, h2Eq, nh3Eq, xEq]);

  const draw = (ctx, w, h, _dt, elapsed) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Bar chart of equilibrium moles
    const bars = [
      { label: "N₂ (réactif)", val: n2Eq, color: "#38bdf8" },
      { label: "H₂ (réactif)", val: h2Eq, color: "#a855f7" },
      { label: "NH₃ (produit)", val: nh3Eq, color: "#10b981" },
    ];
    const maxV = Math.max(3.5, n2Init, h2Init, nh3Eq * 1.15);
    const barW = Math.min(110, (w - 140) / 3);
    const baseY = h - 55;
    const maxH = h - 125;

    bars.forEach((b, idx) => {
      const bx = 65 + idx * (barW + 45);
      const bh = (b.val / maxV) * maxH;
      ctx.fillStyle = b.color;
      ctx.fillRect(bx, baseY - bh, barW, bh);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 13px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${b.val.toFixed(2)} mol`, bx + barW / 2, baseY - bh - 10);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "12px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText(b.label, bx + barW / 2, baseY + 20);
    });

    // Dynamic equilibrium arrows at top
    ctx.textAlign = "left";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 13px ui-monospace, monospace";
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4);
    ctx.fillText("N₂(g) + 3 H₂(g)  ⇌  2 NH₃(g)    (ΔH = -92 kJ/mol, exothermique)", 16, 26);
    ctx.fillStyle = `rgba(52,211,153,${0.7 + 0.3 * pulse})`;
    ctx.fillText(`${shiftLabel}  •  Rendement = ${yieldPct.toFixed(1)} %`, 16, 48);
  };

  return (
    <div className="space-y-4">
      <SimCanvas draw={draw} playing={playing} speed={speed} height={310} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Rendement NH₃" value={`${yieldPct.toFixed(1)} %`} accent="text-emerald-500" />
        <StatTile label="Constante K_p(T)" value={kEq.toFixed(3)} accent="text-sky-500" />
        <StatTile label="Avancement x_éq" value={`${xEq.toFixed(2)} mol`} />
        <StatTile label="Sens favorisé" value={shiftLabel} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Température T" value={tempC} min={200} max={650} step={10} unit="°C" onChange={setTempC} />
        <SliderField label="Pression totale P" value={pressure} min={1} max={100} step={1} unit="atm" onChange={setPressure} />
        <SliderField label="Quantité initiale n(N₂)" value={n2Init} min={0.5} max={4.0} step={0.1} unit="mol" onChange={setN2Init} />
        <SliderField label="Quantité initiale n(H₂)" value={h2Init} min={0.5} max={6.0} step={0.1} unit="mol" onChange={setH2Init} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. PILE ÉLECTROCHIMIQUE (DANIELL) & OXYDORÉDUCTION
 * ============================================================================ */
export function DaniellCellSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [znConc, setZnConc] = useState(() => Number(initialParams.zn_conc ?? 1.0));
  const [cuConc, setCuConc] = useState(() => Number(initialParams.cu_conc ?? 1.0));
  const [loadOhm, setLoadOhm] = useState(() => Number(initialParams.load_ohm ?? 50));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setZnConc(Number(initialParams.zn_conc ?? 1.0));
    setCuConc(Number(initialParams.cu_conc ?? 1.0));
    setLoadOhm(Number(initialParams.load_ohm ?? 50));
  }, [resetSignal, initialParams]);

  // Nernst at 25°C: E = E0 - (0.0592/2) * log10([Zn2+]/[Cu2+])
  const e0 = 1.1;
  const emf = e0 - 0.0296 * Math.log10(Math.max(0.001, znConc) / Math.max(0.001, cuConc));
  const currentMa = (emf / loadOhm) * 1000;

  useEffect(() => {
    telRef.current?.({
      variables: {
        "f.é.m. E (V)": Number(emf.toFixed(3)),
        "Courant I (mA)": Number(currentMa.toFixed(1)),
        "[Zn²⁺] (mol/L)": Number(znConc.toFixed(2)),
        "[Cu²⁺] (mol/L)": Number(cuConc.toFixed(2)),
      },
      measurement: {
        Zn2_molL: Number(znConc.toFixed(2)),
        Cu2_molL: Number(cuConc.toFixed(2)),
        fem_V: Number(emf.toFixed(3)),
        Courant_mA: Number(currentMa.toFixed(1)),
      },
      point: { x: Number(cuConc.toFixed(2)), y: Number(emf.toFixed(3)) },
      xLabel: "[Cu²⁺] (mol/L)",
      yLabel: "f.é.m. E (V)",
    });
  }, [emf, currentMa, znConc, cuConc]);

  const draw = (ctx, w, h, _dt, elapsed) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const lx = w * 0.27;
    const rx = w * 0.73;
    const beakerY = h * 0.44;
    const bw = Math.min(160, w * 0.28);
    const bh = h * 0.44;

    // Left Beaker Zn2+ (colorless)
    ctx.fillStyle = "rgba(148,163,184,0.16)";
    ctx.fillRect(lx - bw / 2, beakerY + 24, bw, bh - 24);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.strokeRect(lx - bw / 2, beakerY, bw, bh);

    // Right Beaker Cu2+ (blue proportional to [Cu2+])
    const blueAlpha = Math.min(0.65, 0.12 + cuConc * 0.28);
    ctx.fillStyle = `rgba(14,165,233,${blueAlpha})`;
    ctx.fillRect(rx - bw / 2, beakerY + 24, bw, bh - 24);
    ctx.strokeStyle = "#94a3b8";
    ctx.strokeRect(rx - bw / 2, beakerY, bw, bh);

    // Electrodes: Zn (anode -) and Cu (cathode +)
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(lx - 18, beakerY - 26, 22, bh * 0.8);
    ctx.fillStyle = "#ea580c";
    ctx.fillRect(rx - 4, beakerY - 26, 22, bh * 0.8);

    // Salt bridge (U-tube)
    ctx.strokeStyle = "rgba(253,224,71,0.75)";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(lx + bw * 0.24, beakerY + 46);
    ctx.lineTo(lx + bw * 0.24, beakerY - 22);
    ctx.lineTo(rx - bw * 0.24, beakerY - 22);
    ctx.lineTo(rx - bw * 0.24, beakerY + 46);
    ctx.stroke();

    // External wire + Voltmeter
    const topY = 46;
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(lx - 7, beakerY - 26);
    ctx.lineTo(lx - 7, topY);
    ctx.lineTo(rx + 7, topY);
    ctx.lineTo(rx + 7, beakerY - 26);
    ctx.stroke();

    // Animated electrons moving left -> right (anode to cathode)
    const nE = 6;
    for (let i = 0; i < nE; i++) {
      const frac = ((elapsed * 0.35 + i / nE) % 1);
      const ex = (lx - 7) + frac * (rx + 7 - (lx - 7));
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(ex, topY, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Voltmeter badge
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w * 0.5, topY, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#34d399";
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`${emf.toFixed(2)}V`, w * 0.5, topY + 4);

    // Labels
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText("Anode (-) : Zn → Zn²⁺ + 2e⁻", lx, h - 12);
    ctx.fillText("Cathode (+) : Cu²⁺ + 2e⁻ → Cu", rx, h - 12);
    ctx.fillStyle = "#fde047";
    ctx.fillText("Pont salin (K⁺ / NO₃⁻)", w * 0.5, beakerY - 32);
    ctx.fillStyle = "#38bdf8";
    ctx.fillText("Sens des e⁻ →", w * 0.5, 16);
    ctx.textAlign = "left";
  };

  return (
    <div className="space-y-4">
      <SimCanvas draw={draw} playing={playing} speed={speed} height={330} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="f.é.m. E (Nernst)" value={`${emf.toFixed(3)} V`} accent="text-emerald-500" />
        <StatTile label="f.é.m. standard E°" value="1,100 V" />
        <StatTile label="Intensité I" value={`${currentMa.toFixed(1)} mA`} accent="text-sky-500" />
        <StatTile label="Puissance P" value={`${(emf * currentMa).toFixed(1)} mW`} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Concentration [Zn²⁺]" value={znConc} min={0.01} max={2.0} step={0.05} unit="mol/L" onChange={setZnConc} />
        <SliderField label="Concentration [Cu²⁺]" value={cuConc} min={0.01} max={2.0} step={0.05} unit="mol/L" onChange={setCuConc} />
        <SliderField label="Résistance externe R" value={loadOhm} min={10} max={200} step={5} unit="Ω" onChange={setLoadOhm} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. DISSOLUTION, DILUTION & CONCENTRATION MOLAIRE
 * ============================================================================ */
const SOLUTES = {
  CuSO4: { label: "Sulfate de cuivre (CuSO₄)", M: 159.6, rgb: "14,165,233" },
  KMnO4: { label: "Permanganate (KMnO₄)", M: 158.0, rgb: "168,85,247" },
  K2Cr2O7: { label: "Dichromate (K₂Cr₂O₇)", M: 294.2, rgb: "249,115,22" },
};

export function DilutionMolaritySim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [solute, setSolute] = useState(() => initialParams.solute ?? "CuSO4");
  const [massG, setMassG] = useState(() => Number(initialParams.mass_g ?? 4.0));
  const [volInit, setVolInit] = useState(() => Number(initialParams.vol_init_ml ?? 100));
  const [volAdd, setVolAdd] = useState(() => Number(initialParams.vol_add_ml ?? 100));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setMassG(Number(initialParams.mass_g ?? 4.0));
    setVolInit(Number(initialParams.vol_init_ml ?? 100));
    setVolAdd(Number(initialParams.vol_add_ml ?? 100));
  }, [resetSignal, initialParams]);

  const info = SOLUTES[solute] || SOLUTES.CuSO4;
  const moles = massG / info.M;
  const c1 = moles / (volInit / 1000);
  const vTot = volInit + volAdd;
  const c2 = moles / (vTot / 1000);
  const factor = vTot / volInit;

  useEffect(() => {
    telRef.current?.({
      variables: {
        "n (mmol)": Number((moles * 1000).toFixed(2)),
        "C₁ mère (mol/L)": Number(c1.toFixed(3)),
        "C₂ fille (mol/L)": Number(c2.toFixed(3)),
        "Facteur F": Number(factor.toFixed(2)),
      },
      measurement: {
        Solute: solute,
        Masse_g: massG,
        V_total_mL: vTot,
        C_fille_molL: Number(c2.toFixed(4)),
        Facteur_F: Number(factor.toFixed(2)),
      },
      point: { x: vTot, y: Number(c2.toFixed(4)) },
      xLabel: "Volume total (mL)",
      yLabel: "Concentration C₂ (mol/L)",
    });
  }, [solute, massG, moles, c1, c2, vTot, factor]);

  const draw = (ctx, w, h) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Draw mother flask (left) & diluted flask (right)
    const drawFlask = (cx, title, conc, vol, maxVol) => {
      const fw = 120;
      const fh = 160;
      const top = h * 0.25;
      const fillFrac = Math.min(1, vol / maxVol);
      const alpha = Math.min(0.92, 0.08 + conc * 1.6);

      ctx.fillStyle = `rgba(${info.rgb},${alpha})`;
      ctx.fillRect(cx - fw / 2, top + fh * (1 - fillFrac), fw, fh * fillFrac);

      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - fw / 2, top, fw, fh);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(title, cx, top - 14);
      ctx.font = "11px ui-monospace, monospace";
      ctx.fillText(`V = ${vol} mL`, cx, top + fh + 20);
      ctx.fillStyle = "#38bdf8";
      ctx.fillText(`C = ${conc.toFixed(3)} mol/L`, cx, top + fh + 38);
      ctx.textAlign = "left";
    };

    drawFlask(w * 0.28, "Solution mère (S₁)", c1, volInit, 500);
    drawArrow(ctx, w * 0.42, h * 0.5, w * 0.58, h * 0.5, "#34d399", 3, `+${volAdd} mL H₂O`);
    drawFlask(w * 0.74, "Solution diluée (S₂)", c2, vTot, 1000);
  };

  return (
    <div className="space-y-4">
      <SegControl
        value={solute}
        onChange={setSolute}
        options={Object.entries(SOLUTES).map(([k, v]) => ({ value: k, label: v.label }))}
      />
      <SimCanvas draw={draw} playing={playing} speed={speed} height={300} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Matière n = m/M" value={`${(moles * 1000).toFixed(1)} mmol`} />
        <StatTile label="Concentration mère C₁" value={`${c1.toFixed(3)} mol/L`} accent="text-sky-500" />
        <StatTile label="Concentration fille C₂" value={`${c2.toFixed(3)} mol/L`} accent="text-emerald-500" />
        <StatTile label="Facteur de dilution F" value={`× ${factor.toFixed(2)}`} accent="text-amber-500" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Masse pesée m" value={massG} min={0.5} max={15} step={0.5} unit="g" onChange={setMassG} />
        <SliderField label="Volume initial V₁" value={volInit} min={50} max={250} step={10} unit="mL" onChange={setVolInit} />
        <SliderField label="Eau ajoutée ΔV" value={volAdd} min={0} max={500} step={25} unit="mL" onChange={setVolAdd} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 8. SPECTROPHOTOMÉTRIE & LOI DE BEER-LAMBERT (A = ε·ℓ·C)
 * ============================================================================ */
function wavelengthToRgb(nm) {
  if (nm < 440) return "#8b5cf6";
  if (nm < 490) return "#3b82f6";
  if (nm < 520) return "#06b6d4";
  if (nm < 565) return "#22c55e";
  if (nm < 590) return "#eab308";
  if (nm < 625) return "#f97316";
  return "#ef4444";
}

export function BeerLambertSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [lambdaNm, setLambdaNm] = useState(() => Number(initialParams.wavelength_nm ?? 530));
  const [concMmol, setConcMmol] = useState(() => Number(initialParams.conc_mmol_l ?? 0.4));
  const [pathCm, setPathCm] = useState(() => Number(initialParams.path_cm ?? 1.0));
  const [species, setSpecies] = useState(() => initialParams.species ?? "KMnO4");
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setLambdaNm(Number(initialParams.wavelength_nm ?? 530));
    setConcMmol(Number(initialParams.conc_mmol_l ?? 0.4));
    setPathCm(Number(initialParams.path_cm ?? 1.0));
  }, [resetSignal, initialParams]);

  const peakNm = species === "KMnO4" ? 525 : species === "CuSO4" ? 650 : 445;
  const epsMax = species === "KMnO4" ? 2400 : species === "CuSO4" ? 1200 : 1800;
  const eps = epsMax * Math.exp(-Math.pow((lambdaNm - peakNm) / 55, 2));
  const absorbance = eps * pathCm * (concMmol * 1e-3);
  const transmittance = Math.pow(10, -absorbance) * 100;

  useEffect(() => {
    telRef.current?.({
      variables: {
        "λ (nm)": lambdaNm,
        "C (mmol/L)": Number(concMmol.toFixed(2)),
        "Absorbance A": Number(absorbance.toFixed(3)),
        "Transmittance T": `${transmittance.toFixed(1)} %`,
      },
      measurement: {
        Espece: species,
        Lambda_nm: lambdaNm,
        C_mmolL: Number(concMmol.toFixed(2)),
        Absorbance_A: Number(absorbance.toFixed(3)),
        Transmittance_pct: Number(transmittance.toFixed(1)),
      },
      point: { x: Number(concMmol.toFixed(2)), y: Number(absorbance.toFixed(3)) },
      xLabel: "C (mmol/L)",
      yLabel: "Absorbance A",
    });
  }, [species, lambdaNm, concMmol, absorbance, transmittance]);

  const draw = (ctx, w, h) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const beamCol = wavelengthToRgb(lambdaNm);
    const cy = h * 0.42;

    // Lamp -> Cuve -> Detector
    ctx.fillStyle = "#334155";
    ctx.fillRect(24, cy - 26, 62, 52);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText("Source", 34, cy + 4);

    // Incident beam I0
    ctx.fillStyle = beamCol;
    ctx.fillRect(86, cy - 8, w * 0.34 - 86, 16);

    // Cuvette
    const cuveX = w * 0.34;
    const cuveW = Math.min(130, 52 * pathCm);
    const solColor = species === "KMnO4" ? "168,85,247" : species === "CuSO4" ? "14,165,233" : "245,158,11";
    ctx.fillStyle = `rgba(${solColor},${Math.min(0.85, 0.1 + concMmol * 0.7)})`;
    ctx.fillRect(cuveX, cy - 52, cuveW, 104);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.strokeRect(cuveX, cy - 52, cuveW, 104);

    // Transmitted beam I (attenuated)
    ctx.save();
    ctx.globalAlpha = Math.max(0.08, transmittance / 100);
    ctx.fillStyle = beamCol;
    ctx.fillRect(cuveX + cuveW, cy - 8, w - 108 - (cuveX + cuveW), 16);
    ctx.restore();

    // Detector
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2;
    ctx.fillRect(w - 108, cy - 30, 86, 60);
    ctx.strokeRect(w - 108, cy - 30, 86, 60);
    ctx.fillStyle = "#34d399";
    ctx.font = "bold 13px ui-monospace, monospace";
    ctx.fillText(`A=${absorbance.toFixed(2)}`, w - 100, cy - 2);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillText(`T=${transmittance.toFixed(0)}%`, w - 98, cy + 18);

    // Mini absorption spectrum at bottom
    const sy = h - 78;
    const sh = 52;
    ctx.strokeStyle = "rgba(148,163,184,0.35)";
    ctx.strokeRect(24, sy, w - 48, sh);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const nm = 400 + i * 3;
      const a = Math.exp(-Math.pow((nm - peakNm) / 55, 2));
      const px = 24 + (i / 100) * (w - 48);
      const py = sy + sh - a * (sh - 8) - 4;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Current lambda cursor
    const lx = 24 + ((lambdaNm - 400) / 300) * (w - 48);
    ctx.strokeStyle = beamCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, sy);
    ctx.lineTo(lx, sy + sh);
    ctx.stroke();
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillText(`Spectre d'absorption (λ_max = ${peakNm} nm) • λ sélectionné = ${lambdaNm} nm`, 28, sy - 6);
  };

  return (
    <div className="space-y-4">
      <SegControl
        value={species}
        onChange={setSpecies}
        options={[
          { value: "KMnO4", label: "KMnO₄ (violet, λ_max 525 nm)" },
          { value: "CuSO4", label: "CuSO₄ (bleu, λ_max 650 nm)" },
          { value: "K2Cr2O7", label: "K₂Cr₂O₇ (orange, λ_max 445 nm)" },
        ]}
      />
      <SimCanvas draw={draw} playing={playing} speed={speed} height={310} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Absorbance A" value={absorbance.toFixed(3)} accent="text-emerald-500" />
        <StatTile label="Transmittance T" value={`${transmittance.toFixed(1)} %`} accent="text-sky-500" />
        <StatTile label="Coeff. ε(λ)" value={`${Math.round(eps)} L/mol·cm`} />
        <StatTile label="Longueur d'onde λ" value={`${lambdaNm} nm`} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Longueur d'onde λ" value={lambdaNm} min={400} max={700} step={5} unit="nm" onChange={setLambdaNm} />
        <SliderField label="Concentration C" value={concMmol} min={0.05} max={1.2} step={0.05} unit="mmol/L" onChange={setConcMmol} />
        <SliderField label="Largeur de cuve ℓ" value={pathCm} min={0.5} max={2.5} step={0.1} unit="cm" onChange={setPathCm} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 9. ÉQUILIBRAGE D'ÉQUATIONS CHIMIQUES & STŒCHIOMÉTRIE (Tableau d'avancement)
 * ============================================================================ */
const REACTIONS = {
  water: { eq: "2 H₂ + O₂ → 2 H₂O", r1: "H₂", a: 2, r2: "O₂", b: 1, p1: "H₂O", c: 2 },
  ammonia: { eq: "N₂ + 3 H₂ → 2 NH₃", r1: "N₂", a: 1, r2: "H₂", b: 3, p1: "NH₃", c: 2 },
  methane: { eq: "CH₄ + 2 O₂ → CO₂ + 2 H₂O", r1: "CH₄", a: 1, r2: "O₂", b: 2, p1: "CO₂ + 2H₂O", c: 1 },
};

export function StoichiometrySim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [rxnKey, setRxnKey] = useState(() => initialParams.reaction ?? "water");
  const [n1, setN1] = useState(() => Number(initialParams.n_r1 ?? 4.0));
  const [n2, setN2] = useState(() => Number(initialParams.n_r2 ?? 3.0));
  const [xFrac, setXFrac] = useState(1.0);
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setN1(Number(initialParams.n_r1 ?? 4.0));
    setN2(Number(initialParams.n_r2 ?? 3.0));
    setXFrac(1.0);
  }, [resetSignal, initialParams]);

  const rxn = REACTIONS[rxnKey] || REACTIONS.water;
  const xMax1 = n1 / rxn.a;
  const xMax2 = n2 / rxn.b;
  const xMax = Math.min(xMax1, xMax2);
  const x = xFrac * xMax;
  const rem1 = Math.max(0, n1 - rxn.a * x);
  const rem2 = Math.max(0, n2 - rxn.b * x);
  const prod = rxn.c * x;
  const limiting =
    Math.abs(xMax1 - xMax2) < 1e-4 ? "Mélange stœchiométrique !" : xMax1 < xMax2 ? rxn.r1 : rxn.r2;

  useEffect(() => {
    telRef.current?.({
      variables: {
        "x_max (mol)": Number(xMax.toFixed(2)),
        "Avancement x (mol)": Number(x.toFixed(2)),
        "Réactif limitant": limiting,
        "Produit formé (mol)": Number(prod.toFixed(2)),
      },
      measurement: {
        Equation: rxn.eq,
        n1_init: n1,
        n2_init: n2,
        x_max: Number(xMax.toFixed(2)),
        Limitant: limiting,
        Produit_mol: Number(prod.toFixed(2)),
      },
      point: { x: Number(x.toFixed(2)), y: Number(prod.toFixed(2)) },
      xLabel: "Avancement x (mol)",
      yLabel: "Produit formé (mol)",
    });
  }, [rxn.eq, n1, n2, xMax, x, limiting, prod]);

  const draw = (ctx, w, h) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 14px ui-monospace, monospace";
    ctx.fillText(`Équation équilibrée :  ${rxn.eq}`, 16, 28);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(`Réactif limitant : ${limiting}   |   x_max = ${xMax.toFixed(2)} mol`, 16, 50);

    const cols = [
      { label: rxn.r1, val: rem1, init: n1, color: "#38bdf8" },
      { label: rxn.r2, val: rem2, init: n2, color: "#a855f7" },
      { label: rxn.p1, val: prod, init: rxn.c * xMax, color: "#10b981" },
    ];
    const maxV = Math.max(4, n1, n2, rxn.c * xMax);
    const bw = Math.min(110, (w - 140) / 3);
    const baseY = h - 50;
    const maxH = h - 135;

    cols.forEach((c, i) => {
      const bx = 65 + i * (bw + 45);
      const bh = (c.val / maxV) * maxH;
      ctx.fillStyle = c.color;
      ctx.fillRect(bx, baseY - bh, bw, bh);
      ctx.textAlign = "center";
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.fillText(`${c.val.toFixed(2)} mol`, bx + bw / 2, baseY - bh - 8);
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText(c.label, bx + bw / 2, baseY + 20);
      ctx.textAlign = "left";
    });
  };

  return (
    <div className="space-y-4">
      <SegControl
        value={rxnKey}
        onChange={setRxnKey}
        options={Object.entries(REACTIONS).map(([k, v]) => ({ value: k, label: v.eq }))}
      />
      <SimCanvas draw={draw} playing={playing} speed={speed} height={290} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Avancement x_max" value={`${xMax.toFixed(2)} mol`} accent="text-amber-500" />
        <StatTile label="Réactif limitant" value={limiting} accent="text-rose-500" />
        <StatTile label={`Reste ${rxn.r1} / ${rxn.r2}`} value={`${rem1.toFixed(1)} / ${rem2.toFixed(1)} mol`} />
        <StatTile label={`Formé (${rxn.p1})`} value={`${prod.toFixed(2)} mol`} accent="text-emerald-500" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label={`Quantité initiale n(${rxn.r1})`} value={n1} min={0.5} max={10} step={0.5} unit="mol" onChange={setN1} />
        <SliderField label={`Quantité initiale n(${rxn.r2})`} value={n2} min={0.5} max={10} step={0.5} unit="mol" onChange={setN2} />
        <SliderField label="Avancement relatif x / x_max" value={Math.round(xFrac * 100)} min={0} max={100} step={5} unit="%" onChange={(v) => setXFrac(v / 100)} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 10. CHANGEMENTS D'ÉTAT & COURBE DE CHAUFFAGE DE L'EAU (-30°C → 140°C)
 * ============================================================================ */
export function PhaseChangesSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [massG, setMassG] = useState(() => Number(initialParams.mass_g ?? 100));
  const [powerW, setPowerW] = useState(() => Number(initialParams.power_w ?? 400));

  const stateRef = useRef({ energyKJ: 0 });
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    stateRef.current = { energyKJ: 0 };
  }, [massG, powerW, resetSignal]);

  // Thermodynamic thresholds (kJ) for massG of water starting at -30°C
  const q1 = (massG * 2.1 * 30) / 1000; // ice -30 -> 0
  const q2 = q1 + (massG * 334) / 1000; // fusion 0°C
  const q3 = q2 + (massG * 4.184 * 100) / 1000; // liquid 0 -> 100
  const q4 = q3 + (massG * 2260) / 1000; // vaporization 100°C
  const q5 = q4 + (massG * 2.0 * 40) / 1000; // steam 100 -> 140

  const tempAndState = (q) => {
    if (q < q1) return { T: -30 + (q / q1) * 30, phase: "Solide (Glace)" };
    if (q < q2) return { T: 0, phase: "Fusion (Glace + Eau)" };
    if (q < q3) return { T: ((q - q2) / (q3 - q2)) * 100, phase: "Liquide (Eau)" };
    if (q < q4) return { T: 100, phase: "Vaporisation (Eau + Vapeur)" };
    return { T: 100 + ((q - q4) / Math.max(0.01, q5 - q4)) * 40, phase: "Gaz (Vapeur d'eau)" };
  };

  const draw = (ctx, w, h, dt, elapsed) => {
    const st = stateRef.current;
    if (dt > 0) {
      // Accelerated time (1s real = 35s heating)
      st.energyKJ = Math.min(q5, st.energyKJ + (powerW * dt * 35) / 1000);
    }
    const { T, phase } = tempAndState(st.energyKJ);
    const timeSec = (st.energyKJ * 1000) / powerW;

    telRef.current?.({
      variables: {
        "Temps (s)": Math.round(timeSec),
        "Énergie Q (kJ)": Number(st.energyKJ.toFixed(1)),
        "Température (°C)": Number(T.toFixed(1)),
        "État": phase,
      },
      measurement: {
        Temps_s: Math.round(timeSec),
        Energie_kJ: Number(st.energyKJ.toFixed(1)),
        Temp_C: Number(T.toFixed(1)),
        Etat: phase,
      },
      point: { x: Math.round(timeSec), y: Number(T.toFixed(1)) },
      xLabel: "Temps de chauffage (s)",
      yLabel: "Température (°C)",
    });

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Left: Molecular agitation chamber (34%)
    const boxW = Math.min(200, w * 0.32);
    const bx = 18;
    const by = 44;
    const bh = h - 76;
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, boxW, bh);

    const cols = 4;
    const rows = 4;
    for (let i = 0; i < cols * rows; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      let px;
      let py;
      if (T <= 0 && st.energyKJ < q2) {
        // Crystalline lattice vibrating
        const vib = st.energyKJ < q1 ? 2 : 5;
        px = bx + 28 + col * ((boxW - 56) / 3) + Math.sin(elapsed * 12 + i) * vib;
        py = by + bh - 26 - row * 28 + Math.cos(elapsed * 14 + i * 2) * vib;
      } else if (st.energyKJ < q4) {
        // Liquid flowing near bottom
        px = bx + 18 + ((col * 37 + Math.sin(elapsed * 3 + i) * 18 + boxW) % (boxW - 36));
        py = by + bh - 18 - ((row * 24 + Math.cos(elapsed * 4 + i * 1.7) * 10 + 100) % (bh * 0.58));
      } else {
        // Gas filling entire volume
        px = bx + 14 + Math.abs(Math.sin(elapsed * 2.2 + i * 1.3)) * (boxW - 28);
        py = by + 14 + Math.abs(Math.cos(elapsed * 2.6 + i * 1.9)) * (bh - 28);
      }
      ctx.fillStyle = T <= 0 ? "#93c5fd" : T < 100 ? "#38bdf8" : "#f97316";
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(phase, bx, 32);

    // Right: Heating curve T = f(Q)
    const gx = bx + boxW + 28;
    const gw = w - gx - 20;
    const gy = 30;
    const gh = h - 68;
    const toX = (q) => gx + (q / q5) * gw;
    const toY = (temp) => gy + gh - ((temp + 35) / 185) * gh;

    ctx.strokeStyle = "rgba(148,163,184,0.2)";
    [0, 100].forEach((refT) => {
      ctx.beginPath();
      ctx.moveTo(gx, toY(refT));
      ctx.lineTo(gx + gw, toY(refT));
      ctx.stroke();
      ctx.fillStyle = "#94a3b8";
      ctx.font = "10px ui-monospace, monospace";
      ctx.fillText(`${refT}°C`, gx - 30, toY(refT) + 4);
    });

    // Reference full profile
    ctx.strokeStyle = "rgba(56,189,248,0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(-30));
    ctx.lineTo(toX(q1), toY(0));
    ctx.lineTo(toX(q2), toY(0));
    ctx.lineTo(toX(q3), toY(100));
    ctx.lineTo(toX(q4), toY(100));
    ctx.lineTo(toX(q5), toY(140));
    ctx.stroke();

    // Live traced segment
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const qq = (i / 80) * st.energyKJ;
      const tt = tempAndState(qq).T;
      if (i === 0) ctx.moveTo(toX(qq), toY(tt));
      else ctx.lineTo(toX(qq), toY(tt));
    }
    ctx.stroke();

    ctx.fillStyle = "#fb923c";
    ctx.beginPath();
    ctx.arc(toX(st.energyKJ), toY(T), 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.fillText(`T = ${T.toFixed(1)} °C   |   Q = ${st.energyKJ.toFixed(1)} kJ`, gx, h - 14);
  };

  return (
    <div className="space-y-4">
      <SimCanvas draw={draw} playing={playing} speed={speed} height={320} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Masse d'eau m" value={massG} min={50} max={300} step={25} unit="g" onChange={setMassG} />
        <SliderField label="Puissance de chauffage P" value={powerW} min={100} max={1000} step={50} unit="W" onChange={setPowerW} />
      </div>
    </div>
  );
}
