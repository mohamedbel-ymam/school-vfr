export type WorkshopId = 1 | 2 | 3 | 4 | 5;

export type CameraMode = "2D" | "3D" | "asymptotic";

export type FunctionPresetId =
  | "custom"         // User-typed custom function f(x)
  | "bac_x_ln"       // f(x) = x - 1 + ln(x)
  | "bac_x_exp"      // f(x) = (x - 1)e^x
  | "bac_exp_quot"   // f(x) = (e^x - 1)/x
  | "piecewise_k"    // Piecewise welded at x = 1 via k
  | "corner_abs"     // f(x) = |x - 1| + 0.5
  | "inflection_cub" // f(x) = 0.25x^3 - 0.75x + 1
  | "rev_sqrt"       // f(x) = sqrt(x)
  | "rev_exp"        // f(x) = 0.65 * e^(0.35x)
  | "rev_poly";      // f(x) = 0.25x^2 - 0.6x + 1.4

export type IntegralMode = "integral" | "area";

export type MentorTone = "info" | "warning" | "success" | "challenge";

export interface EulerMessage {
  id: string;
  title: string;
  body: string;
  formula?: string;
  tone: MentorTone;
}

export interface AsymptoteSpec {
  type: "vertical" | "horizontal" | "oblique" | "parabolic";
  labelTex: string;
  x?: number;
  y?: number;
  m?: number;
  p?: number;
}

export interface FunctionPresetMeta {
  id: FunctionPresetId;
  label: string;
  tex: string;
  domainTex: string;
  isBacNational: boolean;
  recommendedWorkshop: WorkshopId;
  asymptotes: AsymptoteSpec[];
}

export interface DerivativeAnalysis {
  value: number | null;
  leftDerivative: number | null;
  rightDerivative: number | null;
  derivative: number | null;
  secondDerivative: number | null;
  isCorner: boolean;
  isInflection: boolean;
  concavity: "convex" | "concave" | "inflection" | "undefined";
}

export interface TVIResult {
  continuousOnInterval: boolean;
  strictlyMonotone: boolean;
  fa: number | null;
  fb: number | null;
  productFaFb: number | null;
  applies: boolean;
  rootAlpha: number | null;
  reason: string;
}

export interface RiemannResult {
  algebraicIntegral: number;
  geometricArea: number;
  volumeOfRevolution: number;
  riemannSum: number;
  riemannArea: number;
}

export interface GrowthDuelMetrics {
  x: number;
  lnVal: number;
  powVal: number;
  expVal: number;
  logBaseVal: number;
  expBaseVal: number;
  ratioExpOverPow: number;
  ratioLnOverPow: number;
}

export interface AnalysisLabParams {
  initial_workshop?: number;
  lock_workshop?: boolean;
  preset?: FunctionPresetId;
  param_k?: number;
  bound_a?: number;
  bound_b?: number;
  x0?: number;
  duel_n?: number;
  duel_base?: number;
  riemann_n?: number;
  revolution_angle?: number;
}

export interface WorkshopMeta {
  id: WorkshopId;
  shortTitle: string;
  title: string;
  topic: string;
}

export const WORKSHOPS_META: WorkshopMeta[] = [
  {
    id: 1,
    shortTitle: "A1 · Continuité & TVI",
    title: "Le Pont Continu et le TVI",
    topic: "Limites, continuité, TVI et réciproque",
  },
  {
    id: 2,
    shortTitle: "A2 · Tangente & Infini",
    title: "Le Surf sur la Tangente",
    topic: "Dérivabilité, concavité et branches infinies",
  },
  {
    id: 3,
    shortTitle: "A3 · Duel ln / exp",
    title: "Le Duel ln vs exp",
    topic: "Croissances comparées et symétrie",
  },
  {
    id: 4,
    shortTitle: "A4 · Intégrale & Aires",
    title: "Le Sculpteur d'Aires",
    topic: "Primitives, sommes de Riemann et intégrale",
  },
  {
    id: 5,
    shortTitle: "A5 · Volume 3D",
    title: "Le Tour à Potier 3D",
    topic: "Solide de révolution (Examen National)",
  },
];
