import type { Snippet } from "svelte";
import type { SVGAttributes } from "svelte/elements";

/** Props of every icon: any attribute of `<svg>`, plus `size` for its width and height. */
export interface IconProps extends SVGAttributes<SVGSVGElement> {
  /** Width and height. A number is in pixels. Defaults to the icon's grid: 16, or 17 for the two alarm icons. */
  size?: number | string;
}

/** Props of `Icon`, the root every icon is drawn in. */
export interface BaseIconProps extends IconProps {
  /** Adds the class `gravity-icon-<name>`. */
  name?: string;
  /** The drawing: the elements inside the `<svg>`. */
  children?: Snippet;
}
