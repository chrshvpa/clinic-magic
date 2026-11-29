// Стилизованные органы. Каждая группа — отдельный материал, его свечение меняется по скроллу.
import {
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TorusKnotGeometry,
  TubeGeometry,
  CylinderGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';

export type OrganId = 'brain' | 'spine' | 'ent' | 'lungs' | 'heart' | 'belly' | 'pelvis';

export interface OrganGroup {
  id: OrganId;
  group: Group;
  material: MeshStandardMaterial;
}

const COLORS: Record<OrganId, string> = {
  brain: '#f0abfc',
  spine: '#e2e8f0',
  ent: '#fcd34d',
  lungs: '#7dd3fc',
  heart: '#fb7185',
  belly: '#86efac',
  pelvis: '#fda4af',
};

function material(id: OrganId) {
  const c = new Color(COLORS[id]);
  return new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.4, roughness: 0.35, metalness: 0.05 });
}

function ellipsoid(r: [number, number, number], seg = 32) {
  const g = new SphereGeometry(1, seg, Math.round(seg * 0.75));
  g.scale(r[0], r[1], r[2]);
  return g;
}

/** Мозг: сфера с «извилинами» и продольной бороздой */
function brainGeometry() {
  const g = new SphereGeometry(1, 72, 54);
  const pos = g.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let d = Math.sin(9 * v.x + 2) * Math.sin(11 * v.y) * Math.sin(10 * v.z + 1) * 0.06;
    d += Math.sin(23 * v.x) * Math.sin(19 * v.y + 1) * Math.sin(21 * v.z) * 0.03;
    const groove = Math.abs(v.x) < 0.07 && v.y > -0.2 ? (1 - Math.abs(v.x) / 0.07) * 0.12 : 0;
    v.multiplyScalar(1 + d - groove);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.scale(0.084, 0.068, 0.094);
  g.computeVertexNormals();
  return g;
}

function heartGeometry() {
  const s = new Shape();
  s.moveTo(5, 5);
  s.bezierCurveTo(5, 5, 4, 0, 0, 0);
  s.bezierCurveTo(-6, 0, -6, 7, -6, 7);
  s.bezierCurveTo(-6, 11, -3, 15.4, 5, 19);
  s.bezierCurveTo(12, 15.4, 16, 11, 16, 7);
  s.bezierCurveTo(16, 7, 16, 0, 10, 0);
  s.bezierCurveTo(7, 0, 5, 5, 5, 5);
  const g: BufferGeometry = new ExtrudeGeometry(s, { depth: 5, bevelEnabled: true, bevelThickness: 3, bevelSize: 2.5, bevelSegments: 8, curveSegments: 24 });
  g.center();
  g.rotateZ(Math.PI);
  g.scale(0.0042, 0.0042, 0.0042);
  return g;
}

export function createOrgans(): OrganGroup[] {
  const groups: OrganGroup[] = [];
  const add = (id: OrganId, meshes: Object3D[]) => {
    const group = new Group();
    group.name = id;
    meshes.forEach((m) => group.add(m));
    groups.push({ id, group, material: (meshes[0] as Mesh).material as MeshStandardMaterial });
  };

  // Мозг
  {
    const m = material('brain');
    const brain = new Mesh(brainGeometry(), m);
    brain.position.set(0, 1.695, -0.004);
    add('brain', [brain]);
  }

  // Позвоночник: позвонки по лёгкой S-кривой
  {
    const m = material('spine');
    const count = 24;
    const spine = new InstancedMesh(new BoxGeometry(0.03, 0.014, 0.024), m, count);
    const o = new Object3D();
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const y = 0.96 + t * 0.58;
      o.position.set(0, y, -0.06 + Math.sin(t * Math.PI * 1.6) * 0.012);
      o.scale.setScalar(1.15 - t * 0.45);
      o.updateMatrix();
      spine.setMatrixAt(i, o.matrix);
    }
    add('spine', [spine]);
  }

  // ЛОР: уши, гортань и трахея
  {
    const m = material('ent');
    const ears = [-1, 1].map((s) => {
      const ear = new Mesh(new TorusGeometry(0.02, 0.0065, 12, 32), m);
      ear.position.set(s * 0.097, 1.668, -0.004);
      ear.rotation.y = Math.PI / 2;
      ear.scale.set(1, 1.35, 1);
      return ear;
    });
    const trachea = new Mesh(new CylinderGeometry(0.014, 0.014, 0.17, 20), m);
    trachea.position.set(0, 1.5, 0.012);
    const larynx = new Mesh(new TorusGeometry(0.019, 0.008, 12, 28), m);
    larynx.position.set(0, 1.56, 0.016);
    larynx.rotation.x = Math.PI / 2;
    add('ent', [...ears, trachea, larynx]);
  }

  // Лёгкие
  {
    const m = material('lungs');
    const lungs = [-1, 1].map((s) => {
      const l = new Mesh(ellipsoid([0.064, 0.12, 0.058]), m);
      l.position.set(s * 0.074, 1.33, -0.008);
      l.rotation.z = s * -0.12;
      return l;
    });
    add('lungs', lungs);
  }

  // Сердце
  {
    const m = material('heart');
    const heart = new Mesh(heartGeometry(), m);
    heart.position.set(0.022, 1.3, 0.05);
    heart.rotation.set(0.15, 0.2, 0.42);
    add('heart', [heart]);
  }

  // Живот: желудок, печень, кишечник, почки
  {
    const m = material('belly');
    const stomach = new Mesh(ellipsoid([0.058, 0.04, 0.034]), m);
    stomach.position.set(0.048, 1.142, 0.02);
    stomach.rotation.z = 0.55;
    const liver = new Mesh(ellipsoid([0.078, 0.04, 0.045]), m);
    liver.position.set(-0.052, 1.17, 0.012);
    liver.rotation.z = -0.25;
    const gut = new Mesh(new TorusKnotGeometry(1, 0.3, 200, 16, 2, 7), m);
    gut.scale.set(0.052, 0.046, 0.03);
    gut.position.set(0, 1.025, 0.02);
    const kidneys = [-1, 1].map((s) => {
      const k = new Mesh(ellipsoid([0.022, 0.034, 0.018], 20), m);
      k.position.set(s * 0.062, 1.1, -0.045);
      return k;
    });
    add('belly', [stomach, liver, gut, ...kidneys]);
  }

  // Малый таз: матка, трубы, яичники
  {
    const m = material('pelvis');
    const uterus = new Mesh(ellipsoid([0.028, 0.034, 0.022]), m);
    uterus.position.set(0, 0.935, 0.02);
    const parts: Object3D[] = [uterus];
    for (const s of [-1, 1]) {
      const curve = new CatmullRomCurve3([
        new Vector3(s * 0.02, 0.958, 0.02),
        new Vector3(s * 0.045, 0.972, 0.022),
        new Vector3(s * 0.062, 0.955, 0.02),
      ]);
      parts.push(new Mesh(new TubeGeometry(curve, 24, 0.0045, 8, false), m));
      const ovary = new Mesh(ellipsoid([0.012, 0.009, 0.009], 16), m);
      ovary.position.set(s * 0.066, 0.944, 0.02);
      parts.push(ovary);
    }
    add('pelvis', parts);
  }

  return groups;
}
