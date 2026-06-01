import { useState, useRef, useEffect } from 'react';

const CHARS = '@%#*+=-:. ';

function imageToAscii(img: HTMLImageElement, width: number): string {
  const aspectRatio = img.height / img.width;
  const height = Math.round(width * aspectRatio * 0.5);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, width, height);

  const data = ctx.getImageData(0, 0, width, height).data;
  let ascii = '';
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const brightness = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const idx = Math.floor(brightness * (CHARS.length - 1));
      ascii += CHARS[idx];
    }
    ascii += '\n';
  }
  return ascii;
}

export default function App() {
  const [ascii, setAscii] = useState('');
  const [width, setWidth] = useState(120);
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!imgSrc) return;
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setAscii(imageToAscii(img, width));
    };
    img.src = imgSrc;
  }, [imgSrc, width]);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImgSrc(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function copyToClipboard() {
    await navigator.clipboard.writeText(ascii);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="container">
      <h1>ASCII Art Converter</h1>
      <div className="controls">
        <input type="file" accept="image/*" onChange={handleFile} />
        <label>
          Breite: {width}
          <input
            type="range"
            min={40}
            max={300}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
          />
        </label>
        <button onClick={copyToClipboard} disabled={!ascii}>
          {copied ? 'Kopiert!' : 'Kopieren'}
        </button>
      </div>
      {ascii ? (
        <pre className="ascii-output">{ascii}</pre>
      ) : (
        <div className="empty">Bild auswählen, um ASCII Art zu erzeugen</div>
      )}
    </div>
  );
}
