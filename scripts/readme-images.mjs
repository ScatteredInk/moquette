// Draws the README's pictures into .github/readme/: the wordmark, and the records from the home page in a row.
// node scripts/readme-images.mjs
import { writeFileSync } from "node:fs";
import { wordmark } from "../docs/.vitepress/wordmark.js";
import { records } from "../docs/.vitepress/cases.js";

const out = (name, svg) =>
  writeFileSync(
    new URL(`../.github/readme/${name}`, import.meta.url),
    `${svg}\n`,
  );
out("wordmark.svg", wordmark({ id: "readme-wm" }));

// four sleeves, 600 px each, side by side with a gap between
const S = 600,
  GAP = 48,
  sleeves = records().map((r) => r.sleeve);
const W = sleeves.length * S + (sleeves.length - 1) * GAP;
const body = sleeves
  .map((svg, i) =>
    svg.replace(
      /^<svg /,
      `<svg x="${i * (S + GAP)}" y="0" width="${S}" height="${S}" `,
    ),
  )
  .join("");
out(
  "records.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${S}" width="${W / 3}" height="${S / 3}" role="img" aria-label="Four record sleeves drawn by moquette">${body}</svg>`,
);
