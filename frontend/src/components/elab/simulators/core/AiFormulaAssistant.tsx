/// <reference path="./elabApiTypes.d.ts" />
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Keyboard,
  Loader2,
  PenTool,
  Sparkles,
  Trash2,
  Undo2,
  X,
  Zap,
} from "lucide-react";
import ElabApi, {
  type AnalysisFormulaScanResult,
  type FormulaScanQuota,
  type FormulaScanResult,
  type SpatialFormulaScanResult,
} from "../../../../services/api/ElabApi";
import { useAuth } from "../../../../context/AuthContext";
import { MathFormula } from "./MathFormula";
import {
  compileMathExpression,
  expressionToLatex,
} from "./mathExpressionParser";

interface StrokePoint {
  x: number;
  y: number;
}

interface AiFormulaAssistantProps {
  context: "analysis_function" | "spatial_geometry";
  boardMode?: boolean;
  onApplyAnalysis?: (result: {
    expression: string;
    bounds?: [number, number] | null;
  }) => void;
  onApplySpatial?: (spatial: SpatialFormulaScanResult["spatial"]) => void;
}

const AUTO_SCAN_DELAY_MS = 1450;

export const AiFormulaAssistant: React.FC<AiFormulaAssistantProps> = ({
  context,
  boardMode = false,
  onApplyAnalysis,
  onApplySpatial,
}) => {
  const { anyRole } = useAuth();
  const isStaff = anyRole(["admin", "superadmin", "teacher"]);

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"handwriting" | "keyboard">(() =>
    isStaff ? "handwriting" : "keyboard"
  );
  const [autoScan, setAutoScan] = useState(true);
  const [autoCountdown, setAutoCountdown] = useState<boolean>(false);

  const [quota, setQuota] = useState<FormulaScanQuota | null>(null);
  const [scanning, setScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<FormulaScanResult | null>(null);
  const [editableExpr, setEditableExpr] = useState("");
  const [keyboardInput, setKeyboardInput] = useState("");

  // Stylus canvas refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<StrokePoint[][]>([]);
  const drawingRef = useRef<boolean>(false);
  const autoScanTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [hasInk, setHasInk] = useState(false);

  // Load user's AI scan quota when panel opens
  useEffect(() => {
    if (!open) return;
    let alive = true;
    ElabApi.getFormulaScanQuota()
      .then((res) => {
        if (alive && res?.data?.data) setQuota(res.data.data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [open]);

  const cancelAutoTimer = useCallback(() => {
    if (autoScanTimerRef.current !== null) {
      window.clearTimeout(autoScanTimerRef.current);
      autoScanTimerRef.current = null;
    }
    setAutoCountdown(false);
  }, []);

  useEffect(() => {
    return () => cancelAutoTimer();
  }, [cancelAutoTimer]);

  // Redraw chalkboard canvas cleanly from strokesRef
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#0b1324";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle ruled guide lines like a classroom whiteboard
    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 1;
    for (let y = 55; y < canvas.height; y += 55) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = boardMode ? 4.5 : 3.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const stroke of strokesRef.current) {
      if (stroke.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      if (stroke.length === 1) {
        ctx.lineTo(stroke[0].x + 0.1, stroke[0].y + 0.1);
      } else {
        for (let i = 1; i < stroke.length - 1; i++) {
          const midX = (stroke[i].x + stroke[i + 1].x) * 0.5;
          const midY = (stroke[i].y + stroke[i + 1].y) * 0.5;
          ctx.quadraticCurveTo(stroke[i].x, stroke[i].y, midX, midY);
        }
        const last = stroke[stroke.length - 1];
        ctx.lineTo(last.x, last.y);
      }
      ctx.stroke();
    }
  }, [boardMode]);

  useEffect(() => {
    if (open && mode === "handwriting") {
      // Next paint ensures canvas ref is mounted
      const id = window.requestAnimationFrame(() => redrawCanvas());
      return () => window.cancelAnimationFrame(id);
    }
  }, [open, mode, redrawCanvas]);

  // Export crisp high-contrast BLACK ink on PURE WHITE background for optimal Gemini Vision OCR
  const exportHighContrastPng = useCallback((): string => {
    const canvas = canvasRef.current;
    if (!canvas) return "";
    const off = document.createElement("canvas");
    off.width = canvas.width;
    off.height = canvas.height;
    const ctx = off.getContext("2d");
    if (!ctx) return canvas.toDataURL("image/png");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, off.width, off.height);
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 5.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const stroke of strokesRef.current) {
      if (stroke.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      if (stroke.length === 1) {
        ctx.lineTo(stroke[0].x + 0.1, stroke[0].y + 0.1);
      } else {
        for (let i = 1; i < stroke.length - 1; i++) {
          const midX = (stroke[i].x + stroke[i + 1].x) * 0.5;
          const midY = (stroke[i].y + stroke[i + 1].y) * 0.5;
          ctx.quadraticCurveTo(stroke[i].x, stroke[i].y, midX, midY);
        }
        const last = stroke[stroke.length - 1];
        ctx.lineTo(last.x, last.y);
      }
      ctx.stroke();
    }

    return off.toDataURL("image/png");
  }, []);

  const executeScan = useCallback(
    async (
      scanMode: "handwriting" | "keyboard",
      overrideImage?: { base64: string; mime: "image/png" | "image/jpeg" | "image/webp" }
    ) => {
      cancelAutoTimer();
      setErrorMsg(null);

      let payload: Parameters<typeof ElabApi.scanFormula>[0];

      if (scanMode === "handwriting") {
        let base64 = overrideImage?.base64 ?? "";
        const mime = overrideImage?.mime ?? "image/png";
        if (!base64) {
          if (!canvasRef.current || strokesRef.current.length === 0) {
            setErrorMsg("Écrivez d'abord une formule sur l'ardoise.");
            return;
          }
          base64 = exportHighContrastPng();
        }
        payload = {
          context,
          mode: "handwriting",
          image_base64: base64,
          mime_type: mime,
        };
      } else {
        const txt = keyboardInput.trim();
        if (!txt) {
          setErrorMsg("Saisissez une formule ou un énoncé au clavier.");
          return;
        }
        payload = {
          context,
          mode: "keyboard",
          text_input: txt,
        };
      }

      setScanning(true);
      try {
        const res = await ElabApi.scanFormula(payload);
        const data = res?.data?.data;
        if (res?.data?.quota) setQuota(res.data.quota);
        if (data) {
          setResult(data);
          if (data.context === "analysis_function") {
            setEditableExpr(data.expression);
          }
        }
      } catch (err: unknown) {
        const resp = (err as { response?: { data?: { message?: string; quota?: FormulaScanQuota } } })
          ?.response;
        if (resp?.data?.quota) setQuota(resp.data.quota);
        setErrorMsg(
          resp?.data?.message ||
            "Impossible de scanner la formule pour le moment. Réessayez."
        );
      } finally {
        setScanning(false);
      }
    },
    [cancelAutoTimer, context, exportHighContrastPng, keyboardInput]
  );

  // Canvas pointer handlers (TBI Stylus, Touch, Mouse)
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    cancelAutoTimer();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    strokesRef.current.push([getCanvasPoint(e)]);
    setHasInk(true);
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const current = strokesRef.current[strokesRef.current.length - 1];
    if (!current) return;
    current.push(getCanvasPoint(e));
    redrawCanvas();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    drawingRef.current = false;

    // Auto-scan after stylus lift pause (teacher writes naturally like on a blackboard!)
    if (autoScan && strokesRef.current.length > 0 && !scanning) {
      setAutoCountdown(true);
      autoScanTimerRef.current = window.setTimeout(() => {
        setAutoCountdown(false);
        void executeScan("handwriting");
      }, AUTO_SCAN_DELAY_MS);
    }
  };

  const handleUndo = () => {
    cancelAutoTimer();
    strokesRef.current.pop();
    setHasInk(strokesRef.current.length > 0);
    redrawCanvas();
  };

  const handleClear = () => {
    cancelAutoTimer();
    strokesRef.current = [];
    setHasInk(false);
    setResult(null);
    setErrorMsg(null);
    redrawCanvas();
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (dataUrl) {
        const mime = (
          file.type === "image/jpeg" || file.type === "image/webp"
            ? file.type
            : "image/png"
        ) as "image/png" | "image/jpeg" | "image/webp";
        void executeScan("handwriting", { base64: dataUrl, mime });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Validate editable analysis expression before applying
  const analysisCompiled =
    result?.context === "analysis_function"
      ? compileMathExpression(editableExpr)
      : null;

  const handleConfirmApply = () => {
    if (!result) return;
    if (result.context === "analysis_function" && onApplyAnalysis) {
      const comp = compileMathExpression(editableExpr);
      if (!comp.ok) {
        setErrorMsg(comp.error);
        return;
      }
      onApplyAnalysis({
        expression: editableExpr.trim(),
        bounds: (result as AnalysisFormulaScanResult).bounds,
      });
      setOpen(false);
    } else if (result.context === "spatial_geometry" && onApplySpatial) {
      onApplySpatial((result as SpatialFormulaScanResult).spatial);
      setOpen(false);
    }
  };

  const btnPad = boardMode
    ? "px-3 py-2 text-xs sm:text-sm min-h-[42px]"
    : "px-2.5 py-1.5 text-[11px]";

  return (
    <>
      {/* Trigger pill button placed in HUD toolbar */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl border font-bold transition-all ${btnPad} ${
          open
            ? "border-fuchsia-400 bg-fuchsia-500 text-white shadow-md"
            : "border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-200 hover:bg-fuchsia-500/30"
        }`}
        title={
          isStaff
            ? "Ardoise IA (écrivez au stylet ou au clavier, Gemini traduit en formule)"
            : "Assistant Formule IA (transforme votre texte en écriture mathématique)"
        }
      >
        <Sparkles className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
        <span>{isStaff ? "Ardoise IA" : "Formule IA"}</span>
      </button>

      {/* Floating Modal / Scratchpad (no backdrop-blur over WebGL to avoid GPU context loss) */}
      {open && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-4">
          <div
            className={`w-full rounded-2xl border border-fuchsia-400/40 bg-slate-950/96 text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
              boardMode ? "max-w-3xl" : "max-w-xl"
            }`}
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 px-4 py-3 bg-slate-900/80">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/35">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h3 className={`font-bold text-white ${boardMode ? "text-base" : "text-sm"}`}>
                    {context === "analysis_function"
                      ? "Ardoise IA · Saisie de Fonction f(x)"
                      : "Ardoise IA · Géométrie dans l'espace 3D"}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {quota?.is_unlimited
                      ? "Accès Enseignant · Scans IA illimités"
                      : quota
                      ? `Quota élève : ${quota.remaining_today}/${quota.daily_limit} scans IA restants aujourd'hui`
                      : "Gemini Vision & Math · Programme Marocain"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {/* Mode switcher: Stylus Board vs Keyboard -> Math */}
                <div className="inline-flex rounded-xl border border-white/12 bg-slate-950 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("handwriting");
                      setErrorMsg(null);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition-all ${
                      mode === "handwriting"
                        ? "bg-fuchsia-500 text-white"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    <PenTool className="h-3.5 w-3.5" />
                    <span>Stylet / TBI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      cancelAutoTimer();
                      setMode("keyboard");
                      setErrorMsg(null);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition-all ${
                      mode === "keyboard"
                        ? "bg-sky-500 text-slate-950"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    <Keyboard className="h-3.5 w-3.5" />
                    <span>Clavier → Math</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    cancelAutoTimer();
                    setOpen(false);
                  }}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                  title="Fermer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="overflow-y-auto p-4 space-y-3.5">
              {mode === "handwriting" ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-300">
                      {context === "analysis_function"
                        ? "Écrivez au stylet (ex : f(x) = (eˣ - 1)/x ou √(x² + 1)) :"
                        : "Écrivez au stylet (ex : (P): 2x - y + 3z - 5 = 0, A(1 ; 2 ; -1)) :"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAutoScan((a) => !a)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                        autoScan
                          ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                          : "border-white/15 bg-slate-900 text-slate-400"
                      }`}
                      title="Déclenche le scan Gemini automatiquement 1,5s après le lever du stylet"
                    >
                      <Zap className="h-3 w-3" />
                      Scan auto : {autoScan ? "ON" : "OFF"}
                    </button>
                  </div>

                  {/* Stylus / Touch Blackboard Canvas */}
                  <div className="relative overflow-hidden rounded-2xl border-2 border-dashed border-fuchsia-400/40 bg-[#0b1324]">
                    <canvas
                      ref={canvasRef}
                      width={760}
                      height={boardMode ? 320 : 240}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      className="block w-full cursor-crosshair touch-none"
                      style={{ touchAction: "none" }}
                    />
                    {!hasInk && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs sm:text-sm text-slate-500">
                        Écrivez votre formule ici au stylet, au doigt ou à la souris…
                      </div>
                    )}
                    {autoCountdown && !scanning && (
                      <div className="pointer-events-none absolute bottom-2 right-2 rounded-lg bg-fuchsia-950/90 border border-fuchsia-400/50 px-2.5 py-1 text-[11px] font-bold text-fuchsia-200 animate-pulse">
                        Stylet levé · Analyse Gemini automatique…
                      </div>
                    )}
                    {scanning && (
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs">
                        <div className="inline-flex items-center gap-2 rounded-xl border border-fuchsia-400/50 bg-slate-900 px-4 py-2.5 text-xs sm:text-sm font-bold text-fuchsia-200 shadow-lg">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Lecture mathématique par Gemini en cours…
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Canvas action bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleUndo}
                        disabled={!hasInk || scanning}
                        className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                      >
                        <Undo2 className="h-3.5 w-3.5" />
                        Annuler
                      </button>
                      <button
                        type="button"
                        onClick={handleClear}
                        disabled={scanning}
                        className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-950/40 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Effacer
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={scanning}
                        className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs font-bold text-sky-300 hover:bg-slate-800 disabled:opacity-40"
                        title="Scanner une photo du tableau ou du cahier"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Photo
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => void executeScan("handwriting")}
                      disabled={!hasInk || scanning}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-fuchsia-500 px-4 py-2 text-xs font-bold text-white hover:bg-fuchsia-400 disabled:opacity-40"
                    >
                      {scanning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      Scanner maintenant
                    </button>
                  </div>
                </div>
              ) : (
                /* KEYBOARD -> MATH AI MODE (Students on PC/Phone & Fast Teacher Entry) */
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-300">
                    {context === "analysis_function"
                      ? "Tapez votre fonction en langage naturel ou mathématique (ex : « racine de x carré plus 1 divisé par x moins 2 » ou « (2x-1) exp(x) sur [-2, 3] ») :"
                      : "Décrivez vos objets 3D au clavier (ex : « Plan 2x - y + 3z - 5 = 0 et point A(1 ; 2 ; -1) » ou « Sphère centre (1, 0, 2) rayon 4 ») :"}
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={keyboardInput}
                      onChange={(e) => setKeyboardInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void executeScan("keyboard");
                        }
                      }}
                      placeholder={
                        context === "analysis_function"
                          ? "ex: exponentielle de x moins 1 sur x"
                          : "ex: plan x + 2y - z + 3 = 0 et A(2, -1, 4)"
                      }
                      className={`flex-1 rounded-xl border border-white/20 bg-slate-900 px-3 text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-400 ${
                        boardMode ? "h-12 text-base" : "h-10 text-sm"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => void executeScan("keyboard")}
                      disabled={!keyboardInput.trim() || scanning}
                      className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40 text-xs sm:text-sm"
                    >
                      {scanning ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      Traduire
                    </button>
                  </div>
                </div>
              )}

              {/* Error banner */}
              {errorMsg && (
                <div className="rounded-xl border border-rose-500/45 bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                  {errorMsg}
                </div>
              )}

              {/* MANDATORY CONFIRMATION CARD BEFORE LAUNCHING IN 3D */}
              {result && (
                <div className="rounded-2xl border border-emerald-400/50 bg-emerald-950/25 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      Vérifiez la formule reconnue avant de lancer
                    </span>
                    <span className="text-[11px] text-slate-300">{result.explanation}</span>
                  </div>

                  {/* Crisp Moroccan KaTeX preview */}
                  <div
                    className={`overflow-x-auto rounded-xl border border-white/15 bg-slate-950/90 px-3.5 py-2.5 text-white ${
                      boardMode ? "text-lg" : "text-sm"
                    }`}
                  >
                    <MathFormula
                      tex={
                        result.context === "analysis_function"
                          ? `f(x) = ${expressionToLatex(editableExpr || result.expression)}`
                          : result.latex
                      }
                    />
                  </div>

                  {/* Editable expression guard for Analysis Function */}
                  {result.context === "analysis_function" && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-300">
                        Syntaxe interprétée par le socle (modifiable si besoin) :
                      </label>
                      <input
                        type="text"
                        value={editableExpr}
                        onChange={(e) => setEditableExpr(e.target.value)}
                        className={`w-full rounded-lg border bg-slate-950 px-3 py-1.5 font-mono text-xs text-cyan-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 ${
                          analysisCompiled && !analysisCompiled.ok
                            ? "border-rose-500"
                            : "border-white/20"
                        }`}
                      />
                      {analysisCompiled && !analysisCompiled.ok && (
                        <p className="text-[11px] text-rose-300">{analysisCompiled.error}</p>
                      )}
                    </div>
                  )}

                  {/* Summary chips for recognized 3D spatial parameters */}
                  {result.context === "spatial_geometry" && (
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                      {Object.entries(result.spatial)
                        .filter(([, val]) => val !== null)
                        .map(([k, val]) => (
                          <span
                            key={k}
                            className="rounded-lg border border-emerald-400/35 bg-slate-950/80 px-2 py-1 text-emerald-200"
                          >
                            {k} = {Array.isArray(val) ? `(${val.join(" ; ")})` : String(val)}
                          </span>
                        ))}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setResult(null)}
                      className="rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-300 hover:text-white"
                    >
                      Corriger / Réécrire
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmApply}
                      disabled={
                        result.context === "analysis_function" &&
                        analysisCompiled !== null &&
                        !analysisCompiled.ok
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Confirmer et appliquer à l'expérience
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AiFormulaAssistant;
