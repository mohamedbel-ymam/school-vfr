import React from "react";
import {
  Box,
  Camera,
  CheckCircle2,
  Compass,
  Grid,
  Maximize2,
  Minimize2,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useLabStore } from "../../store/useLabStore";
import { MISSIONS_META, type CameraPreset } from "../../types/lab";
import { AnalyticalInspector } from "./AnalyticalInspector";
import { MentorDialog } from "./MentorDialog";

interface LabHUDProps {
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

const CAMERA_BUTTONS: Array<{ preset: CameraPreset; label: string }> = [
  { preset: "perspective", label: "3D" },
  { preset: "topXY", label: "XY" },
  { preset: "frontXZ", label: "XZ" },
  { preset: "orthogonalToPlane", label: "⊥(P)" },
];

export const LabHUD: React.FC<LabHUDProps> = ({
  isFullscreen,
  onToggleFullscreen,
}) => {
  const currentMission = useLabStore((s) => s.currentMission);
  const lockedMission = useLabStore((s) => s.lockedMission);
  const freeMode = useLabStore((s) => s.freeMode);
  const snapToGrid = useLabStore((s) => s.snapToGrid);
  const isMuted = useLabStore((s) => s.isMuted);
  const cameraPreset = useLabStore((s) => s.cameraPreset);
  const completedMissions = useLabStore((s) => s.completedMissions);

  const setMission = useLabStore((s) => s.setMission);
  const toggleFreeMode = useLabStore((s) => s.toggleFreeMode);
  const toggleSnapToGrid = useLabStore((s) => s.toggleSnapToGrid);
  const toggleMute = useLabStore((s) => s.toggleMute);
  const setCameraPreset = useLabStore((s) => s.setCameraPreset);
  const resetCurrentMission = useLabStore((s) => s.resetCurrentMission);

  const visibleMissions = lockedMission
    ? MISSIONS_META.filter((m) => m.id === lockedMission)
    : MISSIONS_META;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-3 gap-2">
      {/* TOP BAR */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-slate-950/85 px-2.5 py-2 text-slate-100 shadow-xl backdrop-blur-md">
        {/* Mission selector */}
        <div className="flex flex-wrap items-center gap-1">
          {visibleMissions.map((m) => {
            const active = !freeMode && currentMission === m.id;
            const done = completedMissions[m.id];
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMission(m.id)}
                title={`${m.title} — ${m.topic}`}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold transition-all border ${
                  active
                    ? "bg-sky-500 text-slate-950 border-sky-400 shadow-sm"
                    : done
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25"
                    : "bg-slate-900/70 text-slate-300 border-white/10 hover:text-white hover:border-white/25"
                }`}
              >
                {done && <CheckCircle2 className="h-3 w-3 shrink-0" />}
                <span>{m.shortTitle}</span>
              </button>
            );
          })}

          {!lockedMission && (
            <button
              type="button"
              onClick={toggleFreeMode}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold transition-all border ${
                freeMode
                  ? "bg-violet-500 text-white border-violet-400 shadow-sm"
                  : "bg-slate-900/70 text-violet-300 border-violet-500/30 hover:bg-violet-500/20"
              }`}
              title="Mode Libre : manipulez tous les objets 3D ensemble"
            >
              <Compass className="h-3 w-3" />
              Libre
            </button>
          )}
        </div>

        {/* Utility & Camera Quick Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Quick Camera Presets */}
          <div className="inline-flex items-center rounded-xl border border-white/10 bg-slate-900/80 p-0.5">
            <Camera className="h-3 w-3 text-slate-400 mx-1.5" />
            {CAMERA_BUTTONS.map((btn) => (
              <button
                key={btn.preset}
                type="button"
                onClick={() => setCameraPreset(btn.preset)}
                className={`rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold transition-all ${
                  cameraPreset === btn.preset
                    ? "bg-sky-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
                title={`Vue caméra : ${btn.label}`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {/* Snap-to-Grid */}
          <button
            type="button"
            onClick={toggleSnapToGrid}
            className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-[10px] font-bold transition-all ${
              snapToGrid
                ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                : "border-white/10 bg-slate-900/80 text-slate-400 hover:text-white"
            }`}
            title="Aimantation aux entiers (Snap-to-Grid)"
          >
            <Grid className="h-3 w-3" />
            <span>Snap</span>
          </button>

          {/* Audio Mute */}
          <button
            type="button"
            onClick={toggleMute}
            className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-slate-900/80 p-1.5 text-slate-300 hover:text-white"
            title={isMuted ? "Activer les effets sonores" : "Couper le son"}
          >
            {isMuted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-cyan-300" />}
          </button>

          {/* Reset mission */}
          <button
            type="button"
            onClick={resetCurrentMission}
            className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-slate-900/80 p-1.5 text-slate-300 hover:text-white"
            title="Réinitialiser cette mission"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          {/* Expand / Fullscreen */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="inline-flex items-center gap-1 rounded-xl border border-sky-400/40 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25"
            title={isFullscreen ? "Quitter le plein écran" : "Agrandir en plein écran"}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {isFullscreen ? "Réduire" : "Plein écran"}
            </span>
          </button>
        </div>
      </div>

      {/* MIDDLE / BOTTOM AREA: Mentor bottom-left + Analytical Inspector right */}
      <div className="relative flex flex-1 items-end justify-between gap-3 min-h-0">
        <div className="flex flex-col items-start gap-2">
          {/* Subtle coordinate legend pill */}
          <div className="pointer-events-none hidden sm:inline-flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/75 px-2.5 py-1 text-[10px] font-mono text-slate-300 backdrop-blur-xs">
            <Box className="h-3 w-3 text-sky-400" />
            <span className="text-red-400 font-bold">X</span>
            <span className="text-emerald-400 font-bold">Y</span>
            <span className="text-blue-400 font-bold">Z↑</span>
            <span className="text-slate-400">· Glissez les poignées 3D</span>
          </div>
          <MentorDialog />
        </div>

        <div className="self-start flex justify-end max-h-full">
          <AnalyticalInspector />
        </div>
      </div>
    </div>
  );
};
