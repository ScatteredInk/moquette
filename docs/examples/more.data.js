// The two example generators across their layouts.
import * as alternatives from '../../examples/alternatives/gallery.mjs';

export default {
  load() {
    return { alternatives: alternatives.section(), alternativesCss: alternatives.css };
  },
};
