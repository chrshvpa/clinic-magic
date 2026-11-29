// Лист ольхи из точек на первом экране. При прокрутке точки отрываются, летят по дугам вниз
// и садятся ровно туда, где на экране проявится голограмма тела. Обратная прокрутка собирает лист.
import { BufferAttribute, BufferGeometry, Color, NormalBlending, Points, Scene, ShaderMaterial, Camera, WebGLRenderer } from 'three';

export interface LeafLayout {
  /** центр листа в координатах страницы (CSS-пиксели) */
  cx: number;
  cy: number;
  /** высота листа, px */
  size: number;
  /** поворот, радианы */
  rot: number;
}

// Контур как у логотипа: path "M16 6c5 4 7 8 7 12a7 7 0 0 1-14 0c0-4 2-8 7-12Z", черешок до y=26
const bez = (a: number, b: number, c: number, d: number, t: number) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};
const rightEdge: [number, number][] = Array.from({ length: 64 }, (_, i) => {
  const t = i / 63;
  return [bez(16, 21, 23, 23, t), bez(6, 10, 14, 18, t)];
});
function halfWidth(y: number) {
  if (y >= 18) return Math.sqrt(Math.max(0, 49 - (y - 18) ** 2));
  if (y <= 6) return 0;
  for (let i = 1; i < rightEdge.length; i++) {
    const [x1, y1] = rightEdge[i];
    if (y1 >= y) {
      const [x0, y0] = rightEdge[i - 1];
      return x0 + ((x1 - x0) * (y - y0)) / Math.max(y1 - y0, 1e-6) - 16;
    }
  }
  return 7;
}

/** Точки листа в единицах логотипа: u — поперёк (центр 0), v — вдоль (центр листа 0), высота листа 19 */
function leafShape(count: number) {
  const out = new Float32Array(count * 2);
  const put = (i: number, x: number, y: number) => {
    out[i * 2] = (x - 16) / 19;
    out[i * 2 + 1] = (y - 15.5) / 19;
  };
  for (let i = 0; i < count; i++) {
    const r = Math.random();
    if (r < 0.36) {
      // контур
      const s = Math.random();
      if (s < 0.6) {
        const t = Math.random();
        const x = bez(16, 21, 23, 23, t);
        const y = bez(6, 10, 14, 18, t);
        put(i, Math.random() < 0.5 ? x : 32 - x, y);
      } else {
        const a = Math.random() * Math.PI;
        put(i, 16 + Math.cos(a) * 7, 18 + Math.sin(a) * 7);
      }
    } else if (r < 0.5) {
      // центральная жилка и черешок
      put(i, 16 + (Math.random() - 0.5) * 0.12, 8 + Math.random() * 19.5);
    } else if (r < 0.66) {
      // боковые жилки ёлочкой
      const base = 10 + Math.floor(Math.random() * 5) * 3; // 10, 13, 16, 19, 22
      const side = Math.random() < 0.5 ? -1 : 1;
      const t = Math.random();
      const reach = halfWidth(base - 2.6) * 0.9;
      put(i, 16 + side * reach * t, base - 2.6 * t + 0.25 * Math.sin(t * Math.PI));
    } else {
      // редкая заливка
      let x = 0;
      let y = 0;
      do {
        y = 6 + Math.random() * 19;
        x = 16 + (Math.random() * 2 - 1) * 7;
      } while (Math.abs(x - 16) > halfWidth(y));
      put(i, x, y);
    }
  }
  return out;
}

const VERT = /* glsl */ `
  uniform vec2 uRes;
  uniform float uScroll, uBodyTop, uT, uTime, uDpr, uFade, uLeafAlpha;
  uniform vec2 uMouse;
  uniform vec3 uLeafColor;
  attribute vec2 aLeaf;
  attribute vec2 aBody;
  attribute vec3 aColor;
  attribute float aRand;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 leaf = aLeaf - vec2(0.0, uScroll);
    // лист «дышит» и мерцает
    leaf += vec2(sin(uTime * 0.8 + aRand * 30.0), cos(uTime * 0.7 + aRand * 20.0)) * 1.6;
    // точки расступаются перед курсором
    vec2 d = leaf - uMouse;
    float dist = length(d);
    leaf += d / max(dist, 0.001) * max(0.0, 110.0 - dist) * 0.55 * (1.0 - uT);

    vec2 body = aBody + vec2(0.0, uBodyTop);
    float k = clamp((uT - aRand * 0.4) / 0.6, 0.0, 1.0);
    k = k * k * (3.0 - 2.0 * k);
    vec2 dir = body - leaf;
    vec2 perp = normalize(vec2(-dir.y, dir.x) + 0.0001);
    vec2 p = mix(leaf, body, k) + perp * sin(k * 3.14159) * (aRand - 0.5) * 320.0;

    vColor = mix(uLeafColor, aColor, smoothstep(0.05, 0.5, k));
    float tw = 0.65 + 0.35 * sin(uTime * (1.0 + aRand * 2.0) + aRand * 50.0);
    vAlpha = mix(uLeafAlpha, 1.0, k) * tw * uFade;
    gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
    gl_PointSize = (mix(3.2, 2.6, k) + sin(k * 3.14159) * 1.6) * (0.7 + aRand * 0.6) * uDpr;
  }
`;

const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(vColor, vAlpha * smoothstep(0.5, 0.15, d));
  }
`;

export class LeafBridge {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new Camera();
  private geometry = new BufferGeometry();
  private material: ShaderMaterial;
  private shape: Float32Array;
  private count: number;
  private raf = 0;
  private running = false;
  private start = performance.now();
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, count: number) {
    this.canvas = canvas;
    this.count = count;
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.shape = leafShape(count);
    const rand = new Float32Array(count);
    for (let i = 0; i < count; i++) rand[i] = Math.random();
    this.geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    this.geometry.setAttribute('aLeaf', new BufferAttribute(new Float32Array(count * 2), 2));
    this.geometry.setAttribute('aBody', new BufferAttribute(new Float32Array(count * 2), 2));
    this.geometry.setAttribute('aColor', new BufferAttribute(new Float32Array(count * 3), 3));
    this.geometry.setAttribute('aRand', new BufferAttribute(rand, 1));
    this.material = new ShaderMaterial({
      uniforms: {
        uRes: { value: [1, 1] },
        uScroll: { value: 0 },
        uBodyTop: { value: 0 },
        uT: { value: 0 },
        uTime: { value: 0 },
        uDpr: { value: 1 },
        uFade: { value: 1 },
        uMouse: { value: [-9999, -9999] },
        uLeafColor: { value: new Color('#0e7490') },
        uLeafAlpha: { value: 0.55 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: NormalBlending,
    });
    const points = new Points(this.geometry, this.material);
    points.frustumCulled = false;
    this.scene.add(points);
    this.resize();
    window.addEventListener('resize', this.resize);
    window.addEventListener('pointermove', this.onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', this.onLeave);
  }

  /** Куда положить лист на странице */
  setLeaf({ cx, cy, size, rot, alpha }: LeafLayout & { alpha: number }) {
    this.material.uniforms.uLeafAlpha.value = alpha;
    const a = this.geometry.attributes.aLeaf as BufferAttribute;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    for (let i = 0; i < this.count; i++) {
      const u = this.shape[i * 2] * size;
      const v = this.shape[i * 2 + 1] * size;
      a.setXY(i, cx + u * c - v * s, cy + u * s + v * c);
    }
    a.needsUpdate = true;
  }

  /** Куда садятся точки: экранные точки голограммы (CSS-пиксели относительно её холста) */
  setBody(xy: Float32Array, rgb: Float32Array) {
    const b = this.geometry.attributes.aBody as BufferAttribute;
    const col = this.geometry.attributes.aColor as BufferAttribute;
    (b.array as Float32Array).set(xy.subarray(0, this.count * 2));
    // на тёмном фоне точки становятся яркими, как у голограммы
    for (let i = 0; i < this.count; i++) col.setXYZ(i, Math.min(rgb[i * 3] * 1.25, 1), Math.min(rgb[i * 3 + 1] * 1.25, 1), Math.min(rgb[i * 3 + 2] * 1.25, 1));
    b.needsUpdate = true;
    col.needsUpdate = true;
  }

  /** Пока голограмма не загружена — облако на месте будущей фигуры */
  setBodyFallback(w: number, h: number, wide: boolean) {
    const xy = new Float32Array(this.count * 2);
    const rgb = new Float32Array(this.count * 3);
    const c = new Color('#5eead4');
    for (let i = 0; i < this.count; i++) {
      const g = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
      xy[i * 2] = (wide ? w * 0.7 : w * 0.5) + g() * h * 0.08;
      xy[i * 2 + 1] = h * (wide ? 0.5 : 0.36) + g() * h * 0.38;
      rgb.set([c.r, c.g, c.b], i * 3);
    }
    this.setBody(xy, rgb);
  }

  /**
   * scroll — window.scrollY; bodyTop — где сейчас верх холста голограммы (px от верха окна);
   * t — доля пути от листа к фигуре.
   */
  update(scroll: number, bodyTop: number, t: number) {
    const u = this.material.uniforms;
    u.uScroll.value = scroll;
    u.uBodyTop.value = bodyTop;
    u.uT.value = t;
    // в самом конце точки гаснут, их место занимает сама голограмма
    u.uFade.value = 1 - Math.min(Math.max((t - 0.9) / 0.1, 0), 1);
    const visible = u.uFade.value > 0.001;
    this.canvas.style.visibility = visible ? 'visible' : 'hidden';
    if (visible) this.play();
    else this.pause();
  }

  private onPointer = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    this.material.uniforms.uMouse.value = [e.clientX, e.clientY];
  };

  private onLeave = () => {
    this.material.uniforms.uMouse.value = [-9999, -9999];
  };

  private resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.material.uniforms.uRes.value = [w, h];
    this.material.uniforms.uDpr.value = this.renderer.getPixelRatio();
  };

  private play() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.material.uniforms.uTime.value = (performance.now() - this.start) / 1000;
      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  private pause() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  dispose() {
    this.pause();
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('pointermove', this.onPointer);
    document.documentElement.removeEventListener('pointerleave', this.onLeave);
    this.geometry.dispose();
    this.material.dispose();
    this.renderer.dispose();
  }
}

