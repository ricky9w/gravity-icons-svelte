/**
 * Generates the package from the installed @gravity-ui/icons: one Svelte component per upstream SVG, the
 * index that exports them all, their type declarations, and the metadata. `npm run build` writes dist/.
 */
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseIcon, toSvelte, type Icon } from "./svg.ts";

const root = join(import.meta.dirname, "..");
export const upstream = join(root, "node_modules/@gravity-ui/icons");

interface UpstreamIcon {
  name: string;
  svgName: string;
  componentName: string;
  style: string;
  keywords: string[];
  categories: string[];
}

export interface Generated {
  /** The version of @gravity-ui/icons the package was generated from. */
  upstream: string;
  icons: { file: string; component: string; icon: Icon }[];
}

export function generate(out: string): Generated {
  const version: string = JSON.parse(readFileSync(join(upstream, "package.json"), "utf8")).version;
  const listed: UpstreamIcon[] = JSON.parse(readFileSync(join(upstream, "metadata.json"), "utf8")).icons;
  const files = new Set(readdirSync(join(upstream, "svgs")).map((file) => file.replace(/\.svg$/, "")));
  const unlisted = [...files].filter((file) => !listed.some((entry) => entry.svgName === file));
  if (unlisted.length) throw new Error(`SVGs missing from metadata.json: ${unlisted.join(", ")}`);

  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, "icons"), { recursive: true });
  for (const file of ["Icon.svelte", "Icon.svelte.d.ts", "types.d.ts"]) cpSync(join(root, "src", file), join(out, file));

  const names = new Set(["Icon"]);
  const icons: Generated["icons"] = [];
  for (const entry of listed) {
    const { svgName: file, componentName: component } = entry;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(file)) throw new Error(`unexpected file name: ${file}`);
    if (!/^[A-Z][A-Za-z0-9]*$/.test(component)) throw new Error(`unexpected component name: ${component}`);
    if (names.has(component)) throw new Error(`component name used twice: ${component}`);
    if (!files.has(file)) throw new Error(`metadata.json lists a missing SVG: ${file}`);
    names.add(component);

    let icon: Icon;
    try {
      icon = parseIcon(readFileSync(join(upstream, "svgs", `${file}.svg`), "utf8"));
    } catch (error) {
      throw new Error(`svgs/${file}.svg: ${(error as Error).message}`);
    }
    writeFileSync(join(out, "icons", `${file}.svelte`), componentSource(file, icon, version));
    writeFileSync(join(out, "icons", `${file}.svelte.d.ts`), declaration(component, "../types.js"));
    icons.push({ file, component, icon });
  }

  writeFileSync(
    join(out, "index.js"),
    [
      `// Generated from @gravity-ui/icons ${version}. Do not edit.`,
      `export { default as Icon } from "./Icon.svelte";`,
      ...icons.map(({ file, component }) => `export { default as ${component} } from "./icons/${file}.svelte";`),
      "",
    ].join("\n"),
  );
  writeFileSync(
    join(out, "index.d.ts"),
    [
      `import type { Component } from "svelte";`,
      `import type { BaseIconProps, IconProps } from "./types.js";`,
      ``,
      `export type { BaseIconProps, IconProps };`,
      `export declare const Icon: Component<BaseIconProps>;`,
      ...icons.map(({ component }) => `export declare const ${component}: Component<IconProps>;`),
      "",
    ].join("\n"),
  );
  const metadata = {
    upstream: version,
    icons: listed.map((entry) => ({
      name: entry.svgName,
      component: entry.componentName,
      style: entry.style,
      keywords: entry.keywords,
      categories: entry.categories,
    })),
  };
  writeFileSync(join(out, "metadata.json"), `${JSON.stringify(metadata, null, 2)}\n`);
  return { upstream: version, icons };
}

function componentSource(file: string, icon: Icon, version: string): string {
  const script = [`  import Icon from "../Icon.svelte";`, ``, `  let props = $props();`];
  if (icon.ids.length) script.push(`  const uid = $props.id();`);
  const grid = icon.size === 16 ? "" : ` viewBox="0 0 ${icon.size} ${icon.size}" size={${icon.size}}`;
  return [
    `<!-- Generated from @gravity-ui/icons ${version} (svgs/${file}.svg). Do not edit. -->`,
    `<script>`,
    ...script,
    `</script>`,
    ``,
    `<Icon${grid} {...props} name="${file}">${toSvelte(icon)}</Icon>`,
    ``,
  ].join("\n");
}

function declaration(component: string, types: string): string {
  return [
    `import type { Component } from "svelte";`,
    `import type { IconProps } from "${types}";`,
    ``,
    `declare const ${component}: Component<IconProps>;`,
    `export default ${component};`,
    ``,
  ].join("\n");
}
