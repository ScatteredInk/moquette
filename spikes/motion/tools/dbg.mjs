import { player, close } from "./frames.mjs";
import { designs } from "./designs.mjs";
const t = Date.now(); const lap = (m) => console.log(m, Date.now() - t);
const ds = designs("records", 3); lap("designs");
const r = ds[0].draw(); lap("draw");
const p = await player(r.svg); lap("player");
await p.frame(0); lap("f0"); await p.frame(0.5); lap("f1");
await p.close(); await close(); lap("closed");
