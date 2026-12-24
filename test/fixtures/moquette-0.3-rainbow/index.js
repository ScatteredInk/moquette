// A previous version for the CLI's changes --since: moquette 0.3.0 (the moquette-0.3 alias), drawing the records look
// with the rainbow pattern's rings stepping from .12 in place of .1, so telephone-exchange, the record that uses it,
// draws differently from this version.
import { createGenerator as previous } from "moquette-0.3";
import { formerLook } from "../../look-roles.js";

export function createGenerator(look) {
  const patterns = structuredClone(look.patterns);
  patterns.rainbow.children[1].step.of.min = 0.12;
  return previous(formerLook({ ...look, patterns }));
}
