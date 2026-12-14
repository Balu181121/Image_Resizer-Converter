"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine, ArrowLeftRight, Check, ChevronDown, CircleHelp,
  FileImage, ImagePlus, LockKeyhole, Maximize2, Minus, Plus,
  Moon, RefreshCw, ShieldCheck, Sparkles, Sun, Upload, X,
} from "lucide-react";
import AdSlot from "./components/AdSlot";
import Brand from "./components/Brand";
import { useTheme } from "./components/ThemeProvider";

type ImageFile = { file: File; url: string; width: number; height: number };
type OutputFormat = "original" | "image/png" | "image/jpeg" | "image/webp" | "image/avif";
const formatLabels: Record<OutputFormat, string> = {
  original: "Keep original", "image/png": "PNG", "image/jpeg": "JPG",
  "image/webp": "WebP", "image/avif": "AVIF",
};
const prettySize = (bytes: number) => bytes < 1024 * 1024
  ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<ImageFile | null>(null);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [locked, setLocked] = useState(true);
  const [format, setFormat] = useState<OutputFormat>("original");
  const [quality, setQuality] = useState(100);
  const [targetSize, setTargetSize] = useState("");
  const [sizeUnit, setSizeUnit] = useState<"KB" | "MB">("KB");
  const [resultUrl, setResultUrl] = useState("");
  const [resultSize, setResultSize] = useState(0);
  const [resultWidth, setResultWidth] = useState(0);
  const [resultHeight, setResultHeight] = useState(0);
  const [resultMime, setResultMime] = useState("");
  const [sizeWarning, setSizeWarning] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const isConverted = !!image && (width !== image.width || height !== image.height || format !== "original" || targetSize !== "");

  const loadFile = useCallback((file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      setError("Choose a supported image file such as PNG, JPG, WebP, GIF, or AVIF."); return;
    }
    if (file.size > 50 * 1024 * 1024) { setError("This file is over 50 MB. Choose a smaller image to continue."); return; }
    setError(""); setResultUrl("");
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImage({ file, url, width: img.naturalWidth, height: img.naturalHeight });
      setWidth(img.naturalWidth); setHeight(img.naturalHeight);
      setFormat("original"); setQuality(100); setTargetSize(""); setSizeUnit("KB"); setSizeWarning("");
    };
    img.onerror = () => { URL.revokeObjectURL(url); setError("We couldn’t open that image. Try a different file."); };
    img.src = url;
  }, []);

  useEffect(() => () => { if (image) URL.revokeObjectURL(image.url); }, [image]);
  useEffect(() => () => { if (resultUrl && resultUrl !== image?.url) URL.revokeObjectURL(resultUrl); }, [resultUrl, image]);

  const clearResult = () => {
    if (resultUrl && resultUrl !== image?.url) URL.revokeObjectURL(resultUrl);
    setResultUrl(""); setSizeWarning("");
  };

  const setDimension = (key: "width" | "height", value: number) => {
    if (!image || !Number.isFinite(value)) return;
    clearResult();
    const next = Math.max(1, Math.min(12000, Math.round(value)));
    if (key === "width") {
      setWidth(next); if (locked) setHeight(Math.max(1, Math.round(next * image.height / image.width)));
    } else {
      setHeight(next); if (locked) setWidth(Math.max(1, Math.round(next * image.width / image.height)));
    }
  };

  const resizeBy = (factor: number) => {
    if (!image) return;
    setDimension("width", Math.round(width * factor));
  };

  const processImage = async () => {
    if (!image) return;
    setWorking(true); setError("");
    try {
      const requestedBytes = targetSize ? Number(targetSize) * (sizeUnit === "MB" ? 1024 * 1024 : 1024) : 0;
      if (targetSize && (!Number.isFinite(requestedBytes) || requestedBytes < 1024)) {
        throw new Error("Enter a target size of at least 1 KB.");
      }
      if (!requestedBytes && width === image.width && height === image.height && format === "original") {
        if (resultUrl) URL.revokeObjectURL(resultUrl);
        setResultUrl(image.url); setResultSize(image.file.size); setResultWidth(image.width); setResultHeight(image.height); setResultMime(image.file.type); setSizeWarning(""); setWorking(false); return;
      }
      const source = await createImageBitmap(image.file);
      const canvas = document.createElement("canvas");
      const originalType = image.file.type as OutputFormat;
      const canvasFormats: OutputFormat[] = ["image/png", "image/jpeg", "image/webp", "image/avif"];
      if (format === "original" && !canvasFormats.includes(originalType)) {
        source.close();
        throw new Error(`This browser can’t resize ${image.file.type.replace("image/", "").toUpperCase()} while keeping that format. Choose an output format to convert it.`);
      }
      const mime: OutputFormat = format === "original" ? originalType : format;
      let outputWidth = width;
      let outputHeight = height;
      const encode = (q: number) => new Promise<Blob>((resolve, reject) => canvas.toBlob(
        b => b ? resolve(b) : reject(new Error("This format isn’t supported by your browser. Try PNG, JPG, or WebP.")), mime, q,
      ));
      const draw = () => {
        canvas.width = outputWidth; canvas.height = outputHeight;
        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) throw new Error("Your browser couldn’t prepare the image.");
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
        ctx.drawImage(source, 0, 0, outputWidth, outputHeight);
      };
      draw();
      let blob: Blob;
      let warning = "";
      if (requestedBytes && mime !== "image/png") {
        const findBestQuality = async () => {
          let low = 0.2;
          let high = quality / 100;
          let best = await encode(low);
          if (best.size > requestedBytes) return best;
          for (let i = 0; i < 8; i++) {
            const mid = (low + high) / 2;
            const candidate = await encode(mid);
            if (candidate.size <= requestedBytes) { low = mid; best = candidate; }
            else high = mid;
          }
          return best;
        };
        blob = await findBestQuality();
        for (let i = 0; blob.size > requestedBytes && (outputWidth > 32 || outputHeight > 32) && i < 12; i++) {
          const factor = Math.max(0.5, Math.min(0.9, Math.sqrt(requestedBytes / blob.size) * 0.92));
          outputWidth = Math.max(1, Math.round(outputWidth * factor));
          outputHeight = Math.max(1, Math.round(outputHeight * factor));
          draw(); blob = await findBestQuality();
        }
        if (blob.size > requestedBytes) warning = "This image can’t reach that size at its current minimum dimensions. The result is the smallest we could make.";
      } else {
        blob = await encode(quality / 100);
        if (requestedBytes && blob.size > requestedBytes) {
          for (let i = 0; blob.size > requestedBytes && (outputWidth > 32 || outputHeight > 32) && i < 12; i++) {
            const factor = Math.max(0.5, Math.min(0.9, Math.sqrt(requestedBytes / blob.size) * 0.92));
            outputWidth = Math.max(1, Math.round(outputWidth * factor));
            outputHeight = Math.max(1, Math.round(outputHeight * factor));
            draw(); blob = await encode(quality / 100);
          }
          if (blob.size > requestedBytes) warning = "This image can’t reach that size at its current minimum dimensions. The result is the smallest we could make.";
        }
      }
      source.close();
      if (blob.type !== mime) throw new Error(`${formatLabels[mime]} export isn’t supported by this browser. Choose another output format.`);
      if (resultUrl) URL.revokeObjectURL(resultUrl);
      setResultUrl(URL.createObjectURL(blob)); setResultSize(blob.size); setResultWidth(outputWidth); setResultHeight(outputHeight); setResultMime(blob.type); setSizeWarning(warning);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong while processing the image.");
    } finally { setWorking(false); }
  };

  const download = () => {
    if (!resultUrl || !image) return;
    const ext = resultUrl === image.url ? image.file.name.split(".").pop() || "png"
      : resultMime === "image/jpeg" ? "jpg" : resultMime.split("/")[1] || "png";
    const base = image.file.name.replace(/\.[^.]+$/, "");
    const a = document.createElement("a"); a.href = resultUrl; a.download = `${base}-${resultWidth}x${resultHeight}.${ext}`; a.click();
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <Brand />
        <nav className="topnav" aria-label="Main navigation"><a className="nav-active" href="#workspace">Image studio</a><a href="#how-it-works">How it works</a></nav>
        <div className="top-right"><span className="privacy-pill"><span className="privacy-dot" /> 100% private</span><button className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>{theme === "dark" ? <Sun size={17}/> : <Moon size={17}/>}</button><button className="help-button" aria-label="About Pixraft" title="Your images are processed on your device"><CircleHelp size={18}/></button></div>
      </header>

      <section className="hero" id="workspace">
        <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line"/> A LITTLE LESS FILE. A LOT MORE YOU.</div>
          <h1>Less file.<br/><span>More image.</span></h1>
          <p className="hero-subtitle">Make every pixel pull its weight. Resize and convert right here in your browser.</p>
          <div className="hero-benefits"><span><ShieldCheck size={15}/> Files stay on your device</span><span> Fine-tune every export</span></div>
        </div>
        <div className="hero-sticker"><span className="sticker-sparkle">✳</span><span>NO CLOUD UPLOADS<br/><b>Just you + your pixels.</b></span></div>
        <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="art-card back-card"/><div className="art-card middle-card"/><div className="art-card front-card"><div className="art-sun"/><div className="art-hill hill-back"/><div className="art-hill hill-front"/><div className="art-flower">✳</div></div><span className="art-tag tag-top">3000 × 2000</span><span className="art-tag tag-bottom"> full resolution</span></div>
      </section>

      <section className="workspace-card" aria-label="Image workspace">
        <div className="workspace-heading"><div><span className="step-label">01 <span/> THE PIXEL WORKSHOP</span><h2>Make your next great export</h2><p>One image in. Your settings. Your finished file.</p></div><span className="supported-note"><FileImage size={15}/> JPG, PNG, WebP and more</span></div>
        {!image ? <div className={`dropzone ${dragging ? "dropzone-active" : ""}`} onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); loadFile(e.dataTransfer.files[0]); }}>
          <input ref={inputRef} type="file" accept="image/*" className="visually-hidden" onChange={e => loadFile(e.target.files?.[0])}/>
          <div className="upload-illustration"><div className="upload-orbit"/><span className="upload-main"><ImagePlus size={26}/></span><span className="upload-mini"><Plus size={12}/></span></div>
          <h3>Drop your image right here</h3><p>or <button className="browse-link" onClick={() => inputRef.current?.click()}>browse files</button> from your device</p>
          <button className="upload-button" onClick={() => inputRef.current?.click()}><Upload size={16}/> Choose an image <span>↗</span></button>
          <div className="dropzone-foot"><LockKeyhole size={13}/> Your files never leave your device <span>·</span> Max 50 MB</div>
        </div> : <div className="editor-grid">
          <div className="preview-panel"><div className="preview-toolbar"><span className="preview-label"><span className="preview-live-dot"/> YOUR IMAGE</span><button className="icon-button" aria-label="Remove image" title="Remove image" onClick={() => { setImage(null); setResultUrl(""); if (inputRef.current) inputRef.current.value = ""; }}><X size={16}/></button></div>
            <div className="image-preview"><img src={image.url} alt="Image preview"/><span className="dimension-chip">{image.width} × {image.height} px</span></div>
            <div className="file-detail"><span className="file-icon"><FileImage size={17}/></span><span className="file-name">{image.file.name}</span><span className="file-size">{prettySize(image.file.size)}</span></div>
            <button className="replace-link" onClick={() => inputRef.current?.click()}><RefreshCw size={13}/> Replace image</button><input ref={inputRef} type="file" accept="image/*" className="visually-hidden" onChange={e => loadFile(e.target.files?.[0])}/>
          </div>
          <div className="settings-panel"><div className="settings-title"><div><span className="step-label">02 <span/> MAKE IT YOURS</span><h3>Adjust your image</h3></div><span className="settings-spark">✳</span></div>
            <div className="control-group"><div className="control-heading"><label>Dimensions</label><span className="control-hint">Pixels</span></div><div className="dimensions-row"><div className="dimension-field"><span>W</span><input aria-label="Width in pixels" type="number" min={1} max={12000} value={width} onChange={e => setDimension("width", Number(e.target.value))}/></div><button className={`lock-button ${locked ? "locked" : ""}`} onClick={() => setLocked(!locked)} aria-label={locked ? "Unlock aspect ratio" : "Lock aspect ratio"} title={locked ? "Aspect ratio locked" : "Aspect ratio unlocked"}><LockKeyhole size={15}/></button><div className="dimension-field"><span>H</span><input aria-label="Height in pixels" type="number" min={1} max={12000} value={height} onChange={e => setDimension("height", Number(e.target.value))}/></div></div>
              <div className="quick-sizes"><button onClick={() => resizeBy(.5)}><Minus size={12}/> 50%</button><button onClick={() => resizeBy(.75)}>75%</button><button onClick={() => {if (image) {setWidth(image.width);setHeight(image.height);}}}><Maximize2 size={12}/> Original size</button></div></div>
            <div className="control-divider"/><div className="control-group"><div className="control-heading"><label htmlFor="format-select">Output format</label><span className="control-hint">Convert to</span></div><div className="select-wrap"><ArrowLeftRight size={15}/><select id="format-select" value={format} onChange={e => {clearResult();setFormat(e.target.value as OutputFormat);}}>{Object.entries(formatLabels).map(([value, label]) => <option key={value} value={value}>{value === "original" && image ? `Original format (${image.file.type.replace("image/", "").toUpperCase()})` : label}</option>)}</select><ChevronDown size={15}/></div></div>
            <div className="target-size-group"><div className="control-heading"><label htmlFor="target-size">Target maximum file size</label><span className="control-hint">Optional</span></div><div className="target-size-row"><input id="target-size" aria-label="Maximum output file size" type="number" min="1" step="1" placeholder="e.g. 300" value={targetSize} onChange={e => {clearResult();setTargetSize(e.target.value);}}/><select aria-label="Target size unit" value={sizeUnit} onChange={e => {clearResult();setSizeUnit(e.target.value as "KB" | "MB");}}><option>KB</option><option>MB</option></select></div><p className="target-hint">{targetSize && format === "original" ? "Keeps the uploaded format; dimensions may be reduced to meet the target." : "We’ll try to fit under this size while keeping the image looking good."}</p></div>
            {format !== "original" && format !== "image/png" && <div className="quality-group"><div className="quality-label"><label htmlFor="quality-range">Image quality</label><span>{quality}% <span className="quality-great">· {quality >= 95 ? "Excellent" : quality >= 85 ? "Great" : "Good"}</span></span></div><input id="quality-range" type="range" min="75" max="100" value={quality} onChange={e => {clearResult();setQuality(Number(e.target.value));}}/><div className="range-ends"><span>Smaller file</span><span>More detail</span></div></div>}
            <div className="quality-note"><ShieldCheck size={15}/><span><b>Quality comes first.</b> We use high-quality resampling. PNG stays lossless; compressed formats may have small tradeoffs. Very small targets can require lower dimensions or quality.</span></div>
            {error && <div className="error-message" role="alert">{error}</div>}
            {resultUrl ? <><div className="success-result"><div className="success-icon"><Check size={16}/></div><div className="success-copy"><b>Your image is ready</b><span>{resultWidth} × {resultHeight} px · {prettySize(resultSize)}{targetSize && resultSize <= Number(targetSize) * (sizeUnit === "MB" ? 1024 * 1024 : 1024) ? " · within target" : ""}</span></div><button className="download-button" onClick={download}><ArrowDownToLine size={17}/> Download</button></div>{sizeWarning && <p className="size-warning" role="status">{sizeWarning}</p>}</> : <button className="process-button" onClick={processImage} disabled={working}>{working ? <><RefreshCw size={17} className="spin"/> Processing image…</> : <><Sparkles size={17}/> {isConverted ? "Apply changes" : "Prepare image"}<span>→</span></>}</button>}
            <p className="secure-caption"><LockKeyhole size={12}/> Processed on your device. Never uploaded.</p>
          </div>
        </div>}
      </section>

      <AdSlot client={process.env.NEXT_PUBLIC_ADSENSE_CLIENT} slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME} />

      <section className="how-section" id="how-it-works"><div className="how-heading"><span className="eyebrow"><span className="eyebrow-line"/> NICE AND SIMPLE</span><h2>Three little steps.<br/><span>One lovely result.</span></h2></div>
        <div className="steps-grid"><article className="step-card"><span className="step-number">01</span><span className="step-icon lilac"><ImagePlus size={20}/></span><h3>Bring your image</h3><p>Drop in a photo or browse your files. It stays right on your device.</p><span className="step-art-art">✳</span></article><article className="step-card"><span className="step-number">02</span><span className="step-icon mint"><Maximize2 size={19}/></span><h3>Make it just right</h3><p>Pick your dimensions, lock the ratio and choose the format you need.</p><span className="step-art-art second">⌘</span></article><article className="step-card"><span className="step-number">03</span><span className="step-icon peach"><ArrowDownToLine size={20}/></span><h3>Save the good stuff</h3><p>Download your finished image at full resolution, ready to share.</p><span className="step-art-art third">✦</span></article></div>
      </section>
      <section className="image-notes"><div className="notes-intro"><span className="eyebrow"><span className="eyebrow-line"/> A USEFUL LITTLE FIELD GUIDE</span><h2>Smaller files.<br/><span>Clear expectations.</span></h2><p>File size and image quality are related, but they aren’t the same thing. Here’s what to expect when you resize or convert.</p></div><div className="notes-list"><article><span>01 / QUALITY</span><h3>Can 300 KB look like 2 MB?</h3><p>Often, yes. A 2 MB photo can sometimes shrink to around 300 KB with little visible difference. The result depends on image detail, format and dimensions, so compare the preview before downloading.</p></article><article><span>02 / TINY TARGETS</span><h3>What about a 10 KB image?</h3><p>That is a very small target for a photo. The tool may need to lower quality or dimensions enough to make details look softer. Graphics with flat colors usually compress more easily than detailed photographs.</p></article><article><span>03 / FORMATS</span><h3>Which format should I pick?</h3><p>WebP is a useful choice for smaller web images. PNG preserves sharp edges and transparency without lossy compression. JPG works well for photos and is supported almost everywhere.</p></article></div></section>
      <section className="faq-section"><div className="faq-title"><span className="eyebrow"><span className="eyebrow-line"/> GOOD QUESTIONS</span><h2>A few things you<br/><span>might be wondering.</span></h2></div><div className="faq-list"><details><summary>Does Pixraft upload or save my images?</summary><p>No. Image processing happens in your browser on your device. The app does not upload the image to a conversion server.</p></details><details><summary>Why can the downloaded file be larger?</summary><p>Some formats and settings produce a larger result than the original. Try WebP, lower the quality slightly, or set a target file size. PNG prioritizes lossless output and may be larger.</p></details><details><summary>Will a 10 KB target always look the same?</summary><p>No. There is no way to guarantee identical visual quality at every file size. A 10 KB target may require fewer pixels or stronger compression, especially for detailed photos.</p></details></div></section>
      <footer className="footer"><Brand className="footer-brand" /><span>Made for the love of a good image <span className="footer-heart">♥</span></span><div className="footer-links"><a href="/about">About</a><a href="/privacy">Privacy</a></div><span><LockKeyhole size={12}/> Private by nature</span></footer>
    </main>
  );
}
