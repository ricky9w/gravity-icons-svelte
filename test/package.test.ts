import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { before, describe, test } from "node:test";
import type { Component } from "svelte";
import { compile } from "svelte/compiler";
import { render } from "svelte/server";
import { generate, upstream, type Generated } from "../scripts/generate.ts";
import { parseElements, parseIcon, type Element } from "../scripts/svg.ts";

const out = join(import.meta.dirname, "../.test-out/package");
let generated: Generated;

/** Compiles every component in the generated package for the server, next to its source. */
function compileForServer(dir: string) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) compileForServer(path);
    else if (entry.name.endsWith(".svelte")) {
      const { js } = compile(readFileSync(path, "utf8"), { filename: path, generate: "server" });
      writeFileSync(`${path}.js`, js.code.replaceAll(`.svelte";`, `.svelte.js";`));
    }
  }
}

async function load(file: string): Promise<Component<Record<string, unknown>>> {
  return (await import(join(out, `${file}.svelte.js`))).default;
}

/** Renders a component and returns its root `<svg>` attributes and drawing, without Svelte's comments. */
async function draw(file: string, props: Record<string, unknown> = {}) {
  const html = render(await load(file), { props }).body.replace(/<!--[\s\S]*?-->/g, "");
  const match = /^<svg([^>]*)>([\s\S]*)<\/svg>$/.exec(html);
  if (!match) throw new Error(`not a single <svg>: ${html.slice(0, 80)}`);
  const attributes: Record<string, string> = Object.fromEntries(
    [...match[1]!.matchAll(/\s([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]),
  );
  return { attributes, elements: parseElements(match[2]!) };
}

function assertAttributes(actual: Record<string, string>, expected: Record<string, string>) {
  for (const [name, value] of Object.entries(expected)) assert.equal(actual[name], value, name);
}

/** Replaces ids, and the references to them, by their order of appearance. */
function withoutIds(elements: Element[]): string {
  const json = JSON.stringify(elements);
  const ids = [...json.matchAll(/\["id","([^"]+)"\]/g)].map(([, id]) => id!);
  return ids.reduce((text, id, index) => text.replaceAll(`"${id}"`, `"ID${index}"`).replaceAll(`#${id})`, `#ID${index})`), json);
}

before(() => {
  generated = generate(out);
  compileForServer(out);
});

describe("generation", () => {
  test("every upstream SVG becomes a component", () => {
    const svgs = readdirSync(join(upstream, "svgs")).filter((file) => file.endsWith(".svg"));
    assert.equal(generated.icons.length, svgs.length);
    for (const file of svgs) assert.ok(existsSync(join(out, "icons", file.replace(/\.svg$/, ".svelte"))), file);
  });

  test("the index exports Icon and every component once", () => {
    const exported = [...readFileSync(join(out, "index.js"), "utf8").matchAll(/as (\w+) \} from/g)].map(([, name]) => name);
    assert.equal(exported.length, generated.icons.length + 1);
    assert.equal(new Set(exported).size, exported.length);
    const declared = [...readFileSync(join(out, "index.d.ts"), "utf8").matchAll(/declare const (\w+):/g)].map(([, name]) => name);
    assert.deepEqual(declared, exported);
  });

  test("every component compiles for the browser without warnings", () => {
    for (const { file } of generated.icons) {
      const { warnings } = compile(readFileSync(join(out, "icons", `${file}.svelte`), "utf8"), { filename: file, generate: "client" });
      assert.deepEqual(warnings.map((warning) => `${file}: ${warning.code}`), []);
    }
  });

  test("the files package.json exports exist", () => {
    const exports = JSON.parse(readFileSync(join(import.meta.dirname, "../package.json"), "utf8")).exports;
    const targets = Object.values<string | Record<string, string>>(exports).flatMap((target) =>
      typeof target === "string" ? [target] : Object.values(target),
    );
    for (const target of targets.filter((target) => target.startsWith("./dist/"))) {
      assert.ok(existsSync(join(out, target.slice("./dist/".length).replace("*", "folder"))), target);
    }
  });
});

describe("rendering", () => {
  test("every component draws exactly the upstream SVG", async () => {
    for (const { file } of generated.icons) {
      const source = parseIcon(readFileSync(join(upstream, "svgs", `${file}.svg`), "utf8"));
      const { elements } = await draw(`icons/${file}`);
      assert.equal(withoutIds(elements), withoutIds(source.elements), file);
    }
  });

  test("two copies of an icon on one page get different ids", async () => {
    const withIds = generated.icons.find(({ icon }) => icon.ids.length)!;
    writeFileSync(join(out, "Page.svelte"), `<script>import A from "./icons/${withIds.file}.svelte";</script><A /><A />`);
    compileForServer(out);
    const html = render(await load("Page")).body;
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
    const references = [...html.matchAll(/url\(#([^)]+)\)/g)].map(([, id]) => id);
    assert.equal(ids.length, 2 * withIds.icon.ids.length);
    assert.equal(new Set(ids).size, ids.length);
    assert.deepEqual(new Set(references), new Set(ids));
  });

  test("an icon is hidden from assistive technology until it is named", async () => {
    assertAttributes((await draw("icons/folder")).attributes, { "aria-hidden": "true" });
    const named = (await draw("icons/folder", { "aria-label": "Working directory" })).attributes;
    assertAttributes(named, { role: "img", "aria-label": "Working directory" });
    assert.equal(named["aria-hidden"], undefined);
  });

  test("size sets the width and height, and the grid stays the icon's own", async () => {
    assertAttributes((await draw("icons/folder")).attributes, { width: "16", height: "16", viewBox: "0 0 16 16" });
    assertAttributes((await draw("icons/folder", { size: 20 })).attributes, { width: "20", height: "20" });
    assertAttributes((await draw("icons/alarm")).attributes, { width: "17", height: "17", viewBox: "0 0 17 17" });
    assertAttributes((await draw("icons/alarm", { size: "1em" })).attributes, { width: "1em", viewBox: "0 0 17 17" });
  });

  test("a class is added to the icon's own", async () => {
    assert.equal((await draw("icons/folder-fill", { class: "on" })).attributes.class, "gravity-icon gravity-icon-folder-fill on");
  });

  test("a name passed in leaves the icon's own name and class", async () => {
    const { attributes } = await draw("icons/folder", { name: "other" });
    assert.equal(attributes.class, "gravity-icon gravity-icon-folder");
    assert.equal(attributes.name, undefined);
  });
});
