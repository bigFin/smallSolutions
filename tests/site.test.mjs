import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  defaultPreset,
  engines,
  formatPresetHash,
  milkdropBlendModes,
  milkdropPresets,
  paperxPresets,
  parsePresetHash,
  pipeCameras,
  pipeJoints,
  pipeThemes,
  resolvePresetHash,
} from "../src/lib/runepaper/presets.ts";
import { DEFAULT_BPM, MAX_BPM, MIN_BPM, TapTempo, testBeat } from "../src/lib/runepaper/audio.ts";
import { MilkdropRenderer } from "../src/lib/runepaper/milkdrop.ts";
import { ClipRecorder } from "../src/lib/runepaper/recorder.ts";

const output = fileURLToPath(new URL("../dist/", import.meta.url));
const base = `${(process.env.PUBLIC_SITE_BASE || "/").replace(/\/$/, "")}/`;
const origin = "https://site.test";
const filesIn = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const path = join(directory, entry.name);
  return entry.isDirectory() ? filesIn(path) : [path];
});
const pages = filesIn(output).filter((file) => file.endsWith(".html"));

test("the site builds its main sections without publishing résumé routes or drafts", () => {
  for (const file of ["index.html", "projects/index.html", "writing/index.html"]) {
    assert.ok(existsSync(join(output, file)), file);
  }
  assert.ok(pages.length >= 3);
  assert.ok(!existsSync(join(output, "resume")));
  assert.ok(!existsSync(join(output, "docs")));
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    assert.match(html, /<title>\s*[^<\s][^<]*<\/title>/, `${page}: nonempty page title`);
    assert.equal((html.match(/<h1\b/g) || []).length, 1, `${page}: one main heading`);
    assert.match(html, /<main\b[^>]*id="main"/);
    assert.doesNotMatch(html, /href="[^"]*\/resume(?:\/|")/);
  }
});

test("GitHub Pages gets a custom 404 with recovery links that work from nested missing URLs", () => {
  const html = readFileSync(join(output, "404.html"), "utf8");
  const navigation = html.match(/<nav class="link-list" aria-label="[^"]+">([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(navigation);
  const links = [...navigation.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(links, [base, `${base}projects/`, `${base}writing/`]);
  const missingUrl = new URL(`${base}old/blog/missing-post/`, origin);
  for (const [, value] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    if (value.startsWith("#")) continue;
    const target = new URL(value.replaceAll("&amp;", "&"), missingUrl);
    if (target.origin !== origin) continue;
    assert.ok(target.pathname.startsWith(base), value);
    const path = join(output, decodeURIComponent(target.pathname.slice(base.length)), target.pathname.endsWith("/") ? "index.html" : "");
    assert.ok(existsSync(path), `404 resource breaks at a nested URL: ${value}`);
  }
});

test("local links, fragments, images, scripts, and styles resolve under the configured base", () => {
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    const url = new URL(base + relative(output, page).replace(/index\.html$/, ""), origin);
    const targets = [
      ...[...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((match) => match[1]),
      ...[...html.matchAll(/\bsrcset="([^"]+)"/g)].flatMap((match) =>
        match[1].split(",").map((candidate) => candidate.trim().split(/\s+/)[0])),
    ];
    for (const value of targets) {
      const target = new URL(value.replaceAll("&amp;", "&"), url);
      if (target.origin !== origin) continue;
      assert.ok(target.pathname.startsWith(base), `${page}: link escapes base: ${value}`);
      const path = join(output, decodeURIComponent(target.pathname.slice(base.length)), target.pathname.endsWith("/") ? "index.html" : "");
      assert.ok(existsSync(path), `${page}: missing target: ${value}`);
      if (target.hash && path.endsWith(".html")) {
        const id = decodeURIComponent(target.hash.slice(1));
        assert.ok(readFileSync(path, "utf8").includes(`id="${id}"`), `${page}: missing fragment: ${value}`);
      }
    }
  }
});

test("RunePaper Studio ships the original licensed catalog and a route-only browser runner", () => {
  const studioPath = join(output, "runepaper/index.html");
  const html = readFileSync(studioPath, "utf8");
  const home = readFileSync(join(output, "index.html"), "utf8");
  assert.ok(home.includes(`href="${base}runepaper/">RunePaper Studio</a>`));
  assert.match(html, /data-background-autostart="false"/);
  assert.doesNotMatch(home, /data-background-autostart=/);

  const ids = ["DriftField", "JadeRibbons", "RuneDodeca", "SolarisRings", "TideCaustics", "EverforestMist",
    "LiquidObsidian", "SynthGridHorizon", "BioluminescentReef", "SacredGeometry", "PrismCaustics", "VelvetAurora",
    "AnalogWaves", "CosmicNebula", "EmeraldCathedral", "CyberRain"];
  const picker = html.match(/<select\b[^>]*\bdata-rp-shader\b[^>]*>([\s\S]*?)<\/select>/)?.[1];
  assert.ok(picker, "shader picker is present at build time");
  assert.deepEqual([...picker.matchAll(/<option value="([^"]+)"/g)].map((match) => match[1]), ids);
  const assets = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+\.js)"/g)].map((match) => match[1]);
  const runner = assets.find((url) => url.startsWith(`${base}_astro/runepaper.`));
  assert.ok(runner, "studio script is bundled as a local asset");
  const script = readFileSync(join(output, runner.slice(base.length)), "utf8");
  for (const id of ids) assert.match(script, new RegExp(`"?id"?:\s*"${id}"`), `${id} is in the browser bundle`);
  for (const page of pages.filter((file) => file !== studioPath)) {
    assert.ok(!readFileSync(page, "utf8").includes(runner), "studio code is not loaded on other pages");
  }

  const license = readFileSync(join(output, "runepaper-assets/GPL-3.0.txt"), "utf8");
  assert.match(license, /GNU GENERAL PUBLIC LICENSE\s+Version 3/);
  const source = readFileSync(join(output, "runepaper-assets/source.txt"), "utf8");
  assert.match(source, /^Modified 2026-12-23 for the browser:/m);
  assert.match(source, /^Modified 2026-12-24:/m);
  const catalog = JSON.parse(source.match(/===== src\/lib\/runepaper\/community\.json =====\n([\s\S]*?)\n=====/)?.[1]);
  assert.deepEqual(catalog.map(({ id }) => id), ids);
  assert.ok(catalog.every(({ author, license, source }) => author === "RunePaper" && license === "GPL-3.0-only" &&
    /SPDX-License-Identifier: GPL-3.0-only/.test(source) && /void mainImage\(/.test(source)));
  // Concatenated source bytes, in catalog order, copied from RunePaper aa2a10e7.
  assert.equal(createHash("sha256").update(catalog.map(({ source }) => source).join("")).digest("hex"),
    "450af61bb8b5b548304e899d40777474325c7e1fb073d18976b9a442f4e7784a");
  for (const file of ["audio.ts", "emblem.ts", "milkdrop.ts", "paperx.glsl", "paperx.ts", "pipes.ts", "presets.ts", "recipes.glsl", "recorder.ts", "renderer.ts", "studio.ts", "visuals.glsl"]) {
    assert.ok(source.includes(`===== src/lib/runepaper/${file} =====`), `source.txt includes ${file}`);
  }
});

test("RunePaper ships four WebGL2 engine previews, Tap BPM, Theater Mode, preset links, and WebM recording", () => {
  const html = readFileSync(join(output, "runepaper/index.html"), "utf8");
  assert.deepEqual([...engines], ["glsl", "pipes", "milkdrop", "paperx"]);
  assert.match(html, /interactive WebGL2 previews of the native Linux PaperSuite engines/);
  assert.match(html, /data-rp-engine="glsl" aria-pressed="true"/);
  assert.match(html, /data-rp-engine="pipes" aria-pressed="false"/);
  assert.match(html, /data-rp-engine="milkdrop" aria-pressed="false"/);
  assert.match(html, /<canvas\b[^>]*\bdata-rp-pipes\b[^>]*\bhidden\b/);
  assert.match(html, /data-rp-pipes-panel\b[^>]*\bhidden\b/);
  assert.match(html, /<canvas\b[^>]*\bdata-rp-milkdrop\b[^>]*\bhidden\b/);
  assert.match(html, /data-rp-milkdrop-panel\b[^>]*\bhidden\b/);
  assert.match(html, /data-rp-engine="paperx" aria-pressed="false"/);
  assert.match(html, /<canvas\b[^>]*\bdata-rp-paperx\b[^>]*\bhidden\b/);
  assert.match(html, /data-rp-paperx-panel\b[^>]*\bhidden\b/);

  const themePicker = html.match(/<select\b[^>]*\bdata-rp-pipes-theme\b[^>]*>([\s\S]*?)<\/select>/)?.[1];
  assert.ok(themePicker, "3D Pipes theme picker is present");
  assert.deepEqual(
    [...themePicker.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]),
    ["classic", "everforest", "cyber", "nord", "jade", "copper", "sunset", "tokyo", "vapor"],
  );
  assert.deepEqual(pipeThemes.map(([id]) => id),
    ["classic", "everforest", "cyber", "nord", "jade", "copper", "sunset", "tokyo", "vapor"]);

  const jointPicker = html.match(/<select\b[^>]*\bdata-rp-pipes-joints\b[^>]*>([\s\S]*?)<\/select>/)?.[1];
  assert.ok(jointPicker, "3D Pipes joint style picker is present");
  assert.deepEqual([...jointPicker.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]), ["classic", "mixed", "teapot"]);
  assert.deepEqual(pipeJoints.map(([id]) => id), ["classic", "mixed", "teapot"]);

  const cameraPicker = html.match(/<select\b[^>]*\bdata-rp-pipes-camera\b[^>]*>([\s\S]*?)<\/select>/)?.[1];
  assert.ok(cameraPicker, "3D Pipes camera mode picker is present");
  assert.deepEqual([...cameraPicker.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]), ["orbit", "drift", "static"]);
  assert.deepEqual(pipeCameras.map(([id]) => id), ["orbit", "drift", "static"]);

  assert.match(html, /data-rp-pipes-wireframe/);
  assert.match(html, /data-rp-pipes-audio\b[^>]*\bchecked\b/);
  assert.match(html, /data-rp-pipes-reset/);

  // MilkDrop Dual-Deck presets & Post-FX controls
  const expectedMilkdrop = [
    "warp-tunnel",
    "kaleido-bloom",
    "spiral-vortex",
    "neon-rings",
    "cyber-lattice",
    "plasma-lotus",
    "liquid-prism",
    "deep-nebula",
  ];
  assert.deepEqual(milkdropPresets.map(([id]) => id), expectedMilkdrop);
  const deckAPicker = html.match(/<select\b[^>]*\bdata-rp-milkdrop-a\b[^>]*>([\s\S]*?)<\/select>/)?.[1];
  const deckBPicker = html.match(/<select\b[^>]*\bdata-rp-milkdrop-b\b[^>]*>([\s\S]*?)<\/select>/)?.[1];
  assert.ok(deckAPicker, "MilkDrop Deck A picker is present");
  assert.ok(deckBPicker, "MilkDrop Deck B picker is present");
  assert.deepEqual([...deckAPicker.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]), expectedMilkdrop);
  assert.deepEqual([...deckBPicker.matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]), ["off", ...expectedMilkdrop]);
  assert.match(deckBPicker, /value="off" selected/);
  const blendPicker = html.match(/<select\b[^>]*\bdata-rp-milkdrop-blend\b[^>]*\bdisabled\b[^>]*>([\s\S]*?)<\/select>/)?.[1];
  assert.ok(blendPicker);
  assert.deepEqual([...blendPicker.matchAll(/<option value="([^"]+)"[^>]*>([^<]+)<\/option>/g)].map((m) => m.slice(1)), milkdropBlendModes);
  assert.match(html, /data-rp-milkdrop-mix type="range" min="0" max="1" step="0.01"[^>]*\bdisabled\b/);
  assert.match(html, /data-rp-milkdrop-auto\b/);
  assert.match(html, /data-rp-milkdrop-bloom\b[^>]*\bchecked\b/);
  assert.match(html, /data-rp-milkdrop-mirror\b/);
  assert.match(html, /data-rp-milkdrop-kaleido\b/);
  assert.match(html, /data-rp-milkdrop-reset\b/);
  const hacks = html.match(/<select\b[^>]*\bdata-rp-paperx-preset\b[^>]*>([\s\S]*?)<\/select>/)?.[1];
  assert.ok(hacks);
  assert.deepEqual([...hacks.matchAll(/<option value="([^"]+)"[^>]*>([^<]+)<\/option>/g)].map((m) => m.slice(1)), paperxPresets);
  assert.match(hacks, /value="hypertorus" selected/);

  // Tap Tempo BPM Sync controls
  assert.match(html, /data-rp-tap\b/);
  assert.match(html, /data-rp-bpm\b[^>]*>124 BPM</);

  // Theater / Zen mode controls
  assert.match(html, /data-rp-theater\b[^>]*aria-pressed="false"/);
  assert.match(html, /data-rp-theater-exit\b[^>]*\bhidden\b/);

  // Shareable preset link + toast + WebM clip recorder controls
  assert.match(html, /data-rp-copy-link/);
  assert.match(html, /data-rp-toast\b[^>]*\bhidden\b/);
  assert.match(html, /data-rp-record\b[^>]*aria-pressed="false"/);
  assert.match(html, /data-rp-record-note\b[^>]*\bhidden\b/);

  // Inspect bundled client script for engine, recorder, MilkDrop, Tap BPM, and theater wiring
  const assets = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+\.js)"/g)].map((match) => match[1]);
  const runner = assets.find((url) => url.startsWith(`${base}_astro/runepaper.`));
  assert.ok(runner);
  const script = readFileSync(join(output, runner.slice(base.length)), "utf8");
  assert.match(script, /captureStream\(60\)/, "recorder captures 60fps canvas stream");
  assert.match(script, /MediaRecorder/, "recorder uses MediaRecorder");
  assert.match(script, /video\/webm/, "recorder targets video/webm");
  assert.match(script, /rp-theater-lock/, "theater mode toggles viewport scroll lock");
  assert.match(script, /Clip recording cancelled on engine switch/, "engine switch cancels active clip recording");
  assert.match(script, /deleteVertexArray/, "PipesRenderer/MilkdropRenderer dispose() releases WebGL VAOs");
  assert.match(script, /deleteFramebuffer/, "MilkdropRenderer.dispose() releases ping-pong WebGL FBOs");
});

test("RunePaper preset URL hash round-trips cleanly and sanitizes unknown or malicious params", () => {
  const glslHash = formatPresetHash({
    ...defaultPreset,
    engine: "glsl",
    shader: "CyberRain",
    recipe: "prism-bloom",
    style: "aurora",
    strength: 85,
    brightness: 90,
    watermark: true,
  });
  assert.equal(glslHash, "#engine=glsl&shader=CyberRain&recipe=prism-bloom&style=aurora&strength=85&brightness=90&watermark=1");
  assert.deepEqual(parsePresetHash(glslHash), {
    engine: "glsl",
    shader: "CyberRain",
    recipe: "prism-bloom",
    style: "aurora",
    strength: 85,
    brightness: 90,
    watermark: true,
  });

  const pipesHash = formatPresetHash({
    ...defaultPreset,
    engine: "pipes",
    theme: "everforest",
    joints: "teapot",
    camera: "drift",
    wireframe: true,
    pipesAudio: false,
    brightness: 80,
  });
  assert.equal(pipesHash, "#engine=pipes&theme=everforest&joints=teapot&camera=drift&wireframe=1&audio=0&brightness=80");
  assert.deepEqual(parsePresetHash(pipesHash), {
    engine: "pipes",
    theme: "everforest",
    joints: "teapot",
    camera: "drift",
    wireframe: true,
    pipesAudio: false,
    brightness: 80,
  });

  const milkdropHash = formatPresetHash({
    ...defaultPreset,
    engine: "milkdrop",
    deckA: "spiral-vortex",
    deckB: "liquid-prism",
    crossfade: 45,
    autoCrossfade: true,
    bloom: false,
    mirror: true,
    kaleido: true,
    brightness: 85,
  });
  assert.equal(
    milkdropHash,
    "#engine=milkdrop&decka=spiral-vortex&deckb=liquid-prism&mix=45&auto=1&bloom=0&mirror=1&kaleido=1&brightness=85",
  );
  assert.deepEqual(parsePresetHash(milkdropHash), {
    engine: "milkdrop",
    deckA: "spiral-vortex",
    deckB: "liquid-prism",
    crossfade: 45,
    autoCrossfade: true,
    bloom: false,
    mirror: true,
    kaleido: true,
    brightness: 85,
  });

  // Unknown, malformed, out-of-range, and malicious values are safely ignored
  const hostile = "#engine=evil&shader=<script>alert(1)</script>&recipe=../../etc&style=Aurora&theme=vapor&joints=teapot&camera=bogus&decka=bad-preset&deckb=deep-nebula&mix=150&auto=yes&bloom=maybe&kaleido=2&strength=999&brightness=-5&wireframe=yes&__proto__=polluted&constructor=bad&unknown=1";
  const parsed = parsePresetHash(hostile);
  assert.deepEqual(parsed, { style: "aurora", theme: "vapor", joints: "teapot", deckB: "deep-nebula" });
  assert.equal(({}).polluted, undefined);
  assert.deepEqual(parsePresetHash(`#${"a=1&".repeat(200)}`), {});
  assert.deepEqual(parsePresetHash("#not-a-query"), {});

  // Resolving a minimal preset resets omitted optional fields to canonical defaults
  const minimalMilkdrop = resolvePresetHash("#engine=milkdrop&decka=plasma-lotus");
  assert.deepEqual(minimalMilkdrop, {
    ...defaultPreset,
    engine: "milkdrop",
    deckA: "plasma-lotus",
    deckB: "off",
    crossfade: 0,
    autoCrossfade: false,
    bloom: true,
    mirror: false,
    kaleido: false,
    brightness: 100,
    watermark: false,
  });

  const minimalPipes = resolvePresetHash("#engine=pipes&theme=nord");
  assert.deepEqual(minimalPipes, {
    ...defaultPreset,
    engine: "pipes",
    theme: "nord",
    joints: "mixed",
    camera: "orbit",
    wireframe: false,
    pipesAudio: true,
    brightness: 100,
    watermark: false,
  });

  const minimalGlsl = resolvePresetHash("#engine=glsl&shader=CyberRain&recipe=prism-bloom");
  assert.deepEqual(minimalGlsl, {
    ...defaultPreset,
    engine: "glsl",
    shader: "CyberRain",
    recipe: "prism-bloom",
    style: "off",
    strength: 75,
    brightness: 100,
    watermark: false,
  });

  assert.equal(resolvePresetHash("#unknown=1"), null);
  assert.equal(resolvePresetHash(""), null);
});

test("PaperX and every dual-deck blend mode survive a share-link round trip", () => {
  for (const [hack] of paperxPresets) {
    const state = { ...defaultPreset, engine: "paperx", hack, brightness: 68, watermark: true };
    const hash = formatPresetHash(state);
    assert.equal(hash, `#engine=paperx&hack=${hack}&brightness=68&watermark=1`);
    assert.deepEqual(resolvePresetHash(hash), state);
  }
  for (const [blend] of milkdropBlendModes) {
    for (const crossfade of [0, 43, 100]) {
      const state = { ...defaultPreset, engine: "milkdrop", deckB: "plasma-lotus", blend, crossfade };
      assert.deepEqual(resolvePresetHash(formatPresetHash(state)), state);
    }
  }
  const off = { ...defaultPreset, engine: "milkdrop", blend: "add", crossfade: 50 };
  assert.deepEqual(resolvePresetHash(formatPresetHash(off)), off);
  assert.deepEqual(parsePresetHash("#engine=paperx&hack=%3Cscript%3E&blend=__proto__"), { engine: "paperx" });
  assert.equal(resolvePresetHash("#engine=paperx&hack=bogus").hack, "hypertorus");
  assert.equal(resolvePresetHash("#engine=milkdrop&mix=50").deckB, "kaleido-bloom");
  assert.equal(resolvePresetHash("#engine=milkdrop&auto=1").deckB, "kaleido-bloom");
  assert.equal(resolvePresetHash("#engine=milkdrop&deckb=kaleido-bloom").crossfade, 0);
});

test("TapTempo averages 4-8 taps, clamps 40..240 BPM, resets after idle gaps, and syncs testBeat phase", () => {
  const tapper = new TapTempo();
  assert.equal(tapper.bpm, DEFAULT_BPM);

  // Tap 1 sets anchor without locking a new BPM yet
  const first = tapper.tap(1000);
  assert.equal(first.locked, false);
  assert.equal(first.taps, 1);
  assert.equal(first.downbeatMs, 1000);

  // 5 taps at 500ms intervals => exact 120 BPM
  let last = first;
  for (let i = 1; i <= 4; i++) {
    last = tapper.tap(1000 + i * 500);
  }
  assert.equal(last.locked, true);
  assert.equal(last.taps, 5);
  assert.equal(last.bpm, 120);

  // Sliding window caps at 8 taps and adapts to a new tempo (400ms => 150 BPM)
  let t = 3000;
  for (let i = 0; i < 8; i++) {
    t += 400;
    last = tapper.tap(t);
  }
  assert.equal(last.taps, 8);
  assert.equal(last.bpm, 150);

  // Idle pause > 2.2s starts a fresh tap series
  const afterPause = tapper.tap(t + 3000);
  assert.equal(afterPause.taps, 1);
  assert.equal(afterPause.locked, false);
  assert.equal(afterPause.bpm, 150);

  // Fast taps clamp to MAX_BPM (240)
  const fast = tapper.tap(t + 3100); // 100ms => 600 BPM -> clamped 240
  assert.equal(fast.bpm, MAX_BPM);

  // Slow taps within reset window clamp to MIN_BPM (40)
  tapper.reset();
  tapper.tap(10000);
  const slow = tapper.tap(11900); // 1900ms => ~31.6 BPM -> clamped 40
  assert.equal(slow.bpm, MIN_BPM);

  // testBeat respects tapped BPM and downbeat phase
  const bpm = 150; // 0.4s per beat
  const atDownbeat = testBeat(0, 0.016, bpm);
  const atMidBeat = testBeat(0.2, 0.016, bpm);
  const atSecondBeat = testBeat(0.402, 0.016, bpm);
  assert.equal(atDownbeat.beat, 1);
  assert.equal(atDownbeat.bass, 1);
  assert.ok(atMidBeat.beat < 0.1, "mid-beat decays below 0.1");
  assert.equal(atSecondBeat.beat, 1, "second beat hits onset right at 60/bpm");
  assert.equal(atSecondBeat.bass, 1);
});

test("MilkdropRenderer.dispose() deletes all FBOs, textures, buffers, VAOs, and programs cleanly", () => {
  function createMockWebGL2(contextLost = false) {
    let lost = contextLost;
    let nextId = 1;
    const deleted = {
      framebuffers: [],
      textures: [],
      buffers: [],
      vaos: [],
      programs: [],
      shaders: [],
    };
    const gl = {
      VERTEX_SHADER: 0x8b31,
      FRAGMENT_SHADER: 0x8b30,
      COMPILE_STATUS: 0x8b81,
      LINK_STATUS: 0x8b82,
      ARRAY_BUFFER: 0x8892,
      STATIC_DRAW: 0x88e4,
      FLOAT: 0x1406,
      TEXTURE_2D: 0x0de1,
      TEXTURE0: 0x84c0,
      TEXTURE1: 0x84c1,
      TEXTURE2: 0x84c2,
      TEXTURE_MIN_FILTER: 0x2801,
      TEXTURE_MAG_FILTER: 0x2800,
      TEXTURE_WRAP_S: 0x2802,
      TEXTURE_WRAP_T: 0x2803,
      LINEAR: 0x2601,
      CLAMP_TO_EDGE: 0x812f,
      R8: 0x8229,
      RED: 0x1903,
      RGBA: 0x1908,
      RGBA8: 0x8058,
      RGBA16F: 0x881a,
      HALF_FLOAT: 0x140b,
      UNSIGNED_BYTE: 0x1401,
      FRAMEBUFFER: 0x8d40,
      COLOR_ATTACHMENT0: 0x8ce0,
      FRAMEBUFFER_COMPLETE: 0x8cd5,
      COLOR_BUFFER_BIT: 0x4000,
      TRIANGLES: 0x0004,
      setLost(v) { lost = v; },
      isContextLost() { return lost; },
      getExtension() { return null; },
      createShader() { return { kind: "shader", id: nextId++ }; },
      shaderSource() {},
      compileShader() {},
      getShaderParameter() { return true; },
      getShaderInfoLog() { return ""; },
      deleteShader(s) { deleted.shaders.push(s); },
      createProgram() { return { kind: "program", id: nextId++ }; },
      attachShader() {},
      linkProgram() {},
      detachShader() {},
      getProgramParameter() { return true; },
      getProgramInfoLog() { return ""; },
      getUniformLocation(_p, name) { return { name }; },
      deleteProgram(p) { deleted.programs.push(p); },
      createVertexArray() { return { kind: "vao", id: nextId++ }; },
      bindVertexArray() {},
      deleteVertexArray(v) { deleted.vaos.push(v); },
      createBuffer() { return { kind: "buffer", id: nextId++ }; },
      bindBuffer() {},
      bufferData() {},
      enableVertexAttribArray() {},
      vertexAttribPointer() {},
      deleteBuffer(b) { deleted.buffers.push(b); },
      createTexture() { return { kind: "texture", id: nextId++ }; },
      activeTexture() {},
      bindTexture() {},
      texParameteri() {},
      texImage2D() {},
      texSubImage2D() {},
      deleteTexture(t) { deleted.textures.push(t); },
      createFramebuffer() { return { kind: "fbo", id: nextId++ }; },
      bindFramebuffer() {},
      framebufferTexture2D() {},
      checkFramebufferStatus() { return 0x8cd5; },
      deleteFramebuffer(f) { deleted.framebuffers.push(f); },
      useProgram() {},
      viewport() {},
      clearColor() {},
      clear() {},
      uniform1i() {},
      uniform1f() {},
      uniform2f() {},
      uniform4f() {},
      drawArrays() {},
    };
    return { gl, deleted };
  }

  const origDpr = globalThis.devicePixelRatio;
  globalThis.devicePixelRatio = 1;
  try {
    const { gl, deleted } = createMockWebGL2(false);
    const canvas = {
      width: 640,
      height: 360,
      clientWidth: 640,
      clientHeight: 360,
      getContext(kind) { return kind === "webgl2" ? gl : null; },
    };
    const renderer = new MilkdropRenderer(canvas);
    const fakeAudio = { hasTexture: false, pixels: new Uint8Array(1024) };
    const fakeSignal = testBeat(0, 0.016, 124);
    const options = {
      deckA: "warp-tunnel",
      deckB: "kaleido-bloom",
      blend: "mix",
      crossfade: 0.5,
      autoCrossfade: false,
      bloom: true,
      mirror: false,
      kaleido: true,
      brightness: 1,
    };
    renderer.draw(1 / 60, 640, fakeAudio, fakeSignal, { ...options, deckB: "off" });
    assert.equal(deleted.framebuffers.length, 0);
    renderer.draw(1 / 60, 640, fakeAudio, fakeSignal, options);
    renderer.draw(1 / 60, 640, fakeAudio, fakeSignal, { ...options, deckB: "off" });
    assert.equal(deleted.framebuffers.length, 2, "disabling Deck B releases its targets immediately");
    assert.equal(deleted.textures.length, 2);
    renderer.draw(1 / 60, 640, fakeAudio, fakeSignal, options);

    assert.equal(renderer.isDisposed, false);
    renderer.dispose();
    assert.equal(renderer.isDisposed, true);
    assert.equal(deleted.framebuffers.length, 6, "deletes both decks' FBOs, including the retired Deck B pair");
    assert.equal(deleted.textures.length, 7, "deletes both decks' feedback textures and the shared audio texture");
    assert.equal(new Set(deleted.framebuffers).size, 6, "never deletes the same framebuffer twice");
    assert.equal(deleted.buffers.length, 1, "deletes fullscreen triangle VBO");
    assert.equal(deleted.vaos.length, 1, "deletes fullscreen VAO");
    assert.equal(deleted.programs.length, 2, "deletes warp and display WebGL programs");

    // Second dispose() call is a safe no-op
    renderer.dispose();
    assert.equal(deleted.framebuffers.length, 6);
    assert.equal(deleted.programs.length, 2);

    // Context-lost dispose skips GL deletes without throwing
    const lostEnv = createMockWebGL2(false);
    const lostCanvas = {
      width: 320,
      height: 180,
      clientWidth: 320,
      clientHeight: 180,
      getContext(kind) { return kind === "webgl2" ? lostEnv.gl : null; },
    };
    const lostRenderer = new MilkdropRenderer(lostCanvas);
    lostEnv.gl.setLost(true);
    lostRenderer.dispose();
    assert.equal(lostRenderer.isDisposed, true);
    assert.equal(lostEnv.deleted.framebuffers.length, 0);
    assert.equal(lostEnv.deleted.programs.length, 0);
  } finally {
    globalThis.devicePixelRatio = origDpr;
  }
});

test("ClipRecorder cleans stream tracks on constructor error and isolates overlapping sessions", () => {
  const saved = [];
  const errors = [];
  const states = [];
  const streams = [];
  const recorders = [];
  let shouldThrowCtor = false;

  const orig = {
    MediaRecorder: globalThis.MediaRecorder,
    HTMLCanvasElement: globalThis.HTMLCanvasElement,
    document: globalThis.document,
    createObjectURL: URL.createObjectURL,
    revokeObjectURL: URL.revokeObjectURL,
  };

  class MockCanvas {
    constructor() { this.width = 0; this.height = 0; }
    getContext() {
      return { clearRect() {}, drawImage() {}, save() {}, restore() {} };
    }
    captureStream() {
      let stopped = false;
      const track = { get stopped() { return stopped; }, stop() { stopped = true; } };
      const stream = { track, getTracks() { return [track]; } };
      streams.push(stream);
      return stream;
    }
  }

  class MockMediaRecorder {
    static isTypeSupported(mime) { return mime === "video/webm"; }
    constructor(stream) {
      if (shouldThrowCtor) throw new Error("codec init failed");
      this.stream = stream;
      this.state = "inactive";
      this.ondataavailable = null;
      this.onerror = null;
      this.onstop = null;
      recorders.push(this);
    }
    start() { this.state = "recording"; }
    stop() { this.state = "inactive"; }
  }

  try {
    globalThis.HTMLCanvasElement = MockCanvas;
    globalThis.MediaRecorder = MockMediaRecorder;
    globalThis.document = {
      createElement(tag) {
        if (tag === "canvas") return new MockCanvas();
        return { style: {}, click() {}, remove() {} };
      },
      body: { append() {} },
    };
    URL.createObjectURL = () => "blob:test-clip";
    URL.revokeObjectURL = () => {};

    const sourceCanvas = { width: 320, height: 180 };
    const recorder = new ClipRecorder({
      onStateChange: (rec, rem) => states.push([rec, rem]),
      onSaved: (file) => saved.push(file),
      onError: (msg) => errors.push(msg),
    });
    assert.equal(recorder.supported, true);

    // 1. MediaRecorder constructor failure must still stop captured stream tracks
    shouldThrowCtor = true;
    assert.equal(recorder.start(sourceCanvas, null, "broken"), false);
    assert.equal(streams.length, 1);
    assert.equal(streams[0].track.stopped, true, "stream track stopped when MediaRecorder constructor throws");
    assert.equal(recorder.recording, false);
    assert.equal(errors.length, 1);

    // 2. Delayed async onstop from a cancelled session must not disturb a newer session
    shouldThrowCtor = false;
    assert.equal(recorder.start(sourceCanvas, null, "first"), true);
    const firstRec = recorders[0];
    const firstStream = streams[1];
    firstRec.ondataavailable?.({ data: new Blob(["first-data"]) });
    recorder.cancel();
    assert.equal(firstStream.track.stopped, true);
    assert.equal(recorder.recording, false);

    assert.equal(recorder.start(sourceCanvas, null, "second"), true);
    const secondRec = recorders[1];
    const secondStream = streams[2];
    secondRec.ondataavailable?.({ data: new Blob(["second-data"]) });

    // Fire stale onstop from session 1 while session 2 is active
    firstRec.onstop?.();
    assert.equal(recorder.recording, true, "stale onstop does not stop newer recording session");
    assert.equal(secondStream.track.stopped, false, "stale onstop does not stop newer stream tracks");
    assert.deepEqual(saved, [], "cancelled session does not trigger download");

    // Now stop session 2 normally and complete its onstop
    recorder.stop();
    secondRec.onstop?.();
    assert.equal(recorder.recording, false);
    assert.equal(secondStream.track.stopped, true);
    assert.deepEqual(saved, ["runepaper-second-8s.webm"]);
  } finally {
    globalThis.MediaRecorder = orig.MediaRecorder;
    globalThis.HTMLCanvasElement = orig.HTMLCanvasElement;
    globalThis.document = orig.document;
    URL.createObjectURL = orig.createObjectURL;
    URL.revokeObjectURL = orig.revokeObjectURL;
  }
});

test("RunePaper exposes all recipes and styles, and its audio controls start off", () => {
  const html = readFileSync(join(output, "runepaper/index.html"), "utf8");
  assert.deepEqual([...html.matchAll(/data-recipe="([^"]+)"/g)].map((match) => match[1]), ["off", "soft-glow", "pulse-zoom",
    "heat-shift", "impact-flash", "shock-ring", "prism-bloom", "bass-ripple", "kaleido-pulse", "film-grain", "radial-blur"]);
  const style = html.match(/<select\b[^>]*\bdata-rp-style\b[^>]*>([\s\S]*?)<\/select>/)?.[1];
  assert.ok(style);
  assert.deepEqual([...style.matchAll(/>([^<>]+)<\/option>/g)].map((match) => match[1]),
    ["Off", "Blend", "Pulse", "Drift", "Strobe", "Heat", "Aurora", "Liquid", "Prism", "Vortex"]);
  assert.match(html, /data-rp-test aria-pressed="false"/);
  assert.match(html, /data-rp-mic aria-pressed="false"/);
  assert.match(html, /data-rp-stop disabled/);
  assert.match(html, /data-rp-watermark hidden/);
  assert.match(html, /nix run github:bigFin\/runepaper/);
  for (const repo of ["runepaper", "papertoy", "paperpipes", "paperdrop", "paperx"]) {
    assert.ok(html.includes(`href="https://github.com/bigFin/${repo}"`));
  }
});

test("project images are local, responsive, described, and dimensioned", () => {
  const projectPages = pages.filter((page) => relative(output, page).startsWith("projects/"));
  for (const page of [join(output, "index.html"), ...projectPages]) {
    const html = readFileSync(page, "utf8");
    const images = [...html.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
    assert.ok(images.length > 0, `${page}: project imagery is present`);
    for (const image of images) {
      const attributes = Object.fromEntries([...image.matchAll(/([\w:-]+)="([^"]*)"/g)]
        .map((match) => [match[1], match[2]]));
      assert.ok(attributes.src.startsWith(`${base}_astro/`), `${page}: self-hosted image`);
      assert.ok(attributes.alt.trim(), `${page}: meaningful alternative text`);
      assert.ok(Number(attributes.width) > 0 && Number(attributes.height) > 0, `${page}: intrinsic dimensions`);
      assert.ok(attributes.srcset && attributes.sizes, `${page}: responsive sources`);
    }
    if (page === join(output, "index.html") || page === join(output, "projects/index.html")) {
      assert.ok(images.every((image) => image.includes('loading="lazy"')), `${page}: previews load lazily`);
      continue;
    }
    const cover = html.match(/<figure class="detail-page__cover">([\s\S]*?)<\/figure>/)?.[1];
    assert.ok(cover, `${page}: project cover`);
    assert.match(cover, /loading="eager"/);
    assert.match(cover, /<figcaption>/);
    assert.match(cover, /<a\b[^>]*class="project-image-link"[^>]*aria-label="[^"]+"/);
    for (const [, figure] of html.matchAll(/<figure class="project-gallery__figure[^\"]*">([\s\S]*?)<\/figure>/g)) {
      assert.match(figure, /loading="lazy"/, `${page}: gallery images load lazily`);
      assert.match(figure, /<figcaption>/, `${page}: gallery images have captions`);
      assert.match(figure, /<a\b[^>]*class="project-image-link"[^>]*aria-label="[^"]+"/, `${page}: named full-size image link`);
    }
  }
});

test("project image viewers enhance full-size links without replacing their fallback", () => {
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    const isProjectDetail = /^projects\/[^/]+\/index\.html$/.test(relative(output, page));
    const dialogs = [...html.matchAll(/<dialog\b([^>]*)>([\s\S]*?)<\/dialog>/g)]
      .filter((match) => /\bclass="image-viewer"/.test(match[1]));
    assert.equal(dialogs.length, Number(isProjectDetail), `${page}: viewer only on project details`);
    if (!isProjectDetail) continue;

    const [, attributes, dialog] = dialogs[0];
    assert.doesNotMatch(attributes, /(?:^|\s)open(?:\s|=|$)/, `${page}: viewer starts closed`);
    const titleId = attributes.match(/\baria-labelledby="([^"]+)"/)?.[1];
    assert.ok(titleId, `${page}: named dialog`);
    assert.ok(dialog.includes(`id="${titleId}"`), `${page}: dialog name resolves`);
    for (const mode of ["fit", "actual"]) {
      const button = [...dialog.matchAll(/<button\b[^>]*>/g)]
        .find((match) => match[0].includes(`data-image-viewer-mode="${mode}"`))?.[0];
      assert.ok(button, `${page}: ${mode} sizing control`);
      assert.match(button, /\baria-pressed="(?:true|false)"/, `${page}: exposed sizing state`);
    }
    assert.match(dialog, /<button\b[^>]*\bdata-image-viewer-close(?:\s|=|>)/, `${page}: close control`);
    const stage = dialog.match(/<[^>]*\bclass="image-viewer__stage"[^>]*>/)?.[0];
    assert.ok(stage, `${page}: image viewport`);
    assert.match(stage, /\btabindex="0"/, `${page}: keyboard-scrollable viewport`);
    assert.match(stage, /\brole="region"/, `${page}: viewport semantics`);
    assert.match(stage, /\baria-label="[^"]+"/, `${page}: named viewport`);

    for (const [, link] of html.matchAll(/<a\b([^>]*\bclass="project-image-link"[^>]*)>/g)) {
      assert.match(link, /\bhref="[^"]+"/, `${page}: ordinary image link survives without JavaScript`);
      assert.match(link, /\bdata-image-width="[1-9]\d*"/, `${page}: original image width`);
      assert.match(link, /\bdata-image-height="[1-9]\d*"/, `${page}: original image height`);
    }
  }
});

test("the self-hosted reading and display fonts are published with their licenses", () => {
  for (const name of ["gallant", "ibm-plex-sans-regular", "ibm-plex-sans-italic", "ibm-plex-sans-semibold"]) {
    const font = filesIn(output).find((file) => new RegExp(`/${name}\\.[^/]+\\.woff2$`).test(file));
    assert.ok(font, `bundled ${name} WOFF2 font`);
    assert.equal(readFileSync(font).toString("ascii", 0, 4), "wOF2");
  }
  assert.match(readFileSync(join(output, "fonts/gallant-LICENSE.txt"), "utf8"), /BSD 2-Clause License/);
  assert.match(readFileSync(join(output, "fonts/ibm-plex-sans-LICENSE.txt"), "utf8"), /SIL OPEN FONT LICENSE Version 1\.1/);
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    for (const name of ["gallant", "ibm-plex-sans-regular"]) {
      assert.match(html, new RegExp(`<link[^>]*rel="preload"[^>]*href="${base}_astro/${name}\\.[^"]+\\.woff2"[^>]*as="font"`),
        `${page}: preload the reading and display faces`);
    }
  }
});

test("page typography separates reading text from display headings", () => {
  const css = filesIn(output).filter((file) => file.endsWith(".css"))
    .map((file) => readFileSync(file, "utf8")).join("\n");
  assert.match(css, /--font-body:\s*["']?IBM Plex Sans/);
  assert.match(css, /--font-heading:\s*["']?Sun Gallant/);
  assert.match(css, /body\s*\{[^}]*font-family:\s*var\(--font-body\)/);
  assert.match(css, /h1(?:\s*,\s*h[1-6])+\s*\{[^}]*font-family:\s*var\(--font-heading\)/);
  assert.match(css, /code(?:\s*,\s*(?:kbd|pre|samp))+\s*\{[^}]*font-family:\s*var\(--font-code\)/);
});

test("the site keeps email contact and exposes top studio and background controls", () => {
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    const isHome = page === join(output, "index.html");
    assert.match(html, /href="mailto:fsmall90@gmail\.com"/);
    assert.match(html, /href="#background" data-open-background/);
    assert.match(html, /id="quick-music-toggle"/);
    assert.match(html, /id="quick-stage-toggle"/);
    assert.match(html, /<details id="background" class="shader-controls"[^>]*>/);
    assert.doesNotMatch(html, /<details id="background"[^>]*\bopen\b/);
    assert.match(html, /id="audio-off"[^>]*aria-pressed="true"/);
    assert.equal(html.includes("data-home-stage"), isHome, `${page}: home visualizer stage only on homepage`);
    assert.ok(
      html.indexOf('class="studio-deck"') < html.indexOf('class="site-header"'),
      `${page}: studio deck renders above the site header`,
    );
  }
});

test("writing pages link to their neighbours in the index order without wrapping at the ends", () => {
  const index = readFileSync(join(output, "writing/index.html"), "utf8");
  const slugs = [...index.matchAll(/href="[^"]*\/writing\/([^"/]+)\/"/g)].map((match) => match[1]);
  assert.ok(slugs.length > 1);
  for (const [position, slug] of slugs.entries()) {
    const html = readFileSync(join(output, "writing", slug, "index.html"), "utf8");
    const nav = html.match(/<nav class="writing-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav, `${slug}: end-of-post navigation`);
    const links = [...nav.matchAll(/href="([^"]+)" rel="(prev|next)"/g)];
    const expected = [];
    if (position > 0) expected.push([`${base}writing/${slugs[position - 1]}/`, "prev"]);
    if (position < slugs.length - 1) expected.push([`${base}writing/${slugs[position + 1]}/`, "next"]);
    assert.deepEqual(links.map((match) => [match[1], match[2]]), expected, slug);
  }
});

test("the four Nepal posts retain their dates, source links, and local photographs", () => {
  const posts = [
    ["2015-himalayan-earthquake", "2015-04-28", 10],
    ["high-up-in-the-hills", "2015-02-18", 16],
    ["swayambhunath", "2015-02-18", 9],
    ["down-the-rabbit-hole", "2015-02-10", 2],
  ];
  for (const [slug, date, count] of posts) {
    const html = readFileSync(join(output, "writing", slug, "index.html"), "utf8");
    assert.ok(html.includes(`<time datetime="${date}">`), `${slug}: original publication date`);
    assert.match(html, /href="https:\/\/nepalcando\.blogspot\.com\/2015\//);
    assert.match(html, /<aside class="archive-note" aria-label="[^"]+">/);
    const images = [...html.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
    assert.equal(images.length, count, `${slug}: all original photos restored`);
    for (const image of images) {
      assert.ok(image.includes(`src="${base}_astro/`), `${slug}: locally hosted photo`);
      assert.match(image, /alt="[^"]+"/);
      assert.match(image, /width="\d+"/);
      assert.match(image, /height="\d+"/);
      assert.match(image, /loading="lazy"/);
    }
    assert.doesNotMatch(html, /href="[^"]*(?:youcaring|goo\.gl)/);
  }
});
