declare module "katex" {
  export interface KatexOptions {
    displayMode?: boolean;
    throwOnError?: boolean;
    strict?: boolean | string;
    trust?: boolean;
  }

  const katex: {
    renderToString(tex: string, options?: KatexOptions): string;
  };

  export default katex;
}

declare module "katex/dist/katex.min.css";
