/**
 * Reads one icon of @gravity-ui/icons and writes its drawing as Svelte markup.
 *
 * Only the SVG upstream actually uses is accepted: four elements, six attributes, colours, path data and
 * references to ids inside the same icon. Anything else (scripts, event handlers, links, styles, text, or
 * a brace Svelte would read as an expression) stops the build, so a change upstream is looked at before it
 * reaches anyone's page.
 */

export interface Element {
  tag: string;
  attributes: [name: string, value: string][];
  children: Element[];
}

export interface Icon {
  /** The grid: width, height and viewBox are all this size. */
  size: number;
  elements: Element[];
  /** Ids defined in the drawing, in document order. */
  ids: string[];
}

const ELEMENTS = new Set(["g", "path", "defs", "clipPath"]);
const REFERENCE = /^url\(#([A-Za-z_][\w-]*)\)$/;
const VALUES: Record<string, RegExp> = {
  d: /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,+\-\s]+$/,
  fill: /^(none|currentColor|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6})$/,
  "fill-rule": /^(nonzero|evenodd)$/,
  "clip-rule": /^(nonzero|evenodd)$/,
  "clip-path": REFERENCE,
  id: /^[A-Za-z_][\w-]*$/,
};
const ROOT = new Set(["xmlns", "width", "height", "viewBox", "fill"]);

/** Parses a whole upstream file: one `<svg>` whose drawing passes the checks above. */
export function parseIcon(source: string): Icon {
  const root = /^\s*<svg((?:\s+[\w:-]+="[^"]*")*)\s*>([\s\S]*)<\/svg>\s*$/.exec(source);
  if (!root) throw new Error("expected a single <svg> element");
  const attributes = Object.fromEntries(readAttributes(root[1]!, "svg"));
  for (const name of Object.keys(attributes)) {
    if (!ROOT.has(name)) throw new Error(`<svg> has an attribute that is not allowed: ${name}`);
  }
  if (attributes.xmlns !== "http://www.w3.org/2000/svg") throw new Error("<svg> is not in the SVG namespace");
  if (attributes.fill !== undefined && attributes.fill !== "none") throw new Error(`<svg> fill is ${attributes.fill}`);
  const size = Number(attributes.width);
  if (!Number.isInteger(size) || attributes.height !== String(size) || attributes.viewBox !== `0 0 ${size} ${size}`) {
    throw new Error("width, height and viewBox do not describe one square grid");
  }

  const elements = parseElements(root[2]!);
  const ids: string[] = [];
  walk(elements, (element) => {
    for (const [name, value] of element.attributes) {
      if (name !== "id") continue;
      if (ids.includes(value)) throw new Error(`id "${value}" is defined twice`);
      ids.push(value);
    }
  });
  walk(elements, (element) => {
    for (const [name, value] of element.attributes) {
      const id = name === "clip-path" ? REFERENCE.exec(value)?.[1] : undefined;
      if (id !== undefined && !ids.includes(id)) throw new Error(`clip-path refers to a missing id "${id}"`);
    }
  });
  return { size, elements, ids };
}

/** Parses the elements of a drawing. Only whitespace may sit between tags. */
export function parseElements(markup: string): Element[] {
  const token = /\s*<(\/?)([A-Za-z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>\s*/y;
  const top: Element[] = [];
  const open: Element[] = [];
  let at = 0;
  while (at < markup.length) {
    token.lastIndex = at;
    const match = token.exec(markup);
    if (!match) throw new Error(`unexpected content: ${JSON.stringify(markup.slice(at, at + 40))}`);
    at = token.lastIndex;
    const [, closing, tag, rawAttributes, selfClosing] = match as unknown as [string, string, string, string, string];
    if (!ELEMENTS.has(tag)) throw new Error(`<${tag}> is not allowed`);
    if (closing) {
      if (rawAttributes || selfClosing) throw new Error(`malformed </${tag}>`);
      if (open.pop()?.tag !== tag) throw new Error(`</${tag}> does not close the open element`);
      continue;
    }
    const element: Element = { tag, attributes: readAttributes(rawAttributes, tag), children: [] };
    (open.at(-1)?.children ?? top).push(element);
    if (!selfClosing) open.push(element);
  }
  if (open.length) throw new Error(`<${open.at(-1)!.tag}> is never closed`);
  return top;
}

function readAttributes(raw: string, tag: string): [string, string][] {
  const attributes: [string, string][] = [];
  for (const [, name, value] of raw.matchAll(/\s+([\w:-]+)="([^"]*)"/g) as IterableIterator<[string, string, string]>) {
    if (attributes.some(([seen]) => seen === name)) throw new Error(`<${tag}> repeats ${name}`);
    if (tag !== "svg") {
      const allowed = VALUES[name];
      if (!allowed) throw new Error(`<${tag}> has an attribute that is not allowed: ${name}`);
      if (!allowed.test(value)) throw new Error(`<${tag}> ${name} has a value that is not allowed: ${JSON.stringify(value)}`);
    }
    attributes.push([name, value]);
  }
  return attributes;
}

function walk(elements: Element[], visit: (element: Element) => void) {
  for (const element of elements) {
    visit(element);
    walk(element.children, visit);
  }
}

/**
 * Writes the drawing as Svelte markup. Each id becomes `{uid}-<n>`, where `uid` is the component's
 * `$props.id()`, so two copies of an icon on one page never share an id.
 */
export function toSvelte(icon: Icon): string {
  const ids = new Map(icon.ids.map((id, index) => [id, `{uid}-${index}`]));
  const value = (name: string, raw: string) =>
    name === "id" ? ids.get(raw)! : name === "clip-path" ? `url(#${ids.get(REFERENCE.exec(raw)![1]!)})` : raw;
  const write = (element: Element): string => {
    const attributes = element.attributes.map(([name, raw]) => ` ${name}="${value(name, raw)}"`).join("");
    return element.children.length
      ? `<${element.tag}${attributes}>${element.children.map(write).join("")}</${element.tag}>`
      : `<${element.tag}${attributes} />`;
  };
  return icon.elements.map(write).join("");
}
