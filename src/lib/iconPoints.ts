// Превращает иконку lucide (массив [тег, атрибуты]) в облако точек для частиц.
// Иконка рисуется на скрытом canvas, затем случайно выбираются закрашенные пиксели.
type IconNode = [string, Record<string, string | number>][];

const SIZE = 220;

function toSvg(node: IconNode, strokeWidth: number) {
  const children = node
    .map(([tag, attrs]) => {
      const a = Object.entries(attrs)
        .filter(([k]) => k !== 'key')
        .map(([k, v]) => `${k}="${v}"`)
        .join(' ');
      return `<${tag} ${a}/>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${children}</svg>`;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Возвращает count точек (x, y, z) в диапазоне примерно [-1.2, 1.2]. */
export async function iconToPoints(node: IconNode, count: number, strokeWidth = 1.6): Promise<Float32Array> {
  const svg = toSvg(node, strokeWidth);
  const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, SIZE, SIZE);
  const { data } = ctx.getImageData(0, 0, SIZE, SIZE);

  const filled: number[] = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (data[(y * SIZE + x) * 4 + 3] > 120) filled.push(x, y);
    }
  }

  const out = new Float32Array(count * 3);
  const pixels = filled.length / 2;
  for (let i = 0; i < count; i++) {
    const p = Math.floor(Math.random() * pixels);
    const px = filled[p * 2] + Math.random() - 0.5;
    const py = filled[p * 2 + 1] + Math.random() - 0.5;
    out[i * 3] = (px / SIZE - 0.5) * 2.5;
    out[i * 3 + 1] = -(py / SIZE - 0.5) * 2.5;
    out[i * 3 + 2] = (Math.random() - 0.5) * 0.14;
  }
  return out;
}

/** Случайная «туманность» — исходное состояние до сборки фигуры. */
export function scatterPoints(count: number) {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 1.6 + Math.random() * 2.6;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    out[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    out[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.7;
    out[i * 3 + 2] = r * Math.cos(phi) * 0.6;
  }
  return out;
}
