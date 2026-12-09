/**
 * 100% Client-Side Python Execution Engine via Pyodide (WebAssembly) inside a Web Worker.
 * - Lazy-loaded ONLY when a user runs Python code.
 * - Zero server execution (no PHP exec/shell_exec).
 * - Automatic 6-second timeout kills infinite loops cleanly via worker.terminate().
 */

const PYODIDE_INDEX_URL = "https://cdn.jsdelivr.net/pyodide/v0.27.4/full/";

const WORKER_SOURCE = `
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

    pyodide.setStdout({ batched: (msg) => { stdout += msg + "\\n"; } });
    pyodide.setStderr({ batched: (msg) => { stderr += msg + "\\n"; } });

    // Execute user code in an isolated dictionary namespace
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
`;

let activeWorker = null;
let workerBlobUrl = null;
let reqSeq = 0;

function ensureWorker() {
  if (!activeWorker) {
    if (!workerBlobUrl) {
      workerBlobUrl = URL.createObjectURL(
        new Blob([WORKER_SOURCE], { type: "application/javascript" })
      );
    }
    activeWorker = new Worker(workerBlobUrl);
  }
  return activeWorker;
}

export function resetPythonWorker() {
  if (activeWorker) {
    activeWorker.terminate();
    activeWorker = null;
  }
}

/**
 * Execute Python code client-side in Pyodide WebAssembly Worker.
 * First run downloads Pyodide (~10MB cached by browser) — give 45s on first boot, 6s thereafter.
 */
let bootedOnce = false;

export function runPythonInSandbox(code, tests = []) {
  return new Promise((resolve) => {
    const worker = ensureWorker();
    const id = ++reqSeq;
    const timeoutMs = bootedOnce ? 6000 : 45000;

    const timer = setTimeout(() => {
      resetPythonWorker();
      resolve({
        ok: false,
        stdout: "",
        stderr: "",
        error:
          "Temps d'exécution dépassé (boucle infinie probable). L'interpréteur Python a été réinitialisé par sécurité.",
        testResults: tests.map((t) => ({
          label: t.label || "Test",
          passed: false,
          detail: "Temps dépassé",
        })),
      });
    }, timeoutMs);

    const onMsg = (e) => {
      if (e.data?.id !== id) return;
      clearTimeout(timer);
      worker.removeEventListener("message", onMsg);
      bootedOnce = true;
      resolve(e.data);
    };

    worker.addEventListener("message", onMsg);
    worker.postMessage({ id, code: String(code || ""), tests });
  });
}
