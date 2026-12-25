// SPDX-License-Identifier: GPL-3.0-only
// TestBeat and its Hann-windowed texture are adapted from papertoy's
// src/audio.zig and src/audio_texture.zig; see the accompanying source notice.

export interface Signal {
  level: number; bass: number; mid: number; treble: number;
  beat: number; active: number; impact: number; energy: number;
  drive: number; brightness: number;
}

export const silent: Signal = {
  level: 0, bass: 0, mid: 0, treble: 0, beat: 0, active: 0, impact: 0, energy: 0, drive: 0, brightness: 0,
};
export const audioWidth = 512;
export const DEFAULT_BPM = 124;
export const MIN_BPM = 40;
export const MAX_BPM = 240;

const TAP_WINDOW_SIZE = 8;
const TAP_RESET_MS = 2200;
const fftSize = audioWidth * 2;
const rate = 48000;
const tau = 2 * Math.PI;
const clamp = (n: number) => Math.max(0, Math.min(n, 1));
const clampBpm = (bpm: number) => Math.max(MIN_BPM, Math.min(MAX_BPM, Math.round(bpm)));
const byte = (n: number) => Math.round(clamp(n) * 255);
const spectrumByte = (amplitude: number) => byte((20 * Math.log10(Math.max(amplitude, 1e-5)) + 100) / 70);

export interface TapResult {
  bpm: number;
  taps: number;
  locked: boolean;
  downbeatMs: number;
}

export class TapTempo {
  private timestamps: number[] = [];
  private currentBpm = DEFAULT_BPM;

  get bpm() {
    return this.currentBpm;
  }

  get count() {
    return this.timestamps.length;
  }

  reset(bpm = DEFAULT_BPM) {
    this.timestamps = [];
    this.currentBpm = clampBpm(bpm);
  }

  tap(nowMs: number): TapResult {
    if (this.timestamps.length > 0) {
      const gap = nowMs - this.timestamps[this.timestamps.length - 1];
      if (gap <= 0 || gap > TAP_RESET_MS) {
        this.timestamps = [];
      }
    }
    this.timestamps.push(nowMs);
    if (this.timestamps.length > TAP_WINDOW_SIZE) {
      this.timestamps.shift();
    }
    const taps = this.timestamps.length;
    if (taps >= 2) {
      let intervalSum = 0;
      for (let i = 1; i < taps; i++) {
        intervalSum += this.timestamps[i] - this.timestamps[i - 1];
      }
      const avgIntervalMs = intervalSum / (taps - 1);
      if (avgIntervalMs > 0) {
        this.currentBpm = clampBpm(60_000 / avgIntervalMs);
      }
    }
    return {
      bpm: this.currentBpm,
      taps,
      locked: taps >= 2,
      downbeatMs: nowMs,
    };
  }
}

export function testBeat(seconds: number, interval: number, bpm = DEFAULT_BPM): Signal {
  const tempo = Math.max(MIN_BPM, Math.min(MAX_BPM, bpm));
  const phase = ((seconds * tempo / 60) % 1 + 1) % 1;
  const age = phase * 60 / tempo;
  const bass = 0.1 + 0.9 * Math.exp(-age * 9);
  const mid = 0.28 + 0.18 * Math.sin(tau * phase);
  const hat = 0.12 + 0.68 * Math.exp(-10 * (phase * 2 % 1));
  const onset = age < Math.min(interval, 0.2);
  return {
    level: bass * 0.6 + mid * 0.3 + hat * 0.1,
    bass: onset ? 1 : bass, mid, treble: hat, active: 1,
    beat: onset ? 1 : Math.exp(-age * 32), impact: onset ? 1 : Math.exp(-age * 19),
    energy: 0.22 + bass * 0.52 + mid * 0.25,
    brightness: hat * 0.75 + mid * 0.25, drive: bass * 0.55 + mid * 0.45,
  };
}

class TestTexture {
  private readonly pcm = new Float64Array(fftSize);
  private readonly re = new Float64Array(fftSize);
  private readonly im = new Float64Array(fftSize);
  private readonly window = Float64Array.from({ length: fftSize }, (_, i) => 0.5 - 0.5 * Math.cos(tau * i / fftSize));
  private readonly cos = Float64Array.from({ length: audioWidth }, (_, i) => Math.cos(tau * i / fftSize));
  private readonly sin = Float64Array.from({ length: audioWidth }, (_, i) => -Math.sin(tau * i / fftSize));
  private readonly reverse = Uint16Array.from({ length: fftSize }, (_, i) => {
    let reversed = 0;
    for (let bits = fftSize; bits > 1; bits >>= 1, i >>= 1) reversed = (reversed << 1) | (i & 1);
    return reversed;
  });

  update(pixels: Uint8Array, seconds: number, s: Signal) {
    const start = Math.floor(seconds * rate) % rate + rate - fftSize;
    const offset = [0, 0];
    for (let i = 0; i < fftSize; i++) {
      const t = (start + i) / rate * tau;
      const sample = 0.63 * s.bass * Math.sin(65 * t) + 0.35 * s.mid * Math.sin(440 * t) + 0.12 * s.treble * Math.sin(6094 * t);
      this.pcm[i] = sample;
      offset[i & 1] += sample / audioWidth;
      if (i >= audioWidth) pixels[i] = byte(0.5 + sample * 0.5);
    }
    this.im.fill(0);
    for (let i = 0; i < fftSize; i++) this.re[this.reverse[i]] = (this.pcm[i] - offset[i & 1]) * this.window[i];
    for (let half = 1; half <= audioWidth; half *= 2) {
      for (let base = 0; base < fftSize; base += half * 2) {
        for (let j = 0; j < half; j++) {
          const a = base + j, b = a + half, root = j * audioWidth / half;
          const real = this.re[b] * this.cos[root] - this.im[b] * this.sin[root];
          const imag = this.re[b] * this.sin[root] + this.im[b] * this.cos[root];
          this.re[b] = this.re[a] - real;
          this.im[b] = this.im[a] - imag;
          this.re[a] += real;
          this.im[a] += imag;
        }
      }
    }
    pixels[0] = spectrumByte(Math.abs((offset[0] + offset[1]) * 0.5));
    for (let i = 1; i < audioWidth; i++) pixels[i] = spectrumByte(Math.hypot(this.re[i], this.im[i]) / 256);
  }
}

export type AudioMode = "silent" | "test" | "microphone" | "file" | "pending";

export class AudioInput {
  readonly pixels = new Uint8Array(fftSize);
  private readonly pcm = new Float32Array(fftSize);
  private readonly spectrum = new Float32Array(audioWidth);
  private readonly synthetic = new TestTexture();
  private readonly tapper = new TapTempo();
  private readonly changed: () => void;
  private context?: AudioContext;
  private analyser?: AnalyserNode;
  private source?: AudioNode;
  private player?: AudioBufferSourceNode;
  private pendingBuffer?: { buffer: AudioBuffer; name: string };
  private stream?: MediaStream;
  private output?: GainNode;
  private generation = 0;
  private origin = 0;
  private last = 0;
  private bassAverage = 0;
  private lastOnset = -Infinity;
  private signal = silent;
  mode: AudioMode = "silent";
  pendingKind?: "microphone" | "file";
  message = "No audio source";
  get bpm() { return this.tapper.bpm; }
  get sampleRate() { return this.mode === "test" ? rate : this.context?.sampleRate ?? rate; }
  get channelTime() { return this.last; }
  get hasTexture() { return this.mode === "test" || this.mode === "file" || this.mode === "microphone"; }
  get canPlay() { return Boolean(this.pendingBuffer); }

  constructor(changed: () => void) {
    this.changed = changed;
  }

  stop(message = "No audio source") {
    this.generation++;
    if (this.player) {
      this.player.onended = null;
      this.player.stop();
    }
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.source?.disconnect();
    this.analyser?.disconnect();
    this.output?.disconnect();
    if (this.context && this.context.state !== "closed") void this.context.close().catch(() => {});
    this.context = this.analyser = this.source = this.player = this.stream = this.output = undefined;
    this.pendingBuffer = undefined;
    this.mode = "silent";
    this.pendingKind = undefined;
    this.signal = silent;
    this.bassAverage = this.last = 0;
    this.lastOnset = -Infinity;
    this.pixels.fill(0);
    this.message = message;
    this.changed();
  }

  toggleTest() {
    const wasTest = this.mode === "test";
    this.stop();
    if (wasTest) return;
    this.origin = performance.now();
    this.mode = "test";
    this.message = `TestBeat · ${this.bpm} BPM · silent simulation`;
    this.changed();
  }

  tapTempo(now = performance.now()): TapResult {
    const result = this.tapper.tap(now);
    const wasTest = this.mode === "test";
    if (!wasTest) {
      this.stop();
    }
    this.origin = result.downbeatMs;
    this.last = 0;
    this.mode = "test";
    this.message = result.locked
      ? `TestBeat · ${result.bpm} BPM (synced · ${result.taps} taps) · silent simulation`
      : `TestBeat · ${result.bpm} BPM · tap again to lock tempo`;
    this.changed();
    return result;
  }

  private start(kind: "microphone" | "file", message: string) {
    this.stop();
    this.mode = "pending";
    this.pendingKind = kind;
    this.message = message;
    this.changed();
    return this.generation;
  }

  private open() {
    const context = this.context = new AudioContext();
    const analyser = this.analyser = context.createAnalyser();
    analyser.fftSize = fftSize;
    analyser.smoothingTimeConstant = 0.25;
    return { context, analyser };
  }

  async microphone() {
    if (this.mode === "microphone" || this.pendingKind === "microphone") { this.stop(); return; }
    const request = this.start("microphone", "Waiting for microphone permission…");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone requires HTTPS or localhost.");
      const { context, analyser } = this.open();
      // Start resuming in the click's user activation, before the permission prompt.
      const resumed = context.resume().then(() => true, () => false);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (request !== this.generation) { stream.getTracks().forEach((track) => track.stop()); return; }
      this.stream = stream;
      if (!await resumed) throw new Error("The browser could not start Web Audio.");
      if (request !== this.generation) return;
      this.source = context.createMediaStreamSource(stream);
      this.source.connect(analyser); // Never monitor microphone audio through the speakers.
      this.origin = context.currentTime;
      for (const track of stream.getAudioTracks()) track.addEventListener("ended", () => {
        if (request === this.generation) this.stop("Microphone disconnected. Turn it on to retry.");
      });
      this.mode = "microphone";
      this.pendingKind = undefined;
      this.message = "Microphone on · not played back";
      this.changed();
    } catch (error) {
      if (request !== this.generation) return;
      const name = error instanceof Error ? error.name : "";
      this.stop(name === "NotAllowedError" ? "Microphone permission denied. Try TestBeat or an audio file."
        : name === "NotFoundError" ? "No microphone found. Try TestBeat or an audio file."
        : error instanceof DOMException ? "Microphone unavailable. Try TestBeat or an audio file."
        : error instanceof Error ? error.message : "Microphone unavailable.");
    }
  }

  async file(file: File) {
    if (file.size > 64 * 1024 * 1024) { this.stop("Choose a WAV, MP3 or OGG file under 64 MB."); return; }
    const request = this.start("file", `Decoding ${file.name}…`);
    try {
      const { context } = this.open();
      void context.resume().catch(() => {});
      const bytes = await file.arrayBuffer();
      if (request !== this.generation) return;
      const buffer = await context.decodeAudioData(bytes);
      if (request !== this.generation) return;
      this.pendingBuffer = { buffer, name: file.name };
      if (context.state === "running") this.startPlayback(request);
      else {
        // An OS file drop is not user activation in every browser. Keep the
        // decoded file and offer a real click instead of hanging on resume().
        this.message = `Ready to play ${file.name}. Select Play audio to start.`;
        this.changed();
      }
    } catch {
      if (request === this.generation) this.stop("Could not play this file. Try another WAV, MP3 or OGG.");
    }
  }

  async play() {
    if (!this.pendingBuffer || !this.context) return;
    const request = this.generation;
    try {
      await this.context.resume();
      if (request === this.generation && this.pendingBuffer) this.startPlayback(request);
    } catch {
      if (request === this.generation) this.stop("Audio playback is blocked. Open the file again to retry.");
    }
  }

  private startPlayback(request: number) {
    const { buffer, name } = this.pendingBuffer!;
    const context = this.context!;
    const player = context.createBufferSource();
    const output = this.output = context.createGain();
    this.source = player;
    player.buffer = buffer;
    output.gain.value = 0.65;
    player.connect(this.analyser!).connect(output).connect(context.destination);
    player.onended = () => {
      if (request === this.generation) this.stop("Playback finished. Choose a file to play again.");
    };
    player.start();
    this.player = player;
    this.origin = context.currentTime;
    this.pendingBuffer = undefined;
    this.mode = "file";
    this.pendingKind = undefined;
    this.message = `Playing ${name}`;
    this.changed();
  }

  sample(now: number): Signal {
    if (this.mode === "test") {
      const seconds = Math.max(0, now - this.origin) / 1000;
      const s = testBeat(seconds, seconds - this.last, this.bpm);
      this.last = seconds;
      this.synthetic.update(this.pixels, seconds, s);
      return s;
    }
    if (!this.hasTexture || this.context?.state !== "running" || !this.analyser) {
      this.pixels.fill(0);
      return silent;
    }
    const seconds = this.context.currentTime - this.origin;
    const dt = Math.max(0, seconds - this.last);
    this.last = seconds;
    this.analyser.getFloatFrequencyData(this.spectrum);
    this.analyser.getFloatTimeDomainData(this.pcm);
    let rms = 0, bass = 0, mid = 0, treble = 0;
    for (let i = 0; i < audioWidth; i++) {
      const db = this.spectrum[i];
      const sample = this.pcm[audioWidth + i];
      const hz = i * this.sampleRate / fftSize;
      this.pixels[i] = byte((db + 100) / 70);
      this.pixels[audioWidth + i] = byte(0.5 + sample * 0.5);
      rms += sample * sample;
      const amplitude = 10 ** (db / 20);
      if (hz >= 35 && hz < 250) bass = Math.max(bass, amplitude);
      else if (hz >= 250 && hz < 2500) mid = Math.max(mid, amplitude);
      else if (hz >= 2500 && hz < 12000) treble = Math.max(treble, amplitude);
    }
    const level = clamp(Math.sqrt(rms / audioWidth) * 2.8);
    bass = clamp(bass * 6); mid = clamp(mid * 8); treble = clamp(treble * 12);
    const attack = Math.max(0, bass - this.bassAverage);
    if (level > 0.025 && bass > 0.12 && attack > 0.09 && seconds - this.lastOnset > 0.22) this.lastOnset = seconds;
    this.bassAverage += (bass - this.bassAverage) * (1 - Math.exp(-dt * 4));
    const onsetAge = seconds - this.lastOnset;
    const follow = (previous: number, next: number) => next > previous ? next : Math.max(next, previous * Math.exp(-dt * 10));
    return this.signal = {
      level, bass: follow(this.signal.bass, bass), mid: follow(this.signal.mid, mid), treble: follow(this.signal.treble, treble),
      active: level > 0.002 ? 1 : 0, beat: Math.exp(-onsetAge * 32),
      impact: Math.max(attack * 0.55, Math.exp(-onsetAge * 19)),
      energy: follow(this.signal.energy, clamp(level * 0.55 + bass * 0.35 + mid * 0.25)),
      drive: clamp(bass * 0.55 + mid * 0.45), brightness: clamp(treble * 0.75 + mid * 0.25),
    };
  }
}
