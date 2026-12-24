// SPIKE. Designs nobody chose: new items composed in the example looks, with made-up text.
import { readFileSync } from "node:fs";
import { load, animate } from "../motion/spikes/motion/animate.mjs";
const EX = new URL("../motion/examples/", import.meta.url).pathname;
const DOCS = new URL("../motion/docs/public/", import.meta.url).pathname;
const A = "Quiet Second Northern Borrowed Slow Electric Paper Winter Copper Hollow Bright Salt Common Narrow Open Distant Little Marble Velvet Seven Broken Golden Early Late Hidden Plain Silver Wild Lost".split(" ");
const B = "Harbour Signal Garden Engine Letters Weather Station Orchard Circuit Meadow Lantern Bridges Almanac Rooms Tides Machines Windows Ledger Atlas Kitchen Parade Fieldwork Mirrors Railway Chorus Stairs Rivers Clocks Maps Voices".split(" ");
const N = "Ada Moreno|Tobias Finch|Imani Clarke|Per Lindqvist|Rosa Whitlock|Kenji Abbot|Maud Ferreira|Lionel Osei|Greta Thorne|Samir Haddad".split("|");
const pick = (list, k) => list[k % list.length];
export const LOOKS = ["records", "books", "concerts", "socials"];
/** `count` items × layouts in turn for one look: `[{ look, id, layout, title, words, draw() }]` */
export function designs(look, count, opts = {}) {
  const { gen, config } = load(`${EX}${look}.json`);
  const base = JSON.parse(readFileSync(`${EX}${look}.collection.json`, "utf8"));
  const layouts = Object.keys(config.layouts).filter((l) => l !== "mark");
  const items = [];
  for (let k = 0; k < count; k++) {
    const title = `${pick(A, k * 7 + 3)} ${pick(B, k * 11 + 5)}`, name = pick(N, k * 3 + 1);
    const from = base[k % base.length];
    const text = look === "records" ? { title, artist: name } : look === "books" ? { title, author: name }
      : look === "socials" ? { title: `${title} and the ${pick(B, k * 5 + 2).toLowerCase()}`, site: from.text.site }
      : { ...from.text, performer: name, name2: name, duo1: name };
    const { design, id, ...rest } = from;
    items.push({ ...rest, id: `unseen-${k}`, text, show: look === "concerts" ? name : text.title });
  }
  const { collection } = gen.compose([...base, ...items.map(({ show, ...i }) => i)]);
  const images = (path) => new Uint8Array(readFileSync(path.startsWith("/") ? `${DOCS}${path.slice(1)}` : `${EX}${path}`));
  return items.map((it, k) => {
    const item = collection[base.length + k], layout = layouts[k % layouts.length];
    const FIELDS = look === "concerts" ? ["performer", "name2", "duo1", "duo2", "name1"] : ["title"];
    // the title's lines as the layout sets them: `{ text, box: [x, y, w, h], rotate }`
    const lines = () => gen.geometry(item, layout).regions.filter((r) => r.lines && FIELDS.includes(r.field)).flatMap((r) => r.lines.map((l) => ({ text: l.text, box: l.box, rotate: r.rotate || 0 })));
    return { look, id: item.id, layout, title: it.show, lines, draw: () => animate(gen, item, layout, { images, ...opts }) };
  });
}
