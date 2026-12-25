// SPDX-License-Identifier: GPL-3.0-only
export const initialShader = "AnalogWaves";

export const shaderIds = [
  "DriftField",
  "JadeRibbons",
  "RuneDodeca",
  "SolarisRings",
  "TideCaustics",
  "EverforestMist",
  "LiquidObsidian",
  "SynthGridHorizon",
  "BioluminescentReef",
  "SacredGeometry",
  "PrismCaustics",
  "VelvetAurora",
  "AnalogWaves",
  "CosmicNebula",
  "EmeraldCathedral",
  "CyberRain",
] as const;

// Values match papertoy's PostProcessEffect and VisualStyle enums.
export const recipes = [
  [-1, "off", "Off / shader only", 0],
  [1, "soft-glow", "Soft glow", 70],
  [0, "pulse-zoom", "Pulse zoom", 75],
  [2, "heat-shift", "Heat shift", 50],
  [3, "impact-flash", "Impact flash", 55],
  [4, "shock-ring", "Shock ring", 75],
  [5, "prism-bloom", "Prism bloom", 75],
  [6, "bass-ripple", "Bass ripple", 75],
  [7, "kaleido-pulse", "Kaleido pulse", 70],
  [8, "film-grain", "Film grain", 65],
  [9, "radial-blur", "Radial blur", 80],
] as const;

export const styles = ["Blend", "Pulse", "Drift", "Strobe", "Heat", "Aurora", "Liquid", "Prism", "Vortex"] as const;

export const engines = ["glsl", "pipes", "milkdrop", "paperx"] as const;
export type EngineId = (typeof engines)[number];

export const paperxPresets = [
  ["glmatrix", "GLMatrix / Matrix Rain"],
  ["hypertorus", "Hypertorus"],
  ["cubic-grid", "Cubic Grid"],
  ["starfield-warp", "Starfield Warp"],
] as const;
export type PaperxPresetId = (typeof paperxPresets)[number][0];

export const pipeThemes = [
  ["classic", "Classic"],
  ["everforest", "Everforest"],
  ["cyber", "Cyber"],
  ["nord", "Nord"],
  ["jade", "Jade"],
  ["copper", "Copper"],
  ["sunset", "Sunset"],
  ["tokyo", "Tokyo"],
  ["vapor", "Vapor"],
] as const;
export type PipeThemeId = (typeof pipeThemes)[number][0];

export const pipeJoints = [
  ["classic", "Classic spheres"],
  ["mixed", "Mixed elbows & rings"],
  ["teapot", "Utah Teapot"],
] as const;
export type PipeJointStyle = (typeof pipeJoints)[number][0];

export const pipeCameras = [
  ["orbit", "Orbit"],
  ["drift", "Drift"],
  ["static", "Static"],
] as const;
export type PipeCameraMode = (typeof pipeCameras)[number][0];

export const milkdropPresets = [
  ["warp-tunnel", "Warp Tunnel"],
  ["kaleido-bloom", "Kaleido Bloom"],
  ["spiral-vortex", "Spiral Vortex"],
  ["neon-rings", "Neon Rings"],
  ["cyber-lattice", "Cyber Lattice"],
  ["plasma-lotus", "Plasma Lotus"],
  ["liquid-prism", "Liquid Prism"],
  ["deep-nebula", "Deep Nebula"],
] as const;
export type MilkdropPresetId = (typeof milkdropPresets)[number][0];
export type MilkdropDeckB = MilkdropPresetId | "off";

// The index in this list is also the display shader's blend mode ID.
export const milkdropBlendModes = [
  ["mix", "Mix"],
  ["add", "Add"],
  ["screen", "Screen"],
  ["radial-split", "Radial Split"],
  ["spiral-wipe", "Spiral Wipe"],
  ["kaleido-merge", "Kaleido Merge"],
  ["beat-crossfade", "Beat Crossfade"],
] as const;
export type MilkdropBlendMode = (typeof milkdropBlendModes)[number][0];

export interface PresetState {
  engine: EngineId;
  shader: string;
  recipe: string;
  style: string;
  strength: number;
  brightness: number;
  theme: PipeThemeId;
  joints: PipeJointStyle;
  camera: PipeCameraMode;
  wireframe: boolean;
  pipesAudio: boolean;
  deckA: MilkdropPresetId;
  deckB: MilkdropDeckB;
  blend: MilkdropBlendMode;
  crossfade: number;
  autoCrossfade: boolean;
  bloom: boolean;
  mirror: boolean;
  kaleido: boolean;
  hack: PaperxPresetId;
  watermark: boolean;
}

export const defaultPreset: PresetState = {
  engine: "glsl",
  shader: initialShader,
  recipe: "soft-glow",
  style: "off",
  strength: 70,
  brightness: 100,
  theme: "classic",
  joints: "mixed",
  camera: "orbit",
  wireframe: false,
  pipesAudio: true,
  deckA: "warp-tunnel",
  deckB: "off",
  blend: "mix",
  crossfade: 0,
  autoCrossfade: false,
  bloom: true,
  mirror: false,
  kaleido: false,
  hack: "hypertorus",
  watermark: false,
};

const shaderLookup = new Map<string, string>(shaderIds.map((id) => [id.toLowerCase(), id]));
const recipeLookup = new Map<string, (typeof recipes)[number]>(recipes.map((entry) => [entry[1], entry]));
const styleLookup = new Map<string, string>([
  ["off", "off"],
  ...styles.map((name) => [name.toLowerCase(), name.toLowerCase()] as const),
]);
const engineSet = new Set<string>(engines);
const themeSet = new Set<string>(pipeThemes.map(([id]) => id));
const jointSet = new Set<string>(pipeJoints.map(([id]) => id));
const cameraSet = new Set<string>(pipeCameras.map(([id]) => id));
const milkdropSet = new Set<string>(milkdropPresets.map(([id]) => id));
const blendSet = new Set<string>(milkdropBlendModes.map(([id]) => id));
const hackSet = new Set<string>(paperxPresets.map(([id]) => id));

const MAX_HASH_LENGTH = 512;

function parsePercent(raw: string | null): number | undefined {
  if (!raw || !/^\d{1,3}$/.test(raw)) return undefined;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= 100 ? n : undefined;
}

function parseFlag(raw: string | null): boolean | undefined {
  if (raw === "1" || raw === "true") return true;
  if (raw === "0" || raw === "false") return false;
  return undefined;
}

export function recipeByValue(value: number) {
  return recipes.find(([id]) => id === value);
}

export function recipeBySlug(slug: string) {
  return recipeLookup.get(slug);
}

export function styleSlugFromValue(value: number): string {
  if (value < 0 || value >= styles.length) return "off";
  return styles[value].toLowerCase();
}

export function styleValueFromSlug(slug: string): number {
  if (slug === "off") return -1;
  return styles.findIndex((name) => name.toLowerCase() === slug.toLowerCase());
}

export function parsePresetHash(hash: string): Partial<PresetState> {
  if (typeof hash !== "string") return {};
  const trimmed = hash.trim();
  if (!trimmed || trimmed.length > MAX_HASH_LENGTH) return {};
  const raw = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;
  if (!raw || !raw.includes("=")) return {};

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(raw.startsWith("?") ? raw.slice(1) : raw);
  } catch {
    return {};
  }

  const out: Partial<PresetState> = {};

  const engine = params.get("engine")?.toLowerCase();
  if (engine && engineSet.has(engine)) out.engine = engine as EngineId;

  const shader = params.get("shader");
  if (shader) {
    const matched = shaderLookup.get(shader.toLowerCase());
    if (matched) out.shader = matched;
  }

  const recipe = params.get("recipe")?.toLowerCase();
  if (recipe && recipeLookup.has(recipe)) out.recipe = recipe;

  const style = params.get("style")?.toLowerCase();
  if (style) {
    const matched = styleLookup.get(style);
    if (matched) out.style = matched;
  }

  const strength = parsePercent(params.get("strength"));
  if (strength !== undefined) out.strength = strength;

  const brightness = parsePercent(params.get("brightness"));
  if (brightness !== undefined) out.brightness = brightness;

  const theme = params.get("theme")?.toLowerCase();
  if (theme && themeSet.has(theme)) out.theme = theme as PipeThemeId;

  const joints = params.get("joints")?.toLowerCase();
  if (joints && jointSet.has(joints)) out.joints = joints as PipeJointStyle;

  const camera = params.get("camera")?.toLowerCase();
  if (camera && cameraSet.has(camera)) out.camera = camera as PipeCameraMode;

  const wireframe = parseFlag(params.get("wireframe"));
  if (wireframe !== undefined) out.wireframe = wireframe;

  const pipesAudio = parseFlag(params.get("audio"));
  if (pipesAudio !== undefined) out.pipesAudio = pipesAudio;

  const deckA = (params.get("decka") ?? params.get("deckA"))?.toLowerCase();
  if (deckA && milkdropSet.has(deckA)) out.deckA = deckA as MilkdropPresetId;

  const deckB = (params.get("deckb") ?? params.get("deckB"))?.toLowerCase();
  if (deckB && (deckB === "off" || milkdropSet.has(deckB))) out.deckB = deckB as MilkdropDeckB;

  const blend = params.get("blend")?.toLowerCase();
  if (blend && blendSet.has(blend)) out.blend = blend as MilkdropBlendMode;

  const hack = params.get("hack")?.toLowerCase();
  if (hack && hackSet.has(hack)) out.hack = hack as PaperxPresetId;

  const crossfade = parsePercent(params.get("mix"));
  if (crossfade !== undefined) out.crossfade = crossfade;

  const autoCrossfade = parseFlag(params.get("auto"));
  if (autoCrossfade !== undefined) out.autoCrossfade = autoCrossfade;

  const bloom = parseFlag(params.get("bloom"));
  if (bloom !== undefined) out.bloom = bloom;

  const mirror = parseFlag(params.get("mirror"));
  if (mirror !== undefined) out.mirror = mirror;

  const kaleido = parseFlag(params.get("kaleido"));
  if (kaleido !== undefined) out.kaleido = kaleido;

  const watermark = parseFlag(params.get("watermark"));
  if (watermark !== undefined) out.watermark = watermark;

  return out;
}

export function resolvePresetHash(hash: string): PresetState | null {
  const parsed = parsePresetHash(hash);
  if (!Object.keys(parsed).length) return null;
  const resolved: PresetState = {
    ...defaultPreset,
    ...parsed,
  };
  // Old hand-written links could enable a crossfade without specifying Deck B.
  if (resolved.engine === "milkdrop" && parsed.deckB === undefined && (resolved.crossfade > 0 || resolved.autoCrossfade)) {
    resolved.deckB = "kaleido-bloom";
  }
  if (parsed.recipe !== undefined && parsed.strength === undefined) {
    const entry = recipeBySlug(parsed.recipe);
    if (entry && entry[0] !== -1) resolved.strength = entry[3];
  }
  return resolved;
}

export function formatPresetHash(state: PresetState): string {
  const params = new URLSearchParams();
  params.set("engine", engineSet.has(state.engine) ? state.engine : "glsl");

  if (state.engine === "pipes") {
    params.set("theme", themeSet.has(state.theme) ? state.theme : defaultPreset.theme);
    params.set("joints", jointSet.has(state.joints) ? state.joints : defaultPreset.joints);
    params.set("camera", cameraSet.has(state.camera) ? state.camera : defaultPreset.camera);
    if (state.wireframe) params.set("wireframe", "1");
    if (!state.pipesAudio) params.set("audio", "0");
  } else if (state.engine === "milkdrop") {
    params.set("decka", milkdropSet.has(state.deckA) ? state.deckA : defaultPreset.deckA);
    params.set("deckb", milkdropSet.has(state.deckB) ? state.deckB : defaultPreset.deckB);
    if (state.blend !== defaultPreset.blend && blendSet.has(state.blend)) params.set("blend", state.blend);
    const clampedMix = Math.max(0, Math.min(100, Math.round(state.crossfade)));
    if (clampedMix !== defaultPreset.crossfade) params.set("mix", String(clampedMix));
    if (state.autoCrossfade) params.set("auto", "1");
    if (!state.bloom) params.set("bloom", "0");
    if (state.mirror) params.set("mirror", "1");
    if (state.kaleido) params.set("kaleido", "1");
  } else if (state.engine === "paperx") {
    params.set("hack", hackSet.has(state.hack) ? state.hack : defaultPreset.hack);
  } else {
    const shader = shaderLookup.get(state.shader.toLowerCase()) ?? initialShader;
    const recipe = recipeLookup.has(state.recipe) ? state.recipe : defaultPreset.recipe;
    const style = styleLookup.get(state.style.toLowerCase()) ?? defaultPreset.style;
    params.set("shader", shader);
    params.set("recipe", recipe);
    params.set("style", style);
    const defaultStrength = recipeLookup.get(recipe)?.[3] ?? defaultPreset.strength;
    const clampedStrength = Math.max(0, Math.min(100, Math.round(state.strength)));
    if (clampedStrength !== defaultStrength) params.set("strength", String(clampedStrength));
  }

  const clampedBrightness = Math.max(0, Math.min(100, Math.round(state.brightness)));
  if (clampedBrightness !== 100) params.set("brightness", String(clampedBrightness));
  if (state.watermark) params.set("watermark", "1");

  return `#${params.toString()}`;
}
