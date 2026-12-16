import React, { useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, Trophy } from "lucide-react";

const COLORS = [
  "#F59E0B", // amber
  "#10B981", // emerald
  "#6366F1", // indigo
  "#EC4899", // pink
  "#06B6D4", // cyan
  "#A855F7", // purple
];

/**
 * Lightweight framer-motion confetti burst + floating +XP badge celebration.
 * Zero extra npm packages required.
 */
export default function XpCelebrationOverlay({ celebration }) {
  const particles = useMemo(() => {
    return Array.from({ length: 28 }, (_, i) => {
      const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.12;
      const dist = 90 + (i % 5) * 42;
      return {
        id: i,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 40,
        rotate: (i % 2 === 0 ? 1 : -1) * (180 + (i % 4) * 90),
        color: COLORS[i % COLORS.length],
        size: 6 + (i % 4) * 2,
        isCircle: i % 3 === 0,
      };
    });
  }, []);

  return (
    <AnimatePresence>
      {celebration && (
        <div
          key={celebration.key}
          className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center overflow-hidden"
        >
          {/* Confetti burst */}
          <div className="relative">
            {particles.map((p) => (
              <motion.span
                key={p.id}
                initial={{ opacity: 1, x: 0, y: 0, scale: 0.4, rotate: 0 }}
                animate={{
                  opacity: [1, 1, 0],
                  x: p.dx,
                  y: p.dy + 70,
                  scale: [0.4, 1.15, 0.8],
                  rotate: p.rotate,
                }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                style={{
                  backgroundColor: p.color,
                  width: p.size,
                  height: p.isCircle ? p.size : p.size * 0.55,
                  borderRadius: p.isCircle ? "9999px" : "2px",
                }}
                className="absolute left-0 top-0 shadow-xs"
              />
            ))}

            {/* Floating +XP golden pill */}
            <motion.div
              initial={{ opacity: 0, scale: 0.6, y: 20 }}
              animate={{ opacity: 1, scale: [0.6, 1.12, 1], y: -24 }}
              exit={{ opacity: 0, y: -60, scale: 0.9 }}
              transition={{ duration: 0.55, ease: "easeOut" }}
              className="relative flex items-center gap-2.5 rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 px-5 py-3 text-white shadow-2xl"
            >
              <Trophy className="h-6 w-6 text-yellow-100 drop-shadow" />
              <div className="text-left">
                <div className="flex items-center gap-1 text-lg font-black leading-none">
                  <span>{celebration.title || "+XP !"}</span>
                  <Sparkles className="h-4 w-4 text-yellow-100" />
                </div>
                {celebration.subtitle && (
                  <div className="mt-0.5 text-xs font-medium text-amber-50/95">
                    {celebration.subtitle}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
