import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  AsciiOpts,
  AsciiResult,
  autoLevels,
  buildHtml,
  buildSvg,
  imageToAscii,
  sampleLuma,
  svgToRaster,
  toText,
} from './lib';

type Preset = { name: string; chars: string };

const PRESETS: Preset[] = [
  { name: 'Classic', chars: '@%#*+=-:. ' },
  { name: 'Blocks', chars: '█▓▒░ ' },
  { name: 'Hearts', chars: '❤♥♡· ' },
  { name: 'Dots', chars: '●◉○∘· ' },
  { name: 'Stars', chars: '★✦✧✩· ' },
  { name: 'Letters', chars: 'MN8&%#*+. ' },
  { name: 'Numbers', chars: '8693210 ' },
  { name: 'Shapes', chars: '■▣▤▥▦· ' },
  { name: 'Shadow', chars: '▓▒░ ' },
  { name: 'Minimal', chars: '●·  ' },
];

type Theme = { name: string; fg: string; bg: string };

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

type ExportFormat = 'svg' | 'png' | 'jpeg' | 'html';

type Settings = {
  width: number;
  preset: number;
  useCustom: boolean;
  customChars: string;
  invert: boolean;
  contrast: number;
  brightness: number;
  fontSize: number;
  fg: string;
  bg: string;
  cellAspect: number;
  braille: boolean;
  edge: boolean;
  dither: boolean;
  color: boolean;
  exportFormat: ExportFormat;
};

const DEFAULTS: Settings = {
  width: 140,
  preset: 0,
  useCustom: false,
  customChars: '',
  invert: false,
  contrast: 1,
  brightness: 0,
  fontSize: 10,
  fg: THEMES[0].fg,
  bg: THEMES[0].bg,
  cellAspect: 0.5,
  braille: false,
  edge: false,
  dither: false,
  color: false,
  exportFormat: 'svg',
};

function encodeSettings(s: Settings): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(s))));
}

function decodeSettings(h: string): Partial<Settings> | null {
  try {
    return JSON.parse(decodeURIComponent(escape(atob(h))));
  } catch {
    return null;
  }
}

export default function App() {
  const initial = useMemo<Settings>(() => {
    const m = window.location.hash.match(/s=([^&]+)/);
    if (m) {
      const s = decodeSettings(m[1]);
      if (s) return { ...DEFAULTS, ...s };
    }
    return DEFAULTS;
  }, []);

  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [s, setS] = useState<Settings>(initial);
  const [activeTheme, setActiveTheme] = useState<number | null>(0);
  const [copied, setCopied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [webcamActive, setWebcamActive] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [result, setResult] = useState<AsciiResult>({ cells: [], cols: 0, rows: 0 });
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const update = useCallback(<K extends keyof Settings>(k: K, v: Settings[K]) => {
    setS((p) => ({ ...p, [k]: v }));
  }, []);

  const chars =
    s.useCustom && s.customChars.length >= 2 ? s.customChars : PRESETS[s.preset].chars;

  const opts: AsciiOpts = useMemo(
    () => ({
      width: s.width,
      chars,
      invert: s.invert,
      contrast: s.contrast,
      brightness: s.brightness,
      cellAspect: s.cellAspect,
      braille: s.braille,
      edge: s.edge,
      dither: s.dither,
      color: s.color,
    }),
    [
      s.width,
      chars,
      s.invert,
      s.contrast,
      s.brightness,
      s.cellAspect,
      s.braille,
      s.edge,
      s.dither,
      s.color,
    ],
  );

  useEffect(() => {
    window.location.hash = `s=${encodeSettings(s)}`;
  }, [s]);

  useEffect(() => {
    if (!imgSrc) return;
    const i = new Image();
    i.onload = () => {
      const auto = autoLevels(sampleLuma(i));
      setS((p) => ({ ...p, contrast: auto.contrast, brightness: auto.brightness }));
      setImg(i);
    };
    i.src = imgSrc;
  }, [imgSrc]);

  useEffect(() => {
    if (webcamActive || !img) return;
    setResult(imageToAscii(img, img.naturalWidth, img.naturalHeight, opts));
  }, [img, opts, webcamActive]);

  useEffect(() => {
    if (!webcamActive) return;
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      if (t - last > 80) {
        const v = videoRef.current;
        if (v && v.videoWidth) {
          setResult(imageToAscii(v, v.videoWidth, v.videoHeight, opts));
        }
        last = t;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [webcamActive, opts]);

  const svg = useMemo(
    () => (result.cells.length ? buildSvg(result, s.fontSize, s.fg, s.bg, s.color) : ''),
    [result, s.fontSize, s.fg, s.bg, s.color],
  );
  const svgDataUri = useMemo(
    () => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : ''),
    [svg],
  );

  const handleFileObject = useCallback((file: File) => {
    if (webcamActive) stopWebcam();
    const reader = new FileReader();
    reader.onload = () => setImgSrc(reader.result as string);
    reader.readAsDataURL(file);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFileObject(file);
  }

  useEffect(() => {
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) {
        e.preventDefault();
        setDragging(true);
      }
    };
    const onDragLeave = (e: DragEvent) => {
      if (e.relatedTarget == null) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer?.files[0];
      if (file && file.type.startsWith('image/')) handleFileObject(file);
    };
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.type.startsWith('image/')) {
          const f = it.getAsFile();
          if (f) {
            handleFileObject(f);
            e.preventDefault();
            return;
          }
        }
      }
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('paste', onPaste);
    };
  }, [handleFileObject]);

  function stopWebcam() {
    const v = videoRef.current;
    if (v?.srcObject) {
      (v.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
      v.srcObject = null;
    }
    setWebcamActive(false);
  }

  async function toggleWebcam() {
    if (webcamActive) {
      stopWebcam();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
        audio: false,
      });
      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        v.muted = true;
        await v.play();
      }
      setImg(null);
      setImgSrc(null);
      setWebcamActive(true);
    } catch {
      alert('Webcam-Zugriff abgelehnt oder nicht verfügbar.');
    }
  }

  useEffect(() => () => stopWebcam(), []);

  async function copyText() {
    await navigator.clipboard.writeText(toText(result));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function doExport() {
    if (!svg) return;
    if (s.exportFormat === 'svg') {
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      triggerDownload(blob, 'ascii-art.svg');
    } else if (s.exportFormat === 'html') {
      const html = buildHtml(result, s.fontSize, s.fg, s.bg, s.color);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      triggerDownload(blob, 'ascii-art.html');
    } else {
      const blob = await svgToRaster(svg, s.exportFormat, 2, s.bg);
      triggerDownload(blob, `ascii-art.${s.exportFormat === 'jpeg' ? 'jpg' : 'png'}`);
    }
  }

  function autoTune() {
    if (!img) return;
    const auto = autoLevels(sampleLuma(img));
    setS((p) => ({ ...p, contrast: auto.contrast, brightness: auto.brightness }));
  }

  function applyTheme(i: number) {
    setActiveTheme(i);
    setS((p) => ({ ...p, fg: THEMES[i].fg, bg: THEMES[i].bg }));
  }

  function copyShareLink() {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="container">
      {dragging && <div className="drop-overlay">Bild hier loslassen</div>}
      <video ref={videoRef} style={{ display: 'none' }} playsInline />

      <header className="header">
        <div>
          <h1>ASCII Art Converter</h1>
          <div className="subtitle">
            Bild hochladen, lokal rendern, exportieren. Drag & Drop oder Strg+V funktionieren auch.
          </div>
        </div>
      </header>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Bild</h2>
          <div className="actions" style={{ margin: 0 }}>
            <button className="btn-secondary" onClick={toggleWebcam}>
              {webcamActive ? 'Webcam stoppen' : 'Webcam starten'}
            </button>
            <button className="btn-secondary" onClick={copyShareLink} disabled={!img && !webcamActive}>
              Link teilen
            </button>
          </div>
        </div>
        <div className="file-input-wrap">
          <input type="file" accept="image/*" onChange={handleFile} />
          {img && (
            <span className="subtitle">
              {img.naturalWidth} × {img.naturalHeight}
            </span>
          )}
          {webcamActive && <span className="subtitle">Live von Webcam</span>}
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Symbole</h2>
        </div>
        <div className="presets">
          {PRESETS.map((p, i) => (
            <button
              key={p.name}
              type="button"
              className={!s.useCustom && !s.braille && s.preset === i ? 'preset active' : 'preset'}
              onClick={() => {
                update('preset', i);
                update('useCustom', false);
                update('braille', false);
              }}
            >
              <div className="preset-name">{p.name}</div>
              <div className="preset-preview">{p.chars}</div>
            </button>
          ))}
          <button
            type="button"
            className={s.braille ? 'preset active' : 'preset'}
            onClick={() => update('braille', !s.braille)}
          >
            <div className="preset-name">Braille</div>
            <div className="preset-preview">⠿⠷⠧⠆ </div>
          </button>
        </div>
        <label className="row">
          <input
            type="checkbox"
            checked={s.useCustom}
            onChange={(e) => update('useCustom', e.target.checked)}
            disabled={s.braille}
          />
          Eigene Zeichen (dunkel → hell)
          <input
            type="text"
            value={s.customChars}
            onChange={(e) => update('customChars', e.target.value)}
            placeholder="@#*+=- ."
            className="text-in"
            disabled={s.braille}
          />
        </label>
        <div className="toggle-grid">
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={s.invert}
              onChange={(e) => {
                update('invert', e.target.checked);
                setS((p) => ({ ...p, fg: s.bg, bg: s.fg }));
                setActiveTheme(null);
              }}
            />
            Invertieren
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={s.edge}
              onChange={(e) => update('edge', e.target.checked)}
            />
            Kanten-Erkennung
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={s.dither}
              onChange={(e) => update('dither', e.target.checked)}
            />
            Dithering (Floyd-Steinberg)
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={s.color}
              onChange={(e) => update('color', e.target.checked)}
            />
            Farbiger ASCII
          </label>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Farb-Themes</h2>
        </div>
        <div className="themes">
          {THEMES.map((t, i) => (
            <button
              key={t.name}
              type="button"
              className={activeTheme === i ? 'theme active' : 'theme'}
              onClick={() => applyTheme(i)}
            >
              <span className="theme-swatch" style={{ background: t.bg, color: t.fg }}>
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
          <button type="button" className="btn-secondary" onClick={autoTune} disabled={!img}>
            Auto-Kontrast
          </button>
        </div>
        <div className="settings">
          <label>
            Breite <span className="value">{s.width}</span>
            <input
              type="range"
              min={40}
              max={400}
              value={s.width}
              onChange={(e) => update('width', Number(e.target.value))}
            />
          </label>
          <label>
            Schriftgröße <span className="value">{s.fontSize}px</span>
            <input
              type="range"
              min={4}
              max={32}
              value={s.fontSize}
              onChange={(e) => update('fontSize', Number(e.target.value))}
            />
          </label>
          <label>
            Zellen-Verhältnis <span className="value">{s.cellAspect.toFixed(2)}</span>
            <input
              type="range"
              min={0.3}
              max={0.8}
              step={0.02}
              value={s.cellAspect}
              onChange={(e) => update('cellAspect', Number(e.target.value))}
            />
          </label>
          <label>
            Kontrast <span className="value">{s.contrast.toFixed(2)}</span>
            <input
              type="range"
              min={0.2}
              max={3}
              step={0.05}
              value={s.contrast}
              onChange={(e) => update('contrast', Number(e.target.value))}
            />
          </label>
          <label>
            Helligkeit{' '}
            <span className="value">
              {s.brightness >= 0 ? '+' : ''}
              {s.brightness.toFixed(2)}
            </span>
            <input
              type="range"
              min={-0.5}
              max={0.5}
              step={0.02}
              value={s.brightness}
              onChange={(e) => update('brightness', Number(e.target.value))}
            />
          </label>
          <label>
            Vordergrund
            <input
              type="color"
              value={s.fg}
              onChange={(e) => {
                update('fg', e.target.value);
                setActiveTheme(null);
              }}
            />
          </label>
          <label>
            Hintergrund
            <input
              type="color"
              value={s.bg}
              onChange={(e) => {
                update('bg', e.target.value);
                setActiveTheme(null);
              }}
            />
          </label>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Vorschau & Export</h2>
          <div className="actions" style={{ margin: 0 }}>
            <select
              className="select"
              value={s.exportFormat}
              onChange={(e) => update('exportFormat', e.target.value as ExportFormat)}
            >
              <option value="svg">SVG (Vektor)</option>
              <option value="png">PNG</option>
              <option value="jpeg">JPEG</option>
              <option value="html">HTML</option>
            </select>
            <button className="btn-secondary" onClick={copyText} disabled={!result.cells.length}>
              {copied ? 'Kopiert' : 'Text kopieren'}
            </button>
            <button className="btn" onClick={doExport} disabled={!svg}>
              Herunterladen
            </button>
          </div>
        </div>
        {svgDataUri ? (
          <div className="compare">
            <div className="compare-tile">
              <span className="compare-label">Original</span>
              {webcamActive ? (
                <WebcamMirror videoRef={videoRef} />
              ) : (
                imgSrc && <img src={imgSrc} alt="Original" />
              )}
            </div>
            <div
              className="compare-tile clickable"
              style={{ background: s.bg }}
              onClick={() => setShowModal(true)}
              title="Klicken für Vollbild"
            >
              <span className="compare-label">ASCII</span>
              <img src={svgDataUri} alt="ASCII Art" />
            </div>
          </div>
        ) : (
          <div className="empty">
            Bild auswählen, hineinziehen oder mit Strg+V einfügen — oder Webcam starten.
          </div>
        )}
      </section>

      {showModal && svgDataUri && (
        <div className="modal" onClick={() => setShowModal(false)}>
          <div className="modal-inner" style={{ background: s.bg }}>
            <img src={svgDataUri} alt="ASCII Art" />
          </div>
          <button className="modal-close" onClick={() => setShowModal(false)}>
            Schließen
          </button>
        </div>
      )}
    </div>
  );
}

function WebcamMirror({ videoRef }: { videoRef: React.RefObject<HTMLVideoElement> }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const v = videoRef.current;
      const c = canvasRef.current;
      if (v && c && v.videoWidth) {
        c.width = v.videoWidth;
        c.height = v.videoHeight;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(v, 0, 0);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [videoRef]);
  return <canvas ref={canvasRef} style={{ width: '100%', height: 'auto', display: 'block' }} />;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
