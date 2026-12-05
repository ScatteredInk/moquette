// PNG: an SVG string drawn to PNG bytes by resvg, compiled to WebAssembly. The rasteriser is loaded on the first call, so
// importing moquette loads none of it. The same SVG at the same width gives the same bytes in Node, Bun, Deno and a
// browser: no system fonts are loaded, the background stays transparent and every image is read before drawing.

import { optionsOf } from "./util.js";

const KEYS = ["width", "wasm", "images"];
// named through a variable, so bundlers for the browser leave them alone: they are imported only outside a browser
const FS = "node:fs/promises";
const MODULE = "node:module";
const URLS = "node:url";
// each image to read is given this address in the SVG passed to resvg, which lists only http(s) ones to resolve
const PLACE = "https://moquette.invalid/image/";

/** Node, Bun and Deno have a filesystem; a browser has none */
const onServer = () =>
  !!(globalThis.process?.versions?.node || globalThis.Deno || globalThis.Bun);

// the resvg module once its WebAssembly is running, shared by every call; reset if loading fails, so a later call can retry
let loaded = null;

/** where the WebAssembly file is on disk, as a file: URL */
const wasmFile = async () => {
  if (typeof import.meta.resolve === "function")
    return new URL(import.meta.resolve("@resvg/resvg-wasm/index_bg.wasm"));
  const { createRequire } = await import(/* @vite-ignore */ MODULE);
  const { pathToFileURL } = await import(/* @vite-ignore */ URLS);
  return pathToFileURL(
    createRequire(import.meta.url).resolve("@resvg/resvg-wasm/index_bg.wasm"),
  );
};

const load = (wasm) => {
  if (loaded) return loaded;
  if (wasm == null && !onServer())
    return Promise.reject(
      new Error(
        'toPng needs the rasteriser\'s WebAssembly file in a browser: pass it as wasm, a URL, a Response or the bytes of @resvg/resvg-wasm/index_bg.wasm, e.g. with Vite: import wasm from "@resvg/resvg-wasm/index_bg.wasm?url"; toPng(svg, { wasm })',
      ),
    );
  loaded = (async () => {
    const resvg = await import("@resvg/resvg-wasm");
    let input = wasm;
    if (input == null) {
      const { readFile } = await import(/* @vite-ignore */ FS);
      input = await readFile(await wasmFile());
    }
    await resvg.initWasm(input);
    return resvg;
  })();
  loaded.catch(() => {
    loaded = null;
  });
  return loaded;
};

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
/** an attribute value as written in XML, with its character references read */
const readAttr = (v) =>
  v.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m, e) =>
    e[0] === "#"
      ? String.fromCodePoint(
          e[1].toLowerCase() === "x"
            ? Number.parseInt(e.slice(2), 16)
            : Number(e.slice(1)),
        )
      : (ENTITIES[e] ?? m),
  );

/** the SVG with each `<image>` href replaced by a placeholder address, and the href each placeholder stands for */
const placeImages = (svg) => {
  const hrefs = new Map(); // placeholder → href
  const places = new Map(); // href → placeholder
  const out = svg.replace(/<image\b(?:[^>"']|"[^"]*"|'[^']*')*>/g, (tag) =>
    tag.replace(
      /(\s(?:xlink:)?href\s*=\s*)(?:"([^"]*)"|'([^']*)')/g,
      (m, before, dq, sq) => {
        const href = readAttr(dq ?? sq).trim();
        if (href === "" || href.startsWith("#")) return m;
        let place = places.get(href);
        if (!place) {
          place = `${PLACE}${places.size}`;
          places.set(href, place);
          hrefs.set(place, href);
        }
        return `${before}"${place}"`;
      },
    ),
  );
  return { svg: out, hrefs };
};

/** the bytes of a data: URL */
const fromDataUrl = (href) => {
  const at = href.indexOf(",");
  if (at < 0) throw new Error("a data: URL needs a comma before its data");
  const head = href.slice(5, at),
    body = href.slice(at + 1);
  if (/;base64$/i.test(head)) {
    const binary = atob(decodeURIComponent(body).replace(/\s+/g, ""));
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
  }
  return new TextEncoder().encode(decodeURIComponent(body));
};

/** the default for `images`: http(s) with fetch, file paths and file: URLs from disk; in a browser, fetch against the page */
const readImage = async (href) => {
  if (/^https?:/i.test(href) || !onServer()) {
    const res = await fetch(href);
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`.trim());
    return new Uint8Array(await res.arrayBuffer());
  }
  const { readFile } = await import(/* @vite-ignore */ FS);
  return new Uint8Array(
    await readFile(/^file:/i.test(href) ? new URL(href) : href),
  );
};

/** an href for a message: a data: URL is shortened */
const named = (href) =>
  JSON.stringify(
    href.startsWith("data:") && href.length > 60
      ? `${href.slice(0, 60)}…`
      : href,
  );

const isWidth = (w) => Number.isInteger(w) && w > 0;

/**
 * Draw an SVG to PNG bytes with resvg, compiled to WebAssembly. The same SVG and options give the same bytes in Node, Bun,
 * Deno and a browser. System fonts are not loaded (moquette draws text as outlines) and the background stays
 * transparent. The rasteriser is loaded on the first call and shared by later ones; importing moquette loads none of it.
 *
 * Each `<image>` is drawn with its image, read before drawing: a `data:` URL directly, any other href through
 * `options.images`. resvg reads PNG, JPEG and GIF.
 * @param {string} svg  any SVG, such as `draw`'s `svg`
 * @param {import('./types.js').PngOptions} [opts]
 * @returns {Promise<Uint8Array>}  the PNG file's bytes
 * @throws {Error} (as a rejection) if `svg` isn't a string resvg can read, if `options` has a key toPng doesn't have
 *   (the message names it) or a `width` that isn't a whole number above 0, if the WebAssembly file can't be loaded or,
 *   in a browser, isn't given as `wasm`, or if an image can't be read; the message names the image's href
 */
export async function toPng(svg, opts = {}) {
  if (typeof svg !== "string")
    throw new Error(
      `toPng takes an SVG string; got ${svg === null ? "null" : typeof svg}`,
    );
  const { width, wasm, images = readImage } = optionsOf(opts, KEYS, "toPng");
  if (width !== undefined && !isWidth(width))
    throw new Error(
      `toPng's width must be a whole number above 0; got ${JSON.stringify(width) ?? String(width)}`,
    );
  if (typeof images !== "function")
    throw new Error(
      "toPng's images must be a function, async (href) => Uint8Array",
    );
  const { Resvg } = await load(wasm);
  const placed = placeImages(svg);
  let resvg;
  try {
    resvg = new Resvg(placed.svg, {
      font: { loadSystemFonts: false },
      fitTo:
        width === undefined
          ? { mode: "original" }
          : { mode: "width", value: width },
    });
  } catch (e) {
    throw new Error(`toPng can't read the SVG: ${e?.message ?? e}`);
  }
  try {
    const wanted = resvg
      .imagesToResolve()
      .filter((place) => placed.hrefs.has(place));
    const bytes = await Promise.all(
      wanted.map(async (place) => {
        const href = placed.hrefs.get(place);
        try {
          const b = href.startsWith("data:")
            ? fromDataUrl(href)
            : await images(href);
          if (!(b instanceof Uint8Array))
            throw new Error("images(href) must give a Uint8Array");
          return b;
        } catch (e) {
          throw new Error(
            `toPng can't read the image ${named(href)}: ${e?.message ?? e}`,
          );
        }
      }),
    );
    wanted.forEach((place, i) => {
      try {
        resvg.resolveImage(place, bytes[i]);
      } catch (e) {
        throw new Error(
          `toPng can't read the image ${named(placed.hrefs.get(place))}: ${e?.message ?? e}`,
        );
      }
    });
    const image = resvg.render();
    try {
      return image.asPng();
    } finally {
      image.free();
    }
  } finally {
    resvg.free();
  }
}
