/**
 * Safe recursive-descent mathematical expression evaluator.
 * Supports: +, -, *, /, ^, parentheses, unary +/-, x, pi, e,
 * and functions: sin, cos, tan, sqrt, abs, exp, ln, log.
 * Never uses eval() or new Function().
 */

const FUNCTIONS = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log10,
};

function tokenize(expr) {
  const tokens = [];
  let i = 0;
  const s = String(expr || "").replace(/\s+/g, "").toLowerCase();

  while (i < s.length) {
    const ch = s[i];

    if (/[0-9.]/.test(ch)) {
      let num = "";
      while (i < s.length && /[0-9.]/.test(s[i])) {
        num += s[i++];
      }
      const val = Number(num);
      if (!Number.isFinite(val)) return null;
      tokens.push({ type: "num", value: val });
      continue;
    }

    if (/[a-z]/.test(ch)) {
      let ident = "";
      while (i < s.length && /[a-z]/.test(s[i])) {
        ident += s[i++];
      }
      if (ident === "x") {
        tokens.push({ type: "var", value: "x" });
      } else if (ident === "pi") {
        tokens.push({ type: "num", value: Math.PI });
      } else if (ident === "e") {
        tokens.push({ type: "num", value: Math.E });
      } else if (FUNCTIONS[ident]) {
        tokens.push({ type: "fn", value: ident });
      } else {
        return null;
      }
      continue;
    }

    if ("+-*/^()".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }

    return null;
  }

  // Insert implicit multiplication (e.g. 2x -> 2*x, 2sin(x) -> 2*sin(x), (x)(x) -> (x)*(x))
  const out = [];
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    const prev = out[out.length - 1];
    if (
      prev &&
      (prev.type === "num" || prev.type === "var" || (prev.type === "op" && prev.value === ")")) &&
      (cur.type === "var" || cur.type === "fn" || (cur.type === "op" && cur.value === "("))
    ) {
      out.push({ type: "op", value: "*" });
    }
    out.push(cur);
  }
  return out;
}

export function compileMathExpression(expr) {
  const tokens = tokenize(expr);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;

  function peek() {
    return tokens[pos];
  }

  function consume() {
    return tokens[pos++];
  }

  function parseExpression() {
    let left = parseTerm();
    if (!left) return null;
    while (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const right = parseTerm();
      if (!right) return null;
      const l = left;
      const r = right;
      left = op === "+" ? (x) => l(x) + r(x) : (x) => l(x) - r(x);
    }
    return left;
  }

  function parseTerm() {
    let left = parsePower();
    if (!left) return null;
    while (peek()?.type === "op" && (peek().value === "*" || peek().value === "/")) {
      const op = consume().value;
      const right = parsePower();
      if (!right) return null;
      const l = left;
      const r = right;
      left = op === "*" ? (x) => l(x) * r(x) : (x) => l(x) / r(x);
    }
    return left;
  }

  function parsePower() {
    let base = parseUnary();
    if (!base) return null;
    if (peek()?.type === "op" && peek().value === "^") {
      consume();
      const exp = parsePower();
      if (!exp) return null;
      const b = base;
      return (x) => Math.pow(b(x), exp(x));
    }
    return base;
  }

  function parseUnary() {
    if (peek()?.type === "op" && peek().value === "-") {
      consume();
      const operand = parseUnary();
      if (!operand) return null;
      return (x) => -operand(x);
    }
    if (peek()?.type === "op" && peek().value === "+") {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const t = peek();
    if (!t) return null;

    if (t.type === "num") {
      consume();
      const v = t.value;
      return () => v;
    }

    if (t.type === "var") {
      consume();
      return (x) => x;
    }

    if (t.type === "fn") {
      consume();
      const fn = FUNCTIONS[t.value];
      if (peek()?.type !== "op" || peek().value !== "(") return null;
      consume();
      const inner = parseExpression();
      if (!inner || peek()?.type !== "op" || peek().value !== ")") return null;
      consume();
      return (x) => fn(inner(x));
    }

    if (t.type === "op" && t.value === "(") {
      consume();
      const inner = parseExpression();
      if (!inner || peek()?.type !== "op" || peek().value !== ")") return null;
      consume();
      return inner;
    }

    return null;
  }

  const fn = parseExpression();
  if (!fn || pos !== tokens.length) return null;

  return (x) => {
    const val = fn(x);
    return Number.isFinite(val) ? val : NaN;
  };
}
