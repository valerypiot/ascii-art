export type Cell = { ch: string; color?: string };
export type AsciiResult = { cells: Cell[][]; cols: number; rows: number };

export type AsciiOpts = {
  width: number;
  chars: string;
  invert: boolean;
  contrast: number;
  brightness: number;
  cellAspect: number;
  braille: boolean;
  edge: boolean;
  dither: boolean;
  color: boolean;
};

export function sampleLuma(img: HTMLImageElement): Uint8ClampedArray {
  const w = Math.min(200, img.naturalWidth || img.width);
  const h = Math.max(1, Math.round(((img.naturalHeight || img.height) / (img.naturalWidth || img.width)) * w));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    out[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  }
  return out;
}

export function autoLevels(luma: Uint8ClampedArray): { contrast: number; brightness: number } {
  const hist = new Uint32Array(256);
  for (let i = 0; i < luma.length; i++) hist[luma[i]]++;
  const total = luma.length;
  const lowCut = total * 0.02;
  const highCut = total * 0.98;
  let acc = 0;
  let lo = 0;
  let hi = 255;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= lowCut) {
      lo = i;
      break;
    }
  }
  acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= highCut) {
      hi = i;
      break;
    }
  }
  const p2 = lo / 255;
  const p98 = hi / 255;
  const span = Math.max(0.05, p98 - p2);
  const contrast = Math.min(3, Math.max(0.2, 1 / span));
  const brightness = -0.5 - (p2 - 0.5) * contrast;
  return {
    contrast: Math.round(contrast * 100) / 100,
    brightness: Math.max(-0.5, Math.min(0.5, Math.round(brightness * 100) / 100)),
  };
}

function applyEdge(luma: Float32Array, w: number, h: number) {
  const out = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx =
        -luma[i - w - 1] - 2 * luma[i - 1] - luma[i + w - 1] +
        luma[i - w + 1] + 2 * luma[i + 1] + luma[i + w + 1];
      const gy =
        -luma[i - w - 1] - 2 * luma[i - w] - luma[i - w + 1] +
        luma[i + w - 1] + 2 * luma[i + w] + luma[i + w + 1];
      out[i] = Math.min(1, Math.sqrt(gx * gx + gy * gy) / 2);
    }
  }
  for (let i = 0; i < out.length; i++) luma[i] = out[i];
}

function ditherLevels(luma: Float32Array, w: number, h: number, levels: number) {
  const step = 1 / (levels - 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const old = luma[i];
      const quant = Math.max(0, Math.min(1, Math.round(old / step) * step));
      luma[i] = quant;
      const err = old - quant;
      if (x + 1 < w) luma[i + 1] += (err * 7) / 16;
      if (y + 1 < h) {
        if (x > 0) luma[i + w - 1] += (err * 3) / 16;
        luma[i + w] += (err * 5) / 16;
        if (x + 1 < w) luma[i + w + 1] += err / 16;
      }
    }
  }
}

function drawSourceToData(
  source: CanvasImageSource,
  pixW: number,
  pixH: number,
): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = pixW;
  canvas.height = pixH;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(source, 0, 0, pixW, pixH);
  return ctx.getImageData(0, 0, pixW, pixH).data;
}

export function imageToAscii(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  opts: AsciiOpts,
): AsciiResult {
  if (!srcW || !srcH) return { cells: [], cols: 0, rows: 0 };
  const aspect = srcH / srcW;

  if (opts.braille) {
    const cellsX = Math.max(1, opts.width);
    const cellsY = Math.max(1, Math.round(cellsX * aspect * opts.cellAspect));
    const pixW = cellsX * 2;
    const pixH = cellsY * 4;
    const data = drawSourceToData(source, pixW, pixH);

    const luma = new Float32Array(pixW * pixH);
    for (let i = 0, j = 0; i < data.length; i += 4, j++) {
      let v = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      v = (v - 0.5) * opts.contrast + 0.5 + opts.brightness;
      if (v < 0) v = 0;
      else if (v > 1) v = 1;
      luma[j] = v;
    }
    if (opts.edge) applyEdge(luma, pixW, pixH);
    if (opts.dither) ditherLevels(luma, pixW, pixH, 2);

    const bits: ReadonlyArray<readonly [number, number, number]> = [
      [0, 0, 0], [1, 0, 3],
      [0, 1, 1], [1, 1, 4],
      [0, 2, 2], [1, 2, 5],
      [0, 3, 6], [1, 3, 7],
    ];
    const cells: Cell[][] = [];
    for (let cy = 0; cy < cellsY; cy++) {
      const row: Cell[] = [];
      for (let cx = 0; cx < cellsX; cx++) {
        let code = 0x2800;
        let r = 0, g = 0, b = 0, n = 0;
        const dx = cx * 2;
        const dy = cy * 4;
        for (const [ddx, ddy, bit] of bits) {
          const idx = (dy + ddy) * pixW + (dx + ddx);
          const v = luma[idx];
          const on = opts.invert ? v < 0.5 : v > 0.5;
          if (on) {
            code |= 1 << bit;
            if (opts.color) {
              const pi = idx * 4;
              r += data[pi];
              g += data[pi + 1];
              b += data[pi + 2];
              n++;
            }
          }
        }
        const ch = String.fromCodePoint(code);
        const cell: Cell = { ch };
        if (opts.color && n > 0) {
          cell.color = `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
        }
        row.push(cell);
      }
      cells.push(row);
    }
    return { cells, cols: cellsX, rows: cellsY };
  }

  const cellsX = Math.max(1, opts.width);
  const cellsY = Math.max(1, Math.round(cellsX * aspect * opts.cellAspect));
  const data = drawSourceToData(source, cellsX, cellsY);

  const luma = new Float32Array(cellsX * cellsY);
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    let v = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
    v = (v - 0.5) * opts.contrast + 0.5 + opts.brightness;
    if (v < 0) v = 0;
    else if (v > 1) v = 1;
    luma[j] = v;
  }
  if (opts.edge) applyEdge(luma, cellsX, cellsY);

  const ramp = opts.invert ? [...opts.chars] : [...opts.chars].reverse();
  const last = ramp.length - 1;
  if (opts.dither) ditherLevels(luma, cellsX, cellsY, ramp.length);

  const cells: Cell[][] = [];
  for (let y = 0; y < cellsY; y++) {
    const row: Cell[] = [];
    for (let x = 0; x < cellsX; x++) {
      const v = luma[y * cellsX + x];
      const idx = Math.min(last, Math.max(0, Math.floor(v * (last + 0.9999))));
      const cell: Cell = { ch: ramp[idx] };
      if (opts.color) {
        const pi = (y * cellsX + x) * 4;
        cell.color = `rgb(${data[pi]},${data[pi + 1]},${data[pi + 2]})`;
      }
      row.push(cell);
    }
    cells.push(row);
  }
  return { cells, cols: cellsX, rows: cellsY };
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function buildSvg(
  result: AsciiResult,
  fontSize: number,
  fg: string,
  bg: string,
  color: boolean,
): string {
  const cellW = fontSize * 0.6;
  const cellH = fontSize;
  const w = Math.ceil(result.cols * cellW);
  const h = Math.ceil(result.rows * cellH);
  let body = '';
  for (let y = 0; y < result.cells.length; y++) {
    const row = result.cells[y];
    const yPos = (y + 0.82) * cellH;
    for (let x = 0; x < row.length; x++) {
      const cell = row[x];
      if (cell.ch === ' ' || cell.ch === '⠀') continue;
      const fillAttr = color && cell.color ? ` fill="${cell.color}"` : '';
      body += `<text x="${(x + 0.5) * cellW}" y="${yPos}" text-anchor="middle"${fillAttr}>${escapeXml(cell.ch)}</text>`;
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
<rect width="100%" height="100%" fill="${bg}"/>
<g font-family="ui-monospace, Menlo, Consolas, 'Courier New', monospace" font-size="${fontSize}" fill="${fg}">${body}</g>
</svg>`;
}

export function toText(result: AsciiResult): string {
  return result.cells.map((row) => row.map((c) => c.ch).join('')).join('\n');
}

function escapeHtml(ch: string): string {
  if (ch === '<') return '&lt;';
  if (ch === '>') return '&gt;';
  if (ch === '&') return '&amp;';
  return ch;
}

export function buildHtml(
  result: AsciiResult,
  fontSize: number,
  fg: string,
  bg: string,
  color: boolean,
): string {
  let body = '';
  for (let y = 0; y < result.cells.length; y++) {
    const row = result.cells[y];
    for (let x = 0; x < row.length; x++) {
      const c = row[x];
      const ch = escapeHtml(c.ch);
      if (color && c.color && c.ch !== ' ' && c.ch !== '⠀') {
        body += `<span style="color:${c.color}">${ch}</span>`;
      } else {
        body += ch;
      }
    }
    body += '\n';
  }
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>ASCII Art</title>
<style>html,body{margin:0;background:${bg};color:${fg};}body{font-family:ui-monospace,Menlo,Consolas,'Courier New',monospace;font-size:${fontSize}px;line-height:${fontSize}px;white-space:pre;padding:1rem;}</style>
</head><body>${body}</body></html>`;
}

export async function svgToRaster(
  svg: string,
  format: 'png' | 'jpeg',
  scale = 2,
  bg = '#ffffff',
): Promise<Blob> {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('svg load failed'));
      i.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
    canvas.height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
    const ctx = canvas.getContext('2d')!;
    if (format === 'jpeg') {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((res, rej) => {
      canvas.toBlob(
        (b) => (b ? res(b) : rej(new Error('toBlob failed'))),
        `image/${format}`,
        0.92,
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
