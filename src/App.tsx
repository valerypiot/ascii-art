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

type Theme = {
  name: string;
  fg: string;
  bg: string;
};

const THEMES: Theme[] = [
  { name: 'Terminal', fg: '#22c55e', bg: '#0a0a0a' },
  { name: 'Amber CRT', fg: '#ffb000', bg: '#1a0f00' },
  { name: 'Matrix', fg: '#00ff41', bg: '#020a05' },
  { name: 'Phosphor', fg: '#e8e8e8', bg: '#0d0d0f' },
  { name: 'Blueprint', fg: '#a8d4ff', bg: '#0a1929' },
  { name: 'Newspaper', fg: '#171717', bg: '#f5f1e8' },
  { name: 'Solarized', fg: '#93a1a1', bg: '#002b36' },
  { name: 'Rose', fg: '#ffd1dc', bg: '#1a0a14' },
];

function sampleLuma(img: HTMLImageElement): Uint8ClampedArray {
  const w = Math.min(200, img.width);
  const h = Math.max(1, Math.round((img.height / img.width) * w));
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

function autoLevels(luma: Uint8ClampedArray): { contrast: number; brightness: number } {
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
      let v = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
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

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildSvg(lines: string[], fontSize: number, fg: string, bg: string): string {
  const cellW = fontSize * 0.6;
  const cellH = fontSize;
  const cols = Math.max(...lines.map((l) => [...l].length), 0);
  const rows = lines.length;
  const w = Math.ceil(cols * cellW);
  const h = Math.ceil(rows * cellH);

  let body = '';
  for (let y = 0; y < lines.length; y++) {
    const chars = [...lines[y]];
    const yPos = (y + 0.82) * cellH;
    for (let x = 0; x < chars.length; x++) {
      const ch = chars[x];
      if (ch === ' ') continue;
      body += `<text x="${(x + 0.5) * cellW}" y="${yPos}" text-anchor="middle">${escapeXml(ch)}</text>`;
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
<rect width="100%" height="100%" fill="${bg}"/>
<g font-family="ui-monospace, Menlo, Consolas, 'Courier New', monospace" font-size="${fontSize}" fill="${fg}">${body}</g>
</svg>`;
}

export default function App() {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [width, setWidth] = useState(140);
  const [preset, setPreset] = useState(0);
  const [customChars, setCustomChars] = useState('');
  const [useCustom, setUseCustom] = useState(false);
  const [invert, setInvert] = useState(false);
  const [contrast, setContrast] = useState(1);
  const [brightnessAdj, setBrightnessAdj] = useState(0);
  const [fontSize, setFontSize] = useState(10);
  const [fg, setFg] = useState(THEMES[0].fg);
  const [bg, setBg] = useState(THEMES[0].bg);
  const [activeTheme, setActiveTheme] = useState<number | null>(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!imgSrc) return;
    const i = new Image();
    i.onload = () => {
      const auto = autoLevels(sampleLuma(i));
      setContrast(auto.contrast);
      setBrightnessAdj(auto.brightness);
      setImg(i);
    };
    i.src = imgSrc;
  }, [imgSrc]);

  const chars = useCustom && customChars.length >= 2 ? customChars : PRESETS[preset].chars;

  const lines = useMemo(() => {
    if (!img) return [];
    return imageToAscii(img, width, chars, invert, contrast, brightnessAdj);
  }, [img, width, chars, invert, contrast, brightnessAdj]);

  const ascii = useMemo(() => lines.join('\n'), [lines]);
  const svg = useMemo(
    () => (lines.length ? buildSvg(lines, fontSize, fg, bg) : ''),
    [lines, fontSize, fg, bg],
  );
  const svgDataUri = useMemo(
    () => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : ''),
    [svg],
  );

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
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ascii-art.svg';
    a.click();
    URL.revokeObjectURL(url);
  }

  function autoTune() {
    if (!img) return;
    const auto = autoLevels(sampleLuma(img));
    setContrast(auto.contrast);
    setBrightnessAdj(auto.brightness);
  }

  function applyTheme(i: number) {
    setFg(THEMES[i].fg);
    setBg(THEMES[i].bg);
    setActiveTheme(i);
  }

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>ASCII Art Converter</h1>
          <div className="subtitle">Bild hochladen, lokal in ASCII rendern, als SVG exportieren.</div>
        </div>
      </header>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Bild</h2>
        </div>
        <div className="file-input-wrap">
          <input type="file" accept="image/*" onChange={handleFile} />
          {img && (
            <span className="subtitle">
              {img.naturalWidth} × {img.naturalHeight}
            </span>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Symbole</h2>
        </div>
        <p className="card-desc">Wähle eine Zeichen-Palette oder definiere eigene.</p>
        <div className="presets">
          {PRESETS.map((p, i) => (
            <button
              key={p.name}
              type="button"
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
          Eigene Zeichen (dunkel → hell)
          <input
            type="text"
            value={customChars}
            onChange={(e) => setCustomChars(e.target.value)}
            placeholder="@#*+=- ."
            className="text-in"
          />
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={invert}
            onChange={(e) => {
              setInvert(e.target.checked);
              setFg(bg);
              setBg(fg);
              setActiveTheme(null);
            }}
          />
          Invertieren (tauscht Helligkeit & Farben)
        </label>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Farb-Themes</h2>
        </div>
        <p className="card-desc">Kuratierte Kombinationen, die direkt gut aussehen.</p>
        <div className="themes">
          {THEMES.map((t, i) => (
            <button
              key={t.name}
              type="button"
              className={activeTheme === i ? 'theme active' : 'theme'}
              onClick={() => applyTheme(i)}
            >
              <span
                className="theme-swatch"
                style={{ background: t.bg, color: t.fg }}
              >
                @
              </span>
              <span className="theme-name">{t.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Einstellungen</h2>
          <button
            type="button"
            className="btn-secondary"
            onClick={autoTune}
            disabled={!img}
          >
            Auto-Kontrast
          </button>
        </div>
        <div className="settings">
          <label>
            Breite <span className="value">{width}</span>
            <input
              type="range"
              min={40}
              max={400}
              value={width}
              onChange={(e) => setWidth(Number(e.target.value))}
            />
          </label>
          <label>
            Schriftgröße <span className="value">{fontSize}px</span>
            <input
              type="range"
              min={4}
              max={32}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
            />
          </label>
          <label>
            Kontrast <span className="value">{contrast.toFixed(2)}</span>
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
            Helligkeit{' '}
            <span className="value">
              {brightnessAdj >= 0 ? '+' : ''}
              {brightnessAdj.toFixed(2)}
            </span>
            <input
              type="range"
              min={-0.5}
              max={0.5}
              step={0.02}
              value={brightnessAdj}
              onChange={(e) => setBrightnessAdj(Number(e.target.value))}
            />
          </label>
          <label>
            Vordergrund
            <input
              type="color"
              value={fg}
              onChange={(e) => {
                setFg(e.target.value);
                setActiveTheme(null);
              }}
            />
          </label>
          <label>
            Hintergrund
            <input
              type="color"
              value={bg}
              onChange={(e) => {
                setBg(e.target.value);
                setActiveTheme(null);
              }}
            />
          </label>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Vorschau</h2>
          <div className="actions" style={{ margin: 0 }}>
            <button className="btn-secondary" onClick={copyText} disabled={!ascii}>
              {copied ? 'Kopiert' : 'Text kopieren'}
            </button>
            <button className="btn" onClick={downloadSvg} disabled={!svg}>
              SVG herunterladen
            </button>
          </div>
        </div>
        {svgDataUri ? (
          <div className="compare">
            <div className="compare-tile">
              <span className="compare-label">Original</span>
              <img src={imgSrc!} alt="Original" />
            </div>
            <div className="compare-tile" style={{ background: bg }}>
              <span className="compare-label">ASCII</span>
              <img src={svgDataUri} alt="ASCII Art" />
            </div>
          </div>
        ) : (
          <div className="empty">Bild auswählen, um ASCII Art zu erzeugen</div>
        )}
      </section>
    </div>
  );
}
