// src/utils/sanitizeHtml.js

const ALLOWED_TAGS = new Set([
  "p", "br", "strong", "b", "em", "i", "u", "s", "del", "sub", "sup",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "blockquote", "pre", "code", "hr",
  "span", "div", "a", "img", "table", "thead", "tbody", "tr", "th", "td",
]);

const DROP_ENTIRELY = new Set([
  "script", "style", "iframe", "object", "embed", "svg", "math",
  "form", "input", "button", "textarea", "select", "meta", "link",
]);

const ALLOWED_ATTRS = {
  a: new Set(["href", "title", "target", "rel"]),
  img: new Set(["src", "alt", "title", "width", "height"]),
  p: new Set(["class"]),
  span: new Set(["class"]),
  div: new Set(["class"]),
  code: new Set(["class"]),
  pre: new Set(["class"]),
  td: new Set(["colspan", "rowspan"]),
  th: new Set(["colspan", "rowspan"]),
};

export function isSafeUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) return true;
  try {
    const parsed = new URL(trimmed, window.location.origin);
    return ["http:", "https:", "mailto:"].includes(parsed.protocol);
  } catch {
    return false;
  }
}

export function sanitizeHtml(dirty) {
  if (!dirty || typeof dirty !== "string") return "";
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return dirty.replace(/<[^>]*>/g, "");
  }

  const doc = new DOMParser().parseFromString(dirty, "text/html");

  const walk = (node) => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const tag = child.tagName.toLowerCase();

        if (DROP_ENTIRELY.has(tag)) {
          node.removeChild(child);
          continue;
        }

        walk(child);

        if (!ALLOWED_TAGS.has(tag)) {
          while (child.firstChild) {
            node.insertBefore(child.firstChild, child);
          }
          node.removeChild(child);
          continue;
        }

        const allowed = ALLOWED_ATTRS[tag] || new Set();
        for (const attr of Array.from(child.attributes)) {
          const name = attr.name.toLowerCase();
          if (name.startsWith("on") || !allowed.has(name)) {
            child.removeAttribute(attr.name);
            continue;
          }
          if ((name === "href" || name === "src") && !isSafeUrl(attr.value)) {
            child.removeAttribute(attr.name);
          }
        }

        if (tag === "a" && child.getAttribute("target") === "_blank") {
          child.setAttribute("rel", "noopener noreferrer");
        }
      }
    }
  };

  walk(doc.body);
  return doc.body.innerHTML;
}

export function stripHtmlToText(html, maxLen = 200) {
  if (!html || typeof html !== "string") return "";
  const doc =
    typeof DOMParser !== "undefined"
      ? new DOMParser().parseFromString(html, "text/html")
      : null;
  const text = (doc ? doc.body.textContent || "" : html.replace(/<[^>]*>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen).trimEnd()}…`;
}
