// Стеклянное тело со светящимися органами. Камера перелетает между «остановками» по скроллу.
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
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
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
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createOrgans, type OrganGroup, type OrganId } from './organs';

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

export interface BodyMesh {
  position: Float32Array;
  normal: Float32Array;
  center: [number, number, number];
  half: [number, number, number];
}

const BODY_Y = -0.9; // ступни ниже центра сцены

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
  private organs: OrganGroup[];
  private ring: Mesh;
  private hitProxies: Mesh[] = [];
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
  private wide = true;
  private hovered: number | null = null;
  private heart?: Object3D;
  onHover?: (stop: number | null, x: number, y: number) => void;
  onSelect?: (stop: number) => void;

  constructor(canvas: HTMLCanvasElement, stops: Stop[], adult: BodyMesh, child: BodyMesh, lowPower: boolean) {
    this.canvas = canvas;
    this.stops = stops;
    this.renderer = new WebGLRenderer({ canvas, antialias: !lowPower, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.25 : 1.75));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene.background = new Color('#041514');
    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.75;
    pmrem.dispose();

    // свечение за фигурой и «пьедестал»
    const backdrop = new Mesh(
      new PlaneGeometry(6, 6),
      new MeshBasicMaterial({ map: radialTexture('rgba(45,212,191,0.13)', 'rgba(45,212,191,0)'), transparent: true, depthWrite: false }),
    );
    backdrop.position.set(0, 0.1, -2.2);
    this.scene.add(backdrop);
    const pedestal = new Mesh(
      new CircleGeometry(0.62, 64),
      new MeshBasicMaterial({ map: radialTexture('rgba(94,234,212,0.55)', 'rgba(94,234,212,0)'), transparent: true, depthWrite: false, blending: AdditiveBlending }),
    );
    pedestal.rotation.x = -Math.PI / 2;
    pedestal.position.y = BODY_Y + 0.002;
    this.scene.add(pedestal);
    const pedRing = new Mesh(new TorusGeometry(0.5, 0.0025, 8, 128), new MeshBasicMaterial({ color: new Color('#5eead4').multiplyScalar(2) }));
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = BODY_Y + 0.004;
    this.scene.add(pedRing);

    // стекло
    const glass = new MeshPhysicalMaterial({
      color: '#d8fbf6',
      transmission: 1,
      thickness: 0.22,
      roughness: 0.1,
      ior: 1.32,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      attenuationColor: new Color('#2dd4bf'),
      attenuationDistance: 1.8,
      specularIntensity: 1,
      envMapIntensity: 1.25,
      emissive: new Color('#0f766e'),
      emissiveIntensity: 0.18,
      iridescence: 0.35,
      iridescenceIOR: 1.3,
    });
    this.adult.add(this.bodyMesh(adult, glass, '#5eead4'));
    this.organs = createOrgans();
    this.organs.forEach((o) => this.adult.add(o.group));
    this.heart = this.organs.find((o) => o.id === 'heart')!.group;

    const childGlass = glass.clone();
    childGlass.attenuationColor = new Color('#fbbf24');
    childGlass.color = new Color('#fff7e6');
    this.child.add(this.bodyMesh(child, childGlass, '#fcd34d'));
    const childCore = new Mesh(new SphereGeometry(0.03, 24, 16), new MeshBasicMaterial({ color: new Color('#fcd34d').multiplyScalar(3) }));
    childCore.position.set(0.012, 0.82, 0.03);
    this.child.add(childCore);
    this.child.position.set(0.62, 0, 0.1);
    this.child.scale.setScalar(0.0001);

    this.ring = new Mesh(new TorusGeometry(1, 0.012, 8, 160), new MeshBasicMaterial({ color: new Color('#5eead4').multiplyScalar(2.2), transparent: true }));
    this.ring.rotation.x = Math.PI / 2;
    this.adult.add(this.ring);

    // невидимые зоны для клика: голова, горло, грудь, живот, таз
    const proxy = (stop: number, y: number, r: number, z = 0) => {
      const m = new Mesh(new SphereGeometry(r, 12, 8), new MeshBasicMaterial({ visible: false }));
      m.position.set(0, y, z);
      m.userData.stop = stop;
      m.userData.r = r;
      this.adult.add(m);
      this.hitProxies.push(m);
    };
    proxy(1, 1.69, 0.13);
    proxy(2, 1.55, 0.06, 0.01);
    proxy(4, 1.3, 0.065, 0.05);
    proxy(3, 1.31, 0.19);
    proxy(5, 1.08, 0.16);
    proxy(6, 0.93, 0.13);

    this.root.position.y = BODY_Y;
    this.root.add(this.adult, this.child);
    this.scene.add(this.root);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new Vector2(256, 256), 0.6, 0.45, 0.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.resize();
    window.addEventListener('resize', this.resize);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('click', this.onClick);
  }

  private bodyMesh(data: BodyMesh, material: MeshPhysicalMaterial, rimColor: string) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(data.position, 3));
    g.setAttribute('normal', new BufferAttribute(data.normal, 3));
    const group = new Group();
    const m = new Mesh(g, material);
    // светящийся контур по краю силуэта (френель), как у голограммы
    const rim = new Mesh(
      g,
      new ShaderMaterial({
        uniforms: { uColor: { value: new Color(rimColor).multiplyScalar(1.6) } },
        vertexShader: `
          varying vec3 vN; varying vec3 vV;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal);
            vV = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform vec3 uColor; varying vec3 vN; varying vec3 vV;
          void main() {
            float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
            gl_FragColor = vec4(uColor * f, f);
          }`,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    rim.renderOrder = 2;
    group.add(m, rim);
    group.scale.set(...data.half);
    group.position.set(...data.center);
    return group;
  }

  setProgress(p: number) {
    this.progress = p;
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
    this.camera.aspect = w / h;
    this.wide = w / h > 1.05;
    // фигура справа от текста на широком экране и сверху на телефоне
    if (this.wide) this.camera.setViewOffset(w, h, -w * 0.2, 0, w, h);
    else this.camera.setViewOffset(w, h, 0, h * 0.16, w, h);
    this.camera.updateProjectionMatrix();
  };

  private frame() {
    const now = performance.now();
    const t = (now - this.start) / 1000;
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    this.smooth += (this.progress - this.smooth) * (1 - Math.exp(-dt * 4.5));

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

    // свечение органов
    for (const o of this.organs) {
      const hover = this.hovered !== null && this.stopGlow(this.hovered, o.id) > 0.5 ? 0.45 : 0;
      const g = lerp(A.glow[o.id] ?? 0, B.glow[o.id] ?? 0, m);
      o.material.emissiveIntensity = 0.12 + g * (this.wide ? 1.45 : 1.15) + hover;
    }
    if (this.heart) {
      const beat = Math.pow(Math.max(0, Math.sin(t * 7.5)), 12) * 0.12;
      this.heart.scale.setScalar(1 + beat);
    }

    // кольцо-сканер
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

  private stopGlow(stop: number, id: OrganId) {
    return this.stops[stop]?.glow[id] ?? 0;
  }
}

