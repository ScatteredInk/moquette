// Small object and string helpers shared by the modules.

/**
 * a property only if the object itself has it, so names like "constructor" or "toString" don't reach the prototype
 * @internal
 */
export const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined);

/**
 * a value made safe for an XML attribute in double quotes
 * @internal
 */
export const attr = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/**
 * an object and everything inside it made read-only, for constants shared by every generator
 * @internal
 */
export const deepFreeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); } return o; };
