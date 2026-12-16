import React, { useState } from "react";
import { ZoomIn, ZoomOut, RotateCw, Maximize2, Minimize2, FileText } from "lucide-react";
import { Button } from "../ui/button";

/**
 * Side-by-side preview of the scanned image or PDF (100% client-side ObjectURL, Render-safe).
 */
export default function DocumentPreviewPane({ file, previewUrl }) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [expanded, setExpanded] = useState(false);

  const isPdf = file?.type === "application/pdf";

  const resetView = () => {
    setZoom(1);
    setRotation(0);
  };

  return (
    <div
      className={
        expanded
          ? "fixed inset-4 z-50 flex flex-col rounded-2xl border border-border bg-card shadow-2xl"
          : "flex flex-col rounded-2xl border border-border bg-card overflow-hidden h-full min-h-[420px]"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="h-4 w-4 shrink-0 text-indigo-500" />
          <span className="truncate text-xs font-semibold">
            {file?.name || "Document scanné"}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {!isPdf && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                title="Zoom arrière"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <span className="w-10 text-center text-[11px] font-medium text-muted-foreground">
                {Math.round(zoom * 100)}%
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                title="Zoom avant"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                title="Pivoter 90°"
                onClick={() => setRotation((r) => (r + 90) % 360)}
              >
                <RotateCw className="h-3.5 w-3.5" />
              </Button>
              {(zoom !== 1 || rotation !== 0) && (
                <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-[11px]" onClick={resetView}>
                  Réinit.
                </Button>
              )}
            </>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            title={expanded ? "Réduire" : "Plein écran"}
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      <div className="relative flex-1 overflow-auto bg-slate-950/5 dark:bg-slate-950/60 p-3 flex items-start justify-center">
        {!previewUrl ? (
          <div className="my-auto text-center text-xs text-muted-foreground">
            Aperçu non disponible.
          </div>
        ) : isPdf ? (
          <iframe
            src={previewUrl}
            title="Aperçu PDF"
            className="h-full min-h-[520px] w-full rounded-lg border border-border bg-white"
          />
        ) : (
          <div className="overflow-auto w-full flex justify-center">
            <img
              src={previewUrl}
              alt="Document scanné"
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
                transformOrigin: "top center",
              }}
              className="max-w-full rounded-lg shadow-sm transition-transform duration-150"
            />
          </div>
        )}
      </div>
    </div>
  );
}
