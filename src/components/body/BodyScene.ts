// Голограмма тела: облако точек и рентгеновский контур, по телу бежит луч сканера.
// Камера перелетает между «остановками» по скроллу, орган в фокусе разгорается.
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { extractParts, type OrganId } from './organs';
import { createShared, holoPoints, holoShell, type Shared } from './hologram';

export interface Stop {
  target: [number, number, number];
  dist: number;
  az: number;
  el: number;
  /** Насколько светится каждый орган (0..1) */
  glow: Partial<Record<OrganId, number>>;
  ring?: { y: number; r: number };
  child?: number;
}

const BODY_Y = -0.9; // ступни ниже центра сцены

/** Какая остановка открывается по клику на орган */
const ORGAN_STOP: Record<OrganId, number> = { brain: 1, spine: 1, ent: 2, lungs: 3, heart: 4, belly: 5, pelvis: 6 };

interface OrganVisual {
  organ: OrganId;
  points: { value: number };
  shell: { value: number };
  pulse: { value: number };
  kind?: 'beat' | 'breath';
}

function radialTexture(inner: string, outer: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new CanvasTexture(c);
}

const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export class BodyScene {
  private renderer: WebGLRenderer;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private scene = new Scene();
  private camera = new PerspectiveCamera(32, 1, 0.05, 40);
  private root = new Group();
  private adult = new Group();
  private child = new Group();
  private shared: Shared = createShared();
  private organs: OrganVisual[] = [];
  private bodyFx: { points: { value: number }; shell: { value: number } }[] = [];
  private childHeart?: OrganVisual;
  private ring: Mesh;
  private hitProxies: Mesh[] = [];
  private pickMeshes: Mesh[] = [];
  private raycaster = new Raycaster();
  private pointerNdc = new Vector2(9, 9);
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  private canvas: HTMLCanvasElement;
  private stops: Stop[];
  private progress = 0;
  private smooth = 0;
  private raf = 0;
  private running = false;
  private last = performance.now();
  private start = performance.now();
  private assemble = 0;
  private assembleTarget = 1;
  /** точки взрослой голограммы в координатах модели — для перелёта с первого экрана */
  private adultPoints: { pos: ArrayLike<number>; color: Color }[] = [];
  private wide = true;
  private hovered: number | null = null;
  onHover?: (stop: number | null, x: number, y: number) => void;
  onSelect?: (stop: number) => void;
  /** размеры холста поменялись — экранные точки фигуры нужно пересчитать */
  onLayout?: () => void;

  constructor(canvas: HTMLCanvasElement, stops: Stop[], adult: Object3D, child: Object3D, lowPower: boolean) {
    this.canvas = canvas;
    this.stops = stops;
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.5 : 2));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.scene.background = new Color('#041514');

    // мягкое свечение за фигурой и «пьедестал» голограммы
    const backdrop = new Mesh(
      new PlaneGeometry(6, 6),
      new MeshBasicMaterial({ map: radialTexture('rgba(45,212,191,0.10)', 'rgba(45,212,191,0)'), transparent: true, depthWrite: false }),
    );
    backdrop.position.set(0, 0.1, -2.2);
    this.scene.add(backdrop);
    const pedestal = new Mesh(
      new CircleGeometry(0.62, 64),
      new MeshBasicMaterial({ map: radialTexture('rgba(94,234,212,0.45)', 'rgba(94,234,212,0)'), transparent: true, depthWrite: false, blending: AdditiveBlending }),
    );
    pedestal.rotation.x = -Math.PI / 2;
    pedestal.position.y = BODY_Y + 0.002;
    this.scene.add(pedestal);
    for (const [r, k] of [[0.5, 2], [0.36, 1.2]] as const) {
      const pedRing = new Mesh(new TorusGeometry(r, 0.0022, 8, 128), new MeshBasicMaterial({ color: new Color('#5eead4').multiplyScalar(k) }));
      pedRing.rotation.x = Math.PI / 2;
      pedRing.position.y = BODY_Y + 0.004;
      this.scene.add(pedRing);
    }
    this.scene.add(this.dust(lowPower ? 900 : 1800));

    const q = lowPower ? 0.5 : 1;
    this.build(adult, 'adult', this.adult, q);
    this.build(child, 'child', this.child, q);
    this.child.position.set(0.62, 0, 0.1);
    this.child.scale.setScalar(0.0001);

    this.ring = new Mesh(new TorusGeometry(1, 0.006, 8, 160), new MeshBasicMaterial({ color: new Color('#5eead4').multiplyScalar(2.4), transparent: true, blending: AdditiveBlending, depthWrite: false }));
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.z = 0.05;
    this.adult.add(this.ring);

    // невидимые зоны для клика вокруг органов: голова, шея, грудь, сердце, живот, таз
    const proxy = (stop: number, y: number, r: number, x = 0) => {
      const m = new Mesh(new SphereGeometry(r, 12, 8), new MeshBasicMaterial({ visible: false }));
      m.position.set(x, y, 0.05);
      m.userData.stop = stop;
      m.userData.r = r;
      this.adult.add(m);
      this.hitProxies.push(m);
    };
    proxy(1, 1.64, 0.12);
    proxy(2, 1.46, 0.06);
    proxy(4, 1.265, 0.07, 0.024);
    proxy(3, 1.27, 0.18);
    proxy(5, 1.03, 0.15);
    proxy(6, 0.88, 0.12);

    this.root.position.y = BODY_Y;
    this.root.add(this.adult, this.child);
    this.scene.add(this.root);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new Vector2(256, 256), 0.75, 0.35, 0.4);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.resize();
    window.addEventListener('resize', this.resize);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('click', this.onClick);
  }

  /** Превращает модель в голограмму: точки + контур для тела и каждого органа */
  private build(model: Object3D, kind: 'adult' | 'child', into: Group, quality: number) {
    for (const part of extractParts(model, kind)) {
      const count = Math.round(part.points * quality);
      if (!part.organ) {
        const pts = holoPoints(part.geometry, count, part.color, part.center, this.shared, 2.4);
        const shell = holoShell(part.geometry, part.color, part.center, this.shared, 3.2, 0, { value: 0 });
        into.add(shell.object, pts.object);
        if (kind === 'adult') this.adultPoints.push({ pos: pts.object.geometry.attributes.position.array, color: new Color(part.color) });
        this.bodyFx.push({ points: pts.intensity, shell: shell.intensity });
        continue;
      }
      const pts = holoPoints(part.geometry, count, part.color, part.center, this.shared, 3.2);
      const shell = holoShell(part.geometry, part.color, part.center, this.shared, 2.2, 0.02, pts.pulse);
      shell.object.userData.organ = part.organ;
      into.add(shell.object, pts.object);
      if (kind === 'adult') this.adultPoints.push({ pos: pts.object.geometry.attributes.position.array, color: new Color(part.color) });
      const visual: OrganVisual = {
        organ: part.organ,
        points: pts.intensity,
        shell: shell.intensity,
        pulse: pts.pulse,
        kind: part.name === 'heart' ? 'beat' : part.name === 'lungs' ? 'breath' : undefined,
      };
      if (kind === 'adult') {
        this.organs.push(visual);
        this.pickMeshes.push(shell.object);
      } else this.childHeart = visual;
    }
  }

  /** Медленно парящая пыль вокруг фигуры — даёт глубину */
  private dust(count: number) {
    const pos = new Float32Array(count * 3);
    const rand = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos.set([(Math.random() - 0.5) * 5, Math.random() * 3.2 - 1.2, (Math.random() - 0.5) * 4 - 0.6], i * 3);
      rand[i] = Math.random();
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aRand', new BufferAttribute(rand, 1));
    const m = new ShaderMaterial({
      uniforms: { uTime: this.shared.uTime, uPixelRatio: this.shared.uPixelRatio },
      vertexShader: `
        uniform float uTime, uPixelRatio; attribute float aRand; varying float vA;
        void main() {
          vec3 p = position;
          p.y += mod(uTime * (0.015 + aRand * 0.03) + aRand * 3.2, 3.2) - 1.6;
          p.x += sin(uTime * 0.3 + aRand * 20.0) * 0.05;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          vA = 0.3 + 0.7 * pow(0.5 + 0.5 * sin(uTime * (0.6 + aRand) + aRand * 40.0), 3.0);
          gl_PointSize = (2.0 + aRand * 3.0) * uPixelRatio / -mv.z;
        }`,
      fragmentShader: `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(vec3(0.37, 0.92, 0.83) * 0.35 * vA * smoothstep(0.5, 0.0, d), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const p = new Points(g, m);
    p.frustumCulled = false;
    return p;
  }

  setProgress(p: number) {
    this.progress = p;
  }

  /** Насколько собрана фигура (0 — пусто, 1 — целиком); ведёт скролл от первого экрана */
  setAssemble(v: number) {
    this.assembleTarget = v;
  }

  /**
   * Где на холсте окажутся случайные точки фигуры на первой остановке:
   * xy — CSS-пиксели относительно холста, rgb — их цвета.
   */
  projectIntro(count: number) {
    const s = this.stops[0];
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const cam = this.camera.clone();
    const dist = s.dist * (this.wide ? 1 : 1.35);
    const ty = s.target[1] + BODY_Y;
    cam.position.set(s.target[0] + Math.sin(s.az) * Math.cos(s.el) * dist, ty + Math.sin(s.el) * dist, s.target[2] + Math.cos(s.az) * Math.cos(s.el) * dist);
    cam.lookAt(s.target[0], ty, s.target[2]);
    cam.updateMatrixWorld();
    const sizes = this.adultPoints.map((p) => p.pos.length / 3);
    const total = sizes.reduce((a, b) => a + b, 0);
    const xy = new Float32Array(count * 2);
    const rgb = new Float32Array(count * 3);
    const v = new Vector3();
    for (let i = 0; i < count; i++) {
      let r = Math.floor(Math.random() * total);
      let k = 0;
      while (r >= sizes[k]) r -= sizes[k++];
      const { pos, color } = this.adultPoints[k];
      v.set(pos[r * 3], pos[r * 3 + 1] + BODY_Y, pos[r * 3 + 2]).project(cam);
      xy[i * 2] = ((v.x + 1) / 2) * w;
      xy[i * 2 + 1] = ((1 - v.y) / 2) * h;
      rgb.set([color.r, color.g, color.b], i * 3);
    }
    return { xy, rgb };
  }

  play() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = () => {
      if (!this.running) return;
      this.frame();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  pause() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  dispose() {
    this.pause();
    window.removeEventListener('resize', this.resize);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('click', this.onClick);
    this.scene.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      (m.material as ShaderMaterial | undefined)?.dispose?.();
    });
    this.composer.dispose();
    this.renderer.dispose();
  }

  private onPointerMove = (e: PointerEvent) => {
    const r = this.canvas.getBoundingClientRect();
    this.pointerNdc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.pointer.tx = this.pointerNdc.x;
    this.pointer.ty = this.pointerNdc.y;
    const hit = this.pick();
    if (hit !== this.hovered) {
      this.hovered = hit;
      this.canvas.style.cursor = hit === null ? '' : 'pointer';
    }
    this.onHover?.(hit, e.clientX - r.left, e.clientY - r.top);
  };

  private onPointerLeave = () => {
    this.hovered = null;
    this.pointerNdc.set(9, 9);
    this.canvas.style.cursor = '';
    this.onHover?.(null, 0, 0);
  };

  private onClick = () => {
    const hit = this.pick();
    if (hit !== null) this.onSelect?.(hit);
  };

  private pick(): number | null {
    if (this.pointerNdc.x > 2) return null;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    // сначала точное попадание в орган
    const organ = this.raycaster.intersectObjects(this.pickMeshes, false)[0];
    if (organ) return ORGAN_STOP[organ.object.userData.organ as OrganId];
    const hits = this.raycaster.intersectObjects(this.hitProxies, false);
    if (!hits.length) return null;
    // самая маленькая зона под курсором — самая точная (сердце внутри груди)
    hits.sort((a, b) => a.object.userData.r - b.object.userData.r);
    return hits[0].object.userData.stop as number;
  }

  private resize = () => {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2);
    this.shared.uPixelRatio.value = this.renderer.getPixelRatio() * (h / 900);
    this.camera.aspect = w / h;
    this.wide = w / h > 1.05;
    // фигура справа от текста на широком экране и сверху на телефоне
    if (this.wide) this.camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
    else this.camera.setViewOffset(w, h, 0, h * 0.16, w, h);
    this.camera.updateProjectionMatrix();
    this.onLayout?.();
  };

  private frame() {
    const now = performance.now();
    const t = (now - this.start) / 1000;
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    this.smooth += (this.progress - this.smooth) * (1 - Math.exp(-dt * 4.5));
    this.assemble += (this.assembleTarget - this.assemble) * (1 - Math.exp(-dt * 8));
    this.shared.uTime.value = t;
    this.shared.uAssemble.value = this.assemble;
    // луч сканера проходит от ступней до макушки и уходит на паузу
    this.shared.uScanY.value = ((t * 0.42) % 2.6) - 0.3;

    const n = this.stops.length;
    const f = Math.min(Math.max(this.smooth, 0), 1) * (n - 1);
    const seg = Math.min(Math.floor(f), n - 2);
    const m = ease(Math.min(Math.max((f - seg - 0.2) / 0.6, 0), 1)); // пауза на каждой остановке
    const A = this.stops[seg];
    const B = this.stops[seg + 1];

    // камера
    const tx = lerp(A.target[0], B.target[0], m);
    const ty = lerp(A.target[1], B.target[1], m) + BODY_Y;
    const tz = lerp(A.target[2], B.target[2], m);
    const distScale = this.wide ? 1 : 1.35;
    const dist = lerp(A.dist, B.dist, m) * distScale;
    this.pointer.x += (this.pointer.tx - this.pointer.x) * (1 - Math.exp(-dt * 3));
    this.pointer.y += (this.pointer.ty - this.pointer.y) * (1 - Math.exp(-dt * 3));
    const az = lerp(A.az, B.az, m) + this.pointer.x * 0.18 + Math.sin(t * 0.25) * 0.05;
    const el = lerp(A.el, B.el, m) + this.pointer.y * 0.06;
    this.camera.position.set(tx + Math.sin(az) * Math.cos(el) * dist, ty + Math.sin(el) * dist, tz + Math.cos(az) * Math.cos(el) * dist);
    this.camera.lookAt(new Vector3(tx, ty, tz));

    // орган в фокусе разгорается, остальные притухают; тело тоже уходит в тень при приближении
    let focusAny = 0;
    const beat = Math.pow(Math.max(0, Math.sin(t * 7.5)), 10);
    const breath = 0.5 - Math.cos(t * 1.6) * 0.5;
    for (const o of this.organs) {
      const hover = this.hovered !== null && ORGAN_STOP[o.organ] === this.hovered ? 0.6 : 0;
      const g = lerp(A.glow[o.organ] ?? 0, B.glow[o.organ] ?? 0, m);
      focusAny = Math.max(focusAny, g);
      o.points.value = 0.3 + g * 2.4 + hover;
      o.shell.value = 0.18 + g * 1.4 + hover * 0.8;
      o.pulse.value = o.kind === 'beat' ? beat * 0.07 : o.kind === 'breath' ? breath * 0.035 : 0;
    }
    const bodyDim = focusAny > 0.5 ? lerp(1, 0.45, (focusAny - 0.5) / 0.5) : 1;
    for (const b of this.bodyFx) {
      b.points.value = 0.6 * bodyDim;
      b.shell.value = 0.55 * bodyDim;
    }
    if (this.childHeart) {
      this.childHeart.points.value = 2.2;
      this.childHeart.shell.value = 1.6;
      this.childHeart.pulse.value = Math.pow(Math.max(0, Math.sin(t * 9 + 1)), 10) * 0.09;
    }

    // кольцо-сканер вокруг органа в фокусе
    const ra = A.ring;
    const rb = B.ring;
    const ringOpacity = lerp(ra ? 1 : 0, rb ? 1 : 0, m);
    const ry = lerp(ra?.y ?? rb?.y ?? 1, rb?.y ?? ra?.y ?? 1, m);
    const rr = lerp(ra?.r ?? rb?.r ?? 0.2, rb?.r ?? ra?.r ?? 0.2, m);
    (this.ring.material as MeshBasicMaterial).opacity = ringOpacity * (0.75 + Math.sin(t * 3) * 0.25);
    this.ring.visible = ringOpacity > 0.01;
    this.ring.position.y = ry + Math.sin(t * 1.6) * 0.008;
    this.ring.scale.setScalar(rr);

    // ребёнок
    const c = ease(lerp(A.child ?? 0, B.child ?? 0, m));
    this.child.scale.setScalar(Math.max(c, 0.0001));
    this.child.visible = c > 0.001;
    this.child.rotation.y = Math.sin(t * 0.5) * 0.15 - 0.2;
    this.adult.rotation.y = Math.sin(t * 0.3) * 0.04;

    this.composer.render();
  }
}
