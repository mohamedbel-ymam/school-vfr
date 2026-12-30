/**
 * 100% Safe Recursive-Descent Mathematical Expression Parser & Evaluator
 * (Zero eval(), zero new Function(), zero XSS risk).
 *
 * Supports Moroccan Bac student/teacher notation:
 * - Implicit multiplication: 2x, 3(x-1), (x-1)e^x, 2ln(x), x sin(x), 2pi
 * - French decimal comma: 2,5x + 0,5
 * - Fractions & powers: 1/2, -3/4, x^2, (x+1)^3, e^(-x)
 * - Functions: ln, log, exp, sqrt, abs, sin, cos, tan, asin, acos, atan
 * - Constants: e, pi, π
 */

type TokenType = "num" | "ident" | "op" | "lparen" | "rparen";

interface Token {
  type: TokenType;
  value: string;
}

type AstNode =
  | { kind: "num"; value: number }
  | { kind: "var"; name: string }
  | { kind: "unary"; op: "+" | "-"; arg: AstNode }
  | { kind: "binary"; op: "+" | "-" | "*" | "/" | "^"; left: AstNode; right: AstNode }
  | { kind: "call"; name: string; arg: AstNode };

const FUNCTIONS = new Set([
  "ln",
  "log",
  "exp",
  "sqrt",
  "racine",
  "abs",
  "sin",
  "cos",
  "tan",
  "asin",
  "acos",
  "atan",
  "floor",
  "ceil",
]);

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

function normalizeRawExpression(raw: string): string {
  return raw
    .trim()
    .replace(/,/g, ".")
    .replace(/π/g, "pi")
    .replace(/√\s*\(/g, "sqrt(")
    .replace(/√\s*([a-zA-Z0-9.]+)/g, "sqrt($1)")
    .replace(/×/g, "*")
    .replace(/·/g, "*")
    .replace(/−/g, "-")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3");
}

function tokenize(input: string): Token[] {
  const s = normalizeRawExpression(input);
  const rawTokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let start = i;
      let dotCount = 0;
      while (i < s.length && /[0-9.]/.test(s[i])) {
        if (s[i] === ".") dotCount++;
        if (dotCount > 1) throw new Error("Nombre décimal invalide.");
        i++;
      }
      // Scientific notation e.g. 1e-3 or 2e5
      if (
        i < s.length &&
        (s[i] === "e" || s[i] === "E") &&
        i + 1 < s.length &&
        (/[0-9]/.test(s[i + 1]) ||
          ((s[i + 1] === "+" || s[i + 1] === "-") &&
            i + 2 < s.length &&
            /[0-9]/.test(s[i + 2])))
      ) {
        // Only treat as scientific notation when followed by digits (not e^x)
        if (s[i + 1] !== "^") {
          i++;
          if (s[i] === "+" || s[i] === "-") i++;
          while (i < s.length && /[0-9]/.test(s[i])) i++;
        }
      }
      rawTokens.push({ type: "num", value: s.slice(start, i) });
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      let start = i;
      while (i < s.length && /[a-zA-Z]/.test(s[i])) i++;
      const word = s.slice(start, i).toLowerCase();

      // Split implicit tokens like "xln" or "ex" if not a known function/constant
      if (FUNCTIONS.has(word) || word in CONSTANTS || word === "x") {
        rawTokens.push({ type: "ident", value: word });
      } else {
        // Try matching known prefix or split character-by-character (e.g. "xe" -> x * e)
        let rem = word;
        while (rem.length > 0) {
          let matched = false;
          for (const fn of FUNCTIONS) {
            if (rem.startsWith(fn)) {
              rawTokens.push({ type: "ident", value: fn });
              rem = rem.slice(fn.length);
              matched = true;
              break;
            }
          }
          if (!matched && rem.startsWith("pi")) {
            rawTokens.push({ type: "ident", value: "pi" });
            rem = rem.slice(2);
            matched = true;
          }
          if (!matched) {
            const c = rem[0];
            if (c === "x" || c === "e") {
              rawTokens.push({ type: "ident", value: c });
              rem = rem.slice(1);
            } else {
              throw new Error(`Symbole inconnu : « ${word} »`);
            }
          }
        }
      }
      continue;
    }

    if ("+-*/^".includes(ch)) {
      rawTokens.push({ type: "op", value: ch });
      i++;
      continue;
    }

    if (ch === "(") {
      rawTokens.push({ type: "lparen", value: "(" });
      i++;
      continue;
    }

    if (ch === ")") {
      rawTokens.push({ type: "rparen", value: ")" });
      i++;
      continue;
    }

    throw new Error(`Caractère non reconnu : « ${ch} »`);
  }

  // Insert implicit multiplication tokens where appropriate:
  // num/rparen/var/const followed by lparen/ident/num
  const tokens: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const prev = tokens[tokens.length - 1];
    const curr = rawTokens[idx];
    if (prev) {
      const prevIsValue =
        prev.type === "num" ||
        prev.type === "rparen" ||
        (prev.type === "ident" && !FUNCTIONS.has(prev.value));
      const currStartsValue =
        curr.type === "lparen" || curr.type === "ident" || curr.type === "num";

      if (prevIsValue && currStartsValue) {
        tokens.push({ type: "op", value: "*" });
      }
    }
    tokens.push(curr);
  }

  return tokens;
}

class Parser {
  private pos = 0;
  constructor(private readonly tokens: Token[]) {}

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  public parse(): AstNode {
    if (this.tokens.length === 0) {
      throw new Error("Expression vide.");
    }
    const node = this.parseAddSub();
    if (this.pos < this.tokens.length) {
      throw new Error(`Syntaxe inattendue près de « ${this.peek()?.value} »`);
    }
    return node;
  }

  private parseAddSub(): AstNode {
    let left = this.parseMulDiv();
    while (this.peek()?.type === "op" && (this.peek()?.value === "+" || this.peek()?.value === "-")) {
      const op = this.consume().value as "+" | "-";
      const right = this.parseMulDiv();
      left = { kind: "binary", op, left, right };
    }
    return left;
  }

  private parseMulDiv(): AstNode {
    let left = this.parseUnary();
    while (this.peek()?.type === "op" && (this.peek()?.value === "*" || this.peek()?.value === "/")) {
      const op = this.consume().value as "*" | "/";
      const right = this.parseUnary();
      left = { kind: "binary", op, left, right };
    }
    return left;
  }

  private parseUnary(): AstNode {
    if (this.peek()?.type === "op" && (this.peek()?.value === "+" || this.peek()?.value === "-")) {
      const op = this.consume().value as "+" | "-";
      const arg = this.parseUnary();
      return { kind: "unary", op, arg };
    }
    return this.parsePower();
  }

  private parsePower(): AstNode {
    const base = this.parsePrimary();
    if (this.peek()?.type === "op" && this.peek()?.value === "^") {
      this.consume();
      // Right-associative power with unary exponent support (e.g. e^-x)
      const exp = this.parseUnary();
      return { kind: "binary", op: "^", left: base, right: exp };
    }
    return base;
  }

  private parsePrimary(): AstNode {
    const tok = this.peek();
    if (!tok) {
      throw new Error("Expression incomplète.");
    }

    if (tok.type === "num") {
      this.consume();
      const val = Number(tok.value);
      if (!Number.isFinite(val)) throw new Error("Nombre invalide.");
      return { kind: "num", value: val };
    }

    if (tok.type === "ident") {
      this.consume();
      if (FUNCTIONS.has(tok.value)) {
        // Support both ln(x) and shorthand like ln x
        let arg: AstNode;
        if (this.peek()?.type === "lparen") {
          this.consume();
          arg = this.parseAddSub();
          if (this.peek()?.type !== "rparen") {
            throw new Error(`Parenthèse fermante manquante après ${tok.value}(...`);
          }
          this.consume();
        } else {
          arg = this.parsePrimary();
        }
        return { kind: "call", name: tok.value, arg };
      }
      if (tok.value in CONSTANTS) {
        return { kind: "num", value: CONSTANTS[tok.value] };
      }
      if (tok.value === "x") {
        return { kind: "var", name: "x" };
      }
      throw new Error(`Variable non supportée : « ${tok.value} » (utilisez x).`);
    }

    if (tok.type === "lparen") {
      this.consume();
      const expr = this.parseAddSub();
      if (this.peek()?.type !== "rparen") {
        throw new Error("Parenthèse fermante « ) » manquante.");
      }
      this.consume();
      return expr;
    }

    throw new Error(`Expression invalide près de « ${tok.value} »`);
  }
}

function evalAst(node: AstNode, x: number): number | null {
  switch (node.kind) {
    case "num":
      return node.value;
    case "var":
      return x;
    case "unary": {
      const v = evalAst(node.arg, x);
      if (v === null) return null;
      return node.op === "-" ? -v : v;
    }
    case "binary": {
      const l = evalAst(node.left, x);
      const r = evalAst(node.right, x);
      if (l === null || r === null) return null;
      switch (node.op) {
        case "+":
          return Number.isFinite(l + r) ? l + r : null;
        case "-":
          return Number.isFinite(l - r) ? l - r : null;
        case "*":
          return Number.isFinite(l * r) ? l * r : null;
        case "/":
          if (Math.abs(r) < 1e-9) return null;
          return Number.isFinite(l / r) ? l / r : null;
        case "^": {
          // Guard negative base with non-integer exponent
          if (l < 0 && Math.abs(r - Math.round(r)) > 1e-9) return null;
          const res = Math.pow(l, r);
          return Number.isFinite(res) ? res : null;
        }
      }
    }
    case "call": {
      const v = evalAst(node.arg, x);
      if (v === null) return null;
      let res: number;
      switch (node.name) {
        case "ln":
          if (v <= 1e-9) return null;
          res = Math.log(v);
          break;
        case "log":
          if (v <= 1e-9) return null;
          res = Math.log10(v);
          break;
        case "exp":
          if (v > 700) return null;
          res = Math.exp(v);
          break;
        case "sqrt":
        case "racine":
          if (v < -1e-9) return null;
          res = Math.sqrt(Math.max(0, v));
          break;
        case "abs":
          res = Math.abs(v);
          break;
        case "sin":
          res = Math.sin(v);
          break;
        case "cos":
          res = Math.cos(v);
          break;
        case "tan":
          if (Math.abs(Math.cos(v)) < 1e-6) return null;
          res = Math.tan(v);
          break;
        case "asin":
          if (v < -1 || v > 1) return null;
          res = Math.asin(v);
          break;
        case "acos":
          if (v < -1 || v > 1) return null;
          res = Math.acos(v);
          break;
        case "atan":
          res = Math.atan(v);
          break;
        case "floor":
          res = Math.floor(v);
          break;
        case "ceil":
          res = Math.ceil(v);
          break;
        default:
          return null;
      }
      return Number.isFinite(res) ? res : null;
    }
  }
}

export interface CompiledMathExpression {
  ok: true;
  raw: string;
  latex: string;
  evaluate: (x: number) => number | null;
}

export interface InvalidMathExpression {
  ok: false;
  raw: string;
  error: string;
}

export type MathExpressionCompileResult =
  | CompiledMathExpression
  | InvalidMathExpression;

/**
 * Compiles a user-entered function expression f(x) safely (cached by raw string).
 */
const compileCache = new Map<string, MathExpressionCompileResult>();

export function compileMathExpression(raw: string): MathExpressionCompileResult {
  const key = raw.trim();
  const cached = compileCache.get(key);
  if (cached) return cached;

  try {
    const tokens = tokenize(key);
    const ast = new Parser(tokens).parse();
    const compiled: CompiledMathExpression = {
      ok: true,
      raw: key,
      latex: expressionToLatex(key),
      evaluate: (x: number) => evalAst(ast, x),
    };
    if (compileCache.size > 120) compileCache.clear();
    compileCache.set(key, compiled);
    return compiled;
  } catch (err) {
    const invalid: InvalidMathExpression = {
      ok: false,
      raw: key,
      error: err instanceof Error ? err.message : "Expression invalide.",
    };
    return invalid;
  }
}

/**
 * Parses a scalar numeric input supporting Moroccan decimals ("2,5"),
 * fractions ("-3/4"), and constants/functions ("pi", "sqrt(2)", "e").
 */
export function parseScalarExpression(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const compiled = compileMathExpression(trimmed);
  if (!compiled.ok) return null;
  const val = compiled.evaluate(0);
  return val !== null && Number.isFinite(val) ? val : null;
}

/**
 * Lightweight converter from typed student syntax to crisp KaTeX display.
 */
export function expressionToLatex(raw: string): string {
  const s = normalizeRawExpression(raw);
  return s
    .replace(/\bpi\b/gi, "\\pi ")
    .replace(/\bln\s*\(/gi, "\\ln(")
    .replace(/\blog\s*\(/gi, "\\log(")
    .replace(/\bexp\s*\(/gi, "\\exp(")
    .replace(/\bsin\s*\(/gi, "\\sin(")
    .replace(/\bcos\s*\(/gi, "\\cos(")
    .replace(/\btan\s*\(/gi, "\\tan(")
    .replace(/\bsqrt\s*\(([^()]+)\)/gi, "\\sqrt{$1}")
    .replace(/\babs\s*\(([^()]+)\)/gi, "|$1|")
    .replace(/\*/g, "\\cdot ")
    .replace(/(\d+)\.(\d+)/g, "$1{,}$2");
}

/**
 * Formats arbitrarily large numbers in Moroccan scientific notation in KaTeX (e.g. 1,97 \times 10^{434}).
 * Handles e^x safely even when x = 1000 without overflowing IEEE-754 Infinity!
 */
export function formatLargeExpLatex(x: number): string {
  if (x <= 12) {
    const val = Math.exp(x);
    return String(Math.round(val * 100) / 100).replace(".", "{,}");
  }
  const log10Val = x / Math.LN10;
  const exponent = Math.floor(log10Val);
  const mantissa = Math.pow(10, log10Val - exponent);
  const mantStr = String(Math.round(mantissa * 100) / 100).replace(".", "{,}");
  return `${mantStr} \\times 10^{${exponent}}`;
}

export function formatLargeNumberLatex(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return "+\\infty";
  const abs = Math.abs(value);
  if (abs === 0) return "0";
  if (abs >= 1e5 || (abs > 0 && abs < 1e-3)) {
    const exp = Math.floor(Math.log10(abs));
    const mant = value / Math.pow(10, exp);
    const mantStr = String(Math.round(mant * 100) / 100).replace(".", "{,}");
    return `${mantStr} \\times 10^{${exp}}`;
  }
  const factor = 10 ** decimals;
  const r = Math.round(value * factor) / factor;
  return String(Object.is(r, -0) ? 0 : r).replace(".", "{,}");
}
