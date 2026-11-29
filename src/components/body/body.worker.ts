// Строит сетку тела в отдельном потоке, чтобы не подвешивать страницу.
import { MeshBasicMaterial } from 'three';
import { MarchingCubes } from 'three/examples/jsm/objects/MarchingCubes.js';
import { ADULT, CHILD, bodyBounds, fillField } from './bodySdf';

self.onmessage = (e: MessageEvent<{ kind: 'adult' | 'child'; res: number }>) => {
  const { kind, res } = e.data;
  const p = kind === 'adult' ? ADULT : CHILD;
  const mc = new MarchingCubes(res, new MeshBasicMaterial(), false, false, 260000);
  mc.isolation = 0;
  fillField(mc.field, res, p);
  mc.update();
  const n = mc.count * 3;
  const position = mc.positionArray.slice(0, n);
  const normal = mc.normalArray.slice(0, n);
  const { center, half } = bodyBounds(p);
  (self as unknown as Worker).postMessage({ kind, position, normal, center, half }, [position.buffer, normal.buffer]);
};
