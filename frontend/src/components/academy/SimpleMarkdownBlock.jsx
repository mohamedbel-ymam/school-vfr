import React, { useState } from "react";
import { Check, Copy, Terminal } from "lucide-react";
import { toast } from "sonner";

/**
 * Lightweight, XSS-safe token highlighter for VS Code Dark+ aesthetic (HTML, CSS, Python).
 * Pure React spans — zero dangerouslySetInnerHTML.
 */
function highlightLine(line, lang) {
  const l = (lang || "").toLowerCase();

  // Full-line comments
  if ((l.includes("py") || l === "") && /^\s*#/.test(line)) {
    return <span className="text-[#6A9955] italic">{line}</span>;
  }
  if ((l.includes("css") || l.includes("js")) && /^\s*(\/\*|\/\/)/.test(line)) {
    return <span className="text-[#6A9955] italic">{line}</span>;
  }
  if (l.includes("html") && /^\s*<!--/.test(line)) {
    return <span className="text-[#6A9955] italic">{line}</span>;
  }

  // Tokenize strings, comments, HTML tags, Python/CSS keywords, numbers
  const regex =
    /(#.*$|\/\*.*?\*\/|<!--.*?-->|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|<\/?[a-zA-Z0-9-]+|\b(?:def|return|if|elif|else|for|in|while|break|continue|import|from|as|try|except|finally|with|True|False|None|and|or|not|print|input|int|float|str|len|range|display|flex|grid|position|transition|transform|color|background|background-color|margin|padding|border|width|height|gap|justify-content|align-items|@media)\b|\b\d+(?:\.\d+)?(?:px|rem|em|%|s|ms|fr)?\b)/g;

  const nodes = [];
  let last = 0;
  let match;
  let k = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > last) {
      nodes.push(line.slice(last, match.index));
    }
    const tok = match[0];

    let cls = "text-[#D4D4D4]";
    if (tok.startsWith("#") || tok.startsWith("/*") || tok.startsWith("<!--")) {
      cls = "text-[#6A9955] italic";
    } else if (tok.startsWith('"') || tok.startsWith("'")) {
      cls = "text-[#CE9178]";
    } else if (tok.startsWith("<")) {
      cls = "text-[#569CD6]";
    } else if (/^\d/.test(tok)) {
      cls = "text-[#B5CEA8]";
    } else if (
      /^(def|return|if|elif|else|for|in|while|break|continue|import|from|as|try|except|finally|with|and|or|not|@media)$/.test(
        tok
      )
    ) {
      cls = "text-[#C586C0] font-medium";
    } else if (/^(True|False|None)$/.test(tok)) {
      cls = "text-[#569CD6] font-medium";
    } else if (/^(print|input|int|float|str|len|range)$/.test(tok)) {
      cls = "text-[#DCDCAA]";
    } else {
      cls = "text-[#9CDCFE]";
    }

    nodes.push(
      <span key={k++} className={cls}>
        {tok}
      </span>
    );
    last = regex.lastIndex;
  }

  if (last < line.length) {
    nodes.push(line.slice(last));
  }

  return nodes.length > 0 ? nodes : " ";
}

function VsCodeBlock({ code, lang }) {
  const [copied, setCopied] = useState(false);
  const lines = code.split("\n");
  const displayLang = (lang || "code").toUpperCase();

  const handleCopy = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    toast.success("Code copié dans le presse-papiers !");
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-3 overflow-hidden rounded-2xl border border-[#2D2D30] bg-[#1E1E1E] shadow-lg">
      {/* VS Code style top bar */}
      <div className="flex items-center justify-between border-b border-[#2D2D30] bg-[#252526] px-3.5 py-2">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
          </div>
          <span className="inline-flex items-center gap-1 rounded-md bg-[#1E1E1E] px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#9CDCFE]">
            <Terminal className="h-3 w-3" />
            {displayLang}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
            copied
              ? "bg-emerald-500/20 text-emerald-300"
              : "bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copié !" : "Copier"}
        </button>
      </div>

      {/* Code with subtle line numbers */}
      <div className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-[#D4D4D4]">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx} className="hover:bg-white/[0.03]">
                <td className="select-none pr-3.5 text-right align-top text-[11px] text-[#6E7681] w-7">
                  {idx + 1}
                </td>
                <td className="whitespace-pre align-top">{highlightLine(line, lang)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function renderInline(text) {
  const parts = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={key++} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={key++}
          className="rounded-md border border-indigo-500/20 bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[11.5px] font-medium text-indigo-700 dark:text-indigo-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export default function SimpleMarkdownBlock({ content, className = "" }) {
  if (!content) return null;

  const blocks = [];
  const lines = String(content).replace(/\r\n/g, "\n").split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block -> VS Code Dark+ component
    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim();
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push(<VsCodeBlock key={`code-${blocks.length}`} code={codeLines.join("\n")} lang={lang} />);
      continue;
    }

    if (line.startsWith("### ")) {
      blocks.push(
        <h4
          key={`h3-${blocks.length}`}
          className="mt-4 mb-2 flex items-center gap-2 text-sm font-bold text-foreground first:mt-0"
        >
          <span className="h-4 w-1 rounded-full bg-indigo-500" />
          <span>{renderInline(line.slice(4))}</span>
        </h4>
      );
      i++;
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push(
        <h3 key={`h2-${blocks.length}`} className="mt-4 mb-2 text-base font-extrabold text-foreground first:mt-0">
          {renderInline(line.slice(3))}
        </h3>
      );
      i++;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const listItems = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        listItems.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="my-2 space-y-1.5 pl-4 text-xs sm:text-sm text-muted-foreground">
          {listItems.map((item, idx) => (
            <li key={idx} className="relative pl-2 before:absolute before:-left-2.5 before:top-2 before:h-1.5 before:w-1.5 before:rounded-full before:bg-indigo-500/70">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const listItems = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        listItems.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`ol-${blocks.length}`} className="my-2 list-decimal space-y-1.5 pl-5 text-xs sm:text-sm text-muted-foreground">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    if (line.trim() === "") {
      i++;
      continue;
    }

    blocks.push(
      <p key={`p-${blocks.length}`} className="my-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div className={className}>{blocks}</div>;
}

export { VsCodeBlock };
