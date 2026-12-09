import React, { useEffect, useMemo, useRef, useState } from "react";
import { SimCanvas, SliderField, StatTile, SegControl } from "../SimControls";

/* ============================================================================
 * 1. MITOSE & MÉIOSE CELLULAIRE
 * ============================================================================ */
const MITOSIS_PHASES = [
  { name: "Interphase (G₂)", dna: "2Q (2n)", desc: "ADN répliqué, chromatine décondensée." },
  { name: "Prophase", dna: "2Q (2n)", desc: "Condensation des chromosomes (2 chromatides), disparition de l'enveloppe nucléaire." },
  { name: "Métaphase", dna: "2Q (2n)", desc: "Alignement des chromosomes sur la plaque équatoriale." },
  { name: "Anaphase", dna: "2Q → 2×Q", desc: "Séparation des chromatides sœurs vers les deux pôles." },
  { name: "Télophase & Cytodiérèse", dna: "2 cellules (2n, Q)", desc: "Reformation de 2 noyaux génétiquement identiques." },
];
const MEIOSIS_PHASES = [
  { name: "Prophase I", dna: "2Q (2n)", desc: "Appariement des chromosomes homologues (tétrades) et crossing-over." },
  { name: "Métaphase I", dna: "2Q (2n)", desc: "Alignement des paires homologues de part et d'autre de l'équateur." },
  { name: "Anaphase I", dna: "2n → 2×n (Q)", desc: "Séparation des chromosomes homologues (division réductionnelle)." },
  { name: "Métaphase II", dna: "2 cellules (n, Q)", desc: "Alignement individuel des chromosomes dans chaque cellule fille." },
  { name: "Télophase II", dna: "4 gamètes (n, Q/2)", desc: "Séparation des chromatides → 4 cellules haploïdes génétiquement uniques." },
];

export function MitosisMeiosisSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [mode, setMode] = useState(() => initialParams.mode ?? "mitosis");
  const [phaseIdx, setPhaseIdx] = useState(0);
  const autoRef = useRef(0);
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    setPhaseIdx(0);
    autoRef.current = 0;
  }, [mode, resetSignal]);

  const phases = mode === "mitosis" ? MITOSIS_PHASES : MEIOSIS_PHASES;
  const cur = phases[Math.min(phaseIdx, phases.length - 1)];

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Division": mode === "mitosis" ? "Mitose" : "Méiose",
        "Phase": cur.name,
        "ADN / Ploïdie": cur.dna,
      },
      measurement: {
        Type: mode === "mitosis" ? "Mitose" : "Méiose",
        Etape: phaseIdx + 1,
        Phase: cur.name,
        ADN_Ploidie: cur.dna,
      },
      point: { x: phaseIdx + 1, y: mode === "mitosis" ? (phaseIdx >= 4 ? 1 : 2) : phaseIdx >= 4 ? 0.5 : phaseIdx >= 2 ? 1 : 2 },
      xLabel: "Étape",
      yLabel: "Quantité d'ADN (Q)",
    });
  }, [mode, phaseIdx, cur]);

  const draw = (ctx, w, h, dt) => {
    if (dt > 0) {
      autoRef.current += dt * 0.45;
      if (autoRef.current >= 1) {
        autoRef.current = 0;
        setPhaseIdx((prev) => (prev + 1) % phases.length);
      }
    }

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.52;
    const drawChromosome = (x, y, col, twoChromatids = true, angle = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = col;
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      if (twoChromatids) {
        ctx.beginPath();
        ctx.moveTo(-7, -14);
        ctx.lineTo(7, 14);
        ctx.moveTo(7, -14);
        ctx.lineTo(-7, 14);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(0, 13);
        ctx.stroke();
      }
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawCell = (x, y, rx, ry) => {
      ctx.fillStyle = "rgba(56,189,248,0.1)";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fill();
    };

    if (mode === "meiosis" && phaseIdx === 4) {
      // 4 haploid gametes
      const pts = [
        [cx - 115, cy - 55],
        [cx + 115, cy - 55],
        [cx - 115, cy + 55],
        [cx + 115, cy + 55],
      ];
      pts.forEach(([px, py], i) => {
        drawCell(px, py, 56, 42);
        drawChromosome(px - 14, py, i % 2 === 0 ? "#38bdf8" : "#f472b6", false);
        drawChromosome(px + 14, py, i < 2 ? "#10b981" : "#f59e0b", false);
      });
    } else if (phaseIdx === 4 || (mode === "meiosis" && phaseIdx === 3)) {
      // 2 daughter cells
      const twoC = mode === "meiosis" && phaseIdx === 3;
      [cx - 115, cx + 115].forEach((px, idx) => {
        drawCell(px, cy, 85, 78);
        drawChromosome(px - 22, cy - 16, idx === 0 || mode === "mitosis" ? "#38bdf8" : "#f472b6", twoC);
        drawChromosome(px + 22, cy - 16, "#10b981", twoC);
        if (mode === "mitosis") {
          drawChromosome(px - 22, cy + 18, "#f472b6", false);
          drawChromosome(px + 22, cy + 18, "#f59e0b", false);
        }
      });
    } else {
      // Single dividing cell
      const stretch = phaseIdx === 3 ? 1.24 : 1.0;
      drawCell(cx, cy, 130 * stretch, 95);

      // Centrosomes & spindle fibers
      if (phaseIdx >= 1) {
        const poleL = cx - 108 * stretch;
        const poleR = cx + 108 * stretch;
        [poleL, poleR].forEach((p) => {
          ctx.fillStyle = "#fbbf24";
          ctx.beginPath();
          ctx.arc(p, cy, 5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.strokeStyle = "rgba(251,191,36,0.22)";
        ctx.lineWidth = 1.2;
        [-45, -18, 18, 45].forEach((dy) => {
          ctx.beginPath();
          ctx.moveTo(poleL, cy);
          ctx.quadraticCurveTo(cx, cy + dy * 1.4, poleR, cy);
          ctx.stroke();
        });
      }

      const cols = ["#38bdf8", "#f472b6", "#10b981", "#f59e0b"];
      if (phaseIdx === 0 || phaseIdx === 1) {
        // Scattered in nucleus
        if (phaseIdx === 0) {
          ctx.strokeStyle = "rgba(168,85,247,0.6)";
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(cx, cy, 62, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        cols.forEach((c, i) => {
          const ang = (i / 4) * Math.PI * 2 + 0.4;
          drawChromosome(cx + Math.cos(ang) * 32, cy + Math.sin(ang) * 28, c, true, i * 0.5);
        });
      } else if (phaseIdx === 2) {
        // Equatorial alignment
        cols.forEach((c, i) => {
          const offsetX = mode === "meiosis" ? (i % 2 === 0 ? -18 : 18) : 0;
          const offsetY = mode === "meiosis" ? (i < 2 ? -30 : 30) : -45 + i * 30;
          drawChromosome(cx + offsetX, cy + offsetY, c, true, Math.PI / 2);
        });
      } else if (phaseIdx === 3) {
        // Anaphase separation
        const sep = 68;
        if (mode === "mitosis") {
          cols.forEach((c, i) => {
            const dy = -45 + i * 30;
            drawChromosome(cx - sep, cy + dy, c, false, 0.3);
            drawChromosome(cx + sep, cy + dy, c, false, -0.3);
          });
        } else {
          // Homologs separate (still 2 chromatids!)
          drawChromosome(cx - sep, cy - 26, cols[0], true);
          drawChromosome(cx + sep, cy - 26, cols[1], true);
          drawChromosome(cx - sep, cy + 26, cols[2], true);
          drawChromosome(cx + sep, cy + 26, cols[3], true);
        }
      }
    }

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 13px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(`${mode === "mitosis" ? "Mitose" : "Méiose"} — ${cur.name}`, 14, 24);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(cur.desc, 14, h - 12);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegControl
          value={mode}
          onChange={setMode}
          options={[
            { value: "mitosis", label: "Mitose (2n → 2 × 2n)" },
            { value: "meiosis", label: "Méiose (2n → 4 × n)" },
          ]}
        />
        <span className="text-xs font-mono text-emerald-500 font-semibold">{cur.dna}</span>
      </div>
      <SimCanvas draw={draw} playing={playing} speed={speed} height={310} />
      <div className="flex flex-wrap gap-1.5">
        {phases.map((p, idx) => (
          <button
            key={p.name}
            type="button"
            onClick={() => { setPhaseIdx(idx); autoRef.current = 0; }}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
              idx === phaseIdx ? "bg-primary text-primary-foreground border-primary" : "bg-muted/40 border-border hover:bg-muted"
            }`}
          >
            {idx + 1}. {p.name}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. SYNTHÈSE DES PROTÉINES (ADN → ARNm → Ribosome → Acides aminés)
 * ============================================================================ */
const CODON_TABLE = {
  AUG: "Met (Départ)", GCU: "Ala", GCC: "Ala", GGA: "Gly", GGC: "Gly",
  UUU: "Phe", UUC: "Phe", UAC: "Tyr", UAU: "Tyr", CAU: "His",
  CCG: "Pro", AAG: "Lys", UAA: "STOP", UAG: "STOP", UGA: "STOP",
  CAG: "Gln", GAG: "Glu", UGU: "Cys", GUG: "Val",
};
const PRESET_DNA = {
  normal: { label: "Allèle normal", dna: "TACCGGAAAGTGATT" },
  silent: { label: "Mutation silencieuse", dna: "TACCGGAAAGTCATT" },
  missense: { label: "Mutation faux-sens", dna: "TACCGGGAAGTGATT" },
  nonsense: { label: "Mutation non-sens (STOP)", dna: "TACCGGATTGTGATT" },
};
function transcribe(dna) {
  const map = { A: "U", T: "A", C: "G", G: "C" };
  return dna.split("").map((b) => map[b] || "?").join("");
}
function translate(mrna) {
  const res = [];
  for (let i = 0; i + 2 < mrna.length; i += 3) {
    const cod = mrna.slice(i, i + 3);
    const aa = CODON_TABLE[cod] || "Xaa";
    res.push({ cod, aa });
    if (aa === "STOP") break;
  }
  return res;
}

export function ProteinSynthesisSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [preset, setPreset] = useState(() => initialParams.sequence_preset ?? "normal");
  const posRef = useRef(0);
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    posRef.current = 0;
  }, [preset, resetSignal]);

  const dna = (PRESET_DNA[preset] || PRESET_DNA.normal).dna;
  const mrna = transcribe(dna);
  const chain = useMemo(() => translate(mrna), [mrna]);
  const proteinStr = chain.map((c) => c.aa).join(" - ");

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Allèle": (PRESET_DNA[preset] || PRESET_DNA.normal).label,
        "ARNm": mrna,
        "Longueur protéine": `${chain.filter((c) => c.aa !== "STOP").length} AA`,
      },
      measurement: {
        Allele: preset,
        ADN_transcrit: dna,
        ARNm: mrna,
        Polypeptide: proteinStr,
      },
      point: { x: Object.keys(PRESET_DNA).indexOf(preset) + 1, y: chain.filter((c) => c.aa !== "STOP").length },
      xLabel: "Allèle",
      yLabel: "Acides aminés",
    });
  }, [preset, dna, mrna, chain, proteinStr]);

  const draw = (ctx, w, h, dt) => {
    if (dt > 0) {
      posRef.current = (posRef.current + dt * 0.7) % (chain.length + 1);
    }
    const activeCodon = Math.min(chain.length - 1, Math.floor(posRef.current));

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const baseColors = { A: "#38bdf8", T: "#f59e0b", U: "#ec4899", C: "#10b981", G: "#a855f7" };
    const startX = 48;
    const cellW = Math.min(36, (w - 96) / dna.length);

    // 1. DNA strand (Nucleus)
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText("1. Brin transcrit d'ADN (3' → 5') — Noyau", startX, 34);
    dna.split("").forEach((b, i) => {
      const bx = startX + i * cellW;
      ctx.fillStyle = baseColors[b] || "#64748b";
      ctx.fillRect(bx, 44, cellW - 3, 28);
      ctx.fillStyle = "#0b1120";
      ctx.font = "bold 13px ui-monospace, monospace";
      ctx.fillText(b, bx + cellW * 0.34, 63);
    });

    // 2. mRNA strand (Transcription)
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText("2. ARNm synthétisé (5' → 3') — Cytoplasme", startX, 110);
    mrna.split("").forEach((b, i) => {
      const bx = startX + i * cellW;
      const inActive = Math.floor(i / 3) === activeCodon;
      ctx.fillStyle = baseColors[b] || "#64748b";
      ctx.fillRect(bx, 120, cellW - 3, 28);
      if (inActive) {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(bx - 1, 119, cellW - 1, 30);
      }
      ctx.fillStyle = "#0b1120";
      ctx.font = "bold 13px ui-monospace, monospace";
      ctx.fillText(b, bx + cellW * 0.34, 139);
    });

    // Ribosome ellipse highlighting active codon
    const ribX = startX + (activeCodon * 3 + 1.5) * cellW;
    ctx.strokeStyle = "rgba(253,224,71,0.7)";
    ctx.fillStyle = "rgba(253,224,71,0.12)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ribX, 134, cellW * 1.8, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 10px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText("Ribosome", ribX - 24, 178);

    // 3. Polypeptide chain
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText("3. Chaîne polypeptidique assemblée (Traduction)", startX, 212);
    chain.forEach((item, idx) => {
      const ax = startX + idx * (cellW * 3);
      const isBuilt = idx <= activeCodon;
      ctx.fillStyle = item.aa === "STOP" ? "#ef4444" : isBuilt ? "#10b981" : "rgba(100,116,139,0.35)";
      ctx.beginPath();
      ctx.roundRect(ax, 224, cellW * 2.75, 42, 10);
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.fillText(item.aa, ax + 8, 244);
      ctx.fillStyle = "rgba(248,250,252,0.78)";
      ctx.font = "10px ui-monospace, monospace";
      ctx.fillText(item.cod, ax + 8, 258);
    });
  };

  return (
    <div className="space-y-4">
      <SegControl
        value={preset}
        onChange={setPreset}
        options={Object.entries(PRESET_DNA).map(([k, v]) => ({ value: k, label: v.label }))}
      />
      <SimCanvas draw={draw} playing={playing} speed={speed} height={295} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <StatTile label="ADN transcrit (3'→5')" value={dna} />
        <StatTile label="ARNm (5'→3')" value={mrna} accent="text-sky-500" />
        <StatTile label="Polypeptide" value={proteinStr} accent="text-emerald-500" />
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. PHOTOSYNTHÈSE & FACTEURS LIMITANTS
 * ============================================================================ */
export function PhotosynthesisSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [light, setLight] = useState(() => Number(initialParams.light_pct ?? 60));
  const [co2, setCo2] = useState(() => Number(initialParams.co2_ppm ?? 400));
  const [tempC, setTempC] = useState(() => Number(initialParams.temp_c ?? 24));
  const bubblesRef = useRef([]);
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setLight(Number(initialParams.light_pct ?? 60));
    setCo2(Number(initialParams.co2_ppm ?? 400));
    setTempC(Number(initialParams.temp_c ?? 24));
  }, [resetSignal, initialParams]);

  // Michaelis-Menten style limiting factors
  const fLight = light / (light + 22);
  const fCo2 = co2 / (co2 + 280);
  const fTemp = tempC > 45 ? 0 : Math.exp(-Math.pow((tempC - 27) / 13, 2));
  const rateO2 = Math.round(95 * Math.min(fLight, fCo2) * fTemp);
  const limiting =
    fTemp < 0.35 ? "Température" : fLight < fCo2 ? "Intensité lumineuse" : "Concentration en CO₂";

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Lumière (%)": light,
        "CO₂ (ppm)": co2,
        "Température (°C)": tempC,
        "Bulles O₂ / min": rateO2,
        "Facteur limitant": limiting,
      },
      measurement: {
        Lumiere_pct: light,
        CO2_ppm: co2,
        Temp_C: tempC,
        O2_bulles_min: rateO2,
        Limitant: limiting,
      },
      point: { x: light, y: rateO2 },
      xLabel: "Lumière (%)",
      yLabel: "Débit O₂ (bulles/min)",
    });
  }, [light, co2, tempC, rateO2, limiting]);

  const draw = (ctx, w, h, dt) => {
    if (dt > 0) {
      if (Math.random() < (rateO2 / 60) * dt * 2.5) {
        bubblesRef.current.push({ x: w * 0.48 + (Math.random() - 0.5) * 36, y: h * 0.68, r: 3 + Math.random() * 3 });
      }
      bubblesRef.current.forEach((b) => {
        b.y -= (45 + b.r * 8) * dt;
      });
      bubblesRef.current = bubblesRef.current.filter((b) => b.y > 46);
    }

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Lamp glow on left
    const lampAlpha = 0.08 + (light / 100) * 0.45;
    const grad = ctx.createRadialGradient(54, h * 0.48, 8, 54, h * 0.48, 220);
    grad.addColorStop(0, `rgba(253,224,71,${lampAlpha})`);
    grad.addColorStop(1, "rgba(253,224,71,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(54, h * 0.48, 16, 0, Math.PI * 2);
    ctx.fill();

    // Beaker with Elodea plant
    const bx = w * 0.32;
    const bw = w * 0.34;
    const by = 40;
    const bh = h - 70;
    ctx.fillStyle = "rgba(14,165,233,0.16)";
    ctx.fillRect(bx, by + 18, bw, bh - 18);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    // Elodea stem & leaves
    const px = bx + bw * 0.5;
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px, by + bh - 8);
    ctx.lineTo(px, by + bh * 0.52);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const ly = by + bh - 24 - i * 18;
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.ellipse(px - 16, ly, 16, 5, -0.3, 0, Math.PI * 2);
      ctx.ellipse(px + 16, ly, 16, 5, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // O2 bubbles
    bubblesRef.current.forEach((b) => {
      ctx.strokeStyle = "#e0f2fe";
      ctx.fillStyle = "rgba(224,242,254,0.45)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Right: saturation curve preview
    const cx = w * 0.72;
    const cw = w * 0.24;
    const cy = 60;
    const ch = h - 110;
    ctx.strokeStyle = "rgba(148,163,184,0.35)";
    ctx.strokeRect(cx, cy, cw, ch);
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const l = (i / 40) * 100;
      const r = 95 * Math.min(l / (l + 22), fCo2) * fTemp;
      const gx = cx + (l / 100) * cw;
      const gy = cy + ch - (r / 100) * ch;
      if (i === 0) ctx.moveTo(gx, gy);
      else ctx.lineTo(gx, gy);
    }
    ctx.stroke();
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(cx + (light / 100) * cw, cy + ch - (rateO2 / 100) * ch, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.fillText(`O₂ = ${rateO2} bulles/min`, cx, 46);
    ctx.fillStyle = "#fbbf24";
    ctx.fillText(`Limitant : ${limiting}`, 14, h - 12);
  };

  return (
    <div className="space-y-4">
      <SimCanvas draw={draw} playing={playing} speed={speed} height={310} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="Production d'O₂" value={`${rateO2} bulles/min`} accent="text-emerald-500" />
        <StatTile label="Facteur limitant" value={limiting} accent="text-amber-500" />
        <StatTile label="Lumière" value={`${light} %`} />
        <StatTile label="CO₂ dissous" value={`${co2} ppm`} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Intensité lumineuse" value={light} min={0} max={100} step={2} unit="%" onChange={setLight} />
        <SliderField label="Teneur en CO₂" value={co2} min={50} max={1200} step={25} unit="ppm" onChange={setCo2} />
        <SliderField label="Température" value={tempC} min={5} max={48} step={1} unit="°C" onChange={setTempC} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. RESPIRATION CELLULAIRE & ÉCHANGES GAZEUX ALVÉOLAIRES
 * ============================================================================ */
export function CellularRespirationSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [effort, setEffort] = useState(() => Number(initialParams.effort_pct ?? 30));
  const [altitude, setAltitude] = useState(() => Number(initialParams.altitude_m ?? 0));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setEffort(Number(initialParams.effort_pct ?? 30));
    setAltitude(Number(initialParams.altitude_m ?? 0));
  }, [resetSignal, initialParams]);

  const pO2Alv = Math.max(40, 104 * Math.exp(-altitude / 8200));
  const pO2Ven = Math.max(18, 40 - effort * 0.2);
  const deltaPO2 = Math.max(0, pO2Alv - pO2Ven);
  const spo2 = Math.min(99, Math.round(100 / (1 + Math.exp(-(pO2Alv - 38) / 14))));
  const vo2 = Number((0.25 + (effort / 100) * 2.8 * (spo2 / 98)).toFixed(2));
  const atpRel = Math.round(vo2 * 36 * 10);

  useEffect(() => {
    telRef.current?.({
      variables: {
        "P(O₂) alvéolaire": `${pO2Alv.toFixed(0)} mmHg`,
        "ΔP(O₂)": `${deltaPO2.toFixed(0)} mmHg`,
        "Saturation SpO₂": `${spo2} %`,
        "VO₂ (L/min)": vo2,
      },
      measurement: {
        Effort_pct: effort,
        Altitude_m: altitude,
        PO2_alveole_mmHg: Number(pO2Alv.toFixed(1)),
        SpO2_pct: spo2,
        VO2_Lmin: vo2,
        ATP_rel: atpRel,
      },
      point: { x: effort, y: vo2 },
      xLabel: "Effort (%)",
      yLabel: "Consommation VO₂ (L/min)",
    });
  }, [effort, altitude, pO2Alv, deltaPO2, spo2, vo2, atpRel]);

  const draw = (ctx, w, h, _dt, elapsed) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Alveolus (top half)
    ctx.fillStyle = "rgba(56,189,248,0.12)";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.3, w * 0.36, h * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Capillary (bottom band)
    const capY = h * 0.66;
    const capGrad = ctx.createLinearGradient(0, capY, w, capY);
    capGrad.addColorStop(0, "rgba(99,102,241,0.45)"); // venous (O2-poor)
    capGrad.addColorStop(1, "rgba(239,68,68,0.65)"); // arterial (O2-rich)
    ctx.fillStyle = capGrad;
    ctx.fillRect(24, capY, w - 48, 56);
    ctx.strokeStyle = "#f87171";
    ctx.strokeRect(24, capY, w - 48, 56);

    // Animated O2 diffusing down (alveolus -> capillary) & CO2 diffusing up
    const nO2 = Math.max(3, Math.round(deltaPO2 / 10));
    for (let i = 0; i < nO2; i++) {
      const f = (elapsed * (0.4 + effort / 160) + i / nO2) % 1;
      const x = w * 0.25 + ((i * 59) % (w * 0.5));
      const y = h * 0.34 + f * (capY + 28 - h * 0.34);
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      const f = (elapsed * (0.35 + effort / 180) + i / 5) % 1;
      const x = w * 0.3 + ((i * 73) % (w * 0.42));
      const y = capY + 20 - f * (capY + 20 - h * 0.3);
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Labels
    ctx.fillStyle = "#e0f2fe";
    ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(`Alvéole pulmonaire — P(O₂) = ${pO2Alv.toFixed(0)} mmHg`, w * 0.24, h * 0.24);
    ctx.fillStyle = "#fecaca";
    ctx.fillText(`Sang veineux (P_O₂ = ${pO2Ven.toFixed(0)})  →  Capillaire  →  Sang artériel (SpO₂ = ${spo2} %)`, 34, capY + 34);
    ctx.fillStyle = "#38bdf8";
    ctx.fillText("● O₂ (diffusion ↓)", 16, 22);
    ctx.fillStyle = "#f59e0b";
    ctx.fillText("● CO₂ (diffusion ↑)", 150, 22);
  };

  return (
    <div className="space-y-4">
      <SimCanvas draw={draw} playing={playing} speed={speed} height={300} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile label="P(O₂) alvéolaire" value={`${pO2Alv.toFixed(0)} mmHg`} accent="text-sky-500" />
        <StatTile label="Saturation SpO₂" value={`${spo2} %`} accent={spo2 < 90 ? "text-rose-500" : "text-emerald-500"} />
        <StatTile label="Consommation VO₂" value={`${vo2} L/min`} />
        <StatTile label="Flux ATP cellulaire" value={`${atpRel} u.a.`} accent="text-amber-500" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Intensité de l'effort physique" value={effort} min={0} max={100} step={5} unit="%" onChange={setEffort} />
        <SliderField label="Altitude" value={altitude} min={0} max={5500} step={250} unit="m" onChange={setAltitude} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. ACTIVITÉ ENZYMATIQUE (Température, pH, Substrat [S])
 * ============================================================================ */
export function EnzymeKineticsSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [enzyme, setEnzyme] = useState(() => initialParams.enzyme_type ?? "amylase");
  const [tempC, setTempC] = useState(() => Number(initialParams.temp_c ?? 37));
  const [ph, setPh] = useState(() => Number(initialParams.ph ?? 7.0));
  const [sub, setSub] = useState(() => Number(initialParams.substrate_m ?? 50));
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setTempC(Number(initialParams.temp_c ?? 37));
    setPh(Number(initialParams.ph ?? 7.0));
    setSub(Number(initialParams.substrate_m ?? 50));
  }, [resetSignal, initialParams]);

  const optPh = enzyme === "amylase" ? 7.0 : 2.0;
  const optTemp = 37;
  const denatured = tempC > 58;
  const fTemp = denatured ? 0 : tempC <= optTemp ? Math.exp(-Math.pow((tempC - optTemp) / 16, 2)) : Math.exp(-Math.pow((tempC - optTemp) / 8, 2));
  const fPh = Math.exp(-Math.pow((ph - optPh) / 1.7, 2));
  const fSub = sub / (sub + 20);
  const velocity = Number((100 * fTemp * fPh * fSub).toFixed(1));

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Enzyme": enzyme === "amylase" ? "Amylase (pH opt 7)" : "Pepsine (pH opt 2)",
        "T (°C)": tempC,
        "pH": Number(ph.toFixed(1)),
        "Vitesse catalyse": `${velocity} %`,
      },
      measurement: {
        Enzyme: enzyme,
        Temp_C: tempC,
        pH: Number(ph.toFixed(1)),
        Substrat_mM: sub,
        Vitesse_pct: velocity,
        Denaturee: denatured ? "Oui" : "Non",
      },
      point: { x: tempC, y: velocity },
      xLabel: "Température (°C)",
      yLabel: "Activité enzymatique (%)",
    });
  }, [enzyme, tempC, ph, sub, velocity, denatured]);

  const draw = (ctx, w, h, _dt, elapsed) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Left: Molecular lock-and-key active site
    const ex = w * 0.26;
    const ey = h * 0.52;
    ctx.fillStyle = denatured ? "#ef4444" : "#38bdf8";
    ctx.beginPath();
    if (denatured) {
      // Distorted denatured blob
      ctx.ellipse(ex, ey, 58, 28, 0.4, 0, Math.PI * 2);
    } else {
      ctx.arc(ex, ey, 46, 0.35, Math.PI * 2 - 0.35);
      ctx.lineTo(ex, ey);
    }
    ctx.fill();

    // Substrate approaching active site
    const cycle = (elapsed * (0.4 + velocity / 60)) % 1;
    const sx = ex + 110 - cycle * 85;
    ctx.fillStyle = cycle > 0.72 && !denatured ? "#10b981" : "#f59e0b";
    ctx.beginPath();
    ctx.arc(sx, ey, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(denatured ? "Enzyme dénaturée (site actif détruit)" : "Complexe Enzyme-Substrat (ES)", 14, 24);

    // Right: Activity vs Temperature curve
    const gx = w * 0.54;
    const gw = w * 0.41;
    const gy = 40;
    const gh = h - 80;
    ctx.strokeStyle = "rgba(148,163,184,0.3)";
    ctx.strokeRect(gx, gy, gw, gh);

    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 65; i++) {
      const t = 5 + i;
      const ft = t > 58 ? 0 : t <= optTemp ? Math.exp(-Math.pow((t - optTemp) / 16, 2)) : Math.exp(-Math.pow((t - optTemp) / 8, 2));
      const v = 100 * ft * fPh * fSub;
      const px = gx + ((t - 5) / 65) * gw;
      const py = gy + gh - (v / 100) * gh;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Live dot
    const dx = gx + ((tempC - 5) / 65) * gw;
    const dy = gy + gh - (velocity / 100) * gh;
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(dx, dy, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillText(`Activité = ${velocity} % (T_opt = 37°C, pH_opt = ${optPh})`, gx, 26);
  };

  return (
    <div className="space-y-4">
      <SegControl
        value={enzyme}
        onChange={(v) => { setEnzyme(v); setPh(v === "amylase" ? 7.0 : 2.0); }}
        options={[
          { value: "amylase", label: "Amylase salivaire (pH opt ≈ 7)" },
          { value: "pepsin", label: "Pepsine gastrique (pH opt ≈ 2)" },
        ]}
      />
      <SimCanvas draw={draw} playing={playing} speed={speed} height={295} />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Température T" value={tempC} min={5} max={70} step={1} unit="°C" onChange={setTempC} />
        <SliderField label="pH du milieu" value={ph} min={1.0} max={11.0} step={0.2} onChange={setPh} />
        <SliderField label="Concentration substrat [S]" value={sub} min={5} max={150} step={5} unit="mmol/L" onChange={setSub} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. TRANSMISSION GÉNÉTIQUE & LOIS DE MENDEL (Échiquier de Punnett)
 * ============================================================================ */
function getGametes(g1, g2, dihybrid) {
  if (!dihybrid) return [g1[0], g1[1]];
  return [g1[0] + g2[0], g1[0] + g2[1], g1[1] + g2[0], g1[1] + g2[1]];
}
function sortAlleles(a, b) {
  return a === a.toUpperCase() && b !== b.toUpperCase() ? a + b : b === b.toUpperCase() && a !== a.toUpperCase() ? b + a : a + b;
}

export function MendelianGeneticsSim({ initialParams = {}, resetSignal, onTelemetry }) {
  const [mode, setMode] = useState(() => initialParams.mode ?? "monohybrid");
  const [p1G1, setP1G1] = useState(() => initialParams.p1_g1 ?? "Aa");
  const [p2G1, setP2G1] = useState(() => initialParams.p2_g1 ?? "Aa");
  const [p1G2, setP1G2] = useState(() => initialParams.p1_g2 ?? "Bb");
  const [p2G2, setP2G2] = useState(() => initialParams.p2_g2 ?? "Bb");
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setP1G1("Aa");
    setP2G1("Aa");
    setP1G2("Bb");
    setP2G2("Bb");
  }, [resetSignal]);

  const di = mode === "dihybrid";
  const gam1 = getGametes(p1G1, p1G2, di);
  const gam2 = getGametes(p2G1, p2G2, di);

  const { grid, phenoCounts } = useMemo(() => {
    const counts = {};
    const rows = gam1.map((gA) =>
      gam2.map((gB) => {
        const locus1 = sortAlleles(gA[0], gB[0]);
        const locus2 = di ? sortAlleles(gA[1], gB[1]) : "";
        const geno = locus1 + locus2;
        const pA = locus1.includes("A") ? "Jaune [A]" : "Vert [a]";
        const pB = di ? (locus2.includes("B") ? "Lisse [B]" : "Ridé [b]") : "";
        const pheno = di ? `${pA} · ${pB}` : pA;
        counts[pheno] = (counts[pheno] || 0) + 1;
        return { geno, pheno, isDomA: locus1.includes("A"), isDomB: di ? locus2.includes("B") : true };
      })
    );
    return { grid: rows, phenoCounts: counts };
  }, [gam1, gam2, di]);

  const total = gam1.length * gam2.length;
  const domCount = Object.entries(phenoCounts)
    .filter(([k]) => k.startsWith("Jaune"))
    .reduce((acc, [, v]) => acc + v, 0);
  const domPct = Math.round((domCount / total) * 100);

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Croisement": di ? `${p1G1}${p1G2} × ${p2G1}${p2G2}` : `${p1G1} × ${p2G1}`,
        "Cases Punnett": total,
        "Phénotype [A]": `${domPct} %`,
      },
      measurement: {
        Mode: di ? "Dihybridisme" : "Monohybridisme",
        Croisement: di ? `${p1G1}${p1G2} × ${p2G1}${p2G2}` : `${p1G1} × ${p2G1}`,
        Dominant_A_pct: domPct,
        Recessif_a_pct: 100 - domPct,
      },
      point: { x: total, y: domPct },
      xLabel: "Combinaisons",
      yLabel: "Phénotype dominant (%)",
    });
  }, [di, p1G1, p1G2, p2G1, p2G2, total, domPct]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegControl
          value={mode}
          onChange={setMode}
          options={[
            { value: "monohybrid", label: "Monohybridisme (2×2)" },
            { value: "dihybrid", label: "Dihybridisme (4×4)" },
          ]}
        />
        <span className="text-xs text-muted-foreground">A = Jaune (dominant), a = Vert • B = Lisse, b = Ridé</span>
      </div>

      {/* Parent allele selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-border/70 bg-muted/20 p-3">
        <div className="space-y-2">
          <div className="text-xs font-semibold">Parent 1 : {p1G1}{di ? p1G2 : ""}</div>
          <div className="flex flex-wrap gap-1.5">
            {["AA", "Aa", "aa"].map((g) => (
              <button key={g} type="button" onClick={() => setP1G1(g)} className={`px-2.5 py-1 rounded-lg text-xs font-mono border ${p1G1 === g ? "bg-primary text-primary-foreground" : "bg-background"}`}>{g}</button>
            ))}
            {di && ["BB", "Bb", "bb"].map((g) => (
              <button key={g} type="button" onClick={() => setP1G2(g)} className={`px-2.5 py-1 rounded-lg text-xs font-mono border ${p1G2 === g ? "bg-emerald-600 text-white" : "bg-background"}`}>{g}</button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <div className="text-xs font-semibold">Parent 2 : {p2G1}{di ? p2G2 : ""}</div>
          <div className="flex flex-wrap gap-1.5">
            {["AA", "Aa", "aa"].map((g) => (
              <button key={g} type="button" onClick={() => setP2G1(g)} className={`px-2.5 py-1 rounded-lg text-xs font-mono border ${p2G1 === g ? "bg-primary text-primary-foreground" : "bg-background"}`}>{g}</button>
            ))}
            {di && ["BB", "Bb", "bb"].map((g) => (
              <button key={g} type="button" onClick={() => setP2G2(g)} className={`px-2.5 py-1 rounded-lg text-xs font-mono border ${p2G2 === g ? "bg-emerald-600 text-white" : "bg-background"}`}>{g}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Punnett square */}
      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-950 p-3 text-slate-100">
        <table className="w-full text-center border-collapse">
          <thead>
            <tr>
              <th className="p-2 text-xs text-slate-400 border border-slate-800">Gamètes</th>
              {gam2.map((g, i) => (
                <th key={i} className="p-2 font-mono text-xs text-sky-400 border border-slate-800">{g}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((row, rIdx) => (
              <tr key={rIdx}>
                <th className="p-2 font-mono text-xs text-amber-400 border border-slate-800">{gam1[rIdx]}</th>
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="p-2 border border-slate-800">
                    <div className="inline-flex items-center gap-1.5">
                      <span
                        className={`inline-block h-3.5 w-3.5 ${cell.isDomB ? "rounded-full" : "rounded-xs"}`}
                        style={{ backgroundColor: cell.isDomA ? "#facc15" : "#22c55e" }}
                      />
                      <span className="font-mono text-xs font-bold">{cell.geno}</span>
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {Object.entries(phenoCounts).map(([pheno, count]) => (
          <StatTile key={pheno} label={pheno} value={`${count}/${total} (${Math.round((count / total) * 100)} %)`} accent="text-emerald-500" />
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. POTENTIEL D'ACTION & TRANSMISSION SYNAPTIQUE
 * ============================================================================ */
export function ActionPotentialSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [stimulus, setStimulus] = useState(() => Number(initialParams.stimulus_mv ?? 25));
  const [myelin, setMyelin] = useState(() => Boolean(initialParams.myelin ?? true));
  const tRef = useRef(0);
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    tRef.current = 0;
  }, [stimulus, myelin, resetSignal]);

  const fired = stimulus >= 15; // -70 + 15 = -55 mV threshold
  const condSpeed = myelin ? 85 : 12; // m/s

  const vmAt = (ms) => {
    if (!fired) {
      return -70 + stimulus * Math.exp(-Math.pow((ms - 1.5) / 0.8, 2));
    }
    if (ms < 1.0) return -70;
    if (ms < 1.6) return -70 + ((ms - 1.0) / 0.6) * 15;
    if (ms < 2.4) return -55 + ((ms - 1.6) / 0.8) * 90; // Na+ influx -> +35 mV
    if (ms < 3.6) return 35 - ((ms - 2.4) / 1.2) * 115; // K+ efflux -> -80 mV
    if (ms < 5.2) return -80 + ((ms - 3.6) / 1.6) * 10; // return to -70 mV
    return -70;
  };

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Stimulus (mV)": `+${stimulus} mV`,
        "Réponse": fired ? "Potentiel d'action (+35 mV)" : "Sous-seuil (pas de PA)",
        "Vitesse conduction": `${condSpeed} m/s`,
      },
      measurement: {
        Stimulus_mV: stimulus,
        Myeline: myelin ? "Oui" : "Non",
        PA_declenche: fired ? "Oui" : "Non",
        Pic_mV: fired ? 35 : -70 + stimulus,
        Vitesse_ms: condSpeed,
      },
      point: { x: stimulus, y: fired ? 35 : -70 + stimulus },
      xLabel: "Stimulus (mV)",
      yLabel: "Pic V_m (mV)",
    });
  }, [stimulus, myelin, fired, condSpeed]);

  const draw = (ctx, w, h, dt) => {
    if (dt > 0) tRef.current = (tRef.current + dt * 1.8) % 6.5;
    const tNow = tRef.current;

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Top: V_m(t) oscilloscope (62% height)
    const pad = { l: 48, r: 20, t: 24, b: 120 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const toX = (ms) => pad.l + (ms / 6.5) * pw;
    const toY = (mv) => pad.t + ph - ((mv + 90) / 140) * ph;

    // Threshold line (-55 mV) & Rest (-70 mV)
    [
      [-55, "Seuil -55 mV", "rgba(245,158,11,0.55)"],
      [-70, "Repos -70 mV", "rgba(148,163,184,0.35)"],
      [0, "0 mV", "rgba(148,163,184,0.2)"],
    ].forEach(([mv, lbl, col]) => {
      ctx.strokeStyle = col;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.l, toY(mv));
      ctx.lineTo(w - pad.r, toY(mv));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "10px ui-monospace, monospace";
      ctx.fillText(lbl, w - 98, toY(mv) - 4);
    });

    // Curve
    ctx.strokeStyle = fired ? "#10b981" : "#38bdf8";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const ms = (i / 140) * 6.5;
      if (i === 0) ctx.moveTo(toX(ms), toY(vmAt(ms)));
      else ctx.lineTo(toX(ms), toY(vmAt(ms)));
    }
    ctx.stroke();

    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(toX(tNow), toY(vmAt(tNow)), 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Bottom: Axon + Synapse vesicle release
    const axY = h - 55;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(40, axY - 14, w - 150, 28);
    if (myelin) {
      ctx.fillStyle = "rgba(251,191,36,0.4)";
      for (let x = 60; x < w - 160; x += 72) {
        ctx.fillRect(x, axY - 19, 48, 38);
      }
    }
    if (fired) {
      const pulseX = 40 + (tNow / 6.5) * (w - 150);
      ctx.fillStyle = "#34d399";
      ctx.beginPath();
      ctx.arc(pulseX, axY, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    // Post-synaptic bulb
    ctx.strokeStyle = "#a855f7";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w - 58, axY, 26, Math.PI * 0.6, Math.PI * 1.4);
    ctx.stroke();

    // Neurotransmitter vesicles in synaptic cleft when impulse arrives
    if (fired && tNow > 4.2) {
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = "#c084fc";
        ctx.beginPath();
        ctx.arc(w - 98 + ((tNow - 4.2) * 14) + (i % 3) * 5, axY - 18 + i * 6, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "11px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(fired ? "Canaux Na⁺ ouverts → Dépolarisation → Exocytose synaptique" : "Stimulus insuffisant (< -55 mV) : loi du tout ou rien", 40, h - 10);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input type="checkbox" checked={myelin} onChange={(e) => setMyelin(e.target.checked)} className="accent-amber-500" />
          Gaine de myéline (conduction saltatoire rapide)
        </label>
        <span className={`text-xs font-mono font-bold ${fired ? "text-emerald-500" : "text-amber-500"}`}>
          {fired ? "PA déclenché (+35 mV)" : "Sous le seuil (-55 mV)"}
        </span>
      </div>
      <SimCanvas draw={draw} playing={playing} speed={speed} height={320} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Intensité de stimulation" value={stimulus} min={0} max={50} step={1} unit="mV" onChange={setStimulus} />
        <StatTile label="Vitesse de conduction" value={`${condSpeed} m/s`} accent="text-sky-500" />
      </div>
    </div>
  );
}

/* ============================================================================
 * 8. RÉPONSE IMMUNITAIRE (Innée vs Adaptative & Mémoire vaccinale)
 * ============================================================================ */
export function ImmuneResponseSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [load, setLoad] = useState(() => Number(initialParams.antigen_load ?? 45));
  const [vaccinated, setVaccinated] = useState(() => Boolean(initialParams.vaccinated ?? false));
  const dayRef = useRef(0);
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    dayRef.current = 0;
  }, [load, vaccinated, resetSignal]);

  const peakAbDay = vaccinated ? 3.5 : 10.5;
  const peakAbVal = vaccinated ? 95 : 52;
  const clearDay = vaccinated ? 6 : 15;

  const antigenAt = (d) => load * Math.exp(-Math.pow((d - (vaccinated ? 1.8 : 5.2)) / (vaccinated ? 2.1 : 4.6), 2)) * (d < clearDay ? 1 : 0.04);
  const antibodyAt = (d) => peakAbVal * Math.exp(-Math.pow((d - peakAbDay) / (vaccinated ? 6 : 5.5), 2)) * (d < (vaccinated ? 0.8 : 3.5) ? 0.05 : 1);

  const draw = (ctx, w, h, dt) => {
    if (dt > 0) dayRef.current = Math.min(20, dayRef.current + dt * 2.2);
    const d = dayRef.current;
    const ag = antigenAt(d);
    const ab = antibodyAt(d);

    telRef.current?.({
      variables: {
        "Jour": `J+${d.toFixed(1)}`,
        "Statut": vaccinated ? "Vacciné (Mémoire)" : "Primaire (Naïf)",
        "Antigènes": Number(ag.toFixed(1)),
        "Anticorps (LB)": Number(ab.toFixed(1)),
      },
      measurement: {
        Statut: vaccinated ? "Vacciné" : "Primaire",
        Jour: Number(d.toFixed(1)),
        Antigenes: Number(ag.toFixed(1)),
        Anticorps: Number(ab.toFixed(1)),
      },
      point: { x: Number(d.toFixed(1)), y: Number(ab.toFixed(1)) },
      xLabel: "Temps (jours)",
      yLabel: "Taux d'anticorps (u.a.)",
    });

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const pad = { l: 44, r: 18, t: 30, b: 36 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const toX = (day) => pad.l + (day / 20) * pw;
    const toY = (val) => pad.t + ph - (val / 105) * ph;

    // Grid
    ctx.strokeStyle = "rgba(148,163,184,0.14)";
    for (let j = 0; j <= 4; j++) {
      const y = pad.t + (j / 4) * ph;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
    }

    // Antigen curve (red)
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const day = (i / 100) * 20;
      if (i === 0) ctx.moveTo(toX(day), toY(antigenAt(day)));
      else ctx.lineTo(toX(day), toY(antigenAt(day)));
    }
    ctx.stroke();

    // Antibody curve (emerald)
    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const day = (i / 100) * 20;
      if (i === 0) ctx.moveTo(toX(day), toY(antibodyAt(day)));
      else ctx.lineTo(toX(day), toY(antibodyAt(day)));
    }
    ctx.stroke();

    // Live day cursor
    ctx.strokeStyle = "#fbbf24";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(toX(d), pad.t);
    ctx.lineTo(toX(d), pad.t + ph);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.fillText("— Antigènes (rouge)   — Anticorps / LB mémoire (vert)", pad.l, 18);
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(`J+${d.toFixed(0)} / 20 jours • Élimination prévue vers J+${clearDay}`, pad.l, h - 10);
  };

  return (
    <div className="space-y-4">
      <SegControl
        value={vaccinated ? "vac" : "naive"}
        onChange={(v) => setVaccinated(v === "vac")}
        options={[
          { value: "naive", label: "Infection primaire (non vacciné)" },
          { value: "vac", label: "Réponse secondaire (vacciné / mémoire)" },
        ]}
      />
      <SimCanvas draw={draw} playing={playing} speed={speed} height={300} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Charge antigénique initiale" value={load} min={15} max={90} step={5} unit="u.a." onChange={setLoad} />
        <StatTile label="Pic d'anticorps" value={`J+${peakAbDay} (${peakAbVal} u.a.)`} accent="text-emerald-500" />
      </div>
    </div>
  );
}

/* ============================================================================
 * 9. CYCLE CARDIAQUE & CIRCULATION SANGUINE (ECG en direct)
 * ============================================================================ */
function ecgWave(phase) {
  // phase in [0, 1)
  const g = (c, w, a) => a * Math.exp(-Math.pow((phase - c) / w, 2));
  return g(0.16, 0.03, 0.18) - g(0.28, 0.012, 0.14) + g(0.31, 0.013, 1.0) - g(0.34, 0.014, 0.25) + g(0.56, 0.05, 0.32);
}

export function CardiacCycleSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [bpm, setBpm] = useState(() => Number(initialParams.bpm ?? 72));
  const [strokeMl, setStrokeMl] = useState(() => Number(initialParams.stroke_ml ?? 70));
  const ecgRef = useRef([]);
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setBpm(Number(initialParams.bpm ?? 72));
    setStrokeMl(Number(initialParams.stroke_ml ?? 70));
    ecgRef.current = [];
  }, [resetSignal, initialParams]);

  const cardiacOutput = (bpm * strokeMl) / 1000; // L/min
  const cycleSec = 60 / bpm;

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Fréquence FC": `${bpm} bpm`,
        "VES": `${strokeMl} mL`,
        "Débit Qc": `${cardiacOutput.toFixed(2)} L/min`,
        "Période": `${(cycleSec * 1000).toFixed(0)} ms`,
      },
      measurement: {
        FC_bpm: bpm,
        VES_mL: strokeMl,
        Debit_Lmin: Number(cardiacOutput.toFixed(2)),
        Cycle_ms: Math.round(cycleSec * 1000),
      },
      point: { x: bpm, y: Number(cardiacOutput.toFixed(2)) },
      xLabel: "Fréquence cardiaque (bpm)",
      yLabel: "Débit cardiaque (L/min)",
    });
  }, [bpm, strokeMl, cardiacOutput, cycleSec]);

  const draw = (ctx, w, h, dt, elapsed) => {
    const phase = (elapsed / cycleSec) % 1;
    const isSystole = phase >= 0.28 && phase <= 0.56;
    if (dt > 0) {
      ecgRef.current.push(ecgWave(phase));
      if (ecgRef.current.length > 220) ecgRef.current.shift();
    }

    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    // Left: Stylized beating 4-chamber heart
    const hx = w * 0.24;
    const hy = h * 0.5;
    const beatScale = isSystole ? 0.88 : 1.04;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(beatScale, beatScale);
    // Right chambers (blue, venous) & Left chambers (red, arterial)
    ctx.fillStyle = "rgba(59,130,246,0.65)";
    ctx.fillRect(-52, -52, 50, 44);
    ctx.fillRect(-52, -4, 50, 62);
    ctx.fillStyle = "rgba(239,68,68,0.75)";
    ctx.fillRect(2, -52, 50, 44);
    ctx.fillRect(2, -4, 50, 62);
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2;
    ctx.strokeRect(-52, -52, 104, 110);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.fillText("OD", -36, -26);
    ctx.fillText("OG", 18, -26);
    ctx.fillText("VD", -36, 32);
    ctx.fillText("VG", 18, 32);
    ctx.restore();

    ctx.fillStyle = isSystole ? "#f87171" : "#38bdf8";
    ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(isSystole ? "SYSTOLE ventriculaire (éjection)" : "DIASTOLE (remplissage)", 16, 24);

    // Right: Live ECG monitor
    const ex = w * 0.45;
    const ew = w * 0.52;
    const ey = 36;
    const eh = h - 72;
    ctx.fillStyle = "#020617";
    ctx.strokeStyle = "#1e293b";
    ctx.fillRect(ex, ey, ew, eh);
    ctx.strokeRect(ex, ey, ew, eh);

    ctx.strokeStyle = "#10b981";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ecgRef.current.forEach((v, i) => {
      const px = ex + (i / 220) * ew;
      const py = ey + eh * 0.65 - v * (eh * 0.52);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    ctx.fillStyle = "#34d399";
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.fillText(`ECG (P-QRS-T) • ${bpm} bpm • Qc = ${cardiacOutput.toFixed(2)} L/min`, ex + 10, ey + 20);
  };

  return (
    <div className="space-y-4">
      <SimCanvas draw={draw} playing={playing} speed={speed} height={300} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Fréquence cardiaque (FC)" value={bpm} min={45} max={180} step={2} unit="bpm" onChange={setBpm} />
        <SliderField label="Volume d'éjection systolique (VES)" value={strokeMl} min={45} max={130} step={5} unit="mL" onChange={setStrokeMl} />
      </div>
    </div>
  );
}

/* ============================================================================
 * 10. RÉGULATION DE LA GLYCÉMIE (Insuline / Glucagon / Foie)
 * ============================================================================ */
export function GlycemiaRegulationSim({ initialParams = {}, playing, speed, resetSignal, onTelemetry }) {
  const [carbs, setCarbs] = useState(() => Number(initialParams.meal_carbs_g ?? 75));
  const [exercise, setExercise] = useState(() => Number(initialParams.exercise_pct ?? 10));
  const [profile, setProfile] = useState(() => initialParams.profile ?? "normal");
  const telRef = useRef(onTelemetry);
  telRef.current = onTelemetry;

  useEffect(() => {
    if (!resetSignal) return;
    setCarbs(Number(initialParams.meal_carbs_g ?? 75));
    setExercise(Number(initialParams.exercise_pct ?? 10));
    setProfile("normal");
  }, [resetSignal, initialParams]);

  const glycemiaAt = (h) => {
    const base = profile === "normal" ? 0.92 : profile === "t1" ? 1.55 : 1.3;
    const mealBoost = (carbs / 75) * (profile === "normal" ? 0.55 : profile === "t1" ? 1.35 : 0.95);
    const decay = profile === "normal" ? 1.15 : profile === "t1" ? 0.22 : 0.45;
    const exDrop = (exercise / 100) * 0.28 * Math.min(1, h / 1.5);
    const spike = mealBoost * (h / 0.8) * Math.exp(1 - h / 0.8) * Math.exp(-(decay - 0.22) * Math.max(0, h - 0.8));
    return Math.max(0.55, base + spike - exDrop);
  };

  const peakG = Math.max(...Array.from({ length: 40 }, (_, i) => glycemiaAt(i * 0.15)));
  const gAt2h = glycemiaAt(2.0);
  const insulinStatus =
    profile === "t1" ? "Insuline absente (cellules β détruites)" : profile === "t2" ? "Insulino-résistance périphérique" : "Insuline sécrétée (régulation normale)";

  useEffect(() => {
    telRef.current?.({
      variables: {
        "Pic glycémique": `${peakG.toFixed(2)} g/L`,
        "Glycémie à t=2h": `${gAt2h.toFixed(2)} g/L`,
        "Profil": profile === "normal" ? "Sain" : profile === "t1" ? "Diabète T1" : "Diabète T2",
      },
      measurement: {
        Profil: profile,
        Glucides_g: carbs,
        Effort_pct: exercise,
        Pic_gL: Number(peakG.toFixed(2)),
        Glycemie_2h_gL: Number(gAt2h.toFixed(2)),
      },
      point: { x: carbs, y: Number(gAt2h.toFixed(2)) },
      xLabel: "Apport glucidique (g)",
      yLabel: "Glycémie à 2h (g/L)",
    });
  }, [profile, carbs, exercise, peakG, gAt2h]);

  const draw = (ctx, w, h) => {
    ctx.fillStyle = "#0b1120";
    ctx.fillRect(0, 0, w, h);

    const pad = { l: 48, r: 20, t: 32, b: 38 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const toX = (hr) => pad.l + (hr / 6) * pw;
    const toY = (g) => pad.t + ph - ((g - 0.4) / 2.8) * ph;

    // Normal target band 0.7 - 1.1 g/L
    ctx.fillStyle = "rgba(16,185,129,0.14)";
    ctx.fillRect(pad.l, toY(1.1), pw, toY(0.7) - toY(1.1));
    ctx.fillStyle = "#34d399";
    ctx.font = "10px ui-monospace, monospace";
    ctx.fillText("Zone normale (0,7 - 1,1 g/L)", w - 180, toY(0.92));

    // Hyperglycemia threshold 1.8 g/L
    ctx.strokeStyle = "rgba(239,68,68,0.45)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.l, toY(1.8));
    ctx.lineTo(w - pad.r, toY(1.8));
    ctx.stroke();
    ctx.setLineDash([]);

    // Glycemia curve
    ctx.strokeStyle = profile === "normal" ? "#38bdf8" : profile === "t1" ? "#ef4444" : "#f59e0b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const hr = (i / 120) * 6;
      const g = glycemiaAt(hr);
      if (i === 0) ctx.moveTo(toX(hr), toY(g));
      else ctx.lineTo(toX(hr), toY(g));
    }
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 12px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(insulinStatus, pad.l, 20);
    ctx.fillStyle = "#94a3b8";
    for (let hr = 0; hr <= 6; hr++) {
      ctx.fillText(`${hr}h`, toX(hr) - 6, h - 12);
    }
  };

  return (
    <div className="space-y-4">
      <SegControl
        value={profile}
        onChange={setProfile}
        options={[
          { value: "normal", label: "Sujet sain" },
          { value: "t1", label: "Diabète type 1" },
          { value: "t2", label: "Diabète type 2" },
        ]}
      />
      <SimCanvas draw={draw} playing={playing} speed={speed} height={300} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border/70 bg-muted/20 p-4">
        <SliderField label="Glucides du repas" value={carbs} min={0} max={150} step={5} unit="g" onChange={setCarbs} />
        <SliderField label="Activité musculaire" value={exercise} min={0} max={100} step={5} unit="%" onChange={setExercise} />
      </div>
    </div>
  );
}
