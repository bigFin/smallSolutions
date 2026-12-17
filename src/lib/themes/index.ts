import { SITE_CONFIG } from "../config";

export interface ThemeConfig {
  id: string;
  name: string;
  tone: "Dark" | "Light";
  swatches: [string, string, string];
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
  "osaka-jade": {
    id: "osaka-jade",
    name: "Osaka Jade",
    tone: "Dark",
    swatches: ["#111c18", "#8ab994", "#d5bb84"],
    canvasBg: "#0e1815",
    gradient: ["#1c3028", "#354e3e", "#588b68", "#8ab994", "#a2af87", "#d5bb84"],
    dye: {
      low: [0.34, 0.56, 0.42],
      mid: [0.54, 0.73, 0.58],
      high: [0.64, 0.69, 0.53],
      peak: [0.84, 0.73, 0.52],
    },
  },
  "kanagawa": {
    id: "kanagawa",
    name: "Kanagawa",
    tone: "Dark",
    swatches: ["#1f1f28", "#7fb4ca", "#e6c384"],
    canvasBg: "#16161d",
    gradient: ["#2a2a37", "#2d4f67", "#6a9589", "#7fb4ca", "#e6c384", "#dcd7ba"],
    dye: {
      low: [0.22, 0.38, 0.48],
      mid: [0.42, 0.58, 0.54],
      high: [0.5, 0.71, 0.79],
      peak: [0.9, 0.76, 0.52],
    },
  },
  "everforest-dark": {
    id: "everforest-dark",
    name: "Everforest Dark",
    tone: "Dark",
    swatches: ["#232a2e", "#83c092", "#a7c080"],
    canvasBg: "#181d20",
    gradient: ["#2b3538", "#3d5249", "#6c8c6e", "#a7c080", "#83c092", "#dbbc7f"],
    dye: {
      low: [0.42, 0.56, 0.48],
      mid: [0.51, 0.75, 0.57],
      high: [0.65, 0.75, 0.5],
      peak: [0.86, 0.74, 0.5],
    },
  },
  "rose-vellum": {
    id: "rose-vellum",
    name: "Rose Vellum",
    tone: "Light",
    swatches: ["#faf4ed", "#907aa9", "#286983"],
    canvasBg: "#efe7dc",
    gradient: ["#dcd1c4", "#b7a3a9", "#907aa9", "#56949f", "#286983", "#b4637a"],
    dye: {
      low: [0.56, 0.48, 0.66],
      mid: [0.34, 0.58, 0.62],
      high: [0.16, 0.41, 0.51],
      peak: [0.71, 0.39, 0.48],
    },
  },
  "everforest-light": {
    id: "everforest-light",
    name: "Everforest Light",
    tone: "Light",
    swatches: ["#faf5e7", "#355a45", "#8a6228"],
    canvasBg: "#ede3c8",
    gradient: ["#d2c7ab", "#a8ad96", "#6c7f6c", "#476954", "#2e6b62", "#8a6228"],
    dye: {
      low: [0.52, 0.58, 0.49],
      mid: [0.27, 0.42, 0.34],
      high: [0.18, 0.42, 0.38],
      peak: [0.58, 0.42, 0.16],
    },
  },
};

export function getTheme(id: string): ThemeConfig {
  return THEMES[id] || THEMES[SITE_CONFIG.defaultTheme];
}
