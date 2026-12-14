"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  Check,
  ChevronDown,
  FileImage,
  ImagePlus,
  LockKeyhole,
  Maximize2,
  Minus,
  Plus,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
  X,
} from "lucide-react";
import JSZip from "jszip";
import AdSlot from "./components/AdSlot";
import Brand from "./components/Brand";
import { useTheme } from "./components/ThemeProvider";

type ImageFile = { file: File; url: string; width: number; height: number };
type BatchImage = File;
type BatchResult = {
  name: string;
  blob: Blob;
};
type OutputFormat =
  "original" | "image/png" | "image/jpeg" | "image/webp" | "image/avif";
const formatLabels: Record<OutputFormat, string> = {
  original: "Keep original",
  "image/png": "PNG",
  "image/jpeg": "JPG",
  "image/webp": "WebP",
  "image/avif": "AVIF",
};
const prettySize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(0)} KB`
    : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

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
  const [batchFiles, setBatchFiles] = useState<BatchImage[]>([]);
  const [batchResults, setBatchResults] = useState<BatchResult[]>([]);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchStatus, setBatchStatus] = useState("");
  const [batchWidth, setBatchWidth] = useState("");
  const [batchHeight, setBatchHeight] = useState("");
  const [batchFormat, setBatchFormat] = useState<OutputFormat>("original");
  const [batchTargetSize, setBatchTargetSize] = useState("");
  const [batchSizeUnit, setBatchSizeUnit] = useState<"KB" | "MB">("KB");
  const [batchQuality, setBatchQuality] = useState(100);
  const batchInputRef = useRef<HTMLInputElement>(null);
  const batchCancelRef = useRef(false);
  const { theme, toggleTheme } = useTheme();
  const isConverted =
    !!image &&
    (width !== image.width ||
      height !== image.height ||
      format !== "original" ||
      targetSize !== "");

  const loadFile = useCallback((file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
      setError(
        "Choose a supported image file such as PNG, JPG, WebP, GIF, or AVIF.",
      );
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setError("This file is over 50 MB. Choose a smaller image to continue.");
      return;
    }
    setError("");
    setResultUrl("");
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImage({
        file,
        url,
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
      setWidth(img.naturalWidth);
      setHeight(img.naturalHeight);
      setFormat("original");
      setQuality(100);
      setTargetSize("");
      setSizeUnit("KB");
      setSizeWarning("");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError("We couldn’t open that image. Try a different file.");
    };
    img.src = url;
  }, []);

  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.url);
    },
    [image],
  );
  useEffect(
    () => () => {
      if (resultUrl && resultUrl !== image?.url) URL.revokeObjectURL(resultUrl);
    },
    [resultUrl, image],
  );

  const clearResult = () => {
    if (resultUrl && resultUrl !== image?.url) URL.revokeObjectURL(resultUrl);
    setResultUrl("");
    setSizeWarning("");
  };

  const setDimension = (key: "width" | "height", value: number) => {
    if (!image || !Number.isFinite(value)) return;
    clearResult();
    const next = Math.max(1, Math.min(12000, Math.round(value)));
    if (key === "width") {
      setWidth(next);
      if (locked)
        setHeight(Math.max(1, Math.round((next * image.height) / image.width)));
    } else {
      setHeight(next);
      if (locked)
        setWidth(Math.max(1, Math.round((next * image.width) / image.height)));
    }
  };

  const resizeBy = (factor: number) => {
    if (!image) return;
    setDimension("width", Math.round(width * factor));
  };

  const processImage = async () => {
    if (!image) return;
    setWorking(true);
    setError("");
    try {
      const requestedBytes = targetSize
        ? Number(targetSize) * (sizeUnit === "MB" ? 1024 * 1024 : 1024)
        : 0;
      if (
        targetSize &&
        (!Number.isFinite(requestedBytes) || requestedBytes < 1024)
      ) {
        throw new Error("Enter a target size of at least 1 KB.");
      }
      if (
        !requestedBytes &&
        width === image.width &&
        height === image.height &&
        format === "original"
      ) {
        if (resultUrl) URL.revokeObjectURL(resultUrl);
        setResultUrl(image.url);
        setResultSize(image.file.size);
        setResultWidth(image.width);
        setResultHeight(image.height);
        setResultMime(image.file.type);
        setSizeWarning("");
        setWorking(false);
        return;
      }
      const source = await createImageBitmap(image.file);
      const canvas = document.createElement("canvas");
      const originalType = image.file.type as OutputFormat;
      const canvasFormats: OutputFormat[] = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/avif",
      ];
      if (format === "original" && !canvasFormats.includes(originalType)) {
        source.close();
        throw new Error(
          `This browser can’t resize ${image.file.type.replace("image/", "").toUpperCase()} while keeping that format. Choose an output format to convert it.`,
        );
      }
      const mime: OutputFormat = format === "original" ? originalType : format;
      let outputWidth = width;
      let outputHeight = height;
      const encode = (q: number) =>
        new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (b) =>
              b
                ? resolve(b)
                : reject(
                    new Error(
                      "This format isn’t supported by your browser. Try PNG, JPG, or WebP.",
                    ),
                  ),
            mime,
            q,
          ),
        );
      const draw = () => {
        canvas.width = outputWidth;
        canvas.height = outputHeight;
        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) throw new Error("Your browser couldn’t prepare the image.");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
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
            if (candidate.size <= requestedBytes) {
              low = mid;
              best = candidate;
            } else high = mid;
          }
          return best;
        };
        blob = await findBestQuality();
        for (
          let i = 0;
          blob.size > requestedBytes &&
          (outputWidth > 32 || outputHeight > 32) &&
          i < 12;
          i++
        ) {
          const factor = Math.max(
            0.5,
            Math.min(0.9, Math.sqrt(requestedBytes / blob.size) * 0.92),
          );
          outputWidth = Math.max(1, Math.round(outputWidth * factor));
          outputHeight = Math.max(1, Math.round(outputHeight * factor));
          draw();
          blob = await findBestQuality();
        }
        if (blob.size > requestedBytes)
          warning =
            "This image can’t reach that size at its current minimum dimensions. The result is the smallest we could make.";
      } else {
        blob = await encode(quality / 100);
        if (requestedBytes && blob.size > requestedBytes) {
          for (
            let i = 0;
            blob.size > requestedBytes &&
            (outputWidth > 32 || outputHeight > 32) &&
            i < 12;
            i++
          ) {
            const factor = Math.max(
              0.5,
              Math.min(0.9, Math.sqrt(requestedBytes / blob.size) * 0.92),
            );
            outputWidth = Math.max(1, Math.round(outputWidth * factor));
            outputHeight = Math.max(1, Math.round(outputHeight * factor));
            draw();
            blob = await encode(quality / 100);
          }
          if (blob.size > requestedBytes)
            warning =
              "This image can’t reach that size at its current minimum dimensions. The result is the smallest we could make.";
        }
      }
      source.close();
      if (blob.type !== mime)
        throw new Error(
          `${formatLabels[mime]} export isn’t supported by this browser. Choose another output format.`,
        );
      if (resultUrl) URL.revokeObjectURL(resultUrl);
      setResultUrl(URL.createObjectURL(blob));
      setResultSize(blob.size);
      setResultWidth(outputWidth);
      setResultHeight(outputHeight);
      setResultMime(blob.type);
      setSizeWarning(warning);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while processing the image.",
      );
    } finally {
      setWorking(false);
    }
  };

  const download = () => {
    if (!resultUrl || !image) return;
    const ext =
      resultUrl === image.url
        ? image.file.name.split(".").pop() || "png"
        : resultMime === "image/jpeg"
          ? "jpg"
          : resultMime.split("/")[1] || "png";
    const base = image.file.name.replace(/\.[^.]+$/, "");
    const a = document.createElement("a");
    a.href = resultUrl;
    a.download = `${base}-${resultWidth}x${resultHeight}.${ext}`;
    a.click();
  };

  const addBatchFiles = (files: FileList | null) => {
    if (!files) return;
    const accepted = Array.from(files).filter(
      (file) =>
        file.type.startsWith("image/") &&
        file.type !== "image/svg+xml" &&
        file.size <= 50 * 1024 * 1024,
    );
    const available = Math.max(0, 100 - batchFiles.length);
    const selected = accepted.slice(0, available);
    setBatchFiles((current) => [...current, ...selected]);
    setBatchResults([]);
    setBatchStatus(
      selected.length
        ? `${selected.length} image${selected.length === 1 ? "" : "s"} added${selected.length < accepted.length ? "; 100 image limit reached" : ""}`
        : available === 0
          ? "The 100 image limit is reached. Remove an image before adding more."
          : "Choose images under 50 MB each.",
    );
  };

  const processBatch = async () => {
    if (!batchFiles.length) return;
    batchCancelRef.current = false;
    setBatchBusy(true);
    setBatchResults([]);
    const done: BatchResult[] = [];
    const requestedBytes = batchTargetSize
      ? Number(batchTargetSize) * (batchSizeUnit === "MB" ? 1024 * 1024 : 1024)
      : 0;
    if (
      requestedBytes &&
      (!Number.isFinite(requestedBytes) || requestedBytes < 1024)
    ) {
      setBatchStatus("Enter a target file size of at least 1 KB.");
      setBatchBusy(false);
      return;
    }
    const requestedWidth = batchWidth ? Number(batchWidth) : 0;
    const requestedHeight = batchHeight ? Number(batchHeight) : 0;
    if (
      (batchWidth &&
        (!Number.isFinite(requestedWidth) || requestedWidth < 1)) ||
      (batchHeight &&
        (!Number.isFinite(requestedHeight) || requestedHeight < 1))
    ) {
      setBatchStatus("Enter a valid width and height in pixels.");
      setBatchBusy(false);
      return;
    }
    try {
      const groupCount = Math.ceil(batchFiles.length / 10);
      for (let group = 0; group < groupCount; group++) {
        const groupStart = group * 10;
        const groupEnd = Math.min(groupStart + 10, batchFiles.length);
        for (let index = groupStart; index < groupEnd; index++) {
          if (batchCancelRef.current) break;
          const file = batchFiles[index];
          setBatchStatus(
            `Processing group ${group + 1} of ${groupCount} · image ${index + 1} of ${batchFiles.length}: ${file.name}`,
          );
          if (
            !requestedBytes &&
            !requestedWidth &&
            !requestedHeight &&
            batchFormat === "original"
          ) {
            done.push({ name: file.name, blob: file });
            continue;
          }
          const bitmap = await createImageBitmap(file);
          const maxWidth = requestedWidth || bitmap.width;
          const maxHeight = requestedHeight || bitmap.height;
          const ratio = Math.min(
            maxWidth / bitmap.width,
            maxHeight / bitmap.height,
            1,
          );
          let outWidth = Math.max(1, Math.round(bitmap.width * ratio));
          let outHeight = Math.max(1, Math.round(bitmap.height * ratio));
          const mime = batchFormat === "original" ? file.type : batchFormat;
          const supportedCanvasFormats: OutputFormat[] = [
            "image/png",
            "image/jpeg",
            "image/webp",
            "image/avif",
          ];
          if (!supportedCanvasFormats.includes(mime as OutputFormat)) {
            bitmap.close();
            throw new Error(
              `This browser cannot resize ${file.type.replace("image/", "").toUpperCase()} while keeping that format. Choose an output format.`,
            );
          }
          const canvas = document.createElement("canvas");
          const encode = async (q = batchQuality / 100) => {
            canvas.width = outWidth;
            canvas.height = outHeight;
            const context = canvas.getContext("2d");
            if (!context)
              throw new Error("Could not prepare the image canvas.");
            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = "high";
            context.drawImage(bitmap, 0, 0, outWidth, outHeight);
            return new Promise<Blob>((resolve, reject) =>
              canvas.toBlob(
                (blob) =>
                  blob
                    ? resolve(blob)
                    : reject(
                        new Error(`Could not export ${file.name} in ${mime}.`),
                      ),
                mime,
                q,
              ),
            );
          };
          const findBestQuality = async () => {
            let low = 0.2;
            let high = batchQuality / 100;
            let best = await encode(low);
            if (best.size > requestedBytes) return best;
            for (let attempt = 0; attempt < 8; attempt++) {
              const mid = (low + high) / 2;
              const candidate = await encode(mid);
              if (candidate.size <= requestedBytes) {
                low = mid;
                best = candidate;
              } else high = mid;
            }
            return best;
          };
          let blob =
            requestedBytes && mime !== "image/png"
              ? await findBestQuality()
              : await encode(batchQuality / 100);
          for (
            let attempt = 0;
            requestedBytes &&
            blob.size > requestedBytes &&
            attempt < 12 &&
            (outWidth > 32 || outHeight > 32);
            attempt++
          ) {
            const scale = Math.max(
              0.5,
              Math.min(0.9, Math.sqrt(requestedBytes / blob.size) * 0.92),
            );
            outWidth = Math.max(1, Math.round(outWidth * scale));
            outHeight = Math.max(1, Math.round(outHeight * scale));
            blob =
              requestedBytes && mime !== "image/png"
                ? await findBestQuality()
                : await encode(batchQuality / 100);
          }
          bitmap.close();
          if (blob.type !== mime)
            throw new Error(`Your browser cannot export ${mime}.`);
          const extension =
            mime === "image/jpeg" ? "jpg" : mime.split("/")[1] || "img";
          done.push({
            name: `${file.name.replace(/\.[^.]+$/, "")}-resized.${extension}`,
            blob,
          });
        }
        if (batchCancelRef.current) break;
        if (groupEnd < batchFiles.length)
          await new Promise((resolve) => window.setTimeout(resolve, 30));
      }
      setBatchResults(done);
      setBatchStatus(
        batchCancelRef.current
          ? `Cancelled. ${done.length} completed images are ready to download.`
          : `${done.length} images ready to download as a ZIP.`,
      );
    } catch (cause) {
      setBatchStatus(
        cause instanceof Error ? cause.message : "Could not process the batch.",
      );
      setBatchResults(done);
    } finally {
      setBatchBusy(false);
    }
  };

  const downloadBatch = async () => {
    if (!batchResults.length) return;
    const zip = new JSZip();
    batchResults.forEach((item) => zip.file(item.name, item.blob));
    const archive = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(archive);
    const link = document.createElement("a");
    link.href = url;
    link.download = "pixraft-images.zip";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <Brand />
        <div className="top-right">
          <span className="privacy-pill">
            <span className="privacy-dot" /> 100% private
          </span>
          <button
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          >
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
      </header>

      <section className="hero" id="workspace">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-line" /> A LITTLE LESS FILE. A LOT MORE
            YOU.
          </div>
          <h1>
            Less file.
            <br />
            <span>More image.</span>
          </h1>
          <p className="hero-subtitle">
            Make every pixel pull its weight. Resize and convert right here in
            your browser.
          </p>
          <div className="hero-benefits">
            <span>
              <ShieldCheck size={15} /> Files stay on your device
            </span>
            <span> Fine-tune every export</span>
          </div>
        </div>
        <div className="hero-sticker">
          <span className="sticker-sparkle">✳</span>
          <span>
            NO CLOUD UPLOADS
            <br />
            <b>Just you + your pixels.</b>
          </span>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="art-card back-card" />
          <div className="art-card middle-card" />
          <div className="art-card front-card">
            <div className="art-sun" />
            <div className="art-hill hill-back" />
            <div className="art-hill hill-front" />
            <div className="art-flower">✳</div>
          </div>
          <span className="art-tag tag-top">3000 × 2000</span>
          <span className="art-tag tag-bottom"> full resolution</span>
        </div>
      </section>

      <section className="workspace-card" aria-label="Image workspace">
        <div className="workspace-heading">
          <div>
            <span className="step-label">
              01 <span /> THE PIXEL WORKSHOP
            </span>
            <h2>Make your next great export</h2>
            <p>One image in. Your settings. Your finished file.</p>
          </div>
          <span className="supported-note">
            <FileImage size={15} /> JPG, PNG, WebP and more
          </span>
        </div>
        {!image ? (
          <div
            className={`dropzone ${dragging ? "dropzone-active" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              loadFile(e.dataTransfer.files[0]);
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="visually-hidden"
              onChange={(e) => loadFile(e.target.files?.[0])}
            />
            <div className="upload-illustration">
              <div className="upload-orbit" />
              <span className="upload-main">
                <ImagePlus size={26} />
              </span>
              <span className="upload-mini">
                <Plus size={12} />
              </span>
            </div>
            <h3>Drop your image right here</h3>
            <p>
              or{" "}
              <button
                className="browse-link"
                onClick={() => inputRef.current?.click()}
              >
                browse files
              </button>{" "}
              from your device
            </p>
            <button
              className="upload-button"
              onClick={() => inputRef.current?.click()}
            >
              <Upload size={16} /> Choose an image <span>↗</span>
            </button>
            <div className="dropzone-foot">
              <LockKeyhole size={13} /> Your files never leave your device{" "}
              <span>·</span> Max 50 MB
            </div>
          </div>
        ) : (
          <div className="editor-grid">
            <div className="preview-panel">
              <div className="preview-toolbar">
                <span className="preview-label">
                  <span className="preview-live-dot" /> YOUR IMAGE
                </span>
                <button
                  className="icon-button"
                  aria-label="Remove image"
                  title="Remove image"
                  onClick={() => {
                    setImage(null);
                    setResultUrl("");
                    if (inputRef.current) inputRef.current.value = "";
                  }}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="image-preview">
                <img src={image.url} alt="Image preview" />
                <span className="dimension-chip">
                  {image.width} × {image.height} px
                </span>
              </div>
              <div className="file-detail">
                <span className="file-icon">
                  <FileImage size={17} />
                </span>
                <span className="file-name">{image.file.name}</span>
                <span className="file-size">{prettySize(image.file.size)}</span>
              </div>
              <button
                className="replace-link"
                onClick={() => inputRef.current?.click()}
              >
                <RefreshCw size={13} /> Replace image
              </button>
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                className="visually-hidden"
                onChange={(e) => loadFile(e.target.files?.[0])}
              />
            </div>
            <div className="settings-panel">
              <div className="settings-title">
                <div>
                  <span className="step-label">
                    02 <span /> MAKE IT YOURS
                  </span>
                  <h3>Adjust your image</h3>
                </div>
                <span className="settings-spark">✳</span>
              </div>
              <div className="control-group">
                <div className="control-heading">
                  <label>Dimensions</label>
                  <span className="control-hint">Pixels</span>
                </div>
                <div className="dimensions-row">
                  <div className="dimension-field">
                    <span>W</span>
                    <input
                      aria-label="Width in pixels"
                      type="number"
                      min={1}
                      max={12000}
                      value={width}
                      onChange={(e) =>
                        setDimension("width", Number(e.target.value))
                      }
                    />
                  </div>
                  <button
                    className={`lock-button ${locked ? "locked" : ""}`}
                    onClick={() => setLocked(!locked)}
                    aria-label={
                      locked ? "Unlock aspect ratio" : "Lock aspect ratio"
                    }
                    title={
                      locked ? "Aspect ratio locked" : "Aspect ratio unlocked"
                    }
                  >
                    <LockKeyhole size={15} />
                  </button>
                  <div className="dimension-field">
                    <span>H</span>
                    <input
                      aria-label="Height in pixels"
                      type="number"
                      min={1}
                      max={12000}
                      value={height}
                      onChange={(e) =>
                        setDimension("height", Number(e.target.value))
                      }
                    />
                  </div>
                </div>
                <div className="quick-sizes">
                  <button onClick={() => resizeBy(0.5)}>
                    <Minus size={12} /> 50%
                  </button>
                  <button onClick={() => resizeBy(0.75)}>75%</button>
                  <button
                    onClick={() => {
                      if (image) {
                        setWidth(image.width);
                        setHeight(image.height);
                      }
                    }}
                  >
                    <Maximize2 size={12} /> Original size
                  </button>
                </div>
              </div>
              <div className="control-divider" />
              <div className="control-group">
                <div className="control-heading">
                  <label htmlFor="format-select">Output format</label>
                  <span className="control-hint">Convert to</span>
                </div>
                <div className="select-wrap">
                  <ArrowLeftRight size={15} />
                  <select
                    id="format-select"
                    value={format}
                    onChange={(e) => {
                      clearResult();
                      setFormat(e.target.value as OutputFormat);
                    }}
                  >
                    {Object.entries(formatLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {value === "original" && image
                          ? `Original format (${image.file.type.replace("image/", "").toUpperCase()})`
                          : label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} />
                </div>
              </div>
              <div className="target-size-group">
                <div className="control-heading">
                  <label htmlFor="target-size">Target maximum file size</label>
                  <span className="control-hint">Optional</span>
                </div>
                <div className="target-size-row">
                  <input
                    id="target-size"
                    aria-label="Maximum output file size"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="e.g. 300"
                    value={targetSize}
                    onChange={(e) => {
                      clearResult();
                      setTargetSize(e.target.value);
                    }}
                  />
                  <select
                    aria-label="Target size unit"
                    value={sizeUnit}
                    onChange={(e) => {
                      clearResult();
                      setSizeUnit(e.target.value as "KB" | "MB");
                    }}
                  >
                    <option>KB</option>
                    <option>MB</option>
                  </select>
                </div>
                <p className="target-hint">
                  {targetSize && format === "original"
                    ? "Keeps the uploaded format; dimensions may be reduced to meet the target."
                    : "We’ll try to fit under this size while keeping the image looking good."}
                </p>
              </div>
              {format !== "original" && format !== "image/png" && (
                <div className="quality-group">
                  <div className="quality-label">
                    <label htmlFor="quality-range">Image quality</label>
                    <span>
                      {quality}%{" "}
                      <span className="quality-great">
                        ·{" "}
                        {quality >= 95
                          ? "Excellent"
                          : quality >= 85
                            ? "Great"
                            : "Good"}
                      </span>
                    </span>
                  </div>
                  <input
                    id="quality-range"
                    type="range"
                    min="75"
                    max="100"
                    value={quality}
                    onChange={(e) => {
                      clearResult();
                      setQuality(Number(e.target.value));
                    }}
                  />
                  <div className="range-ends">
                    <span>Smaller file</span>
                    <span>More detail</span>
                  </div>
                </div>
              )}
              <div className="quality-note">
                <ShieldCheck size={15} />
                <span>
                  <b>Quality comes first.</b> We use high-quality resampling.
                  PNG stays lossless; compressed formats may have small
                  tradeoffs. Very small targets can require lower dimensions or
                  quality.
                </span>
              </div>
              {error && (
                <div className="error-message" role="alert">
                  {error}
                </div>
              )}
              {resultUrl ? (
                <>
                  <div className="success-result">
                    <div className="success-icon">
                      <Check size={16} />
                    </div>
                    <div className="success-copy">
                      <b>Your image is ready</b>
                      <span>
                        {resultWidth} × {resultHeight} px ·{" "}
                        {prettySize(resultSize)}
                        {targetSize &&
                        resultSize <=
                          Number(targetSize) *
                            (sizeUnit === "MB" ? 1024 * 1024 : 1024)
                          ? " · within target"
                          : ""}
                      </span>
                    </div>
                    <button className="download-button" onClick={download}>
                      <ArrowDownToLine size={17} /> Download
                    </button>
                  </div>
                  {sizeWarning && (
                    <p className="size-warning" role="status">
                      {sizeWarning}
                    </p>
                  )}
                </>
              ) : (
                <button
                  className="process-button"
                  onClick={processImage}
                  disabled={working}
                >
                  {working ? (
                    <>
                      <RefreshCw size={17} className="spin" /> Processing image…
                    </>
                  ) : (
                    <>
                      <Sparkles size={17} />{" "}
                      {isConverted ? "Apply changes" : "Prepare image"}
                      <span>→</span>
                    </>
                  )}
                </button>
              )}
              <p className="secure-caption">
                <LockKeyhole size={12} /> Processed on your device. Never
                uploaded.
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="batch-card" aria-label="Bulk image processing">
        <div className="batch-copy">
          <span className="step-label">BATCH WORKFLOW</span>
          <h2>Working with a folder of images?</h2>
          <p>
            Resize up to 100 images at once. Each image keeps its proportions;
            choose its output format and maximum file size here.
          </p>
        </div>
        <input
          ref={batchInputRef}
          className="visually-hidden"
          type="file"
          accept="image/*"
          multiple
          onChange={(event) => {
            addBatchFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <div className="batch-resize-controls">
          <label>
            Resize dimensions{" "}
            <span>Maximum pixels · aspect ratio preserved</span>
          </label>
          <div className="batch-dimensions">
            <div className="dimension-field">
              <span>W</span>
              <input
                aria-label="Bulk maximum width"
                type="number"
                min="1"
                max="12000"
                placeholder="Original"
                value={batchWidth}
                onChange={(event) => {
                  setBatchWidth(event.target.value);
                  setBatchResults([]);
                }}
              />
            </div>
            <span className="dimension-times">×</span>
            <div className="dimension-field">
              <span>H</span>
              <input
                aria-label="Bulk maximum height"
                type="number"
                min="1"
                max="12000"
                placeholder="Original"
                value={batchHeight}
                onChange={(event) => {
                  setBatchHeight(event.target.value);
                  setBatchResults([]);
                }}
              />
            </div>
            <button
              className="batch-reset"
              onClick={() => {
                setBatchWidth("");
                setBatchHeight("");
                setBatchResults([]);
              }}
            >
              Keep original size
            </button>
          </div>
          <p className="batch-resize-hint">
            For example, enter 1200 × 1200 to fit each image within a 1200 px
            square without stretching it. Blank fields keep the original
            dimensions.
          </p>
        </div>
        <div className="batch-output-controls">
          <div className="batch-option">
            <label htmlFor="batch-format">Output format</label>
            <select
              id="batch-format"
              value={batchFormat}
              onChange={(event) => {
                setBatchFormat(event.target.value as OutputFormat);
                setBatchResults([]);
              }}
            >
              {Object.entries(formatLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label === "Keep original"
                    ? "Original (keep each file type)"
                    : label}
                </option>
              ))}
            </select>
          </div>
          <div className="batch-option">
            <label htmlFor="batch-target-size">
              Maximum file size <span>Optional · per image</span>
            </label>
            <div className="batch-target-row">
              <input
                id="batch-target-size"
                type="number"
                min="1"
                step="1"
                placeholder="e.g. 300"
                value={batchTargetSize}
                onChange={(event) => {
                  setBatchTargetSize(event.target.value);
                  setBatchResults([]);
                }}
              />
              <select
                aria-label="Batch target size unit"
                value={batchSizeUnit}
                onChange={(event) => {
                  setBatchSizeUnit(event.target.value as "KB" | "MB");
                  setBatchResults([]);
                }}
              >
                <option>KB</option>
                <option>MB</option>
              </select>
            </div>
          </div>
          <p className="batch-resize-hint">
            The target is a maximum, so some images may end up smaller than the
            number you enter. Very small targets may reduce dimensions and
            visible detail.
          </p>
          {batchFormat !== "image/png" && batchFormat !== "original" && (
            <div className="batch-quality-control">
              <label htmlFor="batch-quality">
                Image quality <b>{batchQuality}%</b>
              </label>
              <input
                id="batch-quality"
                type="range"
                min="75"
                max="100"
                value={batchQuality}
                onChange={(event) => {
                  setBatchQuality(Number(event.target.value));
                  setBatchResults([]);
                }}
              />
              <div>
                <span>Smaller file</span>
                <span>More detail</span>
              </div>
            </div>
          )}
        </div>
        <div className="batch-actions">
          <button
            className="upload-button"
            onClick={() => batchInputRef.current?.click()}
            disabled={batchBusy}
          >
            <ImagePlus size={16} /> Add images
          </button>
          <span>{batchFiles.length}/100 selected</span>
        </div>
        {batchFiles.reduce((total, item) => total + item.size, 0) >
          100 * 1024 * 1024 && (
          <p className="batch-memory-note" role="status">
            This batch is over 100 MB. Large originals and ZIP creation can use
            substantial browser memory. For a smoother run, process smaller
            groups or set a maximum file size such as 300 KB per image.
          </p>
        )}
        {batchFiles.length > 0 && (
          <div className="batch-list">
            {batchFiles.map((file, index) => (
              <div className="batch-row" key={`${file.name}-${index}`}>
                <FileImage size={16} />
                <span>{file.name}</span>
                <small>{prettySize(file.size)}</small>
                <button
                  aria-label={`Remove ${file.name}`}
                  disabled={batchBusy}
                  onClick={() => {
                    setBatchFiles((items) =>
                      items.filter((_, itemIndex) => itemIndex !== index),
                    );
                    setBatchResults([]);
                  }}
                >
                  <X size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
        {batchStatus && (
          <p className="batch-status" role="status">
            {batchStatus}
          </p>
        )}
        <div className="batch-footer">
          <button
            className="process-button"
            onClick={processBatch}
            disabled={!batchFiles.length || batchBusy}
          >
            {batchBusy ? (
              <>
                <RefreshCw size={16} className="spin" /> Processing…
              </>
            ) : (
              <>
                <Sparkles size={16} /> Process {batchFiles.length || "batch"}{" "}
                images
              </>
            )}
          </button>
          {batchBusy && (
            <button
              className="batch-cancel-button"
              onClick={() => {
                batchCancelRef.current = true;
                setBatchStatus("Cancelling after the current image…");
              }}
            >
              Cancel processing
            </button>
          )}
          {batchResults.length > 0 && (
            <button className="download-button" onClick={downloadBatch}>
              <ArrowDownToLine size={16} /> Download ZIP ({batchResults.length})
            </button>
          )}
          {!batchBusy &&
            batchFiles.length > 0 &&
            batchResults.length === batchFiles.length && (
              <button
                className="batch-reset"
                onClick={() => {
                  setBatchFiles([]);
                  setBatchResults([]);
                  setBatchStatus(
                    "Ready for the next batch. Select up to 100 more images.",
                  );
                  if (batchInputRef.current) batchInputRef.current.value = "";
                }}
              >
                Start next batch
              </button>
            )}
          {!batchBusy &&
            batchFiles.length > 0 &&
            batchResults.length !== batchFiles.length && (
              <button
                className="batch-reset"
                onClick={() => {
                  setBatchFiles([]);
                  setBatchResults([]);
                  setBatchStatus(
                    "Queue cleared. Select up to 100 images for a new batch.",
                  );
                  if (batchInputRef.current) batchInputRef.current.value = "";
                }}
              >
                Clear queue
              </button>
            )}
        </div>
        <p className="secure-caption">
          <LockKeyhole size={12} /> Images are processed locally in your
          browser.
        </p>
      </section>
      <AdSlot
        client={process.env.NEXT_PUBLIC_ADSENSE_CLIENT}
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME}
      />

      <section className="how-section" id="how-it-works">
        <div className="how-heading">
          <span className="eyebrow">
            <span className="eyebrow-line" /> NICE AND SIMPLE
          </span>
          <h2>
            Three little steps.
            <br />
            <span>One lovely result.</span>
          </h2>
        </div>
        <div className="steps-grid">
          <article className="step-card">
            <span className="step-number">01</span>
            <span className="step-icon lilac">
              <ImagePlus size={20} />
            </span>
            <h3>Bring your image</h3>
            <p>
              Drop in a photo or browse your files. It stays right on your
              device.
            </p>
            <span className="step-art-art">✳</span>
          </article>
          <article className="step-card">
            <span className="step-number">02</span>
            <span className="step-icon mint">
              <Maximize2 size={19} />
            </span>
            <h3>Make it just right</h3>
            <p>
              Pick your dimensions, lock the ratio and choose the format you
              need.
            </p>
            <span className="step-art-art second">⌘</span>
          </article>
          <article className="step-card">
            <span className="step-number">03</span>
            <span className="step-icon peach">
              <ArrowDownToLine size={20} />
            </span>
            <h3>Save the good stuff</h3>
            <p>
              Download your finished image at full resolution, ready to share.
            </p>
            <span className="step-art-art third">✦</span>
          </article>
        </div>
      </section>
      <section className="image-notes">
        <div className="notes-intro">
          <span className="eyebrow">
            <span className="eyebrow-line" /> A USEFUL LITTLE FIELD GUIDE
          </span>
          <h2>
            Smaller files.
            <br />
            <span>Clear expectations.</span>
          </h2>
          <p>
            File size and image quality are related, but they aren’t the same
            thing. Here’s what to expect when you resize or convert.
          </p>
        </div>
        <div className="notes-list">
          <article>
            <span>01 / QUALITY</span>
            <h3>Can 300 KB look like 2 MB?</h3>
            <p>
              Often, yes. A 2 MB photo can sometimes shrink to around 300 KB
              with little visible difference. The result depends on image
              detail, format and dimensions, so compare the preview before
              downloading.
            </p>
          </article>
          <article>
            <span>02 / TINY TARGETS</span>
            <h3>What about a 10 KB image?</h3>
            <p>
              That is a very small target for a photo. The tool may need to
              lower quality or dimensions enough to make details look softer.
              Graphics with flat colors usually compress more easily than
              detailed photographs.
            </p>
          </article>
          <article>
            <span>03 / FORMATS</span>
            <h3>Which format should I pick?</h3>
            <p>
              WebP is a useful choice for smaller web images. PNG preserves
              sharp edges and transparency without lossy compression. JPG works
              well for photos and is supported almost everywhere.
            </p>
          </article>
        </div>
      </section>
      <section className="faq-section">
        <div className="faq-title">
          <span className="eyebrow">
            <span className="eyebrow-line" /> GOOD QUESTIONS
          </span>
          <h2>
            A few things you
            <br />
            <span>might be wondering.</span>
          </h2>
        </div>
        <div className="faq-list">
          <details>
            <summary>How do I resize several images at once?</summary>
            <p>
              Add up to 100 images in the batch section. Enter maximum width and
              height in pixels; Pixraft keeps each image’s proportions. Choose
              an output format and, if needed, a maximum file size per image.
              Set image quality for JPG, WebP, or AVIF, then choose Process
              images. Pixraft works through the files in groups of ten and puts
              the completed results into one ZIP download.
            </p>
          </details>
          <details>
            <summary>Can I add more than 100 images?</summary>
            <p>
              Each queued batch accepts up to 100 images. Finish processing and
              download the ZIP, then choose Start next batch to clear the
              completed queue and select up to 100 more.
            </p>
          </details>
          <details>
            <summary>What happens if I cancel a batch?</summary>
            <p>
              Pixraft finishes the image it is currently processing, then stops
              before starting the next one. Any images already completed remain
              available in the ZIP download.
            </p>
          </details>
          <details>
            <summary>Does Pixraft upload or save my images?</summary>
            <p>
              No. Image processing happens in your browser on your device. The
              app does not upload the image to a conversion server.
            </p>
          </details>
          <details>
            <summary>Why can the downloaded file be larger?</summary>
            <p>
              Some formats and settings produce a larger result than the
              original. Try WebP, lower the quality slightly, or set a target
              file size. PNG prioritizes lossless output and may be larger.
            </p>
          </details>
          <details>
            <summary>Will a 10 KB target always look the same?</summary>
            <p>
              No. There is no way to guarantee identical visual quality at every
              file size. A 10 KB target may require fewer pixels or stronger
              compression, especially for detailed photos.
            </p>
          </details>
        </div>
      </section>
      <footer className="footer">
        <Brand className="footer-brand" />
        <span>
          Made for the love of a good image{" "}
          <span className="footer-heart">♥</span>
        </span>
        <div className="footer-links">
          <a href="/about">About</a>
          <a href="/privacy">Privacy</a>
        </div>
        <span>
          <LockKeyhole size={12} /> Private by nature
        </span>
      </footer>
    </main>
  );
}
