// The drawings the draw snapshot pins: every layout of each example config, for three designs, each drawn for an item with
// every text field the layout reads (gen.reads). No file access,
// so the same code runs in Node, Bun, Deno and (bundled) in browsers: the caller passes the configs and the font files' bytes.

export const CONFIGS = [
  "indigo",
  "geometric",
  "records",
  "books",
  "socials",
  "concerts",
];
// sample text for the fields the examples read; a field not listed is given its own name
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
      const text = Object.fromEntries(
        Object.keys(gen.reads[layout].text).map((f) => [f, TEXT[f] ?? f]),
      );
      out[`${name}/${layout}`] = designs.map(
        (design) =>
          gen.draw({ id: "item", design, text }, layout, { size: [w, h] }).svg,
      );
    }
    if (name === "records")
      out["records/disc-framed"] = framed(createGenerator, config, designs[0]);
  }
  return out;
}

// a 16 × 12 PNG, blue with an orange square right of centre, as a data: URL
const IMAGE =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAYAAABr5z2BAAAAKklEQVR4nGPUyp/+n4ECQB8DThmfApKowOysGZAcNQAEiDIAHxg1gIEBAMwWKUEM+241AAAAAElFTkSuQmCC";

/**
 * One framed drawing (#172 I16): the records disc with its paper label showing a part of an image, the square, for one
 * design; placing the part reads the image's size from the data: URL's header.
 */
function framed(createGenerator, config, design) {
  const children = config.layouts.disc.children.map((c) => {
    if (c.colour !== "paper") return c;
    const { colour, ...label } = c;
    return { ...label, content: "label", child: { type: "solid", colour } };
  });
  const gen = createGenerator({
    ...config,
    layouts: {
      ...config.layouts,
      disc: { ...config.layouts.disc, children },
    },
  });
  const item = {
    id: "item",
    design,
    text: { title: TEXT.title, artist: TEXT.artist },
    content: { label: { src: IMAGE, show: [0.5, 0.1, 0.4, 0.5] } },
  };
  return [gen.draw(item, "disc", { size: config.sizes.disc }).svg];
}
