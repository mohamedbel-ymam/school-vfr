import React from "react";
import {
  Box,
  CheckCircle2,
  Crosshair,
  Eye,
  Lock,
  Maximize2,
  Minimize2,
  Presentation,
  RotateCcw,
  Sparkles,
  Telescope,
  Unlock,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAnalysisStore } from "../../store/useAnalysisStore";
import { WORKSHOPS_META, type FunctionPresetId } from "../../types/analysis";
import { MathFormula } from "../../../spatial3d/components/common/MathFormula";
import { AiFormulaAssistant } from "../../../../core/AiFormulaAssistant";
import { AnalysisConsole } from "./AnalysisConsole";
import { DrEulerDialog } from "./DrEulerDialog";

interface StudioHUDProps {
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onToggleBoardMode: () => void;
}

const BAC_NATIONAL_PRESETS: Array<{ id: FunctionPresetId; label: string }> = [
  { id: "bac_x_ln", label: "x - 1 + ln(x)" },
  { id: "bac_x_exp", label: "(x - 1)eˣ" },
  { id: "bac_exp_quot", label: "(eˣ - 1)/x" },
];

export const StudioHUD: React.FC<StudioHUDProps> = ({
  isFullscreen,
  onToggleFullscreen,
  onToggleBoardMode,
}) => {
  const currentWorkshop = useAnalysisStore((s) => s.currentWorkshop);
  const lockedWorkshop = useAnalysisStore((s) => s.lockedWorkshop);
  const selectedPreset = useAnalysisStore((s) => s.selectedPreset);
  const cameraMode = useAnalysisStore((s) => s.cameraMode);
  const cameraLocked = useAnalysisStore((s) => s.cameraLocked);
  const boardMode = useAnalysisStore((s) => s.boardMode);
  const isMuted = useAnalysisStore((s) => s.isMuted);
  const completedWorkshops = useAnalysisStore((s) => s.completedWorkshops);

  const setWorkshop = useAnalysisStore((s) => s.setWorkshop);
  const setPreset = useAnalysisStore((s) => s.setPreset);
  const setCustomExpression = useAnalysisStore((s) => s.setCustomExpression);
  const setBoundA = useAnalysisStore((s) => s.setBoundA);
  const setBoundB = useAnalysisStore((s) => s.setBoundB);
  const setCameraMode = useAnalysisStore((s) => s.setCameraMode);
  const toggleCameraLocked = useAnalysisStore((s) => s.toggleCameraLocked);
  const requestAutoFrame = useAnalysisStore((s) => s.requestAutoFrame);
  const toggleMute = useAnalysisStore((s) => s.toggleMute);
  const resetCurrentWorkshop = useAnalysisStore((s) => s.resetCurrentWorkshop);

  const visibleWorkshops = lockedWorkshop
    ? WORKSHOPS_META.filter((w) => w.id === lockedWorkshop)
    : WORKSHOPS_META;

  const btnPad = boardMode ? "px-3 py-2 text-xs sm:text-sm min-h-[42px]" : "px-2.5 py-1.5 text-[11px]";
  const iconBtn = boardMode ? "h-10 w-10" : "h-8 w-8";

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-2 sm:p-3 gap-2">
      {/* TOP BAR */}
      <div className="pointer-events-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 rounded-2xl border border-white/15 bg-slate-950/90 px-2.5 py-2 text-slate-100 shadow-xl backdrop-blur-md">
        {/* Workshop Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
          {visibleWorkshops.map((w) => {
            const active = currentWorkshop === w.id;
            const done = completedWorkshops[w.id];
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setWorkshop(w.id)}
                title={`${w.title} — ${w.topic}`}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl font-bold transition-all border ${btnPad} ${
                  active
                    ? "bg-sky-500 text-slate-950 border-sky-400 shadow-sm"
                    : done
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25"
                    : "bg-slate-900/80 text-slate-200 border-white/12 hover:text-white"
                }`}
              >
                {done && <CheckCircle2 className={boardMode ? "h-4 w-4 shrink-0" : "h-3.5 w-3.5 shrink-0"} />}
                <span>{w.shortTitle}</span>
              </button>
            );
          })}
        </div>

        {/* Presets Examen National + Camera + TBI + Fullscreen */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
          {currentWorkshop !== 3 && currentWorkshop !== 5 && (
            <div className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-indigo-400/35 bg-indigo-950/40 px-1.5 py-0.5">
              <Sparkles className="h-3.5 w-3.5 text-indigo-300 shrink-0" />
              <select
                aria-label="Presets Examen National"
                value={BAC_NATIONAL_PRESETS.some((p) => p.id === selectedPreset) ? selectedPreset : ""}
                onChange={(e) => {
                  if (e.target.value) setPreset(e.target.value as FunctionPresetId);
                }}
                className="bg-transparent text-[11px] font-bold text-indigo-100 focus:outline-none py-1 pr-1 cursor-pointer"
              >
                <option value="" className="bg-slate-950 text-slate-300">
                  Presets Bac National…
                </option>
                {BAC_NATIONAL_PRESETS.map((p) => (
                  <option key={p.id} value={p.id} className="bg-slate-950 text-white">
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Floating AI Formula Scratchpad (Stylus auto-scan + Keyboard -> Math) */}
          <AiFormulaAssistant
            context="analysis_function"
            boardMode={boardMode}
            onApplyAnalysis={({ expression, bounds }) => {
              setCustomExpression(expression);
              if (bounds && bounds.length === 2) {
                setBoundA(bounds[0]);
                setBoundB(bounds[1]);
              }
              requestAutoFrame();
            }}
          />

          {/* Voyage vers +infini */}
          <button
            type="button"
            onClick={() =>
              setCameraMode(cameraMode === "asymptotic" ? "2D" : "asymptotic")
            }
            className={`shrink-0 inline-flex items-center gap-1 rounded-xl border font-bold transition-all ${btnPad} ${
              cameraMode === "asymptotic"
                ? "border-emerald-400 bg-emerald-500 text-slate-950"
                : "border-emerald-500/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
            }`}
            title="Loupe Asymptotique : dézoomer vers l'infini"
          >
            <Telescope className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            <span>
              <MathFormula tex="+\infty" />
            </span>
          </button>

          {/* Toggle 2D / 3D */}
          <button
            type="button"
            onClick={() => setCameraMode(cameraMode === "3D" ? "2D" : "3D")}
            className={`shrink-0 inline-flex items-center gap-1 rounded-xl border font-bold transition-all ${btnPad} ${
              cameraMode === "3D"
                ? "border-violet-400 bg-violet-500 text-white"
                : "border-white/15 bg-slate-900/85 text-slate-200 hover:text-white"
            }`}
            title="Basculer entre Vue 2D frontale et Vue 3D"
          >
            {cameraMode === "3D" ? <Box className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{cameraMode === "3D" ? "3D" : "2D"}</span>
          </button>

          {/* Auto-recenter */}
          <button
            type="button"
            onClick={requestAutoFrame}
            className={`shrink-0 inline-flex items-center gap-1 rounded-xl border border-white/15 bg-slate-900/85 font-bold text-slate-200 hover:text-white ${btnPad}`}
            title="Recentrer et ajuster le zoom aux valeurs saisies"
          >
            <Crosshair className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            <span className="hidden sm:inline">Recentrer</span>
          </button>

          {/* Lock camera (TBI tactile safety) */}
          <button
            type="button"
            onClick={toggleCameraLocked}
            className={`shrink-0 inline-flex items-center gap-1 rounded-xl border font-bold transition-all ${btnPad} ${
              cameraLocked
                ? "border-rose-400 bg-rose-500/20 text-rose-200"
                : "border-white/15 bg-slate-900/85 text-slate-200 hover:text-white"
            }`}
            title={cameraLocked ? "Déverrouiller la caméra" : "Figer la caméra (recommandé sur écran tactile TBI)"}
          >
            {cameraLocked ? (
              <Lock className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            ) : (
              <Unlock className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            )}
            <span className="hidden sm:inline">{cameraLocked ? "Figée" : "Caméra"}</span>
          </button>

          {/* Mute */}
          <button
            type="button"
            onClick={toggleMute}
            className={`shrink-0 inline-flex items-center justify-center rounded-xl border border-white/12 bg-slate-900/85 text-slate-300 hover:text-white ${iconBtn}`}
            title={isMuted ? "Activer l'audio" : "Couper l'audio"}
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-cyan-300" />
            )}
          </button>

          {/* Reset */}
          <button
            type="button"
            onClick={resetCurrentWorkshop}
            className={`shrink-0 inline-flex items-center justify-center rounded-xl border border-white/12 bg-slate-900/85 text-slate-300 hover:text-white ${iconBtn}`}
            title="Réinitialiser cet atelier"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          {/* Mode Tableau Interactif (TBI) */}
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

          {/* Fullscreen */}
          <button
            type="button"
            onClick={onToggleFullscreen}
            className={`shrink-0 inline-flex items-center gap-1 rounded-xl border border-sky-400/45 bg-sky-500/15 font-bold text-sky-200 hover:bg-sky-500/25 ${btnPad}`}
            title={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
          >
            {isFullscreen ? (
              <Minimize2 className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            ) : (
              <Maximize2 className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
            )}
            <span className="hidden sm:inline">{isFullscreen ? "Réduire" : "Plein écran"}</span>
          </button>
        </div>
      </div>

      {/* BODY OVERLAY: Console left/bottom + Dr. Euler top-right */}
      <div className="relative flex flex-1 flex-col md:flex-row md:items-start md:justify-between gap-2.5 min-h-0">
        <div className="order-2 md:order-1 self-start md:self-end max-h-full w-full md:w-auto">
          <AnalysisConsole />
        </div>

        <div className="order-1 md:order-2 self-end md:self-start">
          <DrEulerDialog />
        </div>
      </div>
    </div>
  );
};
