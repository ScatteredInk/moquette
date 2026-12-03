// The drawings the draw snapshot pins: every layout of each example config, for three designs, with text. No file access,
// so the same code runs in Node, Bun, Deno and (bundled) in browsers: the caller passes the configs and the font files' bytes.

export const CONFIGS = [
  "indigo",
  "geometric",
  "records",
  "books",
  "socials",
  "concerts",
];
// one set of text fields covers every example's text nodes
export const TEXT = {
  title: "Second Shift",
  artist: "Clarice Odom",
  author: "Edwin Saar",
  site: "Problems",
  initial: "P",
  hall: "Wrenfield Hall",
  series: "String quartets",
  performer: "Aldous Quartet",
  date: "Thursday 14 January, 7.30 pm",
  w1c: "Joseph Haydn",
  w1t: "String Quartet in D major",
};

/** the font files a config names, relative to examples/ */
export const fontPaths = (config) =>
  Object.values(config.fonts || {}).map((f) =>
    typeof f === "string" ? f : f.path,
  );

/**
 * name/layout → the SVGs of that layout drawn for three designs, at the config's sizes (or 400 × 300).
 * configs: name → the parsed JSON; fonts: path relative to examples/ → the file's bytes.
 */
export function drawings({ createGenerator, loadFont }, configs, fonts) {
  const out = {};
  for (const name of CONFIGS) {
    const config = structuredClone(configs[name]);
    for (const [k, f] of Object.entries(config.fonts || {})) {
      config.fonts[k] = loadFont(
        fonts[typeof f === "string" ? f : f.path],
        typeof f === "string" ? {} : { variation: f.variation },
      );
    }
    const gen = createGenerator(config);
    const designs = gen
      .compose([{ id: "first" }, { id: "second" }, { id: "third" }])
      .collection.map((item) => item.design);
    for (const layout of Object.keys(config.layouts)) {
      const [w, h] = config.sizes?.[layout] || [400, 300];
      out[`${name}/${layout}`] = designs.map(
        (d) =>
          gen.draw({ id: "item", design: d }, layout, {
            size: [w, h],
            text: TEXT,
            params: { photo: false },
          }).svg,
      );
    }
  }
  return out;
}
