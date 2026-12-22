// What changes and changesSince return, for comparing with deepEqual: the entries given, each list left out empty
const lists = (entry) => ({ layouts: [], errors: [], unsized: [], ...entry });
/** { fixed, items } from the items' entries and the fixed layouts' */
export const listed = (items = [], fixed = {}) => ({
  fixed: lists(fixed),
  items: items.map(lists),
});
