// SPDX-License-Identifier: GPL-3.0-only
export const initialShader = "AnalogWaves";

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
