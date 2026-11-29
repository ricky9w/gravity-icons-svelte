<!-- How a consumer uses the package. `npm run check` type-checks it against the built dist/. -->
<script lang="ts">
  import type { Component } from "svelte";
  import Folder from "gravity-icons-svelte/icons/folder";
  import FolderFill from "gravity-icons-svelte/icons/folder-fill";
  import Alarm from "gravity-icons-svelte/icons/alarm";
  import Icon from "gravity-icons-svelte/icon";
  import { Gear, type IconProps } from "gravity-icons-svelte";
  import metadata from "gravity-icons-svelte/metadata.json";
  import Own from "./Own.svelte";

  let open = $state(false);
  const Glyph: Component<IconProps> = $derived(open ? FolderFill : Folder);
  const count: number = metadata.icons.length;
</script>

<Folder />
<Glyph size={20} class={["panel", { open }]} aria-label="Working directory" onclick={() => (open = !open)} />
<Gear size="1.25em" style="color: red" data-count={count} />
<Alarm />
<Icon name="custom" viewBox="0 0 16 16"><path fill="currentColor" d="M0 0h16v16H0z" /></Icon>
<Own size={20} class="memory" aria-label="Memory" />
