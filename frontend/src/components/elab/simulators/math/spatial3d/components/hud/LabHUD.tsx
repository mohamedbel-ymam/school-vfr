import React from "react";
import {
  Box,
  Camera,
  CheckCircle2,
  Compass,
  Crosshair,
  Grid,
  Lock,
  Maximize2,
  Minimize2,
  Presentation,
  RotateCcw,
  Unlock,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useLabStore } from "../../store/useLabStore";
import { MISSIONS_META, type CameraPreset } from "../../types/lab";
import { MathFormula } from "../common/MathFormula";
import { AiFormulaAssistant } from "../../../../core/AiFormulaAssistant";
import { AnalyticalInspector } from "./AnalyticalInspector";
import { MentorDialog } from "./MentorDialog";

interface LabHUDProps {
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onToggleBoardMode: () => void;
}

const CAMERA_BUTTONS: Array<{ preset: CameraPreset; tex: string; title: string }> = [
  { preset: "perspective", tex: "\\text{3D}", title: "Vue Perspective 3D" },
  { preset: "topXY", tex: "(Oxy)", title: "Vue de dessus (Oxy)" },
  { preset: "frontXZ", tex: "(Oxz)", title: "Vue de face (Oxz)" },
  { preset: "orthogonalToPlane", tex: "\\perp(P)", title: "Vue orthogonale au plan (P)" },
];

export const LabHUD: React.FC<LabHUDProps> = ({
  isFullscreen,
  onToggleFullscreen,
  onToggleBoardMode,
}) => {
  const currentMission = useLabStore((s) => s.currentMission);
  const lockedMission = useLabStore((s) => s.lockedMission);
  const freeMode = useLabStore((s) => s.freeMode);
  const boardMode = useLabStore((s) => s.boardMode);
  const cameraLocked = useLabStore((s) => s.cameraLocked);
  const snapToGrid = useLabStore((s) => s.snapToGrid);
  const isMuted = useLabStore((s) => s.isMuted);
  const cameraPreset = useLabStore((s) => s.cameraPreset);
  const completedMissions = useLabStore((s) => s.completedMissions);

  const setMission = useLabStore((s) => s.setMission);
  const toggleFreeMode = useLabStore((s) => s.toggleFreeMode);
  const toggleCameraLocked = useLabStore((s) => s.toggleCameraLocked);
  const requestAutoFrame = useLabStore((s) => s.requestAutoFrame);
  const toggleSnapToGrid = useLabStore((s) => s.toggleSnapToGrid);
  const toggleMute = useLabStore((s) => s.toggleMute);
  const setCameraPreset = useLabStore((s) => s.setCameraPreset);
  const resetCurrentMission = useLabStore((s) => s.resetCurrentMission);
  const setU = useLabStore((s) => s.setU);
  const setV = useLabStore((s) => s.setV);
  const setN = useLabStore((s) => s.setN);
  const setPlaneD = useLabStore((s) => s.setPlaneD);
  const setPointA = useLabStore((s) => s.setPointA);
  const setPointB = useLabStore((s) => s.setPointB);
  const setPointC = useLabStore((s) => s.setPointC);
  const setLineDir = useLabStore((s) => s.setLineDir);
  const setOmega = useLabStore((s) => s.setOmega);
  const setSphereR = useLabStore((s) => s.setSphereR);

  const visibleMissions = lockedMission
    ? MISSIONS_META.filter((m) => m.id === lockedMission)
    : MISSIONS_META;

  const btnPad = boardMode ? "px-3 py-2 text-xs sm:text-sm min-h-[42px]" : "px-2.5 py-1.5 text-[11px]";
  const iconBtn = boardMode ? "h-10 w-10" : "h-8 w-8";

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2 sm:p-3 gap-2">
      {/* TOP BAR — horizontal scroll safe on phones, generous touch targets on TBI */}
      <div className="pointer-events-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 rounded-2xl border border-white/15 bg-slate-950/90 px-2.5 py-2 text-slate-100 shadow-xl backdrop-blur-md">
        {/* Mission selector strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
          {visibleMissions.map((m) => {
            const active = !freeMode && currentMission === m.id;
            const done = completedMissions[m.id];
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMission(m.id)}
                title={`${m.title} — ${m.topic}`}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl font-bold transition-all border ${btnPad} ${
                  active
                    ? "bg-sky-500 text-slate-950 border-sky-400 shadow-sm"
                    : done
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25"
                    : "bg-slate-900/80 text-slate-200 border-white/12 hover:text-white hover:border-white/30"
                }`}
              >
                {done && <CheckCircle2 className={boardMode ? "h-4 w-4 shrink-0" : "h-3.5 w-3.5 shrink-0"} />}
                <span>{m.shortTitle}</span>
              </button>
            );
          })}

          {!lockedMission && (
            <button
              type="button"
              onClick={toggleFreeMode}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl font-bold transition-all border ${btnPad} ${
                freeMode
                  ? "bg-violet-500 text-white border-violet-400 shadow-sm"
                  : "bg-slate-900/80 text-violet-300 border-violet-500/35 hover:bg-violet-500/20"
              }`}
              title="Mode Libre : manipulez tous les objets 3D ensemble"
            >
              <Compass className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
              <span>Libre</span>
            </button>
          )}
        </div>

        {/* Utility, Camera & Classroom TBI Controls */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
          {/* Quick Camera Presets */}
          <div className="shrink-0 inline-flex items-center rounded-xl border border-white/12 bg-slate-900/85 p-0.5">
            <Camera className="h-3.5 w-3.5 text-slate-400 mx-1.5 shrink-0" />
            {CAMERA_BUTTONS.map((btn) => (
              <button
                key={btn.preset}
                type="button"
                onClick={() => setCameraPreset(btn.preset)}
                className={`rounded-lg font-bold transition-all ${
                  boardMode ? "px-2.5 py-1.5 text-xs" : "px-2 py-1 text-[10px]"
                } ${
                  cameraPreset === btn.preset
                    ? "bg-sky-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
                title={btn.title}
              >
                <MathFormula tex={btn.tex} />
              </button>
            ))}
          </div>

          {/* Floating AI Formula Scratchpad for 3D Geometry (Stylus auto-scan + Keyboard -> Math) */}
          <AiFormulaAssistant
            context="spatial_geometry"
            boardMode={boardMode}
            onApplySpatial={(spatial) => {
              if (spatial.u) setU(spatial.u);
              if (spatial.v) setV(spatial.v);
              if (spatial.n) setN(spatial.n);
              if (spatial.planeD !== null) setPlaneD(spatial.planeD);
              if (spatial.pointA) setPointA(spatial.pointA);
              if (spatial.pointB) setPointB(spatial.pointB);
              if (spatial.pointC) setPointC(spatial.pointC);
              if (spatial.lineDir) setLineDir(spatial.lineDir);
              if (spatial.omega) setOmega(spatial.omega);
              if (spatial.sphereR !== null) setSphereR(spatial.sphereR);
              requestAutoFrame();
            }}
          />

          {/* Auto-frame / Recenter camera */}
          <button
            type="button"
            onClick={requestAutoFrame}
            className={`shrink-0 inline-flex items-center gap-1 rounded-xl border border-white/12 bg-slate-900/85 font-bold text-slate-200 hover:text-white ${btnPad}`}
            title="Recentrer et ajuster automatiquement la caméra aux coordonnées saisies"
          >
            <Crosshair className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            <span className="hidden sm:inline">Recentrer</span>
          </button>

          {/* Lock Camera (prevents accidental rotation on TBI touchscreens) */}
          <button
            type="button"
            onClick={toggleCameraLocked}
            className={`shrink-0 inline-flex items-center gap-1 rounded-xl border font-bold transition-all ${btnPad} ${
              cameraLocked
                ? "border-rose-400 bg-rose-500/20 text-rose-200"
                : "border-white/12 bg-slate-900/85 text-slate-300 hover:text-white"
            }`}
            title={cameraLocked ? "Déverrouiller la rotation 3D" : "Verrouiller la caméra (idéal sur écran tactile TBI)"}
          >
            {cameraLocked ? (
              <Lock className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            ) : (
              <Unlock className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            )}
            <span className="hidden sm:inline">{cameraLocked ? "Caméra figée" : "Caméra"}</span>
          </button>

          {/* Snap-to-Grid */}
          <button
            type="button"
            onClick={toggleSnapToGrid}
            className={`shrink-0 inline-flex items-center gap-1 rounded-xl border font-bold transition-all ${btnPad} ${
              snapToGrid
                ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                : "border-white/12 bg-slate-900/85 text-slate-400 hover:text-white"
            }`}
            title="Aimantation aux entiers"
          >
            <Grid className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            <span>Entiers</span>
          </button>

          {/* Audio Mute */}
          <button
            type="button"
            onClick={toggleMute}
            className={`shrink-0 inline-flex items-center justify-center rounded-xl border border-white/12 bg-slate-900/85 text-slate-300 hover:text-white ${iconBtn}`}
            title={isMuted ? "Activer les effets sonores" : "Couper le son"}
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-cyan-300" />
            )}
          </button>

          {/* Reset mission */}
          <button
            type="button"
            onClick={resetCurrentMission}
            className={`shrink-0 inline-flex items-center justify-center rounded-xl border border-white/12 bg-slate-900/85 text-slate-300 hover:text-white ${iconBtn}`}
            title="Réinitialiser cette mission"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          {/* Classroom Interactive Whiteboard (TBI) Mode */}
          <button
            type="button"
            onClick={onToggleBoardMode}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl border font-bold transition-all ${btnPad} ${
              boardMode
                ? "border-amber-400 bg-amber-500 text-slate-950 shadow-md"
                : "border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
            }`}
            title="Mode Projection / Tableau Interactif (grand format tactile)"
          >
            <Presentation className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            <span>{boardMode ? "Quitter TBI" : "Tableau TBI"}</span>
          </button>

          {/* Fullscreen toggle */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            className={`shrink-0 inline-flex items-center gap-1 rounded-xl border border-sky-400/45 bg-sky-500/15 font-bold text-sky-200 hover:bg-sky-500/25 ${btnPad}`}
            title={isFullscreen ? "Quitter le plein écran" : "Agrandir en plein écran"}
          >
            {isFullscreen ? (
              <Minimize2 className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            ) : (
              <Maximize2 className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            )}
            <span className="hidden sm:inline">
              {isFullscreen ? "Réduire" : "Plein écran"}
            </span>
          </button>
        </div>
      </div>

      {/* MIDDLE / BOTTOM AREA — stacks cleanly on mobile, side-by-side on desktop & TBI */}
      <div className="relative flex flex-1 flex-col-reverse md:flex-row md:items-end md:justify-between gap-2.5 min-h-0">
        <div className="flex flex-col items-start gap-2">
          {/* Coordinate Frame Legend (Moroccan Official Notation) */}
          <div
            className={`pointer-events-none hidden sm:inline-flex items-center gap-2 rounded-xl border border-white/12 bg-slate-950/80 text-slate-200 backdrop-blur-xs ${
              boardMode ? "px-3 py-1.5 text-xs sm:text-sm" : "px-2.5 py-1 text-[11px]"
            }`}
          >
            <Box className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            <MathFormula tex="(O\,;\,\vec{i}\,;\,\vec{j}\,;\,\vec{k})" />
            <span className="text-slate-400">· Repère orthonormé direct</span>
          </div>
          <MentorDialog />
        </div>

        <div className="self-end md:self-start flex justify-end max-h-full w-full md:w-auto">
          <AnalyticalInspector />
        </div>
      </div>
    </div>
  );
};
