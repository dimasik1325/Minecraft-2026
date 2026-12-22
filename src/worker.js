import { Generator } from './gen.js';
import { mesh } from './mesher.js';
let gen = null, seed = null;
onmessage = ({ data: m }) => {
  if (m.t === 'gen') {
    if (!gen || seed !== m.seed) { gen = new Generator(m.seed); seed = m.seed; }
    const blocks = gen.chunk(m.cx, m.cz); postMessage({ t: 'gen', job: m.job, blocks }, [blocks.buffer]);
  } else {
    const r = mesh(m.chunks), tr = [r.light.buffer];
    for (const g of [r.solid, r.liquid]) if (g) tr.push(g.pos.buffer, g.uvl.buffer, g.lit.buffer, g.nrm.buffer, g.idx.buffer);
    postMessage({ t: 'mesh', job: m.job, r }, tr);
  }
};
