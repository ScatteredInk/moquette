import { lib, svgOf, highlight } from "../.vitepress/render.js";
import { readFileSync } from "node:fs";
import ts from "typescript";

// each built-in pattern's source as written in src/catalogue.js, with the line comments directly above it.
// The file is parsed, not matched as text, so the page doesn't depend on how the file is formatted.
function sources() {
  const text = readFileSync(
    new URL("../../src/catalogue.js", import.meta.url),
    "utf8",
  );
  const file = ts.createSourceFile(
    "catalogue.js",
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS,
  );
  // export const PATTERNS = deepFreeze({ … })
  const declaration = file.statements
    .filter(ts.isVariableStatement)
    .flatMap((s) => s.declarationList.declarations)
    .find((d) => d.name.getText(file) === "PATTERNS");
  const object = declaration?.initializer?.arguments?.[0];
  if (!object || !ts.isObjectLiteralExpression(object))
    throw new Error(
      "src/catalogue.js: PATTERNS is no longer deepFreeze({ … })",
    );
  // the text of a range, without the indentation of the line it starts on
  const lineStart = (pos) => text.lastIndexOf("\n", pos - 1) + 1;
  const dedent = (from, to) => {
    const indent = from - lineStart(from);
    return text
      .slice(lineStart(from), to)
      .split("\n")
      .map((line) =>
        line.slice(Math.min(indent, line.length - line.trimStart().length)),
      )
      .join("\n");
  };
  const out = {};
  for (const prop of object.properties) {
    if (!ts.isPropertyAssignment(prop)) continue;
    const name = ts.isStringLiteral(prop.name)
      ? prop.name.text
      : prop.name.getText(file);
    // the run of line comments ending directly above the entry: a blank line or a block comment (a section heading) ends it
    const comments =
      ts.getLeadingCommentRanges(text, prop.getFullStart()) || [];
    let from = prop.getStart(file);
    for (let i = comments.length - 1; i >= 0; i--) {
      const c = comments[i];
      if (
        c.kind !== ts.SyntaxKind.SingleLineCommentTrivia ||
        /\n\s*\n/.test(text.slice(c.end, from))
      )
        break;
      from = c.pos;
    }
    out[name] = dedent(from, prop.getEnd());
  }
  // the file's two shorthands, ring4 and $, are written out as they are defined there, so each source reads on its own
  const defined = (name) => {
    const d = file.statements
      .filter(ts.isVariableStatement)
      .flatMap((s) => s.declarationList.declarations)
      .find((x) => x.name.getText(file) === name);
    if (!d?.initializer)
      throw new Error(
        `src/catalogue.js: the shorthand ${name} is no longer defined`,
      );
    return d.initializer.getText(file);
  };
  const ring4 = defined("ring4"),
    motif = defined("$");
  const expand = (code) =>
    code.replace(/\bring4\b/g, ring4).replace(/shape\(\$,/g, `shape(${motif},`);
  return Object.fromEntries(
    Object.entries(out).map(([k, code]) => [k, expand(code)]),
  );
}

const FILL = {
  tiles: "quarter",
  scatter: "triangle",
  brick: "square",
  steps: "circle",
  mirrored: "chevron",
  nested: "square",
  ring: "diamond",
};

export default {
  async load() {
    const src = sources();
    return Promise.all(
      Object.keys(lib.PATTERNS).map(async (name) => {
        const open = lib.isOpen(name);
        const shown = open ? `${name}(${FILL[name] || "triangle"})` : name;
        const pattern = lib.patternNamed(shown);
        return {
          name,
          open,
          shown,
          square: svgOf(pattern, 160, 160, { seed: shown }),
          strip: svgOf(pattern, 480, 24, { seed: shown }),
          source: await highlight(src[name], "js"),
        };
      }),
    );
  },
};
