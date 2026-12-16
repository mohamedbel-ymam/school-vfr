import React, { useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, X, AlertCircle } from "lucide-react";
import { Button } from "../ui/button";

/**
 * Live camera capture modal using MediaDevices API (rear camera preferred on mobile/tablet).
 */
export default function SmartCameraModal({ open, onClose, onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [facingMode, setFacingMode] = useState("environment");
  const [error, setError] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!open) return undefined;

    let cancelled = false;
    setError(null);
    setReady(false);

    async function startCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError("La caméra n'est pas disponible sur ce navigateur. Utilisez l'import de photo.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setReady(true);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            "Impossible d'accéder à la caméra. Vérifiez les permissions du navigateur ou importez une image."
          );
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, facingMode]);

  if (!open) return null;

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `scan_camera_${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        onCapture(file);
        onClose();
      },
      "image/jpeg",
      0.92
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-indigo-500" />
            <h3 className="text-sm font-semibold">Capturer la feuille depuis la caméra</h3>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Fermer la caméra">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="relative bg-black aspect-[4/3] flex items-center justify-center">
          {error ? (
            <div className="max-w-md px-6 text-center text-sm text-red-300 space-y-2">
              <AlertCircle className="mx-auto h-8 w-8 text-red-400" />
              <p>{error}</p>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-contain"
              />
              {/* Framing guide */}
              <div className="pointer-events-none absolute inset-6 rounded-xl border-2 border-dashed border-white/50" />
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFacingMode((m) => (m === "environment" ? "user" : "environment"))}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Inverser caméra
          </Button>

          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Annuler
            </Button>
            <Button type="button" size="sm" disabled={!ready || Boolean(error)} onClick={handleCapture}>
              <Camera className="mr-1.5 h-4 w-4" />
              Prendre la photo
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
