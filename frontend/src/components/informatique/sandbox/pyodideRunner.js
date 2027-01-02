/**
 * 100% Client-Side Python Execution Engine via Pyodide (WebAssembly) inside an
 * isolated opaque-origin sandboxed iframe (`sandbox="allow-scripts"`, NO `allow-same-origin`).
 * - Prevents untrusted student Python code (`import js`) from accessing parent origin
 *   cookies, Sanctum sessions, XSRF-TOKEN, IndexedDB, or authenticated same-origin fetch().
 * - Lazy-loaded ONLY when a user runs Python code.
 * - Zero server execution (no PHP exec/shell_exec).
 * - Automatic timeout kills infinite loops cleanly by destroying the sandboxed iframe.
 */

const PYODIDE_INDEX_URL = "https://cdn.jsdelivr.net/pyodide/v0.27.4/full/";

function buildIsolatedPyodideHtml() {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; connect-src https://cdn.jsdelivr.net; worker-src blob:;" />
</head>
<body>
<script>
const WORKER_SOURCE = \`
let pyodideReadyPromise = null;

async function getPyodide() {
  if (!pyodideReadyPromise) {
    importScripts("${PYODIDE_INDEX_URL}pyodide.js");
    pyodideReadyPromise = loadPyodide({ indexURL: "${PYODIDE_INDEX_URL}" });
  }
  return pyodideReadyPromise;
}

self.onmessage = async (event) => {
  const { id, code, tests } = event.data;
  try {
    const pyodide = await getPyodide();
    let stdout = "";
    let stderr = "";

    pyodide.setStdout({ batched: (msg) => { stdout += msg + "\\\\n"; } });
    pyodide.setStderr({ batched: (msg) => { stderr += msg + "\\\\n"; } });

    const ns = pyodide.globals.get("dict")();
    let runtimeError = null;
    try {
      await pyodide.runPythonAsync(code, { globals: ns });
    } catch (err) {
      runtimeError = String(err && err.message ? err.message : err);
    }

    const testResults = [];
    if (Array.isArray(tests) && tests.length > 0) {
      for (const t of tests) {
        let passed = false;
        let detail = "";
        if (!runtimeError) {
          if (t.type === "stdout_contains") {
            passed = stdout.includes(String(t.value ?? ""));
            detail = passed ? "Sortie conforme" : "Attendu dans la sortie : " + String(t.value ?? "");
          } else if (t.type === "stdout_equals") {
            passed = stdout.trim() === String(t.value ?? "").trim();
            detail = passed ? "Sortie exacte" : "Attendu exactement : " + String(t.value ?? "");
          } else if (t.type === "python_assert") {
            try {
              const expr = String(t.value ?? "False");
              const ok = await pyodide.runPythonAsync("bool(" + expr + ")", { globals: ns });
              passed = Boolean(ok);
              detail = passed ? "Assertion vérifiée" : "Condition non satisfaite : " + expr;
            } catch (e) {
              passed = false;
              detail = "Erreur lors du test : " + String(e && e.message ? e.message : e);
            }
          }
        } else {
          detail = "Exécution interrompue par une erreur Python";
        }
        testResults.push({ label: t.label || "Test", passed, detail });
      }
    }

    ns.destroy();
    self.postMessage({ id, ok: !runtimeError, stdout, stderr, error: runtimeError, testResults });
  } catch (fatal) {
    self.postMessage({
      id,
      ok: false,
      stdout: "",
      stderr: "",
      error: "Impossible de charger l'environnement Python WebAssembly (Pyodide) : " + String(fatal),
      testResults: [],
    });
  }
};
\`;

let innerWorker = null;
let blobUrl = null;

function ensureInnerWorker() {
  if (!innerWorker) {
    if (!blobUrl) {
      blobUrl = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "application/javascript" }));
    }
    innerWorker = new Worker(blobUrl);
    innerWorker.onmessage = (e) => {
      window.parent.postMessage({ type: "pyodide-result", payload: e.data }, "*");
    };
  }
  return innerWorker;
}

window.addEventListener("message", (event) => {
  if (event.source !== window.parent) return;
  const data = event.data || {};
  if (data.type === "pyodide-exec") {
    ensureInnerWorker().postMessage({
      id: data.id,
      code: String(data.code || ""),
      tests: Array.isArray(data.tests) ? data.tests : [],
    });
  }
});

window.parent.postMessage({ type: "pyodide-ready" }, "*");
</script>
</body>
</html>`;
}

let activeFrame = null;
let frameReadyPromise = null;
let reqSeq = 0;
let bootedOnce = false;

function ensureSandboxFrame() {
  if (activeFrame && frameReadyPromise) {
    return frameReadyPromise;
  }

  const iframe = document.createElement("iframe");
  // Strict opaque origin ("null"): NO allow-same-origin -> zero access to parent cookies/session/DOM
  iframe.setAttribute("sandbox", "allow-scripts");
  iframe.setAttribute("referrerpolicy", "no-referrer");
  iframe.style.display = "none";
  iframe.srcdoc = buildIsolatedPyodideHtml();

  activeFrame = iframe;
  frameReadyPromise = new Promise((resolve) => {
    const onReady = (event) => {
      if (
        event.source === iframe.contentWindow &&
        event.origin === "null" &&
        event.data?.type === "pyodide-ready"
      ) {
        window.removeEventListener("message", onReady);
        resolve(iframe);
      }
    };
    window.addEventListener("message", onReady);
    document.body.appendChild(iframe);
  });

  return frameReadyPromise;
}

export function resetPythonWorker() {
  if (activeFrame) {
    if (activeFrame.parentNode) {
      activeFrame.parentNode.removeChild(activeFrame);
    }
    activeFrame = null;
  }
  frameReadyPromise = null;
}

/**
 * Execute Python code client-side in an isolated Pyodide WebAssembly sandbox.
 * First run downloads Pyodide (~10MB cached by browser) — give 45s on first boot, 6s thereafter.
 * Pass `{ ephemeral: true }` when teachers execute untrusted student submissions so the
 * sandbox is destroyed immediately after execution.
 */
export function runPythonInSandbox(code, tests = [], options = {}) {
  const { ephemeral = false } = options || {};

  return new Promise(async (resolve) => {
    if (ephemeral) {
      resetPythonWorker();
    }

    const iframe = await ensureSandboxFrame();
    const id = ++reqSeq;
    const timeoutMs = bootedOnce && !ephemeral ? 6000 : 45000;

    const timer = setTimeout(() => {
      window.removeEventListener("message", onMsg);
      resetPythonWorker();
      resolve({
        ok: false,
        stdout: "",
        stderr: "",
        error:
          "Temps d'exécution dépassé (boucle infinie probable). L'interpréteur Python a été réinitialisé par sécurité.",
        testResults: (Array.isArray(tests) ? tests : []).map((t) => ({
          label: t.label || "Test",
          passed: false,
          detail: "Temps dépassé",
        })),
      });
    }, timeoutMs);

    const onMsg = (event) => {
      if (event.source !== iframe.contentWindow || event.origin !== "null") return;
      if (event.data?.type !== "pyodide-result") return;
      const payload = event.data.payload;
      if (!payload || payload.id !== id) return;

      clearTimeout(timer);
      window.removeEventListener("message", onMsg);
      bootedOnce = true;
      if (ephemeral) {
        resetPythonWorker();
      }
      resolve(payload);
    };

    window.addEventListener("message", onMsg);
    iframe.contentWindow.postMessage(
      { type: "pyodide-exec", id, code: String(code || ""), tests },
      "*"
    );
  });
}
