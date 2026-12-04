// The use cases shown on the home page and the examples pages: the items, and how each set is drawn.
import { readFileSync } from "node:fs";
import { loadExample, fluid, lib, designsOf } from "./render.js";
import { letterPath } from "./wordmark.js";

// the four releases shown: a collection (examples/records.collection.json), each item with its text and its design, chosen
// from a longer run of the series
export const RECORDS = lib.parseCollection(
  readFileSync(
    new URL("../../examples/records.collection.json", import.meta.url),
    "utf8",
  ),
);
// the four books shown, with their stored designs; each design leaves out the print slot, which draw fills from its seed
const book = (base, ink, primary, seed) => ({
  base,
  accents: [ink],
  patterns: { primary },
  seed,
});
export const BOOKS = [
  ["Feedback Hoops", "Edwin Saar", book("black", "federal", "rays", 650538)],
  ["Many Hands", "Hanna Kroll", book("red", "blue", "squares", 815629)],
  [
    "How Ideas Spread",
    "Mila Ferrante",
    book("burgundy", "teal", "targets", 396148),
  ],
  [
    "Open Standards",
    "Lena Moravec",
    book("federal", "orange", "moire", 348652),
  ],
];
// the four posts shown, with their stored designs; three carry a photo (Unsplash), shown in duotone
const post = (base, accents, primary, seed) => ({
  base,
  accents,
  patterns: { primary, photo: "blank", mark: "badge" },
  seed,
});
export const POSTS = [
  [
    "A night shift with the route setters",
    "xpkVVBbVk9U",
    post("blue", ["tangerine", "cyan", "white"], "route", 563004),
  ],
  [
    "Ten problems that taught me to read a wall",
    "XSEazbZB0WY",
    post("cyan", ["pink", "white", "night"], "macro", 601889),
  ],
  [
    "What chalk actually does to your skin",
    "ZHsG61qr5ak",
    post("violet", ["pink", "lime", "night"], "volumes", 376057),
  ],
  [
    "Should the grades go on the wall at all?",
    null,
    post("green", ["violet", "stone", "lime"], "route", 78977),
  ],
];
// the four concerts shown, with their stored designs, from the hall's season; each concert's text fills all of its pieces
const concert = (
  performer,
  series,
  photo,
  [day, dayNum, month, time],
  players,
  works,
  times,
  [row, seat, price],
  [base, stock, primary, window, seed],
) => ({
  performer,
  series,
  photo,
  day,
  dayNum,
  month,
  time,
  players,
  works,
  times,
  row,
  seat,
  price,
  design: {
    base,
    accents: [stock],
    patterns: { primary, perf: "perf", photo: "plate" },
    windows: { window },
    seed,
  },
});
export const HALL = "Wrenfield Hall";
export const CONCERTS = [
  concert(
    "Aldous Quartet",
    "String quartets",
    "AAnoZVR6vm8",
    ["Thursday", "14", "January", "7.30 pm"],
    "Ines Marlow violin, Pieter Haas violin, Joan Arkwright viola, Samuel Teo cello",
    [
      [
        "Joseph Haydn",
        "1732–1809",
        "String Quartet in D major, Op. 76 No. 5",
        "Allegretto – Largo. Cantabile e mesto – Menuetto. Allegro – Finale. Presto",
      ],
      [
        "Béla Bartók",
        "1881–1945",
        "String Quartet No. 4, Sz. 91",
        "Allegro – Prestissimo, con sordino – Non troppo lento – Allegretto pizzicato – Allegro molto",
      ],
      [
        "Franz Schubert",
        "1797–1828",
        "String Quartet in G major, D. 887",
        "Allegro molto moderato – Andante un poco moto – Scherzo. Allegro vivace – Allegro assai",
      ],
    ],
    ["7.30 pm", "8.25 pm", "8.45 pm", "9.35 pm"],
    ["F", "12", "£24"],
    ["oxblood", "heather", "modes", "square", 743260],
  ),
  concert(
    "Harrow Trio",
    "Piano trios",
    "tU8OJ5pdCUQ",
    ["Thursday", "11", "March", "7.30 pm"],
    "Lise Andrade violin, Felix Narbonne cello, Ruth Ellery piano",
    [
      [
        "Joseph Haydn",
        "1732–1809",
        "Piano Trio in G major, Hob. XV:25",
        "Andante – Poco adagio, cantabile – Rondo all’Ongarese. Presto",
      ],
      [
        "Dmitri Shostakovich",
        "1906–1975",
        "Piano Trio No. 2 in E minor, Op. 67",
        "Andante – Allegro con brio – Largo – Allegretto",
      ],
      [
        "Ludwig van Beethoven",
        "1770–1827",
        "Piano Trio in B flat major, Op. 97, Archduke",
        "Allegro moderato – Scherzo. Allegro – Andante cantabile ma però con moto – Allegro moderato",
      ],
    ],
    ["7.30 pm", "8.20 pm", "8.40 pm", "9.25 pm"],
    ["H", "14", "£22"],
    ["aubergine", "sky", "phrases", "circle", 361862],
  ),
  concert(
    "Mira Castell",
    "Piano",
    "aDOBzWkFI4E",
    ["Saturday", "23", "January", "7.30 pm"],
    "Mira Castell piano",
    [
      [
        "Johann Sebastian Bach",
        "1685–1750",
        "Partita No. 6 in E minor, BWV 830",
        "Toccata – Allemanda – Corrente – Air – Sarabande – Tempo di Gavotta – Gigue",
      ],
      [
        "Leoš Janáček",
        "1854–1928",
        "In the Mists",
        "Andante – Molto adagio – Andantino – Presto",
      ],
      [
        "Robert Schumann",
        "1810–1856",
        "Kreisleriana, Op. 16",
        "Eight fantasies",
      ],
    ],
    ["7.30 pm", "8.15 pm", "8.35 pm", "9.10 pm"],
    ["C", "7", "£28"],
    ["prussian", "mint", "metre", "circle", 116267],
  ),
  concert(
    "Ilse Brandt and Oren Lask",
    "Cello and piano",
    "rfVkYXHoGEo",
    ["Tuesday", "13", "April", "7.30 pm"],
    "Ilse Brandt cello, Oren Lask piano",
    [
      [
        "Claude Debussy",
        "1862–1918",
        "Cello Sonata in D minor",
        "Prologue – Sérénade – Finale",
      ],
      [
        "Benjamin Britten",
        "1913–1976",
        "Cello Sonata in C major, Op. 65",
        "Dialogo – Scherzo-pizzicato – Elegia – Marcia – Moto perpetuo",
      ],
      [
        "Johannes Brahms",
        "1833–1897",
        "Cello Sonata No. 1 in E minor, Op. 38",
        "Allegro non troppo – Allegretto quasi menuetto – Allegro",
      ],
    ],
    ["7.30 pm", "8.05 pm", "8.25 pm", "8.55 pm"],
    ["D", "9", "£20"],
    ["umber", "shell", "metre", "tall", 602709],
  ),
];
/** the text fields of one concert's pieces: two works before the interval, one or two after it */
function concertText(c) {
  const surname = (name) => name.split(" ").pop();
  const duo = c.performer.includes(" and ")
    ? [
        c.performer.replace(/ and .*/, " and"),
        c.performer.replace(/.* and /, ""),
      ]
    : null;
  const before = c.works
      .slice(0, 2)
      .map((w) => surname(w[0]))
      .join(", "),
    after = c.works
      .slice(2)
      .map((w) => surname(w[0]))
      .join(", ");
  const text = {
    hall: HALL,
    series: c.series,
    performer: c.performer,
    players: c.players,
    composers: [...new Set(c.works.map((w) => surname(w[0])))].join(", "),
    date: `${c.day} ${c.dayNum} ${c.month}, ${c.time}`,
    dateShort: `${c.day.slice(0, 3)} ${c.dayNum} ${c.month.slice(0, 3)}`,
    when: `${c.day} ${c.dayNum} ${c.month}, ${c.time.replace(" pm", "")} to about ${c.times[3]}`,
    day: c.day,
    dayNum: c.dayNum,
    month: c.month,
    time: c.time,
    dateOnly: `${c.day} ${c.dayNum} ${c.month}`,
    // on the handout a single name sits on the lower of its two lines; on the screen, on the upper
    name1: duo ? duo[0] : "",
    name2: duo ? duo[1] : c.performer,
    duo1: duo ? duo[0] : c.performer,
    duo2: duo ? duo[1] : "",
    interval: "Interval of twenty minutes",
    tonight: "This evening",
    area: "Stalls",
    row: c.row,
    seat: c.seat,
    price: c.price,
    areaLabel: "Area",
    rowLabel: "Row",
    seatLabel: "Seat",
    priceLabel: "Price",
  };
  c.works.forEach(([composer, dates, title, movements], i) => {
    Object.assign(text, {
      [`w${i + 1}c`]: composer,
      [`w${i + 1}d`]: dates,
      [`w${i + 1}t`]: title,
      [`w${i + 1}m`]: movements,
    });
  });
  [
    [c.times[0], before],
    [c.times[1], "Interval"],
    [c.times[2], after],
    [c.times[3], "Ends"],
  ].forEach(([at, part], i) => {
    Object.assign(text, { [`at${i}`]: at, [`part${i}`]: part });
  });
  return text;
}
export const SITE = "Problems";
const BASE = process.env.DOCS_BASE || "/moquette/";

let n = 0;
const id = (p) => `${p}${(n++).toString(36)}`;
/** the designs of items given as [id, design]: compose checks each design and returns it as it is */
const stored = (gen, items) =>
  gen
    .compose(items.map(([id, design]) => ({ id, design })))
    .collection.map((item) => item.design);

/** each record: its sleeve and its disc, drawn from one design */
export function records(collection = RECORDS) {
  const config = loadExample("records"),
    gen = lib.createGenerator(config);
  return gen.compose(collection).collection.map((item) => ({
    title: item.text.title,
    design: item.design,
    sleeve: fluid(gen.draw(item, "sleeve", { id: id("rs") }).svg),
    disc: fluid(gen.draw(item, "disc", { id: id("rd") }).svg),
  }));
}
/** each book: its cover and its spine */
export function books() {
  const config = loadExample("books"),
    gen = lib.createGenerator(config);
  return stored(
    gen,
    BOOKS.map(([title, , design]) => [title, design]),
  ).map((design, i) => {
    const item = {
      id: BOOKS[i][0],
      text: { title: BOOKS[i][0], author: BOOKS[i][1] },
      design,
    };
    return {
      title: item.text.title,
      design,
      cover: fluid(gen.draw(item, "cover", { id: id("bc"), minCell: 6 }).svg),
      spine: fluid(gen.draw(item, "spine", { id: id("bs"), minCell: 6 }).svg),
    };
  });
}
/** each post in the four formats a publisher needs, from one design; and the site's mark */
export const FORMATS = ["card", "square", "story", "banner"];
export function posts() {
  const config = loadExample("socials"),
    gen = lib.createGenerator(config);
  return stored(
    gen,
    POSTS.map(([title, , design]) => [title, design]),
  ).map((design, i) => {
    const [title, photo] = POSTS[i];
    const item = {
      id: title,
      text: { title, site: SITE },
      content: photo ? { photo: `${BASE}photos/${photo}.jpg` } : {},
      params: { photo: !!photo },
      design,
    };
    return {
      title,
      design,
      ...Object.fromEntries(
        FORMATS.map((f) => [
          f,
          fluid(gen.draw(item, f, { id: id(`p${f[0]}`) }).svg),
        ]),
      ),
    };
  });
}
/** the site's mark */
export function mark() {
  const config = loadExample("socials"),
    gen = lib.createGenerator(config);
  const design = {
    base: "blue",
    accents: ["pink", "lime", "night"],
    patterns: { primary: "route", photo: "blank", mark: "badge" },
    seed: 1,
  };
  const item = { id: "mark", text: { initial: SITE[0] }, design };
  return fluid(gen.draw(item, "mark", { id: id("pm") }).svg);
}

/** each concert's pieces, all drawn from the concert's design: the poster, the programme handout, the ticket, the listing tile
 * and the foyer screen (or the pieces named) */
export const PIECES = ["poster", "handout", "ticket", "tile", "screen"];
export function concerts(pieces = PIECES) {
  const config = loadExample("concerts"),
    gen = lib.createGenerator(config);
  return stored(
    gen,
    CONCERTS.map((c) => [c.performer, c.design]),
  ).map((design, i) => {
    const c = CONCERTS[i],
      four = c.works.length === 4;
    const item = {
      id: c.performer,
      text: concertText(c),
      content: { photo: `${BASE}photos/${c.photo}.jpg` },
      params: { three: !four, four },
      design,
    };
    return {
      title: c.performer,
      design,
      ...Object.fromEntries(
        pieces.map((p) => [
          p,
          fluid(gen.draw(item, p, { id: id(`c${p[0]}`) }).svg),
        ]),
      ),
    };
  });
}

/**
 * How it works, followed through one record: the look's parts, the layouts before any design is drawn into them, and
 * one release's design drawn into each layout
 */
export function howItWorks(pick = "For Auntie Lorna") {
  const config = loadExample("records"),
    gen = lib.createGenerator(config);
  const { design: saved, text } = RECORDS.find((r) => r.text.title === pick),
    { title } = text;
  const design = gen.check(saved);
  // the look: its colours, its font and its patterns, each pattern drawn in this release's colours
  const colours = Object.entries(config.palette.colours).map(([name, hex]) => ({
    name,
    hex,
  }));
  const swatchGen = lib.createGenerator({
    ...config,
    layouts: Object.fromEntries(
      Object.keys(config.slots).map((s) => [s, lib.fill(s)]),
    ),
    sizes: Object.fromEntries(
      Object.keys(config.slots).map((s) => [s, [160, 160]]),
    ),
  });
  const patterns = Object.entries(config.slots).flatMap(([slot, names]) =>
    names.map((name) => ({
      name,
      svg: fluid(
        swatchGen.draw(
          {
            id: name,
            design: {
              ...design,
              layouts: undefined,
              patterns: { ...design.patterns, [slot]: name },
            },
          },
          slot,
          { id: id("hp") },
        ).svg,
      ),
    })),
  );
  const fontGen = lib.createGenerator({
    ...config,
    layouts: {
      specimen: lib.text({
        field: "t",
        font: "anton",
        size: 0.62,
        lines: 1,
        colour: "ink",
        valign: "middle",
      }),
    },
    sizes: { specimen: [300, 90] },
  });
  const specimen = {
    id: "specimen",
    text: { t: "Aa Bb Cc 123" },
    design: { ...design, layouts: undefined },
  };
  const font = fluid(fontGen.draw(specimen, "specimen", { id: id("hf") }).svg);
  const label = (field, size) =>
    lib.text({
      field,
      font: "anton",
      size,
      lines: 1,
      align: "centre",
      valign: "top",
      pad: 0.07,
      colour: "label",
    });
  // the layouts with nothing drawn in them: each slot a tint carrying its name, the text set as placeholders
  const blank = (node) => {
    if (Array.isArray(node)) return node.map(blank);
    if (!node || typeof node !== "object") return node;
    if (node.type === "fill")
      return lib.over(
        lib.solid("slot"),
        label(node.slot, node.slot === "secondary" ? 0.1 : 0.045),
      ); // secondary's band is 0.4 of the height
    // a cutout holding a pattern: the shape in the slot's tint, its name in the box the shape sits in (cutouts are square-centred)
    if (node.type === "cutout" && node.child?.type === "fill") {
      const { child, ...shape } = node,
        d = shape.size ?? 0.6;
      return lib.over(
        { ...shape, colour: "slot", stroke: "edge", strokeWidth: 1.5 },
        lib.box(
          { at: [(1 - d) / 2, (1 - d) / 2], size: [d, d] },
          label(child.slot, (0.045 / d) * 0.6),
        ),
      );
    }
    return Object.fromEntries(
      Object.entries(node).map(([k, v]) => [k, blank(v)]),
    );
  };
  const greys = {
    g1: "#e6e1d6",
    g2: "#d8d2c4",
    g3: "#cbc4b4",
    g4: "#bdb5a3",
    g5: "#a39d90",
    g6: "#8f887b",
  };
  const blankGen = lib.createGenerator({
    ...config,
    palette: {
      colours: greys,
      ink: "#8f887b",
      fixed: {
        vinyl: "#c9c2b2",
        groove: "#c9c2b2",
        paper: "#ece8de",
        slot: "#ddd7ca",
        label: "#8f887b",
        edge: "#a39d90",
      },
    },
    layouts: blank(config.layouts),
  });
  // a stored design in the greys, with the release's sleeve alternative
  const plain = {
    base: "g1",
    accents: ["g2", "g3", "g4"],
    patterns: {},
    layouts: design.layouts,
    seed: 113365,
  };
  const slotText = Object.fromEntries(
    Object.keys(config.slots).map((s) => [s, s]),
  );
  const draw = (g, item, layout) =>
    fluid(g.draw(item, layout, { id: id("hb") }).svg);
  const layouts = ["sleeve", "disc"];
  return {
    title,
    colours,
    patterns,
    font,
    blank: layouts.map((l) => ({
      layout: l,
      svg: draw(
        blankGen,
        {
          id: "blank",
          text: { ...slotText, title: "title", artist: "artist" },
          design: plain,
        },
        l,
      ),
    })),
    drawn: layouts.map((l) => ({
      layout: l,
      svg: draw(gen, { id: title, text, design }, l),
    })),
  };
}

// labels set as outlines, with the baseline at y and x at the left, centre or right
const labeller = (font) => {
  const nest = (svg, x, y, w, h) =>
    svg.replace(
      /^<svg /,
      `<svg x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${+w.toFixed(2)}" height="${+h.toFixed(2)}" `,
    );
  const fsFor = (cap) => (cap * font.unitsPerEm) / font.capHeight;
  return (t, x, y, { cap = 12, colour = "#3c3c43", align = "left" } = {}) => {
    const gen = lib.createGenerator({
      palette: {
        colours: {
          a: "#111111",
          b: "#222222",
          c: "#eeeeee",
          d: "#dddddd",
          e: "#777777",
          f: "#999999",
        },
        ink: colour,
      },
      patterns: ["dots"],
      fonts: { f: font },
      layouts: {
        l: lib.text({
          field: "t",
          font: "f",
          size: 1 / 3,
          lines: 1,
          align: "centre",
          valign: "middle",
          colour: "ink",
          fit: "none",
        }),
      },
    });
    const [d] = designsOf(gen, ["label"]);
    const w = font.layout(t, fsFor(cap)).advance + 2 * cap,
      h = 3 * cap;
    const left =
      align === "left" ? x - cap : align === "right" ? x - w + cap : x - w / 2;
    return nest(
      fluid(
        gen.draw(
          { id: "label", text: { t }, sizes: { l: [w, h] }, design: d },
          "l",
          { id: id("gl") },
        ).svg,
      ),
      left,
      y - 2 * cap,
      w,
      h,
    );
  };
};
// the labels' font: Hanken Grotesk at weight 560
const hanken560 = () =>
  lib.loadFont(
    readFileSync(
      new URL("../../examples/fonts/HankenGrotesk.ttf", import.meta.url),
    ),
    { variation: { wght: 560 } },
  );

/**
 * The generator as a flow: two cards stand for the JSON going in (the look and its layouts: colours, font, a layout, a
 * pattern; and the list of items), lines run into a dark block marked with the moquette M, and the series' sleeves come out as a grid.
 * The diagram without its output, and each record of the output as a sleeve and as a disc, with its place in the
 * diagram, for the page to lay over it. The sleeves, the discs, the pattern chip and the labels are drawn by the library.
 */
export function generatorDiagram({ tall = false } = {}) {
  const C = {
    ground: "#f4f1ea",
    soft: "#e9e5da",
    div: "#d9d4c7",
    ink: "#3c3c43",
    muted: "#8f887b",
    muted2: "#a39d90",
  };
  // wide: inputs left, generator, sleeves right; tall (for phones): inputs side by side above, generator, sleeves below
  const W = tall ? 380 : 640,
    H = tall ? 664 : 300,
    r1 = (v) => +v.toFixed(2);
  const nest = (svg, x, y, w, h) =>
    svg.replace(
      /^<svg /,
      `<svg x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" `,
    );
  const config = loadExample("records");
  const label = labeller(hanken560());
  const anton = labeller(config.fonts.anton);
  const colours = config.palette.colours,
    pal = ["burnt", "mustard", "teal", "plum", "denim", "pink"].map(
      (n) => colours[n],
    );
  const card = (x, y, w, h) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${C.soft}"/>`;
  const line = (d) =>
    `<path d="${d}" fill="none" stroke="${C.muted2}" stroke-width="1.5" stroke-linecap="round"/>`;
  let s = "";
  // the look and its layouts: some of its colours, its font, a layout's frame and slots, one of its patterns
  const lx = tall ? 10 : 20,
    ly = 34,
    lw = 176,
    lh = 104;
  s += card(lx, ly, lw, lh);
  pal.forEach((c, i) => {
    s += `<circle cx="${lx + 22 + i * 21}" cy="${ly + 24}" r="7.5" fill="${c}"/>`;
  });
  s += anton("Aa", lx + 16, ly + 78, { cap: 30 });
  const fx = lx + 70,
    fy = ly + 46;
  s += `<rect x="${fx}" y="${fy}" width="36" height="36" fill="none" stroke="${C.muted}" stroke-width="1.5"/><path d="M${fx + 22} ${fy}V${fy + 36}" stroke="${C.muted}" stroke-width="1.5"/><circle cx="${fx + 11}" cy="${fy + 18}" r="6" fill="none" stroke="${C.muted}" stroke-width="1.5"/>`;
  const chipGen = lib.createGenerator({
    ...config,
    layouts: { chip: lib.fill("primary") },
    sizes: { chip: [72, 72] },
  });
  const chipPin = RECORDS[1].design;
  const chip = chipGen.check({
    base: chipPin.base,
    accents: chipPin.accents,
    patterns: { primary: chipPin.patterns.primary },
    seed: chipPin.seed ?? chipPin.variant, // the collection holds designs saved by 0.1, with variant
  });
  s += nest(
    fluid(
      chipGen.draw({ id: "chip", design: chip }, "chip", { id: id("gc") }).svg,
    ),
    lx + 120,
    fy,
    36,
    36,
  );
  s += label("look and layouts", lx + 2, ly - 12, { cap: 13, colour: C.muted });
  // the items: four rows, each a title and a name
  const ix = tall ? 194 : 20,
    iy = tall ? 34 : 178,
    iw = 176,
    ih = tall ? 104 : 100;
  s += card(ix, iy, iw, ih);
  [
    [0.72, 0.44],
    [0.86, 0.5],
    [0.66, 0.62],
    [0.8, 0.4],
  ].forEach(([a, b], i) => {
    const y = iy + 18 + i * 20;
    s += `<rect x="${ix + 16}" y="${y}" width="${r1((iw - 32) * a * 0.62)}" height="6" rx="3" fill="${C.muted2}"/><rect x="${r1(ix + 22 + (iw - 32) * a * 0.62)}" y="${y}" width="${r1((iw - 32) * b * 0.5)}" height="6" rx="3" fill="${C.div}"/>`;
  });
  s += label("items", ix + 2, iy - 12, { cap: 13, colour: C.muted });
  // the generator
  const gs = 116,
    gx = tall ? (W - gs) / 2 : 272,
    gy = tall ? 196 : 98;
  if (tall) {
    s += line(
      `M${lx + lw / 2} ${ly + lh}C${lx + lw / 2} ${gy - 30} ${gx + gs / 2 - 10} ${gy - 40} ${gx + gs / 2 - 10} ${gy - 6}`,
    );
    s += line(
      `M${ix + iw / 2} ${iy + ih}C${ix + iw / 2} ${gy - 30} ${gx + gs / 2 + 10} ${gy - 40} ${gx + gs / 2 + 10} ${gy - 6}`,
    );
  } else {
    s += line(
      `M${lx + lw} ${ly + lh / 2}C${gx - 30} ${ly + lh / 2} ${gx - 46} ${gy + gs / 2 - 10} ${gx - 6} ${gy + gs / 2 - 10}`,
    );
    s += line(
      `M${ix + iw} ${iy + ih / 2}C${gx - 30} ${iy + ih / 2} ${gx - 46} ${gy + gs / 2 + 10} ${gx - 6} ${gy + gs / 2 + 10}`,
    );
  }
  s += `<rect x="${gx}" y="${gy}" width="${gs}" height="${gs}" rx="14" fill="${C.ink}"/>`;
  // the site's mark inside: the moquette M, in the label's colour
  s += letterPath("M", gx + gs / 2 - 15, gy + 28, 6, C.ground);
  s += label("moquette", gx + gs / 2, gy + gs - 22, {
    cap: 13,
    colour: C.ground,
    align: "centre",
  });
  // the sleeves
  const size = tall ? 140 : 84,
    gap = 10,
    sx = tall ? (W - 2 * size - gap) / 2 : 446,
    sy = tall ? gy + gs + 48 : (H - 2 * size - gap) / 2;
  s += tall
    ? line(`M${W / 2} ${gy + gs + 6}V${sy - 14}`) +
      line(`M${W / 2 - 5} ${sy - 20}l5 6l5 -6`)
    : line(`M${gx + gs + 6} ${gy + gs / 2}H${sx - 14}`) +
      line(`M${sx - 20} ${gy + gs / 2 - 5}l6 5l-6 5`);
  // the output, for laying over the rest: each record as a sleeve and as a disc (the same design), with its place and
  // size as percentages of the diagram, so the page can turn each one over
  const pc = (v, of) => `${r1((v / of) * 100)}%`;
  const face = (body) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img">${body}</svg>`;
  const output = records().map((r, i) => {
    const x = sx + (i % 2) * (size + gap),
      y = sy + Math.floor(i / 2) * (size + gap);
    return {
      title: r.title,
      left: pc(x, W),
      top: pc(y, H),
      width: pc(size, W),
      height: pc(size, H),
      sleeve: face(
        `${nest(r.sleeve, 0, 0, size, size)}<rect x="0.5" y="0.5" width="${size - 1}" height="${size - 1}" fill="none" stroke="${C.div}"/>`,
      ),
      disc: face(nest(r.disc, 0, 0, size, size)),
    };
  });
  return {
    frame: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="moquette: a look and its items in, the series drawn out">${s}</svg>`,
    records: output,
  };
}

/** The design of one release, drawn as its sleeve and disc with what it chose pointed out: colours, and the pattern in each slot */
export function annotatedDesign(pick = "For Auntie Lorna") {
  const config = loadExample("records"),
    gen = lib.createGenerator(config);
  const { design: saved, text } = RECORDS.find((r) => r.text.title === pick);
  const design = gen.check(saved);
  const hex = (name) => config.palette.colours[name];
  const INK = "#3c3a36",
    LINE = "#8f887b",
    GROUND = "#f4f1ea";
  const hanken = lib.loadFont(
    readFileSync(
      new URL("../../examples/fonts/HankenGrotesk.ttf", import.meta.url),
    ),
    { variation: { wght: 500 } },
  );
  const labels = lib.createGenerator({
    palette: {
      colours: {
        a: "#111111",
        b: "#222222",
        c: "#eeeeee",
        d: "#dddddd",
        e: "#777777",
        f: "#999999",
      },
      ink: INK,
    },
    patterns: ["dots"],
    fonts: { f: hanken },
    layouts: Object.fromEntries(
      ["left", "right", "centre"].map((align) => [
        align,
        lib.text({
          field: "t",
          font: "f",
          size: 0.6,
          lines: 1,
          align,
          valign: "middle",
          colour: "ink",
          fit: "none",
        }),
      ]),
    ),
  });
  const [ld] = designsOf(labels, ["label"]);
  const nest = (svg, x, y, w, h) =>
    svg.replace(/^<svg /, `<svg x="${x}" y="${y}" width="${w}" height="${h}" `);
  // a label whose anchor is its left, right or centre edge at (x, y)
  const label = (t, x, y, align = "left", w = 220, h = 26) =>
    nest(
      fluid(
        labels.draw(
          { id: "label", text: { t }, sizes: { [align]: [w, h] }, design: ld },
          align,
          { id: id("al") },
        ).svg,
      ),
      align === "left" ? x : align === "right" ? x - w : x - w / 2,
      y - h / 2,
      w,
      h,
    );
  const chip = (c, x, y) =>
    `<rect x="${x}" y="${y - 8}" width="16" height="16" fill="${c}"/>`;
  const lead = (pts, [tx, ty]) => {
    const d = `M${pts.map((p) => p.join(" ")).join("L")}`;
    return `<path d="${d}" fill="none" stroke="${GROUND}" stroke-width="4" stroke-opacity=".7"/><path d="${d}" fill="none" stroke="${INK}" stroke-width="1.25"/><circle cx="${tx}" cy="${ty}" r="4.5" fill="${GROUND}" stroke="${INK}" stroke-width="1.5"/>`;
  };
  // a bracket along one side of a region, with its label beyond it
  const bracket = (x0, x1, y, dir, t) =>
    `<path d="M${x0} ${y - 8 * dir}V${y}H${x1}V${y - 8 * dir}" fill="none" stroke="${LINE}" stroke-width="1.5"/>${label(t, (x0 + x1) / 2, y + 18 * dir, "centre", 260)}`;
  const S = 360,
    sx = 272,
    sy = 70,
    dx = sx + S + 60,
    dy = sy,
    W = dx + S + 230,
    H = sy + S + 70;
  // the record, drawn at S × S in place of the look's size
  const item = {
    id: pick,
    text,
    sizes: { sleeve: [S, S], disc: [S, S] },
    design,
  };
  let s =
    nest(fluid(gen.draw(item, "sleeve", { id: id("as") }).svg), sx, sy, S, S) +
    nest(fluid(gen.draw(item, "disc", { id: id("ad") }).svg), dx, dy, S, S);
  // the colours, from the left: each name with its chip, led to a place on the sleeve that shows it (points sampled from the drawing)
  const at = (x, y) => [sx + x, sy + y];
  const rows = [
    ["base", design.base, at(90, 75)],
    ["accent a", design.accents[0], at(45, 135)],
    ["accent b", design.accents[1], at(75, 195)],
    ["accent c", design.accents[2], at(165, 255)],
  ];
  for (const [role, name, target] of rows) {
    const y = target[1],
      x = 20;
    s +=
      chip(hex(name), x, y) + label(`${role}: ${name}`, x + 26, y, "left", 200);
    s += lead([[sx - 14, y], target], target);
  }
  // the slots
  s += bracket(
    sx,
    sx + S * 0.6 - 3,
    sy + S + 14,
    1,
    `primary: ${design.patterns.primary}`,
  );
  s += bracket(
    sx + S * 0.6 + 3,
    sx + S,
    sy - 14,
    -1,
    `secondary: ${design.patterns.secondary}`,
  );
  s += bracket(sx + S * 0.6 + 3, sx + S, sy + S + 14, 1, "text: title, artist");
  const grooves = [dx + 300, dy + 70],
    centre = [dx + S / 2 + 58, dy + S / 2 + 18];
  s +=
    lead(
      [[dx + S + 24, dy + 40], [grooves[0] + 30, dy + 40], grooves],
      grooves,
    ) + label("grooves", dx + S + 32, dy + 40, "left", 200);
  s +=
    lead(
      [
        [dx + S + 24, dy + S - 60],
        [centre[0] + 40, dy + S - 60],
        [centre[0] + 40, centre[1]],
        centre,
      ],
      centre,
    ) +
    label(
      `primary: ${design.patterns.primary}`,
      dx + S + 32,
      dy + S - 60,
      "left",
      200,
    );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img">${s}</svg>`;
}

/**
 * A series as a designer's wireframe sketch, with no design in it: a row of records, each a square sleeve with its disc
 * half out, the title and the artist scribbled on the sleeve. The last two are dashed and fainter: the records not made
 * yet. The wobble comes from a seeded stream, so every build draws the same.
 */
export function seriesDiagram({ tall = false } = {}) {
  const C = { paper: "#fbf9f4", pen: "#7a7468" };
  const R = lib.rng(lib.hash(tall ? "series-tall" : "series"));
  const j = (a) => (R() * 2 - 1) * a,
    r1 = (v) => +v.toFixed(1);
  const pen = (d, dashed) =>
    `<path d="${d}" fill="none" stroke="${C.pen}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"${dashed ? ' stroke-dasharray="5 4"' : ""}/>`;
  // a hand-drawn line: it starts and ends a little off, runs past its ends, and bends gently along the way
  const stroke = (x1, y1, x2, y2, { wob = 1.6, over = 3 } = {}) => {
    const dx = x2 - x1,
      dy = y2 - y1,
      len = Math.hypot(dx, dy) || 1,
      ux = dx / len,
      uy = dy / len;
    const a = [x1 - ux * R() * over + j(0.8), y1 - uy * R() * over + j(0.8)],
      b = [x2 + ux * R() * over + j(0.8), y2 + uy * R() * over + j(0.8)];
    const n = Math.max(1, Math.round(len / 34)),
      pts = [a];
    for (let i = 1; i < n; i++) {
      const t = i / n;
      pts.push([
        a[0] + (b[0] - a[0]) * t - uy * j(wob),
        a[1] + (b[1] - a[1]) * t + ux * j(wob),
      ]);
    }
    pts.push(b);
    // through the points by quadratic segments, each bowed slightly to one side
    let d = `M${r1(a[0])} ${r1(a[1])}`;
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]],
        bow = j(wob * 1.2);
      d += `Q${r1((p[0] + q[0]) / 2 - uy * bow)} ${r1((p[1] + q[1]) / 2 + ux * bow)} ${r1(q[0])} ${r1(q[1])}`;
    }
    return d;
  };
  // a hand-drawn circle: the radius swells and narrows a little in a few slow waves, and the line closes where it began
  const circle = (cx, cy, r, wob = 1.4) => {
    const n = Math.max(10, Math.round(r / 5)),
      waves = [1, 2, 3].map((f) => [f, j(wob), R() * Math.PI * 2]);
    const pts = [];
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2,
        dr = waves.reduce(
          (sum, [f, a, ph]) => sum + a * Math.sin(f * t + ph),
          0,
        );
      pts.push([cx + Math.cos(t) * (r + dr), cy + Math.sin(t) * (r + dr)]);
    }
    // a closed curve through the midpoints, each point a control
    const mid = (p, q) => `${r1((p[0] + q[0]) / 2)} ${r1((p[1] + q[1]) / 2)}`;
    let d = `M${mid(pts[n - 1], pts[0])}`;
    for (let k = 0; k < n; k++)
      d += `Q${r1(pts[k][0])} ${r1(pts[k][1])} ${mid(pts[k], pts[(k + 1) % n])}`;
    return `${d}Z`;
  };
  // a scribble standing for a line of text: a loose run of loops that drifts along its baseline
  const scribble = (x, y, w, h) => {
    let d = `M${r1(x + j(1))} ${r1(y + j(1))}`,
      cx = x;
    const step = h * 0.9;
    while (cx + step < x + w) {
      const nx = cx + step * (0.8 + R() * 0.4);
      d += `Q${r1((cx + nx) / 2 + j(1))} ${r1(y - h * (0.7 + R() * 0.5))} ${r1(nx)} ${r1(y + j(h * 0.25))}`;
      cx = nx;
    }
    return d;
  };
  // one record: the disc half out to the right, behind the sleeve; the sleeve, with the title and the artist scribbled
  const record = (x, y, s, planned) => {
    const r = s * 0.45,
      cx = x + s + r * 0.3,
      cy = y + s / 2;
    let disc = circle(cx, cy, r, 1.4);
    disc += circle(cx, cy, r * 0.36, 0.8);
    disc += circle(cx, cy, s * 0.025, 0.3);
    const sleeve = [
      stroke(x, y, x + s, y, { over: 4 }),
      stroke(x + s, y, x + s, y + s, { over: 4 }),
      stroke(x + s, y + s, x, y + s, { over: 4 }),
      stroke(x, y + s, x, y, { over: 4 }),
    ].join("");
    const m = s * 0.12;
    // the scribbles stay solid on the planned records: dashes would break them up
    const text =
      scribble(x + m, y + s * 0.66, s * 0.62, s * 0.06) +
      scribble(x + m, y + s * 0.76, s * 0.44, s * 0.06) +
      scribble(x + m, y + s * 0.87, s * 0.5, s * 0.04);
    const body = `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r - 3)}" fill="${C.paper}"/>${pen(disc, planned)}<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${C.paper}"/>${pen(sleeve, planned)}${pen(text)}`;
    return planned ? `<g opacity="${planned}">${body}</g>` : body;
  };
  // wide: four records in a row; tall (for phones): two rows of two. The last two are planned.
  const s = tall ? 108 : 91,
    foot = s * 1.585,
    gap = s * 0.14,
    across = tall ? 2 : 4,
    W = tall ? 380 : 640,
    H = tall ? 2 * s + 3 * gap + 20 : s + 2 * gap + 10,
    x0 = (W - across * foot - (across - 1) * gap) / 2;
  let out = "";
  [0, 0, 0.6, 0.38].forEach((planned, i) => {
    const col = i % across,
      row = Math.floor(i / across);
    out += record(
      r1(x0 + col * (foot + gap)),
      r1(gap + 5 + row * (s + 2 * gap)),
      s,
      planned,
    );
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="A series of records sketched as wireframes; the last two, not made yet, in dashed lines">${out}</svg>`;
}

/**
 * A collection after a release is added partway down: the items' sleeves in the series' order, drawn by the library, each
 * with its title and artist below, the new item on a lighter band marked "new". Wide, one row; tall (for phones), rows of
 * three. The collection is composed by the library from the stored one with a draft inserted, and every other item's
 * design is checked to be its stored design.
 */
export function changesDiagram({ tall = false } = {}) {
  const C = {
    ground: "#f4f1ea",
    div: "#d9d4c7",
    ink: "#3c3c43",
    muted: "#8f887b",
  };
  const config = loadExample("records"),
    gen = lib.createGenerator(config);
  const stored = gen.compose(RECORDS).collection;
  const draft = {
    id: "routemaster",
    text: { title: "Routemaster", artist: "Ken Harrow" },
  };
  const at = 2;
  const items = gen.compose([
    ...RECORDS.slice(0, at),
    draft,
    ...RECORDS.slice(at),
  ]).collection;
  // the point of the picture: every item but the new one keeps its design
  for (const item of stored) {
    const now = items.find((a) => a.id === item.id);
    if (JSON.stringify(now?.design) !== JSON.stringify(item.design))
      throw new Error(
        `changesDiagram: ${item.id}'s design changed when an item was added`,
      );
  }
  const r1 = (v) => +v.toFixed(2);
  const nest = (svg, x, y, w, h) =>
    svg.replace(
      /^<svg /,
      `<svg x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" `,
    );
  const font = hanken560(),
    label = labeller(font),
    bold = labeller(
      lib.loadFont(
        readFileSync(
          new URL("../../examples/fonts/HankenGrotesk.ttf", import.meta.url),
        ),
        { variation: { wght: 760 } },
      ),
    );
  // a caption broken into lines no wider than w, at cap height cap
  const lines = (t, w, cap) => {
    const fs = (cap * font.unitsPerEm) / font.capHeight,
      out = [];
    for (const word of t.split(" ")) {
      const last = out.length ? `${out[out.length - 1]} ${word}` : word;
      if (out.length && font.layout(last, fs).advance <= w)
        out[out.length - 1] = last;
      else out.push(word);
    }
    return out;
  };
  const size = tall ? 104 : 96,
    gap = tall ? 18 : 24,
    across = tall ? 3 : items.length,
    W = tall ? 380 : 640,
    x0 = (W - across * size - (across - 1) * gap) / 2,
    tCap = tall ? 11 : 9.5,
    aCap = tall ? 9.5 : 8,
    tLead = tCap * 1.55,
    aLead = aCap * 1.6,
    top = 34;
  const caps = items.map((item) => ({
    title: lines(item.text.title, size + gap * 0.6, tCap),
    artist: lines(item.text.artist, size + gap * 0.6, aCap),
  }));
  // each row as tall as its longest caption
  const rows = [];
  for (let i = 0; i < items.length; i += across) {
    const c = caps.slice(i, i + across);
    rows.push(
      size +
        10 +
        Math.max(...c.map((k) => k.title.length)) * tLead +
        Math.max(...c.map((k) => k.artist.length)) * aLead,
    );
  }
  let s = "",
    y = top;
  items.forEach((item, i) => {
    const col = i % across,
      row = Math.floor(i / across);
    if (col === 0 && row > 0) y += rows[row - 1] + top;
    const x = x0 + col * (size + gap);
    // the new item: a lighter band from above its sleeve to below its caption, "new" in bold inside it, above the sleeve
    if (item.id === draft.id) {
      s += `<rect x="${r1(x - 8)}" y="${y - 28}" width="${size + 16}" height="${size + 38 + caps[i].title.length * tLead + caps[i].artist.length * aLead}" rx="6" fill="${C.ground}"/>`;
      s += bold("new", x + size / 2, y - 9, {
        cap: aCap,
        colour: C.muted,
        align: "centre",
      });
    }
    s += nest(
      fluid(gen.draw(item, "sleeve", { id: id("cs") }).svg),
      x,
      y,
      size,
      size,
    );
    s += `<rect x="${r1(x + 0.5)}" y="${y + 0.5}" width="${size - 1}" height="${size - 1}" fill="none" stroke="${C.div}"/>`;
    let ty = y + size + 10 + tCap;
    for (const t of caps[i].title) {
      s += label(t, x, ty, { cap: tCap, colour: C.ink });
      ty += tLead;
    }
    ty += aLead - tLead;
    for (const t of caps[i].artist) {
      s += label(t, x, ty, { cap: aCap, colour: C.muted });
      ty += aLead;
    }
  });
  const H = y + rows[rows.length - 1] + 6;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${r1(H)}" role="img" aria-label="A collection with a release added third: every other release keeps its design">${s}</svg>`;
}
