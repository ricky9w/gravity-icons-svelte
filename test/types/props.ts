// Props the types must refuse.
import type { IconProps } from "gravity-icons-svelte";

// @ts-expect-error size is a number or a string
export const size: IconProps = { size: {} };
// @ts-expect-error not an attribute of <svg>
export const unknown: IconProps = { notAnAttribute: true };
