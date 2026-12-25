// SPDX-License-Identifier: GPL-3.0-only
// In-browser WebM clip recorder using canvas.captureStream(60) + MediaRecorder,
// compositing the animated RunePaper watermark onto the recorded canvas when enabled.

export interface ClipRecorderCallbacks {
  onStateChange: (recording: boolean, remainingSeconds: number) => void;
  onSaved: (filename: string) => void;
  onError: (message: string) => void;
}

const MIME_CANDIDATES = [
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
];

export const CLIP_DURATION_MS = 8000;

interface RecordingSession {
  id: number;
  composite: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  stream?: MediaStream;
  recorder?: MediaRecorder;
  chunks: Blob[];
  stopTimer: ReturnType<typeof setTimeout> | 0;
  tickTimer: ReturnType<typeof setInterval> | 0;
  startedAt: number;
  filename: string;
  discardOnStop: boolean;
  stopped: boolean;
}

export function pickWebmMimeType(): string | null {
  const g = globalThis as typeof globalThis & {
    MediaRecorder?: typeof MediaRecorder;
    HTMLCanvasElement?: typeof HTMLCanvasElement;
  };
  if (typeof g.MediaRecorder === "undefined") return null;
  if (typeof g.HTMLCanvasElement === "undefined" || typeof g.HTMLCanvasElement.prototype?.captureStream !== "function") {
    return null;
  }
  if (typeof g.MediaRecorder.isTypeSupported !== "function") return "video/webm";
  for (const candidate of MIME_CANDIDATES) {
    try {
      if (g.MediaRecorder.isTypeSupported(candidate)) return candidate;
    } catch {
      // Ignore probe failure and continue checking fallbacks.
    }
  }
  return null;
}

export class ClipRecorder {
  private readonly callbacks: ClipRecorderCallbacks;
  private readonly mimeType: string | null;
  private activeSession?: RecordingSession;
  private nextSessionId = 1;

  get supported() {
    return this.mimeType !== null;
  }

  get recording() {
    const s = this.activeSession;
    return Boolean(s && !s.stopped && s.recorder && s.recorder.state === "recording");
  }

  constructor(callbacks: ClipRecorderCallbacks) {
    this.callbacks = callbacks;
    this.mimeType = pickWebmMimeType();
  }

  start(sourceCanvas: HTMLCanvasElement, watermarkCanvas: HTMLCanvasElement | null, label: string) {
    if (!this.mimeType) {
      this.callbacks.onError("Clip recording is unavailable in this browser (MediaRecorder WebM unsupported).");
      return false;
    }
    if (this.recording) return true;
    const width = Math.max(2, sourceCanvas.width || 768);
    const height = Math.max(2, sourceCanvas.height || 480);

    const composite = document.createElement("canvas");
    composite.width = width;
    composite.height = height;
    const ctx = composite.getContext("2d");
    if (!ctx) {
      this.callbacks.onError("Could not initialize the recording canvas.");
      return false;
    }

    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "clip";
    const session: RecordingSession = {
      id: this.nextSessionId++,
      composite,
      ctx,
      chunks: [],
      stopTimer: 0,
      tickTimer: 0,
      startedAt: performance.now(),
      filename: `runepaper-${slug}-8s.webm`,
      discardOnStop: false,
      stopped: false,
    };
    this.activeSession = session;

    // Paint an immediate frame before MediaRecorder starts so frame 0 is never blank.
    this.paintSessionFrame(session, sourceCanvas, watermarkCanvas);

    try {
      const stream = composite.captureStream(60);
      // Record stream before constructing MediaRecorder so any constructor error stops all tracks.
      session.stream = stream;
      const recorder = new MediaRecorder(stream, {
        mimeType: this.mimeType,
        videoBitsPerSecond: 6_000_000,
      });
      session.recorder = recorder;

      recorder.ondataavailable = (event) => {
        if (!session.discardOnStop && event.data && event.data.size > 0) {
          session.chunks.push(event.data);
        }
      };

      recorder.onerror = () => {
        const isCurrent = this.activeSession === session;
        this.teardownSession(session);
        if (isCurrent) {
          this.activeSession = undefined;
          this.callbacks.onStateChange(false, 0);
          this.callbacks.onError("Clip recording stopped unexpectedly.");
        }
      };

      recorder.onstop = () => {
        const isCurrent = this.activeSession === session;
        const shouldSave = !session.discardOnStop && session.chunks.length > 0;
        const blob = shouldSave ? new Blob(session.chunks, { type: this.mimeType || "video/webm" }) : null;
        const file = session.filename;
        this.teardownSession(session);
        if (isCurrent) {
          this.activeSession = undefined;
          this.callbacks.onStateChange(false, 0);
        }
        if (blob) {
          this.triggerDownload(blob, file);
          this.callbacks.onSaved(file);
        }
      };

      recorder.start(250);
      this.callbacks.onStateChange(true, Math.ceil(CLIP_DURATION_MS / 1000));
      session.tickTimer = globalThis.setInterval(() => {
        if (this.activeSession !== session || session.stopped) return;
        const elapsed = performance.now() - session.startedAt;
        const remaining = Math.max(0, Math.ceil((CLIP_DURATION_MS - elapsed) / 1000));
        this.callbacks.onStateChange(true, remaining);
      }, 250);
      session.stopTimer = globalThis.setTimeout(() => this.stopSession(session), CLIP_DURATION_MS);
      return true;
    } catch {
      const isCurrent = this.activeSession === session;
      this.teardownSession(session);
      if (isCurrent) this.activeSession = undefined;
      this.callbacks.onStateChange(false, 0);
      this.callbacks.onError("Could not start WebM clip recording in this browser.");
      return false;
    }
  }

  compositeFrame(sourceCanvas: HTMLCanvasElement, watermarkCanvas: HTMLCanvasElement | null) {
    const session = this.activeSession;
    if (!session || session.stopped) return;
    this.paintSessionFrame(session, sourceCanvas, watermarkCanvas);
  }

  private paintSessionFrame(session: RecordingSession, sourceCanvas: HTMLCanvasElement, watermarkCanvas: HTMLCanvasElement | null) {
    if (!sourceCanvas.width || !sourceCanvas.height) return;
    const w = session.composite.width;
    const h = session.composite.height;
    session.ctx.clearRect(0, 0, w, h);
    session.ctx.drawImage(sourceCanvas, 0, 0, w, h);

    if (watermarkCanvas && watermarkCanvas.width && watermarkCanvas.height) {
      // Match the live studio's bottom-right animated RunePaper watermark placement.
      const size = Math.max(48, Math.min(Math.round(w * 0.12), Math.round(h * 0.22), 144));
      const pad = Math.max(8, Math.round(size * 0.14));
      session.ctx.save();
      session.ctx.globalAlpha = 0.78;
      session.ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
      session.ctx.shadowBlur = 4;
      session.ctx.shadowOffsetY = 1;
      session.ctx.drawImage(watermarkCanvas, w - size - pad, h - size - pad, size, size);
      session.ctx.restore();
    }
  }

  stop() {
    const session = this.activeSession;
    if (!session) return;
    this.stopSession(session);
  }

  private stopSession(session: RecordingSession) {
    if (session.stopTimer) {
      globalThis.clearTimeout(session.stopTimer);
      session.stopTimer = 0;
    }
    if (session.tickTimer) {
      globalThis.clearInterval(session.tickTimer);
      session.tickTimer = 0;
    }
    session.stopped = true;
    if (session.recorder && session.recorder.state === "recording") {
      try {
        session.recorder.stop();
        return;
      } catch {
        // Fall through to immediate teardown if stop() throws.
      }
    }
    const isCurrent = this.activeSession === session;
    this.teardownSession(session);
    if (isCurrent) {
      this.activeSession = undefined;
      this.callbacks.onStateChange(false, 0);
    }
  }

  cancel() {
    const session = this.activeSession;
    if (!session) return;
    session.discardOnStop = true;
    session.stopped = true;
    // Detach immediately so any subsequent start() cannot be disturbed by a delayed async onstop.
    this.activeSession = undefined;
    if (session.stopTimer) {
      globalThis.clearTimeout(session.stopTimer);
      session.stopTimer = 0;
    }
    if (session.tickTimer) {
      globalThis.clearInterval(session.tickTimer);
      session.tickTimer = 0;
    }
    if (session.recorder && session.recorder.state === "recording") {
      try {
        session.recorder.stop();
      } catch {
        // Ignore stop errors during cancel; teardown still releases tracks.
      }
    }
    this.teardownSession(session);
    this.callbacks.onStateChange(false, 0);
  }

  private teardownSession(session: RecordingSession) {
    session.stopped = true;
    if (session.stopTimer) {
      globalThis.clearTimeout(session.stopTimer);
      session.stopTimer = 0;
    }
    if (session.tickTimer) {
      globalThis.clearInterval(session.tickTimer);
      session.tickTimer = 0;
    }
    for (const track of session.stream?.getTracks() ?? []) track.stop();
    session.stream = undefined;
    session.recorder = undefined;
    session.chunks = [];
  }

  private triggerDownload(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.append(link);
    link.click();
    link.remove();
    const revoke = globalThis.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    if (typeof revoke === "object" && revoke !== null && "unref" in revoke) {
      (revoke as { unref?: () => void }).unref?.();
    }
  }
}
