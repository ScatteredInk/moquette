// The roles most of the tests' looks have: a base, `count` accents that stand off it, a contrast colour, an ink and the
// colours that are the same in every design
import { createGenerator } from "../src/index.js";
import { DEFAULT_ROLES } from "../src/roles.js";

export const accentRoles = (count, { ink, ...fixed } = {}, least = 1.5) => ({
  base: {},
  ...Object.fromEntries(
    Array.from({ length: count }, (_, i) => [
      String.fromCharCode(97 + i),
      least > 1 ? { against: { base: least } } : {},
    ]),
  ),
  contrast: {},
  ink: ink ?? DEFAULT_ROLES.ink,
  ...fixed,
});

/** a look without variants as versions before 0.5 take it: its roles as accents, an ink and fixed colours */
export function formerLook({ roles = DEFAULT_ROLES, ...look }) {
  const { base: _, contrast: __, ink, ...others } = roles;
  const of = (type) =>
    Object.fromEntries(
      Object.entries(others).filter(([, role]) => typeof role === type),
    );
  return {
    ...look,
    ...(look.palette && {
      palette: { ...look.palette, ...(ink && { ink }), fixed: of("string") },
      accents: Object.keys(of("object")).length,
    }),
  };
}

/** a look of a version before 0.5 with the roles createGenerator's refusal prints, in place of what it refuses */
export function movedLook(look) {
  let message;
  try {
    createGenerator(look, { upgrading: true });
  } catch (e) {
    message = e.message;
  }
  const { accents: _, rules: __, palette, ...rest } = look;
  return {
    ...rest,
    palette: { colours: palette.colours },
    roles: JSON.parse(/^roles: (\{\n[\s\S]*?\n\})/m.exec(message)[1]),
  };
}

/** a design as versions before 0.5 write it: its colours as base, accents and contrast */
export function formerDesign({ colours, ...rest }) {
  const { base, contrast, ...accents } = colours;
  return {
    base,
    accents: Object.keys(accents)
      .sort()
      .map((role) => accents[role]),
    ...(contrast !== undefined && { contrast }),
    ...rest,
  };
}
