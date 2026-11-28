// `npm run build`: generates dist/ from the installed @gravity-ui/icons.
import { join } from "node:path";
import { generate } from "./generate.ts";

const { upstream, icons } = generate(join(import.meta.dirname, "../dist"));
console.log(`Generated ${icons.length} icons from @gravity-ui/icons ${upstream}.`);
