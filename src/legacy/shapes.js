// Outlines for the cover window.
export const SHAPES = ['circle', 'square', 'diamond', 'hexagon', 'arch'];

export function shapePath(kind, cx, cy, r) {
  switch (kind) {
    case 'circle': return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
    case 'square': return `M${cx - r * .88} ${cy - r * .88}h${r * 1.76}v${r * 1.76}h${-r * 1.76}Z`;
    case 'diamond': return `M${cx} ${cy - r * 1.12}L${cx + r * 1.12} ${cy}L${cx} ${cy + r * 1.12}L${cx - r * 1.12} ${cy}Z`;
    case 'hexagon': {
      const pts = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i + Math.PI / 6; return `${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)}`; });
      return `M${pts.join('L')}Z`;
    }
    case 'arch': return `M${cx - r * .9} ${cy + r}V${cy}a${r * .9} ${r * .9} 0 0 1 ${r * 1.8} 0V${cy + r}Z`;
    default: throw new Error(`"${kind}" is not a shape`);
  }
}
