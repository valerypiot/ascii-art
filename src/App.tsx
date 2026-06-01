import { useState, useEffect, useMemo } from 'react';

type Preset = {
  name: string;
  chars: string;
};

const PRESETS: Preset[] = [
  { name: 'Classic', chars: '@%#*+=-:. ' },
  { name: 'Blocks', chars: '█▓▒░ ' },
  { name: 'Hearts', chars: '❤♥♡· ' },
  { name: 'Dots', chars: '●◉○∘· ' },
];

function imageToAscii(
  img: HTMLImageElement,
  width: number,
  chars: string,
  invert: boolean,
  contrast: number,
  brightnessAdj: number,
): string[] {
  const aspectRatio = img.height / img.width;
  const height = Math.max(1, Math.round(width * aspectRatio * 0.5));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, width, height);

  const data = ctx.getImageData(0, 0, width, height).data;
  const rampArr = invert ? [...chars] : [...chars].reverse();
  const last = rampArr.length - 1;
  const lines: string[] = [];
  for (let y = 0; y < height; y++) {
    let line = '';
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      let v = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      v = (v - 0.5) * contrast + 0.5 + brightnessAdj;
      if (v < 0) v = 0;
      else if (v > 1) v = 1;
      const idx = Math.min(last, Math.max(0, Math.floor(v * (last + 0.9999))));
      line += rampArr[idx];
    }
    lines.push(line);
  }
  return lines;
}

function buildSvg(
  lines: string[],
  fontSize: number,
  fg: string,
  bg: string,
): string {
  const cellW = fontSize * 0.6;
  const cellH = fontSize;
  const cols = Math.max(...lines.map((l) => [...l].length), 0);
  const rows = lines.length;
  const w = Math.ceil(cols * cellW);
  const h = Math.ceil(rows * cellH);

  const escape = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const textLines = lines
    .map(
      (line, i) =>
        `<text x="0" y="${(i + 0.85) * cellH}">${escape(line)}</text>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
  <rect width="100%" height="100%" fill="${bg}"/>
  <g font-family="Menlo, Consolas, 'Courier New', monospace" font-size="${fontSize}" fill="${fg}" xml:space="preserve" style="white-space:pre">
    ${textLines}
  </g>
</svg>`;
}

export default function App() {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [width, setWidth] = useState(120);
  const [preset, setPreset] = useState(0);
  const [customChars, setCustomChars] = useState('');
  const [useCustom, setUseCustom] = useState(false);
  const [invert, setInvert] = useState(false);
  const [contrast, setContrast] = useState(1);
  const [brightnessAdj, setBrightnessAdj] = useState(0);
  const [fontSize, setFontSize] = useState(10);
  const [fg, setFg] = useState('#00ff88');
  const [bg, setBg] = useState('#000000');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!imgSrc) return;
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = imgSrc;
  }, [imgSrc]);

  const chars = useCustom && customChars.length >= 2 ? customChars : PRESETS[preset].chars;

  const lines = useMemo(() => {
    if (!img) return [];
    return imageToAscii(img, width, chars, invert, contrast, brightnessAdj);
  }, [img, width, chars, invert, contrast, brightnessAdj]);

  const ascii = useMemo(() => lines.join('\n'), [lines]);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImgSrc(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function copyText() {
    await navigator.clipboard.writeText(ascii);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function downloadSvg() {
    const svg = buildSvg(lines, fontSize, fg, bg);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ascii-art.svg';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="container">
      <h1>ASCII Art Converter</h1>

      <section className="panel">
        <input type="file" accept="image/*" onChange={handleFile} />
      </section>

      <section className="panel">
        <h2>Symbole</h2>
        <div className="presets">
          {PRESETS.map((p, i) => (
            <button
              key={p.name}
              className={!useCustom && preset === i ? 'preset active' : 'preset'}
              onClick={() => {
                setPreset(i);
                setUseCustom(false);
              }}
            >
              <div className="preset-name">{p.name}</div>
              <div className="preset-preview">{p.chars}</div>
            </button>
          ))}
        </div>
        <label className="row">
          <input
            type="checkbox"
            checked={useCustom}
            onChange={(e) => setUseCustom(e.target.checked)}
          />
          Eigene Zeichen (dunkel → hell):
          <input
            type="text"
            value={customChars}
            onChange={(e) => setCustomChars(e.target.value)}
            placeholder="@#*+=- ."
            className="text-in"
          />
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={invert}
            onChange={(e) => {
              setInvert(e.target.checked);
              setFg(bg);
              setBg(fg);
            }}
          />
          Invertieren (tauscht Helligkeit & Farben)
        </label>
      </section>

      <section className="panel">
        <h2>Einstellungen</h2>
        <div className="settings">
          <label>
            Breite: {width}
            <input
              type="range"
              min={40}
              max={400}
              value={width}
              onChange={(e) => setWidth(Number(e.target.value))}
            />
          </label>
          <label>
            Schriftgröße: {fontSize}px
            <input
              type="range"
              min={4}
              max={32}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
            />
          </label>
          <label>
            Kontrast: {contrast.toFixed(2)}
            <input
              type="range"
              min={0.2}
              max={3}
              step={0.05}
              value={contrast}
              onChange={(e) => setContrast(Number(e.target.value))}
            />
          </label>
          <label>
            Helligkeit: {brightnessAdj >= 0 ? '+' : ''}
            {brightnessAdj.toFixed(2)}
            <input
              type="range"
              min={-0.5}
              max={0.5}
              step={0.02}
              value={brightnessAdj}
              onChange={(e) => setBrightnessAdj(Number(e.target.value))}
            />
          </label>
          <button
            type="button"
            className="reset-btn"
            onClick={() => {
              setContrast(1);
              setBrightnessAdj(0);
            }}
          >
            Kontrast/Helligkeit zurücksetzen
          </button>
          <label>
            Vordergrund
            <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} />
          </label>
          <label>
            Hintergrund
            <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} />
          </label>
        </div>
      </section>

      <section className="panel">
        <div className="actions">
          <button onClick={copyText} disabled={!ascii}>
            {copied ? 'Kopiert!' : 'Text kopieren'}
          </button>
          <button onClick={downloadSvg} disabled={!ascii}>
            SVG herunterladen
          </button>
        </div>
        {ascii ? (
          <pre
            className="ascii-output"
            style={{
              background: bg,
              color: fg,
              fontSize: `${fontSize}px`,
              lineHeight: `${fontSize}px`,
            }}
          >
            {ascii}
          </pre>
        ) : (
          <div className="empty">Bild auswählen, um ASCII Art zu erzeugen</div>
        )}
      </section>
    </div>
  );
}
