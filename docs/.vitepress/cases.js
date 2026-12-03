// The use cases shown on the home page and the examples pages: the items, and how each set is drawn.
import { readFileSync } from "node:fs";
import { loadExample, fluid, lib, designsOf, composeSeeds } from "./render.js";

// the four releases shown are pinned designs, chosen from a longer run of the series
const design = (base, accents, primary, sleeve, variant) => ({
  base,
  accents,
  patterns: { primary, secondary: "grille", grooves: "grooves" },
  layouts: { sleeve },
  variant,
});
export const RECORDS = [
  [
    "Second Shift",
    "Clarice Odom",
    design("pink", ["teal", "brick", "chocolate"], "wave", "right", 377890),
  ],
  [
    "Telephone Exchange",
    "Bev Lowery & Co.",
    design("plum", ["sky", "tan", "burnt"], "rainbow", "right", 446444),
  ],
  [
    "For Auntie Lorna",
    "Winston Abara Quintet",
    design("burnt", ["denim", "chocolate", "pink"], "petals", "right", 922094),
  ],
  [
    "Low Tide at Margate",
    "Gerald Pike Trio",
    design("cream", ["forest", "denim", "pink"], "arches", "left", 844601),
  ],
];
// the four books shown are pinned designs
const book = (base, ink, primary, variant) => ({
  base,
  accents: [ink],
  patterns: { primary },
  variant,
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
// the four posts shown are pinned designs; three carry a photo (Unsplash), shown in duotone
const post = (base, accents, primary, variant) => ({
  base,
  accents,
  patterns: { primary, photo: "blank", mark: "badge" },
  variant,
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
// the four concerts shown are pinned designs from the hall's season; each concert's text fills all of its pieces
const concert = (
  performer,
  series,
  photo,
  [day, dayNum, month, time],
  players,
  works,
  times,
  [row, seat, price],
  [base, stock, primary, window, variant],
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
    variant,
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
export function records() {
  const config = loadExample("records"),
    gen = lib.createGenerator(config);
  return stored(
    gen,
    RECORDS.map(([title, , design]) => [title, design]),
  ).map((design, i) => {
    const text = { title: RECORDS[i][0], artist: RECORDS[i][1] };
    const sleeve = fluid(
      gen.draw(design, "sleeve", ...config.sizes.sleeve, {
        text,
        id: id("rs"),
      }).svg,
    );
    return {
      title: text.title,
      design,
      sleeve,
      disc: fluid(
        gen.draw(design, "disc", ...config.sizes.disc, { text, id: id("rd") })
          .svg,
      ),
    };
  });
}
/** each book: its cover and its spine */
export function books() {
  const config = loadExample("books"),
    gen = lib.createGenerator(config);
  // the books' pinned fields leave out the print slot, which each book's seed chooses
  return composeSeeds(
    gen,
    BOOKS.map(([title, , pinned]) => ({ seed: title, pinned })),
  ).map((design, i) => {
    const text = { title: BOOKS[i][0], author: BOOKS[i][1] };
    return {
      title: text.title,
      design,
      cover: fluid(
        gen.draw(design, "cover", ...config.sizes.cover, {
          text,
          id: id("bc"),
          minCell: 6,
        }).svg,
      ),
      spine: fluid(
        gen.draw(design, "spine", ...config.sizes.spine, {
          text,
          id: id("bs"),
          minCell: 6,
        }).svg,
      ),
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
    const opts = {
      text: { title, site: SITE },
      params: { photo: !!photo },
      content: photo ? { photo: `${BASE}photos/${photo}.jpg` } : {},
    };
    return {
      title,
      design,
      ...Object.fromEntries(
        FORMATS.map((f) => [
          f,
          fluid(
            gen.draw(design, f, ...config.sizes[f], {
              ...opts,
              id: id(`p${f[0]}`),
            }).svg,
          ),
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
    variant: 1,
  };
  return fluid(
    gen.draw(design, "mark", ...config.sizes.mark, {
      text: { initial: SITE[0] },
      id: id("pm"),
    }).svg,
  );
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
    const opts = {
      text: concertText(c),
      params: { three: !four, four },
      content: { photo: `${BASE}photos/${c.photo}.jpg` },
    };
    return {
      title: c.performer,
      design,
      ...Object.fromEntries(
        pieces.map((p) => [
          p,
          fluid(
            gen.draw(design, p, ...config.sizes[p], {
              ...opts,
              id: id(`c${p[0]}`),
            }).svg,
          ),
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
  const i = RECORDS.findIndex(([title]) => title === pick),
    [title, artist, saved] = RECORDS[i];
  const design = gen.check(saved),
    text = { title, artist };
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
  });
  const patterns = Object.entries(config.slots).flatMap(([slot, names]) =>
    names.map((name) => ({
      name,
      svg: fluid(
        swatchGen.draw(
          {
            ...design,
            layouts: undefined,
            patterns: { ...design.patterns, [slot]: name },
          },
          slot,
          160,
          160,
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
  });
  const font = fluid(
    fontGen.draw({ ...design, layouts: undefined }, "specimen", 300, 90, {
      text: { t: "Aa Bb Cc 123" },
      id: id("hf"),
    }).svg,
  );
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
  const [plain] = composeSeeds(blankGen, [
    {
      seed: "blank",
      pinned: {
        base: "g1",
        accents: ["g2", "g3", "g4"],
        layouts: design.layouts,
      },
    },
  ]);
  const slotText = Object.fromEntries(
    Object.keys(config.slots).map((s) => [s, s]),
  );
  const draw = (g, d, layout, t) =>
    fluid(
      g.draw(d, layout, ...config.sizes[layout], { text: t, id: id("hb") }).svg,
    );
  const layouts = ["sleeve", "disc"];
  return {
    title,
    colours,
    patterns,
    font,
    blank: layouts.map((l) => ({
      layout: l,
      svg: draw(blankGen, plain, l, {
        ...slotText,
        title: "title",
        artist: "artist",
      }),
    })),
    drawn: layouts.map((l) => ({ layout: l, svg: draw(gen, design, l, text) })),
  };
}

/**
 * The generator as a flow: two cards stand for the JSON going in (the look and its layouts: colours, font, a layout, a
 * pattern; and the list of items), lines run into a dark generator block, and the series' sleeves come out as a grid.
 * One SVG; the sleeves, the pattern chip and the labels are drawn by the library and nested in it.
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
  // labels set as outlines, with the baseline at y and x at the left, centre or right
  const labeller = (font) => {
    const fsFor = (cap) => (cap * font.unitsPerEm) / font.capHeight;
    return (t, x, y, { cap = 12, colour = C.ink, align = "left" } = {}) => {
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
        align === "left"
          ? x - cap
          : align === "right"
            ? x - w + cap
            : x - w / 2;
      return nest(
        fluid(gen.draw(d, "l", w, h, { text: { t }, id: id("gl") }).svg),
        left,
        y - 2 * cap,
        w,
        h,
      );
    };
  };
  const config = loadExample("records");
  const label = labeller(
    lib.loadFont(
      readFileSync(
        new URL("../../examples/fonts/HankenGrotesk.ttf", import.meta.url),
      ),
      { variation: { wght: 560 } },
    ),
  );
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
  });
  const [, , chipPin] = RECORDS[1];
  const chip = chipGen.check({
    base: chipPin.base,
    accents: chipPin.accents,
    patterns: { primary: chipPin.patterns.primary },
    variant: chipPin.variant,
  });
  s += nest(
    fluid(chipGen.draw(chip, "chip", 72, 72, { id: id("gc") }).svg),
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
  // a small mark inside: four squares, the shape of what comes out
  for (let i = 0; i < 4; i++)
    s += `<rect x="${gx + gs / 2 - 15 + (i % 2) * 17}" y="${gy + 30 + Math.floor(i / 2) * 17}" width="13" height="13" rx="1.5" fill="none" stroke="${C.muted2}" stroke-width="1.5"/>`;
  s += label("generator", gx + gs / 2, gy + gs - 22, {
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
  records().forEach((r, i) => {
    const x = sx + (i % 2) * (size + gap),
      y = sy + Math.floor(i / 2) * (size + gap);
    s += `${nest(r.sleeve, x, y, size, size)}<rect x="${x + 0.5}" y="${y + 0.5}" width="${size - 1}" height="${size - 1}" fill="none" stroke="${C.div}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="A generator: JSON in, record sleeves out">${s}</svg>`;
}

/** The design of one release, drawn as its sleeve and disc with what it chose pointed out: colours, and the pattern in each slot */
export function annotatedDesign(pick = "For Auntie Lorna") {
  const config = loadExample("records"),
    gen = lib.createGenerator(config);
  const [title, artist, saved] = RECORDS.find(([t]) => t === pick);
  const design = gen.check(saved),
    text = { title, artist };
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
      fluid(labels.draw(ld, align, w, h, { text: { t }, id: id("al") }).svg),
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
  let s =
    nest(
      fluid(gen.draw(design, "sleeve", S, S, { text, id: id("as") }).svg),
      sx,
      sy,
      S,
      S,
    ) +
    nest(
      fluid(gen.draw(design, "disc", S, S, { text, id: id("ad") }).svg),
      dx,
      dy,
      S,
      S,
    );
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
