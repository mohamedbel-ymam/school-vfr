import { create } from "zustand";
import { compileMathExpression } from "../../../core/mathExpressionParser";
import {
  analyzeAtPoint,
  clamp,
  computeIntegralsAndVolume,
  evaluatePiecewiseContinuity,
  evaluateTVI,
  formatFrNumber,
  roundTo,
} from "../engine/analysisSolver";
import { analysisSound } from "../engine/soundEngine";
import type {
  AnalysisLabParams,
  CameraMode,
  EulerMessage,
  FunctionPresetId,
  IntegralMode,
  WorkshopId,
} from "../types/analysis";

interface WorkshopDefaults {
  selectedPreset: FunctionPresetId;
  cameraMode: CameraMode;
  paramK: number;
  boundA: number;
  boundB: number;
  mirrorAngle: number;
  x0: number;
  duelN: number;
  duelBaseA: number;
  duelX: number;
  duelSymmetry: boolean;
  riemannN: number;
  primitiveC: number;
  integralMode: IntegralMode;
  revolutionAngle: number;
  sliceX: number;
  euler: EulerMessage;
}

const WORKSHOP_DEFAULTS: Record<WorkshopId, WorkshopDefaults> = {
  1: {
    selectedPreset: "piecewise_k",
    cameraMode: "2D",
    paramK: -0.4,
    boundA: -1.5,
    boundB: 2.5,
    mirrorAngle: 0,
    x0: 1,
    duelN: 1,
    duelBaseA: 2,
    duelX: 2.5,
    duelSymmetry: false,
    riemannN: 16,
    primitiveC: 0,
    integralMode: "integral",
    revolutionAngle: 0,
    sliceX: 1,
    euler: {
      id: "w1-intro",
      title: "Dr. Euler · Atelier 1 (Continuité & TVI)",
      body: "La courbe est rompue en x = 1 et la bille chute dans le vide ! Ajustez k pour souder la limite à gauche et la limite à droite, puis basculez le miroir y = x pour générer la réciproque.",
      formula: "\\lim_{x \\to 1^-} f(x) = \\lim_{x \\to 1^+} f(x) = f(1)",
      tone: "challenge",
    },
  },
  2: {
    selectedPreset: "bac_x_exp",
    cameraMode: "2D",
    paramK: 0.4,
    boundA: -2,
    boundB: 2.5,
    mirrorAngle: 0,
    x0: 0,
    duelN: 1,
    duelBaseA: 2,
    duelX: 2.5,
    duelSymmetry: false,
    riemannN: 16,
    primitiveC: 0,
    integralMode: "integral",
    revolutionAngle: 0,
    sliceX: 1,
    euler: {
      id: "w2-intro",
      title: "Dr. Euler · Atelier 2 (Tangente & Concavité)",
      body: "Pilotez le surfeur en x0 le long de la courbe : Cyan = convexe (f'' > 0), Violet = concave (f'' < 0). Activez « Voyage vers +∞ » pour révéler les branches infinies et asymptotes !",
      formula: "(T) : y = f'(x_0)(x - x_0) + f(x_0)",
      tone: "info",
    },
  },
  3: {
    selectedPreset: "bac_x_ln",
    cameraMode: "2D",
    paramK: 0.4,
    boundA: 0.5,
    boundB: 4,
    mirrorAngle: 0,
    x0: 1,
    duelN: 1,
    duelBaseA: 2,
    duelX: 2.2,
    duelSymmetry: false,
    riemannN: 16,
    primitiveC: 0,
    integralMode: "integral",
    revolutionAngle: 0,
    sliceX: 1,
    euler: {
      id: "w3-intro",
      title: "Dr. Euler · Atelier 3 (Croissances Comparées)",
      body: "Faites progresser x sur ]0 ; 20] pour observer la course entre ln(x), x^n et e^x. Remarquez le mur infranchissable en x = 0 pour ln(x) et activez la symétrie par rapport à y = x.",
      formula: "\\lim_{x \\to +\\infty} \\dfrac{e^x}{x^n} = +\\infty \\quad ; \\quad \\lim_{x \\to +\\infty} \\dfrac{\\ln(x)}{x^n} = 0",
      tone: "info",
    },
  },
  4: {
    selectedPreset: "inflection_cub",
    cameraMode: "3D",
    paramK: 0.4,
    boundA: -2.2,
    boundB: 2.2,
    mirrorAngle: 0,
    x0: 0,
    duelN: 1,
    duelBaseA: 2,
    duelX: 2,
    duelSymmetry: false,
    riemannN: 24,
    primitiveC: 0,
    integralMode: "integral",
    revolutionAngle: 0,
    sliceX: 1,
    euler: {
      id: "w4-intro",
      title: "Dr. Euler · Atelier 4 (Primitives & Intégrales)",
      body: "Augmentez le nombre de tranches N pour affiner l'intégrale. Observez les tranches bleues (+) et rouges (-), puis basculez en mode Aire |f(x)| pour éviter le piège du signe !",
      formula: "\\mathcal{A} = \\int_a^b |f(x)|\\,dx\\;\\text{u.a.}",
      tone: "challenge",
    },
  },
  5: {
    selectedPreset: "rev_sqrt",
    cameraMode: "3D",
    paramK: 0.4,
    boundA: 0,
    boundB: 4,
    mirrorAngle: 0,
    x0: 2,
    duelN: 1,
    duelBaseA: 2,
    duelX: 2,
    duelSymmetry: false,
    riemannN: 24,
    primitiveC: 0,
    integralMode: "area",
    revolutionAngle: 120,
    sliceX: 2,
    euler: {
      id: "w5-intro",
      title: "Dr. Euler · Atelier 5 (Volume de Révolution)",
      body: "Tirez le levier d'angle θ jusqu'à 360° autour de (Ox) pour sculpter le solide de révolution, puis faites coulisser le disque élémentaire de rayon r = f(x) !",
      formula: "\\mathcal{V} = \\pi \\int_a^b [f(x)]^2\\,dx\\;\\text{u.v.}",
      tone: "challenge",
    },
  },
};

export interface AnalysisStoreState {
  currentWorkshop: WorkshopId;
  lockedWorkshop: WorkshopId | null;
  selectedPreset: FunctionPresetId;
  customExpression: string;
  customError: string | null;
  isDragging: boolean;
  cameraLocked: boolean;
  cameraMode: CameraMode;
  cameraRequestId: number;
  boardMode: boolean;
  isMuted: boolean;

  // Workshop parameters
  paramK: number;
  boundA: number;
  boundB: number;
  mirrorAngle: number; // 0..180 deg
  x0: number;
  duelN: number; // 1 | 2 | 3
  duelBaseA: number;
  duelX: number; // (0, 20]
  duelSymmetry: boolean;
  riemannN: number; // 4..200
  primitiveC: number;
  integralMode: IntegralMode;
  revolutionAngle: number; // 0..360 deg
  sliceX: number;

  // Validation & edge triggers
  completedWorkshops: Record<WorkshopId, boolean>;
  wasWelded: boolean;
  wasInflection: boolean;
  wasFullRevolution: boolean;
  inflectionFlashNonce: number;
  weldSparkNonce: number;
  euler: EulerMessage;

  // Actions
  setWorkshop: (w: WorkshopId) => void;
  setPreset: (preset: FunctionPresetId) => void;
  setCustomExpression: (expr: string) => void;
  setDragging: (dragging: boolean) => void;
  toggleCameraLocked: () => void;
  requestAutoFrame: () => void;
  setCameraMode: (mode: CameraMode) => void;
  toggleBoardMode: () => void;
  setBoardMode: (enabled: boolean) => void;
  toggleMute: () => void;

  setParamK: (k: number) => void;
  setBoundA: (a: number) => void;
  setBoundB: (b: number) => void;
  setMirrorAngle: (deg: number) => void;
  setX0: (x: number) => void;
  setDuelN: (n: number) => void;
  setDuelBaseA: (base: number) => void;
  setDuelX: (x: number) => void;
  toggleDuelSymmetry: () => void;
  setRiemannN: (n: number) => void;
  setPrimitiveC: (c: number) => void;
  setIntegralMode: (mode: IntegralMode) => void;
  setRevolutionAngle: (deg: number) => void;
  setSliceX: (x: number) => void;

  initFromParams: (params?: AnalysisLabParams) => void;
  resetCurrentWorkshop: () => void;
}

export const useAnalysisStore = create<AnalysisStoreState>((set, get) => ({
  currentWorkshop: 1,
  lockedWorkshop: null,
  customExpression: "x^2 - 2x - 1",
  customError: null,
  isDragging: false,
  cameraLocked: false,
  cameraRequestId: 0,
  boardMode: false,
  isMuted: false,

  ...WORKSHOP_DEFAULTS[1],

  completedWorkshops: { 1: false, 2: false, 3: false, 4: false, 5: false },
  wasWelded: false,
  wasInflection: false,
  wasFullRevolution: false,
  inflectionFlashNonce: 0,
  weldSparkNonce: 0,

  setWorkshop: (w) => {
    const def = WORKSHOP_DEFAULTS[w];
    analysisSound.stopContinuous();
    set((s) => ({
      currentWorkshop: w,
      ...def,
      wasWelded: false,
      wasInflection: false,
      wasFullRevolution: false,
      cameraRequestId: s.cameraRequestId + 1,
    }));
  },

  setPreset: (preset) => {
    set((s) => {
      const nextA = preset === "bac_x_ln" ? 0.4 : preset === "rev_sqrt" ? 0 : s.boundA;
      const nextB = preset === "bac_x_ln" ? 3.5 : preset === "rev_sqrt" ? 4 : s.boundB;
      const nextX0 = preset === "bac_x_ln" ? 1 : preset === "rev_sqrt" ? 1.5 : 0;
      const sliceX = clamp(s.sliceX, Math.min(nextA, nextB), Math.max(nextA, nextB));
      return {
        selectedPreset: preset,
        boundA: nextA,
        boundB: nextB,
        x0: nextX0,
        sliceX,
      };
    });
  },

  setCustomExpression: (expr) => {
    const compiled = compileMathExpression(expr);
    if (!compiled.ok) {
      set({ customExpression: expr, customError: compiled.error });
      return;
    }
    set({
      customExpression: expr,
      customError: null,
      selectedPreset: "custom",
    });
  },

  setDragging: (dragging) => set({ isDragging: dragging }),

  toggleCameraLocked: () => set((s) => ({ cameraLocked: !s.cameraLocked })),

  requestAutoFrame: () =>
    set((s) => ({
      cameraRequestId: s.cameraRequestId + 1,
    })),

  setCameraMode: (mode) =>
    set((s) => ({
      cameraMode: mode,
      cameraRequestId: s.cameraRequestId + 1,
      euler:
        mode === "asymptotic"
          ? {
              id: "asymptotic-zoom",
              title: "Loupe Asymptotique · Voyage vers +∞",
              body: "Dézoom à grande échelle activé ! Observez comment la courbe (Cf) épouse ses asymptotes néon ou sa branche parabolique lorsque x tend vers l'infini.",
              formula: "\\lim_{x \\to \\pm\\infty} [f(x) - (ax + b)] = 0",
              tone: "info",
            }
          : s.euler,
    })),

  toggleBoardMode: () => set((s) => ({ boardMode: !s.boardMode })),
  setBoardMode: (enabled) => set({ boardMode: enabled }),

  toggleMute: () =>
    set((s) => {
      const next = !s.isMuted;
      analysisSound.setMuted(next);
      return { isMuted: next };
    }),

  setParamK: (k) => {
    const val = roundTo(clamp(k, -2, 2), 2);
    const state = get();
    const cont = evaluatePiecewiseContinuity(val);
    const completed = { ...state.completedWorkshops };
    let patch: Partial<AnalysisStoreState> = { paramK: val };

    if (cont.isContinuous && !state.wasWelded) {
      analysisSound.playWeldChime();
      completed[1] = true;
      patch = {
        ...patch,
        wasWelded: true,
        weldSparkNonce: state.weldSparkNonce + 1,
        completedWorkshops: completed,
        euler: {
          id: "w1-welded",
          title: "Soudure de continuité réussie !",
          body: "Parfait ! Pour k = 0,4, la limite à gauche vaut 1 et égale la limite à droite et f(1). Le pont est continu : vous pouvez désormais basculer le miroir y = x en 3D pour révéler la fonction réciproque !",
          formula: "\\lim_{x\\to 1^-} f(x) = \\lim_{x\\to 1^+} f(x) = f(1) = 1",
          tone: "success",
        },
      };
    } else if (!cont.isContinuous && state.wasWelded) {
      patch.wasWelded = false;
    }

    set(patch);
  },

  setBoundA: (a) => {
    const state = get();
    const minVal = state.selectedPreset === "bac_x_ln" ? 0.01 : state.selectedPreset === "rev_sqrt" ? 0 : -10000;
    if (a < minVal) analysisSound.playBlockBeep();
    const val = roundTo(clamp(a, minVal, 10000), 3);
    const tvi = evaluateTVI(state.selectedPreset, val, state.boundB, {
      k: state.paramK,
      customExpr: state.customExpression,
    });
    const sliceX = clamp(state.sliceX, Math.min(val, state.boundB), Math.max(val, state.boundB));
    const patch: Partial<AnalysisStoreState> = { boundA: val, sliceX };

    if (state.currentWorkshop === 1) {
      if (!tvi.continuousOnInterval) {
        patch.euler = {
          id: "w1-tvi-disc",
          title: "Piège du TVI : Discontinuité !",
          body: "Attention ! Même si f(a) et f(b) sont de signes opposés, le TVI exige impérativement la CONTINUITÉ sur [a ; b]. Soudez d'abord la courbe avec k = 0,4.",
          formula: "f \\text{ continue sur } [a\\,;\\,b] \\text{ (condition indispensable)}",
          tone: "warning",
        };
      } else if (tvi.applies && tvi.rootAlpha !== null) {
        analysisSound.playWeldChime();
        patch.euler = {
          id: "w1-tvi-ok",
          title: "TVI validé · Racine unique α détectée !",
          body: `f est continue sur [a ; b] et f(a) × f(b) ≤ 0 : l'équation f(x) = 0 admet la solution α ≈ ${formatFrNumber(tvi.rootAlpha, 2)}.`,
          formula: `f(a)\\times f(b) < 0 \\implies \\exists!\\,\\alpha \\in ]a\\,;\\,b[\\,,\\; f(\\alpha) = 0`,
          tone: "success",
        };
      } else if (tvi.productFaFb !== null && tvi.productFaFb > 0) {
        patch.euler = {
          id: "w1-tvi-same-sign",
          title: "Alerte TVI : Même signe aux bornes",
          body: "f(a) et f(b) ont le même signe (f(a) × f(b) > 0). Déplacez a ou b pour encadrer l'axe des abscisses.",
          formula: "f(a) \\times f(b) > 0 \\implies \\text{TVI non applicable}",
          tone: "warning",
        };
      }
    }

    set(patch);
  },

  setBoundB: (b) => {
    const state = get();
    const minVal = state.selectedPreset === "bac_x_ln" ? 0.01 : state.selectedPreset === "rev_sqrt" ? 0 : -10000;
    if (b < minVal) analysisSound.playBlockBeep();
    const val = roundTo(clamp(b, minVal, 10000), 3);
    const tvi = evaluateTVI(state.selectedPreset, state.boundA, val, {
      k: state.paramK,
      customExpr: state.customExpression,
    });
    const sliceX = clamp(state.sliceX, Math.min(state.boundA, val), Math.max(state.boundA, val));
    const patch: Partial<AnalysisStoreState> = { boundB: val, sliceX };

    if (state.currentWorkshop === 1 && tvi.applies && tvi.rootAlpha !== null) {
      analysisSound.playWeldChime();
      patch.euler = {
        id: "w1-tvi-ok-b",
        title: "TVI validé · Solution α localisée !",
        body: `f est continue sur [a ; b] et change de signe : la racine vaut α ≈ ${formatFrNumber(tvi.rootAlpha, 2)}.`,
        formula: `\\alpha \\approx ${formatFrNumber(tvi.rootAlpha, 2).replace(",", "{,}")}`,
        tone: "success",
      };
    }

    set(patch);
  },

  setMirrorAngle: (deg) => {
    const val = roundTo(clamp(deg, 0, 180), 0);
    const state = get();
    const completed = { ...state.completedWorkshops };
    const patch: Partial<AnalysisStoreState> = {
      mirrorAngle: val,
      cameraMode: val > 5 ? "3D" : state.cameraMode,
    };

    if (val >= 175) {
      analysisSound.playWeldChime();
      completed[1] = true;
      patch.completedWorkshops = completed;
      patch.euler = {
        id: "w1-inverse-ok",
        title: "Courbe réciproque générée par symétrie !",
        body: "Dans un repère orthonormé, (Cf⁻¹) est le symétrique exact de (Cf) par rapport à la première bissectrice (Δ) : y = x.",
        formula: "M(x\\,;\\,y) \\in (C_f) \\iff M'(y\\,;\\,x) \\in (C_{f^{-1}})",
        tone: "success",
      };
    }

    set(patch);
  },

  setX0: (x) => {
    const state = get();
    const minX = state.selectedPreset === "bac_x_ln" ? 0.01 : -10000;
    if (x < minX) {
      analysisSound.playBlockBeep();
      set({
        euler: {
          id: "w2-domain-block",
          title: "Mur du Domaine de Définition !",
          body: "La fonction ln(x) n'est définie que sur ]0 ; +∞[. Impossible de franchir la barrière x = 0 !",
          formula: "D_{\\ln} = ]0\\,;\\,+\\infty[",
          tone: "warning",
        },
      });
      return;
    }

    const val = roundTo(clamp(x, minX, 10000), 3);
    const info = analyzeAtPoint(state.selectedPreset, val, {
      k: state.paramK,
      customExpr: state.customExpression,
    });
    const completed = { ...state.completedWorkshops };
    const patch: Partial<AnalysisStoreState> = { x0: val };

    if (info.isCorner) {
      analysisSound.playBlockBeep();
      patch.euler = {
        id: "w2-corner",
        title: "Point anguleux : non dérivable !",
        body: "Les nombres dérivés à gauche et à droite sont différents : la tangente saute brusquement et f n'est pas dérivable en ce point.",
        formula: "f'_g(x_0) \\neq f'_d(x_0) \\implies f \\text{ non dérivable en } x_0",
        tone: "warning",
      };
    } else if (info.derivative !== null) {
      analysisSound.updateSlopeTone(info.derivative, true);
    }

    if (info.isInflection && !state.wasInflection) {
      analysisSound.playWeldChime();
      completed[2] = true;
      patch.wasInflection = true;
      patch.inflectionFlashNonce = state.inflectionFlashNonce + 1;
      patch.completedWorkshops = completed;
      patch.euler = {
        id: "w2-inflection",
        title: "Point d'inflexion traversé !",
        body: "Flash blanc ! En ce point, f''(x0) s'annule en changeant de signe : la courbe passe de concave à convexe et la tangente traverse la courbe.",
        formula: "f''(x_0) = 0 \\text{ avec changement de signe}",
        tone: "success",
      };
    } else if (!info.isInflection && state.wasInflection) {
      patch.wasInflection = false;
    }

    set(patch);
  },

  setDuelN: (n) => set({ duelN: clamp(Math.round(n), 1, 10) }),
  setDuelBaseA: (base) => set({ duelBaseA: roundTo(clamp(base, 0.1, 100), 3) }),

  setDuelX: (x) => {
    if (x <= 0.01) {
      analysisSound.playBlockBeep();
    }
    const val = roundTo(clamp(x, 0.01, 1000000), 3);
    const state = get();
    const completed = { ...state.completedWorkshops };
    const patch: Partial<AnalysisStoreState> = { duelX: val };

    if (val >= 7 && !completed[3]) {
      completed[3] = true;
      analysisSound.playWeldChime();
      patch.completedWorkshops = completed;
      patch.euler = {
        id: "w3-growth-ok",
        title: "Croissances comparées confirmées !",
        body: "L'exponentielle e^x l'emporte toujours sur toute puissance x^n, qui l'emporte elle-même largement sur ln(x) au voisinage de +∞.",
        formula: "\\ln(x) \\ll x^n \\ll e^x \\quad (x \\to +\\infty)",
        tone: "success",
      };
    }
    set(patch);
  },

  toggleDuelSymmetry: () =>
    set((s) => ({
      duelSymmetry: !s.duelSymmetry,
      euler: !s.duelSymmetry
        ? {
            id: "w3-sym-on",
            title: "Symétrie parfaite ln(x) et e^x",
            body: "Les courbes de ln et exp sont exactement symétriques par rapport à la première bissectrice y = x car elles sont réciproques l'une de l'autre.",
            formula: "y = e^x \\iff x = \\ln(y) \\quad (y > 0)",
            tone: "info",
          }
        : s.euler,
    })),

  setRiemannN: (n) => {
    const val = clamp(Math.round(n), 4, 200);
    const state = get();
    const completed = { ...state.completedWorkshops };
    const patch: Partial<AnalysisStoreState> = { riemannN: val };
    if (val >= 80 && !completed[4]) {
      completed[4] = true;
      patch.completedWorkshops = completed;
    }
    set(patch);
  },

  setPrimitiveC: (c) => set({ primitiveC: roundTo(clamp(c, -1000, 1000), 3) }),

  setIntegralMode: (mode) => {
    const state = get();
    const res = computeIntegralsAndVolume(
      state.selectedPreset,
      state.boundA,
      state.boundB,
      state.riemannN,
      { k: state.paramK, customExpr: state.customExpression }
    );
    const completed = { ...state.completedWorkshops };
    if (mode === "area") {
      completed[4] = true;
      analysisSound.playWeldChime();
    }

    set({
      integralMode: mode,
      completedWorkshops: completed,
      euler:
        mode === "area"
          ? {
              id: "w4-area-mode",
              title: "Mode Aire géométrique |f(x)| activé !",
              body: `Les tranches rouges négatives s'inversent pour s'additionner positivement. L'aire totale vaut ${formatFrNumber(res.geometricArea, 2)} u.a. (contre ${formatFrNumber(res.algebraicIntegral, 2)} pour l'intégrale algébrique).`,
              formula: "\\mathcal{A} = \\int_a^b |f(x)|\\,dx \\ge 0\\;\\text{u.a.}",
              tone: "success",
            }
          : {
              id: "w4-integral-trap",
              title: "Piège classique : Intégrale vs Aire",
              body: "En mode Intégrale algébrique, les zones rouges situées sous l'axe (Ox) comptent NÉGATIVEMENT ! Pensez toujours à la valeur absolue pour une aire.",
              formula: "f(x) \\le 0 \\implies \\int_a^b f(x)\\,dx \\le 0",
              tone: "warning",
            },
    });
  },

  setRevolutionAngle: (deg) => {
    const val = roundTo(clamp(deg, 0, 360), 0);
    const state = get();
    analysisSound.updateLatheHum(val, val > 0 && val < 360);
    const completed = { ...state.completedWorkshops };
    const patch: Partial<AnalysisStoreState> = {
      revolutionAngle: val,
      cameraMode: "3D",
    };

    if (val >= 360 && !state.wasFullRevolution) {
      analysisSound.playWeldChime();
      completed[5] = true;
      const res = computeIntegralsAndVolume(
        state.selectedPreset,
        state.boundA,
        state.boundB,
        state.riemannN,
        { k: state.paramK, customExpr: state.customExpression }
      );
      patch.wasFullRevolution = true;
      patch.completedWorkshops = completed;
      patch.euler = {
        id: "w5-complete",
        title: "Révolution 360° complète · Volume validé !",
        body: `Magnifique ! Le solide engendré autour de (Ox) a pour volume exact V ≈ ${formatFrNumber(res.volumeOfRevolution, 2)} u.v. Faites coulisser le disque élémentaire pour observer son aire π[f(x)]².`,
        formula: "\\mathcal{V} = \\pi \\int_a^b [f(x)]^2\\,dx\\;\\text{u.v.}",
        tone: "success",
      };
    } else if (val < 355 && state.wasFullRevolution) {
      patch.wasFullRevolution = false;
    }

    set(patch);
  },

  setSliceX: (x) => {
    const state = get();
    const lo = Math.min(state.boundA, state.boundB);
    const hi = Math.max(state.boundA, state.boundB);
    set({ sliceX: roundTo(clamp(x, lo, hi), 2) });
  },

  initFromParams: (params) => {
    const rawW = Number(params?.initial_workshop ?? 1);
    const w: WorkshopId = rawW >= 1 && rawW <= 5 ? (rawW as WorkshopId) : 1;
    const def = WORKSHOP_DEFAULTS[w];
    set((s) => ({
      currentWorkshop: w,
      lockedWorkshop: params?.lock_workshop ? w : null,
      ...def,
      selectedPreset: params?.preset ?? def.selectedPreset,
      paramK: typeof params?.param_k === "number" ? params.param_k : def.paramK,
      boundA: typeof params?.bound_a === "number" ? params.bound_a : def.boundA,
      boundB: typeof params?.bound_b === "number" ? params.bound_b : def.boundB,
      x0: typeof params?.x0 === "number" ? params.x0 : def.x0,
      duelN: typeof params?.duel_n === "number" ? params.duel_n : def.duelN,
      duelBaseA: typeof params?.duel_base === "number" ? params.duel_base : def.duelBaseA,
      riemannN: typeof params?.riemann_n === "number" ? params.riemann_n : def.riemannN,
      revolutionAngle:
        typeof params?.revolution_angle === "number"
          ? params.revolution_angle
          : def.revolutionAngle,
      wasWelded: false,
      wasInflection: false,
      wasFullRevolution: false,
      cameraRequestId: s.cameraRequestId + 1,
    }));
  },

  resetCurrentWorkshop: () => {
    const w = get().currentWorkshop;
    get().setWorkshop(w);
  },
}));
