// Writes the published declarations (npm run types): tsc emits a .d.ts for every module in src/, then everything the package
// entries (src/index.js and src/unstable.js) don't export is removed, so internal modules and functions are not published.
// The declarations of types.js (the public typedefs) are kept whole.
// Usage: node scripts/types.mjs [outDir]   (default: types)

import { rmSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = resolve(root, process.argv[2] || "types");
const ENTRIES = ["index.d.ts", "unstable.d.ts"];
const WHOLE = ["types.d.ts"];

// emit with the settings in tsconfig.json, into a clean folder
const { config, error } = ts.readConfigFile(
  join(root, "tsconfig.json"),
  ts.sys.readFile,
);
if (error)
  throw new Error(ts.flattenDiagnosticMessageText(error.messageText, "\n"));
const parsed = ts.parseJsonConfigFileContent(config, ts.sys, root, {
  outDir: out,
});
rmSync(out, { recursive: true, force: true });
const program = ts.createProgram(parsed.fileNames, parsed.options);
const emitted = program.emit();
const problems = [
  ...ts.getPreEmitDiagnostics(program),
  ...emitted.diagnostics,
].filter((d) => d.category === ts.DiagnosticCategory.Error);
if (problems.length) {
  for (const d of problems)
    console.error(ts.flattenDiagnosticMessageText(d.messageText, "\n"));
  process.exit(1);
}

const parse = (file) =>
  ts.createSourceFile(
    file,
    readFileSync(join(out, file), "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
const moduleFile = (specifier) =>
  specifier.replace(/^\.\//, "").replace(/\.js$/, ".d.ts");

// the names each module must keep: those the entries re-export from it
const keep = new Map();
for (const entry of ENTRIES) {
  for (const s of parse(entry).statements) {
    if (
      !ts.isExportDeclaration(s) ||
      !s.moduleSpecifier ||
      !s.exportClause ||
      !ts.isNamedExports(s.exportClause)
    )
      continue;
    const file = moduleFile(s.moduleSpecifier.text),
      names = keep.get(file) || keep.set(file, new Set()).get(file);
    for (const e of s.exportClause.elements)
      names.add((e.propertyName || e.name).text);
  }
}

const isExported = (s) =>
  ts.canHaveModifiers(s) &&
  (ts.getModifiers(s) || []).some(
    (m) => m.kind === ts.SyntaxKind.ExportKeyword,
  );
const declaredNames = (s) =>
  ts.isVariableStatement(s)
    ? s.declarationList.declarations.map((d) => d.name.getText())
    : s.name
      ? [s.name.getText()]
      : [];

for (const file of readdirSync(out)) {
  if (ENTRIES.includes(file) || WHOLE.includes(file)) continue;
  const names = keep.get(file);
  if (!names) {
    rmSync(join(out, file));
    continue;
  }
  const source = parse(file),
    text = source.getFullText();
  const kept = source.statements.filter(
    (s) => !isExported(s) || declaredNames(s).some((n) => names.has(n)),
  );
  const missing = [...names].filter(
    (n) => !kept.some((s) => declaredNames(s).includes(n)),
  );
  if (missing.length)
    throw new Error(
      `${file}: no declaration for ${missing.join(", ")}, which an entry exports`,
    );
  writeFileSync(
    join(out, file),
    `${kept
      .map((s) => text.slice(s.getFullStart(), s.getEnd()))
      .join("")
      .replace(/^\n+/, "")}\n`,
  );
}
