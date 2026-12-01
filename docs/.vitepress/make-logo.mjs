// writes docs/public/logo.svg, the wordmark used in the navigation bar, and favicon.svg, its M on a paper tile
import { writeFileSync } from "node:fs";
import { wordmark } from "./wordmark.js";

writeFileSync(
  new URL("../public/logo.svg", import.meta.url),
  `${wordmark({ id: "logo" })}\n`,
);

const m = wordmark({ word: "M", seed: "m", id: "fav" })
  .replace(/^<svg[^>]*>/, "")
  .replace(/<\/svg>$/, "");
writeFileSync(
  new URL("../public/favicon.svg", import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -12 144 144"><rect x="-12" y="-12" width="144" height="144" fill="#f3ecdc"/>${m}</svg>\n`,
);
