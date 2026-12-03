import { test } from "node:test";
import assert from "node:assert/strict";
import { createGenerator } from "../src/index.js";
import { INDIGO, GEOMETRIC, SIZES } from "../examples/alternatives/index.js";

const GENERATORS = { indigo: INDIGO, geometric: GEOMETRIC };
const run = (gen, name) =>
  gen
    .compose(Array.from({ length: 12 }, (_, i) => ({ id: `${name}-${i}` })))
    .collection.map((item) => item.design);

test("every layout draws every design in a composed run, and anchors fall inside the surface", () => {
  for (const [name, config] of Object.entries(GENERATORS)) {
    const gen = createGenerator(config);
    for (const L of run(gen, name))
      for (const [layout, [w, h]] of Object.entries(SIZES)) {
        const { svg, anchors } = gen.draw({ id: "item", design: L }, layout, {
          size: [w, h],
        });
        assert.ok(svg.length > 200, `${name} ${layout} drew almost nothing`);
        for (const [a, box] of Object.entries(anchors)) {
          assert.ok(
            box.x >= 0 &&
              box.y >= 0 &&
              box.x + box.w <= w + 0.01 &&
              box.y + box.h <= h + 0.01,
            `${name} ${layout} anchor ${a} falls outside: ${JSON.stringify(box)}`,
          );
        }
      }
  }
});

test("layouts written as plain data draw identically to ones built in JS", () => {
  for (const [name, config] of Object.entries(GENERATORS)) {
    const js = createGenerator(config),
      data = createGenerator(JSON.parse(JSON.stringify(config)));
    const designs = run(js, name);
    assert.deepEqual(run(data, name), designs);
    for (const L of designs.slice(0, 4))
      for (const [layout, [w, h]] of Object.entries(SIZES)) {
        assert.equal(
          data.draw({ id: "item", design: L }, layout, { size: [w, h] }).svg,
          js.draw({ id: "item", design: L }, layout, { size: [w, h] }).svg,
          `${name} ${layout}`,
        );
      }
  }
});

test("the two generators keep to their own subsets", () => {
  const indigo = createGenerator(INDIGO),
    geometric = createGenerator(GEOMETRIC);
  const used = (gen, name) =>
    new Set(run(gen, name).flatMap((L) => Object.values(L.patterns)));
  for (const p of used(indigo, "indigo"))
    assert.ok(
      indigo.vocabulary.patterns.includes(p) &&
        !geometric.vocabulary.patterns.includes(p),
      p,
    );
  for (const p of used(geometric, "geometric"))
    assert.ok(
      geometric.vocabulary.patterns.includes(p) &&
        !indigo.vocabulary.patterns.includes(p),
      p,
    );
});

test("a text anchor is reported for the layouts that have one", () => {
  const gen = createGenerator(INDIGO),
    [L] = run(gen, "indigo");
  assert.deepEqual(
    gen.draw({ id: "item", design: L }, "poster", { size: [420, 594] }).anchors
      .text,
    {
      x: 0,
      y: 368.28,
      w: 420,
      h: 225.72,
    },
  );
  assert.ok(
    gen.draw({ id: "item", design: L }, "card-front", { size: [340, 200] })
      .anchors.text,
  );
});
