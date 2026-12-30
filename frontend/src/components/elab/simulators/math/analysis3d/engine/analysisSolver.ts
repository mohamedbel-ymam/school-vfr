import { compileMathExpression } from "../../../core/mathExpressionParser";
import type {
  DerivativeAnalysis,
  FunctionPresetId,
  FunctionPresetMeta,
  GrowthDuelMetrics,
  RiemannResult,
  TVIResult,
} from "../types/analysis";

export const EPS = 1e-6;
export const WELD_X = 1;
export const WELD_TOLERANCE = 0.08;

export function roundTo(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  const r = Math.round(value * factor) / factor;
  return Object.is(r, -0) ? 0 : r;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function formatFrNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return "∞";
  return String(roundTo(value, decimals)).replace(".", ",");
}

export function formatLatexNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return "+\\infty";
  return String(roundTo(value, decimals)).replace(".", "{,}");
}

export const FUNCTION_PRESETS: Record<FunctionPresetId, FunctionPresetMeta> = {
  custom: {
    id: "custom",
    label: "Fonction libre f(x)",
    tex: "f(x) \\text{ (expression personnalisée)}",
    domainTex: "D_f \\text{ détecté automatiquement}",
    isBacNational: false,
    recommendedWorkshop: 2,
    asymptotes: [],
  },
  bac_x_ln: {
    id: "bac_x_ln",
    label: "x - 1 + ln(x)",
    tex: "f(x) = x - 1 + \\ln(x)",
    domainTex: "D_f = ]0\\,;\\,+\\infty[",
    isBacNational: true,
    recommendedWorkshop: 2,
    asymptotes: [
      { type: "vertical", labelTex: "\\text{AV : } x = 0", x: 0 },
      { type: "parabolic", labelTex: "\\text{BP de direction } y = x", m: 1, p: -1 },
    ],
  },
  bac_x_exp: {
    id: "bac_x_exp",
    label: "(x - 1)eˣ",
    tex: "f(x) = (x - 1)e^x",
    domainTex: "D_f = \\mathbb{R}",
    isBacNational: true,
    recommendedWorkshop: 2,
    asymptotes: [
      { type: "horizontal", labelTex: "\\text{AH en }-\\infty\\text{ : } y = 0", y: 0 },
      { type: "parabolic", labelTex: "\\text{BP en }+\\infty\\text{ : axe }(Oy)" },
    ],
  },
  bac_exp_quot: {
    id: "bac_exp_quot",
    label: "(eˣ - 1)/x",
    tex: "f(x) = \\dfrac{e^x - 1}{x}",
    domainTex: "D_f = \\mathbb{R}^* \\text{ (prolongeable en } 0\\text{)}",
    isBacNational: true,
    recommendedWorkshop: 2,
    asymptotes: [
      { type: "horizontal", labelTex: "\\text{AH en }-\\infty\\text{ : } y = 0", y: 0 },
      { type: "parabolic", labelTex: "\\text{BP en }+\\infty\\text{ : axe }(Oy)" },
    ],
  },
  piecewise_k: {
    id: "piecewise_k",
    label: "Par morceaux (k)",
    tex: "f_k(x) = \\begin{cases} 0{,}5x^2 + 0{,}5 & x < 1 \\\\ 0{,}6x + k & x \\ge 1 \\end{cases}",
    domainTex: "D_f = \\mathbb{R}",
    isBacNational: false,
    recommendedWorkshop: 1,
    asymptotes: [],
  },
  corner_abs: {
    id: "corner_abs",
    label: "|x - 1| + 0,5",
    tex: "f(x) = |x - 1| + 0{,}5",
    domainTex: "D_f = \\mathbb{R}",
    isBacNational: false,
    recommendedWorkshop: 2,
    asymptotes: [
      { type: "oblique", labelTex: "y = x - 0{,}5", m: 1, p: -0.5 },
      { type: "oblique", labelTex: "y = -x + 1{,}5", m: -1, p: 1.5 },
    ],
  },
  inflection_cub: {
    id: "inflection_cub",
    label: "0,25x³ - 0,75x + 0,4",
    tex: "f(x) = 0{,}25x^3 - 0{,}75x + 0{,}4",
    domainTex: "D_f = \\mathbb{R}",
    isBacNational: false,
    recommendedWorkshop: 4,
    asymptotes: [],
  },
  rev_sqrt: {
    id: "rev_sqrt",
    label: "√x",
    tex: "f(x) = \\sqrt{x}",
    domainTex: "D_f = [0\\,;\\,+\\infty[",
    isBacNational: false,
    recommendedWorkshop: 5,
    asymptotes: [],
  },
  rev_exp: {
    id: "rev_exp",
    label: "0,65 e^(0,35x)",
    tex: "f(x) = 0{,}65\\,e^{0{,}35x}",
    domainTex: "D_f = \\mathbb{R}",
    isBacNational: false,
    recommendedWorkshop: 5,
    asymptotes: [{ type: "horizontal", labelTex: "\\text{AH : } y = 0", y: 0 }],
  },
  rev_poly: {
    id: "rev_poly",
    label: "0,25x² - 0,6x + 1,4",
    tex: "f(x) = 0{,}25x^2 - 0{,}6x + 1{,}4",
    domainTex: "D_f = \\mathbb{R}",
    isBacNational: false,
    recommendedWorkshop: 5,
    asymptotes: [],
  },
};

export interface EvalOptions {
  k?: number;
  customExpr?: string;
}

/**
 * Domain check & safe numerical evaluation of f(x).
 * Returns `null` outside D_f (e.g. x <= 0 for ln(x), x < 0 for sqrt(x), or poles of custom f(x)).
 */
export function isInDomain(
  preset: FunctionPresetId,
  x: number,
  options: EvalOptions = {}
): boolean {
  if (!Number.isFinite(x)) return false;
  switch (preset) {
    case "custom": {
      const compiled = compileMathExpression(options.customExpr || "x");
      if (!compiled.ok) return false;
      return compiled.evaluate(x) !== null;
    }
    case "bac_x_ln":
      return x > 1e-4;
    case "rev_sqrt":
      return x >= 0;
    default:
      return true;
  }
}

export function evaluateFunction(
  preset: FunctionPresetId,
  x: number,
  options: EvalOptions = {}
): number | null {
  if (!Number.isFinite(x)) return null;
  if (preset === "custom") {
    const compiled = compileMathExpression(options.customExpr || "x");
    if (!compiled.ok) return null;
    return compiled.evaluate(x);
  }
  if (!isInDomain(preset, x, options)) return null;
  const k = options.k ?? 0.4;

  switch (preset) {
    case "bac_x_ln":
      return x - 1 + Math.log(x);
    case "bac_x_exp":
      return (x - 1) * Math.exp(clamp(x, -25, 25));
    case "bac_exp_quot":
      if (Math.abs(x) < 1e-4) return 1 + 0.5 * x; // Continuous extension at 0 (lim = 1)
      return (Math.exp(clamp(x, -25, 25)) - 1) / x;
    case "piecewise_k":
      // Left limit at x = 1: 0.5(1)^2 + 0.5 = 1.0
      // Right limit at x = 1: 0.6(1) + k => welded exactly when k = 0.4!
      return x < WELD_X ? 0.5 * x * x + 0.5 : 0.6 * x + k;
    case "corner_abs":
      return Math.abs(x - 1) + 0.5;
    case "inflection_cub":
      return 0.25 * x * x * x - 0.75 * x + 0.4;
    case "rev_sqrt":
      return Math.sqrt(Math.max(0, x));
    case "rev_exp":
      return 0.65 * Math.exp(clamp(0.35 * x, -20, 12));
    case "rev_poly":
      return 0.25 * x * x - 0.6 * x + 1.4;
  }
}

/**
 * Left/right limit gap at x = 1 for the piecewise continuity workshop.
 */
export function evaluatePiecewiseContinuity(k: number): {
  leftLimit: number;
  rightLimit: number;
  gap: number;
  isContinuous: boolean;
} {
  const leftLimit = 0.5 * WELD_X * WELD_X + 0.5; // 1.0
  const rightLimit = 0.6 * WELD_X + k;
  const gap = rightLimit - leftLimit;
  return {
    leftLimit,
    rightLimit,
    gap,
    isContinuous: Math.abs(gap) <= WELD_TOLERANCE,
  };
}

/**
 * First derivative (left & right for angular point detection) and second derivative (concavity & inflection).
 */
export function analyzeAtPoint(
  preset: FunctionPresetId,
  x0: number,
  options: EvalOptions = {}
): DerivativeAnalysis {
  const val = evaluateFunction(preset, x0, options);
  if (val === null) {
    return {
      value: null,
      leftDerivative: null,
      rightDerivative: null,
      derivative: null,
      secondDerivative: null,
      isCorner: false,
      isInflection: false,
      concavity: "undefined",
    };
  }

  const h = 1e-3;
  const leftVal = evaluateFunction(preset, x0 - h, options);
  const rightVal = evaluateFunction(preset, x0 + h, options);

  const leftDeriv = leftVal !== null ? (val - leftVal) / h : null;
  const rightDeriv = rightVal !== null ? (rightVal - val) / h : null;

  const isCorner =
    leftDeriv !== null &&
    rightDeriv !== null &&
    Math.abs(rightDeriv - leftDeriv) > 0.35;

  let derivative: number | null = null;
  if (leftDeriv !== null && rightDeriv !== null) {
    derivative = (leftDeriv + rightDeriv) * 0.5;
  } else {
    derivative = rightDeriv ?? leftDeriv;
  }

  let secondDerivative: number | null = null;
  if (!isCorner && leftVal !== null && rightVal !== null) {
    secondDerivative = (rightVal - 2 * val + leftVal) / (h * h);
  }

  // Detect inflection point by checking sign change of f'' around x0
  const h2 = 0.08;
  let isInflection = false;
  if (secondDerivative !== null && Math.abs(secondDerivative) < 0.12) {
    const fppL = approxSecondDeriv(preset, x0 - h2, options);
    const fppR = approxSecondDeriv(preset, x0 + h2, options);
    if (fppL !== null && fppR !== null && fppL * fppR < -1e-4) {
      isInflection = true;
    }
  }

  const concavity: DerivativeAnalysis["concavity"] = isInflection
    ? "inflection"
    : secondDerivative === null
    ? "undefined"
    : secondDerivative > 0.02
    ? "convex"
    : secondDerivative < -0.02
    ? "concave"
    : "inflection";

  return {
    value: val,
    leftDerivative: leftDeriv,
    rightDerivative: rightDeriv,
    derivative,
    secondDerivative,
    isCorner,
    isInflection,
    concavity,
  };
}

function approxSecondDeriv(
  preset: FunctionPresetId,
  x: number,
  options: EvalOptions
): number | null {
  const h = 1e-3;
  const fm = evaluateFunction(preset, x - h, options);
  const f0 = evaluateFunction(preset, x, options);
  const fp = evaluateFunction(preset, x + h, options);
  if (fm === null || f0 === null || fp === null) return null;
  return (fp - 2 * f0 + fm) / (h * h);
}

/**
 * TVI (Théorème des Valeurs Intermédiaires) check on [a ; b] + bisection root finder for alpha.
 */
export function evaluateTVI(
  preset: FunctionPresetId,
  rawA: number,
  rawB: number,
  options: EvalOptions = {}
): TVIResult {
  const a = Math.min(rawA, rawB);
  const b = Math.max(rawA, rawB);

  const fa = evaluateFunction(preset, a, options);
  const fb = evaluateFunction(preset, b, options);

  if (fa === null || fb === null || Math.abs(b - a) < 0.05) {
    return {
      continuousOnInterval: false,
      strictlyMonotone: false,
      fa,
      fb,
      productFaFb: null,
      applies: false,
      rootAlpha: null,
      reason: "Bornes hors du domaine de définition ou intervalle vide.",
    };
  }

  // Check continuity on [a ; b]
  let continuous = true;
  if (preset === "piecewise_k" && a <= WELD_X && b >= WELD_X) {
    continuous = evaluatePiecewiseContinuity(options.k ?? 0.4).isContinuous;
  }

  // Check strict monotonicity via sampling
  const samples = 40;
  let allInc = true;
  let allDec = true;
  let prev = fa;
  for (let i = 1; i <= samples; i++) {
    const xi = a + ((b - a) * i) / samples;
    const yi = evaluateFunction(preset, xi, options);
    if (yi === null) {
      continuous = false;
      break;
    }
    if (yi < prev - 1e-4) allInc = false;
    if (yi > prev + 1e-4) allDec = false;
    prev = yi;
  }
  const strictlyMonotone = continuous && (allInc || allDec);
  const productFaFb = fa * fb;

  if (!continuous) {
    return {
      continuousOnInterval: false,
      strictlyMonotone: false,
      fa,
      fb,
      productFaFb,
      applies: false,
      rootAlpha: null,
      reason: "Discontinuité sur [a ; b] : le TVI ne peut pas s'appliquer tant que la courbe est rompue.",
    };
  }

  if (productFaFb > 0) {
    return {
      continuousOnInterval: true,
      strictlyMonotone,
      fa,
      fb,
      productFaFb,
      applies: false,
      rootAlpha: null,
      reason: "f(a) et f(b) sont de même signe (f(a) × f(b) > 0) : aucune racine garantie sur ]a ; b[.",
    };
  }

  // Bisection method for unique root alpha
  let lo = a;
  let hi = b;
  let flo = fa;
  for (let iter = 0; iter < 48; iter++) {
    const mid = 0.5 * (lo + hi);
    const fmid = evaluateFunction(preset, mid, options);
    if (fmid === null) break;
    if (Math.abs(fmid) < 1e-7) {
      lo = mid;
      hi = mid;
      break;
    }
    if (flo * fmid <= 0) {
      hi = mid;
    } else {
      lo = mid;
      flo = fmid;
    }
  }
  const alpha = 0.5 * (lo + hi);

  return {
    continuousOnInterval: true,
    strictlyMonotone,
    fa,
    fb,
    productFaFb,
    applies: true,
    rootAlpha: alpha,
    reason: strictlyMonotone
      ? "f est continue, strictement monotone et f(a) × f(b) ≤ 0 : solution unique α."
      : "f est continue et f(a) × f(b) ≤ 0 : au moins une solution α sur [a ; b].",
  };
}

/**
 * High-precision Simpson numerical integration + N-slice Riemann midpoint sum.
 */
export function computeIntegralsAndVolume(
  preset: FunctionPresetId,
  rawA: number,
  rawB: number,
  slicesN: number,
  options: EvalOptions = {}
): RiemannResult {
  const a = Math.min(rawA, rawB);
  const b = Math.max(rawA, rawB);
  const sign = rawB >= rawA ? 1 : -1;

  if (Math.abs(b - a) < 1e-4) {
    return {
      algebraicIntegral: 0,
      geometricArea: 0,
      volumeOfRevolution: 0,
      riemannSum: 0,
      riemannArea: 0,
    };
  }

  // Simpson's rule (200 even sub-intervals)
  const M = 200;
  const h = (b - a) / M;
  let sumAlg = 0;
  let sumAbs = 0;
  let sumSq = 0;

  for (let i = 0; i <= M; i++) {
    const x = a + i * h;
    const fx = evaluateFunction(preset, x, options) ?? 0;
    const w = i === 0 || i === M ? 1 : i % 2 === 0 ? 2 : 4;
    sumAlg += w * fx;
    sumAbs += w * Math.abs(fx);
    sumSq += w * fx * fx;
  }

  const algebraicIntegral = sign * ((h / 3) * sumAlg);
  const geometricArea = (h / 3) * sumAbs;
  const volumeOfRevolution = Math.PI * ((h / 3) * sumSq);

  // Midpoint Riemann sum with N slices
  const N = Math.max(4, Math.min(200, Math.round(slicesN)));
  const dx = (b - a) / N;
  let riemannSum = 0;
  let riemannArea = 0;
  for (let i = 0; i < N; i++) {
    const xm = a + (i + 0.5) * dx;
    const fx = evaluateFunction(preset, xm, options) ?? 0;
    riemannSum += fx * dx;
    riemannArea += Math.abs(fx) * dx;
  }

  return {
    algebraicIntegral,
    geometricArea,
    volumeOfRevolution,
    riemannSum: sign * riemannSum,
    riemannArea,
  };
}

/**
 * Antiderivative F(x) + C computed numerically from anchor x = a.
 */
export function evaluatePrimitiveCurve(
  preset: FunctionPresetId,
  xMin: number,
  xMax: number,
  anchorA: number,
  constantC: number,
  steps = 120,
  options: EvalOptions = {}
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const dx = (xMax - xMin) / steps;
  // Integrate from xMin to xMax, then shift so F(anchorA) = constantC
  const raw: Array<[number, number]> = [];
  let acc = 0;
  let prevY = evaluateFunction(preset, xMin, options) ?? 0;
  raw.push([xMin, 0]);
  for (let i = 1; i <= steps; i++) {
    const x = xMin + i * dx;
    const y = evaluateFunction(preset, x, options) ?? 0;
    acc += 0.5 * (prevY + y) * dx;
    raw.push([x, acc]);
    prevY = y;
  }

  // Find value closest to anchorA
  let anchorVal = 0;
  let bestDist = Infinity;
  for (const [rx, ry] of raw) {
    const d = Math.abs(rx - anchorA);
    if (d < bestDist) {
      bestDist = d;
      anchorVal = ry;
    }
  }

  for (const [rx, ry] of raw) {
    pts.push([rx, ry - anchorVal + constantC]);
  }
  return pts;
}

/**
 * Workshop 3: Comparative Growth Duel (ln(x), x^n, e^x, log_a(x), a^x).
 * Supports arbitrarily large x (e.g. 100, 1000, 10^6) without IEEE-754 crashes!
 */
export function evaluateGrowthDuel(
  rawX: number,
  n: number,
  baseA: number
): GrowthDuelMetrics {
  const x = Math.max(0.01, Math.min(1e6, rawX));
  const safeBase = Math.abs(baseA - 1) < 0.08 ? 1.15 : Math.max(0.2, baseA);
  const lnVal = Math.log(x);
  const powVal = Math.pow(x, n);
  const expVal = x > 700 ? Number.POSITIVE_INFINITY : Math.exp(x);
  const logBaseVal = lnVal / Math.log(safeBase);
  const expBaseVal = x * Math.log(safeBase) > 700 ? Number.POSITIVE_INFINITY : Math.pow(safeBase, x);

  return {
    x,
    lnVal,
    powVal,
    expVal,
    logBaseVal,
    expBaseVal,
    ratioExpOverPow: Number.isFinite(expVal) ? expVal / Math.max(1e-9, powVal) : Number.POSITIVE_INFINITY,
    ratioLnOverPow: lnVal / Math.max(1e-9, powVal),
  };
}
