// The two example generators across their layouts, and the side-projects tapes before and after migration.
import * as alternatives from '../../examples/alternatives/gallery.mjs';
import * as tapes from '../../examples/tapes/compare.mjs';

export default {
  load() {
    return { alternatives: alternatives.section(), alternativesCss: alternatives.css, tapes: tapes.section(), tapesCss: tapes.css };
  },
};
