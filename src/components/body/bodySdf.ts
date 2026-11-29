// Тело человека как поле расстояний (SDF): капсулы и эллипсоиды, плавно слитые smin.
// Из поля строится одна гладкая поверхность — стекло без швов на стыках рук, шеи и т. п.
// Координаты в метрах, ступни на y = 0.

type V3 = [number, number, number];
type Part =
  | { kind: 'ellipsoid'; c: V3; r: V3 }
  | { kind: 'capsule'; a: V3; b: V3; r: number };

export interface Proportions {
  knee: number;
  hip: number;
  waist: number;
  chest: number;
  shoulder: number;
  neck: number;
  chin: number;
  headC: number;
  head: V3;
  shoulderHalf: number;
  chestR: V3;
  waistR: V3;
  pelvisR: V3;
  neckR: number;
  thighR: number;
  shinR: number;
  upperArmR: number;
  foreArmR: number;
  armLen: number;
  blend: number;
}

export const ADULT: Proportions = {
  knee: 0.5,
  hip: 0.92,
  waist: 1.1,
  chest: 1.3,
  shoulder: 1.46,
  neck: 1.5,
  chin: 1.575,
  headC: 1.675,
  head: [0.094, 0.118, 0.104],
  shoulderHalf: 0.155,
  chestR: [0.162, 0.17, 0.098],
  waistR: [0.128, 0.13, 0.084],
  pelvisR: [0.158, 0.1, 0.094],
  neckR: 0.052,
  thighR: 0.071,
  shinR: 0.05,
  upperArmR: 0.043,
  foreArmR: 0.034,
  armLen: 1,
  blend: 0.045,
};

export const CHILD: Proportions = {
  knee: 0.29,
  hip: 0.55,
  waist: 0.67,
  chest: 0.81,
  shoulder: 0.92,
  neck: 0.95,
  chin: 1.0,
  headC: 1.11,
  head: [0.098, 0.116, 0.104],
  shoulderHalf: 0.108,
  chestR: [0.118, 0.12, 0.08],
  waistR: [0.108, 0.1, 0.074],
  pelvisR: [0.112, 0.072, 0.074],
  neckR: 0.04,
  thighR: 0.052,
  shinR: 0.037,
  upperArmR: 0.032,
  foreArmR: 0.026,
  armLen: 0.66,
  blend: 0.04,
};

function parts(p: Proportions): Part[] {
  const out: Part[] = [
    { kind: 'ellipsoid', c: [0, p.headC, 0], r: p.head },
    // челюсть и подбородок — голова сужается книзу, а не «лампочка»
    { kind: 'ellipsoid', c: [0, p.headC - p.head[1] * 0.42, p.head[2] * 0.18], r: [p.head[0] * 0.74, p.head[1] * 0.55, p.head[2] * 0.78] },
    { kind: 'capsule', a: [0, p.neck - 0.05, -0.005], b: [0, p.chin, 0.005], r: p.neckR },
    { kind: 'ellipsoid', c: [0, p.chest, 0], r: p.chestR },
    { kind: 'ellipsoid', c: [0, p.waist, 0], r: p.waistR },
    { kind: 'ellipsoid', c: [0, p.hip + 0.03, -0.005], r: p.pelvisR },
    { kind: 'capsule', a: [-p.shoulderHalf, p.shoulder, -0.005], b: [p.shoulderHalf, p.shoulder, -0.005], r: p.upperArmR + 0.008 },
  ];
  for (const s of [-1, 1]) {
    const sh = p.shoulderHalf;
    const L = p.armLen;
    const elbow: V3 = [s * (sh + 0.075 * L), p.shoulder - 0.29 * L, -0.012];
    const wrist: V3 = [s * (sh + 0.12 * L), p.shoulder - 0.55 * L, 0.025];
    const ankleY = 0.075 * (p.knee / ADULT.knee);
    out.push(
      { kind: 'capsule', a: [s * (sh + 0.012), p.shoulder - 0.01, -0.005], b: elbow, r: p.upperArmR },
      { kind: 'capsule', a: elbow, b: wrist, r: p.foreArmR },
      { kind: 'ellipsoid', c: [s * (sh + 0.132 * L), p.shoulder - 0.63 * L, 0.032], r: [0.026 * L + 0.006, 0.055 * L + 0.01, 0.015 * L + 0.004] },
      { kind: 'capsule', a: [s * 0.083 * (sh / ADULT.shoulderHalf), p.hip, 0], b: [s * 0.093 * (sh / ADULT.shoulderHalf), p.knee, 0.005], r: p.thighR },
      { kind: 'ellipsoid', c: [s * 0.095 * (sh / ADULT.shoulderHalf), p.knee - (p.knee - ankleY) * 0.3, -0.014], r: [p.shinR * 1.02, (p.knee - ankleY) * 0.24, p.shinR * 1.05] },
      { kind: 'capsule', a: [s * 0.095 * (sh / ADULT.shoulderHalf), p.knee, 0], b: [s * 0.1 * (sh / ADULT.shoulderHalf), ankleY, -0.008], r: p.shinR * 0.82 },
      { kind: 'capsule', a: [s * 0.1 * (sh / ADULT.shoulderHalf), ankleY * 0.5, -0.02], b: [s * 0.106 * (sh / ADULT.shoulderHalf), 0.028, 0.1 * (p.knee / ADULT.knee) + 0.01], r: p.shinR * 0.62 },
    );
  }
  return out;
}

const sdEllipsoid = (x: number, y: number, z: number, c: V3, r: V3) => {
  const px = x - c[0];
  const py = y - c[1];
  const pz = z - c[2];
  const ax = px / r[0], ay = py / r[1], az = pz / r[2];
  const bx = ax / r[0], by = ay / r[1], bz = az / r[2];
  const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
  const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
  return k1 === 0 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
};

const sdCapsule = (x: number, y: number, z: number, a: V3, b: V3, r: number) => {
  const pax = x - a[0];
  const pay = y - a[1];
  const paz = z - a[2];
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const baz = b[2] - a[2];
  const h = Math.min(1, Math.max(0, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
};

const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

export function bodyBounds(p: Proportions) {
  const halfW = p.shoulderHalf + 0.13 * p.armLen + 0.06;
  // запас по краям: MarchingCubes не строит поверхность в крайних ячейках сетки
  const top = p.headC + p.head[1];
  return { center: [0, top / 2, 0.01] as V3, half: [halfW + 0.03, top / 2 + 0.09, 0.19] as V3 };
}

function sdBody(list: Part[], k: number, x: number, y: number, z: number) {
  let d = 1e9;
  for (let i = 0; i < list.length; i++) {
    const part = list[i];
    const di = part.kind === 'ellipsoid' ? sdEllipsoid(x, y, z, part.c, part.r) : sdCapsule(x, y, z, part.a, part.b, part.r);
    d = i === 0 ? di : smin(d, di, k);
  }
  return d;
}

/**
 * Заполняет поле значений -sdf для сетки res³ внутри bounds.
 * Сначала грубая сетка (шаг 4), точный расчёт — только у поверхности: так в 5–8 раз быстрее.
 */
export function fillField(field: Float32Array, res: number, p: Proportions) {
  const list = parts(p);
  const { center, half } = bodyBounds(p);
  const hs = res / 2;
  const wx = (x: number) => center[0] + ((x - hs) / hs) * half[0];
  const wy = (y: number) => center[1] + ((y - hs) / hs) * half[1];
  const wz = (z: number) => center[2] + ((z - hs) / hs) * half[2];
  const S = 4;
  const cres = Math.ceil(res / S) + 1;
  const coarse = new Float32Array(cres * cres * cres);
  for (let z = 0; z < cres; z++)
    for (let y = 0; y < cres; y++)
      for (let x = 0; x < cres; x++) coarse[x + y * cres + z * cres * cres] = sdBody(list, p.blend, wx(x * S), wy(y * S), wz(z * S));
  // запас: половина диагонали грубой ячейки
  const margin = Math.sqrt((half[0] / hs) ** 2 + (half[1] / hs) ** 2 + (half[2] / hs) ** 2) * S;
  for (let z = 0; z < res; z++) {
    const cz = Math.round(z / S);
    for (let y = 0; y < res; y++) {
      const cy = Math.round(y / S);
      for (let x = 0; x < res; x++) {
        const c = coarse[Math.round(x / S) + cy * cres + cz * cres * cres];
        const d = Math.abs(c) > margin ? c : sdBody(list, p.blend, wx(x), wy(y), wz(z));
        field[x + y * res + z * res * res] = -d * 100;
      }
    }
  }
}
