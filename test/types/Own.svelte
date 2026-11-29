<!-- An icon of one's own, written as the README shows: it takes every icon prop, and keeps its name. -->
<script lang="ts">
  import Icon from "gravity-icons-svelte/icon";
  import type { IconProps } from "gravity-icons-svelte";

  let props: IconProps = $props();
</script>

<Icon {...props} name="brain"><path fill="currentColor" d="M0 0h16v16H0z" /></Icon>
