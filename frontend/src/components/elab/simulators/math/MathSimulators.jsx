import React, { useEffect, useMemo, useRef, useState } from "react";
import { SimCanvas, SliderField, StatTile, SegControl, drawAxes, drawArrow } from "../SimControls";
import FunctionCalculusSim from "../FunctionCalculusSim";

/* ============================================================================
 * 2. INTÉGRALES & SOMMES DE RIEMANN (Dedicated preset wrapper)
 * ============================================================================ */
export function RiemannIntegralSim({ initialParams = {}, ...props }) {
  const merged = useMemo(
    () => ({
      expression: "0.25*x^2 + 1",
      a: 0,
      b: 4,
      n: 8,
      show_derivative: false,
      show_integral: true,
      ...initialParams,
    }),
    [initialParams]
  );
  return <FunctionCalculusSim initialParams={merged} {...props} />;
}

/* ============================================================================
 * 4. NOMBRES COMPLEXES & TRANSFORMATIONS (Plan d'Argand)
 * ============================================================================ */
export function ComplexNumbersSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [re, setRe] = useState(() => Number(initialParams.re ?? 2.0));
  const [im, setIm] = useState(() => Number(initialParams.im ?? 1.5));
  const [transform, setTransform] = useState(() => initialParams.transform_type ?? "rotation");
  const [rotDeg, setRotDeg] = useState(() => Number(initialParams.rot_deg ?? 45));
  const [scale, setScale] = useState(() => Number(initialParams.scale ?? 1.2));
  const [tx, setTx] = useState(() => Number(initialParams.tx ?? 1.0));
  const [ty, setTy] = useState(() => Number(initialParams.ty ?? -0.5));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setRe(Number(initialParams.re ?? 2.0));
    setIm(Number(initialParams.im ?? 1.5));
    setRotDeg(Number(initialParams.rot_deg ?? 45));
    setScale(Number(initialParams.scale ?? 1.2));
  }, [resetSignal, initialParams]);

  const mod = Math.hypot(re, im);
  const argDeg = (Math.atan2(im, re) * 180) / Math.PI;
  const rad = (rotDeg * Math.PI) / 180;

  let re2 = re;
  let im2 = im;
  if (transform === "rotation") {
    re2 = re * Math.cos(rad) - im * Math.sin(rad);
    im2 = re * Math.sin(rad) + im * Math.cos(rad);
  } else if (transform === "homothety") {
    re2 = re * scale;
    im2 = im * scale;
  } else if (transform === "translation") {
    re2 = re + tx;
    im2 = im + ty;
  } else if (transform === "conjugate") {
    re2 = re;
    im2 = -im;
  }

  const mod2 = Math.hypot(re2, im2);
  const arg2Deg = (Math.atan2(im2, re2) * 180) / Math.PI;

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Re(z)": Number(re.toFixed(2)),
        "Im(z)": Number(im.toFixed(2)),
        "|z|": Number(mod.toFixed(2)),
        "arg(z) (°)": Number(argDeg.toFixed(1)),
        "|z'|": Number(mod2.toFixed(2)),
      },
      measurement: {
        Re_z: Number(re.toFixed(2)),
        Im_z: Number(im.toFixed(2)),
        Module: Number(mod.toFixed(2)),
        Arg_deg: Number(argDeg.toFixed(1)),
        Re_z_prime: Number(re2.toFixed(2)),
        Im_z_prime: Number(im2.toFixed(2)),
      },
      point: { x: Number(re2.toFixed(2)), y: Number(im2.toFixed(2)) },
      xLabel: "Re(z')",
      yLabel: "Im(z')",
    });
  }, [re, im, re2, im2, mod, argDeg, mod2]);

  const draw = (ctx, w, h, _dt, elapsed) => {
    const { toX, toY } = drawAxes(ctx, w, h, -6, 6, -5, 5, { xLabel: "Re", yLabel: "Im" });
    const ox = toX(0);
    const oy = toY(0);

    // Module circle for z
    const rx = Math.abs(toX(mod) - ox);
    const ry = Math.abs(toY(mod) - oy);
    ctx.strokeStyle = "rgba(56,189,248,0.22)";
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(ox, oy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rotation arc
    if (transform === "rotation") {
      const a0 = -Math.atan2(im, re);
      const a1 = -Math.atan2(im2, re2);
      ctx.strokeStyle = "rgba(251,191,36,0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oy, Math.min(46, rx * 0.45), a0, a1, rotDeg > 0);
      ctx.stroke();
    }

    // Animated pulse on transformed vector
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3);
    drawArrow(ctx, ox, oy, toX(re), toY(im), "#38bdf8", 3, `z = ${re.toFixed(1)}${im >= 0 ? "+" : ""}${im.toFixed(1)}i`);
    drawArrow(
      ctx,
      ox,
      oy,
      toX(re2),
      toY(im2),
      `rgba(168,85,247,${0.8 + 0.2 * pulse})`,
      3,
      `z' = ${re2.toFixed(1)}${im2 >= 0 ? "+" : ""}${im2.toFixed(1)}i`
    );

    // Projections of z
    ctx.strokeStyle = "rgba(56,189,248,0.35)";
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(toX(re), toY(im));
    ctx.lineTo(toX(re), oy);
    ctx.moveTo(toX(re), toY(im));
    ctx.lineTo(ox, toY(im));
    ctx.stroke();
    ctx.setLineDash([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegControl
          value={transform}
          onChange={setTransform}
          options={[
            { value: "rotation", label: "Rotation" },
            { value: "homothety", label: "Homothétie" },
            { value: "translation", label: "Translation" },
            { value: "conjugate", label: "Conjugué" },
          ]}
        />
        <span className="text-xs font-mono text-muted-foreground">
          z = {mod.toFixed(2)}·e^(i·{argDeg.toFixed(0)}°) → z&apos; = {mod2.toFixed(2)}·e^(i·{arg2Deg.toFixed(0)}°)
        </span>
      </div>

      <SimCanvas draw={draw} playing={playing} speed={speed} height={350} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Module |z|" value={mod.toFixed(2)} accent="text-sky-500" />
        <StatTile label="Argument θ" value={`${argDeg.toFixed(1)}°`} accent="text-sky-500" />
        <StatTile label="Module |z'|" value={mod2.toFixed(2)} accent="text-violet-500" />
        <StatTile label="Argument θ'" value={`${arg2Deg.toFixed(1)}°`} accent="text-violet-500" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Partie réelle Re(z)" value={re} min={-4} max={4} step={0.1} onChange={setRe} />
        <SliderField label="Partie imaginaire Im(z)" value={im} min={-4} max={4} step={0.1} onChange={setIm} />
        {transform === "rotation" && (
          <SliderField label="Angle de rotation α" value={rotDeg} min={-180} max={180} step={5} unit="°" onChange={setRotDeg} />
        )}
        {transform === "homothety" && (
          <SliderField label="Rapport k" value={scale} min={-2} max={2.5} step={0.1} onChange={setScale} />
        )}
        {transform === "translation" && (
          <>
            <SliderField label="Translation Re(b)" value={tx} min={-3} max={3} step={0.2} onChange={setTx} />
            <SliderField label="Translation Im(b)" value={ty} min={-3} max={3} step={0.2} onChange={setTy} />
          </>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. SUITES NUMÉRIQUES & CONVERGENCE (Toile d'araignée / Escalier / Escargot)
 * ============================================================================ */
export function NumericalSequencesSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [preset, setPreset] = useState(() => initialParams.preset ?? "affine");
  const [u0, setU0] = useState(() => Number(initialParams.u0 ?? 0.5));
  const [param, setParam] = useState(() => Number(initialParams.param ?? 0.65));
  const [steps, setSteps] = useState(() => Number(initialParams.steps ?? 14));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setU0(Number(initialParams.u0 ?? 0.5));
    setParam(Number(initialParams.param ?? 0.65));
    setSteps(Number(initialParams.steps ?? 14));
  }, [resetSignal, initialParams]);

  const f = useMemo(() => {
    if (preset === "affine") return (x) => param * x + 1;
    if (preset === "logistic") return (x) => param * x * (1 - x);
    if (preset === "sqrt") return (x) => Math.sqrt(Math.max(0, param * x + 1));
    return (x) => Math.cos(param * x);
  }, [preset, param]);

  const terms = useMemo(() => {
    const arr = [u0];
    let cur = u0;
    for (let i = 0; i < steps; i++) {
      cur = f(cur);
      if (!Number.isFinite(cur) || Math.abs(cur) > 50) break;
      arr.push(cur);
    }
    return arr;
  }, [u0, steps, f]);

  const last = terms[terms.length - 1];
  const prev = terms[terms.length - 2] ?? last;
  const delta = Math.abs(last - prev);
  const status = delta < 0.02 ? "Convergente" : Math.abs(last) > 12 ? "Divergente" : "Oscillante";

  useEffect(() => {
    telRef.current?.({
      variables: {
        "u₀": Number(u0.toFixed(2)),
        "Paramètre": Number(param.toFixed(2)),
        "uₙ": Number(last.toFixed(4)),
        "|uₙ - uₙ₋₁|": Number(delta.toFixed(4)),
      },
      measurement: {
        n: terms.length - 1,
        u0: Number(u0.toFixed(2)),
        Param: Number(param.toFixed(2)),
        u_n: Number(last.toFixed(4)),
        Statut: status,
      },
      point: { x: Number(param.toFixed(2)), y: Number(last.toFixed(3)) },
      xLabel: "Paramètre",
      yLabel: "uₙ",
    });
  }, [u0, param, last, delta, terms.length, status]);

  const draw = (ctx, w, h, _dt, elapsed) => {
    const isLog = preset === "logistic";
    const xMin = isLog ? -0.1 : -2;
    const xMax = isLog ? 1.15 : 5;
    const yMin = isLog ? -0.1 : -2;
    const yMax = isLog ? 1.15 : 5;

    const { toX, toY } = drawAxes(ctx, w, h, xMin, xMax, yMin, yMax, { xLabel: "uₙ", yLabel: "uₙ₊₁" });

    // y = x diagonal
    ctx.strokeStyle = "rgba(148,163,184,0.55)";
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(toX(xMin), toY(xMin));
    ctx.lineTo(toX(xMax), toY(xMax));
    ctx.stroke();
    ctx.setLineDash([]);

    // Curve y = f(x)
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= 240; i++) {
      const x = xMin + (i / 240) * (xMax - xMin);
      const y = f(x);
      if (!Number.isFinite(y) || y < yMin - 2 || y > yMax + 2) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(toX(x), toY(y));
        started = true;
      } else {
        ctx.lineTo(toX(x), toY(y));
      }
    }
    ctx.stroke();

    // Animated cobweb path
    const visibleSteps = playing ? Math.min(terms.length - 1, Math.floor(elapsed * 2.5) % (terms.length + 3) + 1) : terms.length - 1;
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(toX(terms[0]), toY(0));
    for (let i = 0; i < visibleSteps && i < terms.length - 1; i++) {
      const a = terms[i];
      const b = terms[i + 1];
      ctx.lineTo(toX(a), toY(b));
      ctx.lineTo(toX(b), toY(b));
    }
    ctx.stroke();

    // Terminal point
    ctx.fillStyle = "#10b981";
    ctx.beginPath();
    ctx.arc(toX(last), toY(last), 5, 0, Math.PI * 2);
    ctx.fill();
  };

  const paramBounds = preset === "logistic" ? { min: 0.5, max: 3.95, step: 0.05 } : { min: -1.1, max: 1.3, step: 0.05 };

  return (
    <div className="space-y-4">
      <SegControl
        value={preset}
        onChange={(v) => {
          setPreset(v);
          if (v === "logistic") {
            setU0(0.25);
            setParam(2.8);
          } else if (v === "affine") {
            setU0(0.5);
            setParam(0.65);
          } else if (v === "sqrt") {
            setU0(0.2);
            setParam(1.0);
          } else {
            setU0(0.3);
            setParam(1.0);
          }
        }}
        options={[
          { value: "affine", label: "a·uₙ + 1" },
          { value: "logistic", label: "r·uₙ(1 - uₙ)" },
          { value: "sqrt", label: "√(a·uₙ + 1)" },
          { value: "cos", label: "cos(a·uₙ)" },
        ]}
      />

      <SimCanvas draw={draw} playing={playing} speed={speed} height={350} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Terme initial u₀" value={u0.toFixed(2)} />
        <StatTile label={`Terme u_${terms.length - 1}`} value={last.toFixed(4)} accent="text-emerald-500" />
        <StatTile label="Écart |uₙ - uₙ₋₁|" value={delta.toFixed(4)} />
        <StatTile label="Comportement" value={status} accent={status === "Convergente" ? "text-emerald-500" : "text-amber-500"} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Premier terme u₀" value={u0} min={preset === "logistic" ? 0.05 : -1} max={preset === "logistic" ? 0.95 : 4.5} step={0.05} onChange={setU0} />
        <SliderField label="Paramètre (a ou r)" value={param} min={paramBounds.min} max={paramBounds.max} step={paramBounds.step} onChange={setParam} />
        <SliderField label="Nombre d'itérations n" value={steps} min={3} max={30} step={1} onChange={setSteps} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. PROBABILITÉS & LOI NORMALE / BINOMIALE
 * ============================================================================ */
function logFact(n) {
  let s = 0;
  for (let i = 2; i <= n; i++) s += Math.log(i);
  return s;
}
function binomPmf(n, p, k) {
  if (k < 0 || k > n) return 0;
  if (p <= 0) return k === 0 ? 1 : 0;
  if (p >= 1) return k === n ? 1 : 0;
  return Math.exp(logFact(n) - logFact(k) - logFact(n - k) + k * Math.log(p) + (n - k) * Math.log(1 - p));
}
function normalPdf(x, mu, sigma) {
  if (sigma <= 0) return 0;
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

export function ProbabilityDistributionsSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [n, setN] = useState(() => Number(initialParams.n ?? 25));
  const [p, setP] = useState(() => Number(initialParams.p ?? 0.5));
  const [kMin, setKMin] = useState(() => Number(initialParams.k_min ?? 10));
  const [kMax, setKMax] = useState(() => Number(initialParams.k_max ?? 15));
  const [showNormal, setShowNormal] = useState(true);
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setN(Number(initialParams.n ?? 25));
    setP(Number(initialParams.p ?? 0.5));
    setKMin(Number(initialParams.k_min ?? 10));
    setKMax(Number(initialParams.k_max ?? 15));
  }, [resetSignal, initialParams]);

  const mu = n * p;
  const sigma = Math.sqrt(Math.max(0.01, n * p * (1 - p)));
  const lo = Math.min(kMin, kMax);
  const hi = Math.max(kMin, kMax);

  const probs = useMemo(() => {
    const arr = [];
    for (let k = 0; k <= n; k++) arr.push(binomPmf(n, p, k));
    return arr;
  }, [n, p]);

  const probInterval = useMemo(() => {
    let sum = 0;
    for (let k = Math.max(0, lo); k <= Math.min(n, hi); k++) sum += probs[k] || 0;
    return sum;
  }, [probs, lo, hi, n]);

  useEffect(() => {
    telRef.current?.({
      variables: {
        "n": n,
        "p": Number(p.toFixed(2)),
        "Espérance μ": Number(mu.toFixed(2)),
        "Écart-type σ": Number(sigma.toFixed(2)),
        "P(a ≤ X ≤ b)": `${(probInterval * 100).toFixed(1)} %`,
      },
      measurement: {
        n,
        p: Number(p.toFixed(2)),
        mu: Number(mu.toFixed(2)),
        sigma: Number(sigma.toFixed(2)),
        P_intervalle: Number(probInterval.toFixed(4)),
      },
      point: { x: Number(mu.toFixed(2)), y: Number(probInterval.toFixed(4)) },
      xLabel: "μ",
      yLabel: "P(a ≤ X ≤ b)",
    });
  }, [n, p, mu, sigma, probInterval]);

  const draw = (ctx, w, h) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const pad = { l: 42, r: 18, t: 24, b: 36 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const maxP = Math.max(0.05, ...probs, normalPdf(mu, mu, sigma)) * 1.15;

    const toX = (k) => pad.l + ((k + 0.5) / (n + 1)) * pw;
    const toY = (val) => pad.t + ph - (val / maxP) * ph;

    // Gridlines
    ctx.strokeStyle = "rgba(148,163,184,0.12)";
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (i / 4) * ph;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
    }

    // Bars
    const barW = Math.max(3, (pw / (n + 1)) * 0.72);
    for (let k = 0; k <= n; k++) {
      const val = probs[k];
      const inRange = k >= lo && k <= hi;
      const x = toX(k) - barW / 2;
      const y = toY(val);
      ctx.fillStyle = inRange ? "rgba(56,189,248,0.82)" : "rgba(100,116,139,0.42)";
      ctx.fillRect(x, y, barW, pad.t + ph - y);
    }

    // Normal overlay curve
    if (showNormal) {
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 200; i++) {
        const xVal = (i / 200) * n;
        const yVal = normalPdf(xVal, mu, sigma);
        const px = toX(xVal);
        const py = toY(yVal);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Mean line
    ctx.strokeStyle = "#10b981";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(toX(mu), pad.t);
    ctx.lineTo(toX(mu), pad.t + ph);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#10b981";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.fillText(`μ = ${mu.toFixed(1)}`, Math.min(w - 75, toX(mu) + 5), pad.t + 14);

    // Axis ticks
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px ui-monospace, monospace";
    const step = Math.max(1, Math.ceil(n / 10));
    for (let k = 0; k <= n; k += step) {
      ctx.fillText(String(k), toX(k) - 4, h - 12);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={showNormal}
            onChange={(e) => setShowNormal(e.target.checked)}
            className="accent-amber-500"
          />
          Superposer la densité Normale N(μ, σ²)
        </label>
        <span className="text-xs font-mono text-sky-500 font-semibold">
          P({lo} ≤ X ≤ {hi}) = {(probInterval * 100).toFixed(2)} %
        </span>
      </div>

      <SimCanvas draw={draw} playing={playing} speed={speed} height={340} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Espérance μ = np" value={mu.toFixed(2)} accent="text-emerald-500" />
        <StatTile label="Écart-type σ" value={sigma.toFixed(2)} accent="text-amber-500" />
        <StatTile label="Variance σ²" value={(sigma * sigma).toFixed(2)} />
        <StatTile label={`P(${lo} ≤ X ≤ ${hi})`} value={`${(probInterval * 100).toFixed(1)} %`} accent="text-sky-500" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Nombre d'épreuves n" value={n} min={5} max={60} step={1} onChange={(val) => { setN(val); setKMax((prev) => Math.min(prev, val)); }} />
        <SliderField label="Probabilité de succès p" value={p} min={0.05} max={0.95} step={0.01} onChange={setP} />
        <SliderField label="Borne inférieure a" value={kMin} min={0} max={n} step={1} onChange={setKMin} />
        <SliderField label="Borne supérieure b" value={kMax} min={0} max={n} step={1} onChange={setKMax} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. GÉOMÉTRIE VECTORIELLE 2D & PRODUIT SCALAIRE
 * ============================================================================ */
export function VectorsDotProductSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [ux, setUx] = useState(() => Number(initialParams.ux ?? 3.5));
  const [uy, setUy] = useState(() => Number(initialParams.uy ?? 1.5));
  const [vx, setVx] = useState(() => Number(initialParams.vx ?? 1.0));
  const [vy, setVy] = useState(() => Number(initialParams.vy ?? 3.0));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setUx(Number(initialParams.ux ?? 3.5));
    setUy(Number(initialParams.uy ?? 1.5));
    setVx(Number(initialParams.vx ?? 1.0));
    setVy(Number(initialParams.vy ?? 3.0));
  }, [resetSignal, initialParams]);

  const normU = Math.hypot(ux, uy);
  const normV = Math.hypot(vx, vy);
  const dot = ux * vx + uy * vy;
  const cosTheta = normU > 1e-6 && normV > 1e-6 ? Math.max(-1, Math.min(1, dot / (normU * normV))) : 0;
  const thetaDeg = (Math.acos(cosTheta) * 180) / Math.PI;
  const projScalar = normU > 1e-6 ? dot / normU : 0;
  const px = normU > 1e-6 ? (dot / (normU * normU)) * ux : 0;
  const py = normU > 1e-6 ? (dot / (normU * normU)) * uy : 0;

  useEffect(() => {
    telRef.current?.({
      variables: {
        "u⃗·v⃗": Number(dot.toFixed(2)),
        "Angle θ (°)": Number(thetaDeg.toFixed(1)),
        "||u⃗||": Number(normU.toFixed(2)),
        "||v⃗||": Number(normV.toFixed(2)),
        "Proj. orth.": Number(projScalar.toFixed(2)),
      },
      measurement: {
        u_dot_v: Number(dot.toFixed(2)),
        Angle_deg: Number(thetaDeg.toFixed(1)),
        Norme_u: Number(normU.toFixed(2)),
        Norme_v: Number(normV.toFixed(2)),
        Projection: Number(projScalar.toFixed(2)),
      },
      point: { x: Number(thetaDeg.toFixed(1)), y: Number(dot.toFixed(2)) },
      xLabel: "Angle θ (°)",
      yLabel: "u⃗·v⃗",
    });
  }, [dot, thetaDeg, normU, normV, projScalar]);

  const draw = (ctx, w, h) => {
    const { toX, toY } = drawAxes(ctx, w, h, -6, 6, -5, 5);
    const ox = toX(0);
    const oy = toY(0);

    // Projection dashed line
    ctx.strokeStyle = "rgba(251,191,36,0.7)";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(toX(vx), toY(vy));
    ctx.lineTo(toX(px), toY(py));
    ctx.stroke();
    ctx.setLineDash([]);

    // Projection segment
    drawArrow(ctx, ox, oy, toX(px), toY(py), "#f59e0b", 3.5, "proj");
    drawArrow(ctx, ox, oy, toX(ux), toY(uy), "#38bdf8", 3, `u⃗(${ux.toFixed(1)}, ${uy.toFixed(1)})`);
    drawArrow(ctx, ox, oy, toX(vx), toY(vy), "#a855f7", 3, `v⃗(${vx.toFixed(1)}, ${vy.toFixed(1)})`);

    // Orthogonality badge
    if (Math.abs(dot) < 0.15 && normU > 0.2 && normV > 0.2) {
      ctx.fillStyle = "rgba(16,185,129,0.2)";
      ctx.fillRect(14, 14, 185, 28);
      ctx.fillStyle = "#34d399";
      ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText("Vecteurs orthogonaux (u⃗ ⊥ v⃗)", 22, 32);
    }
  };

  return (
    <div className="space-y-4">
      <SimCanvas draw={draw} playing={playing} speed={speed} height={350} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Produit scalaire u⃗·v⃗" value={dot.toFixed(2)} accent={Math.abs(dot) < 0.15 ? "text-emerald-500" : "text-sky-500"} />
        <StatTile label="Angle θ" value={`${thetaDeg.toFixed(1)}°`} accent="text-violet-500" />
        <StatTile label="Normes ||u⃗|| / ||v⃗||" value={`${normU.toFixed(2)} / ${normV.toFixed(2)}`} />
        <StatTile label="Projection sur u⃗" value={projScalar.toFixed(2)} accent="text-amber-500" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Abscisse xᵤ" value={ux} min={-5} max={5} step={0.1} onChange={setUx} />
        <SliderField label="Ordonnée yᵤ" value={uy} min={-4} max={4} step={0.1} onChange={setUy} />
        <SliderField label="Abscisse xᵥ" value={vx} min={-5} max={5} step={0.1} onChange={setVx} />
        <SliderField label="Ordonnée yᵥ" value={vy} min={-4} max={4} step={0.1} onChange={setVy} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 8. RÉSOLUTION GRAPHIQUE DE SYSTÈMES LINÉAIRES
 * ============================================================================ */
export function LinearSystemsSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [a1, setA1] = useState(() => Number(initialParams.a1 ?? 1));
  const [b1, setB1] = useState(() => Number(initialParams.b1 ?? 1));
  const [c1, setC1] = useState(() => Number(initialParams.c1 ?? 4));
  const [a2, setA2] = useState(() => Number(initialParams.a2 ?? 2));
  const [b2, setB2] = useState(() => Number(initialParams.b2 ?? -1));
  const [c2, setC2] = useState(() => Number(initialParams.c2 ?? 2));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setA1(Number(initialParams.a1 ?? 1));
    setB1(Number(initialParams.b1 ?? 1));
    setC1(Number(initialParams.c1 ?? 4));
    setA2(Number(initialParams.a2 ?? 2));
    setB2(Number(initialParams.b2 ?? -1));
    setC2(Number(initialParams.c2 ?? 2));
  }, [resetSignal, initialParams]);

  const det = a1 * b2 - a2 * b1;
  const dx = c1 * b2 - c2 * b1;
  const dy = a1 * c2 - a2 * c1;
  const hasUnique = Math.abs(det) > 1e-6;
  const solX = hasUnique ? dx / det : null;
  const solY = hasUnique ? dy / det : null;
  const nature = hasUnique
    ? "Solution unique"
    : Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6
    ? "Infinité de solutions (confondues)"
    : "Aucune solution (parallèles)";

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Déterminant D": Number(det.toFixed(2)),
        "x": solX !== null ? Number(solX.toFixed(2)) : "—",
        "y": solY !== null ? Number(solY.toFixed(2)) : "—",
      },
      measurement: {
        D: Number(det.toFixed(2)),
        x: solX !== null ? Number(solX.toFixed(2)) : null,
        y: solY !== null ? Number(solY.toFixed(2)) : null,
        Nature: nature,
      },
      point: hasUnique ? { x: Number(solX.toFixed(2)), y: Number(solY.toFixed(2)) } : { x: 0, y: 0 },
      xLabel: "x",
      yLabel: "y",
    });
  }, [det, solX, solY, nature, hasUnique]);

  const draw = (ctx, w, h) => {
    const { toX, toY } = drawAxes(ctx, w, h, -8, 8, -6, 6);

    const drawLine = (a, b, c, color, label) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      if (Math.abs(b) > 1e-4) {
        const yL = (c - a * -8) / b;
        const yR = (c - a * 8) / b;
        ctx.moveTo(toX(-8), toY(yL));
        ctx.lineTo(toX(8), toY(yR));
      } else if (Math.abs(a) > 1e-4) {
        const xV = c / a;
        ctx.moveTo(toX(xV), toY(-6));
        ctx.lineTo(toX(xV), toY(6));
      }
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.fillText(label, 14, color === "#38bdf8" ? 22 : 40);
    };

    drawLine(a1, b1, c1, "#38bdf8", `(D₁) : ${a1}x + (${b1})y = ${c1}`);
    drawLine(a2, b2, c2, "#f472b6", `(D₂) : ${a2}x + (${b2})y = ${c2}`);

    if (hasUnique) {
      const px = toX(solX);
      const py = toY(solY);
      ctx.fillStyle = "#10b981";
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ecfdf5";
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.fillText(`S(${solX.toFixed(2)} ; ${solY.toFixed(2)})`, px + 10, py - 8);
    }
  };

  return (
    <div className="space-y-4">
      <SimCanvas draw={draw} playing={playing} speed={speed} height={340} />
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <StatTile label="Déterminant D" value={det.toFixed(2)} accent={hasUnique ? "text-emerald-500" : "text-amber-500"} />
        <StatTile label="Point d'intersection S" value={hasUnique ? `(${solX.toFixed(2)} ; ${solY.toFixed(2)})` : "Aucun / Infini"} accent="text-sky-500" />
        <StatTile label="Diagnostic" value={nature} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="a₁ (D₁)" value={a1} min={-5} max={5} step={0.5} onChange={setA1} />
        <SliderField label="b₁ (D₁)" value={b1} min={-5} max={5} step={0.5} onChange={setB1} />
        <SliderField label="c₁ (D₁)" value={c1} min={-10} max={10} step={0.5} onChange={setC1} />
        <SliderField label="a₂ (D₂)" value={a2} min={-5} max={5} step={0.5} onChange={setA2} />
        <SliderField label="b₂ (D₂)" value={b2} min={-5} max={5} step={0.5} onChange={setB2} />
        <SliderField label="c₂ (D₂)" value={c2} min={-10} max={10} step={0.5} onChange={setC2} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 9. SECTIONS CONIQUES (Ellipse, Parabole, Hyperbole)
 * ============================================================================ */
export function ConicSectionsSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [conic, setConic] = useState(() => initialParams.conic_type ?? "ellipse");
  const [a, setA] = useState(() => Number(initialParams.a ?? 3.5));
  const [b, setB] = useState(() => Number(initialParams.b ?? 2.2));
  const [p, setP] = useState(() => Number(initialParams.p ?? 1.5));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setA(Number(initialParams.a ?? 3.5));
    setB(Number(initialParams.b ?? 2.2));
    setP(Number(initialParams.p ?? 1.5));
  }, [resetSignal, initialParams]);

  let c = 0;
  let ecc = 0;
  if (conic === "ellipse") {
    const major = Math.max(a, b);
    const minor = Math.min(a, b);
    c = Math.sqrt(Math.max(0, major * major - minor * minor));
    ecc = c / major;
  } else if (conic === "hyperbola") {
    c = Math.sqrt(a * a + b * b);
    ecc = c / a;
  } else {
    c = p / 2;
    ecc = 1.0;
  }

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Conique": conic === "ellipse" ? "Ellipse" : conic === "hyperbola" ? "Hyperbole" : "Parabole",
        "Excentricité e": Number(ecc.toFixed(3)),
        "Distance focale c": Number(c.toFixed(2)),
      },
      measurement: {
        Type: conic,
        a: Number(a.toFixed(2)),
        b: Number(b.toFixed(2)),
        c: Number(c.toFixed(2)),
        Excentricite_e: Number(ecc.toFixed(3)),
      },
      point: { x: Number(a.toFixed(2)), y: Number(ecc.toFixed(3)) },
      xLabel: "a",
      yLabel: "Excentricité e",
    });
  }, [conic, a, b, c, ecc]);

  const draw = (ctx, w, h, _dt, elapsed) => {
    const { toX, toY } = drawAxes(ctx, w, h, -7, 7, -5, 5);
    const ox = toX(0);
    const oy = toY(0);

    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.8;

    if (conic === "ellipse") {
      const rx = Math.abs(toX(a) - ox);
      const ry = Math.abs(toY(b) - oy);
      ctx.beginPath();
      ctx.ellipse(ox, oy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Foci
      const f1 = a >= b ? [c, 0] : [0, c];
      const f2 = a >= b ? [-c, 0] : [0, -c];
      [f1, f2].forEach(([fx, fy], idx) => {
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(toX(fx), toY(fy), 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText(`F${idx + 1}`, toX(fx) + 7, toY(fy) - 6);
      });

      // Moving point M demonstrating MF1 + MF2 = 2a
      const t = elapsed * 0.9;
      const mx = a * Math.cos(t);
      const my = b * Math.sin(t);
      ctx.strokeStyle = "rgba(251,191,36,0.45)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(toX(f1[0]), toY(f1[1]));
      ctx.lineTo(toX(mx), toY(my));
      ctx.lineTo(toX(f2[0]), toY(f2[1]));
      ctx.stroke();
      ctx.fillStyle = "#10b981";
      ctx.beginPath();
      ctx.arc(toX(mx), toY(my), 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (conic === "hyperbola") {
      // Asymptotes
      ctx.strokeStyle = "rgba(148,163,184,0.45)";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.4;
      const slope = b / a;
      ctx.beginPath();
      ctx.moveTo(toX(-7), toY(-7 * slope));
      ctx.lineTo(toX(7), toY(7 * slope));
      ctx.moveTo(toX(-7), toY(7 * slope));
      ctx.lineTo(toX(7), toY(-7 * slope));
      ctx.stroke();
      ctx.setLineDash([]);

      // Two branches
      ctx.strokeStyle = "#a855f7";
      ctx.lineWidth = 2.6;
      [-1, 1].forEach((sgn) => {
        ctx.beginPath();
        for (let i = -80; i <= 80; i++) {
          const t = i / 30;
          const x = sgn * a * Math.cosh(t);
          const y = b * Math.sinh(t);
          if (i === -80) ctx.moveTo(toX(x), toY(y));
          else ctx.lineTo(toX(x), toY(y));
        }
        ctx.stroke();
      });

      [-c, c].forEach((fx, idx) => {
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(toX(fx), oy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillText(`F${idx + 1}`, toX(fx) + 7, oy - 7);
      });
    } else {
      // Parabola y^2 = 2px -> x = y^2 / (2p)
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let i = -100; i <= 100; i++) {
        const y = (i / 100) * 5;
        const x = (y * y) / (2 * p);
        if (i === -100) ctx.moveTo(toX(x), toY(y));
        else ctx.lineTo(toX(x), toY(y));
      }
      ctx.stroke();

      // Directrix x = -p/2
      ctx.strokeStyle = "#f472b6";
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(toX(-p / 2), toY(-5));
      ctx.lineTo(toX(-p / 2), toY(5));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(toX(p / 2), oy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText("Foyer F", toX(p / 2) + 8, oy - 8);
    }
  };

  return (
    <div className="space-y-4">
      <SegControl
        value={conic}
        onChange={setConic}
        options={[
          { value: "ellipse", label: "Ellipse" },
          { value: "parabola", label: "Parabole" },
          { value: "hyperbola", label: "Hyperbole" },
        ]}
      />
      <SimCanvas draw={draw} playing={playing} speed={speed} height={340} />
      <div className="grid grid-cols-3 gap-2">
        <StatTile label="Excentricité e" value={ecc.toFixed(3)} accent="text-sky-500" />
        <StatTile label="Distance focale c" value={c.toFixed(2)} accent="text-amber-500" />
        <StatTile label="Foyer F" value={conic === "parabola" ? `(${(p / 2).toFixed(2)} ; 0)` : `(±${c.toFixed(2)} ; 0)`} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        {conic !== "parabola" ? (
          <>
            <SliderField label="Demi-axe a" value={a} min={0.6} max={5.5} step={0.1} onChange={setA} />
            <SliderField label="Demi-axe b" value={b} min={0.6} max={4.5} step={0.1} onChange={setB} />
          </>
        ) : (
          <SliderField label="Paramètre focal p" value={p} min={0.4} max={4.0} step={0.1} onChange={setP} />
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 10. ÉQUATIONS DIFFÉRENTIELLES DU 1ER ORDRE (Champ de tangentes + RK4)
 * ============================================================================ */
export function DifferentialEquationsSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [odeType, setOdeType] = useState(() => initialParams.ode_type ?? "linear");
  const [k, setK] = useState(() => Number(initialParams.k ?? -0.6));
  const [carrying, setCarrying] = useState(() => Number(initialParams.carrying ?? 4.0));
  const [x0, setX0] = useState(() => Number(initialParams.x0 ?? 0));
  const [y0, setY0] = useState(() => Number(initialParams.y0 ?? 2.5));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setK(Number(initialParams.k ?? -0.6));
    setX0(Number(initialParams.x0 ?? 0));
    setY0(Number(initialParams.y0 ?? 2.5));
  }, [resetSignal, initialParams]);

  const slope = useMemo(() => {
    if (odeType === "linear") return (_x, y) => k * y;
    if (odeType === "logistic") return (_x, y) => Math.abs(k) * y * (1 - y / carrying);
    return (x, y) => Math.sin(x) - 0.4 * y * Math.abs(k);
  }, [odeType, k, carrying]);

  const integrate = useMemo(() => {
    const trace = (dir) => {
      const pts = [[x0, y0]];
      let x = x0;
      let y = y0;
      const h = 0.06 * dir;
      for (let i = 0; i < 160; i++) {
        const k1 = slope(x, y);
        const k2 = slope(x + h / 2, y + (h * k1) / 2);
        const k3 = slope(x + h / 2, y + (h * k2) / 2);
        const k4 = slope(x + h, y + h * k3);
        y += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
        x += h;
        if (!Number.isFinite(y) || Math.abs(y) > 20 || x < -6 || x > 6) break;
        pts.push([x, y]);
      }
      return pts;
    };
    const left = trace(-1).reverse();
    const right = trace(1).slice(1);
    return [...left, ...right];
  }, [x0, y0, slope]);

  const yAt2 = useMemo(() => {
    let best = integrate[0] || [0, y0];
    for (const pt of integrate) {
      if (Math.abs(pt[0] - 2) < Math.abs(best[0] - 2)) best = pt;
    }
    return best[1];
  }, [integrate, y0]);

  useEffect(() => {
    telRef.current?.({
      variables: {
        "y'(x₀, y₀)": Number(slope(x0, y0).toFixed(2)),
        "Condition y(x₀)": Number(y0.toFixed(2)),
        "Valeur y(2)": Number(yAt2.toFixed(2)),
      },
      measurement: {
        Modele: odeType,
        k: Number(k.toFixed(2)),
        x0: Number(x0.toFixed(1)),
        y0: Number(y0.toFixed(2)),
        y_a_2: Number(yAt2.toFixed(2)),
      },
      point: { x: Number(y0.toFixed(2)), y: Number(yAt2.toFixed(2)) },
      xLabel: "y₀",
      yLabel: "y(2)",
    });
  }, [odeType, k, x0, y0, yAt2, slope]);

  const draw = (ctx, w, h) => {
    const { toX, toY } = drawAxes(ctx, w, h, -5, 5, -4, 5);

    // Slope field
    ctx.strokeStyle = "rgba(148,163,184,0.45)";
    ctx.lineWidth = 1.2;
    for (let x = -4.5; x <= 4.5; x += 0.6) {
      for (let y = -3.5; y <= 4.5; y += 0.6) {
        const m = slope(x, y);
        if (!Number.isFinite(m)) continue;
        const ang = Math.atan(m);
        const len = 10;
        const px = toX(x);
        const py = toY(y);
        ctx.beginPath();
        ctx.moveTo(px - len * Math.cos(ang), py + len * Math.sin(ang));
        ctx.lineTo(px + len * Math.cos(ang), py - len * Math.sin(ang));
        ctx.stroke();
      }
    }

    // Integral curve
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    integrate.forEach(([x, y], idx) => {
      if (idx === 0) ctx.moveTo(toX(x), toY(y));
      else ctx.lineTo(toX(x), toY(y));
    });
    ctx.stroke();

    // Initial condition point
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(toX(x0), toY(y0), 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.fillText(`(${x0.toFixed(1)} ; ${y0.toFixed(1)})`, toX(x0) + 9, toY(y0) - 8);
  };

  return (
    <div className="space-y-4">
      <SegControl
        value={odeType}
        onChange={setOdeType}
        options={[
          { value: "linear", label: "y' = k·y" },
          { value: "logistic", label: "Logistique y' = r·y(1-y/K)" },
          { value: "forced", label: "Forcée y' = sin(x) - a·y" },
        ]}
      />
      <SimCanvas draw={draw} playing={playing} speed={speed} height={340} />
      <div className="grid grid-cols-3 gap-2">
        <StatTile label="Pente initiale y'(x₀)" value={slope(x0, y0).toFixed(2)} accent="text-amber-500" />
        <StatTile label="Condition initiale y(x₀)" value={y0.toFixed(2)} accent="text-sky-500" />
        <StatTile label="Estimation y(2)" value={yAt2.toFixed(2)} accent="text-emerald-500" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Paramètre k (ou r)" value={k} min={-1.5} max={1.5} step={0.1} onChange={setK} />
        {odeType === "logistic" && (
          <SliderField label="Capacité limite K" value={carrying} min={1} max={4.5} step={0.2} onChange={setCarrying} />
        )}
        <SliderField label="Abscisse initiale x₀" value={x0} min={-3} max={3} step={0.2} onChange={setX0} />
        <SliderField label="Ordonnée initiale y₀" value={y0} min={-3} max={4.5} step={0.2} onChange={setY0} />
      </div>
    </div>
  );
}
