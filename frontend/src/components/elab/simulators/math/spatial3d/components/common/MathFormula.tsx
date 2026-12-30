import React, { useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

interface MathFormulaProps {
  tex: string;
  block?: boolean;
  className?: string;
}

/**
 * Renders crisp, unambiguous Moroccan Baccalaureate mathematical notation using KaTeX.
 * Works identically on phones, laptops, and interactive classroom whiteboards (TBI).
 */
export const MathFormula: React.FC<MathFormulaProps> = ({
  tex,
  block = false,
  className = "",
}) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: block,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return tex;
    }
  }, [tex, block]);

  return (
    <span
      className={`inline-block align-middle leading-normal ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

export default MathFormula;
