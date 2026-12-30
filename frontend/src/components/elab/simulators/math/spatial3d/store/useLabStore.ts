import { create } from "zustand";
import {
  computeCrossProduct,
  computeDotProduct,
  distanceBetween,
  formatFrNumber,
  intersectLinePlane,
  intersectLineSphere,
  intersectSpherePlane,
  linePointAt,
  planeFromNormalAndD,
  pointToPlaneProjection,
  roundTo,
  snapVec3,
} from "../engine/geometrySolver";
import { soundEngine } from "../engine/soundEngine";
import type {
  CameraPreset,
  MentorMessage,
  Mission3Steps,
  Mission5Steps,
  MissionId,
  SpatialLabParams,
  Vec3,
} from "../types/lab";

interface MissionPresetState {
  u: Vec3;
  v: Vec3;
  n: Vec3;
  planeD: number;
  pointA: Vec3;
  pointB: Vec3;
  pointC: Vec3;
  lineDir: Vec3;
  lineT: number;
  omega: Vec3;
  sphereR: number;
  mentor: MentorMessage;
}

const MISSION_PRESETS: Record<MissionId, MissionPresetState> = {
  1: {
    u: [3, 1, 1],
    v: [1, 2, 2],
    n: [0, 0, 1],
    planeD: 0,
    pointA: [0, 0, 0],
    pointB: [3, 0, 0],
    pointC: [0, 3, 0],
    lineDir: [1, 1, 0],
    lineT: 0,
    omega: [0, 0, 2],
    sphereR: 2.5,
    mentor: {
      id: "m1-intro",
      title: "Dr. Khawarizmi · Mission 1",
      body: "Déplacez l'extrémité du vecteur v autour de l'origine O pour annuler le produit scalaire et déclencher le verrouillage orthogonal.",
      formula: "\\vec{u} \\perp \\vec{v} \\iff xx' + yy' + zz' = 0",
      tone: "info",
    },
  },
  2: {
    u: [2, 1, 0],
    v: [-1, 2, 0],
    n: [1, 1, 2],
    planeD: -2,
    pointA: [2, 2, 3],
    pointB: [3, 0, 0],
    pointC: [0, 3, 0],
    lineDir: [1, 0, -1],
    lineT: 0,
    omega: [0, 0, 2],
    sphereR: 2.5,
    mentor: {
      id: "m2-intro",
      title: "Dr. Khawarizmi · Mission 2",
      body: "Le vecteur normal n(a ; b ; c) oriente le plan (P). Déplacez le point A ou faites varier d pour observer le projeté orthogonal H et la distance d(A, (P)).",
      formula: "d(A,(P)) = \\dfrac{|ax_A + by_A + cz_A + d|}{\\sqrt{a^2 + b^2 + c^2}}",
      tone: "info",
    },
  },
  3: {
    u: [2, 1, 0],
    v: [0, 2, 1],
    n: [0, 0, 1],
    planeD: -1,
    pointA: [-2, -1, 3],
    pointB: [3, 0, 0],
    pointC: [0, 3, 0],
    lineDir: [1, 1, -1],
    lineT: 0,
    omega: [0, 0, 2],
    sphereR: 2.5,
    mentor: {
      id: "m3-intro",
      title: "Dr. Khawarizmi · Mission 3",
      body: "Trois objectifs : (1) rendre (D) parallèle à (P), (2) rendre (D) perpendiculaire à (P), puis (3) ajuster le paramètre t pour amener M(t) sur le point d'intersection I.",
      formula: "(D) \\parallel (P) \\iff \\vec{u} \\cdot \\vec{n} = 0 \\quad ; \\quad (D) \\perp (P) \\iff \\vec{u} \\wedge \\vec{n} = \\vec{0}",
      tone: "challenge",
    },
  },
  4: {
    u: [3, 0, 0],
    v: [0, 3, 0],
    n: [0, 0, 1],
    planeD: 0,
    pointA: [0, 0, 0],
    pointB: [3, 1, 0],
    pointC: [1, 3, 1],
    lineDir: [1, 0, 0],
    lineT: 0,
    omega: [0, 0, 2],
    sphereR: 2.5,
    mentor: {
      id: "m4-intro",
      title: "Dr. Khawarizmi · Mission 4",
      body: "Déplacez les points B et C pour observer le produit vectoriel de AB et AC ainsi que l'aire du parallélogramme et du triangle ABC. Que se passe-t-il si A, B et C s'alignent ?",
      formula: "\\mathcal{A}(ABC) = \\dfrac{1}{2}\\,\\|\\overrightarrow{AB} \\wedge \\overrightarrow{AC}\\|",
      tone: "info",
    },
  },
  5: {
    u: [2, 1, 0],
    v: [0, 2, 1],
    n: [0, 0, 1],
    planeD: -1,
    pointA: [-4, 0, 2],
    pointB: [3, 0, 0],
    pointC: [0, 3, 0],
    lineDir: [1, 0.25, 0],
    lineT: 2,
    omega: [0, 0, 2],
    sphereR: 2.5,
    mentor: {
      id: "m5-intro",
      title: "Dr. Khawarizmi · Mission 5 (Examen National)",
      body: "Faites varier le paramètre d du plan (P) et le rayon R de la sphère (S) pour observer les 3 cas (d > R, tangence d = R, cercle pour d < R), puis orientez la droite (D).",
      formula: "d < R \\implies r = \\sqrt{R^2 - d^2} \\quad ; \\quad \\Delta = B^2 - 4AC",
      tone: "challenge",
    },
  },
};

export interface LabStoreState {
  currentMission: MissionId;
  lockedMission: MissionId | null;
  freeMode: boolean;
  boardMode: boolean;
  snapToGrid: boolean;
  isMuted: boolean;
  isDragging: boolean;
  cameraLocked: boolean;
  cameraPreset: CameraPreset;
  cameraRequestId: number;

  // Geometry state (math coordinate system: X Red, Y Green, Z Blue UP)
  u: Vec3;
  v: Vec3;
  n: Vec3;
  planeD: number;
  pointA: Vec3;
  pointB: Vec3;
  pointC: Vec3;
  lineDir: Vec3;
  lineT: number;
  omega: Vec3;
  sphereR: number;

  // Progression & Edge-triggered audio/effects flags
  completedMissions: Record<MissionId, boolean>;
  mission3Steps: Mission3Steps;
  mission5Steps: Mission5Steps;
  wasOrthogonal: boolean;
  wasCollinear: boolean;
  wasTangent: boolean;
  shockwaveNonce: number;
  lastModifiedField: string;
  mentor: MentorMessage;

  // Actions
  setMission: (mission: MissionId) => void;
  toggleFreeMode: () => void;
  toggleBoardMode: () => void;
  setBoardMode: (enabled: boolean) => void;
  toggleSnapToGrid: () => void;
  toggleMute: () => void;
  setDragging: (dragging: boolean) => void;
  toggleCameraLocked: () => void;
  requestAutoFrame: () => void;
  setCameraPreset: (preset: CameraPreset) => void;

  setU: (vec: Vec3) => void;
  setV: (vec: Vec3) => void;
  setN: (vec: Vec3) => void;
  setPlaneD: (d: number) => void;
  setPointA: (p: Vec3) => void;
  setPointB: (p: Vec3) => void;
  setPointC: (p: Vec3) => void;
  setLineDir: (vec: Vec3) => void;
  setLineT: (t: number) => void;
  setOmega: (p: Vec3) => void;
  setSphereR: (r: number) => void;

  initFromParams: (params?: SpatialLabParams) => void;
  resetCurrentMission: () => void;
}

function didIntegerCross(prev: Vec3, next: Vec3): boolean {
  return (
    Math.round(prev[0]) !== Math.round(next[0]) ||
    Math.round(prev[1]) !== Math.round(next[1]) ||
    Math.round(prev[2]) !== Math.round(next[2])
  );
}

function evaluateProgress(state: LabStoreState): Partial<LabStoreState> {
  const patch: Partial<LabStoreState> = {};
  const completed = { ...state.completedMissions };

  // Mission 1: Orthogonality radar
  if (state.currentMission === 1 || state.freeMode) {
    const dotRes = computeDotProduct(state.u, state.v);
    if (dotRes.isOrthogonal && !state.wasOrthogonal) {
      soundEngine.playChime();
      patch.wasOrthogonal = true;
      patch.shockwaveNonce = state.shockwaveNonce + 1;
      if (!completed[1]) {
        completed[1] = true;
        patch.completedMissions = completed;
        soundEngine.playSuccess();
      }
      patch.mentor = {
        id: "m1-ortho-ok",
        title: "Verrouillage orthogonal réussi !",
        body: "Excellent ! Le produit scalaire est nul donc l'angle mesure 90°. Le disque translucide représente le plan vectoriel orthogonal au vecteur u.",
        formula: "\\vec{u} \\cdot \\vec{v} = 0 \\iff \\vec{u} \\perp \\vec{v}",
        tone: "success",
      };
    } else if (!dotRes.isOrthogonal && state.wasOrthogonal) {
      patch.wasOrthogonal = false;
    }
  }

  // Mission 2: Plane, Normal & Distance
  if (state.currentMission === 2) {
    const plane = planeFromNormalAndD(state.n, state.planeD);
    const dist = pointToPlaneProjection(state.pointA, plane);
    if (dist.isValidPlane && dist.distance < 0.12) {
      if (!completed[2]) {
        completed[2] = true;
        patch.completedMissions = completed;
        soundEngine.playSuccess();
      }
      patch.mentor = {
        id: "m2-on-plane",
        title: "Le point A appartient au plan (P) !",
        body: "Bravo ! Lorsque d(A, (P)) = 0, le point A est confondu avec son projeté orthogonal H : ses coordonnées vérifient l'équation cartésienne du plan.",
        formula: "A \\in (P) \\iff ax_A + by_A + cz_A + d = 0",
        tone: "success",
      };
    } else if (
      dist.isValidPlane &&
      !completed[2] &&
      (state.lastModifiedField === "n" ||
        state.lastModifiedField === "planeD" ||
        state.lastModifiedField === "pointA")
    ) {
      if (Math.abs(dist.distance - 2) < 0.15) {
        completed[2] = true;
        patch.completedMissions = completed;
        soundEngine.playSuccess();
        patch.mentor = {
          id: "m2-dist-2",
          title: "Mission 2 validée · Distance d(A, (P))",
          body: `Parfait ! Le segment [AH] est toujours colinéaire au vecteur normal et sa longueur vaut exactement ${formatFrNumber(dist.distance, 2)} u. Vous pouvez aussi poser A sur (P) pour annuler la distance.`,
          formula: "\\overrightarrow{AH} \\perp (P) \\quad \\text{et} \\quad d(A,(P)) = AH",
          tone: "success",
        };
      }
    }
  }

  // Mission 3: Parametric line & plane intersection + cognitive trap detection
  if (state.currentMission === 3) {
    const plane = planeFromNormalAndD(state.n, state.planeD);
    const inter = intersectLinePlane(state.pointA, state.lineDir, plane);
    const m3: Mission3Steps = { ...state.mission3Steps };
    let changedSteps = false;

    // Cognitive trap alert: if student hasn't unlocked parallel yet and makes u collinear to n
    if (inter.isPerpendicular && !m3.perpendicular) {
      m3.perpendicular = true;
      changedSteps = true;
      soundEngine.playChime();
      if (!m3.parallel) {
        patch.mentor = {
          id: "m3-trap-perp",
          title: "Attention au piège classique de l'Examen National !",
          body: "Vous avez rendu le vecteur directeur colinéaire au vecteur normal : cela rend la droite (D) PERPENDICULAIRE à (P) (étape 2 validée). Pour la rendre PARALLÈLE à (P), leur produit scalaire doit être nul.",
          formula: "\\vec{u} \\wedge \\vec{n} = \\vec{0} \\implies (D) \\perp (P) \\quad ; \\quad \\vec{u} \\cdot \\vec{n} = 0 \\implies (D) \\parallel (P)",
          tone: "warning",
        };
      } else {
        patch.mentor = {
          id: "m3-perp-ok",
          title: "Étape 2 validée : (D) perpendiculaire à (P)",
          body: "Parfait ! Le vecteur directeur et le vecteur normal sont colinéaires : la droite (D) coupe le plan perpendiculairement. Ajustez maintenant t pour poser M(t) sur le point d'intersection I.",
          formula: "\\vec{u} \\wedge \\vec{n} = \\vec{0} \\iff (D) \\perp (P)",
          tone: "success",
        };
      }
    } else if (inter.isParallel && !m3.parallel) {
      m3.parallel = true;
      changedSteps = true;
      soundEngine.playChime();
      patch.mentor = {
        id: "m3-parallel-ok",
        title: "Étape 1 validée : (D) parallèle à (P)",
        body: "Excellent réflexe ! Comme le produit scalaire est nul, la droite (D) est parallèle au plan (P). Essayez maintenant de la rendre perpendiculaire puis touchez le point d'intersection I.",
        formula: "\\vec{u} \\cdot \\vec{n} = 0 \\iff (D) \\parallel (P)",
        tone: "success",
      };
    }

    if (inter.relation === "intersect" && inter.point) {
      const mPos = linePointAt(state.pointA, state.lineDir, state.lineT);
      const distToImpact = distanceBetween(mPos, inter.point);
      if (distToImpact < 0.22 && !m3.impact) {
        m3.impact = true;
        changedSteps = true;
        soundEngine.playChime();
        patch.mentor = {
          id: "m3-impact-ok",
          title: "Point d'intersection I atteint !",
          body: `Exact ! Pour t = ${formatFrNumber(inter.t ?? 0, 2)}, le point M(t) vérifie l'équation cartésienne du plan (P).`,
          formula: "a(x_A + \\alpha t) + b(y_A + \\beta t) + c(z_A + \\gamma t) + d = 0",
          tone: "success",
        };
      }
    }

    if (changedSteps) {
      patch.mission3Steps = m3;
      if (m3.parallel && m3.perpendicular && m3.impact && !completed[3]) {
        completed[3] = true;
        patch.completedMissions = completed;
        soundEngine.playSuccess();
        patch.mentor = {
          id: "m3-complete",
          title: "Mission 3 accomplie à 100 % !",
          body: "Parallélisme, perpendicularité et intersection droite-plan maîtrisés selon les critères du Baccalauréat marocain.",
          formula: "I = (D) \\cap (P)",
          tone: "success",
        };
      }
    }
  }

  // Mission 4: Cross product & Areas + Collinearity alert
  if (state.currentMission === 4) {
    const crossRes = computeCrossProduct(state.pointA, state.pointB, state.pointC);
    if (crossRes.isCollinear && !state.wasCollinear) {
      soundEngine.playError();
      patch.wasCollinear = true;
      patch.mentor = {
        id: "m4-collinear",
        title: "Alerte géométrique : points alignés !",
        body: "Les vecteurs AB et AC sont colinéaires : leur produit vectoriel est nul et l'aire du triangle ABC vaut 0.",
        formula: "A, B, C \\text{ alignés} \\iff \\overrightarrow{AB} \\wedge \\overrightarrow{AC} = \\vec{0}",
        tone: "warning",
      };
    } else if (!crossRes.isCollinear && state.wasCollinear) {
      patch.wasCollinear = false;
    }

    if (!crossRes.isCollinear && crossRes.triangleArea >= 4.0 && !completed[4]) {
      completed[4] = true;
      patch.completedMissions = completed;
      soundEngine.playSuccess();
      patch.mentor = {
        id: "m4-complete",
        title: "Mission 4 validée · Produit vectoriel et aires",
        body: `Superbe ! L'aire du parallélogramme vaut ${formatFrNumber(crossRes.parallelogramArea, 2)} u² et celle du triangle ABC exactement la moitié (${formatFrNumber(crossRes.triangleArea, 2)} u²).`,
        formula: "\\vec{n} = \\overrightarrow{AB} \\wedge \\overrightarrow{AC} \\quad ; \\quad \\mathcal{A}(ABC) = \\dfrac{1}{2}\\,\\|\\vec{n}\\|",
        tone: "success",
      };
    }
  }

  // Mission 5: Sphere-Plane & Line-Sphere (Boss de l'Examen)
  if (state.currentMission === 5 || state.freeMode) {
    const plane = planeFromNormalAndD(state.n, state.planeD);
    const sp = intersectSpherePlane(state.omega, state.sphereR, plane);
    const ls = intersectLineSphere(state.pointA, state.lineDir, state.omega, state.sphereR);
    const m5: Mission5Steps = { ...state.mission5Steps };
    let changedM5 = false;

    if (sp.relation === "tangent" && !state.wasTangent) {
      soundEngine.playChime();
      patch.wasTangent = true;
      if (!m5.tangent) {
        m5.tangent = true;
        changedM5 = true;
      }
      patch.mentor = {
        id: "m5-tangent",
        title: "Réflexe Examen National : Plan tangent détecté !",
        body: "Halo doré verrouillé ! Lorsque d(Ω, (P)) = R, le plan (P) est tangent à la sphère (S) au point unique H (projeté orthogonal de Ω sur (P)).",
        formula: "(P) \\text{ tangent à } (S) \\iff d(\\Omega,(P)) = R",
        tone: "success",
      };
    } else if (sp.relation !== "tangent" && state.wasTangent) {
      patch.wasTangent = false;
    }

    if (sp.relation === "secant" && sp.circleRadius > 0.4 && !m5.secant && state.currentMission === 5) {
      m5.secant = true;
      changedM5 = true;
      patch.mentor = {
        id: "m5-secant",
        title: "Section circulaire et triangle rectangle ΩHM",
        body: `Le plan (P) coupe la sphère (S) selon un cercle (C) de centre H et de rayon r = ${formatFrNumber(sp.circleRadius, 2)}. Observez le triangle rectangle ΩHM à l'intérieur.`,
        formula: "R^2 = d^2 + r^2 \\iff r = \\sqrt{R^2 - d^2}",
        tone: "info",
      };
    }

    if (
      (ls.relation === "secant" || ls.relation === "tangent") &&
      !m5.lineImpact &&
      state.currentMission === 5 &&
      (state.lastModifiedField === "lineDir" ||
        state.lastModifiedField === "pointA" ||
        state.lastModifiedField === "sphereR")
    ) {
      m5.lineImpact = true;
      changedM5 = true;
      soundEngine.playChime();
      patch.mentor = {
        id: "m5-laser",
        title: "Intersection Droite-Sphère (Δ ≥ 0) !",
        body:
          ls.points.length === 2
            ? "Le discriminant est strictement positif : la droite (D) coupe la sphère (S) en 2 points distincts. Testez aussi d = R pour la tangence du plan."
            : "Le discriminant est nul : la droite (D) est tangente à la sphère (S) en 1 point unique.",
        formula: "At^2 + Bt + C = 0 \\implies \\Delta = B^2 - 4AC \\ge 0",
        tone: "success",
      };
    }

    if (changedM5) {
      patch.mission5Steps = m5;
      if (m5.tangent && m5.secant && !completed[5]) {
        completed[5] = true;
        patch.completedMissions = completed;
        soundEngine.playSuccess();
        patch.mentor = {
          id: "m5-complete",
          title: "Mission 5 validée · Niveau Examen National !",
          body: "Félicitations ! Vous maîtrisez les intersections Plan-Sphère (tangence d = R et cercle de rayon r) ainsi que l'étude par discriminant de l'intersection Droite-Sphère.",
          formula: "d = R \\quad ; \\quad r = \\sqrt{R^2 - d^2} \\quad ; \\quad \\Delta = B^2 - 4AC",
          tone: "success",
        };
      }
    }
  }

  return patch;
}

export const useLabStore = create<LabStoreState>((set, get) => ({
  currentMission: 1,
  lockedMission: null,
  freeMode: false,
  boardMode: false,
  snapToGrid: true,
  isMuted: false,
  isDragging: false,
  cameraLocked: false,
  cameraPreset: "perspective",
  cameraRequestId: 0,

  ...MISSION_PRESETS[1],

  completedMissions: { 1: false, 2: false, 3: false, 4: false, 5: false },
  mission3Steps: { parallel: false, perpendicular: false, impact: false },
  mission5Steps: { tangent: false, secant: false, lineImpact: false },
  wasOrthogonal: false,
  wasCollinear: false,
  wasTangent: false,
  shockwaveNonce: 0,
  lastModifiedField: "",

  setMission: (mission) => {
    const preset = MISSION_PRESETS[mission];
    set((state) => ({
      currentMission: mission,
      freeMode: false,
      u: [...preset.u],
      v: [...preset.v],
      n: [...preset.n],
      planeD: preset.planeD,
      pointA: [...preset.pointA],
      pointB: [...preset.pointB],
      pointC: [...preset.pointC],
      lineDir: [...preset.lineDir],
      lineT: preset.lineT,
      omega: [...preset.omega],
      sphereR: preset.sphereR,
      mentor: preset.mentor,
      wasOrthogonal: false,
      wasCollinear: false,
      wasTangent: false,
      lastModifiedField: "",
      cameraPreset: "perspective",
      cameraRequestId: state.cameraRequestId + 1,
    }));
  },

  toggleFreeMode: () => {
    set((state) => ({
      freeMode: !state.freeMode,
      mentor: !state.freeMode
        ? {
            id: "free-mode-on",
            title: "Mode Bac à Sable 3D Activé",
            body: "Tous les objets géométriques (vecteurs, plan, droite, sphère) sont manipulables librement pour tester vos propres exercices de 2ème Année Bac.",
            tone: "info",
          }
        : MISSION_PRESETS[state.currentMission].mentor,
    }));
  },

  toggleBoardMode: () => {
    set((state) => ({ boardMode: !state.boardMode }));
  },

  setBoardMode: (enabled) => set({ boardMode: enabled }),

  toggleSnapToGrid: () => {
    set((state) => ({ snapToGrid: !state.snapToGrid }));
  },

  toggleMute: () => {
    set((state) => {
      const next = !state.isMuted;
      soundEngine.setMuted(next);
      return { isMuted: next };
    });
  },

  setDragging: (dragging) => set({ isDragging: dragging }),

  toggleCameraLocked: () => set((state) => ({ cameraLocked: !state.cameraLocked })),

  requestAutoFrame: () =>
    set((state) => ({
      cameraPreset: "perspective",
      cameraRequestId: state.cameraRequestId + 1,
    })),

  setCameraPreset: (preset) =>
    set((state) => ({
      cameraPreset: preset,
      cameraRequestId: state.cameraRequestId + 1,
    })),

  setU: (vec) => {
    const state = get();
    const snapped = snapVec3(vec, state.snapToGrid);
    if (state.snapToGrid && didIntegerCross(state.u, snapped)) {
      soundEngine.playTick();
    }
    const nextState: LabStoreState = { ...state, u: snapped, lastModifiedField: "u" };
    set({ u: snapped, lastModifiedField: "u", ...evaluateProgress(nextState) });
  },

  setV: (vec) => {
    const state = get();
    const snapped = snapVec3(vec, state.snapToGrid);
    if (state.snapToGrid && didIntegerCross(state.v, snapped)) {
      soundEngine.playTick();
    }
    const nextState: LabStoreState = { ...state, v: snapped, lastModifiedField: "v" };
    set({ v: snapped, lastModifiedField: "v", ...evaluateProgress(nextState) });
  },

  setN: (vec) => {
    const state = get();
    const snapped = snapVec3(vec, state.snapToGrid);
    // Avoid degenerate zero normal vector
    if (snapped[0] === 0 && snapped[1] === 0 && snapped[2] === 0) return;
    if (state.snapToGrid && didIntegerCross(state.n, snapped)) {
      soundEngine.playTick();
    }
    const nextState: LabStoreState = { ...state, n: snapped, lastModifiedField: "n" };
    set({ n: snapped, lastModifiedField: "n", ...evaluateProgress(nextState) });
  },

  setPlaneD: (d) => {
    const state = get();
    const val = roundTo(d, 2);
    if (Math.round(state.planeD) !== Math.round(val)) {
      soundEngine.playTick();
    }
    const nextState: LabStoreState = { ...state, planeD: val, lastModifiedField: "planeD" };
    set({ planeD: val, lastModifiedField: "planeD", ...evaluateProgress(nextState) });
  },

  setPointA: (p) => {
    const state = get();
    const snapped = snapVec3(p, state.snapToGrid);
    if (state.snapToGrid && didIntegerCross(state.pointA, snapped)) {
      soundEngine.playTick();
    }
    const nextState: LabStoreState = { ...state, pointA: snapped, lastModifiedField: "pointA" };
    set({ pointA: snapped, lastModifiedField: "pointA", ...evaluateProgress(nextState) });
  },

  setPointB: (p) => {
    const state = get();
    const snapped = snapVec3(p, state.snapToGrid);
    if (state.snapToGrid && didIntegerCross(state.pointB, snapped)) {
      soundEngine.playTick();
    }
    const nextState: LabStoreState = { ...state, pointB: snapped, lastModifiedField: "pointB" };
    set({ pointB: snapped, lastModifiedField: "pointB", ...evaluateProgress(nextState) });
  },

  setPointC: (p) => {
    const state = get();
    const snapped = snapVec3(p, state.snapToGrid);
    if (state.snapToGrid && didIntegerCross(state.pointC, snapped)) {
      soundEngine.playTick();
    }
    const nextState: LabStoreState = { ...state, pointC: snapped, lastModifiedField: "pointC" };
    set({ pointC: snapped, lastModifiedField: "pointC", ...evaluateProgress(nextState) });
  },

  setLineDir: (vec) => {
    const state = get();
    const snapped = snapVec3(vec, state.snapToGrid);
    if (snapped[0] === 0 && snapped[1] === 0 && snapped[2] === 0) return;
    if (state.snapToGrid && didIntegerCross(state.lineDir, snapped)) {
      soundEngine.playTick();
    }
    const nextState: LabStoreState = { ...state, lineDir: snapped, lastModifiedField: "lineDir" };
    set({ lineDir: snapped, lastModifiedField: "lineDir", ...evaluateProgress(nextState) });
  },

  setLineT: (t) => {
    const state = get();
    const val = roundTo(t, 2);
    const nextState: LabStoreState = { ...state, lineT: val, lastModifiedField: "lineT" };
    set({ lineT: val, lastModifiedField: "lineT", ...evaluateProgress(nextState) });
  },

  setOmega: (p) => {
    const state = get();
    const snapped = snapVec3(p, state.snapToGrid);
    if (state.snapToGrid && didIntegerCross(state.omega, snapped)) {
      soundEngine.playTick();
    }
    const nextState: LabStoreState = { ...state, omega: snapped, lastModifiedField: "omega" };
    set({ omega: snapped, lastModifiedField: "omega", ...evaluateProgress(nextState) });
  },

  setSphereR: (r) => {
    const state = get();
    const val = Math.max(0.1, Math.min(10000, roundTo(r, 3)));
    const nextState: LabStoreState = { ...state, sphereR: val, lastModifiedField: "sphereR" };
    set({ sphereR: val, lastModifiedField: "sphereR", ...evaluateProgress(nextState) });
  },

  initFromParams: (params) => {
    const rawMission = Number(params?.initial_mission ?? 1);
    const mission: MissionId =
      rawMission >= 1 && rawMission <= 5 ? (rawMission as MissionId) : 1;
    const preset = MISSION_PRESETS[mission];

    set((state) => ({
      currentMission: mission,
      lockedMission: params?.lock_mission ? mission : null,
      freeMode: Boolean(params?.free_mode),
      u: Array.isArray(params?.u) ? ([...params.u] as Vec3) : [...preset.u],
      v: Array.isArray(params?.v) ? ([...params.v] as Vec3) : [...preset.v],
      n: Array.isArray(params?.n) ? ([...params.n] as Vec3) : [...preset.n],
      planeD: typeof params?.plane_d === "number" ? params.plane_d : preset.planeD,
      pointA: Array.isArray(params?.point_a) ? ([...params.point_a] as Vec3) : [...preset.pointA],
      pointB: Array.isArray(params?.point_b) ? ([...params.point_b] as Vec3) : [...preset.pointB],
      pointC: Array.isArray(params?.point_c) ? ([...params.point_c] as Vec3) : [...preset.pointC],
      lineDir: Array.isArray(params?.line_dir)
        ? ([...params.line_dir] as Vec3)
        : [...preset.lineDir],
      lineT: typeof params?.line_t === "number" ? params.line_t : preset.lineT,
      omega: Array.isArray(params?.omega) ? ([...params.omega] as Vec3) : [...preset.omega],
      sphereR: typeof params?.sphere_r === "number" ? params.sphere_r : preset.sphereR,
      mentor: preset.mentor,
      mission3Steps: { parallel: false, perpendicular: false, impact: false },
      mission5Steps: { tangent: false, secant: false, lineImpact: false },
      wasOrthogonal: false,
      wasCollinear: false,
      wasTangent: false,
      lastModifiedField: "",
      cameraPreset: "perspective",
      cameraRequestId: state.cameraRequestId + 1,
    }));
  },

  resetCurrentMission: () => {
    const m = get().currentMission;
    get().setMission(m);
  },
}));
