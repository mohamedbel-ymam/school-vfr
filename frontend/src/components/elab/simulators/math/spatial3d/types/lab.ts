export type Vec3 = [number, number, number];

export type MissionId = 1 | 2 | 3 | 4 | 5;

export type CameraPreset =
  | "perspective"
  | "topXY"
  | "frontXZ"
  | "orthogonalToPlane";

export type MentorTone = "info" | "warning" | "success" | "challenge";

export interface MentorMessage {
  id: string;
  title: string;
  body: string;
  formula?: string;
  tone: MentorTone;
}

export interface PlaneEquation {
  a: number;
  b: number;
  c: number;
  d: number;
}

export interface DotProductResult {
  dot: number;
  normU: number;
  normV: number;
  angleDeg: number;
  angleRad: number;
  projectionOnU: Vec3;
  projectionScalar: number;
  isOrthogonal: boolean;
  sign: "positive" | "zero" | "negative";
}

export interface CrossProductResult {
  cross: Vec3;
  norm: number;
  parallelogramArea: number;
  triangleArea: number;
  isCollinear: boolean;
}

export interface PlaneDistanceResult {
  distance: number;
  signedDistance: number;
  footH: Vec3;
  normalNorm: number;
  isValidPlane: boolean;
}

export type LinePlaneRelation = "intersect" | "parallel" | "contained" | "invalid";

export interface LinePlaneIntersection {
  relation: LinePlaneRelation;
  t: number | null;
  point: Vec3 | null;
  dotUN: number;
  isParallel: boolean;
  isPerpendicular: boolean;
}

export type SpherePlaneRelation = "disjoint" | "tangent" | "secant" | "invalid";

export interface SpherePlaneIntersection {
  relation: SpherePlaneRelation;
  distance: number;
  radiusR: number;
  circleCenterH: Vec3;
  circleRadius: number;
  sampleCirclePointM: Vec3;
  normalUnit: Vec3;
}

export interface LineSphereIntersection {
  A: number;
  B: number;
  C: number;
  discriminant: number;
  roots: number[];
  points: Vec3[];
  relation: "disjoint" | "tangent" | "secant" | "invalid";
}

export interface Mission3Steps {
  parallel: boolean;
  perpendicular: boolean;
  impact: boolean;
}

export interface Mission5Steps {
  tangent: boolean;
  secant: boolean;
  lineImpact: boolean;
}

export interface SpatialLabParams {
  initial_mission?: number;
  lock_mission?: boolean;
  free_mode?: boolean;
  u?: Vec3;
  v?: Vec3;
  n?: Vec3;
  plane_d?: number;
  point_a?: Vec3;
  point_b?: Vec3;
  point_c?: Vec3;
  line_dir?: Vec3;
  line_t?: number;
  omega?: Vec3;
  sphere_r?: number;
}

export interface MissionMeta {
  id: MissionId;
  shortTitle: string;
  title: string;
  topic: string;
  objectiveSummary: string;
}

export const MISSIONS_META: MissionMeta[] = [
  {
    id: 1,
    shortTitle: "M1 · Scalaire",
    title: "Le Radar d'Orthogonalité",
    topic: "Produit scalaire dans l'espace",
    objectiveSummary: "Annulez le produit scalaire pour verrouiller l'orthogonalité et révéler le plan orthogonal.",
  },
  {
    id: 2,
    shortTitle: "M2 · Plan",
    title: "La Voile et le Mât",
    topic: "Plan, vecteur normal et distance",
    objectiveSummary: "Orientez le vecteur normal, ajustez d et mesurez la distance orthogonale d(A, (P)).",
  },
  {
    id: 3,
    shortTitle: "M3 · Droite",
    title: "Tir de Précision",
    topic: "Droite paramétrique et plan",
    objectiveSummary: "Étudiez le parallélisme, la perpendicularité et le point d'intersection I de (D) et (P).",
  },
  {
    id: 4,
    shortTitle: "M4 · Vectoriel",
    title: "La Force Perpendiculaire",
    topic: "Produit vectoriel et aires",
    objectiveSummary: "Déplacez B et C pour observer le produit vectoriel, l'aire du parallélogramme et du triangle ABC.",
  },
  {
    id: 5,
    shortTitle: "M5 · Sphère",
    title: "Le Scanner Sphérique",
    topic: "Sphère, plan et droite (Examen National)",
    objectiveSummary: "Maîtrisez la tangence (d = R), le cercle section (R² = d² + r²) et le discriminant Δ.",
  },
];
