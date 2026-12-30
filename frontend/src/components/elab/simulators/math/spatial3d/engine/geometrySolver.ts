import type {
  CrossProductResult,
  DotProductResult,
  LinePlaneIntersection,
  LineSphereIntersection,
  PlaneDistanceResult,
  PlaneEquation,
  SpherePlaneIntersection,
  Vec3,
} from "../types/lab";

export const EPSILON = 1e-6;
export const ORTHO_TOLERANCE = 0.05;
export const COLLINEAR_TOLERANCE = 0.05;
export const TANGENCY_TOLERANCE = 0.08;

/**
 * Right-handed orthonormal coordinate conversion:
 * Mathematical frame (O, i, j, k): X right (Red), Y depth/back (Green), Z vertical UP (Blue).
 * Three.js frame: X right, Y vertical UP, Z out of screen.
 * Determinant of linear map (x, y, z) -> (x, z, -y) is +1 (preserves orientation & cross products).
 */
export function mathToThree(v: Vec3): Vec3 {
  return [v[0], v[2], -v[1]];
}

export function threeToMath(v: Vec3): Vec3 {
  return [v[0], -v[2], v[1]];
}

export function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function vecSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function vecScale(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function norm(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

export function distanceBetween(a: Vec3, b: Vec3): number {
  return norm(vecSub(a, b));
}

export function normalize(v: Vec3): Vec3 {
  const n = norm(v);
  if (n < EPSILON) return [0, 0, 0];
  return [v[0] / n, v[1] / n, v[2] / n];
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function snapVec3(v: Vec3, enabled: boolean, min = -10000, max = 10000): Vec3 {
  const clamped: Vec3 = [
    clamp(v[0], min, max),
    clamp(v[1], min, max),
    clamp(v[2], min, max),
  ];
  if (!enabled) {
    return [
      roundTo(clamped[0], 3),
      roundTo(clamped[1], 3),
      roundTo(clamped[2], 3),
    ];
  }
  return [
    Math.round(clamped[0]),
    Math.round(clamped[1]),
    Math.round(clamped[2]),
  ];
}

/**
 * Returns two unit vectors (e1, e2) spanning the plane orthogonal to `normal`.
 */
export function orthonormalBasisFromNormal(normal: Vec3): {
  e1: Vec3;
  e2: Vec3;
  unitN: Vec3;
} {
  const unitN = normalize(normal);
  if (norm(unitN) < EPSILON) {
    return { e1: [1, 0, 0], e2: [0, 1, 0], unitN: [0, 0, 1] };
  }
  const ref: Vec3 = Math.abs(unitN[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const e1 = normalize(cross(ref, unitN));
  const e2 = normalize(cross(unitN, e1));
  return { e1, e2, unitN };
}

/**
 * Mission 1: Dot product, angle theta, orthogonal projection of v onto u.
 */
export function computeDotProduct(u: Vec3, v: Vec3): DotProductResult {
  const d = dot(u, v);
  const normU = norm(u);
  const normV = norm(v);
  const denom = normU * normV;

  let angleRad = 0;
  if (denom > EPSILON) {
    const cosTheta = clamp(d / denom, -1, 1);
    angleRad = Math.acos(cosTheta);
  }
  const angleDeg = (angleRad * 180) / Math.PI;

  const projectionScalar = normU > EPSILON ? d / (normU * normU) : 0;
  const projectionOnU = vecScale(u, projectionScalar);
  const isOrthogonal = denom > EPSILON && Math.abs(d) < ORTHO_TOLERANCE;
  const sign: DotProductResult["sign"] = isOrthogonal
    ? "zero"
    : d > 0
    ? "positive"
    : "negative";

  return {
    dot: d,
    normU,
    normV,
    angleDeg,
    angleRad,
    projectionOnU,
    projectionScalar,
    isOrthogonal,
    sign,
  };
}

/**
 * Mission 4: Cross product AB ^ AC, parallelogram area & triangle ABC area.
 */
export function computeCrossProduct(
  pointA: Vec3,
  pointB: Vec3,
  pointC: Vec3
): CrossProductResult {
  const ab = vecSub(pointB, pointA);
  const ac = vecSub(pointC, pointA);
  const c = cross(ab, ac);
  const cNorm = norm(c);
  const isCollinear = cNorm < COLLINEAR_TOLERANCE;

  return {
    cross: c,
    norm: cNorm,
    parallelogramArea: cNorm,
    triangleArea: 0.5 * cNorm,
    isCollinear,
  };
}

/**
 * Mission 2: Plane equation ax + by + cz + d = 0, orthogonal projection H of A and distance d(A, (P)).
 */
export function planeFromNormalAndD(n: Vec3, d: number): PlaneEquation {
  return { a: n[0], b: n[1], c: n[2], d };
}

export function pointToPlaneProjection(
  point: Vec3,
  plane: PlaneEquation
): PlaneDistanceResult {
  const n: Vec3 = [plane.a, plane.b, plane.c];
  const nNorm = norm(n);
  if (nNorm < EPSILON) {
    return {
      distance: 0,
      signedDistance: 0,
      footH: point,
      normalNorm: 0,
      isValidPlane: false,
    };
  }

  const evalVal = plane.a * point[0] + plane.b * point[1] + plane.c * point[2] + plane.d;
  const signedDistance = evalVal / nNorm;
  const distance = Math.abs(signedDistance);
  const factor = evalVal / (nNorm * nNorm);
  const footH: Vec3 = [
    point[0] - factor * plane.a,
    point[1] - factor * plane.b,
    point[2] - factor * plane.c,
  ];

  return {
    distance,
    signedDistance,
    footH,
    normalNorm: nNorm,
    isValidPlane: true,
  };
}

export function planeAnchorPoint(plane: PlaneEquation): Vec3 {
  const denom = plane.a * plane.a + plane.b * plane.b + plane.c * plane.c;
  if (denom < EPSILON) return [0, 0, 0];
  const scale = -plane.d / denom;
  return [plane.a * scale, plane.b * scale, plane.c * scale];
}

export function formatSignedTerm(
  coeff: number,
  variable: string,
  isFirst: boolean
): string {
  const rounded = roundTo(coeff, 2);
  if (Math.abs(rounded) < EPSILON) return "";
  const absVal = Math.abs(rounded);
  const sign = rounded < 0 ? (isFirst ? "-" : " - ") : isFirst ? "" : " + ";
  if (variable === "") {
    return `${sign}${absVal}`;
  }
  const coeffStr = Math.abs(absVal - 1) < EPSILON ? "" : `${absVal}`;
  return `${sign}${coeffStr}${variable}`;
}

export function formatPlaneEquation(plane: PlaneEquation): string {
  const parts: string[] = [];
  const entries: Array<[number, string]> = [
    [plane.a, "x"],
    [plane.b, "y"],
    [plane.c, "z"],
    [plane.d, ""],
  ];

  for (const [coeff, variable] of entries) {
    const term = formatSignedTerm(coeff, variable, parts.length === 0);
    if (term) parts.push(term);
  }

  if (parts.length === 0) return "0 = 0";
  return `${parts.join("")} = 0`;
}

/**
 * Mission 3: Parametric line M(t) = A + t*u and intersection with plane (P).
 */
export function linePointAt(origin: Vec3, dir: Vec3, t: number): Vec3 {
  return vecAdd(origin, vecScale(dir, t));
}

export function areCollinear(u: Vec3, v: Vec3, tol = 0.08): boolean {
  const nu = norm(u);
  const nv = norm(v);
  if (nu < EPSILON || nv < EPSILON) return false;
  return norm(cross(u, v)) / (nu * nv) < tol;
}

export function intersectLinePlane(
  originA: Vec3,
  dirU: Vec3,
  plane: PlaneEquation
): LinePlaneIntersection {
  const n: Vec3 = [plane.a, plane.b, plane.c];
  const nNorm = norm(n);
  const uNorm = norm(dirU);

  if (nNorm < EPSILON || uNorm < EPSILON) {
    return {
      relation: "invalid",
      t: null,
      point: null,
      dotUN: 0,
      isParallel: false,
      isPerpendicular: false,
    };
  }

  const dotUN = dot(dirU, n);
  const normalizedDot = Math.abs(dotUN) / (uNorm * nNorm);
  const isParallel = normalizedDot < 0.025;
  const isPerpendicular = areCollinear(dirU, n, 0.06);

  const evalA =
    plane.a * originA[0] + plane.b * originA[1] + plane.c * originA[2] + plane.d;

  if (isParallel) {
    return {
      relation: Math.abs(evalA) < 0.05 ? "contained" : "parallel",
      t: null,
      point: null,
      dotUN,
      isParallel: true,
      isPerpendicular: false,
    };
  }

  const t = -evalA / dotUN;
  const point = linePointAt(originA, dirU, t);

  return {
    relation: "intersect",
    t,
    point,
    dotUN,
    isParallel: false,
    isPerpendicular,
  };
}

/**
 * Mission 5A: Sphere (Omega, R) and Plane (P) intersection.
 * d > R: disjoint, d ≈ R: tangent at H, d < R: circle (C) of center H and radius r = sqrt(R^2 - d^2).
 */
export function intersectSpherePlane(
  omega: Vec3,
  radiusR: number,
  plane: PlaneEquation
): SpherePlaneIntersection {
  const proj = pointToPlaneProjection(omega, plane);
  const { e1, unitN } = orthonormalBasisFromNormal([plane.a, plane.b, plane.c]);

  if (!proj.isValidPlane || radiusR <= EPSILON) {
    return {
      relation: "invalid",
      distance: 0,
      radiusR,
      circleCenterH: omega,
      circleRadius: 0,
      sampleCirclePointM: omega,
      normalUnit: unitN,
    };
  }

  const d = proj.distance;
  if (Math.abs(d - radiusR) <= TANGENCY_TOLERANCE) {
    return {
      relation: "tangent",
      distance: d,
      radiusR,
      circleCenterH: proj.footH,
      circleRadius: 0,
      sampleCirclePointM: proj.footH,
      normalUnit: unitN,
    };
  }

  if (d > radiusR) {
    return {
      relation: "disjoint",
      distance: d,
      radiusR,
      circleCenterH: proj.footH,
      circleRadius: 0,
      sampleCirclePointM: proj.footH,
      normalUnit: unitN,
    };
  }

  const circleRadius = Math.sqrt(Math.max(0, radiusR * radiusR - d * d));
  const sampleCirclePointM = vecAdd(proj.footH, vecScale(e1, circleRadius));

  return {
    relation: "secant",
    distance: d,
    radiusR,
    circleCenterH: proj.footH,
    circleRadius,
    sampleCirclePointM,
    normalUnit: unitN,
  };
}

/**
 * Mission 5B: Line (D): M(t) = A + t*u and Sphere (S)(Omega, R) intersection.
 * Solves ||(A - Omega) + t*u||^2 = R^2 => A*t^2 + B*t + C = 0.
 */
export function intersectLineSphere(
  originA: Vec3,
  dirU: Vec3,
  omega: Vec3,
  radiusR: number
): LineSphereIntersection {
  const A = dot(dirU, dirU);
  if (A < EPSILON || radiusR <= EPSILON) {
    return {
      A: 0,
      B: 0,
      C: 0,
      discriminant: -1,
      roots: [],
      points: [],
      relation: "invalid",
    };
  }

  const w = vecSub(originA, omega);
  const B = 2 * dot(w, dirU);
  const C = dot(w, w) - radiusR * radiusR;
  const discriminant = B * B - 4 * A * C;

  if (Math.abs(discriminant) <= 0.15 * A) {
    const t0 = -B / (2 * A);
    return {
      A,
      B,
      C,
      discriminant: 0,
      roots: [t0],
      points: [linePointAt(originA, dirU, t0)],
      relation: "tangent",
    };
  }

  if (discriminant < 0) {
    return {
      A,
      B,
      C,
      discriminant,
      roots: [],
      points: [],
      relation: "disjoint",
    };
  }

  const sqrtDelta = Math.sqrt(discriminant);
  const t1 = (-B - sqrtDelta) / (2 * A);
  const t2 = (-B + sqrtDelta) / (2 * A);

  return {
    A,
    B,
    C,
    discriminant,
    roots: [t1, t2],
    points: [linePointAt(originA, dirU, t1), linePointAt(originA, dirU, t2)],
    relation: "secant",
  };
}

export function formatVec3(v: Vec3, decimals = 2): string {
  return `(${formatFrNumber(v[0], decimals)} ; ${formatFrNumber(v[1], decimals)} ; ${formatFrNumber(v[2], decimals)})`;
}

/**
 * Moroccan / French decimal formatting (comma separator, no negative zero).
 */
export function formatFrNumber(value: number, decimals = 2): string {
  const r = roundTo(value, decimals);
  return String(r).replace(".", ",");
}

/**
 * KaTeX-safe Moroccan / French decimal formatting (`2{,}5` avoids extra space after comma).
 */
export function formatLatexNumber(value: number, decimals = 2): string {
  const r = roundTo(value, decimals);
  return String(r).replace(".", "{,}");
}

/**
 * Moroccan vector/point coordinates in KaTeX: `(x ; y ; z)` with crisp spacing.
 */
export function formatVec3Latex(v: Vec3, decimals = 1): string {
  return `(${formatLatexNumber(v[0], decimals)}\\,;\\,${formatLatexNumber(v[1], decimals)}\\,;\\,${formatLatexNumber(v[2], decimals)})`;
}

/**
 * Moroccan Cartesian plane equation in KaTeX: `ax + by + cz + d = 0`.
 */
export function formatPlaneEquationLatex(plane: PlaneEquation): string {
  const parts: string[] = [];
  const entries: Array<[number, string]> = [
    [plane.a, "x"],
    [plane.b, "y"],
    [plane.c, "z"],
    [plane.d, ""],
  ];

  for (const [coeff, variable] of entries) {
    const rounded = roundTo(coeff, 2);
    if (Math.abs(rounded) < EPSILON) continue;
    const absVal = Math.abs(rounded);
    const isFirst = parts.length === 0;
    const sign = rounded < 0 ? (isFirst ? "-" : " - ") : isFirst ? "" : " + ";
    if (variable === "") {
      parts.push(`${sign}${formatLatexNumber(absVal, 2)}`);
    } else {
      const coeffStr =
        Math.abs(absVal - 1) < EPSILON ? "" : formatLatexNumber(absVal, 2);
      parts.push(`${sign}${coeffStr}${variable}`);
    }
  }

  return parts.length === 0 ? "0 = 0" : `${parts.join("")} = 0`;
}

/**
 * Moroccan Cartesian sphere equation in KaTeX: `(x - a)^2 + (y - b)^2 + (z - c)^2 = R^2`.
 */
export function formatSphereEquationLatex(omega: Vec3, radiusR: number): string {
  const axisTerm = (coord: number, sym: string): string => {
    const r = roundTo(coord, 2);
    if (Math.abs(r) < EPSILON) return `${sym}^2`;
    if (r > 0) return `(${sym} - ${formatLatexNumber(r, 2)})^2`;
    return `(${sym} + ${formatLatexNumber(Math.abs(r), 2)})^2`;
  };
  return `${axisTerm(omega[0], "x")} + ${axisTerm(omega[1], "y")} + ${axisTerm(omega[2], "z")} = ${formatLatexNumber(radiusR * radiusR, 2)}`;
}

/**
 * Moroccan parametric line system in KaTeX with brace and `(t \in \mathbb{R})`.
 */
export function formatParametricLineLatex(originA: Vec3, dirU: Vec3): string {
  const row = (a: number, d: number, sym: string): string => {
    const aR = roundTo(a, 1);
    const dR = roundTo(d, 1);
    if (Math.abs(dR) < EPSILON) return `${sym} = ${formatLatexNumber(aR, 1)}`;
    const absD = Math.abs(dR);
    const coeff = Math.abs(absD - 1) < EPSILON ? "" : formatLatexNumber(absD, 1);
    if (Math.abs(aR) < EPSILON) {
      return `${sym} = ${dR < 0 ? "-" : ""}${coeff}t`;
    }
    const sign = dR < 0 ? " - " : " + ";
    return `${sym} = ${formatLatexNumber(aR, 1)}${sign}${coeff}t`;
  };
  return `\\begin{cases} ${row(originA[0], dirU[0], "x")} \\\\ ${row(originA[1], dirU[1], "y")} \\\\ ${row(originA[2], dirU[2], "z")} \\end{cases} \\; (t \\in \\mathbb{R})`;
}
