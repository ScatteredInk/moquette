// A palette change over several hundred items per look: see palette-change.js
import { paletteChange, example, generatedLook } from "./palette-change.js";

paletteChange("indigo", example("indigo"), { drawsContrast: true });
paletteChange("records", example("records"));
for (const n of [1, 2, 3])
  paletteChange(`generated-${n}`, generatedLook(n), { drawsContrast: true });
