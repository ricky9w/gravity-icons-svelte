import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { parseIcon, toSvelte } from "../scripts/svg.ts";

const svg = (body: string, root = `width="16" height="16" fill="none" viewBox="0 0 16 16"`) =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${root}>${body}</svg>`;

describe("parseIcon", () => {
  test("reads an upstream drawing", () => {
    const icon = parseIcon(svg(`<path fill="currentColor" fill-rule="evenodd" d="M8 1.75a.75.75 0 0 1 .75.75z" clip-rule="evenodd"/>`));
    assert.equal(icon.size, 16);
    assert.deepEqual(icon.ids, []);
    assert.deepEqual(icon.elements, [
      {
        tag: "path",
        attributes: [["fill", "currentColor"], ["fill-rule", "evenodd"], ["d", "M8 1.75a.75.75 0 0 1 .75.75z"], ["clip-rule", "evenodd"]],
        children: [],
      },
    ]);
  });

  test("reads a 17 grid", () => {
    assert.equal(parseIcon(svg(`<path d="M0 0h1z"/>`, `width="17" height="17" fill="none" viewBox="0 0 17 17"`)).size, 17);
  });

  test("collects ids and checks that every clip-path refers to one", () => {
    const body = `<g clip-path="url(#a)"><path d="M0 0h1z"/></g><defs><clipPath id="a"><path fill="currentColor" d="M0 0h16v16H0z"/></clipPath></defs>`;
    assert.deepEqual(parseIcon(svg(body)).ids, ["a"]);
    assert.throws(() => parseIcon(svg(`<g clip-path="url(#b)"><path d="M0 0z"/></g>`)), /missing id/);
  });

  const rejected: [string, string][] = [
    ["a script", `<script>alert(1)</script>`],
    ["an event handler", `<path d="M0 0z" onclick="alert(1)"/>`],
    ["a style", `<path d="M0 0z" style="fill:red"/>`],
    ["a link", `<use href="#a"/>`],
    ["an external reference", `<g clip-path="url(https://example.com/x.svg#a)"><path d="M0 0z"/></g>`],
    ["text", `<path d="M0 0z"/>hello`],
    ["a Svelte expression", `<path d="M0 0{alert(1)}"/>`],
    ["a foreign element", `<foreignObject><div/></foreignObject>`],
    ["a repeated attribute", `<path d="M0 0z" d="M1 1z"/>`],
    ["an unclosed element", `<g><path d="M0 0z"/>`],
    ["a stray closing tag", `<path d="M0 0z"/></g>`],
    ["a colour that is not a colour", `<path d="M0 0z" fill="url(#a)"/>`],
    ["an id defined twice", `<defs><clipPath id="a"/><clipPath id="a"/></defs>`],
  ];
  for (const [what, body] of rejected) test(`rejects ${what}`, () => assert.throws(() => parseIcon(svg(body))));

  test("rejects a root that is not one square grid", () => {
    assert.throws(() => parseIcon(svg(`<path d="M0 0z"/>`, `width="16" height="16" fill="none" viewBox="0 0 24 24"`)), /square grid/);
    assert.throws(() => parseIcon(svg(`<path d="M0 0z"/>`, `width="16" height="16" viewBox="0 0 16 16" onload="x"`)), /not allowed/);
  });
});

describe("toSvelte", () => {
  test("gives every id the component's uid", () => {
    const body = `<g clip-path="url(#a)"><path d="M0 0h1z"/></g><defs><clipPath id="a"><path d="M0 0h16v16H0z"/></clipPath></defs>`;
    assert.equal(
      toSvelte(parseIcon(svg(body))),
      `<g clip-path="url(#{uid}-0)"><path d="M0 0h1z" /></g><defs><clipPath id="{uid}-0"><path d="M0 0h16v16H0z" /></clipPath></defs>`,
    );
  });
});
