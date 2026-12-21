// The docs as plain text: each page's markdown, written beside its HTML, with its Vue parts replaced by what they show
// (the code, JSON or design an example draws, and a link to the drawing), and llms.txt, the list of those pages.
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, posix } from "node:path";
import { pathToFileURL } from "node:url";

const VOID = new Set(["img", "br", "hr", "input", "meta", "link", "source"]);
const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};
const decode = (s) =>
  s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) =>
    e[0] === "#"
      ? String.fromCodePoint(
          e[1] === "x" || e[1] === "X"
            ? Number.parseInt(e.slice(2), 16)
            : Number(e.slice(1)),
        )
      : (ENTITIES[e] ?? m),
  );

/** parse HTML, or a Vue template, into a tree of { tag, attrs, children } and strings; attribute values are raw */
export function parseHtml(html) {
  const root = { tag: "#root", attrs: {}, children: [] },
    stack = [root];
  const token =
    /<!--[\s\S]*?-->|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>"'/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*)\s*(\/?)>|[^<]+|</g;
  for (const m of html.matchAll(token)) {
    const [all, close, open, attrText, self] = m;
    const top = stack[stack.length - 1];
    if (all.startsWith("<!--")) continue;
    if (close) {
      const at = stack.findLastIndex((n) => n.tag === close.toLowerCase());
      if (at < 1) throw new Error(`</${close}> closes no element`);
      stack[at].raw = html.slice(stack[at].start, m.index + all.length);
      stack.length = at;
    } else if (open) {
      const attrs = {};
      for (const [, name, , a, b, c] of attrText.matchAll(
        /([^\s=>"'/]+)(\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g,
      ))
        attrs[name] = a ?? b ?? c ?? "";
      const node = {
        tag: open.toLowerCase(),
        attrs,
        children: [],
        start: m.index,
      };
      top.children.push(node);
      if (!self && !VOID.has(node.tag)) stack.push(node);
    } else top.children.push(all);
  }
  if (stack.length > 1) throw new Error(`<${stack.at(-1).tag}> isn't closed`);
  return root;
}

/** evaluate a template expression with the names in `scope` */
const evaluate = (expr, scope) => {
  const names = Object.keys(scope);
  try {
    return new Function(...names, `return (${expr});`)(
      ...names.map((k) => scope[k]),
    );
  } catch (error) {
    throw new Error(`can't evaluate ${expr}: ${error.message}`);
  }
};
/** `{{ }}` filled in; a value that isn't a string, number or boolean can't be shown as text */
const interpolate = (text, scope) =>
  text.replace(/\{\{([\s\S]*?)\}\}/g, (_, e) => {
    const v = evaluate(e, scope);
    if (
      v === null ||
      v === undefined ||
      typeof v === "object" ||
      typeof v === "function"
    )
      throw new Error(
        `{{${e}}} is ${v === null || v === undefined ? v : "not text"}`,
      );
    return String(v);
  });

/** the scopes a v-for gives, each with the value it iterates */
function iterate(spec, scope) {
  const m = /^\s*([\s\S]+?)\s+(?:in|of)\s+([\s\S]+)$/.exec(spec);
  if (!m) throw new Error(`can't read v-for="${spec}"`);
  let left = m[1].trim();
  if (left.startsWith("(")) left = left.slice(1, -1);
  // the value's pattern, and the index's name after a comma outside brackets
  let depth = 0,
    cut = -1;
  for (let i = 0; i < left.length; i++) {
    if ("[{".includes(left[i])) depth++;
    else if ("]}".includes(left[i])) depth--;
    else if (left[i] === "," && depth === 0) cut = i;
  }
  const pattern = cut < 0 ? left : left.slice(0, cut).trim(),
    index = cut < 0 ? null : left.slice(cut + 1).trim();
  const names = pattern.match(/[A-Za-z_$][\w$]*/g) ?? [];
  const bind = new Function(
    "__v",
    "__i",
    `const ${pattern} = __v;${index ? ` const ${index} = __i;` : ""} return { ${[...names, ...(index ? [index] : [])].join(", ")} };`,
  );
  const list = evaluate(m[2], scope);
  if (list === null || list === undefined)
    throw new Error(`v-for="${spec}" iterates ${list}`);
  const entries = Array.isArray(list)
    ? list.map((v, i) => [v, i])
    : Object.entries(list).map(([k, v]) => [v, k]);
  return entries.map(([v, i]) => ({
    scope: { ...scope, ...bind(v, i) },
    value: v,
  }));
}

const fence = (code, lang = "") => {
  const ticks = "`".repeat(
    Math.max(3, ...[...code.matchAll(/`+/g)].map((m) => m[0].length + 1)),
  );
  return `${ticks}${lang}\n${code.replace(/\n$/, "")}\n${ticks}`;
};
const textOf = (node) =>
  typeof node === "string" ? decode(node) : node.children.map(textOf).join("");
/** plain text that markdown reads as written */
const escapeText = (s) => s.replace(/[\\`*_<>[\]]/g, "\\$&");

const BLOCK = new Set([
  "div",
  "section",
  "header",
  "footer",
  "figure",
  "p",
  "ul",
  "ol",
  "li",
  "table",
  "details",
  "dl",
  "dt",
  "dd",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "pre",
  "svg",
  "img",
  "template",
  "figcaption",
  "summary",
  "blockquote",
]);
const DIRECTIVES = new Set(["v-if", "v-else", "v-for", "v-html"]);
// a page's decoration, not an example: the mock profile above the Socials page's posts
const SKIP = new Set(["profile"]);
const INLINE = new Set([
  "span",
  "code",
  "b",
  "strong",
  "em",
  "i",
  "a",
  "br",
  "small",
]);

/**
 * Converts parsed HTML or a Vue template to markdown blocks. `ctx` holds the scope, `drawing(svg)` (the URL of a drawing
 * given as SVG) and `link(href)`.
 */
function convert(nodes, scope, ctx) {
  const blocks = [];
  let para = "";
  const flush = () => {
    const t = para.replace(/\s+/g, " ").trim();
    if (t) blocks.push(t);
    para = "";
  };
  let lastIf = true;
  for (const node of nodes) {
    if (typeof node === "string") {
      para += escapeText(decode(interpolate(node, scope)));
      continue;
    }
    const a = node.attrs;
    const directive = Object.keys(a).find(
      (k) => k.startsWith("v-") && !DIRECTIVES.has(k),
    );
    if (directive)
      throw new Error(`can't convert ${directive} on <${node.tag}>`);
    if (SKIP.has(a.class)) continue;
    if ("v-else" in a) {
      if (lastIf) continue;
    } else if ("v-if" in a) {
      lastIf = Boolean(evaluate(a["v-if"], scope));
      if (!lastIf) continue;
    }
    const runs = a["v-for"]
      ? iterate(a["v-for"], scope)
      : [{ scope, value: ctx.item }];
    for (const run of runs) {
      const out = element(node, run.scope, { ...ctx, item: run.value });
      if (out.inline !== undefined) para += out.inline;
      else {
        flush();
        blocks.push(...out.blocks);
      }
    }
  }
  flush();
  return blocks;
}

/**
 * what an element's content is: its v-html parsed, or its children. `part` names what a v-html shows, from its key
 * (`r.sleeve` is the sleeve), unless the key says only that it is a drawing
 */
function content(node, scope) {
  const expr = node.attrs["v-html"];
  if (expr !== undefined) {
    const html = evaluate(expr, scope);
    if (typeof html !== "string")
      throw new Error(`v-html="${expr}" isn't a string`);
    const key = /\.(\w+)$/.exec(expr)?.[1];
    return {
      nodes: parseHtml(html).children,
      scope: {},
      part: key && key !== "svg" ? key : undefined,
    };
  }
  return { nodes: node.children, scope };
}

const attr = (node, name, scope) =>
  `:${name}` in node.attrs
    ? String(evaluate(node.attrs[`:${name}`], scope) ?? "")
    : node.attrs[name] !== undefined
      ? decode(node.attrs[name])
      : undefined;

/**
 * the name of a drawing: its figure's caption, or its figure's label or the name or title of the entry it shows, with
 * the part of the entry it is (`Second Shift — sleeve`)
 */
const labelOf = (ctx) => {
  if (ctx.caption) return ctx.caption;
  const name =
    ctx.label || escapeText(String(ctx.item?.name ?? ctx.item?.title ?? ""));
  if (name && ctx.part) return `${name} — ${ctx.part}`;
  return name || ctx.part || "drawing";
};

function element(node, scope, ctx) {
  const { tag } = node;
  const inner = () => {
    const c = content(node, scope);
    return convert(c.nodes, c.scope, c.part ? { ...ctx, part: c.part } : ctx);
  };
  const inlineText = () => inner().join(" ");
  if (INLINE.has(tag)) {
    if (tag === "br") return { inline: "\n" };
    if (tag === "code") {
      const c = content(node, scope);
      const code = interpolate(textOf({ children: c.nodes }), c.scope);
      const ticks = code.includes("`") ? "``" : "`";
      return { inline: `${ticks}${code}${ticks}` };
    }
    if (tag === "b" || tag === "strong")
      return { inline: `**${inlineText()}**` };
    if (tag === "a") {
      const href = attr(node, "href", scope);
      return {
        inline: href ? `[${inlineText()}](${ctx.link(href)})` : inlineText(),
      };
    }
    return { inline: ` ${inlineText()} ` };
  }
  if (!BLOCK.has(tag)) throw new Error(`can't convert <${tag}>`);
  if (tag === "img") {
    const src = attr(node, "src", scope);
    if (!src) throw new Error("an <img> without a src");
    const alt = attr(node, "alt", scope);
    return {
      blocks: [`![${alt ? escapeText(alt) : labelOf(ctx)}](${ctx.asset(src)})`],
    };
  }
  if (tag === "svg") {
    if ((attr(node, "aria-hidden", scope) ?? "") === "true")
      return { blocks: [] };
    return {
      blocks: [`![${labelOf(ctx)}](${ctx.asset(ctx.drawing(node.raw))})`],
    };
  }
  // a code block highlighted for the site, or one written as <pre><code>
  if (tag === "div" && /\blanguage-([\w-]+)/.test(node.attrs.class ?? "")) {
    const lang = /\blanguage-([\w-]+)/.exec(node.attrs.class)[1];
    const pre = node.children.find((c) => c.tag === "pre");
    if (!pre) throw new Error(`a ${lang} code block without <pre>`);
    return { blocks: [fence(textOf(pre), lang)] };
  }
  if (tag === "pre") {
    const c = content(node, scope);
    return {
      blocks: [fence(interpolate(textOf({ children: c.nodes }), c.scope))],
    };
  }
  if (/^h[1-6]$/.test(tag)) {
    // the heading's own text; a note in a <span> after it goes on its own line
    const c = content(node, scope);
    const at = c.nodes.findIndex((n) => n.tag === "span");
    const own = at < 0 ? c.nodes : c.nodes.slice(0, at);
    const note = at < 0 ? [] : c.nodes.slice(at);
    return {
      blocks: [
        [
          `${"#".repeat(Number(tag[1]))} ${convert(own, c.scope, ctx).join(" ")}`,
          ...convert(note, c.scope, ctx),
        ].join("\n\n"),
      ],
    };
  }
  if (tag === "figure") {
    // a figure's caption names its drawings; a figure of an item with a design shows the design
    const c = content(node, scope);
    const caption = c.nodes.find((n) => n.tag === "figcaption");
    const captionText =
      caption && convert(caption.children, c.scope, ctx).join(" ");
    const label =
      escapeText(attr(node, "aria-label", scope) ?? "") || ctx.label;
    const rest = c.nodes.filter((n) => n !== caption);
    const blocks = convert(rest, c.scope, {
      ...ctx,
      label,
      caption: captionText || undefined,
      ...(c.part ? { part: c.part } : {}),
    });
    const design =
      ctx.item && typeof ctx.item === "object" ? ctx.item.design : undefined;
    if (design)
      blocks.push(
        `The design of ${captionText || label}:`,
        fence(JSON.stringify(design), "json"),
      );
    return { blocks };
  }
  if (tag === "details") {
    const summary = node.children.find((n) => n.tag === "summary");
    const head = summary ? convert(summary.children, scope, ctx).join(" ") : "";
    const body = convert(
      node.children.filter((n) => n !== summary),
      scope,
      ctx,
    );
    return { blocks: [...(head ? [`${head}:`] : []), ...body] };
  }
  if (tag === "ul" || tag === "ol") {
    const items = convert(node.children, scope, ctx);
    return {
      blocks: [
        items
          .map(
            (t, i) =>
              `${tag === "ol" ? `${i + 1}.` : "-"} ${t.replace(/\n/g, "\n  ")}`,
          )
          .join("\n"),
      ],
    };
  }
  if (tag === "table") {
    const rows = [];
    const walk = (nodes, s, c) => {
      for (const n of nodes) {
        if (typeof n === "string") continue;
        const runs = n.attrs["v-for"]
          ? iterate(n.attrs["v-for"], s)
          : [{ scope: s, value: c.item }];
        for (const r of runs) {
          if (n.tag === "tr")
            rows.push(
              n.children
                .filter((x) => typeof x !== "string")
                .flatMap((cell) =>
                  (cell.attrs["v-for"]
                    ? iterate(cell.attrs["v-for"], r.scope)
                    : [{ scope: r.scope }]
                  ).map((cr) =>
                    convert(cell.children, cr.scope, ctx)
                      .join(" ")
                      .replace(/\|/g, "\\|"),
                  ),
                ),
            );
          else walk(n.children, r.scope, { ...c, item: r.value });
        }
      }
    };
    walk(node.children, scope, ctx);
    if (!rows.length) return { blocks: [] };
    const line = (r) => `| ${r.join(" | ")} |`;
    return {
      blocks: [
        [
          line(rows[0]),
          line(rows[0].map(() => "---")),
          ...rows.slice(1).map(line),
        ].join("\n"),
      ],
    };
  }
  const blocks = inner();
  // an element's heading leads what it holds, as the page shows it beside its drawings
  const h = blocks.findIndex((b) => /^#{1,6} /.test(b));
  if (h > 0) blocks.unshift(...blocks.splice(h, 1));
  if (tag === "li" || tag === "template")
    return blocks.length ? { blocks: [blocks.join("\n\n")] } : { blocks: [] };
  return { blocks };
}

/** markup a plain-text copy mustn't contain, outside code: HTML or Vue tags, `{{` and Vue attributes */
export function markupIn(md) {
  const prose = md
    .replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?\n\1[ \t]*$/gm, "")
    .replace(/(?<!\\)(`+)[^\n]*?(?<!\\)\1/g, "");
  const found = [];
  // tags, comments (and VitePress's includes), {{, Vue attributes, VitePress's snippets, containers and [[toc]], and a
  // link from the site's root that wasn't made relative
  for (const m of prose.matchAll(
    /(?<!\\)<\/?[a-zA-Z][\w-]*(?:\s[^>\n]*)?\/?>|<!--|\{\{|\bv-[a-z]+(?:-[a-z]+)*=|\s:\w+="|^<<<|^:::|\[\[toc\]\]|\]\(\/|^\[[^\]\n]+\]:\s*\//gm,
  ))
    found.push(m[0]);
  return found;
}

/** the data a page's `<script setup>` imports from data loaders, by the names it gives them */
async function loaderScope(script, file) {
  const scope = {};
  for (const [, names, from] of script.matchAll(
    /import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+\.data\.js)['"]/g,
  )) {
    const { default: loader } = await import(
      pathToFileURL(join(dirname(file), from)).href
    );
    const data = await loader.load();
    for (const part of names.split(",")) {
      const [name, as] = part.trim().split(/\s+as\s+/);
      if (name !== "data")
        throw new Error(`a page imports ${name} from ${from}`);
      scope[as ?? name] = data;
    }
  }
  return scope;
}

/**
 * The plain-text copy of a page. `page` is its path in the docs (`guide/layouts.md`); `drawing(svg)` gives the path,
 * from the site's root, of a drawing given as SVG; `base` is the site's base. `notice`, when given, is a line put first.
 * Throws when a part of the page can't be converted.
 */
export async function plainPage(srcDir, page, { drawing, base = "/", notice }) {
  const file = join(srcDir, page);
  let md = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  // blank lines in place of the frontmatter and scripts, so errors give the source's line numbers
  const blank = (m) => "\n".repeat(m.split("\n").length - 1);
  md = md.replace(/^---\n[\s\S]*?\n---\n/, blank);
  let scope = {};
  const scripts = [
    ...md.matchAll(/^<script\b[^>]*>([\s\S]*?)^<\/script>\n?/gm),
  ];
  for (const [, body] of scripts)
    scope = { ...scope, ...(await loaderScope(body, file)) };
  md = md.replace(/^<(script|style)\b[^>]*>[\s\S]*?^<\/\1>\n?/gm, blank);

  const here = posix.dirname(page);
  // a link to another page of the docs: relative, to its copy
  const link = (href) => {
    if (/^[a-z]+:|^\/\/|^#/i.test(href)) return href;
    const [path, hash = ""] = href.split(/(?=#)/);
    let target = path.startsWith("/") ? path.slice(1) : posix.join(here, path);
    if (target === "" || target.endsWith("/")) target += "index";
    target = target.replace(/\.html$/, "");
    if (!/\.\w+$/.test(target)) target += ".md";
    return posix.relative(here, target) + hash;
  };
  // a file of the site, such as a drawing, relative to the page
  const asset = (src) =>
    /^[a-z]+:|^\/\//i.test(src)
      ? src
      : posix.relative(
          here,
          src.startsWith(base)
            ? src.slice(base.length)
            : src.replace(/^\//, ""),
        );
  const ctx = { drawing, link, asset };
  const out = [];
  const lines = md.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const open = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (open) {
      // a code block, copied; a -vue block's {{ }} are filled in
      let j = i + 1;
      while (
        j < lines.length &&
        !new RegExp(`^ {0,3}${open[1][0]}{${open[1].length},}\\s*$`).test(
          lines[j],
        )
      )
        j++;
      let body = lines.slice(i + 1, j).join("\n");
      let info = open[2];
      if (/^\S+-vue\b/.test(info)) {
        info = info.replace(/-vue\b/, "");
        body = interpolate(body, scope);
      }
      out.push(`${open[1]}${info}`, ...body.split("\n"), lines[j] ?? open[1]);
      i = j;
      continue;
    }
    if (/^ {0,3}<[a-zA-Z][\w-]*(\s|>|\/>|$)/.test(line)) {
      // an HTML block: up to the line its first element closes on
      let j = i,
        chunk = "";
      for (; j < lines.length; j++) {
        chunk += `${lines[j]}\n`;
        try {
          parseHtml(chunk);
          break;
        } catch {}
      }
      if (j === lines.length)
        throw new Error(`${page}:${i + 1}: an HTML block isn't closed`);
      try {
        out.push(
          "",
          convert(parseHtml(chunk).children, scope, ctx).join("\n\n"),
          "",
        );
      } catch (error) {
        throw new Error(`${page}:${i + 1}: ${error.message}`);
      }
      i = j;
      continue;
    }
    // an empty anchor, such as the API reference's `<a id="property-x"></a>` in a table row, is only a link target
    out.push(
      line
        .replace(/<a id="[^"]*"><\/a>\s?/g, "")
        .replace(
          /(`+)[\s\S]*?\1|(\]\()([^)\s]+)(\))/g,
          (m, code, a, href, b) => (code ? m : `${a}${link(href)}${b}`),
        ),
    );
  }
  const text = `${(notice ? [notice, "", ...out] : out)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()}\n`;
  const markup = markupIn(text);
  if (markup.length)
    throw new Error(
      `${page}: markup left in the plain text: ${markup.slice(0, 5).join(", ")}`,
    );
  return text;
}

const SUMMARY =
  "moquette is a JavaScript library and command-line tool that draws a series of items (records, books, posts …) as SVG designs, each different, all sharing one look. A look is plain data: a palette, patterns, shapes and layouts.";

/** the page a sidebar link names, as a path in the docs */
const pageOf = (link) =>
  `${link
    .replace(/^\//, "")
    .replace(/\/$/, "/index")
    .replace(/\.html$/, "")}.md`;

/**
 * llms.txt: what moquette is, how to read the copies, and the plain-text pages, the look's reference first, then the
 * guide, the pattern and shape libraries, the API and the examples, in the sidebar's order. `url(page)` is a page's
 * copy's URL; `released` the released docs' URL, for a build of unreleased changes.
 */
export function llmsTxt(sidebar, pages, { url, released }) {
  const groups = sidebar.map((g) => ({
    text: g.text,
    items: (g.items ?? [])
      .filter((i) => i.link)
      .map((i) => ({ text: i.text, page: pageOf(i.link) })),
  }));
  const all = groups.flatMap((g) => g.items);
  const look = all.filter((i) => i.page === "reference/looks.md");
  const api = all.filter((i) => i.page === "reference/api/index.md");
  const sections = [["Reference", look]];
  for (const g of groups) {
    const items = g.items.filter((i) => !look.includes(i) && !api.includes(i));
    sections.push([g.text === "Reference" ? "Libraries" : g.text, items]);
    if (g.text === "Reference") sections.push(["API", api]);
  }
  const lines = [
    "# moquette",
    "",
    `> ${SUMMARY}`,
    "",
    "Each page below is markdown, published beside the page's HTML at the same path, ending in `.md`. In these copies, each live example is given as what it shows: its code, its JSON or the designs it draws, with a link to each drawing as SVG, and links to other pages go to their copies. The API pages list every exported call and type, generated from the JSDoc.",
  ];
  if (released)
    lines.push(
      "",
      `These pages document \`main\`, which isn't released yet. The documentation of the latest release: ${released}`,
    );
  for (const [name, items] of sections) {
    if (!items.length) continue;
    lines.push("", `## ${name}`, "");
    for (const i of items) {
      if (!pages.includes(i.page))
        throw new Error(
          `llms.txt: the sidebar links to ${i.page}, which has no plain-text copy`,
        );
      lines.push(`- [${i.text}](${url(i.page)})`);
    }
  }
  return `${lines.join("\n")}\n`;
}

/** whether a page's frontmatter makes it a home page */
export const isHome = (source) =>
  /^layout:\s*home\b/m.test(
    /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1] ?? "",
  );

/**
 * Writes each page's plain-text copy beside its HTML, the drawings the copies link to, and llms.txt, for VitePress's
 * buildEnd. A home page, all showcase, has no copy. Throws when a page can't be converted, so the build fails.
 */
export async function writePlain(site) {
  const base = site.site.base;
  const origin = new URL(
    JSON.parse(
      readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
    ).homepage,
  ).origin;
  const drawing = (svg) => {
    const name = `${createHash("sha256").update(svg).digest("hex").slice(0, 16)}.svg`;
    mkdirSync(join(site.outDir, "art"), { recursive: true });
    const file = join(site.outDir, "art", name);
    if (!existsSync(file)) writeFileSync(file, svg);
    return `art/${name}`;
  };
  const released = process.env.VITE_DOCS_RELEASED;
  const written = [];
  for (const page of [...site.pages].sort()) {
    const source = readFileSync(join(site.srcDir, page), "utf8");
    if (isHome(source)) continue;
    const md = await plainPage(site.srcDir, page, {
      drawing,
      base,
      notice:
        released &&
        `> This page documents \`main\`, which isn't released yet. The documentation of the latest release: ${origin}${released}`,
    });
    const out = join(site.outDir, page);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, md);
    written.push(page);
    // a drawing the loaders wrote to public/art on this second run, after the site's files were copied, is copied too
    for (const [, name] of md.matchAll(/\bart\/([0-9a-f]{16}\.svg)\)/g)) {
      const to = join(site.outDir, "art", name);
      if (existsSync(to)) continue;
      const from = join(site.srcDir, "public/art", name);
      if (!existsSync(from))
        throw new Error(`${page}: the drawing art/${name} wasn't written`);
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(from, to);
    }
  }
  writeFileSync(
    join(site.outDir, "llms.txt"),
    llmsTxt(site.site.themeConfig.sidebar, written, {
      url: (page) => `${origin}${base}${page}`,
      released: released && `${origin}${released}`,
    }),
  );
}
