<!--
  The root every icon is drawn in: a 16 × 16 grid unless the icon passes its own viewBox, sized by `size`,
  and hidden from assistive technology unless it is given a name. Exported for icons drawn in the same
  style outside this package.
-->
<script>
  /** @type {import("./types.js").BaseIconProps} */
  let { name, size = 16, class: className, children, ...rest } = $props();

  const named = $derived(rest["aria-label"] != null || rest["aria-labelledby"] != null);
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox="0 0 16 16"
  width={size}
  height={size}
  fill="none"
  class={["gravity-icon", name && `gravity-icon-${name}`, className]}
  aria-hidden={named ? undefined : "true"}
  role={named ? "img" : undefined}
  {...rest}
>
  {@render children?.()}
</svg>
