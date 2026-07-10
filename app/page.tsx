"use client";

import JSZip from "jszip";
import {
  AlertCircle,
  Camera,
  Check,
  Download,
  Images,
  Loader2,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  dataUrlForImage,
  Generation,
  GeneratedHeadshot,
  HEADSHOT_STYLES,
  validateImageFile,
} from "@/lib/headshot";
import {
  clearGenerations,
  loadGenerations,
  replaceGenerations,
  saveGeneration,
} from "@/lib/storage";

type CaptureMode = "upload" | "camera";
type GenerationStatus = "idle" | "validating" | "generating" | "saving";
type OutputFormat = "jpeg" | "png" | "webp";
type Quality = "low" | "medium" | "high";

const tips = ["Bright, even light", "One visible face", "No sunglasses", "Simple background"];

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function fileNameFor(image: GeneratedHeadshot) {
  return `jobshot-${image.style.toLowerCase().replace(/\s+/g, "-")}.${image.mimeType.split("/")[1]}`;
}

function b64ToBlob(b64: string, mimeType: string) {
  const binary = window.atob(b64);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return new Blob([bytes], { type: mimeType });
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function Home() {
  const [mode, setMode] = useState<CaptureMode>("upload");
  const [selfie, setSelfie] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<GenerationStatus>("idle");
  const [quality, setQuality] = useState<Quality>("medium");
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("jpeg");
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [activeGenerationId, setActiveGenerationId] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const activeGeneration = useMemo(
    () => generations.find((generation) => generation.id === activeGenerationId) ?? generations[0],
    [activeGenerationId, generations],
  );

  const canGenerate = Boolean(selfie) && status === "idle";
  const isWorking = status !== "idle";

  useEffect(() => {
    const loaded = loadGenerations();
    setGenerations(loaded);
    setActiveGenerationId(loaded[0]?.id ?? null);
  }, []);

  useEffect(() => {
    if (!selfie) {
      setPreviewUrl(null);
      return;
    }

    const nextUrl = URL.createObjectURL(selfie);
    setPreviewUrl(nextUrl);

    return () => URL.revokeObjectURL(nextUrl);
  }, [selfie]);

  useEffect(() => {
    if (mode !== "camera") {
      stopCamera();
      return;
    }

    let cancelled = false;

    async function startCamera() {
      setCameraError(null);
      setCameraReady(false);

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("This browser does not support camera capture.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 1600 } },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setCameraReady(true);
        }
      } catch {
        setCameraError("Camera access was blocked. You can still upload a selfie.");
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [mode]);

  function stopCamera() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraReady(false);
  }

  function setValidatedSelfie(file: File) {
    setStatus("validating");
    setError(null);

    const validationError = validateImageFile(file);
    if (validationError) {
      setStatus("idle");
      setError(validationError);
      return;
    }

    setSelfie(file);
    setStatus("idle");
  }

  function onUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) {
      setValidatedSelfie(file);
    }

    event.target.value = "";
  }

  async function capturePhoto() {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1024;
    canvas.height = video.videoHeight || 1536;

    const context = canvas.getContext("2d");
    if (!context) {
      setError("The camera preview could not be captured.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92),
    );

    if (!blob) {
      setError("The camera photo could not be saved.");
      return;
    }

    setValidatedSelfie(new File([blob], "camera-selfie.jpg", { type: "image/jpeg" }));
  }

  async function generateHeadshots() {
    if (!selfie) {
      setError("Add a selfie before generating headshots.");
      return;
    }

    setStatus("generating");
    setError(null);

    const formData = new FormData();
    formData.append("image", selfie);
    formData.append("quality", quality);
    formData.append("outputFormat", outputFormat);

    try {
      const response = await fetch("/api/generate-headshots", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as Generation | { message?: string };

      if (!response.ok) {
        throw new Error("message" in payload ? payload.message : "Generation failed.");
      }

      setStatus("saving");
      const generation = payload as Generation;
      const nextGenerations = saveGeneration(generation);
      setGenerations(nextGenerations);
      setActiveGenerationId(generation.id);
      setStatus("idle");
    } catch (generationError) {
      setStatus("idle");
      setError(
        generationError instanceof Error
          ? generationError.message
          : "Generation failed. Try again with a clearer selfie.",
      );
    }
  }

  function clearSelfie() {
    setSelfie(null);
    setError(null);
  }

  function clearHistory() {
    clearGenerations();
    setGenerations([]);
    setActiveGenerationId(null);
  }

  function toggleFavorite(imageId: string) {
    const next = generations.map((generation) => ({
      ...generation,
      images: generation.images.map((image) => ({
        ...image,
        favorite: image.id === imageId ? !image.favorite : image.favorite,
      })),
    }));

    setGenerations(replaceGenerations(next));
  }

  function downloadImage(image: GeneratedHeadshot) {
    downloadBlob(b64ToBlob(image.b64, image.mimeType), fileNameFor(image));
  }

  async function downloadAll() {
    if (!activeGeneration) {
      return;
    }

    const zip = new JSZip();
    activeGeneration.images.forEach((image) => {
      zip.file(fileNameFor(image), b64ToBlob(image.b64, image.mimeType));
    });

    const blob = await zip.generateAsync({ type: "blob" });
    downloadBlob(blob, `jobshot-${activeGeneration.id}.zip`);
  }

  return (
    <main className="min-h-screen px-4 py-4 text-ink sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-lg bg-ink text-warm shadow-soft">
              <Sparkles className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-normal sm:text-2xl">JobShot</h1>
              <p className="text-sm text-slatey">AI resume and LinkedIn headshots from one selfie</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-teal/20 bg-white/75 px-3 py-2 text-xs font-medium text-teal">
            <Check className="size-4" aria-hidden="true" />
            Source selfies stay session-only
          </div>
        </header>

        <section className="grid gap-4 lg:grid-cols-[400px_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            <section className="rounded-lg border border-ink/10 bg-white/78 p-4 shadow-soft">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Selfie Source</h2>
                  <p className="text-sm text-slatey">Upload a photo or capture one with your camera.</p>
                </div>
                {selfie ? (
                  <button
                    className="grid size-9 place-items-center rounded-md border border-ink/10 text-slatey transition hover:border-ink/30 hover:text-ink"
                    onClick={clearSelfie}
                    title="Clear selfie"
                    type="button"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div className="mb-4 grid grid-cols-2 gap-2 rounded-lg bg-mist p-1">
                <button
                  className={cx(
                    "flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition",
                    mode === "upload" ? "bg-white text-ink shadow-sm" : "text-slatey hover:text-ink",
                  )}
                  onClick={() => setMode("upload")}
                  type="button"
                >
                  <Upload className="size-4" aria-hidden="true" />
                  Upload
                </button>
                <button
                  className={cx(
                    "flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition",
                    mode === "camera" ? "bg-white text-ink shadow-sm" : "text-slatey hover:text-ink",
                  )}
                  onClick={() => setMode("camera")}
                  type="button"
                >
                  <Camera className="size-4" aria-hidden="true" />
                  Camera
                </button>
              </div>

              <input
                ref={fileInputRef}
                accept="image/*"
                className="sr-only"
                onChange={onUpload}
                type="file"
              />

              {mode === "upload" ? (
                <button
                  className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-teal/35 bg-warm text-center transition hover:border-teal hover:bg-mist/60"
                  onClick={() => fileInputRef.current?.click()}
                  type="button"
                >
                  {previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt="Selected selfie preview"
                      className="h-full w-full rounded-lg object-cover"
                      src={previewUrl}
                    />
                  ) : (
                    <>
                      <div className="grid size-12 place-items-center rounded-lg bg-white text-teal shadow-sm">
                        <Upload className="size-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="font-semibold">Choose a selfie</p>
                        <p className="mt-1 text-sm text-slatey">PNG, JPEG, WebP, HEIC, under 15 MB</p>
                      </div>
                    </>
                  )}
                </button>
              ) : (
                <div className="overflow-hidden rounded-lg border border-ink/10 bg-ink">
                  <div className="relative aspect-[4/5]">
                    {previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        alt="Captured selfie preview"
                        className="h-full w-full object-cover"
                        src={previewUrl}
                      />
                    ) : (
                      <video
                        ref={videoRef}
                        className="h-full w-full object-cover"
                        muted
                        playsInline
                      />
                    )}
                    {!cameraReady && !previewUrl && !cameraError ? (
                      <div className="absolute inset-0 grid place-items-center bg-ink text-warm">
                        <Loader2 className="size-7 animate-spin" aria-hidden="true" />
                      </div>
                    ) : null}
                    {cameraError ? (
                      <div className="absolute inset-0 grid place-items-center bg-ink p-6 text-center text-warm">
                        <div>
                          <AlertCircle className="mx-auto mb-3 size-7" aria-hidden="true" />
                          <p className="text-sm">{cameraError}</p>
                        </div>
                      </div>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-2 gap-2 bg-white p-3">
                    <button
                      className="flex items-center justify-center gap-2 rounded-md bg-ink px-3 py-2 text-sm font-semibold text-warm transition hover:bg-teal disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={!cameraReady}
                      onClick={capturePhoto}
                      type="button"
                    >
                      <Camera className="size-4" aria-hidden="true" />
                      Capture
                    </button>
                    <button
                      className="flex items-center justify-center gap-2 rounded-md border border-ink/10 px-3 py-2 text-sm font-semibold text-ink transition hover:border-ink/30"
                      onClick={() => fileInputRef.current?.click()}
                      type="button"
                    >
                      <Upload className="size-4" aria-hidden="true" />
                      Upload
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-4 grid grid-cols-2 gap-2">
                {tips.map((tip) => (
                  <div
                    className="flex items-center gap-2 rounded-md bg-mist/70 px-3 py-2 text-xs text-slatey"
                    key={tip}
                  >
                    <Check className="size-3.5 shrink-0 text-teal" aria-hidden="true" />
                    {tip}
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-lg border border-ink/10 bg-white/78 p-4 shadow-soft">
              <h2 className="text-base font-semibold">Generation</h2>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="text-sm font-medium text-slatey">
                  Quality
                  <select
                    className="mt-1 w-full rounded-md border border-ink/10 bg-white px-3 py-2 text-ink outline-none transition focus:border-teal"
                    onChange={(event) => setQuality(event.target.value as Quality)}
                    value={quality}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </label>
                <label className="text-sm font-medium text-slatey">
                  Format
                  <select
                    className="mt-1 w-full rounded-md border border-ink/10 bg-white px-3 py-2 text-ink outline-none transition focus:border-teal"
                    onChange={(event) => setOutputFormat(event.target.value as OutputFormat)}
                    value={outputFormat}
                  >
                    <option value="jpeg">JPEG</option>
                    <option value="png">PNG</option>
                    <option value="webp">WebP</option>
                  </select>
                </label>
              </div>

              {error ? (
                <div className="mt-4 flex gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              ) : null}

              <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
                <button
                  className="flex min-h-11 items-center justify-center gap-2 rounded-md bg-ink px-4 py-3 text-sm font-semibold text-warm transition hover:bg-teal disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!canGenerate}
                  onClick={generateHeadshots}
                  type="button"
                >
                  {isWorking ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="size-4" aria-hidden="true" />
                  )}
                  {status === "generating"
                    ? "Generating headshots"
                    : status === "saving"
                      ? "Saving results"
                      : "Generate 4 Headshots"}
                </button>
                <button
                  className="flex min-h-11 items-center justify-center gap-2 rounded-md border border-ink/10 px-4 py-3 text-sm font-semibold text-ink transition hover:border-ink/30 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!selfie || isWorking}
                  onClick={clearSelfie}
                  type="button"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Reset
                </button>
              </div>

              <div className="mt-4 rounded-md bg-mist/70 px-3 py-2 text-xs leading-5 text-slatey">
                AI image generation can take a little while for detailed portrait edits. Keep this tab open while JobShot works.
              </div>
            </section>
          </div>

          <section className="flex min-w-0 flex-col gap-4">
            <div className="rounded-lg border border-ink/10 bg-white/78 p-4 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Headshot Set</h2>
                  <p className="text-sm text-slatey">
                    Four curated directions for resumes, LinkedIn, and career profiles.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="flex min-h-10 items-center justify-center gap-2 rounded-md border border-ink/10 px-3 py-2 text-sm font-semibold text-ink transition hover:border-ink/30 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={!activeGeneration}
                    onClick={downloadAll}
                    title="Download all headshots"
                    type="button"
                  >
                    <Images className="size-4" aria-hidden="true" />
                    Download All
                  </button>
                  <button
                    className="grid min-h-10 place-items-center rounded-md border border-ink/10 px-3 py-2 text-slatey transition hover:border-ink/30 hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={!generations.length}
                    onClick={clearHistory}
                    title="Clear generated results"
                    type="button"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {isWorking ? (
                  HEADSHOT_STYLES.map((style) => (
                    <div
                      className="overflow-hidden rounded-lg border border-ink/10 bg-warm"
                      key={style.id}
                    >
                      <div className="grid aspect-[2/3] place-items-center bg-mist">
                        <Loader2 className="size-7 animate-spin text-teal" aria-hidden="true" />
                      </div>
                      <div className="p-3">
                        <p className="font-semibold">{style.name}</p>
                        <p className="mt-1 text-xs text-slatey">{style.description}</p>
                      </div>
                    </div>
                  ))
                ) : activeGeneration ? (
                  activeGeneration.images.map((image) => (
                    <article
                      className="overflow-hidden rounded-lg border border-ink/10 bg-warm"
                      key={image.id}
                    >
                      <div className="relative aspect-[2/3] bg-mist">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          alt={`${image.style} generated headshot`}
                          className="h-full w-full object-cover"
                          src={dataUrlForImage(image)}
                        />
                        <button
                          className={cx(
                            "absolute right-2 top-2 grid size-9 place-items-center rounded-md border border-white/70 backdrop-blur transition",
                            image.favorite
                              ? "bg-brass text-white"
                              : "bg-white/80 text-ink hover:bg-white",
                          )}
                          onClick={() => toggleFavorite(image.id)}
                          title={image.favorite ? "Remove favorite" : "Mark favorite"}
                          type="button"
                        >
                          <Star
                            className={cx("size-4", image.favorite && "fill-current")}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                      <div className="p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{image.style}</p>
                            <p className="mt-1 text-xs text-slatey">{image.mimeType.toUpperCase()}</p>
                          </div>
                          <button
                            className="grid size-9 place-items-center rounded-md bg-ink text-warm transition hover:bg-teal"
                            onClick={() => downloadImage(image)}
                            title={`Download ${image.style}`}
                            type="button"
                          >
                            <Download className="size-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))
                ) : (
                  HEADSHOT_STYLES.map((style) => (
                    <div
                      className="overflow-hidden rounded-lg border border-dashed border-ink/15 bg-warm"
                      key={style.id}
                    >
                      <div className="grid aspect-[2/3] place-items-center bg-mist/70 text-center">
                        <div className="px-4">
                          <Sparkles className="mx-auto mb-3 size-6 text-teal" aria-hidden="true" />
                          <p className="font-semibold">{style.name}</p>
                        </div>
                      </div>
                      <div className="p-3">
                        <p className="text-xs leading-5 text-slatey">{style.description}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <section className="rounded-lg border border-ink/10 bg-white/78 p-4 shadow-soft">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Recent Jobs</h2>
                  <p className="text-sm text-slatey">Generated images are kept locally in this browser.</p>
                </div>
              </div>
              {generations.length ? (
                <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
                  {generations.map((generation) => (
                    <button
                      className={cx(
                        "min-w-64 rounded-lg border p-3 text-left transition",
                        activeGeneration?.id === generation.id
                          ? "border-teal bg-mist"
                          : "border-ink/10 bg-warm hover:border-ink/25",
                      )}
                      key={generation.id}
                      onClick={() => setActiveGenerationId(generation.id)}
                      type="button"
                    >
                      <div className="flex -space-x-5">
                        {generation.images.slice(0, 4).map((image) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            alt=""
                            className="size-14 rounded-md border-2 border-warm object-cover"
                            key={image.id}
                            src={dataUrlForImage(image)}
                          />
                        ))}
                      </div>
                      <p className="mt-3 text-sm font-semibold">
                        {new Intl.DateTimeFormat(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        }).format(new Date(generation.createdAt))}
                      </p>
                      <p className="mt-1 text-xs text-slatey">{generation.images.length} headshots</p>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-md bg-mist/70 px-3 py-3 text-sm text-slatey">
                  Your latest two generated sets will appear here after the first run.
                </div>
              )}
            </section>

            <section className="rounded-lg border border-teal/15 bg-teal/5 px-4 py-3 text-sm leading-6 text-slatey">
              JobShot keeps your uploaded or camera selfie in memory only during the current session. Generated headshots are saved in browser local storage so you can compare and download them after refresh.
            </section>
          </section>
        </section>
      </div>
    </main>
  );
}
