// Fonts: a font file (TrueType, OpenType/CFF or WOFF) read with opentype.js into an object the `text` layout node can set
// type with. Text is drawn as outlines, so the output is the same wherever it is viewed and needs no fonts installed.

import * as ot from "opentype.js";

// opentype.js's CommonJS build has a default export and its ES build only named ones; take parse from whichever is present
const parse = ot.parse ?? ot.default.parse;

/**
 * Read a font file.
 * @param {ArrayBuffer | Uint8Array} bytes  the file's contents
 * @param {{ variation?: Record<string, number> }} [opts]  for a variable font, the instance to draw, by axis tag,
 *   e.g. `{ variation: { wght: 700 } }`; unset axes keep their defaults
 * @returns {import('./types.js').Font}
 * @throws {Error} if the bytes aren't a font opentype.js can read
 */
export function loadFont(bytes, { variation } = {}) {
  const buffer =
    bytes instanceof ArrayBuffer
      ? bytes
      : bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength,
        );
  let f;
  try {
    f = parse(buffer);
  } catch (e) {
    throw new Error(`not a font file opentype.js can read: ${e.message}`);
  }
  if (variation) {
    if (!f.variation || !f.tables.fvar)
      throw new Error("variation is set, but this is not a variable font");
    const axes = f.tables.fvar.axes.map((a) => a.tag);
    for (const tag of Object.keys(variation))
      if (!axes.includes(tag))
        throw new Error(
          `this font has no "${tag}" axis; it has ${axes.join(", ")}`,
        );
  }
  // a variable font's instance: glyph outlines and advances at the requested axis values
  const outline = (g, x, size) =>
    variation ? g.getPath(x, 0, size, { variation }, f) : g.getPath(x, 0, size);
  const advanceOf = (g) =>
    (variation
      ? f.variation.getTransform(g, variation).advanceWidth
      : g.advanceWidth) || 0;
  const unitsPerEm = f.unitsPerEm,
    capHeight = f.tables.os2?.sCapHeight || Math.round(f.ascender * 0.7);
  const kerning = (a, b) => (b ? f.getKerningValue(a, b) : 0);
  // opentype.js throws on some substitution lookups (e.g. GSUB type 6, formats 1 and 2) instead of skipping them;
  // such fonts are set one character at a time, without ligatures or contextual forms
  const outlines = new Map(); // glyph id → outline in font units
  let substitutes = true;
  const glyphsOf = (text) => {
    if (substitutes) {
      try {
        return f.stringToGlyphs(text);
      } catch {
        substitutes = false;
      }
    }
    return Array.from(text, (ch) => f.charToGlyph(ch));
  };
  return {
    kind: "moquette-font",
    name:
      (f.names?.fullName?.en || f.names?.fontFamily?.en || "font") +
      (variation
        ? ` ${Object.entries(variation)
            .map(([k, val]) => `${k}${val}`)
            .join(" ")}`
        : ""),
    unitsPerEm,
    ascender: f.ascender,
    descender: f.descender,
    capHeight,
    /**
     * Outline commands for one line of text: baseline at y = 0, starting at x = 0, y increasing downwards.
     * `tracking` is extra space between letters, as a fraction of the font size.
     */
    layout(text, size, { tracking = 0 } = {}) {
      const glyphs = glyphsOf(text),
        scale = size / unitsPerEm,
        commands = [];
      let x = 0;
      glyphs.forEach((g, i) => {
        for (const c of outline(g, x, size).commands) {
          if (c.type === "M" || c.type === "L")
            commands.push([c.type, c.x, c.y]);
          else if (c.type === "Q") commands.push(["Q", c.x1, c.y1, c.x, c.y]);
          else if (c.type === "C")
            commands.push(["C", c.x1, c.y1, c.x2, c.y2, c.x, c.y]);
          else if (c.type === "Z") commands.push(["Z"]);
        }
        x +=
          advanceOf(g) * scale +
          kerning(g, glyphs[i + 1]) * scale +
          (i < glyphs.length - 1 ? tracking * size : 0);
      });
      return { commands, advance: x };
    },
    /**
     * The glyphs for one line of text, in font units: each glyph's id and its x position, and the line's advance.
     * `tracking` is extra space between letters, as a fraction of the em.
     */
    glyphRun(text, { tracking = 0 } = {}) {
      const glyphs = glyphsOf(text),
        out = [];
      let x = 0;
      glyphs.forEach((g, i) => {
        out.push({ id: g.index, x });
        x +=
          advanceOf(g) +
          kerning(g, glyphs[i + 1]) +
          (i < glyphs.length - 1 ? tracking * unitsPerEm : 0);
      });
      return { glyphs: out, advance: x };
    },
    /** one glyph's outline in font units, baseline at y = 0, y increasing downwards; empty for a space */
    glyphOutline(id) {
      if (outlines.has(id)) return outlines.get(id);
      const commands = [];
      for (const c of outline(f.glyphs.get(id), 0, unitsPerEm).commands) {
        if (c.type === "M" || c.type === "L") commands.push([c.type, c.x, c.y]);
        else if (c.type === "Q") commands.push(["Q", c.x1, c.y1, c.x, c.y]);
        else if (c.type === "C")
          commands.push(["C", c.x1, c.y1, c.x2, c.y2, c.x, c.y]);
        else if (c.type === "Z") commands.push(["Z"]);
      }
      outlines.set(id, commands);
      return commands;
    },
  };
}
