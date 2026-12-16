import { SITE_CONFIG } from "../config";

export interface ThemeConfig {
  id: string;
  name: string;
  canvasBg: string;
  gradient: string[];
  dye: {
    low: [number, number, number];
    mid: [number, number, number];
    high: [number, number, number];
    peak: [number, number, number];
  };
}

export const THEMES: Record<string, ThemeConfig> = {
  "everforest-dark": {
    id: "everforest-dark",
    name: "Everforest Dark",
    canvasBg: "#181d20",
    gradient: ["#2b3538", "#3d5249", "#6c8c6e", "#a7c080", "#83c092", "#dbbc7f"],
    dye: {
      low: [0.42, 0.56, 0.48],
      mid: [0.51, 0.75, 0.57],
      high: [0.65, 0.75, 0.5],
      peak: [0.86, 0.74, 0.5],
    },
  },
  "everforest-light": {
    id: "everforest-light",
    name: "Everforest Light",
    canvasBg: "#ede3c8",
    gradient: ["#d2c7ab", "#a8ad96", "#6c7f6c", "#476954", "#2e6b62", "#8a6228"],
    dye: {
      low: [0.52, 0.58, 0.49],
      mid: [0.27, 0.42, 0.34],
      high: [0.18, 0.42, 0.38],
      peak: [0.58, 0.42, 0.16],
    },
  },
  "everforest-vivid": {
    id: "everforest-vivid",
    name: "Everforest Vivid",
    canvasBg: "#1e2326",
    gradient: ["#1e2326", "#e67e80", "#dbbc7f", "#a7c080", "#83c092", "#7fbbb3"],
    dye: {
      low: [0.9, 0.49, 0.5],
      mid: [0.86, 0.74, 0.5],
      high: [0.65, 0.75, 0.5],
      peak: [0.5, 0.73, 0.7],
    },
  },
  "gruvbox-dark": {
    id: "gruvbox-dark",
    name: "Gruvbox Dark",
    canvasBg: "#282828",
    gradient: ["#282828", "#3c3836", "#504945", "#b8bb26", "#fabd2f", "#ebdbb2"],
    dye: {
      low: [0.72, 0.73, 0.05],
      mid: [0.98, 0.74, 0.18],
      high: [0.84, 0.24, 0.13],
      peak: [0.83, 0.53, 0.61],
    },
  },
  "gruvbox-vivid": {
    id: "gruvbox-vivid",
    name: "Gruvbox Vivid",
    canvasBg: "#282828",
    gradient: ["#282828", "#fb4934", "#fabd2f", "#b8bb26", "#83a598", "#d3869b"],
    dye: {
      low: [0.98, 0.29, 0.2],
      mid: [0.98, 0.74, 0.18],
      high: [0.72, 0.73, 0.05],
      peak: [0.51, 0.65, 0.6],
    },
  },
  "nord": {
    id: "nord",
    name: "Nord",
    canvasBg: "#2e3440",
    gradient: ["#2e3440", "#3b4252", "#434c5e", "#88c0d0", "#8fbcbb", "#eceff4"],
    dye: {
      low: [0.53, 0.75, 0.82],
      mid: [0.56, 0.74, 0.73],
      high: [0.71, 0.56, 0.68],
      peak: [0.93, 0.94, 0.96],
    },
  },
  "nord-vivid": {
    id: "nord-vivid",
    name: "Nord Vivid",
    canvasBg: "#2e3440",
    gradient: ["#2e3440", "#bf616a", "#ebcb8b", "#a3be8c", "#88c0d0", "#b48ead"],
    dye: {
      low: [0.75, 0.38, 0.42],
      mid: [0.92, 0.8, 0.55],
      high: [0.64, 0.75, 0.55],
      peak: [0.53, 0.75, 0.82],
    },
  },
};

export function getTheme(id: string): ThemeConfig {
  return THEMES[id] || THEMES[SITE_CONFIG.defaultTheme];
}
