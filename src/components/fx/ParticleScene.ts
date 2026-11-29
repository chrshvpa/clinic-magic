// Сцена частиц на three.js: облако точек, которое перетекает между фигурами.
// Грузится лениво (динамический import), рендерит только пока секция на экране.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three';

const vertex = /* glsl */ `
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute vec3 aScatter;
  attribute vec4 aRand; // x — размер, y — оттенок, z — задержка, w — скорость
  uniform float uMix;
  uniform float uEnter;
  uniform float uTime;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  varying vec3 vColor;
  varying float vAlpha;

  float ease(float t) { return t * t * (3.0 - 2.0 * t); }

  void main() {
    float delay = aRand.z * 0.4;
    float m = clamp((uMix - 0.22) / 0.56, 0.0, 1.0); // фигура «держится» в начале и в конце отрезка
    float t = ease(clamp((m - delay) / 0.6, 0.0, 1.0));
    vec3 morph = mix(aFrom, aTo, t);
    // во время перехода частицы разлетаются наружу и собираются обратно
    float burst = sin(t * 3.14159);
    vec3 dir = normalize(aScatter + vec3(0.0001));
    morph += dir * burst * (0.3 + aRand.w * 0.6);

    float e = ease(clamp((uEnter - aRand.z * 0.3) / 0.7, 0.0, 1.0));
    vec3 p = mix(aScatter * 1.6, morph, e);

    // лёгкое «дыхание»
    float ph = aRand.z * 6.2831;
    p += 0.008 * vec3(sin(uTime * (0.8 + aRand.w) + ph), cos(uTime * (0.7 + aRand.w) + ph), sin(uTime * 0.6 + ph * 1.3));

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.45 + aRand.x * 0.8) * uPixelRatio * (1.0 / -mv.z) * (1.0 + burst * 0.8);

    vColor = aRand.y < 0.72 ? mix(uColorA, uColorB, aRand.y / 0.72) : uColorC;
    vAlpha = mix(0.35, 1.0, e) * (0.65 + 0.35 * aRand.x);
  }
`;

const fragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vColor, a * vAlpha * 0.9);
  }
`;

export class ParticleScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(35, 1, 0.1, 50);
  private group = new Group();
  private geometry = new BufferGeometry();
  private material: ShaderMaterial;
  private shapes: Float32Array[] = [];
  private segment = -1;
  private count: number;
  private raf = 0;
  private running = false;
  private start = performance.now();
  private last = performance.now();
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  /** Целевые значения выставляет скролл, сцена догоняет их плавно */
  private target = { progress: 0, enter: 0 };
  private current = { progress: 0, enter: 0 };
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, shapes: Float32Array[], scatter: Float32Array) {
    this.canvas = canvas;
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.shapes = shapes;
    this.count = scatter.length / 3;

    const rand = new Float32Array(this.count * 4);
    for (let i = 0; i < rand.length; i++) rand[i] = Math.random();

    this.geometry.setAttribute('position', new BufferAttribute(new Float32Array(shapes[0]), 3));
    this.geometry.setAttribute('aFrom', new BufferAttribute(new Float32Array(shapes[0]), 3));
    this.geometry.setAttribute('aTo', new BufferAttribute(new Float32Array(shapes[1] ?? shapes[0]), 3));
    this.geometry.setAttribute('aScatter', new BufferAttribute(scatter, 3));
    this.geometry.setAttribute('aRand', new BufferAttribute(rand, 4));

    this.material = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uMix: { value: 0 },
        uEnter: { value: 0 },
        uTime: { value: 0 },
        uSize: { value: 18 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uColorA: { value: new Color('#2dd4bf') },
        uColorB: { value: new Color('#a5f3fc') },
        uColorC: { value: new Color('#86efac') },
      },
    });

    const points = new Points(this.geometry, this.material);
    points.frustumCulled = false;
    this.group.add(points);
    this.scene.add(this.group);
    this.camera.position.set(0, 0, 6.4);

    this.resize();
    window.addEventListener('resize', this.resize);
    window.addEventListener('pointermove', this.onPointer, { passive: true });
  }

  setScroll(progress: number, enter: number) {
    this.target.progress = progress;
    this.target.enter = enter;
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
    window.removeEventListener('pointermove', this.onPointer);
    this.geometry.dispose();
    this.material.dispose();
    this.renderer.dispose();
  }

  private onPointer = (e: PointerEvent) => {
    this.pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    this.pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };

  private resize = () => {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const wide = w / h > 1.05;
    // на широком экране фигура справа от текста, на телефоне — сверху
    this.group.position.set(wide ? 0.92 * Math.min(this.camera.aspect, 1.9) : 0, wide ? -0.05 : 0.78, 0);
    this.group.scale.setScalar(wide ? 1.02 : 0.7);
    this.material.uniforms.uSize.value = wide ? 18 : 15;
  };

  private frame() {
    const nowMs = performance.now();
    const t = (nowMs - this.start) / 1000;
    const dt = Math.min((nowMs - this.last) / 1000, 0.1);
    this.last = nowMs;
    // сглаживание по времени, а не по кадрам: одинаково на 30 и 120 Гц
    const k = 1 - Math.exp(-dt * 5);
    this.current.progress += (this.target.progress - this.current.progress) * k;
    this.current.enter += (this.target.enter - this.current.enter) * k;

    const n = this.shapes.length;
    const f = Math.min(Math.max(this.current.progress, 0), 1) * (n - 1);
    const seg = Math.min(Math.floor(f), n - 2);
    if (seg !== this.segment) {
      this.segment = seg;
      (this.geometry.getAttribute('aFrom') as BufferAttribute).copyArray(this.shapes[seg]).needsUpdate = true;
      (this.geometry.getAttribute('aTo') as BufferAttribute).copyArray(this.shapes[seg + 1]).needsUpdate = true;
    }

    const u = this.material.uniforms;
    u.uMix.value = f - seg;
    u.uEnter.value = this.current.enter;
    u.uTime.value = t;

    const kp = 1 - Math.exp(-dt * 3);
    this.pointer.x += (this.pointer.tx - this.pointer.x) * kp;
    this.pointer.y += (this.pointer.ty - this.pointer.y) * kp;
    this.group.rotation.y = Math.sin(t * 0.35) * 0.22 + this.pointer.x * 0.35;
    this.group.rotation.x = Math.cos(t * 0.3) * 0.06 + this.pointer.y * 0.18;

    this.renderer.render(this.scene, this.camera);
  }
}
