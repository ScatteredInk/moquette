# Looks

A look is what every item in a series shares: the object given to `createGenerator`, and the config file the [CLI](../guide/cli.html) reads. Nodes are given in their JSON form; the constructor functions, linked from each node, return the same objects. A type that ends "or a value" also takes a value node. American spellings are accepted: `color` for `colour`, `ruleColor` for `ruleColour`, `'center'` for `'centre'` and `'miter'` for `'mitre'`.

<!-- generated -->

## Limitations

- Gradients.
- Alpha in colours; a node takes `opacity`.
- Blend modes, except the multiply `overprint` gives; shadows or blur.
- Elliptical arcs and relative path commands: shapes use straight lines, circular arcs, and cubic and quadratic curves with absolute points.
- Dashed shape outlines, strokes of varying width, or joins other than mitred.
- Text at angles other than 0, 90 and 270, except in a turned cutout; text along a path, outlined, or in right-to-left or complex scripts.
- System or web fonts, or bold and italic other than by another font file.
- Animation, or output other than SVG and PNG.
