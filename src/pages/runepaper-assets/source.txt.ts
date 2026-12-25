import type { APIRoute } from "astro";
import page from "../runepaper.astro?raw";

// Serve the preferred form for editing the GPL-covered browser studio alongside
// its production bundle, without turning the rest of smallSolutions into an asset.
const sources = import.meta.glob<string>("../../lib/runepaper/*", { eager: true, query: "?raw", import: "default" });

export const GET: APIRoute = () => {
  const files = { "src/pages/runepaper.astro": page, ...Object.fromEntries(Object.entries(sources)
    .map(([path, text]) => [path.replace("../../", "src/"), text])) };
  const notice = `RunePaper browser studio (GPL-3.0-only). See GPL-3.0.txt beside this file.
Community shaders and emblem: RunePaper (aa2a10e7aabc5cc65a90e6c73deceac09ca0f26f).
Beat clock, recipes and visual modulation: papertoy (63e767b873464a51380ec0501e642dd1d085d5d0).
Place these files in the smallSolutions Astro 5 project and use bun run build.
Modified 2026-12-23 for the browser: WebGL2/GLSL ES, Web Audio, Canvas 2D and an Astro studio page.
Modified 2026-12-24: Added WebGL2 3D Pipes, MilkDrop ping-pong feedback visualizer (milkdrop.ts), Tap Tempo BPM sync, Theater Mode, shareable preset links, and WebM clip recording.
Modified 2026-12-25: Adapted the PaperSuite launch playground's PaperX shader previews and added independent MilkDrop feedback decks and a blend compositor.
`;
  return new Response(notice + Object.entries(files).map(([path, text]) => `\n===== ${path} =====\n${text}`).join(""),
    { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
