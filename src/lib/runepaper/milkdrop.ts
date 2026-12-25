// SPDX-License-Identifier: GPL-3.0-only
// Zero-dependency WebGL2 MilkDrop-style ping-pong FBO feedback visualizer
// with 8 curated GPL-3.0 presets, independent feedback decks and blend modes,
// and real-time Bloom / Mirror / Kaleidoscope Post-FX.

import type { AudioInput, Signal } from "./audio";
import { milkdropBlendModes, type MilkdropBlendMode, type MilkdropDeckB, type MilkdropPresetId } from "./presets.ts";

export interface MilkdropOptions {
  deckA: MilkdropPresetId;
  deckB: MilkdropDeckB;
  blend: MilkdropBlendMode;
  crossfade: number; // 0..1
  autoCrossfade: boolean;
  bloom: boolean;
  mirror: boolean;
  kaleido: boolean;
  brightness: number; // 0..1
}

const AUDIO_WIDTH = 512;

const PRESET_INDEX: Record<MilkdropPresetId, number> = {
  "warp-tunnel": 0,
  "kaleido-bloom": 1,
  "spiral-vortex": 2,
  "neon-rings": 3,
  "cyber-lattice": 4,
  "plasma-lotus": 5,
  "liquid-prism": 6,
  "deep-nebula": 7,
};

const VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const WARP_FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uPrevTex;
uniform sampler2D uAudioTex;
uniform vec2 uResolution;
uniform float uTime;
uniform float uDt;
uniform int uPreset;
uniform vec4 uPointer; // xy in [0,1], z = held (0/1), w = strength
uniform vec4 uAudioBands;      // level, bass, mid, treble
uniform vec4 uAudioState;      // beat, signal present, 0, 0
uniform vec4 uAudioVisualizer; // impact, energy, drive, brightness

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float sampleWave(float x) {
  float cx = clamp(x, 0.002, 0.998);
  if (uAudioState.y > 0.5) {
    return texture(uAudioTex, vec2(cx, 0.75)).r * 2.0 - 1.0;
  }
  return 0.24 * sin(cx * TAU * 2.0 + uTime * 2.1)
       + 0.14 * cos(cx * TAU * 5.0 - uTime * 1.4);
}

float sampleFft(float x) {
  float cx = clamp(x, 0.002, 0.998);
  if (uAudioState.y > 0.5) {
    return texture(uAudioTex, vec2(cx, 0.25)).r;
  }
  return 0.18 + 0.16 * sin(cx * 11.0 + uTime * 1.6) * cos(cx * 5.0 - uTime * 0.9);
}

vec3 hueRotate(vec3 col, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  vec3 k = vec3(0.57735);
  return col * c + cross(k, col) * s + k * dot(k, col) * (1.0 - c);
}

vec2 rot2(vec2 v, float a) {
  float c = cos(a), s = sin(a);
  return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
}

vec3 palette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
  return a + b * cos(TAU * (c * t + d));
}

struct DeckEval {
  vec2 warpP;
  vec3 emit;
  float decay;
  float hueShift;
  float chroma;
};

DeckEval evalPreset(int id, vec2 p, float r, float a, float t, float stepScale) {
  float bass = uAudioBands.y;
  float mid = uAudioBands.z;
  float treble = uAudioBands.w;
  float beat = uAudioState.x;
  float audioActive = uAudioState.y;
  float impact = uAudioVisualizer.x;
  float energy = uAudioVisualizer.y;
  float drive = uAudioVisualizer.z;

  float motion = mix(0.55, 1.0, audioActive);
  float angleNorm = fract(a / TAU + 1.0);
  float wave = sampleWave(angleNorm);
  float fft = sampleFft(clamp(r * 0.85, 0.0, 1.0));
  float waveX = sampleWave(clamp(p.x * 0.45 + 0.5, 0.0, 1.0));

  DeckEval outEval;
  outEval.warpP = p;
  outEval.emit = vec3(0.0);
  outEval.decay = 0.955;
  outEval.hueShift = 0.008;
  outEval.chroma = 0.0018;

  if (id == 0) {
    // 0: Warp Tunnel: hyperspace radial zoom + corkscrew spiral + circular oscilloscope ring
    float zoom = 1.0 - (0.020 + 0.036 * bass + 0.014 * beat) * stepScale * motion;
    float spin = (0.011 + 0.022 * mid + 0.012 * sin(t * 0.7)) * stepScale;
    vec2 wp = rot2(p * zoom, spin);
    wp += p * (0.005 * sin(r * 12.0 - t * 3.0) * stepScale);

    float ringR = 0.30 + 0.14 * wave + 0.09 * bass + 0.06 * sin(a * 4.0 + t * 1.8);
    float ring = exp(-abs(r - ringR) * (46.0 - 14.0 * beat));
    float spokes = pow(max(0.0, cos(a * 8.0 - t * 2.2)), 10.0) * exp(-abs(r - 0.22 - 0.18 * fft) * 18.0);
    vec3 col = palette(angleNorm + t * 0.08 + r * 0.5, vec3(0.5), vec3(0.5), vec3(1.0), vec3(0.02, 0.35, 0.68));
    vec3 accent = vec3(0.18, 0.92, 1.0) * (0.45 + 0.75 * beat);
    outEval.warpP = wp;
    outEval.emit = (col * ring * (0.68 + 0.65 * impact) + accent * spokes * (0.35 + 0.55 * treble)) * 0.78;
    outEval.decay = 0.954;
    outEval.hueShift = 0.012;
    outEval.chroma = 0.0032;
  } else if (id == 1) {
    // 1: Kaleido Bloom: 6-fold floral feedback fold + golden-jade petal emitter
    float petalRipple = cos(a * 6.0 + t * 0.9) * (0.011 + 0.018 * energy);
    float zoom = 1.0 - (0.016 + 0.024 * bass + petalRipple) * stepScale * motion;
    vec2 wp = rot2(p * zoom, (-0.008 + 0.016 * sin(t * 0.5)) * stepScale);
    wp += vec2(sin(p.y * 6.0 + t), cos(p.x * 6.0 - t)) * (0.0035 * stepScale);

    float petalR = 0.24 + 0.16 * cos(6.0 * a + t * 1.1) + 0.13 * wave + 0.07 * bass;
    float petals = exp(-abs(r - petalR) * 42.0);
    float core = exp(-r * (7.5 - 2.5 * beat)) * (0.35 + 0.65 * bass);
    vec3 col = palette(r * 0.9 + t * 0.06, vec3(0.42, 0.55, 0.44), vec3(0.45, 0.42, 0.34), vec3(1.0, 0.85, 0.65), vec3(0.12, 0.38, 0.52));
    outEval.warpP = wp;
    outEval.emit = (col * petals * (0.72 + 0.55 * energy) + vec3(0.95, 0.82, 0.42) * core) * 0.74;
    outEval.decay = 0.962;
    outEval.hueShift = 0.009;
    outEval.chroma = 0.0022;
  } else if (id == 2) {
    // 2: Spiral Vortex: logarithmic swirl pulling twin audio ribbons around a core
    float swirl = (0.028 + 0.048 * drive + 0.02 * beat) / (r + 0.28) * stepScale * motion;
    float zoom = 1.0 - (0.012 + 0.022 * energy) * stepScale;
    vec2 wp = rot2(p * zoom, swirl);

    float arm1 = abs(fract((a + r * 6.5 - t * 1.8) / TAU) - 0.5);
    float arm2 = abs(fract((a + r * 6.5 - t * 1.8 + PI) / TAU) - 0.5);
    float spiral = (exp(-arm1 * 34.0) + exp(-arm2 * 34.0)) * smoothstep(0.05, 0.24, r) * (1.0 - smoothstep(0.35, 0.95, r));
    float ribbon = exp(-abs(r - (0.28 + 0.16 * wave + 0.12 * fft)) * 38.0);
    vec3 col = palette(r * 0.7 - t * 0.1, vec3(0.35, 0.42, 0.68), vec3(0.45, 0.48, 0.42), vec3(1.0, 0.9, 1.0), vec3(0.55, 0.25, 0.12));
    outEval.warpP = wp;
    outEval.emit = (col * spiral * (0.45 + 0.75 * mid) + vec3(0.32, 0.88, 1.0) * ribbon * (0.45 + 0.6 * beat)) * 0.72;
    outEval.decay = 0.965;
    outEval.hueShift = -0.011;
    outEval.chroma = 0.0028;
  } else if (id == 3) {
    // 3: Neon Rings: concentric beat shockwaves + glowing equator oscilloscope
    float radialPush = (0.017 + 0.032 * beat + 0.009 * sin(r * 16.0 - t * 4.2)) * stepScale * motion;
    vec2 dir = p / max(r, 0.001);
    vec2 wp = p - dir * radialPush;
    wp = rot2(wp, 0.004 * sin(t * 0.8) * stepScale);

    float shockR = fract(t * 0.36) * 0.85 + 0.08;
    float shock = exp(-abs(r - shockR) * (36.0 - 12.0 * beat)) * (0.45 + 0.9 * beat);
    float eqWave = exp(-abs(p.y - waveX * (0.26 + 0.22 * bass)) * 44.0) * (1.0 - smoothstep(0.85, 1.15, abs(p.x)));
    vec3 shockCol = mix(vec3(1.0, 0.18, 0.68), vec3(0.15, 0.98, 0.82), fract(t * 0.2 + r));
    vec3 waveCol = mix(vec3(0.25, 0.95, 1.0), vec3(0.95, 1.0, 0.32), treble);
    outEval.warpP = wp;
    outEval.emit = (shockCol * shock + waveCol * eqWave * (0.65 + 0.5 * impact)) * 0.78;
    outEval.decay = 0.950;
    outEval.hueShift = 0.016;
    outEval.chroma = 0.0038;
  } else if (id == 4) {
    // 4: Cyber Lattice: geometric diamond grid shear + orthogonal laser oscilloscope
    vec2 shear = vec2(sin(p.y * 7.5 + t * 1.4), cos(p.x * 7.5 - t * 1.2)) * (0.008 + 0.015 * treble) * stepScale * motion;
    vec2 wp = p * (1.0 - (0.015 + 0.02 * bass) * stepScale) + shear;

    float diamond = abs(p.x) + abs(p.y);
    float lattice = exp(-abs(fract(diamond * 3.5 - t * 0.45) - 0.5) * 42.0) * (1.0 - smoothstep(0.1, 1.3, diamond));
    float laserH = exp(-abs(p.y - waveX * 0.22) * 52.0);
    float laserV = exp(-abs(p.x - sampleWave(clamp(p.y * 0.45 + 0.5, 0.0, 1.0)) * 0.22) * 52.0);
    vec3 gridCol = mix(vec3(0.12, 0.96, 0.52), vec3(0.18, 0.78, 1.0), 0.5 + 0.5 * sin(t + diamond * 4.0));
    outEval.warpP = wp;
    outEval.emit = (gridCol * lattice * (0.42 + 0.75 * energy) + vec3(0.85, 1.0, 0.45) * (laserH + laserV) * (0.35 + 0.55 * beat)) * 0.72;
    outEval.decay = 0.948;
    outEval.hueShift = 0.006;
    outEval.chroma = 0.0025;
  } else if (id == 5) {
    // 5: Plasma Lotus: harmonic 8-lobe mandala + organic plasma flow
    vec2 flow = vec2(sin(p.y * 4.8 + t * 1.3), cos(p.x * 4.8 - t * 1.1)) * (0.010 + 0.014 * mid) * stepScale * motion;
    vec2 wp = rot2(p * (1.0 - (0.014 + 0.024 * bass) * stepScale), 0.007 * stepScale) + flow;

    float lotusR = 0.28 + 0.14 * sin(8.0 * a - t * 1.4) + 0.12 * wave + 0.08 * bass;
    float lotus = exp(-abs(r - lotusR) * 40.0);
    float pearlAngle = fract((a * 8.0 + t * 1.4) / TAU) - 0.5;
    float pearlRadial = (r - 0.44 - 0.08 * fft) * 18.0;
    float pearls = exp(-(pearlAngle * pearlAngle * 140.0 + pearlRadial * pearlRadial));
    vec3 col = palette(a / TAU + t * 0.07, vec3(0.55, 0.34, 0.48), vec3(0.45, 0.38, 0.35), vec3(1.0, 0.75, 0.85), vec3(0.05, 0.22, 0.58));
    outEval.warpP = wp;
    outEval.emit = (col * lotus * (0.68 + 0.55 * drive) + vec3(1.0, 0.65, 0.32) * pearls * (0.6 + 0.7 * beat)) * 0.78;
    outEval.decay = 0.964;
    outEval.hueShift = 0.010;
    outEval.chroma = 0.0024;
  } else if (id == 6) {
    // 6: Liquid Prism: curl-like fluid shear + Lissajous ribbon + heavy chromatic prism trails
    vec2 curl = vec2(sin(p.y * 4.2 + t * 1.2) + 0.5 * cos(p.x * 6.0 - t), -sin(p.x * 4.2 - t * 0.9) + 0.5 * sin(p.y * 6.0 + t));
    vec2 wp = p * (1.0 - (0.013 + 0.02 * energy) * stepScale) + curl * (0.008 + 0.013 * drive) * stepScale * motion;

    float u = angleNorm * TAU;
    vec2 liss = vec2(sin(3.0 * u + t * 1.1), sin(2.0 * u - t * 0.7)) * (0.34 + 0.12 * bass + 0.10 * wave);
    float dLiss = length(p - liss);
    float ribbon = exp(-dLiss * 22.0);
    float waveArc = exp(-abs(r - (0.38 + 0.16 * wave)) * 34.0) * (0.35 + 0.65 * treble);
    vec3 col = palette(angleNorm * 2.0 + t * 0.12, vec3(0.5), vec3(0.5), vec3(1.0), vec3(0.0, 0.33, 0.67));
    outEval.warpP = wp;
    outEval.emit = col * (ribbon * (0.75 + 0.55 * beat) + waveArc * 0.55) * 0.76;
    outEval.decay = 0.958;
    outEval.hueShift = 0.018;
    outEval.chroma = 0.0062;
  } else {
    // 7: Deep Nebula: slow cosmic expansion, swirling nebula tendrils, starlight sparks
    float zoom = 1.0 - (0.009 + 0.018 * bass) * stepScale * motion;
    vec2 drift = vec2(cos(p.y * 3.1 + t * 0.6), sin(p.x * 3.1 - t * 0.5)) * (0.006 + 0.009 * energy) * stepScale;
    vec2 wp = rot2(p * zoom, (0.006 + 0.012 * mid) * stepScale) + drift;

    float filament = exp(-abs(r - (0.32 + 0.15 * sin(3.0 * a + t * 0.8) + 0.12 * wave)) * 32.0);
    float nebulaCore = exp(-r * (4.8 - 1.5 * beat)) * (0.32 + 0.55 * energy);
    float sparkGrid = pow(max(0.0, sin(p.x * 26.0 + t * 1.5) * cos(p.y * 26.0 - t * 1.2)), 14.0) * (0.25 + 0.85 * treble);
    vec3 nebCol = palette(r * 0.8 + t * 0.05, vec3(0.32, 0.24, 0.48), vec3(0.45, 0.35, 0.42), vec3(1.0, 0.8, 0.9), vec3(0.68, 0.35, 0.15));
    outEval.warpP = wp;
    outEval.emit = (nebCol * filament * (0.62 + 0.5 * drive) + vec3(0.95, 0.76, 0.44) * (nebulaCore + sparkGrid)) * 0.74;
    outEval.decay = 0.970;
    outEval.hueShift = 0.007;
    outEval.chroma = 0.0020;
  }

  return outEval;
}

void main() {
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0) * 2.0;

  // Interactive pointer drag shifts the warp origin & adds a glowing ripple
  vec2 pointerP = (uPointer.xy - 0.5) * vec2(aspect, 1.0) * 2.0;
  vec2 localP = p - pointerP * (0.35 * uPointer.w);
  float r = length(localP);
  float a = r > 0.0001 ? atan(localP.y, localP.x) : 0.0;

  float stepScale = clamp(uDt * 60.0, 0.0, 2.2);
  DeckEval deck = evalPreset(uPreset, localP, r, a, uTime, stepScale);

  vec2 warpUv = (deck.warpP + pointerP * (0.35 * uPointer.w)) / vec2(aspect, 1.0) * 0.5 + 0.5;

  // Chromatic radial feedback sampling
  vec2 dUv = warpUv - 0.5;
  float dLen = length(dUv);
  vec2 radialDir = dLen > 1e-4 ? dUv / dLen : vec2(0.0);
  float cOff = deck.chroma * (1.0 + uAudioState.x * 1.4);
  vec2 uvR = clamp(warpUv + radialDir * cOff, 0.002, 0.998);
  vec2 uvG = clamp(warpUv, 0.002, 0.998);
  vec2 uvB = clamp(warpUv - radialDir * cOff, 0.002, 0.998);

  vec3 prev = vec3(
    texture(uPrevTex, uvR).r,
    texture(uPrevTex, uvG).g,
    texture(uPrevTex, uvB).b
  );

  // Soft edge fade keeps feedback trails clean without hard border clamping streaks
  vec2 edgeDist = min(warpUv, 1.0 - warpUv);
  float edgeMask = smoothstep(0.0, 0.045, min(edgeDist.x, edgeDist.y));
  float decay = pow(deck.decay, max(stepScale, 0.25));
  vec3 feedback = hueRotate(prev, deck.hueShift * stepScale) * decay * edgeMask;

  // Interactive pointer glow orb while dragging
  float pointerGlow = uPointer.z * exp(-length(p - pointerP) * 9.5) * 0.55;
  vec3 pointerCol = vec3(0.45, 0.95, 0.85) * pointerGlow;

  vec3 color = clamp(feedback + deck.emit + pointerCol, 0.0, 3.5);
  fragColor = vec4(color, 1.0);
}`;

const DISPLAY_FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp sampler2D;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uFrameA;
uniform sampler2D uFrameB;
uniform int uBlendMode;
uniform float uMix;
uniform vec2 uResolution;
uniform float uTime;
uniform vec4 uAudioBands;
uniform vec4 uAudioState;
uniform float uBloom;
uniform float uMirror;
uniform float uKaleido;
uniform float uBrightness;

const float PI = 3.14159265359;

vec2 applySymmetry(vec2 uv) {
  vec2 p = uv;
  if (uKaleido > 0.5) {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 centered = (p - 0.5) * vec2(aspect, 1.0);
    float r = length(centered);
    float a = r > 0.0001 ? atan(centered.y, centered.x) + uTime * 0.14 : 0.0;
    float sector = PI / 3.0; // 6-fold kaleidoscope
    a = mod(a, sector);
    a = abs(a - sector * 0.5);
    vec2 folded = vec2(cos(a), sin(a)) * r;
    p = folded / vec2(aspect, 1.0) + 0.5;
  }
  if (uMirror > 0.5) {
    // Classic MilkDrop quad-mirror keeping the focal core centered
    p = 0.5 - abs(p - 0.5);
    p = clamp(p * 1.02 + 0.01, 0.002, 0.998);
  }
  return clamp(p, 0.002, 0.998);
}

vec3 sampleFrame(vec2 uv) {
  uv = applySymmetry(uv);
  // Blend endpoints are always the unmodified individual decks.
  if (uMix <= 0.0) return texture(uFrameA, uv).rgb;
  if (uMix >= 1.0) return texture(uFrameB, uv).rgb;
  vec3 colA = texture(uFrameA, uv).rgb;
  vec3 colB = texture(uFrameB, uv).rgb;
  float w = uMix;
  if (uBlendMode == 1 || uBlendMode == 2) {
    // Both decks reach full strength at the midpoint, fading out toward the opposite end.
    vec3 a = colA * min(1.0, 2.0 * (1.0 - w));
    vec3 b = colB * min(1.0, 2.0 * w);
    if (uBlendMode == 1) return a + b;
    // Screen the normalized part and keep the HDR highlights for bloom.
    return a + b - min(a, 1.0) * min(b, 1.0);
  }
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float r = length(p);
  float angle = r > 0.0001 ? atan(p.y, p.x) : 0.0;
  if (uBlendMode >= 3 && uBlendMode <= 5) {
    float split;
    if (uBlendMode == 3) split = r / length(vec2(aspect, 1.0) * 0.5);
    else if (uBlendMode == 4) split = fract(angle / (2.0 * PI) + r * 1.8 - uTime * 0.1);
    else split = 0.5 + 0.5 * sin(angle * 8.0 + r * 4.0 + uTime * 0.6);
    w = 1.0 - smoothstep(w - 0.02, w + 0.02, split);
  }
  return mix(colA, colB, w);
}

vec3 acesToneMap(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec3 base = sampleFrame(vUv);
  vec3 color = base;

  if (uBloom > 0.5) {
    vec2 px = 1.0 / max(uResolution, vec2(1.0));
    vec3 glow = vec3(0.0);
    float r1 = 2.6;
    float r2 = 6.4;
    glow += max(sampleFrame(vUv + vec2( r1, 0.0) * px) - 0.28, 0.0);
    glow += max(sampleFrame(vUv + vec2(-r1, 0.0) * px) - 0.28, 0.0);
    glow += max(sampleFrame(vUv + vec2(0.0,  r1) * px) - 0.28, 0.0);
    glow += max(sampleFrame(vUv + vec2(0.0, -r1) * px) - 0.28, 0.0);
    glow += max(sampleFrame(vUv + vec2( r2,  r2) * px) - 0.34, 0.0) * 0.75;
    glow += max(sampleFrame(vUv + vec2(-r2,  r2) * px) - 0.34, 0.0) * 0.75;
    glow += max(sampleFrame(vUv + vec2( r2, -r2) * px) - 0.34, 0.0) * 0.75;
    glow += max(sampleFrame(vUv + vec2(-r2, -r2) * px) - 0.34, 0.0) * 0.75;
    glow /= 7.0;
    float boost = 0.62 + 0.30 * uAudioState.x + 0.18 * uAudioBands.y;
    color += glow * boost;
  }

  // Subtle dark-room vignette
  vec2 q = vUv - 0.5;
  float vig = 1.0 - dot(q, q) * 0.38;
  color = acesToneMap(color * 1.12) * vig * uBrightness;
  fragColor = vec4(color, 1.0);
}`;

interface ProgramSpec {
  handle: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

const WARP_UNIFORMS = [
  "uPrevTex",
  "uAudioTex",
  "uResolution",
  "uTime",
  "uDt",
  "uPreset",
  "uPointer",
  "uAudioBands",
  "uAudioState",
  "uAudioVisualizer",
] as const;

const DISPLAY_UNIFORMS = [
  "uFrameA",
  "uFrameB",
  "uBlendMode",
  "uMix",
  "uResolution",
  "uTime",
  "uAudioBands",
  "uAudioState",
  "uBloom",
  "uMirror",
  "uKaleido",
  "uBrightness",
] as const;

function compileShader(gl: WebGL2RenderingContext, kind: number, source: string): WebGLShader {
  const shader = gl.createShader(kind);
  if (!shader) throw new Error("WebGL could not allocate a MilkDrop shader.");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  const info = gl.getShaderInfoLog(shader)?.trim() || "Could not compile MilkDrop shader.";
  gl.deleteShader(shader);
  throw new Error(info);
}

function createProgram(
  gl: WebGL2RenderingContext,
  vs: WebGLShader,
  fsSource: string,
  uniformNames: readonly string[],
): ProgramSpec {
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  const handle = gl.createProgram();
  if (!handle) {
    gl.deleteShader(fs);
    throw new Error("WebGL could not allocate a MilkDrop program.");
  }
  gl.attachShader(handle, vs);
  gl.attachShader(handle, fs);
  gl.linkProgram(handle);
  gl.detachShader(handle, fs);
  gl.detachShader(handle, vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(handle)?.trim() || "Could not link MilkDrop program.";
    gl.deleteProgram(handle);
    throw new Error(info);
  }
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  for (const name of uniformNames) {
    uniforms[name] = gl.getUniformLocation(handle, name);
  }
  return { handle, uniforms };
}

function createLinearTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const tex = gl.createTexture();
  if (!tex) throw new Error("WebGL could not allocate a MilkDrop texture.");
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

interface DeckTarget {
  textures: WebGLTexture[];
  framebuffers: WebGLFramebuffer[];
  read: number;
  width: number;
  height: number;
  preset?: MilkdropPresetId;
}

export class MilkdropRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly floatTarget: boolean;
  private warpProgram?: ProgramSpec;
  private displayProgram?: ProgramSpec;
  private vao?: WebGLVertexArrayObject;
  private vbo?: WebGLBuffer;
  private audioTex?: WebGLTexture;
  private deckA?: DeckTarget;
  private deckB?: DeckTarget;
  private time = 0;
  private audioWasLive = false;
  private disposed = false;

  // Dual-deck auto beat-crossfade state
  private autoMix = 0;
  private autoTarget = 1;
  private beatCount = 0;
  private beatCooldown = 0;
  private autoHoldTime = 0;

  // Interactive pointer warp state
  private pointerX = 0.5;
  private pointerY = 0.5;
  private pointerHeld = false;
  private pointerStrength = 0;

  get currentMix() {
    return this.autoMix;
  }

  get isDisposed() {
    return this.disposed;
  }

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    if (!gl) throw new Error("WebGL2 is unavailable for MilkDrop. Enable hardware acceleration or try another browser.");
    this.gl = gl;
    this.floatTarget = Boolean(gl.getExtension("EXT_color_buffer_float")) && Boolean(gl.getExtension("OES_texture_float_linear"));

    let vs: WebGLShader | null = null;
    try {
      vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      this.warpProgram = createProgram(gl, vs, WARP_FRAGMENT_SHADER, WARP_UNIFORMS);
      this.displayProgram = createProgram(gl, vs, DISPLAY_FRAGMENT_SHADER, DISPLAY_UNIFORMS);
      gl.deleteShader(vs);
      vs = null;

      const vao = gl.createVertexArray();
      const vbo = gl.createBuffer();
      if (!vao || !vbo) throw new Error("WebGL could not allocate MilkDrop geometry buffers.");
      this.vao = vao;
      this.vbo = vbo;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);

      this.audioTex = createLinearTexture(gl);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, AUDIO_WIDTH, 2, 0, gl.RED, gl.UNSIGNED_BYTE, null);

      gl.bindTexture(gl.TEXTURE_2D, null);
    } catch (error) {
      if (vs) gl.deleteShader(vs);
      this.dispose();
      throw error;
    }
  }

  nudgePointer(nx: number, ny: number, held: boolean) {
    this.pointerX = Math.max(0, Math.min(1, nx));
    this.pointerY = Math.max(0, Math.min(1, ny));
    this.pointerHeld = held;
    if (held) this.pointerStrength = 1;
  }

  reset() {
    if (this.deckA) this.deckA.preset = undefined;
    if (this.deckB) this.deckB.preset = undefined;
    this.time = 0;
    this.autoMix = 0;
    this.autoTarget = 1;
    this.beatCount = 0;
    this.beatCooldown = 0;
    this.autoHoldTime = 0;
    this.pointerHeld = false;
    this.pointerStrength = 0;
  }

  private createDeck(): DeckTarget {
    const gl = this.gl;
    const deck: DeckTarget = { textures: [], framebuffers: [], read: 0, width: 0, height: 0 };
    gl.activeTexture(gl.TEXTURE0);
    try {
      for (let i = 0; i < 2; i++) {
        const tex = createLinearTexture(gl);
        deck.textures.push(tex);
        const fbo = gl.createFramebuffer();
        if (!fbo) throw new Error("WebGL could not allocate a MilkDrop feedback framebuffer.");
        deck.framebuffers.push(fbo);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      }
      return deck;
    } catch (error) {
      this.deleteDeck(deck);
      throw error;
    }
  }

  private deleteDeck(deck: DeckTarget | undefined) {
    if (!deck) return;
    for (const fbo of deck.framebuffers) this.gl.deleteFramebuffer(fbo);
    for (const tex of deck.textures) this.gl.deleteTexture(tex);
  }

  private drawDeck(deck: DeckTarget, preset: MilkdropPresetId, dt: number, width: number, height: number) {
    const gl = this.gl;
    const resized = width !== deck.width || height !== deck.height;
    if (resized || preset !== deck.preset) {
      const internalFormat = this.floatTarget ? gl.RGBA16F : gl.RGBA8;
      const type = this.floatTarget ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
      gl.activeTexture(gl.TEXTURE0);
      gl.clearColor(0, 0, 0, 1);
      for (let i = 0; i < 2; i++) {
        if (resized) {
          gl.bindTexture(gl.TEXTURE_2D, deck.textures[i]);
          gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, gl.RGBA, type, null);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, deck.framebuffers[i]);
        if (resized && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
          throw new Error("The GPU could not allocate MilkDrop feedback buffers.");
        }
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      deck.width = width;
      deck.height = height;
      deck.preset = preset;
      deck.read = 0;
    } else if (dt <= 0) {
      return;
    }

    const write = 1 - deck.read;
    gl.bindFramebuffer(gl.FRAMEBUFFER, deck.framebuffers[write]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, deck.textures[deck.read]);
    const wu = this.warpProgram!.uniforms;
    gl.uniform1i(wu.uPreset, PRESET_INDEX[preset]);
    gl.uniform1f(wu.uDt, dt > 0 ? dt : 1 / 60);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    deck.read = write;
  }

  draw(dt: number, size: number, input: AudioInput, signal: Signal, options: MilkdropOptions) {
    const gl = this.gl;
    if (this.disposed || gl.isContextLost() || !this.warpProgram || !this.displayProgram || !this.vao) return;
    const cssW = this.canvas.clientWidth;
    const cssH = this.canvas.clientHeight;
    if (!cssW || !cssH) return;

    const ratio = Math.min(devicePixelRatio || 1, 1.5, size / Math.max(cssW, cssH));
    const width = Math.max(1, Math.round(cssW * ratio));
    const height = Math.max(1, Math.round(cssH * ratio));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;

    const deckA = this.deckA ??= this.createDeck();
    const presetB = options.deckB;
    if (presetB === "off") {
      this.deleteDeck(this.deckB);
      this.deckB = undefined;
    } else {
      this.deckB ??= this.createDeck();
    }

    // Update audio texture when live or transitioning to silent
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.audioTex!);
    if (input.hasTexture || this.audioWasLive) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, AUDIO_WIDTH, 2, gl.RED, gl.UNSIGNED_BYTE, input.pixels);
      this.audioWasLive = input.hasTexture;
    }

    // Update dual-deck crossfade (manual or beat-synced auto)
    let mix = Math.max(0, Math.min(1, options.crossfade));
    if (this.deckB && options.autoCrossfade) {
      if (dt > 0) {
        this.beatCooldown = Math.max(0, this.beatCooldown - dt);
        this.autoHoldTime += dt;
        const beatHit = signal.active > 0 && signal.beat > 0.72 && this.beatCooldown <= 0;
        if (beatHit) {
          this.beatCooldown = 0.22;
          this.beatCount++;
          if (this.beatCount >= 8) {
            this.beatCount = 0;
            this.autoHoldTime = 0;
            this.autoTarget = this.autoTarget > 0.5 ? 0 : 1;
          }
        } else if (this.autoHoldTime >= 6.5) {
          this.autoHoldTime = 0;
          this.beatCount = 0;
          this.autoTarget = this.autoTarget > 0.5 ? 0 : 1;
        }
        const glideSpeed = 0.42 + signal.beat * 0.9 + signal.energy * 0.45;
        const delta = this.autoTarget - this.autoMix;
        this.autoMix += delta * Math.min(1, dt * glideSpeed);
        if (Math.abs(this.autoTarget - this.autoMix) < 0.004) this.autoMix = this.autoTarget;
      }
      mix = this.autoMix;
    } else {
      this.autoMix = mix;
      this.autoTarget = mix >= 0.5 ? 0 : 1;
    }

    if (dt > 0) {
      this.time += dt;
      if (!this.pointerHeld && this.pointerStrength > 0) {
        this.pointerStrength = Math.max(0, this.pointerStrength - dt * 2.2);
      }
    }

    gl.bindVertexArray(this.vao);
    gl.viewport(0, 0, width, height);

    // Each deck feeds back only its own image. Blend controls never change its trails.
    gl.useProgram(this.warpProgram.handle);
    const wu = this.warpProgram.uniforms;
    gl.uniform1i(wu.uPrevTex, 0);
    gl.uniform1i(wu.uAudioTex, 1);
    gl.uniform2f(wu.uResolution, width, height);
    gl.uniform1f(wu.uTime, this.time);
    gl.uniform4f(wu.uPointer, this.pointerX, this.pointerY, this.pointerHeld ? 1 : 0, this.pointerStrength);
    gl.uniform4f(wu.uAudioBands, signal.level, signal.bass, signal.mid, signal.treble);
    gl.uniform4f(wu.uAudioState, signal.beat, signal.active, 0, 0);
    gl.uniform4f(wu.uAudioVisualizer, signal.impact, signal.energy, signal.drive, signal.brightness);
    this.drawDeck(deckA, options.deckA, dt, width, height);
    const deckB = this.deckB;
    if (deckB && presetB !== "off") this.drawDeck(deckB, presetB, dt, width, height);

    if (options.blend === "beat-crossfade") {
      // Add a short push toward B on each beat without changing either endpoint.
      mix += 0.45 * signal.beat * (1 - Math.abs(2 * mix - 1));
    }
    const du = this.displayProgram.uniforms;
    const frameA = deckA.textures[deckA.read];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(this.displayProgram.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, frameA);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, deckB ? deckB.textures[deckB.read] : frameA);
    gl.uniform1i(du.uFrameA, 0);
    gl.uniform1i(du.uFrameB, 2);
    gl.uniform1i(du.uBlendMode, milkdropBlendModes.findIndex(([id]) => id === options.blend));
    gl.uniform1f(du.uMix, deckB ? mix : 0);
    gl.uniform2f(du.uResolution, width, height);
    gl.uniform1f(du.uTime, this.time);
    gl.uniform4f(du.uAudioBands, signal.level, signal.bass, signal.mid, signal.treble);
    gl.uniform4f(du.uAudioState, signal.beat, signal.active, 0, 0);
    gl.uniform1f(du.uBloom, options.bloom ? 1 : 0);
    gl.uniform1f(du.uMirror, options.mirror ? 1 : 0);
    gl.uniform1f(du.uKaleido, options.kaleido ? 1 : 0);
    gl.uniform1f(du.uBrightness, options.brightness);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    const gl = this.gl;
    if (!gl.isContextLost()) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.useProgram(null);
      this.deleteDeck(this.deckA);
      this.deleteDeck(this.deckB);
      if (this.audioTex) gl.deleteTexture(this.audioTex);
      if (this.vbo) gl.deleteBuffer(this.vbo);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.warpProgram) gl.deleteProgram(this.warpProgram.handle);
      if (this.displayProgram) gl.deleteProgram(this.displayProgram.handle);
    }
    this.deckA = this.deckB = undefined;
    this.audioTex = undefined;
    this.vbo = this.vao = undefined;
    this.warpProgram = this.displayProgram = undefined;
  }
}
