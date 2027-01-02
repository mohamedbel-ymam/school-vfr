/**
 * Runs student JavaScript safely inside an isolated sandboxed iframe
 * (`sandbox="allow-scripts"`, NO `allow-same-origin`) with a strict 3-second timeout.
 * Captures `console.log`, `console.warn`, `console.error`, and runtime errors.
 */
export function runJsInSandbox(code, timeoutMs = 3000) {
  return new Promise((resolve) => {
    const runId = `js_run_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const iframe = document.createElement("iframe");
    iframe.setAttribute("sandbox", "allow-scripts");
    iframe.style.display = "none";

    let settled = false;
    let timer = null;

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };

    const finish = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onMessage = (event) => {
      if (event.source !== iframe.contentWindow || event.origin !== "null") return;
      const data = event?.data;
      if (!data || data.runId !== runId) return;
      finish({
        stdout: data.stdout || "",
        stderr: data.stderr || "",
        error: data.error || null,
      });
    };

    window.addEventListener("message", onMessage);

    timer = setTimeout(() => {
      finish({
        stdout: "",
        stderr: "",
        error: `Exécution interrompue : temps limite dépassé (${timeoutMs / 1000}s). Vérifiez les boucles infinies.`,
      });
    }, timeoutMs);

    const safeCodeJson = JSON.stringify(String(code ?? "")).replace(/<\//g, "<\\/");
    const safeRunId = JSON.stringify(runId);

    iframe.srcdoc = `<!DOCTYPE html><html><body><script>
      (function() {
        var logs = [];
        var warns = [];
        function fmt(v) {
          if (typeof v === 'string') return v;
          try { return JSON.stringify(v, null, 2); } catch (e) { return String(v); }
        }
        console.log = function() {
          logs.push(Array.prototype.slice.call(arguments).map(fmt).join(' '));
        };
        console.info = console.log;
        console.warn = function() {
          warns.push(Array.prototype.slice.call(arguments).map(fmt).join(' '));
        };
        console.error = function() {
          warns.push('[error] ' + Array.prototype.slice.call(arguments).map(fmt).join(' '));
        };
        var errMsg = null;
        try {
          var fn = new Function(${safeCodeJson});
          var ret = fn();
          if (ret !== undefined) logs.push(fmt(ret));
        } catch (err) {
          errMsg = (err && err.stack) ? err.stack : String(err);
        }
        parent.postMessage({
          runId: ${safeRunId},
          stdout: logs.join('\\n'),
          stderr: warns.join('\\n'),
          error: errMsg
        }, '*');
      })();
    <\/script></body></html>`;

    document.body.appendChild(iframe);
  });
}
