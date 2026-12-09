import React from "react";

/**
 * Safe zero-XSS French Markdown renderer (headings, fenced code blocks,
 * bullet/numbered lists, bold & inline code — never uses dangerouslySetInnerHTML).
 */
function renderInline(text) {
  const tokens = String(text || "").split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("`") && tok.endsWith("`")) {
      return (
        <code
          key={i}
          className="rounded bg-muted px-1.5 py-0.5 font-mono text-[12px] text-indigo-600 dark:text-indigo-300"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith("**") && tok.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

export default function MarkdownViewer({ content = "" }) {
  const lines = String(content || "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let inCode = false;
  let codeLang = "";
  let codeLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().startsWith("```")) {
      if (!inCode) {
        inCode = true;
        codeLang = line.trim().slice(3).trim();
        codeLines = [];
      } else {
        blocks.push({ type: "code", lang: codeLang, text: codeLines.join("\n") });
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    if (line.startsWith("### ")) {
      blocks.push({ type: "h3", text: line.slice(4) });
    } else if (line.startsWith("## ")) {
      blocks.push({ type: "h2", text: line.slice(3) });
    } else if (line.startsWith("# ")) {
      blocks.push({ type: "h1", text: line.slice(2) });
    } else if (/^\s*[-*]\s+/.test(line)) {
      blocks.push({ type: "li", text: line.replace(/^\s*[-*]\s+/, "") });
    } else if (/^\s*\d+\.\s+/.test(line)) {
      blocks.push({ type: "oli", text: line.replace(/^\s*\d+\.\s+/, ""), num: line.trim().split(".")[0] });
    } else if (line.trim() !== "") {
      blocks.push({ type: "p", text: line });
    }
  }

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-foreground/90">
      {blocks.map((b, idx) => {
        if (b.type === "h1") {
          return (
            <h2 key={idx} className="text-base font-bold text-foreground pt-1 border-b border-border/60 pb-1">
              {renderInline(b.text)}
            </h2>
          );
        }
        if (b.type === "h2") {
          return (
            <h3 key={idx} className="text-sm font-bold text-indigo-600 dark:text-indigo-400 pt-2">
              {renderInline(b.text)}
            </h3>
          );
        }
        if (b.type === "h3") {
          return (
            <h4 key={idx} className="text-xs font-bold uppercase tracking-wide text-muted-foreground pt-1">
              {renderInline(b.text)}
            </h4>
          );
        }
        if (b.type === "code") {
          return (
            <div key={idx} className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
              {b.lang && (
                <div className="px-3 py-1 text-[10px] font-mono uppercase text-slate-400 border-b border-slate-800">
                  {b.lang}
                </div>
              )}
              <pre className="p-3 overflow-x-auto text-xs font-mono text-slate-100 leading-relaxed">
                <code>{b.text}</code>
              </pre>
            </div>
          );
        }
        if (b.type === "li") {
          return (
            <div key={idx} className="flex items-start gap-2 pl-2 text-xs sm:text-sm">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" />
              <span>{renderInline(b.text)}</span>
            </div>
          );
        }
        if (b.type === "oli") {
          return (
            <div key={idx} className="flex items-start gap-2 pl-2 text-xs sm:text-sm">
              <span className="font-mono text-xs font-bold text-indigo-500 shrink-0">{b.num}.</span>
              <span>{renderInline(b.text)}</span>
            </div>
          );
        }
        return (
          <p key={idx} className="text-xs sm:text-sm">
            {renderInline(b.text)}
          </p>
        );
      })}
    </div>
  );
}
