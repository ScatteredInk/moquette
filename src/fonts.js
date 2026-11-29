// Fonts: a font file (TrueType, OpenType/CFF or WOFF) read with opentype.js into an object the `text` layout node can set
// type with. Text is drawn as outlines, so the output is the same wherever it is viewed and needs no fonts installed.

import opentype from 'opentype.js';

/**
 * Read a font file.
 * @param {ArrayBuffer | Uint8Array} bytes  the file's contents
 * @returns {import('./types.js').Font}
 * @throws {Error} if the bytes aren't a font opentype.js can read
 */
export function loadFont(bytes) {
  const buffer = bytes instanceof ArrayBuffer ? bytes : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  let f;
  try { f = opentype.parse(buffer); } catch (e) { throw new Error(`not a font file opentype.js can read: ${e.message}`); }
  const unitsPerEm = f.unitsPerEm, capHeight = f.tables.os2?.sCapHeight || Math.round(f.ascender * .7);
  const kerning = (a, b) => (b ? f.getKerningValue(a, b) : 0);
  // opentype.js throws on some substitution lookups (e.g. GSUB type 6, formats 1 and 2) instead of skipping them;
  // such fonts are set one character at a time, without ligatures or contextual forms
  let substitutes = true;
  const glyphsOf = (text) => {
    if (substitutes) {
      try { return f.stringToGlyphs(text); } catch { substitutes = false; }
    }
    return Array.from(text, (ch) => f.charToGlyph(ch));
  };
  return {
    kind: 'moquette-font',
    name: f.names?.fullName?.en || f.names?.fontFamily?.en || 'font',
    unitsPerEm, ascender: f.ascender, descender: f.descender, capHeight,
    /**
     * Outline commands for one line of text: baseline at y = 0, starting at x = 0, y increasing downwards.
     * `tracking` is extra space between letters, as a fraction of the font size.
     */
    layout(text, size, { tracking = 0 } = {}) {
      const glyphs = glyphsOf(text), scale = size / unitsPerEm, commands = [];
      let x = 0;
      glyphs.forEach((g, i) => {
        for (const c of g.getPath(x, 0, size).commands) {
          if (c.type === 'M' || c.type === 'L') commands.push([c.type, c.x, c.y]);
          else if (c.type === 'Q') commands.push(['Q', c.x1, c.y1, c.x, c.y]);
          else if (c.type === 'C') commands.push(['C', c.x1, c.y1, c.x2, c.y2, c.x, c.y]);
          else if (c.type === 'Z') commands.push(['Z']);
        }
        x += (g.advanceWidth || 0) * scale + kerning(g, glyphs[i + 1]) * scale + (i < glyphs.length - 1 ? tracking * size : 0);
      });
      return { commands, advance: x };
    },
  };
}
