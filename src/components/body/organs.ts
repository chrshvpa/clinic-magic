// Части моделей adult.glb / child.glb: оболочка тела и органы, сгруппированные по направлениям клиники.
import { BufferAttribute, BufferGeometry, Box3, Matrix3, Vector3, type Mesh, type Object3D } from 'three';

export type OrganId = 'brain' | 'spine' | 'ent' | 'lungs' | 'heart' | 'belly' | 'pelvis';

export interface Part {
  /** узел модели */
  name: string;
  /** группа для свечения; у оболочки тела — null */
  organ: OrganId | null;
  color: string;
  /** геометрия в координатах модели (ступни на Y=0, метры) */
  geometry: BufferGeometry;
  center: Vector3;
  /** сколько точек облака на эту часть при полном качестве */
  points: number;
}

/** Узел модели → группа, цвет голограммы и плотность облака */
const ADULT: Record<string, { organ: OrganId | null; color: string; points: number }> = {
  body: { organ: null, color: '#5eead4', points: 52000 },
  brain: { organ: 'brain', color: '#e879f9', points: 7000 },
  spine: { organ: 'spine', color: '#e2e8f0', points: 3500 },
  ears: { organ: 'ent', color: '#fde047', points: 900 },
  throat: { organ: 'ent', color: '#facc15', points: 1400 },
  lungs: { organ: 'lungs', color: '#38bdf8', points: 9000 },
  heart: { organ: 'heart', color: '#fb7185', points: 5000 },
  stomach: { organ: 'belly', color: '#a3e635', points: 1800 },
  liver: { organ: 'belly', color: '#4ade80', points: 2400 },
  intestines: { organ: 'belly', color: '#bef264', points: 5000 },
  kidneys: { organ: 'belly', color: '#34d399', points: 1200 },
  uterus: { organ: 'pelvis', color: '#f472b6', points: 1600 },
};

const CHILD: Record<string, { organ: OrganId | null; color: string; points: number }> = {
  body: { organ: null, color: '#fcd34d', points: 26000 },
  heart: { organ: 'heart', color: '#fb923c', points: 2500 },
};

/** Первый меш внутри узла с данным именем */
function findMesh(root: Object3D, name: string): Mesh | undefined {
  let found: Mesh | undefined;
  root.getObjectByName(name)?.traverse((o) => {
    if (!found && (o as Mesh).isMesh) found = o as Mesh;
  });
  return found;
}

/** Переносит сжатую (квантованную) геометрию в обычные float-координаты модели */
function toModelSpace(mesh: Mesh) {
  const m = mesh.matrixWorld;
  const nm = new Matrix3().getNormalMatrix(m);
  const src = mesh.geometry;
  const p = src.attributes.position;
  const n = src.attributes.normal;
  const pos = new Float32Array(p.count * 3);
  const nor = new Float32Array(p.count * 3);
  const v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(m);
    pos.set([v.x, v.y, v.z], i * 3);
    if (n) {
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      nor.set([v.x, v.y, v.z], i * 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  if (src.index) g.setIndex(src.index.clone());
  if (n) g.setAttribute('normal', new BufferAttribute(nor, 3));
  else g.computeVertexNormals();
  return g;
}

export function extractParts(root: Object3D, kind: 'adult' | 'child'): Part[] {
  root.updateMatrixWorld(true);
  const spec = kind === 'adult' ? ADULT : CHILD;
  const parts: Part[] = [];
  for (const [name, s] of Object.entries(spec)) {
    const mesh = findMesh(root, name);
    if (!mesh) {
      if (name === 'body') throw new Error(`В модели ${kind} нет узла body`);
      continue;
    }
    const geometry = toModelSpace(mesh);
    const center = new Box3().setFromBufferAttribute(geometry.attributes.position as BufferAttribute).getCenter(new Vector3());
    parts.push({ name, organ: s.organ, color: s.color, geometry, center, points: s.points });
  }
  return parts;
}
