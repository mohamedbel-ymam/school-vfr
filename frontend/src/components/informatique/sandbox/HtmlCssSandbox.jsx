import React, { useEffect, useMemo, useRef, useState } from "react";
import { Monitor, Tablet, Smartphone, ShieldCheck } from "lucide-react";

/**
 * Build a strictly isolated HTML document with Content-Security-Policy blocking
 * all external network requests, cookies, and parent DOM access.
 */
function buildSandboxedSrcDoc(html, css, tests = [], testReqId = null) {
  const safeCss = String(css || "").replace(/<\/style/gi, "<\\/style");
  const safeHtml = String(html || "");

  const testHarness =
    testReqId && Array.isArray(tests) && tests.length > 0
      ? `<script>
(function() {
  window.addEventListener("load", function() {
    var tests = ${JSON.stringify(tests).replace(/</g, "\\u003c")};
    var results = tests.map(function(t) {
      var passed = false;
      var detail = "";
      try {
        if (t.type === "dom_exists") {
          passed = Boolean(document.querySelector(t.selector));
          detail = passed ? "Élément trouvé (" + t.selector + ")" : "Sélecteur introuvable : " + t.selector;
        } else if (t.type === "dom_min_count") {
          var found = document.querySelectorAll(t.selector).length;
          var minC = Number(t.count || 1);
          passed = found >= minC;
          detail = found + " trouvé(s) (minimum requis : " + minC + ")";
        } else if (t.type === "dom_text_contains") {
          var el = document.querySelector(t.selector);
          passed = Boolean(el && (el.textContent || "").toLowerCase().includes(String(t.value || "").toLowerCase()));
          detail = passed ? "Texte conforme" : "Texte attendu non trouvé dans " + t.selector;
        } else if (t.type === "css_equals") {
          var target = document.querySelector(t.selector);
          if (target) {
            var computed = window.getComputedStyle(target).getPropertyValue(t.property || "").trim().toLowerCase();
            var expected = String(t.value || "").trim().toLowerCase();
            passed = computed === expected;
            detail = passed ? (t.property + ": " + computed) : ("Obtenu '" + computed + "', attendu '" + expected + "'");
          } else {
            detail = "Sélecteur introuvable : " + t.selector;
          }
        }
      } catch (err) {
        detail = "Erreur de vérification : " + String(err);
      }
      return { label: t.label || "Test", passed: passed, detail: detail };
    });
    window.parent.postMessage({ type: "info-html-test-result", requestId: ${JSON.stringify(testReqId)}, results: results }, "*");
  });
})();
</script>`
      : "";

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:;" />
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    ${safeCss}
  </style>
</head>
<body>
  ${safeHtml}
  ${testHarness}
</body>
</html>`;
}

export default function HtmlCssSandbox({
  html = "",
  css = "",
  tests = [],
  testTrigger = 0,
  onTestResults,
}) {
  const [viewport, setViewport] = useState("desktop"); // desktop | tablet | mobile
  const [reqId, setReqId] = useState(null);
  const iframeRef = useRef(null);

  useEffect(() => {
    if (!testTrigger) return;
    setReqId(`req-${testTrigger}-${Date.now()}`);
  }, [testTrigger]);

  useEffect(() => {
    if (!reqId) return undefined;
    const handler = (event) => {
      if (event.source !== iframeRef.current?.contentWindow || event.origin !== "null") return;
      if (event.data?.type === "info-html-test-result" && event.data?.requestId === reqId) {
        onTestResults?.(event.data.results || []);
      }
    };
    window.addEventListener("message", handler);
    return () => window.removeEventListener("message", handler);
  }, [reqId, onTestResults]);

  const srcDoc = useMemo(
    () => buildSandboxedSrcDoc(html, css, tests, reqId),
    [html, css, tests, reqId]
  );

  const widthClass =
    viewport === "mobile"
      ? "max-w-[375px]"
      : viewport === "tablet"
      ? "max-w-[768px]"
      : "max-w-full";

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/70 bg-muted/30">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Aperçu isolé (iframe sandbox + CSP stricte)</span>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-background border border-border/70 p-0.5">
          {[
            { id: "desktop", icon: Monitor, label: "Bureau" },
            { id: "tablet", icon: Tablet, label: "Tablette" },
            { id: "mobile", icon: Smartphone, label: "Mobile" },
          ].map((v) => {
            const Icon = v.icon;
            return (
              <button
                key={v.id}
                type="button"
                title={v.label}
                onClick={() => setViewport(v.id)}
                className={`p-1.5 rounded-md transition-colors ${
                  viewport === v.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 bg-slate-200/70 dark:bg-slate-900/70 p-3 flex justify-center overflow-auto min-h-[300px]">
        <iframe
          ref={iframeRef}
          key={reqId || "preview"}
          title="Aperçu HTML/CSS sécurisé"
          sandbox="allow-scripts"
          referrerPolicy="no-referrer"
          srcDoc={srcDoc}
          className={`w-full ${widthClass} min-h-[290px] bg-white rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs transition-all`}
        />
      </div>
    </div>
  );
}
