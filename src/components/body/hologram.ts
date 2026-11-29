// Голограмма-рентген: облако светящихся точек с поверхности модели и прозрачный контур-френель.
// Всё рисуется аддитивно, без глубины, поэтому органы видны сквозь тело.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';

/** Общие для всей сцены uniform-ы: время, высота луча сканера, сборка фигуры, плотность пикселей */
export interface Shared {
  uTime: { value: number };
  uScanY: { value: number };
  uAssemble: { value: number };
  uPixelRatio: { value: number };
}

export const createShared = (): Shared => ({
  uTime: { value: 0 },
  uScanY: { value: -1 },
  uAssemble: { value: 0 },
  uPixelRatio: { value: 1 },
});

export interface Holo {
  intensity: { value: number };
  pulse: { value: number };
}

const POINTS_VERT = /* glsl */ `
  uniform float uTime, uScanY, uAssemble, uPixelRatio, uSize, uPulse;
  uniform vec3 uCenter;
  attribute float aRand;
  attribute vec3 aStart;
  varying float vTw;
  varying float vScan;
  void main() {
    vec3 p = uCenter + (position - uCenter) * (1.0 + uPulse);
    // сборка: каждая точка прилетает со своей задержкой
    float k = clamp(uAssemble * 1.5 - aRand * 0.5, 0.0, 1.0);
    k = k * k * (3.0 - 2.0 * k);
    p = mix(aStart, p, k);
    p += 0.0012 * vec3(sin(uTime * 1.3 + aRand * 50.0), cos(uTime * 1.1 + aRand * 70.0), sin(uTime * 0.9 + aRand * 30.0));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    vTw = (0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * (1.2 + aRand * 2.8) + aRand * 60.0), 2.0)) * k;
    vScan = exp(-pow((position.y - uScanY) / 0.012, 2.0));
    gl_PointSize = uSize * uPixelRatio * (0.55 + aRand * 0.9) * (1.0 + vScan * 0.5) / -mv.z;
  }
`;

const POINTS_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying float vTw;
  varying float vScan;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d);
    a *= a;
    vec3 c = mix(uColor, vec3(1.0), vScan * 0.5) * (uIntensity * vTw + vScan * 0.5);
    gl_FragColor = vec4(c * a, 1.0);
  }
`;

const SHELL_VERT = /* glsl */ `
  uniform float uPulse;
  uniform vec3 uCenter;
  varying vec3 vN;
  varying vec3 vV;
  varying float vY;
  void main() {
    vec3 p = uCenter + (position - uCenter) * (1.0 + uPulse);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    vY = position.y;
    gl_Position = projectionMatrix * mv;
  }
`;

const SHELL_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity, uScanY, uAssemble, uPower, uBase, uTime;
  varying vec3 vN;
  varying vec3 vV;
  varying float vY;
  void main() {
    float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPower);
    float scan = exp(-pow((vY - uScanY) / 0.004, 2.0)) + exp(-pow((vY - uScanY) / 0.04, 2.0)) * 0.08;
    // тонкие горизонтальные «строки развёртки», как у голограммы
    float lines = 0.88 + 0.12 * sin(vY * 700.0 - uTime * 2.0);
    vec3 c = uColor * ((f + uBase) * uIntensity * lines + scan * 1.2);
    gl_FragColor = vec4(c * uAssemble * uAssemble, 1.0);
  }
`;

function additive<T extends ShaderMaterial>(m: T) {
  m.transparent = true;
  m.depthWrite = false;
  m.blending = AdditiveBlending;
  return m;
}

/** Облако точек, равномерно разбросанных по поверхности геометрии */
export function holoPoints(geometry: BufferGeometry, count: number, color: string, center: Vector3, shared: Shared, size: number) {
  const sampler = new MeshSurfaceSampler(new Mesh(geometry, new MeshBasicMaterial())).build();
  const pos = new Float32Array(count * 3);
  const start = new Float32Array(count * 3);
  const rand = new Float32Array(count);
  const v = new Vector3();
  const dir = new Vector3();
  for (let i = 0; i < count; i++) {
    sampler.sample(v);
    pos.set([v.x, v.y, v.z], i * 3);
    // откуда точка прилетает при сборке: разлёт вокруг фигуры
    dir.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5).normalize();
    // проявляется почти на месте: сюда прилетают точки листа с первого экрана
    const r = 0.03 + Math.random() * 0.09;
    start.set([v.x + dir.x * r, v.y + dir.y * r, v.z + dir.z * r], i * 3);
    rand[i] = Math.random();
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aStart', new BufferAttribute(start, 3));
  g.setAttribute('aRand', new BufferAttribute(rand, 1));
  const intensity = { value: 1 };
  const pulse = { value: 0 };
  const material = additive(
    new ShaderMaterial({
      uniforms: { ...shared, uColor: { value: new Color(color) }, uIntensity: intensity, uSize: { value: size }, uCenter: { value: center }, uPulse: pulse },
      vertexShader: POINTS_VERT,
      fragmentShader: POINTS_FRAG,
    }),
  );
  const points = new Points(g, material);
  points.frustumCulled = false;
  return { object: points, intensity, pulse };
}

/** Прозрачная оболочка: светится только по краю силуэта, плюс линия сканера */
export function holoShell(geometry: BufferGeometry, color: string, center: Vector3, shared: Shared, power: number, base: number, pulse: { value: number }) {
  const intensity = { value: 1 };
  const material = additive(
    new ShaderMaterial({
      uniforms: {
        ...shared,
        uColor: { value: new Color(color) },
        uIntensity: intensity,
        uCenter: { value: center },
        uPulse: pulse,
        uPower: { value: power },
        uBase: { value: base },
      },
      vertexShader: SHELL_VERT,
      fragmentShader: SHELL_FRAG,
      side: DoubleSide,
    }),
  );
  return { object: new Mesh(geometry, material), intensity };
}
