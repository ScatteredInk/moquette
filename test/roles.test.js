import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createGenerator,
  cutout,
  edge,
  fill,
  ground,
  layers,
  over,
  shape,
  solid,
  split,
  text,
} from "../src/index.js";
import { contrast } from "../src/colour.js";
import { composeSeeds } from "../src/generator.js";
import { hash, rng } from "../src/random.js";

// A look that lists its colour roles, and how a design's colours are chosen by them
const colours = {
  butter: "#ffe08a",
  mint: "#bfe8cf",
  shell: "#f6d9d0",
  navy: "#1b2a5e",
  brick: "#a63d2f",
  plum: "#5b2a52",
  forest: "#1f5a3c",
};
const pale = ["butter", "mint", "shell"],
  strong = ["navy", "brick", "plum", "forest"];
const roles = {
  base: { from: pale },
  a: { from: strong, against: { base: 3 } },
  b: { against: { base: 3 } },
  paper: "#f4ecd8",
  ink: "#1b1b1f",
};
const look = (more) => ({
  palette: { colours },
  patterns: {
    flat: ground("a"),
    spot: layers(ground("base"), shape("circle", { colour: "b" })),
  },
  layouts: { card: over(solid("base"), fill("field")) },
  sizes: { card: [30, 40] },
  roles,
  ...more,
});
const make = (more) => createGenerator(look(more));
const drafts = (n, more) =>
  Array.from({ length: n }, (_, i) => ({ id: `item-${i}`, ...more?.(i) }));
const designs = (g, items) => g.compose(items).collection.map((x) => x.design);
const refused = (more, message) => assert.throws(() => make(more), message);

test("a design's colours keep to its roles, each a colour of its own, and are stored by role", () => {
  const g = make();
  const all = designs(g, drafts(60));
  for (const d of all) {
    assert.deepEqual(Object.keys(d), ["colours", "patterns", "seed"]);
    assert.deepEqual(Object.keys(d.colours), ["base", "a", "b"]);
    const { base, a, b } = d.colours;
    assert.equal(new Set([base, a, b]).size, 3);
    assert.ok(pale.includes(base) && strong.includes(a));
    for (const c of [a, b])
      assert.ok(contrast(colours[c], colours[base]) >= 3, `${c} on ${base}`);
  }
  assert.deepEqual(g.colours(all[0]), {
    paper: "#f4ecd8",
    ink: "#1b1b1f",
    base: colours[all[0].colours.base],
    a: colours[all[0].colours.a],
    b: colours[all[0].colours.b],
  });
  assert.deepEqual(designs(g, drafts(60)), all);
});

test("a role's colours differ from the design before's and are used evenly, unless spread is false", () => {
  const count = (all, role) => {
    const n = {};
    for (const d of all) n[d.colours[role]] = (n[d.colours[role]] ?? 0) + 1;
    return Object.values(n);
  };
  const all = designs(make(), drafts(60));
  for (const role of ["base", "a"]) {
    for (let i = 1; i < all.length; i++)
      assert.notEqual(all[i].colours[role], all[i - 1].colours[role]);
    const used = count(all, role);
    assert.ok(Math.max(...used) - Math.min(...used) <= 2, `${used}`);
  }
  const loose = count(designs(make({ spread: false }), drafts(60)), "a");
  assert.ok(Math.max(...loose) - Math.min(...loose) > 2, `${loose}`);
});

test("a colour is passed over when it would leave a later role none", () => {
  // the base takes navy only if another role can still have a colour, and a can only be navy
  const g = make({
    roles: {
      ...roles,
      base: { from: ["butter", "navy"] },
      a: { from: ["navy", "butter"], against: { base: 1.5 } },
      b: { from: ["navy", "plum"] },
    },
  });
  for (const { colours: c } of designs(g, drafts(20)))
    assert.deepEqual(
      [c.base, c.a, c.b].includes("plum"),
      true,
      JSON.stringify(c),
    );
  const tight = make({
    roles: {
      ...roles,
      base: {},
      a: { from: ["navy"] },
      b: { from: ["butter"] },
    },
  });
  for (const { colours: c } of designs(tight, drafts(20)))
    assert.ok(!["navy", "butter"].includes(c.base));
});

test("rhythms turn between lists by place, and keep step", () => {
  const g = make({
    roles: {
      ...roles,
      base: { from: [pale, strong], rhythm: [0, 1] },
      a: { from: [strong, pale], rhythm: [0, 1], against: { base: 2 } },
      b: {},
    },
  });
  designs(g, drafts(12)).forEach(({ colours: c }, i) => {
    assert.equal(pale.includes(c.base), i % 2 === 0);
    assert.equal(pale.includes(c.a), i % 2 === 1);
  });
});

test("a look in which no design is possible is refused, with the need that can't be met", () => {
  refused(
    { roles: { ...roles, a: { from: pale, against: { base: 3 } } } },
    /^Error: role "a" needs 3 against base; no colour of its 3 reaches it on any base$/,
  );
  refused(
    { roles: { ...roles, a: { from: pale, against: { ink: 20 } } } },
    /^Error: role "a" needs 20 against ink; no colour of its 3 reaches it$/,
  );
  refused(
    { roles: { ...roles, base: { from: [pale, strong] } } },
    /^Error: roles\.base\.from is a list of lists: the role needs a rhythm, /,
  );
  refused(
    { roles: { ...roles, base: { from: ["mint", "butter", "mint"] } } },
    /^Error: roles\.base\.from names "mint" twice$/,
  );
  refused(
    { roles: { ...roles, base: { from: ["navy"] }, a: { from: ["navy"] } } },
    /^Error: role "a" /,
  );
  refused(
    {
      roles: {
        ...roles,
        base: { from: [pale, strong], rhythm: [0, 1] },
        a: { from: strong, against: { base: 3 } },
      },
    },
    /^Error: role "a" needs 3 against base; .* \(at place 2 of its rhythm\)$/,
  );
  // as many roles as colours is enough
  const { butter, navy } = colours;
  const g = make({
    palette: { colours: { butter, navy } },
    patterns: { flat: ground("a") },
    roles: { base: {}, a: {} },
  });
  assert.equal(designs(g, drafts(4)).length, 4);
});

test("the form of roles is checked", () => {
  const role = (a, message) => refused({ roles: { ...roles, a } }, message);
  refused({ roles: [] }, /^Error: roles must be an object of role:/);
  role(null, /^Error: roles\.a must be a hex colour like #1d2a6b, or \{ from/);
  role("navy", /^Error: roles\.a must be a hex colour/);
  role({ form: [] }, /^Error: roles\.a has "form"; a role has from, against/);
  role({ from: [] }, /^Error: roles\.a\.from must be a list .* at least one$/);
  role(
    { from: ["pink"] },
    /roles\.a\.from: "pink" is not one of the palette's/,
  );
  role({ from: pale, rhythm: [0] }, /roles\.a\.from must be a list of lists/);
  role({ from: [pale], rhythm: [1] }, /roles\.a\.rhythm must be a list of/);
  role({ against: { base: 0 } }, /roles\.a\.against\.base must be a contrast/);
  role(
    { against: { b: 2 } },
    /roles\.a\.against: "b" isn't written before "a"/,
  );
  role(
    { against: { a: 2 } },
    /roles\.a\.against: "a" isn't written before "a"/,
  );
  role(
    { against: { c: 2 } },
    /roles\.a\.against: the look has no role "c"; its/,
  );
  for (const name of ["2", "10"])
    refused(
      { roles: { ...roles, [name]: "#ffffff" } },
      new RegExp(`roles\\.${name}: a role can't be named with a whole number`),
    );
  make({ roles: { ...roles, "07": "#ffffff", "2x": "#ffffff" } });
});

test("a look without roles has the default ones", () => {
  const { roles: _, ...plain } = look({ patterns: { flat: ground("c") } });
  const against = { base: 1.5 };
  const [bare, given] = [
    {},
    {
      roles: {
        base: {},
        a: { against },
        b: { against },
        c: { against },
        contrast: { against },
        ink: "#000000",
      },
    },
  ].map((more) => createGenerator({ ...plain, ...more }));
  assert.deepEqual(designs(bare, drafts(12)), designs(given, drafts(12)));
  assert.deepEqual(bare.roles(), given.roles());
});

test("the settings roles take the place of are refused, with the roles to write", () => {
  const { roles: _, ...plain } = look({ patterns: { flat: ground("a") } });
  const refusal = (more) => {
    try {
      createGenerator({ ...plain, ...more });
    } catch (e) {
      return e.message;
    }
  };
  assert.equal(
    refusal({
      accents: 2,
      rules: { minContrast: 1.2, rhythm: [0], neighboursShare: true },
      palette: {
        colours,
        loud: strong,
        ink: "#1b1b1f",
        fixed: { paper: "#f4ecd8" },
      },
    }),
    `the look has accents, rules, palette.loud, palette.ink, palette.fixed: a look lists its colour roles, as roles, in their place
Stored designs draw as they did with
roles: {
  "base": {},
  "a": {"against":{"base":1.2}},
  "b": {"against":{"base":1.2}},
  "contrast": {},
  "ink": "#1b1b1f",
  "paper": "#f4ecd8"
}
Not carried over: loud, rhythm, neighboursShare; a role's from and rhythm say which colours it may take, and when`,
  );
  // a variant's are those to lay over the look's
  assert.equal(
    refusal({
      palette: { colours, fixed: { 2: "#f4ecd8" } },
      variants: {
        few: { accents: 1, palette: { ink: "#1b1b1f" } },
        same: { palette: { colours: strong } },
      },
    }),
    `the look has palette.fixed, variants.few.accents, variants.few.palette.ink: a look lists its colour roles, as roles, in their place
Stored designs draw as they did with
roles: {
  "2": "#f4ecd8",
  "base": {},
  "a": {"against":{"base":1.5}},
  "b": {"against":{"base":1.5}},
  "c": {"against":{"base":1.5}},
  "contrast": {},
  "ink": "#000000"
}
variants.few.roles: {
  "b": null,
  "c": null,
  "ink": "#1b1b1f"
}
Rename "2", there and in the layouts and patterns: a role can't be named with a whole number`,
  );
  // a contrast the palette can't give, which 0.4 let go
  const near = { x: "#777777", y: "#787878", z: "#797979", w: "#7a7a7a" };
  assert.match(
    refusal({ accents: 1, palette: { colours: near } }),
    /\nThe palette can't meet every against there, so lower the one it names: role "a" needs 1\.5 against base; no colour of its 4 reaches it on any base$/,
  );
  assert.match(
    refusal({
      accents: 1,
      palette: { colours: { ...colours, ...near } },
      variants: { all: {}, near: { palette: { colours: Object.keys(near) } } },
    }),
    /\nThe palette can't meet .* names: variant "near": role "a" needs 1\.5 against base; no colour of its 4 /,
  );
  // a variant's own come before its fixed ones, in the order they are filled
  assert.match(
    refusal({
      accents: 1,
      variants: {
        x: { accents: 2, palette: { fixed: { paper: "#ffffff" } } },
      },
    }),
    /\nvariants\.x\.roles: \{\n {2}"b": .*,\n {2}"paper": "#ffffff"\n\}/,
  );
  // without a palette there are no roles to write
  assert.equal(
    refusal({ palette: undefined, accents: 1 }),
    "the look has accents, and no palette for them: leave them out",
  );
  assert.throws(
    () => createGenerator({ ...plain, roles, palette: undefined }),
    /^Error: roles: the look has no palette, so its roles have no colours to take: give palette\.colours, or leave roles out$/,
  );
  // a part that has roles already keeps them, and the others are told theirs
  assert.equal(
    refusal({
      roles: { base: {}, a: { against: { base: 2 } }, ink: "#000000" },
      variants: { x: { accents: 2 }, y: { roles: { a: null } } },
    }),
    `the look has variants.x.accents: a look lists its colour roles, as roles, in their place
Stored designs draw as they did with
variants.x.roles: {
  "b": {"against":{"base":2}}
}`,
  );
  assert.match(
    refusal({ accents: 1, variants: { x: { roles: { a: null } } } }),
    /\nroles: \{\n {2}"base": \{\},\n {2}"a": .*,\n {2}"contrast": \{\},\n {2}"ink": "#000000"\n\}$/,
  );
  // colours too few, and a look without a base to stand off
  assert.match(
    refusal({
      accents: 2,
      palette: { colours: { butter: colours.butter, navy: colours.navy } },
    }),
    /\nThe palette can't give every role there a colour: role "b" has no colour left: [^\n]*$/,
  );
  // colours enough, but each stands off one other at most
  assert.match(
    refusal({
      accents: 2,
      rules: { minContrast: 3.5 },
      palette: {
        colours: {
          black: "#000000",
          soot: "#050505",
          slate: "#5f5f5f",
          grey: "#656565",
        },
      },
    }),
    /\nThe palette can't meet every against there together, so lower one: role "b" has no colour left: [^\n]*$/,
  );
  assert.equal(
    refusal({
      roles: { stock: {}, ink: "#000000" },
      variants: { x: { accents: 1 }, y: {} },
    }),
    `the look has variants.x.accents: a look lists its colour roles, as roles, in their place
Stored designs draw as they did with
variants.x.roles: {
  "a": {}
}`,
  );
  // a look that has roles too is told what to take away
  assert.equal(
    refusal({ roles, palette: { colours, ink: "#000000" } }),
    "the look has palette.ink: a look lists its colour roles, as roles, in their place",
  );
  assert.equal(
    refusal({ variants: { x: { roles: {}, rules: {} } } }),
    "the look has variants.x.rules: a look lists its colour roles, as roles, in their place",
  );
});

test("a node that relies on a role the look lacks is refused, naming it", () => {
  const { ink: _, ...noInk } = roles;
  const { base: __, ...noBase } = {
    ...roles,
    a: { from: strong },
    b: {},
    ink: "#1b1b1f",
  };
  const missing = (layout, slot, option, rest = noInk) =>
    refused(
      { roles: rest, patterns: { flat: ground("a") }, layouts: { x: layout } },
      (e) =>
        e.message.startsWith(
          `layouts.x.${option}: the default, "${slot}", is not a colour slot here`,
        ),
    );
  missing(text({ field: "title" }), "ink", "colour");
  missing(edge({}), "contrast", "colour");
  missing(cutout({ content: "photo" }), "base", "colour", noBase);
  missing(
    text({ field: "title", on: "a", colour: "ink" }),
    "base",
    "light",
    noBase,
  );
  const halves = [
    ["*", solid("a")],
    ["*", solid("b")],
  ];
  missing(split("x", halves, { rule: 2 }), "ink", "ruleColour");
  make({ roles: noInk, layouts: { x: split("x", halves) } });
  make({ roles: noInk, layouts: { x: text({ field: "title", colour: "a" }) } });
  // a built-in pattern whose slots the look lacks isn't among its patterns, and is refused when named
  refused(
    {
      roles: { ink: "#000000", a: {} },
      patterns: ["dots"],
      layouts: { x: fill("f") },
    },
    /the built-in pattern "dots" can't be drawn .* or give the look that role$/,
  );
});

test("without a base, overprint multiplies every colour", () => {
  const g = make({
    roles: { stock: { from: pale }, a: { from: strong } },
    patterns: { p: layers(ground("stock"), shape("circle", { colour: "a" })) },
    layouts: { x: over(solid("stock"), fill("f", { overprint: "inks" })) },
    sizes: { x: [40, 40] },
  });
  const [item] = g.compose(drafts(1)).collection;
  const { stock, a } = item.design.colours;
  const { svg } = g.draw(item, "x");
  for (const c of [stock, a])
    assert.ok(svg.includes(`fill="${colours[c]}" mask=`), c);
});

test("a design fits when each role has a colour of the palette and no two are the same; from and against aren't read", () => {
  const g = make();
  const fits = (c) =>
    g.check({ colours: c, patterns: { field: "flat" }, seed: 1 });
  const hand = { base: "navy", a: "plum", b: "mint", old: "butter" };
  assert.deepEqual(fits(hand).colours, hand);
  assert.throws(
    () => fits({ base: "navy", a: "navy", b: "mint" }),
    /the design's colours give "navy" to both "base" and "a"/,
  );
  assert.throws(
    () => fits({ base: "pink", a: "navy" }),
    /"pink" is not a colour/,
  );
  // today's fields are read as the roles base, a, b … and contrast
  const stored = {
    base: "navy",
    accents: ["plum", "mint"],
    patterns: { field: "spot" },
    seed: 1,
  };
  assert.equal(
    g.draw({ id: "x", design: stored }, "card").svg,
    g.draw(
      {
        id: "x",
        design: {
          colours: { base: "navy", a: "plum", b: "mint" },
          patterns: { field: "spot" },
          seed: 1,
        },
      },
      "card",
    ).svg,
  );
});

test("a role a stored design lacks is given a colour from its seed, which refit stores", () => {
  const g = make();
  const item = (c, seed = 7) => ({
    id: "x",
    design: { colours: c, patterns: { field: "spot" }, seed },
  });
  for (let seed = 1; seed < 20; seed++) {
    const lacking = item({ base: "butter", a: "navy" }, seed);
    const { collection, renewed } = g.refit([lacking]);
    assert.deepEqual(renewed, []);
    const { b } = collection[0].design.colours;
    assert.ok(contrast(colours[b], colours.butter) >= 3 && b !== "navy");
    assert.equal(g.colours(lacking.design).b, colours[b]);
    assert.deepEqual(g.refit(collection).collection, collection);
  }
  // its own colours leave b none that stands off them: it still draws, in a colour it doesn't hold
  const { a: _, ...few } = colours;
  const g2 = createGenerator(
    look({
      palette: { colours: few },
      roles: { ...roles, b: { from: pale, against: { ink: 5 } } },
    }),
  );
  const held = item({ base: "butter", a: "mint" });
  assert.equal(g2.colours(held.design).b, colours.shell);
  const forced = createGenerator(
    look({ roles: { ...roles, b: { from: ["navy"] } } }),
  );
  const taken = item({ base: "butter", a: "navy" });
  assert.ok(
    !["butter", "navy"].some(
      (c) => forced.colours(taken.design).b === colours[c],
    ),
  );
  // only a palette with no colour left refuses it
  const full = createGenerator(
    look({
      palette: { colours: { butter: colours.butter, navy: colours.navy } },
      patterns: { spot: ground("a") },
      roles: { base: {}, a: {} },
      layouts: { card: fill("field") },
    }),
  );
  assert.throws(
    () =>
      full.check({
        colours: { base: "gone", a: "navy" },
        patterns: {},
        seed: 1,
      }),
    /"gone" is not a colour/,
  );
});

test("a draft's colours are kept, and the others go with them; it is refused when they can't", () => {
  const g = make();
  const [kept] = designs(g, [
    { id: "x", design: { colours: { b: "navy" }, seed: 3 } },
  ]);
  assert.equal(kept.colours.b, "navy");
  assert.equal(kept.seed, 3);
  assert.ok(kept.colours.a !== "navy" && kept.patterns.field);
  // a colour kept isn't held to its own from
  const outside = { base: "navy", a: "butter" };
  const [other] = designs(g, [
    { id: "x", design: { colours: outside, seed: 3 } },
  ]);
  assert.deepEqual({ ...other.colours, ...outside }, other.colours);
  assert.throws(
    () =>
      g.compose([{ id: "x", design: { colours: { base: "navy" }, seed: 3 } }]),
    /^Error: item "x": the colours kept, base navy, leave a role none: role "a" needs 3 against base; no colour of its 4 reaches it$/,
  );
});

test("a draft keeps a colour of a role the look lacks, as a stored design does", () => {
  const g = make();
  const draft = { colours: { a: "navy", old: "brick" }, seed: 3 };
  const [design] = designs(g, [{ id: "x", design: draft }]);
  assert.deepEqual(Object.keys(design.colours), ["base", "a", "b", "old"]);
  assert.equal(design.colours.old, "brick");
  assert.throws(
    () => g.draw({ id: "x", design: draft }, "card"),
    /its design has colours but no patterns; draw doesn't compose/,
  );
});

test("a renewed design gives up the one kept colour in the way, not the last", () => {
  const g = make({
    roles: { base: {}, a: {}, b: { against: { base: 6 } } },
    palette: { colours: { ...colours, mid: "#8a8a8a" } },
  });
  const [{ design }] = g.refit([
    {
      id: "x",
      design: {
        colours: { base: "mid", a: "navy", b: "gone" },
        patterns: { field: "flat" },
        seed: 1,
      },
    },
  ]).collection;
  assert.equal(design.colours.a, "navy");
  assert.ok(design.colours.base !== "mid" && design.colours.b !== "gone");
});

test("one role's colour is kept, in a draft or pinned, whichever way against is written", () => {
  for (const roles of [
    { base: {}, a: { against: { base: 3 } }, b: { against: { a: 1.5 } } },
    { a: {}, b: { against: { a: 1.5 } }, base: { against: { a: 3 } } },
  ]) {
    const g = make({ roles });
    for (const role of ["base", "a", "b"])
      for (const colour of ["navy", "butter"]) {
        const kept = { colours: { [role]: colour } };
        const [, drafted] = designs(g, [
          { id: "one" },
          { id: "two", design: { ...kept, seed: 7 } },
        ]);
        const [, pinned] = composeSeeds(g, ["one", { seed: 7, pinned: kept }]);
        for (const { colours: held } of [drafted, pinned]) {
          assert.equal(held[role], colour);
          assert.equal(new Set(Object.values(held)).size, 3);
          const by = (x, y) => contrast(colours[held[x]], colours[held[y]]);
          assert.ok(by("a", "base") >= 3 && by("a", "b") >= 1.5);
        }
      }
  }
});

test("options keeps every role's colour, or one", () => {
  const g = make();
  const { collection } = g.compose(drafts(5));
  const own = collection[2].design.colours;
  const keep = (...parts) =>
    g
      .options(collection, "item-2", { keep: parts, count: 8 })
      .map((d) => d.colours);
  for (const c of keep("colours")) assert.deepEqual(c, own);
  const some = keep("colours.a");
  for (const c of some) assert.equal(c.a, own.a);
  assert.ok(some.length);
  assert.throws(
    () => keep("colours.ink"),
    /options can't keep "colours\.ink": no colour is chosen for a role "ink"; those chosen are base, a, b$/,
  );
});

test("refit keeps each role's colour the palette still has", () => {
  const { collection } = make().compose(drafts(12));
  const { navy: _, ...fewer } = colours;
  const from = strong.filter((c) => c !== "navy");
  const next = make({
    palette: { colours: fewer },
    roles: { ...roles, a: { from, against: { base: 3 } } },
  });
  const { collection: after, renewed } = next.refit(collection);
  assert.ok(renewed.length);
  after.forEach((item, i) => {
    const was = collection[i].design.colours,
      now = item.design.colours;
    for (const role of ["base", "a", "b"])
      if (was[role] !== "navy") assert.equal(now[role], was[role]);
      else assert.notEqual(now[role], "navy");
  });
});

test("a variant's roles are laid over the look's", () => {
  const g = make({
    patterns: undefined,
    variants: {
      plain: { roles: { b: null, a: { from: ["plum", "brick"] }, tab: {} } },
      few: { palette: { colours: ["butter", "mint", "navy", "plum"] } },
    },
  });
  const items = drafts(20, (i) => ({ variant: i % 3 ? "plain" : "few" }));
  const all = designs(g, items);
  all.forEach(({ colours: c }, i) => {
    if (i % 3) {
      assert.deepEqual(Object.keys(c), ["base", "a", "tab"]);
      assert.ok(["plum", "brick"].includes(c.a));
    } else {
      // the look's lists lose the colours the variant leaves out
      assert.deepEqual(Object.keys(c), ["base", "a", "b"]);
      assert.ok(["butter", "mint"].includes(c.base));
      assert.ok(["navy", "plum"].includes(c.a));
    }
    // neither the design before in the series nor the one before in the variant, while another is free
    if (i && i % 3) assert.notEqual(c.a, all[i - 1].colours.a);
  });
  // a role only some variants have keeps nothing in the others
  assert.equal(
    g.options(g.compose(items).collection, "item-0", { keep: ["colours.tab"] })
      .length > 0,
    true,
  );
  const variant = (v, message) =>
    refused({ variants: { v }, defaultVariant: "v" }, message);
  variant(
    {
      palette: { colours: ["butter", "mint", "navy"] },
      roles: { a: { from: ["plum"] } },
    },
    /variant "v": variants\.v\.roles\.a\.from: "plum" is not one of the variant's colours$/,
  );
  variant(
    { palette: { colours: ["butter", "mint", "shell"] } },
    /variant "v": role "a" has no colour to take/,
  );
  variant(
    { roles: { 3: "#ffffff" } },
    /roles\.3: a role can't be named with a/,
  );
  variant({ roles: { base: null } }, /variant "v": .*"base"/);
});

test("a pattern no variant draws is refused only if none can", () => {
  const with_ = (slot) => ({
    patterns: { flat: ground("a"), other: ground(slot) },
    variants: {
      x: { patterns: ["flat"] },
      y: { patterns: ["flat"], roles: { tab: {} } },
    },
  });
  make(with_("tab"));
  refused(with_("tob"), /patterns\.other\.colour: "tob" is not a colour slot/);
});

test("a fixed design is written with colours, and checked for its colours only", () => {
  const fixed = {
    card: {
      colours: { base: "navy", a: "plum", b: "mint" },
      patterns: { field: "spot" },
      seed: 1,
    },
  };
  const g = make({ fixed });
  assert.ok(g.draw({ id: "x" }, "card").svg.includes(colours.navy));
  const { b: _, ...lacks } = fixed.card.colours;
  refused(
    { fixed: { card: { ...fixed.card, colours: lacks } } },
    /fixed\.card\.colours\.b is missing/,
  );
});

test("roles gives what each role can have, which against makes fewer than its from", () => {
  const g = make({
    roles: {
      ...roles,
      base: { from: [...pale, "navy"] },
      a: { from: strong, against: { base: 9 } },
    },
  });
  const can = g.roles();
  assert.deepEqual(Object.keys(can), ["base", "a", "b", "paper", "ink"]);
  assert.equal(can.ink, "#1b1b1f");
  // a colour is listed exactly when it can be kept in a draft with the others' roles met
  for (const [role, from] of [
    ["base", [...pale, "navy"]],
    ["a", strong],
  ])
    for (const c of from) {
      const compose = () =>
        g.compose([{ id: "x", design: { colours: { [role]: c }, seed: 1 } }]);
      if (can[role].includes(c)) compose();
      else assert.throws(compose, /leave a role none/, `${role} ${c}`);
    }
  assert.ok(!can.base.includes("navy") && !can.a.includes("brick"));
  // the list is a copy
  can.a.push("pink");
  assert.ok(!g.roles().a.includes("pink"));
  const v = make({
    variants: { x: { roles: { a: { from: ["plum"] } } }, y: {} },
    defaultVariant: "y",
  });
  assert.deepEqual(v.roles({ variant: "x" }).a, ["plum"]);
  assert.deepEqual(v.roles().a, v.roles({ variant: "y" }).a);
  assert.throws(() => g.roles({ of: "x" }), /roles has no option "of"/);
  assert.throws(
    () => createGenerator({ layouts: { x: solid("base") } }).roles(),
    /the look has no palette/,
  );
});

test("problems lists the colours of a stored design that don't keep to its roles, and changes lists the item", () => {
  const was = make({ roles: { ...roles, base: {}, a: {} } }),
    g = make();
  const item = (c, more) => ({
    id: "x",
    design: { colours: c, patterns: { field: "flat" }, seed: 1, ...more },
  });
  const kept = item({ base: "butter", a: "navy", b: "plum" });
  assert.deepEqual(g.problems(kept), []);
  const hand = item({ base: "navy", a: "plum", b: "mint" });
  const problems = [
    {
      item: "x",
      kind: "colour",
      field: "base",
      value: "navy",
      problem: "from",
    },
    {
      item: "x",
      kind: "colour",
      field: "a",
      value: "plum",
      problem: "against",
      against: "base",
      needs: 3,
      contrast: 1.23,
    },
  ];
  assert.deepEqual(g.problems(hand), problems);
  const { items } = was.changes([kept, { ...hand, id: "y" }], g);
  assert.deepEqual(items, [
    {
      id: "y",
      layouts: [],
      errors: [],
      unsized: [],
      problems: problems.map((p) => ({ ...p, item: "y" })),
    },
  ]);
  // colours the look already said the same of don't list it; one more does, or another contrast needed, with them all
  assert.deepEqual(g.changes([hand], g).items, []);
  const [{ problems: all }] = g.changes(
    [hand],
    make({ roles: { ...roles, b: { from: ["navy"] } } }),
  ).items;
  assert.deepEqual(all.slice(0, 2), problems);
  assert.equal(all[2].field, "b");
  const [{ problems: more }] = g.changes(
    [hand],
    make({ roles: { ...roles, a: { ...roles.a, against: { base: 4 } } } }),
  ).items;
  assert.deepEqual(more, [problems[0], { ...problems[1], needs: 4 }]);
  // a field no layout reads lists it as before, with its colours
  const [{ problems: unread }] = g.changes(
    [{ ...hand, text: { subtitle: "s" } }],
    g,
  ).items;
  assert.deepEqual(unread.slice(0, 2), problems);
  assert.equal(unread[2].problem, "unread");
  // a draft's colours aren't judged, and a role a design lacks is by the colour it is drawn with
  assert.deepEqual(
    g.problems({ id: "x", design: { colours: { base: "navy" }, seed: 1 } }),
    [],
  );
  assert.deepEqual(g.problems(item({ base: "butter", a: "navy" })), []);
  const few = make({ roles: { ...roles, b: { from: ["navy"] } } });
  assert.deepEqual(
    few
      .problems(item({ base: "butter", a: "navy" }))
      .map((p) => [p.field, p.problem]),
    [["b", "from"]],
  );
  // any of a rhythm's lists counts
  const turning = make({
    roles: { ...roles, base: { from: [pale, ["navy"]], rhythm: [0] }, a: {} },
  });
  assert.deepEqual(
    turning.problems(item({ base: "navy", a: "butter", b: "mint" })),
    [],
  );
});

test("a look is refused exactly when some place of its rhythms has no design, the first such place named", () => {
  const R = rng(hash("small looks")),
    int = (n) => Math.floor(R() * n);
  let made = 0,
    refusedOnes = 0;
  for (let k = 0; k < 300; k++) {
    const all = Object.fromEntries(
      Array.from({ length: 3 + int(4) }, (_, i) => [
        `c${i}`,
        `#${(0x1000000 + int(0x1000000)).toString(16).slice(1)}`,
      ]),
    );
    const some = () => {
      const list = Object.keys(all).filter(() => R() < 0.6);
      return list.length ? list : ["c0"];
    };
    const own = Object.fromEntries(
      ["r0", "r1", "r2", "r3"].map((name, i, names) => [
        name,
        {
          against: Object.fromEntries(
            names
              .slice(0, i)
              .filter(() => R() < 0.6)
              .map((o) => [o, [1, 1.3, 2, 3][int(4)]]),
          ),
          ...(R() < 0.5
            ? { from: some() }
            : {
                from: [some(), some()],
                rhythm: Array.from({ length: 1 + int(4) }, () => int(2)),
              }),
        },
      ]),
    );
    // every design tried, at every place
    const any = (n, colours, [first, ...rest]) => {
      if (!first) return true;
      const [name, { from, rhythm, against }] = first;
      return (rhythm ? from[rhythm[n % rhythm.length]] : from).some(
        (c) =>
          !Object.values(colours).includes(c) &&
          Object.entries(against).every(
            ([o, min]) => contrast(all[c], all[colours[o]]) >= min,
          ) &&
          any(n, { ...colours, [name]: c }, rest),
      );
    };
    const none = Array.from({ length: 12 }, (_, n) => n).find(
      (n) => !any(n, {}, Object.entries(own)),
    );
    const g = () =>
      createGenerator({
        palette: { colours: all },
        roles: own,
        layouts: { x: solid("r0") },
      });
    if (none === undefined) {
      made++;
      assert.doesNotThrow(g);
    } else {
      refusedOnes++;
      const turns = Object.values(own).some((r) => r.rhythm?.length > 1);
      assert.throws(
        g,
        turns
          ? new RegExp(`\\(at place ${none + 1} of its rhythm\\)$`)
          : /role/,
      );
    }
  }
  assert.ok(made > 50 && refusedOnes > 50);
});

test("many roles that need contrast with each other are answered, as are rhythms that seldom meet", () => {
  const greys = (n) =>
    Object.fromEntries(
      Array.from({ length: n }, (_, i) => {
        const v = Math.round((255 * i) / (n - 1))
          .toString(16)
          .padStart(2, "0");
        return [`g${i}`, `#${v}${v}${v}`];
      }),
    );
  const names = "abcdefghijklmnop".split("");
  const each = (count, min) =>
    Object.fromEntries(
      names.slice(0, count).map((name, i) => [
        name,
        {
          against: Object.fromEntries(names.slice(0, i).map((o) => [o, min])),
        },
      ]),
    );
  const made = (n, own) =>
    createGenerator({
      palette: { colours: greys(n) },
      roles: own,
      layouts: { x: solid("a") },
    });
  assert.throws(() => made(40, each(9, 1.5)), /^Error: role "i" /);
  const five = made(80, each(5, 2));
  assert.equal(five.compose(drafts(12)).added.length, 12);
  const star = Object.fromEntries(
    names.map((name, i) => [name, i ? { against: { a: 1.5 } } : {}]),
  );
  assert.throws(() => made(16, star), /^Error: role "/);
  const lists = [0, 1].map((k) =>
    Object.keys(greys(40)).filter((_, i) => i % 2 === k),
  );
  const turning = Object.fromEntries(
    [7, 11, 13, 17, 19, 23].map((length, i) => [
      names[i],
      {
        from: lists,
        rhythm: Array.from({ length }, (_, n) => +(n % 3 === 0)),
      },
    ]),
  );
  made(40, turning);
});

// Greys and roles made to be hard: each role takes most of them and needs `min` contrast with two in three of those before it
const hard = (count, step, min, shades = 24) => {
  const greys = Object.fromEntries(
    Array.from({ length: shades }, (_, i) => {
      const v = Math.round((255 * i) / (shades - 1))
        .toString(16)
        .padStart(2, "0");
      return [`g${i}`, `#${v}${v}${v}`];
    }),
  );
  const names = "abcdefghijklmno".slice(0, count).split("");
  return createGenerator({
    palette: { colours: greys },
    roles: Object.fromEntries(
      names.map((name, i) => [
        name,
        {
          from: Object.keys(greys).filter((_, j) => (j + i) % step !== 0),
          against: Object.fromEntries(
            names
              .slice(0, i)
              .filter((_, j) => (i + j) % 3 !== 0)
              .map((o) => [o, min]),
          ),
        },
      ]),
    ),
    layouts: { x: solid("a") },
  });
};

test("a design whose colours take too long to settle takes those of one found on the way, the same each time", () => {
  // these change only with the most steps or the order they are taken in, and then composed designs do
  const [{ design }] = hard(15, 4, 1.4).compose([{ id: "x" }]).collection;
  assert.equal(
    Object.values(design.colours).join(" "),
    "g3 g6 g7 g2 g11 g9 g23 g14 g15 g0 g17 g18 g22 g8 g12",
  );
});

test("a look is refused when whether designs are possible takes too long to work out, and so are kept colours", () => {
  assert.throws(
    () => hard(15, 4, 1.6),
    /^Error: roles: whether every design can have its colours takes too long to work out: 15 roles need contrast with each other \(a, b, .*, o\); give fewer of them an against, or lower ratios$/,
  );
  assert.throws(
    () =>
      hard(14, 5, 1.6).compose([
        { id: "x", design: { colours: { c: "g5" }, seed: 1 } },
      ]),
    /^Error: item "x": the colours kept, c g5: whether they leave every role one takes too long to work out; keep others$/,
  );
});

test("gen.roles lists a colour not settled in time as one the role can have", () => {
  // searched to the end, designs can have ten of these in a
  assert.equal(hard(12, 4, 1.8, 30).roles().a.length, 17);
});

test("gen.roles settles each role by itself, however many have rhythms", () => {
  const r = rng(1),
    names = Array.from({ length: 80 }, (_, i) => `c${i}`),
    many = Object.fromEntries(
      names.map((c) => [
        c,
        `#${[0, 0, 0]
          .map(() =>
            Math.floor(r() * 256)
              .toString(16)
              .padStart(2, "0"),
          )
          .join("")}`,
      ]),
    ),
    from = [names.filter((_, i) => i % 2), names.filter((_, i) => i % 3)];
  // fifteen roles against base, the last of them 9, and five with rhythms that meet only after thousands of places
  const roles = { base: {} };
  for (let i = 1; i < 16; i++) {
    const length = [13, 19, 7, 13, 19][i / 2 - 1];
    roles[`r${i}`] = {
      ...(length && {
        from,
        rhythm: Array.from({ length }, (_, j) => j % 2),
      }),
      against: { base: i === 15 ? 9 : i % 2 ? 1.5 : 3 },
    };
  }
  const { base, r15 } = createGenerator({
    palette: { colours: many },
    roles,
    layouts: { x: solid("base") },
  }).roles();
  const far = names.filter((c) =>
    names.some((o) => contrast(many[c], many[o]) >= 9),
  );
  assert.ok(far.length < 40);
  assert.deepEqual([base, r15], [far, far]);
});

test("a refusal says when the roles are the default ones, and when the palette has no colours", () => {
  const { roles: _, palette: __, ...plain } = look();
  const { butter, mint, navy, brick } = colours;
  assert.throws(
    () =>
      createGenerator({
        ...plain,
        palette: { colours: { butter, mint, navy, brick } },
      }),
    /^Error: role "contrast" .*; the look lists no roles, so it has the default ones, base, a, b, c, contrast, ink: list its own in roles$/,
  );
  assert.throws(
    () => createGenerator({ ...plain, palette: { colours: {} } }),
    /^Error: role "base" has no colour to take: the palette has no colours$/,
  );
});

test("a role takes, of the colours it has used least, the one least often with the design's others", () => {
  const names = ["base", "a"],
    ten = Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [`c${i}`, `#0000${i}0`]),
    ),
    all = Object.keys(ten);
  const make = (more) =>
    createGenerator({
      palette: { colours: ten },
      roles: { base: { from: all.slice(0, 5) }, a: { from: all.slice(5) } },
      layouts: { x: solid("base") },
      ...more,
    });
  const pairs = (list) =>
    new Set(list.map(({ colours: c }) => names.map((n) => c[n]).join())).size;
  const items = drafts(25),
    gen = make();
  const { collection } = gen.compose(items);
  const count = (list) => pairs(list.map((i) => i.design));
  // every pair once, or nearly
  assert.ok(count(collection) >= 23, `${count(collection)} pairs of 25`);
  assert.ok(count(make({ spread: false }).compose(items).collection) < 21);
  // stored designs count, however they came to be stored
  let one = [];
  for (const item of items) one = gen.compose([...one, item]).collection;
  assert.deepEqual(one, collection);
  assert.deepEqual(
    gen.compose([...collection.slice(0, 9), ...items.slice(9)]).collection,
    collection,
  );
  // options counts the designs before the item too: worked out from them, a's colour is the one it should be
  const tally = (list) => (c) => list.filter((x) => x === c).length;
  for (let n = 1; n < 25; n++) {
    const before = collection.slice(0, n).map((i) => i.design.colours),
      [{ colours: c }] = gen.options(collection.slice(0, n), "new", {
        count: 1,
      }),
      used = tally(before.map((d) => d.a)),
      beside = tally(before.filter((d) => d.base === c.base).map((d) => d.a)),
      free = all.slice(5).filter((x) => x !== before.at(-1).a),
      least = Math.min(...free.map(used)),
      few = free.filter((x) => used(x) === least);
    assert.ok(few.includes(c.a), `${n}: ${c.a}`);
    assert.equal(beside(c.a), Math.min(...few.map(beside)), `${n}: ${c.a}`);
  }
});

test("compose, options and refit keep a colour of a role the variant fixes or takes away, undrawn", () => {
  const g = make({
    roles: { ...roles, sheet: {} },
    variants: {
      fixed: { roles: { sheet: "#ffffff" } },
      gone: { roles: { sheet: null } },
    },
  });
  for (const variant of ["fixed", "gone"]) {
    const { collection } = g.compose([
      { id: "x", variant, design: { colours: { sheet: "pink" }, seed: 1 } },
    ]);
    const { colours: made } = collection[0].design;
    assert.equal(made.sheet, "pink");
    const [{ colours: kept }] = g.options(collection, "x", {
      keep: ["colours"],
      count: 1,
    });
    assert.deepEqual(kept, made);
    const stale = {
      ...collection[0],
      design: { ...collection[0].design, patterns: { field: "gone" } },
    };
    const { collection: refitted, renewed } = g.refit([stale]);
    assert.deepEqual(renewed, ["x"]);
    assert.deepEqual(refitted[0].design.colours, made);
  }
});

test("a colour stored for a role a neighbour doesn't draw has no part in the designs after it", () => {
  // `c` is drawn in a poster, and not in a card, which lacks it, or a sheet, which fixes it
  const g = make({
    roles: { base: {}, a: {}, c: {} },
    patterns: { flat: ground("a") },
    variants: {
      poster: {},
      card: { roles: { c: null } },
      sheet: { roles: { c: "#ffffff" } },
    },
  });
  const stored = (variant, seed, c) => ({
    id: `${variant}-${seed}`,
    variant,
    design: {
      colours: { base: "butter", a: "navy", ...(c && { c }) },
      patterns: { field: "flat" },
      seed,
    },
  });
  const after = (items, variant, id) =>
    g.compose([...items, { id, variant }]).collection.at(-1).design;
  for (let i = 0; i < 40; i++)
    for (const variant of ["card", "sheet"])
      for (const next of ["poster", "card", "sheet"]) {
        // as the design before, and as the one before in the variant with a poster between
        const between = stored("poster", 9, "brick");
        for (const rest of [[], [between]])
          assert.deepEqual(
            after([stored(variant, 1, "plum"), ...rest], next, `x${i}`),
            after([stored(variant, 1), ...rest], next, `x${i}`),
          );
        // the poster draws its c, so the card after it takes another
        const { base, a } = after([between], variant, `x${i}`).colours;
        for (const c of [base, a])
          assert.ok(!["butter", "navy", "brick"].includes(c));
      }
});
