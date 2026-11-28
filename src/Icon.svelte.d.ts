import type { Component } from "svelte";
import type { BaseIconProps } from "./types.js";

/** The root every icon is drawn in. Use it for icons drawn in the same style outside this package. */
declare const Icon: Component<BaseIconProps>;
export default Icon;
