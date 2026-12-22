// A typedoc plugin: gives the API reference's properties the defaults of src/defaults.js, the table the drawing code reads,
// so the API pages and the Looks page show the same defaults from one source.
import { Converter, ReflectionKind } from "typedoc";
import { DEFAULTS } from "../src/defaults.js";
import { written } from "./looks-reference.mjs";

// the table's groups that aren't kinds of node, by the type that holds their keys
const GROUPS = {
  NodeOptions: "node",
  LayoutOptions: "layout",
  ShapePart: "part",
  GeneratorConfig: "look",
  PaletteOptions: "palette",
  ColourRules: "rules",
};

/** @param {import('typedoc').Application} app */
export function load(app) {
  app.converter.on(Converter.EVENT_RESOLVE_BEGIN, (context) => {
    for (const property of context.project.getReflectionsByKind(
      ReflectionKind.Property,
    )) {
      const owner = property.parent?.name ?? "";
      const group =
        GROUPS[owner] ??
        (/^[A-Z]\w*Node$/.test(owner)
          ? `${owner[0].toLowerCase()}${owner.slice(1, -4)}`
          : undefined);
      const table = DEFAULTS[group];
      if (table && Object.hasOwn(table, property.name))
        property.defaultValue = written(table[property.name]);
    }
  });
}
