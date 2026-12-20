type AudioContextCtor = typeof AudioContext;

export type GrooveId =
  | "bouncy-dark"
  | "quirky-shuffle"
  | "warehouse-dub"
  | "gospel-future"
  | "sunday-bounce"
  | "polyrhythm-weirdo";

export interface GospelChordEvent {
  bar: number;
  step: number;
  semi: number;
  voicing: number[];
  dur: number;
  vel: number;
  wobble?: number;
}

export interface SparkleArpEvent {
  bar: number;
  step: number;
  notes: number[];
  vel: number;
  stepMs?: number;
}

export interface FormantChopEvent {
  bar: number;
  step: number;
  semi: number;
  vel: number;
  dur: number;
  vowel: "oo-ah" | "eh-ee" | "oh-uh";
  scoop?: number;
}

export interface OrganSwellEvent {
  bar: number;
  step: number;
  semi: number;
  voicing: number[];
  dur: number;
  vel: number;
}

export interface PolymetricLine {
  length: number;
  hits: Array<{ pos: number; semi: number; vel: number; bend: number; ratio: number }>;
}

export interface GroovePreset {
  id: GrooveId;
  name: string;
  mood: "dark" | "bright";
  bpm: number;
  rootHz: number;
  swing: number;
  rumbleLevel: number;
  dubFeedback: number;
  scale: number[];
  barBassRoots?: number[];
  kick: number[];
  toms: Array<{ step: number; semi: number; vel: number; bend?: "up" | "down" }>;
  bass: Array<{ step: number; semi: number; vel: number; dur: number; slide?: number; accent?: boolean }>;
  claps: number[];
  hats: number[];
  openHats: number[];
  foley: Array<{ step: number; freq: number; vel: number; flam?: boolean }>;
  quirkA: Array<{ step: number; semi: number; vel: number; ratio: number; bend: number }>;
  quirkB: Array<{ step: number; semi: number; vel: number; ratio: number; bend: number }>;
  dubStabs: Array<{ bar: number; step: number; semi: number; vel: number; bright: number }>;
  gospelChords?: GospelChordEvent[];
  sparkleArps?: SparkleArpEvent[];
  formantChops?: FormantChopEvent[];
  organSwells?: OrganSwellEvent[];
  polymetric?: PolymetricLine;
}

export const GROOVE_PRESETS: GroovePreset[] = [
  {
    id: "polyrhythm-weirdo",
    name: "Polyrhythm Weirdo",
    mood: "dark",
    bpm: 125,
    rootHz: 55.0, // A1 / C# Phrygian punch — super crisp modular club pocket
    swing: 0.17, // ~58.5% Stimming × Ardalan rubber groove
    rumbleLevel: 0.32,
    dubFeedback: 0.38,
    scale: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 19],
    // Solid dark 4x4 anchor so the 5-against-16 & 7-against-16 weirdness floats cleanly!
    kick: [
      1, 0, 0, 0, 0.96, 0, 0, 0, 0.98, 0, 0, 0, 0.94, 0, 0, 0,
      1, 0, 0, 0, 0.96, 0, 0, 0.48, 0.98, 0, 0, 0, 0.94, 0, 0.62, 0,
    ],
    toms: [
      { step: 3, semi: 7, vel: 0.72, bend: "up" },
      { step: 7, semi: 12, vel: 0.64, bend: "down" },
      { step: 10, semi: 15, vel: 0.78, bend: "up" },
      { step: 14, semi: 5, vel: 0.84, bend: "down" },
    ],
    // Acid-squelch syncopated sub with big rubber slides
    bass: [
      { step: 2, semi: 0, vel: 0.92, dur: 0.15, accent: true },
      { step: 5, semi: 1, vel: 0.8, dur: 0.13, slide: -1, accent: true },
      { step: 7, semi: 12, vel: 0.74, dur: 0.11, slide: 2 },
      { step: 10, semi: 0, vel: 0.9, dur: 0.17, accent: true },
      { step: 13, semi: 8, vel: 0.76, dur: 0.13, slide: -2 },
      { step: 15, semi: 1, vel: 0.68, dur: 0.12, slide: 1 },
    ],
    claps: [0, 0, 0, 0, 0.86, 0, 0, 0.3, 0, 0, 0, 0, 0.92, 0, 0.28, 0],
    hats: [0.36, 0.24, 0.2, 0.58, 0.38, 0.28, 0.22, 0.66, 0.4, 0.26, 0.2, 0.6, 0.38, 0.34, 0.24, 0.72],
    openHats: [0, 0, 0.76, 0, 0, 0, 0.84, 0, 0, 0, 0.78, 0, 0, 0, 0.86, 0],
    // Quirky handmade wooden/bottle Stimming percussion
    foley: [
      { step: 1, freq: 1180, vel: 0.68, flam: true },
      { step: 4, freq: 2920, vel: 0.56 },
      { step: 6, freq: 1640, vel: 0.64 },
      { step: 9, freq: 3560, vel: 0.62, flam: true },
      { step: 11, freq: 1340, vel: 0.7 },
      { step: 14, freq: 2480, vel: 0.6 },
    ],
    quirkA: [
      { step: 6, semi: 24, vel: 0.7, ratio: 2.5, bend: -4 },
      { step: 14, semi: 25, vel: 0.76, ratio: 1.5, bend: 5 },
    ],
    quirkB: [
      { step: 3, semi: 31, vel: 0.74, ratio: 2.0, bend: -5 },
      { step: 11, semi: 24, vel: 0.78, ratio: 2.5, bend: 4 },
    ],
    dubStabs: [
      { bar: 0, step: 10, semi: 0, vel: 0.82, bright: 1.04 },
      { bar: 2, step: 6, semi: 1, vel: 0.76, bright: 0.94 },
    ],
    formantChops: [
      { bar: 0, step: 15, semi: 12, vel: 0.76, dur: 0.14, vowel: "oh-uh", scoop: -3 },
      { bar: 2, step: 11, semi: 13, vel: 0.8, dur: 0.16, vowel: "oo-ah", scoop: 3 },
      { bar: 3, step: 14, semi: 19, vel: 0.78, dur: 0.18, vowel: "oh-uh", scoop: -4 },
    ],
    // True 7-step polymetric modular marimba/FM phase-shifter over the 16-step beat!
    polymetric: {
      length: 7,
      hits: [
        { pos: 0, semi: 19, vel: 0.82, bend: 3, ratio: 2.0 },
        { pos: 2, semi: 24, vel: 0.72, bend: -2, ratio: 1.5 },
        { pos: 4, semi: 25, vel: 0.78, bend: 5, ratio: 2.5 },
        { pos: 5, semi: 22, vel: 0.64, bend: -3, ratio: 2.0 },
      ],
    },
  },
  {
    id: "bouncy-dark",
    name: "Bouncy Dark",
    mood: "dark",
    bpm: 124,
    rootHz: 46.25, // F#1 — deep dark club sub
    swing: 0.16, // ~58% 16th-note swing
    rumbleLevel: 0.34,
    dubFeedback: 0.36,
    scale: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 19],
    // Grounded dark 4x4 with a cheeky bar-2 pickup bounce
    kick: [
      1, 0, 0, 0, 0.94, 0, 0, 0, 0.98, 0, 0, 0, 0.92, 0, 0, 0,
      1, 0, 0, 0, 0.94, 0, 0, 0, 0.98, 0, 0, 0, 0.92, 0, 0.56, 0,
    ],
    // Super bouncy Kaz/Ardalan syncopated rubber toms answering the kick
    toms: [
      { step: 3, semi: 12, vel: 0.62, bend: "up" },
      { step: 6, semi: 7, vel: 0.78, bend: "down" },
      { step: 10, semi: 14, vel: 0.54, bend: "up" },
      { step: 14, semi: 5, vel: 0.84, bend: "down" },
      { step: 15, semi: 12, vel: 0.46, bend: "up" },
    ],
    // Elastic off-beat Phrygian bassline (leaves beat 1 open for the heavy kick)
    bass: [
      { step: 2, semi: 0, vel: 0.92, dur: 0.18, accent: true },
      { step: 3, semi: 0, vel: 0.55, dur: 0.11 },
      { step: 6, semi: 1, vel: 0.86, dur: 0.19, slide: -1, accent: true },
      { step: 10, semi: 0, vel: 0.84, dur: 0.16 },
      { step: 11, semi: 12, vel: 0.68, dur: 0.12, slide: 2 },
      { step: 14, semi: 10, vel: 0.9, dur: 0.2, slide: -2, accent: true },
    ],
    claps: [0, 0, 0, 0, 0.88, 0, 0, 0.24, 0, 0, 0, 0, 0.94, 0, 0, 0.28],
    hats: [0.35, 0.24, 0.18, 0.54, 0.36, 0.28, 0.2, 0.62, 0.38, 0.25, 0.18, 0.58, 0.36, 0.3, 0.22, 0.68],
    openHats: [0, 0, 0.78, 0, 0, 0, 0.84, 0, 0, 0, 0.76, 0, 0, 0, 0.88, 0],
    // Stimming-style organic wooden/ceramic foley micro-pocket
    foley: [
      { step: 1, freq: 1420, vel: 0.55 },
      { step: 5, freq: 2680, vel: 0.48 },
      { step: 7, freq: 1120, vel: 0.68, flam: true },
      { step: 11, freq: 3250, vel: 0.52 },
      { step: 13, freq: 1860, vel: 0.62 },
    ],
    // Mischievous Ardalan/Stimming FM talking bloops
    quirkA: [
      { step: 3, semi: 24, vel: 0.76, ratio: 2.0, bend: 3 },
      { step: 7, semi: 25, vel: 0.66, ratio: 2.5, bend: -2 },
      { step: 13, semi: 31, vel: 0.72, ratio: 1.5, bend: 4 },
    ],
    quirkB: [
      { step: 2, semi: 22, vel: 0.62, ratio: 2.0, bend: -3 },
      { step: 9, semi: 24, vel: 0.82, ratio: 2.5, bend: 5 },
      { step: 11, semi: 25, vel: 0.58, ratio: 1.5, bend: -4 },
      { step: 15, semi: 19, vel: 0.74, ratio: 2.0, bend: 2 },
    ],
    dubStabs: [
      { bar: 0, step: 6, semi: 0, vel: 0.86, bright: 1.0 },
      { bar: 2, step: 14, semi: 1, vel: 0.74, bright: 0.82 },
    ],
  },
  {
    id: "quirky-shuffle",
    name: "Quirky Shuffle",
    mood: "dark",
    bpm: 126,
    rootHz: 49.0, // G1 — springy bouncy tech-house pocket
    swing: 0.19, // ~59.5% extra bouncy swing
    rumbleLevel: 0.22,
    dubFeedback: 0.3,
    scale: [0, 2, 3, 5, 7, 10, 12, 14, 15, 19],
    // Bouncy broken-4x4 with cheeky skip-steps
    kick: [
      1, 0, 0, 0, 0.92, 0, 0, 0, 0.96, 0, 0, 0.52, 0.88, 0, 0, 0,
      1, 0, 0, 0.44, 0.9, 0, 0, 0, 0, 0, 0.84, 0, 0.94, 0, 0.64, 0,
    ],
    toms: [
      { step: 2, semi: 10, vel: 0.74, bend: "up" },
      { step: 5, semi: 7, vel: 0.64, bend: "down" },
      { step: 7, semi: 15, vel: 0.78, bend: "up" },
      { step: 10, semi: 12, vel: 0.86, bend: "down" },
      { step: 13, semi: 5, vel: 0.62, bend: "down" },
      { step: 15, semi: 14, vel: 0.72, bend: "up" },
    ],
    bass: [
      { step: 2, semi: 0, vel: 0.94, dur: 0.14, accent: true },
      { step: 5, semi: 3, vel: 0.76, dur: 0.13, slide: -2 },
      { step: 6, semi: 0, vel: 0.64, dur: 0.12 },
      { step: 9, semi: 7, vel: 0.84, dur: 0.15, slide: 2, accent: true },
      { step: 11, semi: 12, vel: 0.88, dur: 0.12, accent: true },
      { step: 14, semi: 10, vel: 0.82, dur: 0.16, slide: -2 },
      { step: 15, semi: 0, vel: 0.58, dur: 0.11 },
    ],
    claps: [0, 0, 0, 0, 0.92, 0, 0, 0.34, 0, 0, 0, 0, 0.96, 0, 0.3, 0],
    hats: [0.42, 0.28, 0.22, 0.66, 0.38, 0.32, 0.24, 0.72, 0.44, 0.3, 0.24, 0.64, 0.4, 0.36, 0.26, 0.76],
    openHats: [0, 0, 0.82, 0, 0, 0, 0.74, 0, 0, 0, 0.88, 0, 0, 0, 0.82, 0],
    foley: [
      { step: 1, freq: 2150, vel: 0.66 },
      { step: 3, freq: 1240, vel: 0.58, flam: true },
      { step: 6, freq: 3420, vel: 0.54 },
      { step: 9, freq: 1640, vel: 0.7 },
      { step: 12, freq: 2920, vel: 0.52 },
      { step: 14, freq: 1080, vel: 0.64, flam: true },
    ],
    quirkA: [
      { step: 1, semi: 24, vel: 0.74, ratio: 2.5, bend: 5 },
      { step: 6, semi: 27, vel: 0.82, ratio: 2.0, bend: -3 },
      { step: 11, semi: 31, vel: 0.76, ratio: 1.5, bend: 4 },
      { step: 14, semi: 22, vel: 0.68, ratio: 2.0, bend: -4 },
    ],
    quirkB: [
      { step: 3, semi: 29, vel: 0.78, ratio: 2.0, bend: -5 },
      { step: 8, semi: 24, vel: 0.72, ratio: 2.5, bend: 3 },
      { step: 10, semi: 27, vel: 0.84, ratio: 1.5, bend: 6 },
      { step: 15, semi: 34, vel: 0.66, ratio: 2.5, bend: -3 },
    ],
    dubStabs: [
      { bar: 0, step: 10, semi: 0, vel: 0.72, bright: 1.1 },
      { bar: 1, step: 14, semi: 3, vel: 0.64, bright: 0.95 },
      { bar: 3, step: 6, semi: -2, vel: 0.78, bright: 1.05 },
    ],
    formantChops: [
      { bar: 1, step: 7, semi: 12, vel: 0.72, dur: 0.14, vowel: "oh-uh", scoop: -3 },
      { bar: 3, step: 11, semi: 15, vel: 0.78, dur: 0.16, vowel: "oo-ah", scoop: 2 },
    ],
  },
  {
    id: "warehouse-dub",
    name: "Warehouse Dub",
    mood: "dark",
    bpm: 121,
    rootHz: 43.65, // F1 — heavy dark subterranean techno
    swing: 0.13, // ~56.5% tight hypnotic swing
    rumbleLevel: 0.48,
    dubFeedback: 0.44,
    scale: [0, 1, 3, 5, 7, 8, 10, 12, 13, 19],
    // Driving dark warehouse 4x4
    kick: [
      1, 0, 0, 0, 0.98, 0, 0, 0, 1, 0, 0, 0, 0.96, 0, 0, 0,
      1, 0, 0, 0, 0.98, 0, 0, 0, 1, 0, 0, 0, 0.96, 0, 0, 0.42,
    ],
    toms: [
      { step: 6, semi: 7, vel: 0.66, bend: "down" },
      { step: 11, semi: 12, vel: 0.56, bend: "up" },
      { step: 14, semi: 5, vel: 0.76, bend: "down" },
    ],
    // Hypnotic rolling acid-tinged Phrygian sub
    bass: [
      { step: 2, semi: 0, vel: 0.9, dur: 0.22, accent: true },
      { step: 7, semi: 1, vel: 0.76, dur: 0.16, slide: -1 },
      { step: 10, semi: 0, vel: 0.94, dur: 0.24, accent: true },
      { step: 14, semi: 8, vel: 0.72, dur: 0.18, slide: -1 },
      { step: 15, semi: 1, vel: 0.62, dur: 0.14 },
    ],
    claps: [0, 0, 0, 0, 0.74, 0, 0, 0, 0, 0, 0, 0, 0.84, 0, 0, 0.22],
    hats: [0.3, 0.2, 0.16, 0.48, 0.32, 0.24, 0.18, 0.54, 0.32, 0.22, 0.16, 0.5, 0.34, 0.26, 0.2, 0.58],
    openHats: [0, 0, 0.7, 0, 0, 0, 0.76, 0, 0, 0, 0.72, 0, 0, 0, 0.8, 0],
    // Eccentric 5-step-ish metallic/woody Stimming polyrhythm
    foley: [
      { step: 0, freq: 920, vel: 0.48 },
      { step: 3, freq: 2480, vel: 0.62 },
      { step: 5, freq: 1380, vel: 0.56 },
      { step: 10, freq: 3680, vel: 0.6, flam: true },
      { step: 13, freq: 1620, vel: 0.52 },
    ],
    quirkA: [
      { step: 5, semi: 25, vel: 0.66, ratio: 2.0, bend: -2 },
      { step: 11, semi: 24, vel: 0.74, ratio: 1.5, bend: 3 },
    ],
    quirkB: [
      { step: 3, semi: 31, vel: 0.62, ratio: 2.5, bend: -4 },
      { step: 9, semi: 25, vel: 0.72, ratio: 2.0, bend: 2 },
      { step: 14, semi: 24, vel: 0.64, ratio: 1.5, bend: -2 },
    ],
    dubStabs: [
      { bar: 0, step: 3, semi: 0, vel: 0.92, bright: 0.92 },
      { bar: 2, step: 10, semi: 1, vel: 0.84, bright: 0.78 },
    ],
  },
  {
    id: "gospel-future",
    name: "Gospel Future",
    mood: "bright",
    bpm: 128,
    rootHz: 43.65, // F1 — bright optimistic F Major (IV Bb1 58Hz, iii A1 55Hz, vi D2 73Hz, V C2 65Hz)
    swing: 0.165, // ~58.2% bubbly Lido / Wave Racer bounce
    rumbleLevel: 0.12,
    dubFeedback: 0.34,
    scale: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
    barBassRoots: [5, 4, 9, 7], // Bb -> A -> D -> C progression
    // Bouncy future-bass-meets-house syncopated kick pocket
    kick: [
      1, 0, 0, 0.72, 0, 0, 0.88, 0, 0, 0, 0.94, 0, 0.78, 0, 0, 0,
      1, 0, 0, 0.68, 0, 0, 0.92, 0, 0, 0.56, 0.94, 0, 0, 0, 0.74, 0,
    ],
    // Cheeky upward-bent rubber toms weaving between the future-bass kicks
    toms: [
      { step: 2, semi: 14, vel: 0.64, bend: "up" },
      { step: 5, semi: 9, vel: 0.68, bend: "down" },
      { step: 8, semi: 12, vel: 0.56, bend: "up" },
      { step: 13, semi: 16, vel: 0.74, bend: "up" },
      { step: 15, semi: 12, vel: 0.62, bend: "down" },
    ],
    // Elastic gospel-walkup bassline (transposes per bar via barBassRoots)
    bass: [
      { step: 0, semi: 0, vel: 0.88, dur: 0.24, accent: true },
      { step: 3, semi: 0, vel: 0.72, dur: 0.14, slide: -2 },
      { step: 6, semi: 12, vel: 0.82, dur: 0.16, accent: true },
      { step: 10, semi: 0, vel: 0.92, dur: 0.2, accent: true },
      { step: 11, semi: 7, vel: 0.66, dur: 0.12, slide: 2 },
      { step: 14, semi: 12, vel: 0.78, dur: 0.15, slide: -2 },
    ],
    claps: [0, 0, 0, 0, 0.96, 0, 0, 0.36, 0, 0, 0, 0, 0.98, 0, 0.32, 0.42],
    hats: [0.42, 0.3, 0.24, 0.62, 0.44, 0.34, 0.26, 0.68, 0.46, 0.3, 0.24, 0.64, 0.44, 0.38, 0.28, 0.74],
    openHats: [0, 0, 0.84, 0, 0, 0, 0.78, 0, 0, 0, 0.86, 0, 0, 0, 0.88, 0],
    // Bright glassy/woody Stimming foley sparkle
    foley: [
      { step: 1, freq: 2450, vel: 0.6 },
      { step: 5, freq: 3680, vel: 0.56 },
      { step: 8, freq: 1840, vel: 0.62, flam: true },
      { step: 11, freq: 4120, vel: 0.52 },
      { step: 14, freq: 2780, vel: 0.66, flam: true },
    ],
    // Sunny F-major pentatonic Wave Racer / Ardalan bouncy FM bloops
    quirkA: [
      { step: 2, semi: 24, vel: 0.76, ratio: 2.0, bend: 4 },
      { step: 7, semi: 28, vel: 0.72, ratio: 1.5, bend: 2 },
      { step: 13, semi: 31, vel: 0.8, ratio: 2.0, bend: 5 },
    ],
    quirkB: [
      { step: 1, semi: 29, vel: 0.7, ratio: 2.0, bend: 3 },
      { step: 5, semi: 33, vel: 0.78, ratio: 1.5, bend: -2 },
      { step: 10, semi: 28, vel: 0.74, ratio: 2.0, bend: 5 },
      { step: 15, semi: 36, vel: 0.82, ratio: 1.5, bend: 2 },
    ],
    dubStabs: [],
    // Soulful 4-bar Gospel progression: BbMaj9 -> C9sus4 push -> Am9 -> Dm9 -> Gm9 push -> C9sus4 -> C13
    gospelChords: [
      { bar: 0, step: 0, semi: 5, voicing: [0, 4, 7, 11, 14], dur: 1.25, vel: 0.92, wobble: 1 },
      { bar: 0, step: 14, semi: 7, voicing: [0, 5, 7, 10, 14], dur: 0.34, vel: 0.78, wobble: 0 },
      { bar: 1, step: 2, semi: 4, voicing: [0, 3, 7, 10, 14], dur: 1.05, vel: 0.88, wobble: 1 },
      { bar: 2, step: 0, semi: 9, voicing: [0, 3, 7, 10, 14], dur: 1.25, vel: 0.94, wobble: 1 },
      { bar: 2, step: 14, semi: 2, voicing: [0, 3, 7, 10, 14], dur: 0.36, vel: 0.8, wobble: 0 },
      { bar: 3, step: 2, semi: 7, voicing: [0, 5, 7, 10, 14], dur: 0.68, vel: 0.88, wobble: 1 },
      { bar: 3, step: 10, semi: 7, voicing: [0, 4, 7, 10, 14], dur: 0.56, vel: 0.96, wobble: 0 },
    ],
    // Lido / Wave Racer shimmering chime cascades
    sparkleArps: [
      { bar: 0, step: 10, notes: [12, 16, 19, 24], vel: 0.76, stepMs: 36 },
      { bar: 1, step: 12, notes: [24, 21, 19, 16], vel: 0.72, stepMs: 38 },
      { bar: 2, step: 10, notes: [17, 21, 24, 28], vel: 0.8, stepMs: 34 },
      { bar: 3, step: 12, notes: [24, 23, 19, 24], vel: 0.86, stepMs: 32 },
    ],
    // Soulful pitched future-bass vocal chops
    formantChops: [
      { bar: 0, step: 6, semi: 24, vel: 0.72, dur: 0.2, vowel: "oo-ah", scoop: -3 },
      { bar: 1, step: 10, semi: 28, vel: 0.76, dur: 0.22, vowel: "eh-ee", scoop: -2 },
      { bar: 2, step: 6, semi: 26, vel: 0.74, dur: 0.2, vowel: "oo-ah", scoop: 2 },
      { bar: 3, step: 14, semi: 31, vel: 0.82, dur: 0.24, vowel: "eh-ee", scoop: -4 },
    ],
  },
  {
    id: "sunday-bounce",
    name: "Sunday Bounce",
    mood: "bright",
    bpm: 132,
    rootHz: 38.89, // Eb1 — radiant Gospel Eb Major (IV Ab1 52Hz, iii G1 49Hz, ii F1 44Hz, V Bb1 58Hz)
    swing: 0.18, // ~59% joyous Kaz / Jersey-club bounce
    rumbleLevel: 0.1,
    dubFeedback: 0.32,
    scale: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
    barBassRoots: [5, 4, 2, 7], // Ab -> G -> F -> Bb sunlit gospel walk
    // Signature bouncy 5-hit club bounce ("dum - dum - dum - da - dum!")
    kick: [
      1, 0, 0, 0, 0.94, 0, 0, 0, 0.96, 0, 0, 0.82, 0, 0, 0.86, 0,
      1, 0, 0, 0, 0.94, 0, 0, 0.62, 0, 0, 0.92, 0, 0.76, 0, 0.84, 0,
    ],
    toms: [
      { step: 2, semi: 17, vel: 0.7, bend: "up" },
      { step: 6, semi: 12, vel: 0.76, bend: "up" },
      { step: 10, semi: 19, vel: 0.68, bend: "down" },
      { step: 13, semi: 16, vel: 0.82, bend: "up" },
      { step: 15, semi: 21, vel: 0.74, bend: "up" },
    ],
    bass: [
      { step: 0, semi: 0, vel: 0.92, dur: 0.2, accent: true },
      { step: 4, semi: 0, vel: 0.78, dur: 0.14 },
      { step: 6, semi: 12, vel: 0.84, dur: 0.14, slide: -2, accent: true },
      { step: 8, semi: 0, vel: 0.86, dur: 0.16 },
      { step: 11, semi: 7, vel: 0.8, dur: 0.13, slide: 2 },
      { step: 14, semi: 12, vel: 0.88, dur: 0.16, accent: true },
    ],
    claps: [0, 0, 0, 0, 0.98, 0, 0, 0.34, 0, 0, 0, 0, 0.98, 0, 0.4, 0.48],
    hats: [0.44, 0.32, 0.24, 0.64, 0.46, 0.36, 0.28, 0.72, 0.48, 0.32, 0.26, 0.68, 0.46, 0.4, 0.3, 0.78],
    openHats: [0, 0, 0.84, 0, 0, 0, 0.8, 0, 0, 0, 0.88, 0, 0, 0, 0.86, 0],
    foley: [
      { step: 1, freq: 2650, vel: 0.62 },
      { step: 3, freq: 1920, vel: 0.58, flam: true },
      { step: 7, freq: 3820, vel: 0.56 },
      { step: 10, freq: 2240, vel: 0.64 },
      { step: 15, freq: 3340, vel: 0.68, flam: true },
    ],
    quirkA: [
      { step: 3, semi: 28, vel: 0.76, ratio: 2.0, bend: 4 },
      { step: 9, semi: 31, vel: 0.78, ratio: 1.5, bend: 3 },
      { step: 14, semi: 36, vel: 0.8, ratio: 2.0, bend: -2 },
    ],
    quirkB: [
      { step: 2, semi: 33, vel: 0.72, ratio: 1.5, bend: 2 },
      { step: 6, semi: 36, vel: 0.82, ratio: 2.0, bend: 5 },
      { step: 11, semi: 31, vel: 0.76, ratio: 1.5, bend: -3 },
    ],
    dubStabs: [],
    // Leslie Hammond drawbar organ gospel swells!
    organSwells: [
      { bar: 0, step: 0, semi: 5, voicing: [0, 4, 7, 11], dur: 1.15, vel: 0.9 },
      { bar: 1, step: 0, semi: 4, voicing: [0, 3, 7, 10], dur: 1.05, vel: 0.84 },
      { bar: 2, step: 0, semi: 2, voicing: [0, 3, 7, 10], dur: 1.15, vel: 0.88 },
      { bar: 3, step: 0, semi: 7, voicing: [0, 5, 7, 10], dur: 0.62, vel: 0.9 },
      { bar: 3, step: 8, semi: 7, voicing: [0, 4, 7, 10], dur: 0.66, vel: 0.96 },
    ],
    // Bright Lido stabs answering the organ on syncopated pushes
    gospelChords: [
      { bar: 0, step: 11, semi: 5, voicing: [0, 4, 7, 11, 14], dur: 0.36, vel: 0.86, wobble: 0 },
      { bar: 1, step: 14, semi: 2, voicing: [0, 3, 7, 10, 14], dur: 0.34, vel: 0.82, wobble: 0 },
      { bar: 2, step: 11, semi: 7, voicing: [0, 5, 7, 10, 14], dur: 0.38, vel: 0.88, wobble: 0 },
      { bar: 3, step: 14, semi: 0, voicing: [0, 4, 7, 11, 14], dur: 0.42, vel: 0.96, wobble: 0 },
    ],
    sparkleArps: [
      { bar: 0, step: 12, notes: [16, 19, 23, 28], vel: 0.82, stepMs: 32 },
      { bar: 2, step: 12, notes: [19, 21, 24, 28], vel: 0.84, stepMs: 32 },
      { bar: 3, step: 13, notes: [24, 26, 28, 31], vel: 0.9, stepMs: 28 },
    ],
    // Joyful Lido / Wave Racer pitched vocal chop call-and-response
    formantChops: [
      { bar: 0, step: 6, semi: 28, vel: 0.82, dur: 0.19, vowel: "oo-ah", scoop: -3 },
      { bar: 0, step: 14, semi: 31, vel: 0.76, dur: 0.16, vowel: "eh-ee", scoop: -2 },
      { bar: 1, step: 6, semi: 26, vel: 0.8, dur: 0.21, vowel: "eh-ee", scoop: 2 },
      { bar: 2, step: 6, semi: 29, vel: 0.84, dur: 0.2, vowel: "oo-ah", scoop: -3 },
      { bar: 3, step: 11, semi: 33, vel: 0.86, dur: 0.24, vowel: "eh-ee", scoop: -4 },
    ],
  },
];

export type GenerativeMusic = {
  stream: MediaStream;
  resume: () => Promise<void>;
  tryAutoResume: (timeoutMs?: number) => Promise<boolean>;
  isRunning: () => boolean;
  mute: () => void;
  stop: () => void;
  nextGroove: () => GroovePreset;
  setGroove: (id: GrooveId | string) => GroovePreset;
  getGroove: () => GroovePreset;
  playGesture: (nx: number, ny: number) => void;
  triggerFill: () => void;
};

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

const midiRatio = (semitones: number) => Math.pow(2, semitones / 12);

const createNoiseBuffer = (audioContext: AudioContext, seconds: number, decay: number) => {
  const length = Math.max(1, Math.floor(audioContext.sampleRate * seconds));
  const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
  }
  return buffer;
};

const createDarkRoomImpulse = (audioContext: AudioContext, seconds = 0.85, decay = 2.8) => {
  const length = Math.max(1, Math.floor(audioContext.sampleRate * seconds));
  const buffer = audioContext.createBuffer(2, length, audioContext.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      // Darken the tail over time with a 1-pole lowpass so the warehouse room stays moody
      const coeff = 0.14 + 0.24 * (1 - i / length);
      const raw = (Math.random() * 2 - 1) * env;
      lp += coeff * (raw - lp);
      data[i] = lp * (ch === 0 ? 1 : 0.96);
    }
  }
  return buffer;
};

const createSaturationCurve = (drive: number) => {
  const samples = 2048;
  const curve = new Float32Array(samples);
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
};

export const createGenerativeMusic = (): GenerativeMusic => {
  const AudioContextConstructor = (window.AudioContext || window.webkitAudioContext) as AudioContextCtor | undefined;
  if (!AudioContextConstructor) throw new Error("Web Audio is not available.");

  const audioContext = new AudioContextConstructor();
  const destination = audioContext.createMediaStreamDestination();

  // --- Master & Bus Topology ---
  const master = audioContext.createGain();
  master.gain.value = 0;

  const limiter = audioContext.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 6;
  limiter.ratio.value = 16;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.08;

  const glueComp = audioContext.createDynamicsCompressor();
  glueComp.threshold.value = -16;
  glueComp.knee.value = 10;
  glueComp.ratio.value = 3.8;
  glueComp.attack.value = 0.01;
  glueComp.release.value = 0.14;

  const drumBus = audioContext.createGain();
  drumBus.gain.value = 0.94;

  const kickDrive = audioContext.createWaveShaper();
  kickDrive.curve = createSaturationCurve(1.85);
  kickDrive.oversample = "2x";

  const bassBus = audioContext.createGain();
  bassBus.gain.value = 0.88;
  const bassDrive = audioContext.createWaveShaper();
  bassDrive.curve = createSaturationCurve(1.6);
  bassDrive.oversample = "2x";
  const bassDuck = audioContext.createGain();
  bassDuck.gain.value = 1;

  // Ducked atmosphere bus (dark sub-rumble + dub echoes + reverb)
  const duckBus = audioContext.createGain();
  duckBus.gain.value = 1;

  // Stereo dotted-8th ping-pong dub delay
  const delaySend = audioContext.createGain();
  delaySend.gain.value = 1;
  const delayL = audioContext.createDelay(1.2);
  const delayR = audioContext.createDelay(1.2);
  const delayFilter = audioContext.createBiquadFilter();
  delayFilter.type = "bandpass";
  delayFilter.frequency.value = 980;
  delayFilter.Q.value = 0.72;
  const delayFeedbackL = audioContext.createGain();
  const delayFeedbackR = audioContext.createGain();
  const delayPanL = audioContext.createStereoPanner();
  const delayPanR = audioContext.createStereoPanner();
  delayPanL.pan.value = -0.58;
  delayPanR.pan.value = 0.58;
  const delayWet = audioContext.createGain();
  delayWet.gain.value = 0.52;

  // Dark warehouse chamber reverb
  const reverbSend = audioContext.createGain();
  reverbSend.gain.value = 0.42;
  const convolver = audioContext.createConvolver();
  convolver.buffer = createDarkRoomImpulse(audioContext, 0.9, 2.9);
  const reverbHighpass = audioContext.createBiquadFilter();
  reverbHighpass.type = "highpass";
  reverbHighpass.frequency.value = 180;
  const reverbWet = audioContext.createGain();
  reverbWet.gain.value = 0.38;

  // Wire buses
  kickDrive.connect(drumBus);
  drumBus.connect(glueComp);

  bassBus.connect(bassDrive);
  bassDrive.connect(bassDuck);
  bassDuck.connect(glueComp);

  delaySend.connect(delayFilter);
  delayFilter.connect(delayL);
  delayL.connect(delayFeedbackL);
  delayFeedbackL.connect(delayR);
  delayR.connect(delayFeedbackR);
  delayFeedbackR.connect(delayFilter);
  delayL.connect(delayPanL);
  delayR.connect(delayPanR);
  delayPanL.connect(delayWet);
  delayPanR.connect(delayWet);
  delayWet.connect(duckBus);

  reverbSend.connect(convolver);
  convolver.connect(reverbHighpass);
  reverbHighpass.connect(reverbWet);
  reverbWet.connect(duckBus);

  duckBus.connect(glueComp);
  glueComp.connect(limiter);
  limiter.connect(master);
  master.connect(destination);
  master.connect(audioContext.destination);

  // Shared noise buffers
  const shortNoise = createNoiseBuffer(audioContext, 0.06, 3.4);
  const clapNoise = createNoiseBuffer(audioContext, 0.14, 1.9);
  const hatNoise = createNoiseBuffer(audioContext, 0.18, 1.15);
  const rumbleNoise = createNoiseBuffer(audioContext, 0.34, 1.4);

  let grooveIndex = 0;
  let groove = GROOVE_PRESETS[grooveIndex];
  const getStepSec = () => 60 / groove.bpm / 4;

  const syncDelayToGroove = (when: number) => {
    const stepSec = getStepSec();
    delayL.delayTime.setTargetAtTime(stepSec * 3.0, when, 0.04);
    delayR.delayTime.setTargetAtTime(stepSec * 3.05, when, 0.04);
    delayFeedbackL.gain.setTargetAtTime(groove.dubFeedback, when, 0.04);
    delayFeedbackR.gain.setTargetAtTime(groove.dubFeedback * 0.88, when, 0.04);
  };
  syncDelayToGroove(audioContext.currentTime);

  // --- Sidechain Ducking (click-free VCA-style curve) ---
  const duckAt = (t: number, amount: number) => {
    const stepSec = getStepSec();
    const safePre = Math.max(audioContext.currentTime, t - 0.004);
    const duckDepth = Math.max(0.24, 1 - 0.72 * amount);
    const bassDepth = Math.max(0.54, 1 - 0.42 * amount);
    const release = stepSec * 1.65;

    duckBus.gain.cancelScheduledValues(safePre);
    duckBus.gain.setTargetAtTime(duckDepth, t, 0.004);
    duckBus.gain.setTargetAtTime(1, t + 0.018, release * 0.4);

    bassDuck.gain.cancelScheduledValues(safePre);
    bassDuck.gain.setTargetAtTime(bassDepth, t, 0.004);
    bassDuck.gain.setTargetAtTime(1, t + 0.016, release * 0.3);
  };

  // --- 1. Heavy Dark Techno Kick + Sub-Rumble ---
  const triggerKick = (t: number, amount: number, withRumble: boolean) => {
    const body = audioContext.createOscillator();
    const bodyGain = audioContext.createGain();
    const punch = audioContext.createOscillator();
    const punchGain = audioContext.createGain();
    const click = audioContext.createBufferSource();
    const clickFilter = audioContext.createBiquadFilter();
    const clickGain = audioContext.createGain();

    const subFreq = groove.rootHz;
    body.type = "sine";
    body.frequency.setValueAtTime(subFreq * 3.6, t);
    body.frequency.exponentialRampToValueAtTime(subFreq * 1.04, t + 0.044);
    body.frequency.exponentialRampToValueAtTime(subFreq * 0.92, t + 0.24);

    bodyGain.gain.setValueAtTime(0.001, t);
    bodyGain.gain.linearRampToValueAtTime(0.68 * amount, t + 0.003);
    bodyGain.gain.exponentialRampToValueAtTime(0.28 * amount, t + 0.09);
    bodyGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.27);

    // Tight mid-low punch transient so kick cuts cleanly on headphones & laptops
    punch.type = "triangle";
    punch.frequency.setValueAtTime(1180, t);
    punch.frequency.exponentialRampToValueAtTime(170, t + 0.016);
    punchGain.gain.setValueAtTime(0.2 * amount, t);
    punchGain.gain.exponentialRampToValueAtTime(0.001, t + 0.02);

    click.buffer = shortNoise;
    clickFilter.type = "bandpass";
    clickFilter.frequency.value = 1850;
    clickFilter.Q.value = 1.6;
    clickGain.gain.setValueAtTime(0.085 * amount, t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.014);

    body.connect(bodyGain);
    bodyGain.connect(kickDrive);
    punch.connect(punchGain);
    punchGain.connect(kickDrive);
    click.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(drumBus);

    body.start(t);
    punch.start(t);
    click.start(t);
    body.stop(t + 0.29);
    punch.stop(t + 0.025);
    click.stop(t + 0.02);

    if (amount >= 0.78) {
      duckAt(t, amount);
    }

    // Dark techno rolling sub-rumble tail (breathes between kicks via duckBus)
    if (withRumble && groove.rumbleLevel > 0.05) {
      const stepSec = getStepSec();
      const rt = t + stepSec * 0.58;
      const rumbleSrc = audioContext.createBufferSource();
      const rumbleSub = audioContext.createOscillator();
      const rumbleLp = audioContext.createBiquadFilter();
      const rumbleGain = audioContext.createGain();

      rumbleSrc.buffer = rumbleNoise;
      rumbleSub.type = "sine";
      rumbleSub.frequency.setValueAtTime(subFreq * 1.02, rt);
      rumbleSub.frequency.exponentialRampToValueAtTime(subFreq * 0.96, rt + stepSec * 2.2);

      rumbleLp.type = "lowpass";
      rumbleLp.frequency.value = 128;
      rumbleLp.Q.value = 2.6;

      const peak = groove.rumbleLevel * amount * 0.36;
      rumbleGain.gain.setValueAtTime(0.001, rt);
      rumbleGain.gain.exponentialRampToValueAtTime(peak, rt + stepSec * 0.65);
      rumbleGain.gain.exponentialRampToValueAtTime(0.001, rt + stepSec * 2.4);

      rumbleSrc.connect(rumbleLp);
      rumbleSub.connect(rumbleLp);
      rumbleLp.connect(rumbleGain);
      rumbleGain.connect(duckBus);

      rumbleSrc.start(rt);
      rumbleSub.start(rt);
      rumbleSrc.stop(rt + stepSec * 2.5);
      rumbleSub.stop(rt + stepSec * 2.5);
    }
  };

  // --- 2. Bouncy Syncopated Ghost-Tom / "Kaz" Rubber Percussion ---
  const triggerBounceTom = (t: number, semi: number, vel: number, bend: "up" | "down" = "down", step = 0) => {
    const osc = audioContext.createOscillator();
    const overtone = audioContext.createOscillator();
    const tap = audioContext.createBufferSource();
    const filter = audioContext.createBiquadFilter();
    const tapFilter = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();
    const tapGain = audioContext.createGain();
    const pan = audioContext.createStereoPanner();

    const baseFreq = groove.rootHz * 1.5 * midiRatio(semi);
    osc.type = "sine";
    overtone.type = "triangle";

    if (bend === "up") {
      // Cheeky rubbery upward "boing" bounce
      osc.frequency.setValueAtTime(baseFreq * 0.82, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.16, t + 0.055);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.04, t + 0.14);
      overtone.frequency.setValueAtTime(baseFreq * 1.64, t);
      overtone.frequency.exponentialRampToValueAtTime(baseFreq * 2.32, t + 0.055);
    } else {
      // Warm hollow Stimming wooden conga-tom drop
      osc.frequency.setValueAtTime(baseFreq * 1.48, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq, t + 0.068);
      overtone.frequency.setValueAtTime(baseFreq * 2.95, t);
      overtone.frequency.exponentialRampToValueAtTime(baseFreq * 2.0, t + 0.062);
    }

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(baseFreq * 4.5, t);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 1.9, t + 0.14);
    filter.Q.value = 1.6;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.3 * vel, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.165);

    tap.buffer = shortNoise;
    tapFilter.type = "bandpass";
    tapFilter.frequency.value = 540 + (step % 4) * 115;
    tapFilter.Q.value = 2.4;
    tapGain.gain.setValueAtTime(0.1 * vel, t);
    tapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.022);

    pan.pan.value = (step % 2 === 0 ? -0.22 : 0.24);

    osc.connect(filter);
    overtone.connect(filter);
    filter.connect(gain);
    tap.connect(tapFilter);
    tapFilter.connect(tapGain);
    tapGain.connect(pan);
    gain.connect(pan);
    pan.connect(drumBus);
    pan.connect(reverbSend);

    osc.start(t);
    overtone.start(t);
    tap.start(t);
    osc.stop(t + 0.18);
    overtone.stop(t + 0.15);
    tap.stop(t + 0.03);
  };

  // --- 3. Elastic Rubbery Acid/Club Bass ---
  const triggerBass = (
    t: number,
    semi: number,
    vel: number,
    dur: number,
    slide = 0,
    accent = false,
    filterOpen = 1,
  ) => {
    const sub = audioContext.createOscillator();
    const saw = audioContext.createOscillator();
    const subGain = audioContext.createGain();
    const sawGain = audioContext.createGain();
    const lp = audioContext.createBiquadFilter();
    const env = audioContext.createGain();

    const freq = groove.rootHz * midiRatio(semi);
    const startFreq = slide ? freq * midiRatio(slide) : freq * 1.03;

    sub.type = "sine";
    saw.type = "sawtooth";
    saw.detune.value = 5;

    sub.frequency.setValueAtTime(startFreq, t);
    sub.frequency.exponentialRampToValueAtTime(freq, t + (slide ? 0.044 : 0.018));
    saw.frequency.setValueAtTime(startFreq, t);
    saw.frequency.exponentialRampToValueAtTime(freq, t + (slide ? 0.044 : 0.018));

    lp.type = "lowpass";
    const peakCutoff = Math.min(2600, freq * (accent ? 13 : 8.5) * filterOpen);
    const tailCutoff = Math.max(115, freq * 2.3);
    lp.frequency.setValueAtTime(peakCutoff, t);
    lp.frequency.exponentialRampToValueAtTime(tailCutoff, t + Math.max(0.08, dur * 0.72));
    lp.Q.value = accent ? 4.2 : 2.6;

    subGain.gain.value = 0.62;
    sawGain.gain.value = 0.42;

    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(0.36 * vel, t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.18 * vel, t + dur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.05);

    sub.connect(subGain);
    saw.connect(sawGain);
    subGain.connect(lp);
    sawGain.connect(lp);
    lp.connect(env);
    env.connect(bassBus);

    sub.start(t);
    saw.start(t);
    sub.stop(t + dur + 0.065);
    saw.stop(t + dur + 0.065);
  };

  // --- 4. Swung Crisp Hats (Closed & Open) ---
  const triggerHat = (t: number, vel: number, open: boolean, step: number) => {
    const src = audioContext.createBufferSource();
    const hp = audioContext.createBiquadFilter();
    const ring = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();
    const pan = audioContext.createStereoPanner();

    src.buffer = hatNoise;
    hp.type = "highpass";
    hp.frequency.value = open ? 6200 : 7400 + (step % 4) * 420;
    hp.Q.value = 0.7;

    ring.type = "peaking";
    ring.frequency.value = open ? 9400 : 10600;
    ring.Q.value = 3.2;
    ring.gain.value = 4.5;

    const decay = open ? 0.15 : 0.04 + (step % 3) * 0.008;
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime((open ? 0.21 : 0.15) * vel, t + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + decay);

    pan.pan.value = open ? 0.16 : ((step % 4) - 1.5) * 0.08;

    src.connect(hp);
    hp.connect(ring);
    ring.connect(gain);
    gain.connect(pan);
    pan.connect(drumBus);

    src.start(t);
    src.stop(t + decay + 0.015);
  };

  // --- 5. Dry Club Clap / Snare-Rim ---
  const triggerClap = (t: number, vel: number, step: number) => {
    const bursts = vel > 0.5 ? [0, 0.01, 0.021] : [0];
    bursts.forEach((offset, idx) => {
      const src = audioContext.createBufferSource();
      const bp = audioContext.createBiquadFilter();
      const gain = audioContext.createGain();
      const pan = audioContext.createStereoPanner();
      const isTail = idx === bursts.length - 1;

      src.buffer = clapNoise;
      bp.type = "bandpass";
      bp.frequency.value = 1550 + (step % 3) * 180;
      bp.Q.value = isTail ? 0.95 : 1.8;

      const peak = (isTail ? 0.23 : 0.14) * vel;
      const tail = isTail ? 0.105 : 0.02;
      gain.gain.setValueAtTime(0.001, t + offset);
      gain.gain.linearRampToValueAtTime(peak, t + offset + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + tail);

      pan.pan.value = (idx - 1) * 0.09;

      src.connect(bp);
      bp.connect(gain);
      gain.connect(pan);
      pan.connect(drumBus);
      if (isTail) pan.connect(reverbSend);

      src.start(t + offset);
      src.stop(t + offset + tail + 0.015);
    });

    // Subtle woody rim-body click under main claps
    if (vel > 0.5) {
      const rim = audioContext.createOscillator();
      const rimGain = audioContext.createGain();
      rim.type = "triangle";
      rim.frequency.setValueAtTime(340, t);
      rim.frequency.exponentialRampToValueAtTime(165, t + 0.026);
      rimGain.gain.setValueAtTime(0.085 * vel, t);
      rimGain.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      rim.connect(rimGain);
      rimGain.connect(drumBus);
      rim.start(t);
      rim.stop(t + 0.038);
    }
  };

  // --- 6. Stimming Foley / Wooden-Ceramic Micro-Clicks ---
  const triggerFoley = (t: number, freq: number, vel: number, step: number, flam = false) => {
    const fire = (when: number, level: number, pitchScale: number) => {
      const src = audioContext.createBufferSource();
      const bp = audioContext.createBiquadFilter();
      const gain = audioContext.createGain();
      const pan = audioContext.createStereoPanner();
      const send = audioContext.createGain();

      src.buffer = shortNoise;
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(freq * pitchScale, when);
      bp.Q.value = 11;

      gain.gain.setValueAtTime(0.001, when);
      gain.gain.linearRampToValueAtTime(0.34 * level, when + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.038);

      pan.pan.value = Math.sin(step * 1.45) * 0.48;
      send.gain.value = 0.24;

      src.connect(bp);
      bp.connect(gain);
      gain.connect(pan);
      pan.connect(drumBus);
      pan.connect(send);
      send.connect(delaySend);
      pan.connect(reverbSend);

      src.start(when);
      src.stop(when + 0.045);
    };

    fire(t, vel, 1);
    if (flam) fire(t + 0.024, vel * 0.58, 1.18);
  };

  // --- 7. Quirky Ardalan / Stimming Talking FM Bloop ---
  const triggerQuirk = (t: number, semi: number, vel: number, ratio: number, bend: number, step: number) => {
    const carrier = audioContext.createOscillator();
    const mod = audioContext.createOscillator();
    const modGain = audioContext.createGain();
    const formant = audioContext.createBiquadFilter();
    const gain = audioContext.createGain();
    const pan = audioContext.createStereoPanner();
    const send = audioContext.createGain();

    const baseFreq = groove.rootHz * 2 * midiRatio(semi);
    const targetFreq = baseFreq * midiRatio(bend);

    carrier.type = "sine";
    mod.type = "triangle";

    carrier.frequency.setValueAtTime(baseFreq, t);
    carrier.frequency.exponentialRampToValueAtTime(targetFreq, t + 0.072);

    mod.frequency.setValueAtTime(baseFreq * ratio, t);
    mod.frequency.exponentialRampToValueAtTime(targetFreq * ratio, t + 0.072);

    modGain.gain.setValueAtTime(baseFreq * 2.4, t);
    modGain.gain.exponentialRampToValueAtTime(12, t + 0.062);

    formant.type = "bandpass";
    formant.frequency.setValueAtTime(Math.min(3600, baseFreq * 2.0), t);
    formant.frequency.exponentialRampToValueAtTime(Math.max(460, baseFreq * 1.15), t + 0.095);
    formant.Q.value = 2.1;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.28 * vel, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.13);

    pan.pan.value = Math.cos(step * 0.9) * 0.44;
    send.gain.value = 0.46;

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(formant);
    formant.connect(gain);
    gain.connect(pan);
    pan.connect(drumBus);
    pan.connect(send);
    send.connect(delaySend);
    pan.connect(reverbSend);

    carrier.start(t);
    mod.start(t);
    carrier.stop(t + 0.14);
    mod.stop(t + 0.14);
  };

  // --- 8. Dark Dub Techno Minor-9th Chord Stab ---
  const triggerDubStab = (t: number, semi: number, vel: number, bright: number) => {
    const stabRoot = groove.rootHz * 4 * midiRatio(semi);
    const intervals = [0, 3, 7, 10, 14];
    const lp = audioContext.createBiquadFilter();
    const env = audioContext.createGain();
    const send = audioContext.createGain();

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(Math.min(3200, 2100 * bright), t);
    lp.frequency.exponentialRampToValueAtTime(280, t + 0.25);
    lp.Q.value = 3.4;

    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(0.24 * vel, t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);

    send.gain.value = 0.78;

    intervals.forEach((interval, idx) => {
      const osc = audioContext.createOscillator();
      const vGain = audioContext.createGain();
      const pan = audioContext.createStereoPanner();
      osc.type = idx === 0 ? "triangle" : "sawtooth";
      osc.frequency.setValueAtTime(stabRoot * midiRatio(interval), t);
      osc.detune.value = (idx - 2) * 5.5;
      vGain.gain.value = idx === 0 ? 0.34 : 0.17;
      pan.pan.value = (idx - 2) * 0.18;

      osc.connect(vGain);
      vGain.connect(pan);
      pan.connect(lp);
      osc.start(t);
      osc.stop(t + 0.29);
    });

    lp.connect(env);
    env.connect(duckBus);
    env.connect(send);
    send.connect(delaySend);
    env.connect(reverbSend);
  };

  // --- 9. Lush Gospel / Future-Bass Supersaw-Rhodes Chord Swell (Lido & Wave Racer) ---
  const triggerGospelChord = (t: number, chord: GospelChordEvent, brightBoost: number) => {
    const chordRoot = groove.rootHz * 4 * midiRatio(chord.semi);
    const lp = audioContext.createBiquadFilter();
    const env = audioContext.createGain();
    const send = audioContext.createGain();
    const dur = chord.dur;

    lp.type = "lowpass";
    const baseCut = Math.min(4600, 2600 * brightBoost);
    lp.frequency.setValueAtTime(baseCut * 0.48, t);
    lp.frequency.exponentialRampToValueAtTime(baseCut, t + 0.055);
    lp.frequency.exponentialRampToValueAtTime(Math.max(680, baseCut * 0.45), t + dur);
    lp.Q.value = 1.9;

    // Gentle 8th-note future-bass filter shimmer LFO on sustained chords
    let lfo: OscillatorNode | null = null;
    if (chord.wobble) {
      lfo = audioContext.createOscillator();
      const lfoGain = audioContext.createGain();
      lfo.type = "sine";
      lfo.frequency.value = (groove.bpm / 60) * 2;
      lfoGain.gain.value = 460 * brightBoost;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.08);
    }

    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(0.22 * chord.vel, t + 0.014);
    env.gain.setTargetAtTime(0.155 * chord.vel, t + 0.05, 0.14);
    env.gain.setTargetAtTime(0.0008, t + Math.max(0.08, dur - 0.09), 0.065);

    send.gain.value = 0.44;

    chord.voicing.forEach((interval, idx) => {
      const freq = chordRoot * midiRatio(interval);
      const pan = audioContext.createStereoPanner();
      pan.pan.value = ((idx / Math.max(1, chord.voicing.length - 1)) - 0.5) * 0.68;

      // Warm gospel Rhodes/organ core
      const core = audioContext.createOscillator();
      const coreGain = audioContext.createGain();
      core.type = "triangle";
      core.frequency.setValueAtTime(freq, t);
      coreGain.gain.value = idx === 0 ? 0.28 : 0.18;

      // Glossy detuned future-bass supersaw sheen
      const sheen = audioContext.createOscillator();
      const sheenGain = audioContext.createGain();
      sheen.type = "sawtooth";
      sheen.frequency.setValueAtTime(freq * (idx === 4 ? 2 : 1), t);
      sheen.detune.value = (idx % 2 === 0 ? 1 : -1) * (7 + idx * 1.6);
      sheenGain.gain.value = 0.085;

      core.connect(coreGain);
      sheen.connect(sheenGain);
      coreGain.connect(pan);
      sheenGain.connect(pan);
      pan.connect(lp);

      core.start(t);
      sheen.start(t);
      core.stop(t + dur + 0.14);
      sheen.stop(t + dur + 0.14);
    });

    lp.connect(env);
    env.connect(duckBus);
    env.connect(send);
    send.connect(delaySend);
    env.connect(reverbSend);
  };

  // --- 10. Wave Racer / Lido Sparkling Chime Cascade ---
  const triggerSparkleArp = (t: number, arp: SparkleArpEvent) => {
    const gapSec = (arp.stepMs ?? 36) / 1000;
    const count = arp.notes.length;
    arp.notes.forEach((semi, idx) => {
      const noteTime = t + idx * gapSec;
      const baseFreq = groove.rootHz * 8 * midiRatio(semi);
      const carrier = audioContext.createOscillator();
      const bell = audioContext.createOscillator();
      const bellGain = audioContext.createGain();
      const env = audioContext.createGain();
      const pan = audioContext.createStereoPanner();
      const send = audioContext.createGain();

      carrier.type = "sine";
      bell.type = "triangle";

      // Playful Wave Racer upward pitch-chirp on the attack
      carrier.frequency.setValueAtTime(baseFreq * (idx === count - 1 ? 0.94 : 1.03), noteTime);
      carrier.frequency.exponentialRampToValueAtTime(baseFreq, noteTime + 0.028);
      bell.frequency.setValueAtTime(baseFreq * 3.0, noteTime);
      bellGain.gain.setValueAtTime(baseFreq * 1.4, noteTime);
      bellGain.gain.exponentialRampToValueAtTime(10, noteTime + 0.055);

      const decay = idx === count - 1 ? 0.34 : 0.19;
      env.gain.setValueAtTime(0.001, noteTime);
      env.gain.linearRampToValueAtTime(0.14 * arp.vel, noteTime + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0008, noteTime + decay);

      pan.pan.value = ((idx / Math.max(1, count - 1)) - 0.5) * 0.84;
      send.gain.value = 0.62;

      bell.connect(bellGain);
      bellGain.connect(carrier.frequency);
      carrier.connect(env);
      env.connect(pan);
      pan.connect(drumBus);
      pan.connect(send);
      send.connect(delaySend);
      pan.connect(reverbSend);

      carrier.start(noteTime);
      bell.start(noteTime);
      carrier.stop(noteTime + decay + 0.02);
      bell.stop(noteTime + decay + 0.02);
    });
  };

  // --- 11. Pitched Future-Bass / Ardalan Vocal Formant Chop (Zero-Sample Vowel Synth) ---
  const triggerFormantChop = (t: number, chop: FormantChopEvent, step: number) => {
    const baseFreq = groove.rootHz * 2 * midiRatio(chop.semi);
    const startFreq = chop.scoop ? baseFreq * midiRatio(chop.scoop) : baseFreq;
    const dur = chop.dur;

    const saw = audioContext.createOscillator();
    const tri = audioContext.createOscillator();
    const srcMix = audioContext.createGain();
    const f1 = audioContext.createBiquadFilter();
    const f2 = audioContext.createBiquadFilter();
    const f1Gain = audioContext.createGain();
    const f2Gain = audioContext.createGain();
    const env = audioContext.createGain();
    const pan = audioContext.createStereoPanner();
    const send = audioContext.createGain();

    saw.type = "sawtooth";
    tri.type = "triangle";
    saw.frequency.setValueAtTime(startFreq, t);
    saw.frequency.exponentialRampToValueAtTime(baseFreq, t + 0.036);
    tri.frequency.setValueAtTime(startFreq, t);
    tri.frequency.exponentialRampToValueAtTime(baseFreq, t + 0.036);

    const vowels = {
      "oo-ah": { f1a: 380, f1b: 760, f2a: 900, f2b: 1260 },
      "eh-ee": { f1a: 540, f1b: 330, f2a: 1840, f2b: 2340 },
      "oh-uh": { f1a: 470, f1b: 630, f2a: 920, f2b: 1180 },
    }[chop.vowel];

    f1.type = "bandpass";
    f1.Q.value = 5.4;
    f1.frequency.setValueAtTime(vowels.f1a, t);
    f1.frequency.exponentialRampToValueAtTime(vowels.f1b, t + dur * 0.78);

    f2.type = "bandpass";
    f2.Q.value = 7.2;
    f2.frequency.setValueAtTime(vowels.f2a, t);
    f2.frequency.exponentialRampToValueAtTime(vowels.f2b, t + dur * 0.78);

    srcMix.gain.value = 0.55;
    f1Gain.gain.value = 0.72;
    f2Gain.gain.value = 0.48;

    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(0.32 * chop.vel, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.05);

    pan.pan.value = Math.sin(step * 1.15) * 0.34;
    send.gain.value = 0.58;

    saw.connect(srcMix);
    tri.connect(srcMix);
    srcMix.connect(f1);
    srcMix.connect(f2);
    f1.connect(f1Gain);
    f2.connect(f2Gain);
    f1Gain.connect(env);
    f2Gain.connect(env);
    env.connect(pan);
    pan.connect(duckBus);
    pan.connect(send);
    send.connect(delaySend);
    pan.connect(reverbSend);

    saw.start(t);
    tri.start(t);
    saw.stop(t + dur + 0.07);
    tri.stop(t + dur + 0.07);
  };

  // --- 12. Gospel Drawbar Organ Swell with Leslie Rotary Shimmer ---
  const triggerOrganSwell = (t: number, swell: OrganSwellEvent) => {
    const chordRoot = groove.rootHz * 4 * midiRatio(swell.semi);
    const dur = swell.dur;
    const lp = audioContext.createBiquadFilter();
    const env = audioContext.createGain();
    const rotaryPan = audioContext.createStereoPanner();
    const leslieLfo = audioContext.createOscillator();
    const lesliePanGain = audioContext.createGain();
    const leslieToneGain = audioContext.createGain();

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1650, t);
    lp.Q.value = 0.9;

    leslieLfo.type = "sine";
    leslieLfo.frequency.value = 5.6;
    lesliePanGain.gain.value = 0.34;
    leslieToneGain.gain.value = 340;
    leslieLfo.connect(lesliePanGain);
    lesliePanGain.connect(rotaryPan.pan);
    leslieLfo.connect(leslieToneGain);
    leslieToneGain.connect(lp.frequency);

    env.gain.setValueAtTime(0.001, t);
    env.gain.linearRampToValueAtTime(0.2 * swell.vel, t + 0.022);
    env.gain.setTargetAtTime(0.15 * swell.vel, t + 0.08, 0.25);
    env.gain.setTargetAtTime(0.0008, t + Math.max(0.1, dur - 0.12), 0.075);

    const drawbars: Array<[number, number]> = [
      [1, 0.36],
      [2, 0.22],
      [3, 0.12],
      [4, 0.08],
    ];

    swell.voicing.forEach((interval) => {
      const noteFreq = chordRoot * midiRatio(interval);
      drawbars.forEach(([mult, weight]) => {
        const osc = audioContext.createOscillator();
        const g = audioContext.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(noteFreq * mult, t);
        g.gain.value = weight / swell.voicing.length;
        osc.connect(g);
        g.connect(lp);
        osc.start(t);
        osc.stop(t + dur + 0.16);
      });
    });

    lp.connect(env);
    env.connect(rotaryPan);
    rotaryPan.connect(duckBus);
    rotaryPan.connect(reverbSend);

    leslieLfo.start(t);
    leslieLfo.stop(t + dur + 0.16);
  };

  // --- Deterministic Micro-Variation Helper (keeps groove alive without chaos) ---
  const cycleHash = (n: number) => {
    const x = Math.sin(n * 12.9898 + grooveIndex * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  // --- Evolving 16-Bar Step Sequencer ---
  let stepIndex = 0;
  let nextStepTime = 0;
  let playing = false;
  let manualFillSteps = 0;

  const scheduleStep = (step: number, baseTime: number) => {
    const stepSec = getStepSec();
    const swingOffset = step % 2 === 1 ? groove.swing * stepSec : 0;
    const t = baseTime + swingOffset;

    const stepInBar = step % 16;
    const stepIn2Bar = step % 32;
    const bar = Math.floor(step / 16);
    const barIn4 = bar % 4;
    const section = Math.floor(bar / 4) % 4; // 0: pocket, 1: bounce, 2: peak dark, 3: dub breather
    const cycle = Math.floor(bar / 16);

    const isTurnaroundDrop =
      (barIn4 === 3 && stepInBar >= 14 && (section === 2 || section === 3)) ||
      (manualFillSteps > 0 && manualFillSteps <= 4);
    const filterOpen = section === 2 ? 1.24 : section === 1 ? 1.08 : section === 3 ? 0.84 : 0.96;

    // Live manual fill (triggered via Space in Zen mode)
    if (manualFillSteps > 0) {
      const fillPos = 8 - manualFillSteps;
      triggerBounceTom(t, 7 + fillPos * 2, 0.72 + fillPos * 0.03, fillPos % 2 === 0 ? "up" : "down", step + fillPos);
      if (fillPos % 2 === 1) triggerClap(t, 0.62 + fillPos * 0.05, step);
      if (fillPos === 6 && groove.mood === "bright") {
        triggerSparkleArp(t, { bar: 0, step: 0, notes: [12, 16, 19, 24], vel: 0.88, stepMs: 28 });
      }
      manualFillSteps -= 1;
    }

    // 1. Kick + Dark Sub-Rumble
    const kickVel = groove.kick[stepIn2Bar];
    if (kickVel > 0 && !isTurnaroundDrop) {
      const rumbleOn = section !== 3 && kickVel >= 0.85;
      triggerKick(t, kickVel, rumbleOn);
    }

    // 2. Bouncy Syncopated Ghost-Toms (immediate signature bounce, opening wider in sections 1-2)
    const tom = groove.toms.find((item) => item.step === stepInBar);
    if (tom && (section === 1 || section === 2 || barIn4 >= 1 || tom.step === 6 || tom.step === 14)) {
      const bounceBoost = section === 2 ? 1.08 : section === 0 ? 0.86 : 0.96;
      const mutateSemi = barIn4 === 3 && tom.step === 14 ? tom.semi + 2 : tom.semi;
      triggerBounceTom(t, mutateSemi, tom.vel * bounceBoost, tom.bend ?? "down", step);
    }

    // 3. Elastic Syncopated Bassline (tracks chord roots when barBassRoots is defined)
    const bassNote = groove.bass.find((item) => item.step === stepInBar);
    if (bassNote && !(section === 3 && stepInBar === 11)) {
      const barRoot = groove.barBassRoots ? groove.barBassRoots[barIn4] ?? 0 : 0;
      const phrygianTwist = !groove.barBassRoots && barIn4 === 3 && bassNote.step === 14 ? 1 : 0;
      triggerBass(
        t,
        barRoot + bassNote.semi + phrygianTwist,
        bassNote.vel * (section === 3 ? 0.86 : 1),
        bassNote.dur,
        bassNote.slide ?? 0,
        Boolean(bassNote.accent),
        filterOpen,
      );
    }

    // 4. Crisp Swung Closed & Open Hats
    const hatVel = groove.hats[stepInBar];
    if (hatVel > 0) {
      const dynamicHat = hatVel * (section === 3 ? 0.72 : section === 2 ? 1.12 : 0.95);
      triggerHat(t, dynamicHat, false, step);
    }
    const openHatVel = groove.openHats[stepInBar];
    if (openHatVel > 0) {
      const openScale = section === 0 && barIn4 < 2 ? 0.68 : section === 3 ? 0.65 : 1;
      triggerHat(t, openHatVel * openScale, true, step);
    }

    // 5. Dry Club Clap / Rim
    const clapVel = groove.claps[stepInBar];
    if (clapVel > 0) {
      const isGhost = clapVel < 0.5;
      if (!isGhost || barIn4 >= 1) {
        triggerClap(t, clapVel * (section === 3 ? 0.76 : 1), step);
      }
    }

    // 6. Stimming Organic Wooden/Ceramic Foley Clicks
    const foley = groove.foley.find((item) => item.step === stepInBar);
    if (foley && (section >= 1 || barIn4 >= 1 || foley.step === 7)) {
      const pitchShift = 0.92 + cycleHash(cycle * 17 + stepInBar) * 0.22;
      triggerFoley(t, foley.freq * pitchShift, foley.vel, step, Boolean(foley.flam && barIn4 === 3));
    }

    // 7. Quirky Ardalan / Stimming Talking FM Bloops (teased from bar 1, full call-and-response in sections 1-2)
    if (section >= 1 || barIn4 >= 1) {
      const bank = bar % 2 === 0 ? groove.quirkA : groove.quirkB;
      const quirk = bank.find((item) => item.step === stepInBar);
      if (quirk) {
        const rotate = cycle % 3 === 1 ? 2 : cycle % 3 === 2 ? -2 : 0;
        const quirkVel = quirk.vel * (section === 2 ? 1.08 : section === 0 ? 0.82 : section === 3 ? 0.84 : 0.95);
        // Occasionally skip one note on odd bars so the rhythm keeps surprising you
        if (bar === 1 || cycleHash(bar * 31 + stepInBar) > 0.16) {
          triggerQuirk(t, quirk.semi + rotate, quirkVel, quirk.ratio, quirk.bend, step);
        }
      }
    }

    // 8. Dark Dub Techno Minor-9th Chord Stabs
    const stab = groove.dubStabs.find((item) => item.bar === barIn4 && item.step === stepInBar);
    if (stab) {
      const stabBright = stab.bright * (section === 3 ? 1.18 : section === 2 ? 1.08 : 0.92);
      triggerDubStab(t, stab.semi, stab.vel, stabBright);
    }

    // 9. Lush Gospel / Future-Bass Chords, Organ Swells, Sparkle Cascades & Vocal Formant Chops
    const gospelChord = groove.gospelChords?.find((item) => item.bar === barIn4 && item.step === stepInBar);
    if (gospelChord) {
      const chordBright = section === 2 ? 1.16 : section === 3 ? 0.92 : 1.04;
      triggerGospelChord(t, gospelChord, chordBright);
    }
    const organSwell = groove.organSwells?.find((item) => item.bar === barIn4 && item.step === stepInBar);
    if (organSwell) {
      triggerOrganSwell(t, organSwell);
    }
    const sparkle = groove.sparkleArps?.find((item) => item.bar === barIn4 && item.step === stepInBar);
    if (sparkle && (section !== 3 || barIn4 === 3)) {
      triggerSparkleArp(t, sparkle);
    }
    const chop = groove.formantChops?.find((item) => item.bar === barIn4 && item.step === stepInBar);
    if (chop && (section >= 1 || barIn4 >= 1 || groove.mood === "bright")) {
      triggerFormantChop(t, chop, step);
    }

    // 10. Polymetric Phase-Shifting Line (e.g., 7-against-16 Stimming modular brain-tickle)
    if (groove.polymetric && (section >= 1 || barIn4 >= 1)) {
      const polyPos = step % groove.polymetric.length;
      const polyHit = groove.polymetric.hits.find((item) => item.pos === polyPos);
      if (polyHit) {
        triggerQuirk(t, polyHit.semi, polyHit.vel * (section === 3 ? 0.72 : 0.92), polyHit.ratio, polyHit.bend, step);
      }
    }

    // Playful bar-end turnaround foley/tom pickup
    if (isTurnaroundDrop && stepInBar === 15) {
      triggerBounceTom(t, 12, 0.72, "up", step + 3);
      triggerFoley(t + stepSec * 0.45, 2950, 0.68, step + 7, true);
    }
  };

  // --- Tight Web Audio Lookahead Loop (zero setInterval groove jitter) ---
  const LOOKAHEAD_SEC = 0.115;
  const tick = () => {
    if (!playing || audioContext.state !== "running") return;
    const now = audioContext.currentTime;
    if (nextStepTime < now - 0.15) {
      nextStepTime = now + 0.04;
    }
    while (nextStepTime < now + LOOKAHEAD_SEC) {
      scheduleStep(stepIndex, nextStepTime);
      nextStepTime += getStepSec();
      stepIndex += 1;
    }
  };

  const timer = window.setInterval(tick, 25);

  const selectGrooveByIndex = (idx: number) => {
    grooveIndex = ((idx % GROOVE_PRESETS.length) + GROOVE_PRESETS.length) % GROOVE_PRESETS.length;
    groove = GROOVE_PRESETS[grooveIndex];
    syncDelayToGroove(audioContext.currentTime);
    return groove;
  };

  const startPlayback = () => {
    const now = audioContext.currentTime;
    if (!playing) {
      playing = true;
      stepIndex = 0;
      nextStepTime = now + 0.05;
      syncDelayToGroove(now);
    }
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0.84, now, 0.04);
    tick();
  };

  return {
    stream: destination.stream,
    resume: async () => {
      if (audioContext.state === "suspended") await audioContext.resume();
      startPlayback();
    },
    tryAutoResume: async (timeoutMs = 180) => {
      const isContextRunning = () => audioContext.state === "running";
      if (isContextRunning()) {
        startPlayback();
        return true;
      }
      if (audioContext.state === "suspended") {
        const attempt = audioContext.resume().catch(() => {});
        await Promise.race([
          attempt,
          new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
        ]);
      }
      if (isContextRunning()) {
        startPlayback();
        return true;
      }
      return false;
    },
    isRunning: () => playing && audioContext.state === "running",
    mute: () => {
      playing = false;
      const now = audioContext.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0, now, 0.035);
    },
    stop: () => {
      playing = false;
      window.clearInterval(timer);
      const now = audioContext.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0, now, 0.035);
    },
    nextGroove: () => selectGrooveByIndex(grooveIndex + 1),
    setGroove: (id: GrooveId | string) => {
      const idx = GROOVE_PRESETS.findIndex((preset) => preset.id === id);
      return selectGrooveByIndex(idx >= 0 ? idx : grooveIndex);
    },
    getGroove: () => groove,
    playGesture: (nx: number, ny: number) => {
      if (!playing || audioContext.state !== "running") return;
      const t = audioContext.currentTime + 0.008;
      const clampedX = Math.max(0, Math.min(0.999, nx));
      const clampedY = Math.max(0, Math.min(1, ny));
      const scaleIdx = Math.floor(clampedX * groove.scale.length);
      const semi = groove.scale[scaleIdx] ?? 0;
      const vel = 0.62 + clampedY * 0.34;

      if (groove.mood === "bright") {
        // Optimistic Lido / Wave Racer scale-locked chime + optional grace-note sparkle
        const notes = clampedY > 0.52
          ? [12 + semi, 12 + (groove.scale[Math.min(groove.scale.length - 1, scaleIdx + 2)] ?? semi + 7)]
          : [12 + semi];
        triggerSparkleArp(t, { bar: 0, step: 0, notes, vel, stepMs: 32 });
        if (clampedY < 0.36) {
          triggerFormantChop(t, { bar: 0, step: 0, semi: 24 + semi, vel: 0.68, dur: 0.18, vowel: "oo-ah", scoop: -2 }, scaleIdx);
        }
      } else {
        // Quirky Stimming / Ardalan scale-locked FM bloop or hollow bounce-tom
        if (clampedY < 0.32) {
          triggerBounceTom(t, semi, vel, clampedX > 0.5 ? "up" : "down", scaleIdx);
        } else {
          const bend = clampedY > 0.72 ? 4 : -3;
          triggerQuirk(t, 24 + semi, vel, clampedX > 0.5 ? 2.0 : 1.5, bend, scaleIdx);
        }
      }
    },
    triggerFill: () => {
      if (!playing || audioContext.state !== "running") return;
      manualFillSteps = 8;
    },
  };
};
