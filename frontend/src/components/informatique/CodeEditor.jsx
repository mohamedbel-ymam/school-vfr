import React, { useEffect, useRef } from "react";
import { EditorState } from "@codemirror/state";
import { EditorView, basicSetup } from "codemirror";
import { python } from "@codemirror/lang-python";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { sql } from "@codemirror/lang-sql";
import { php } from "@codemirror/lang-php";
import { oneDark } from "@codemirror/theme-one-dark";

function getLanguageExtension(lang) {
  const normalized = String(lang || "text").toLowerCase().trim();
  switch (normalized) {
    case "python":
    case "py":
      return [python()];
    case "html":
    case "htm":
      return [html()];
    case "css":
      return [css()];
    case "javascript":
    case "js":
    case "jsx":
      return [javascript({ jsx: true })];
    case "typescript":
    case "ts":
      return [javascript({ typescript: true })];
    case "cpp":
    case "c":
    case "c++":
      return [cpp()];
    case "java":
      return [java()];
    case "sql":
      return [sql()];
    case "php":
      return [php()];
    default:
      return [];
  }
}

export default function CodeEditor({
  value = "",
  language = "python",
  onChange,
  readOnly = false,
  minHeight = "340px",
}) {
  const hostRef = useRef(null);
  const viewRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!hostRef.current) return undefined;

    const state = EditorState.create({
      doc: String(value ?? ""),
      extensions: [
        basicSetup,
        oneDark,
        ...getLanguageExtension(language),
        EditorState.readOnly.of(readOnly),
        EditorView.theme({
          "&": { minHeight, fontSize: "13px", borderRadius: "0 0 12px 12px" },
          ".cm-scroller": {
            overflow: "auto",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          },
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && onChangeRef.current) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Recreate editor cleanly when language or readOnly changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, readOnly, minHeight]);

  // Sync external programmatic updates (e.g. "Charger l'exemple" or switching language)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    const next = String(value ?? "");
    if (current !== next) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: next },
      });
    }
  }, [value]);

  return (
    <div
      ref={hostRef}
      className="w-full overflow-hidden rounded-b-xl border-t border-slate-800 bg-[#282c34]"
    />
  );
}
