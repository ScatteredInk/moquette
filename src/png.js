// toPng: SVG to PNG with resvg (WebAssembly), loaded on the first call. No system fonts, transparent background; every
// image is read before drawing.

import {
  around,
  clipsJoined,
  drawnBox,
  layerBox,
  layersOf,
  piecesBoxed,
  without,
} from "./layers.js";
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

/** resvg, its WebAssembly running; `call` is what needs it, in errors */
export const load = (wasm, call = "toPng") => {
  if (loaded) return loaded;
  if (wasm == null && !onServer())
    return Promise.reject(
      new Error(
        `${call} needs the rasteriser's WebAssembly file in a browser: pass it as wasm, a URL, a Response or the bytes of @resvg/resvg-wasm/index_bg.wasm, e.g. with Vite: import wasm from "@resvg/resvg-wasm/index_bg.wasm?url"; ${call}(${call === "toPng" ? "svg" : "image"}, { wasm })`,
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

const NO_FONTS = { font: { loadSystemFonts: false } };

// the most pixels all that is drawn may cover on a larger canvas, control points included: about 300 MB for a layer of
// that size
const MOST_DRAWN = 74e6;

/**
 * An SVG on a canvas larger than its picture, in the SVG's units `box`, at `right` × `bottom` pixels: { svg, crop, drawn },
 * `crop` giving the picture back and `drawn` the pixels of the box; null if the picture's own canvas is large enough.
 * `root` is the SVG's root tag and its viewBox
 */
const roomier = (svg, { tag, x, y, w, h }, box, right, bottom) => {
  const across = Math.max(box[2], x + w) - Math.min(box[0], x),
    down = Math.max(box[3], y + h) - Math.min(box[1], y),
    [drawnW, drawnH] = [(across * right) / w, (down * bottom) / h];
  // 32 px more, as each layer is a few pixels larger than what it holds
  const W = Math.max(right, Math.ceil(drawnW / 2) + 32),
    H = Math.max(bottom, Math.ceil(drawnH / 2) + 32);
  if (W === right && H === bottom) return null;
  const set = {
    viewBox: `${x} ${y} ${(W * w) / right} ${(H * h) / bottom}`,
    width: W,
    height: H,
    preserveAspectRatio: "none",
  };
  const root = tag
    .replace(
      /\s(?:viewBox|width|height|preserveAspectRatio)\s*=\s*(?:"[^"]*"|'[^']*')/g,
      "",
    )
    .replace(
      /^<svg/,
      `<svg${Object.entries(set)
        .map(([k, v]) => ` ${k}="${v}"`)
        .join("")}`,
    );
  return {
    svg: svg.replace(tag, () => root),
    crop: { left: 0, top: 0, right, bottom },
    right: W,
    bottom: H,
    drawn: drawnW * drawnH,
  };
};

/**
 * An SVG with its root as `draw` writes it, its width and height those of its viewBox, and that root's tag and viewBox:
 * { svg, tag, x, y, w, h, size }, `size` being its own [width, height]; or null for a root that isn't read, such as one
 * written with a prefix. A root of another size
 * gets the viewBox that shows the same picture: what it holds is scaled to fit, and centred. `resvg` holds the SVG
 */
const rootOf = (parse, svg, resvg) => {
  const tag = svg.match(/<[^!?](?:[^>"']|"[^"]*"|'[^']*')*>/)?.[0] ?? "";
  if (!/^<svg[\s/>]/.test(tag)) return null;
  const [, vx, vy, vw, vh] =
    tag
      .match(/\sviewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/)
      ?.map(Number) ?? [];
  if (tag.includes(` width="${vw}"`) && tag.includes(` height="${vh}"`))
    return { svg, tag, x: vx, y: vy, w: vw, h: vh, size: [vw, vh] };
  if (/\spreserveAspectRatio\s*=/.test(tag)) return null;
  // resvg's own reading of the size and viewBox, unrounded, from the root alone; a root with neither takes its size from
  // what it holds, and isn't read
  const alone = (t) => {
    try {
      const reading = parse(t.replace(/\/?>$/, "/>")),
        written = reading.toString();
      reading.free();
      return written;
    } catch {
      return null;
    }
  };
  const [, width, height, x, y, w, h] =
    alone(tag)
      ?.match(
        /^<svg width="([^"]+)" height="([^"]+)" viewBox="(\S+) (\S+) (\S+) ([^"]+)"/,
      )
      ?.map(Number) ?? [];
  if (Math.round(width) !== resvg.width || Math.round(height) !== resvg.height)
    return null;
  const scale = Math.min(width / w, height / h),
    [across, down] = [width / scale, height / scale],
    root = {
      x: x - (across - w) / 2,
      y: y - (down - h) / 2,
      w: across,
      h: down,
    };
  const same = tag
    .replace(/\s(?:viewBox|width|height)\s*=\s*(?:"[^"]*"|'[^']*')/g, "")
    .replace(
      /^<svg/,
      `<svg viewBox="${root.x} ${root.y} ${across} ${down}" width="${across}" height="${down}"`,
    );
  if (!alone(same)) return null;
  return {
    svg: svg.replace(tag, () => same),
    tag: same,
    ...root,
    size: [width, height],
  };
};

/**
 * Whether resvg stops at an SVG drawn on its picture's own canvas, told from a very small drawing: resvg never gives back
 * the memory of a drawing it stopped at. Images, not read yet, are drawn as rectangles
 */
const stops = (Resvg, svg, right, bottom) => {
  const small = Math.sqrt(2 ** 16 / (right * bottom)),
    width = Math.max(1, Math.floor(right * Math.min(1, small)));
  const resvg = new Resvg(svg.replace(/<image\b/g, "<rect"), {
    ...NO_FONTS,
    fitTo: { mode: "width", value: width },
  });
  try {
    resvg.render().free();
  } catch {
    return true; // and can't be freed
  }
  resvg.free();
  return false;
};

/** what withRoom refuses an SVG with */
class TooFar extends Error {}

/**
 * The SVG on a larger canvas, and its `crop`, or null when it needs none.
 * resvg draws a group that is clipped, masked, faded or blended in a layer of its own, and cuts the layer to within twice
 * the canvas's size of the layer round it. So a layer that begins more than the picture's size above or left of it cuts
 * off part of the picture from the layers in it, and a layer wholly outside the limit stops resvg with an error. No layer
 * meets the limit on a canvas at least half as large as everything drawn. An SVG that can't be measured is drawn as it is.
 * `measured` is what to measure of an SVG with cuts (piecesBoxed), or null. The canvas has room for what lies `least` times the
 * picture's size out of it, whatever is measured
 */
const withRoom = (Resvg, resvg, given, width, measured, least = 0) => {
  const parse = (s) => new Resvg(s, NO_FONTS);
  const root = rootOf(parse, given, resvg),
    pieced = measured !== null,
    svg = root && (pieced ? rootOf(parse, measured, resvg).svg : root.svg),
    layers = root && layersOf(svg, pieced);
  if (!layers) return null;
  const { x, y, w, h } = root;
  // resvg's own rounding of the picture's size, which it scales in single precision
  const scaled = Math.fround(root.size[1] * Math.fround(width / root.size[0]));
  const [right, bottom] =
    width === undefined
      ? [resvg.width, resvg.height]
      : [width, Math.round(scaled)];
  // on each axis, where a box begins and ends, in sizes of the picture; 4 px more, as a layer is a few pixels larger than
  // what it holds
  const reach = (box) =>
    box
      ? [
          [box[0] - x, box[2] - x, w, right],
          [box[1] - y, box[3] - y, h, bottom],
        ].map(([from, to, size, px]) => [
          from / size - 4 / px,
          to / size + 4 / px,
        ])
      : [];
  const cuts = (box) => reach(box).some(([from]) => from < -1);
  const nestedMayStop = (box) =>
    reach(box).some(([from, to]) => to > 2 + Math.min(from, 0));
  const all = drawnBox(
    parse,
    svg,
    layers.growth,
    svg === given ? resvg : undefined,
    pieced,
  );
  if (!least && !cuts(all) && !nestedMayStop(all)) return null;
  const { holders, others } = layers,
    held =
      holders.length &&
      drawnBox(parse, without(svg, others), layers.growth, undefined, pieced);
  // what is in a filter may begin to the left of its layer, which begins in the picture
  const first = layers.filtered ? -1 : -2;
  const mayStop =
    reach(all).some(([from, to]) => from < first || to > 2) ||
    nestedMayStop(held);
  let box = least
    ? [x - least * w, y - least * h, x + w + least * w, y + h + least * h]
    : null;
  if (mayStop && stops(Resvg, root.svg, right, bottom))
    box = box ? around(box, all) : all;
  // the box of them all may be larger than what a turned one covers, so each is then measured by itself, but one with a
  // filter, whose region resvg doesn't measure
  else if (cuts(held))
    for (const el of holders) {
      const own = el.filtered ? held : layerBox(parse, svg, el, pieced);
      if (cuts(own)) box = box ? around(box, own) : own;
    }
  const larger = box && roomier(root.svg, root, box, right, bottom);
  if (!larger) return null;
  if (larger.drawn <= MOST_DRAWN) return larger;
  resvg.free();
  throw new TooFar(
    `toPng can't draw this SVG whole at ${right} × ${bottom} pixels: its shapes reach so far outside the picture that they cover ${Math.ceil(larger.drawn / 1e6)} million pixels, and the most is ${Math.floor(MOST_DRAWN / 1e6)} million; give toPng a smaller width, such as ${Math.floor(0.97 * right * Math.sqrt(MOST_DRAWN / larger.drawn))}, or keep the pattern's shapes nearer the picture`,
  );
};

const isWidth = (w) => Number.isInteger(w) && w > 0;

/**
 * The PNG file of an SVG string, drawn by resvg (WebAssembly), which is loaded on the first call. The same SVG and options
 * give the same bytes in Node, Bun, Deno and browsers. System fonts are not loaded; the background is transparent.
 * An `<image>` is drawn with its image (PNG, JPEG or GIF): a `data:` URL is decoded, any other href read with
 * `options.images` or its default.
 * @param {string} svg  any SVG, such as `draw`'s `svg`
 * @param {import('./types.js').PngOptions} [opts]
 * @returns {Promise<Uint8Array>}  the PNG file's bytes
 * @throws {Error} (as a rejection) if `svg` isn't an SVG resvg can read, or its shapes reach too far outside the picture
 *   to be drawn whole at the width, or resvg stops at it; if `options` has an unknown key or a `width`
 *   that isn't a whole number above 0; if the WebAssembly file can't be loaded, or isn't given as `wasm` in a browser;
 *   if an image can't be read or decoded (the message names its href)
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
  const read = (given) => {
    try {
      return new Resvg(given, {
        ...NO_FONTS,
        fitTo:
          width === undefined
            ? { mode: "original" }
            : { mode: "width", value: width },
      });
    } catch (e) {
      throw new Error(`toPng can't read the SVG: ${e?.message ?? e}`);
    }
  };
  /**
   * resvg with the SVG as it is to be drawn, and the images in it. `far` is whether to look for a canvas on which resvg doesn't
   * stop at a piece's layers before its pieces are drawn in layers as large as what is in them
   */
  const ready = (given, far = false) => {
    const drawnAs = (layers, least) => {
      const boxed = piecesBoxed(given, layers),
        placed = placeImages(boxed.svg),
        resvg = read(placed.svg),
        own = [resvg.width, resvg.height];
      if (layers && boxed.layered && !least && stops(Resvg, placed.svg, ...own))
        resvg.free();
      else {
        const larger = withRoom(
          Resvg,
          resvg,
          placed.svg,
          width,
          boxed.pieced ? placeImages(boxed.measured).svg : null,
          least,
        );
        if (!larger) return { placed, resvg };
        resvg.free();
        const { right, bottom } = larger;
        if (!least || !stops(Resvg, larger.svg, right, bottom))
          return {
            placed,
            resvg: new Resvg(larger.svg, { ...NO_FONTS, crop: larger.crop }),
          };
      }
      return null;
    };
    for (const least of far ? [0, 1, 2, 3] : [0]) {
      const drawing = drawnAs(true, least);
      if (drawing) return drawing;
    }
    return drawnAs(false, 0);
  };
  let drawing;
  try {
    drawing = ready(svg);
  } catch (e) {
    // a piece's layer is as large as what is in it where that has a clip in a clip (piecesBoxed)
    const joined =
      e instanceof TooFar && piecesBoxed(svg).pieced ? clipsJoined(svg) : svg;
    if (joined === svg) throw e;
    try {
      drawing = ready(joined, true);
    } catch (again) {
      throw again instanceof TooFar ? e : again;
    }
  }
  const { placed, resvg } = drawing;
  let stopped = false;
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
    let image;
    try {
      image = resvg.render();
    } catch {
      stopped = true;
      throw new Error(
        "toPng can't draw this SVG: resvg stopped at it, as it does at a clipped, masked or faded group that lies far outside the picture",
      );
    }
    try {
      return image.asPng();
    } finally {
      image.free();
    }
  } finally {
    if (!stopped) resvg.free(); // one that stopped can't be freed
  }
}
