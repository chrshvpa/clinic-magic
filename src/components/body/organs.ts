// Органы из модели adult.glb. Узлы сгруппированы по направлениям клиники,
// у каждой группы своё свечение, которое меняется по скроллу.
import { Color, Mesh, MeshStandardMaterial, type Object3D } from 'three';

export type OrganId = 'brain' | 'spine' | 'ent' | 'lungs' | 'heart' | 'belly' | 'pelvis';

export interface OrganGroup {
  id: OrganId;
  meshes: Mesh[];
  materials: MeshStandardMaterial[];
}

/** Узел модели → группа и собственный оттенок */
const NODES: Record<string, { id: OrganId; color: string }> = {
  brain: { id: 'brain', color: '#d96bc8' },
  spine: { id: 'spine', color: '#d9cba3' },
  ears: { id: 'ent', color: '#f5b82e' },
  throat: { id: 'ent', color: '#f2c14e' },
  lungs: { id: 'lungs', color: '#4fb3e0' },
  heart: { id: 'heart', color: '#f0384f' },
  stomach: { id: 'belly', color: '#e8875a' },
  liver: { id: 'belly', color: '#b8475a' },
  intestines: { id: 'belly', color: '#e9a77f' },
  kidneys: { id: 'belly', color: '#c9507a' },
  uterus: { id: 'pelvis', color: '#e05a9e' },
};

export function organMaterial(color: string) {
  const c = new Color(color);
  const m = new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.4, roughness: 0.38, metalness: 0.04 });
  m.userData.base = c.clone();
  return m;
}

/** Находит органы в загруженной модели и ставит им материалы со свечением. */
export function collectOrgans(root: Object3D): OrganGroup[] {
  const groups = new Map<OrganId, OrganGroup>();
  root.traverse((o) => {
    const spec = NODES[o.name];
    if (!spec) return;
    // узел может быть самим мешем или группой с мешами внутри
    o.traverse((child) => {
      const mesh = child as Mesh;
      if (!mesh.isMesh) return;
      const material = organMaterial(spec.color);
      mesh.material = material;
      mesh.userData.organ = spec.id;
      let g = groups.get(spec.id);
      if (!g) groups.set(spec.id, (g = { id: spec.id, meshes: [], materials: [] }));
      g.meshes.push(mesh);
      g.materials.push(material);
    });
  });
  return [...groups.values()];
}

/** Первый меш внутри узла с данным именем */
export function findMesh(root: Object3D, name: string): Mesh | undefined {
  let found: Mesh | undefined;
  root.getObjectByName(name)?.traverse((o) => {
    if (!found && (o as Mesh).isMesh) found = o as Mesh;
  });
  return found;
}
