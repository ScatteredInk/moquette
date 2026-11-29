# cover-composer

Seeded, deterministic SVG covers, drawn from a palette you supply.

Every output comes from a **look**: a small, readable record of named choices that can be saved and drawn again exactly. Leave anything out and the generator fills it in, keeping clear of the look before it.

```js
import { createGenerator } from 'cover-composer';

const gen = createGenerator({
  colours: { teal: '#0fa3a3', navy: '#1d2a6b', lemon: '#f2ee6a', pink: '#ff8fb1', mint: '#86e3c3', red: '#e8402a' /* … */ },
  loud: ['teal', 'red'],          // used sparingly
});

const looks = gen.compose([       // oldest first; a new entry never changes the ones before it
  { seed: 'first-post' },
  { seed: 'second-post', pinned: { base: 'navy', motifs: { top: 'zigzag' } } },
]);

gen.spine(looks[0], 60, 300);             // SVG string
gen.face(looks[0], 200, 320, imageUrl);   // { svg, titleTop }
gen.header(looks[0], 1200, 300);
gen.frame(looks[0], 400, 300);
gen.rule(looks[0], 600);
```

## Where this is going

The current generator (`src/legacy/`) has a fixed vocabulary of ten motifs and five window shapes. The aim is a composer where you assemble your own generator from:

- **palette**: yours, always
- **shapes**: geometric primitives
- **patterns**: rules for how shapes fit together (repetition, transformation, alternation, progression, controlled variation)
- **layouts**: how a surface divides into regions, the cover window included

choosing any subset, so that every generator has its own house style. The legacy motifs will become pattern recipes, and saved looks will be migrated.

```sh
npm test
```

## Licence

MIT
