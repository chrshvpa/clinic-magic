// Границы узлов GLB в мировых координатах: node scripts/model-bounds.mjs file.glb
import { NodeIO } from '@gltf-transform/core';
import { getBounds } from '@gltf-transform/functions';
const doc = await new NodeIO().read(process.argv[2]);
for (const n of doc.getRoot().listNodes()) {
  if (!n.getMesh()) continue;
  const b = getBounds(n);
  const f = (v) => v.map((x) => x.toFixed(3)).join(', ');
  const mesh = n.getMesh();
  const morphs = mesh.listPrimitives()[0].listTargets().length;
  const mat = mesh.listPrimitives()[0].getMaterial();
  console.log(n.getName().padEnd(11), 'min', f(b.min), ' max', f(b.max), ' c', f(b.min.map((m, i) => (m + b.max[i]) / 2)), morphs ? `morph:${morphs}` : '', mat?.getName(), mat?.getBaseColorFactor().map((x) => x.toFixed(2)).join(','));
}
