// SPDX-License-Identifier: GPL-3.0-only
import community from "./community.json";
import { AudioInput, type Signal } from "./audio";
import { Renderer, type Look, type Mouse } from "./renderer";
import { PipesRenderer, type PipesOptions } from "./pipes";
import { MilkdropRenderer, type MilkdropOptions } from "./milkdrop";
import { PaperxRenderer } from "./paperx";
import { Emblem } from "./emblem";
import { ClipRecorder } from "./recorder";
import {
  formatPresetHash,
  initialShader,
  milkdropPresets,
  paperxPresets,
  pipeThemes,
  recipeBySlug,
  recipeByValue,
  recipes,
  resolvePresetHash,
  styleSlugFromValue,
  styleValueFromSlug,
  type EngineId,
  type MilkdropBlendMode,
  type MilkdropDeckB,
  type MilkdropPresetId,
  type PaperxPresetId,
  type PipeCameraMode,
  type PipeJointStyle,
  type PipeThemeId,
  type PresetState,
} from "./presets";

type Scene = (typeof community)[number];
const shaders = new Map(community.map((scene) => [scene.id, scene]));
const themeLabels = new Map<string, string>(pipeThemes.map(([id, label]) => [id, label]));
const milkdropLabels = new Map<string, string>(milkdropPresets.map(([id, label]) => [id, label]));
const paperxLabels = new Map<string, string>(paperxPresets.map(([id, label]) => [id, label]));
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function mountStudio(root: HTMLElement) {
  const get = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-rp-${name}]`)!;
  const stage = get<HTMLCanvasElement>("stage"), pipesCanvas = get<HTMLCanvasElement>("pipes");
  const milkdropCanvas = get<HTMLCanvasElement>("milkdrop"), paperxCanvas = get<HTMLCanvasElement>("paperx");
  const canvases = { glsl: stage, pipes: pipesCanvas, milkdrop: milkdropCanvas, paperx: paperxCanvas };
  const aperture = get("aperture");
  const fallback = get("fallback"), status = get("status"), fps = get("fps"), running = get("running");
  const toast = get("toast");
  const controls = get<HTMLFieldSetElement>("controls"), transport = get<HTMLFieldSetElement>("transport");
  const panels = { glsl: get("glsl-panel"), pipes: get("pipes-panel"), milkdrop: get("milkdrop-panel"), paperx: get("paperx-panel") };
  const engineButtons = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-rp-engine]"));
  const picker = get<HTMLSelectElement>("shader"), description = get("description");
  const recipe = get<HTMLSelectElement>("recipe"), style = get<HTMLSelectElement>("style");
  const strength = get<HTMLInputElement>("strength"), brightness = get<HTMLInputElement>("brightness");
  const strengthValue = get("strength-value"), brightnessValue = get("brightness-value");
  const pipesTheme = get<HTMLSelectElement>("pipes-theme"), pipesJoints = get<HTMLSelectElement>("pipes-joints");
  const pipesCamera = get<HTMLSelectElement>("pipes-camera");
  const pipesWireframe = get<HTMLInputElement>("pipes-wireframe"), pipesAudio = get<HTMLInputElement>("pipes-audio");
  const pipesReset = get<HTMLButtonElement>("pipes-reset");
  const milkdropA = get<HTMLSelectElement>("milkdrop-a"), milkdropB = get<HTMLSelectElement>("milkdrop-b");
  const milkdropBlend = get<HTMLSelectElement>("milkdrop-blend");
  const milkdropMix = get<HTMLInputElement>("milkdrop-mix"), milkdropMixValue = get("milkdrop-mix-value");
  const milkdropAuto = get<HTMLInputElement>("milkdrop-auto"), milkdropBloom = get<HTMLInputElement>("milkdrop-bloom");
  const milkdropMirror = get<HTMLInputElement>("milkdrop-mirror"), milkdropKaleido = get<HTMLInputElement>("milkdrop-kaleido");
  const milkdropReset = get<HTMLButtonElement>("milkdrop-reset");
  const paperxPreset = get<HTMLSelectElement>("paperx-preset");
  const motion = get<HTMLButtonElement>("motion"), stamp = get<HTMLInputElement>("stamp");
  const theaterBtn = get<HTMLButtonElement>("theater"), theaterExit = get<HTMLButtonElement>("theater-exit");
  const copyLinkBtn = get<HTMLButtonElement>("copy-link");
  const recordBtn = get<HTMLButtonElement>("record"), recordNote = get("record-note");
  const emblemCanvas = get<HTMLCanvasElement>("emblem"), watermark = get<HTMLCanvasElement>("watermark");
  const meter = get<HTMLCanvasElement>("meter"), meterCtx = meter.getContext("2d");
  const test = get<HTMLButtonElement>("test"), bpmLabel = get("bpm"), tapBtn = get<HTMLButtonElement>("tap");
  const mic = get<HTMLButtonElement>("mic"), stop = get<HTMLButtonElement>("stop");
  const play = get<HTMLButtonElement>("play");
  const audioStatus = get("audio-status"), file = get<HTMLInputElement>("file");
  const editor = get<HTMLDetailsElement>("editor"), source = get<HTMLTextAreaElement>("source");
  const compile = get<HTMLButtonElement>("compile"), reset = get<HTMLButtonElement>("reset");
  const compileStatus = get("compile-status"), log = get("log");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const emblem = new Emblem(emblemCanvas, watermark);
  const mouse: Mouse = { x: 0, y: 0, startX: 0, startY: 0, held: false, clicked: false };
  const drafts = new Map<string, string>(), accepted = new Map<string, string>(), errors = new Map<string, string>();

  let engine: EngineId = "glsl";
  let selected = shaders.get(initialShader)!;
  let liveSource = selected.source;
  let renderer: Renderer | undefined;
  let pipes: PipesRenderer | undefined;
  let milkdrop: MilkdropRenderer | undefined;
  let paperx: PaperxRenderer | undefined;
  let draftPending = false;
  let paused = reduced.matches, visible = true, emblemVisible = true, meterVisible = true, away = false;
  let theater = false;
  let last = 0, next = 0, emblemClock = 0, lastEmblem = -Infinity, frameID = 0, timer = 0, toastTimer = 0, tapFlashTimer = 0;
  let drawSize = 1280, fpsFrames = 0, fpsSince = 0, slowWindows = 0, fastWindows = 0;
  let dirty = true, dark = true, meterColor = "#8ab994", dropDepth = 0;
  let hashDirty = Boolean(window.location.hash && window.location.hash.includes("="));

  function showToast(text: string) {
    clearTimeout(toastTimer);
    toast.textContent = text;
    toast.hidden = false;
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
      toast.textContent = "";
    }, 2600);
  }

  function activeCanvas() {
    return canvases[engine];
  }

  function hasActiveEngine() {
    switch (engine) {
      case "glsl": return Boolean(renderer);
      case "pipes": return Boolean(pipes);
      case "milkdrop": return Boolean(milkdrop);
      case "paperx": return Boolean(paperx);
    }
  }

  function updateBlendControls() {
    const off = milkdropB.value === "off";
    milkdropBlend.disabled = milkdropMix.disabled = milkdropAuto.disabled = off;
    if (off) {
      milkdropMixValue.textContent = "Deck B off";
    } else if (milkdropAuto.checked) {
      milkdropMixValue.textContent = "Auto · A ↔ B";
    } else {
      milkdropMixValue.textContent = Number(milkdropMix.value).toFixed(2);
    }
  }

  function currentPreset(): PresetState {
    const recipeEntry = recipeByValue(Number(recipe.value));
    return {
      engine,
      shader: selected.id,
      recipe: recipeEntry ? recipeEntry[1] : "soft-glow",
      style: styleSlugFromValue(Number(style.value)),
      strength: Number(strength.value),
      brightness: Number(brightness.value),
      theme: pipesTheme.value as PipeThemeId,
      joints: pipesJoints.value as PipeJointStyle,
      camera: pipesCamera.value as PipeCameraMode,
      wireframe: pipesWireframe.checked,
      pipesAudio: pipesAudio.checked,
      deckA: milkdropA.value as MilkdropPresetId,
      deckB: milkdropB.value as MilkdropDeckB,
      blend: milkdropBlend.value as MilkdropBlendMode,
      crossfade: Math.round(Number(milkdropMix.value) * 100),
      autoCrossfade: milkdropAuto.checked,
      bloom: milkdropBloom.checked,
      mirror: milkdropMirror.checked,
      kaleido: milkdropKaleido.checked,
      hack: paperxPreset.value as PaperxPresetId,
      watermark: stamp.checked,
    };
  }

  function syncHash(force = false) {
    if (!force && !hashDirty) return;
    hashDirty = true;
    const nextHash = formatPresetHash(currentPreset());
    if (window.location.hash !== nextHash) {
      try {
        history.replaceState(null, "", nextHash);
      } catch {
        // Ignore restricted history contexts.
      }
    }
  }

  const recorder = new ClipRecorder({
    onStateChange(recording, remaining) {
      recordBtn.setAttribute("aria-pressed", String(recording));
      recordBtn.textContent = recording ? `Stop clip (${remaining}s)` : "Record 8s clip";
      if (recording) invalidate();
    },
    onSaved(filename) {
      showToast(`Saved ${filename}`);
    },
    onError(text) {
      showToast(text);
    },
  });

  if (!recorder.supported) {
    recordBtn.disabled = true;
    recordBtn.title = "Clip recording requires MediaRecorder (WebM) support in this browser.";
    recordNote.textContent = "Clip recording is unavailable in this browser (MediaRecorder WebM unsupported).";
    recordNote.hidden = false;
  }

  const audio = new AudioInput(() => {
    test.setAttribute("aria-pressed", String(audio.mode === "test"));
    bpmLabel.textContent = `${audio.bpm} BPM`;
    mic.setAttribute("aria-pressed", String(audio.mode === "microphone" || audio.pendingKind === "microphone"));
    stop.disabled = audio.mode === "silent";
    const wasPlayingFocused = document.activeElement === play;
    play.hidden = !audio.canPlay;
    if (wasPlayingFocused && play.hidden) (stop.disabled ? test : stop).focus();
    audioStatus.textContent = audio.message;
    renderer?.resetAudio();
    invalidate();
  });

  function triggerTapTempo() {
    if (!hasActiveEngine()) return;
    audio.tapTempo(performance.now());
    tapBtn.dataset.tapped = "true";
    clearTimeout(tapFlashTimer);
    tapFlashTimer = window.setTimeout(() => {
      delete tapBtn.dataset.tapped;
    }, 160);
    invalidate();
  }

  function updateRunningLabel() {
    if (engine === "pipes") {
      const label = themeLabels.get(pipesTheme.value) ?? "Classic";
      const suffix = pipesJoints.value === "teapot" ? " · Utah Teapot" : "";
      running.textContent = `3D Pipes · ${label}${suffix}`;
    } else if (engine === "milkdrop") {
      const labelA = milkdropLabels.get(milkdropA.value) ?? "Warp Tunnel";
      const labelB = milkdropLabels.get(milkdropB.value);
      const mix = Number(milkdropMix.value);
      if (labelB && (milkdropAuto.checked || (mix > 0 && mix < 1))) {
        running.textContent = `MilkDrop · ${labelA} ↔ ${labelB}`;
      } else {
        running.textContent = `MilkDrop · ${mix >= 1 && labelB ? labelB : labelA}`;
      }
    } else if (engine === "paperx") {
      running.textContent = `PaperX · ${paperxLabels.get(paperxPreset.value) ?? "Hypertorus"}`;
    } else {
      running.textContent = liveSource === selected.source ? selected.title : `${selected.title} / edited`;
    }
  }

  function markStatus() {
    if (!hasActiveEngine()) return;
    root.dataset.state = paused ? "paused" : "live";
    status.textContent = paused
      ? "Motion paused"
      : engine === "pipes"
        ? "3D Pipes running"
        : engine === "milkdrop"
          ? "MilkDrop feedback running"
          : engine === "paperx" ? "PaperX running" : "Renderer running";
    motion.textContent = paused ? "Play motion" : "Pause motion";
    if (paused) fps.textContent = "Still";
  }

  function setEnabled(enabled: boolean) {
    controls.disabled = transport.disabled = test.disabled = theaterBtn.disabled = !enabled;
    source.disabled = compile.disabled = reset.disabled = !enabled;
    recordBtn.disabled = !enabled || !recorder.supported;
  }

  function showFailure(text: string) {
    if (engine === "pipes") {
      pipes?.dispose();
      pipes = undefined;
    } else if (engine === "milkdrop") {
      milkdrop?.dispose();
      milkdrop = undefined;
    } else if (engine === "paperx") {
      paperx?.dispose();
      paperx = undefined;
    } else {
      renderer = undefined;
    }
    recorder.cancel();
    audio.stop();
    setEnabled(false);
    root.dataset.state = "unavailable";
    status.textContent = "Renderer unavailable";
    fps.textContent = "No fps";
    fallback.hidden = false;
    fallback.textContent = text;
  }

  function ensureGlsl(): boolean {
    if (renderer) return true;
    try {
      const nextRenderer = new Renderer(stage);
      nextRenderer.replace(liveSource);
      renderer = nextRenderer;
      if (draftPending) compileDraft();
      return true;
    } catch (error) {
      showFailure(message(error));
      return false;
    }
  }

  function ensurePipes(): boolean {
    if (pipes) return true;
    try {
      pipes = new PipesRenderer(pipesCanvas);
      return true;
    } catch (error) {
      showFailure(message(error));
      return false;
    }
  }

  function ensureMilkdrop(): boolean {
    if (milkdrop) return true;
    try {
      milkdrop = new MilkdropRenderer(milkdropCanvas);
      return true;
    } catch (error) {
      showFailure(message(error));
      return false;
    }
  }

  function ensurePaperx(): boolean {
    if (paperx) return true;
    try {
      paperx = new PaperxRenderer(paperxCanvas);
      return true;
    } catch (error) {
      showFailure(message(error));
      return false;
    }
  }

  function setEngine(nextEngine: EngineId, fromUser = false) {
    if (nextEngine !== engine && recorder.recording) {
      recorder.cancel();
      showToast("Clip recording cancelled on engine switch");
    }
    if (engine === "milkdrop" && nextEngine !== "milkdrop") {
      milkdrop?.dispose();
      milkdrop = undefined;
    }
    if (engine === "pipes" && nextEngine !== "pipes") {
      pipes?.dispose();
      pipes = undefined;
    }
    if (engine === "paperx" && nextEngine !== "paperx") {
      paperx?.dispose();
      paperx = undefined;
    }
    engine = nextEngine;
    for (const btn of engineButtons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.rpEngine === engine));
    }
    for (const id of Object.keys(canvases) as EngineId[]) {
      canvases[id].hidden = panels[id].hidden = engine !== id;
    }
    editor.hidden = engine !== "glsl";
    updateRunningLabel();

    const ok = { glsl: ensureGlsl, pipes: ensurePipes, milkdrop: ensureMilkdrop, paperx: ensurePaperx }[engine]();
    if (ok) {
      setEnabled(true);
      fallback.hidden = true;
      markStatus();
    }
    resetClock();
    if (fromUser) syncHash(true);
    invalidate();
  }

  function applyPresetHash(rawHash: string, live = false) {
    const resolved = resolvePresetHash(rawHash);
    if (!resolved) return;

    const scene = shaders.get(resolved.shader);
    if (scene) {
      const changedShader = scene.id !== selected.id;
      selected = scene;
      liveSource = accepted.get(scene.id) ?? scene.source;
      picker.value = scene.id;
      source.value = drafts.get(scene.id) ?? liveSource;
      description.textContent = scene.description;
      if (live && renderer && changedShader) {
        try {
          renderer.replace(liveSource);
        } catch {
          // Leave existing shader running on invalid draft.
        }
      }
    }

    const recipeEntry = recipeBySlug(resolved.recipe);
    if (recipeEntry) recipe.value = String(recipeEntry[0]);
    style.value = String(styleValueFromSlug(resolved.style));
    strength.value = String(resolved.strength);
    strengthValue.textContent = `${resolved.strength}%`;
    brightness.value = String(resolved.brightness);
    brightnessValue.textContent = `${resolved.brightness}%`;

    pipesTheme.value = resolved.theme;
    pipesJoints.value = resolved.joints;
    pipesCamera.value = resolved.camera;
    pipesWireframe.checked = resolved.wireframe;
    pipesAudio.checked = resolved.pipesAudio;

    milkdropA.value = resolved.deckA;
    milkdropB.value = resolved.deckB;
    milkdropBlend.value = resolved.blend;
    milkdropMix.value = String(resolved.crossfade / 100);
    milkdropAuto.checked = resolved.autoCrossfade;
    milkdropBloom.checked = resolved.bloom;
    milkdropMirror.checked = resolved.mirror;
    milkdropKaleido.checked = resolved.kaleido;
    updateBlendControls();
    paperxPreset.value = resolved.hack;

    stamp.checked = resolved.watermark;
    watermark.hidden = !stamp.checked;

    if (live) {
      setEngine(resolved.engine, false);
    } else {
      engine = resolved.engine;
      updateRunningLabel();
    }
  }

  function initialize() {
    setEngine(engine, false);
  }

  stage.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    if (engine === "glsl") {
      showFailure("WebGL stopped. The studio will restore the last working shader when the GPU reconnects. Reload if it doesn’t return.");
    } else {
      renderer = undefined;
    }
  });
  stage.addEventListener("webglcontextrestored", () => {
    renderer = undefined;
    if (engine === "glsl") initialize();
  });

  pipesCanvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    if (engine === "pipes") {
      showFailure("WebGL stopped. 3D Pipes will restore when the GPU reconnects.");
    } else {
      pipes?.dispose();
      pipes = undefined;
    }
  });
  pipesCanvas.addEventListener("webglcontextrestored", () => {
    pipes = undefined;
    if (engine === "pipes") initialize();
  });

  milkdropCanvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    if (engine === "milkdrop") {
      showFailure("WebGL stopped. MilkDrop will restore when the GPU reconnects.");
    } else {
      milkdrop?.dispose();
      milkdrop = undefined;
    }
  });
  milkdropCanvas.addEventListener("webglcontextrestored", () => {
    milkdrop = undefined;
    if (engine === "milkdrop") initialize();
  });

  paperxCanvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    if (engine === "paperx") showFailure("WebGL stopped. PaperX will restore when the GPU reconnects.");
    else paperx = undefined;
  });
  paperxCanvas.addEventListener("webglcontextrestored", () => {
    paperx = undefined;
    if (engine === "paperx") initialize();
  });

  function look(): Look {
    return {
      recipe: Number(recipe.value),
      style: Number(style.value),
      strength: Number(strength.value) / 100,
      brightness: Number(brightness.value) / 100,
    };
  }

  function pipesOptions(): PipesOptions {
    return {
      theme: pipesTheme.value as PipeThemeId,
      joints: pipesJoints.value as PipeJointStyle,
      camera: pipesCamera.value as PipeCameraMode,
      wireframe: pipesWireframe.checked,
      audioReactive: pipesAudio.checked,
      brightness: Number(brightness.value) / 100,
    };
  }

  function milkdropOptions(): MilkdropOptions {
    return {
      deckA: milkdropA.value as MilkdropPresetId,
      deckB: milkdropB.value as MilkdropDeckB,
      blend: milkdropBlend.value as MilkdropBlendMode,
      crossfade: Number(milkdropMix.value),
      autoCrossfade: milkdropAuto.checked,
      bloom: milkdropBloom.checked,
      mirror: milkdropMirror.checked,
      kaleido: milkdropKaleido.checked,
      brightness: Number(brightness.value) / 100,
    };
  }

  function drawMeter(s: Signal) {
    if (!meterCtx) return;
    meterCtx.clearRect(0, 0, meter.width, meter.height);
    meterCtx.fillStyle = meterColor;
    const bands = [s.bass, s.mid, s.treble];
    for (let i = 0; i < 25; i++) {
      const bin = i / 24;
      const x = (i + 0.5) * meter.width / 25;
      const value = Math.max(bands[Math.floor(i / 9)] * 0.3, audio.hasTexture ? audio.pixels[Math.round(bin ** 2 * 215)] / 255 : 0);
      const height = Math.ceil(value * 30);
      meterCtx.globalAlpha = i < 9 ? 0.55 + 0.42 * s.beat : 0.72;
      meterCtx.fillRect(x - 2, 32 - height, 4, height + 2);
    }
    meterCtx.globalAlpha = 1;
  }

  function recordRate(now: number) {
    fpsFrames++;
    if (!fpsSince) fpsSince = now;
    if (now - fpsSince < 1100) return;
    const rate = fpsFrames * 1000 / (now - fpsSince);
    fps.textContent = `${Math.min(60, Math.round(rate))} fps`;
    fpsFrames = 0;
    fpsSince = now;
    const maxEdge = theater ? 1920 : 1280;
    slowWindows = rate < 49 ? slowWindows + 1 : 0;
    fastWindows = rate > 57 ? fastWindows + 1 : 0;
    const targetCanvas = activeCanvas();
    if (slowWindows >= 2) {
      drawSize = Math.max(480, Math.min(drawSize, Math.max(targetCanvas.width, targetCanvas.height)) * 0.8);
      slowWindows = 0;
    } else if (fastWindows >= 8 && drawSize < maxEdge) {
      drawSize = Math.min(maxEdge, drawSize * 1.16);
      fastWindows = 0;
    }
  }

  function requestFrame() {
    if (!frameID && !away && !document.hidden) frameID = requestAnimationFrame(frame);
  }

  function invalidate() { dirty = true; requestFrame(); }

  function frame(now: number) {
    frameID = 0;
    if (away || document.hidden) return;
    const activeReady = hasActiveEngine();
    const recording = recorder.recording;
    const moving = recording || (!paused && (emblemVisible || Boolean(activeReady && (visible || theater || meterVisible && audio.hasTexture))));
    if (dirty || (moving && now + 0.8 >= next)) {
      const dt = (!paused || recording) && last ? Math.min(0.2, Math.max(0, now - last) / 1000) : 0;
      last = moving ? now : 0;
      next = dirty && now + 0.8 < next ? now + 1000 / 60 : Math.max(now - 1, next + 1000 / 60);
      const forced = dirty;
      dirty = false;
      const targetSize = theater ? Math.max(drawSize, 1600) : drawSize;
      if (activeReady && (visible || theater || meterVisible || forced || recording)) {
        const signal = audio.sample(now);
        if (visible || theater || forced || recording) {
          try {
            if (engine === "pipes" && pipes) {
              pipes.draw(dt, targetSize, signal, pipesOptions());
            } else if (engine === "milkdrop" && milkdrop) {
              milkdrop.draw(dt, targetSize, audio, signal, milkdropOptions());
            } else if (engine === "paperx" && paperx) {
              paperx.draw(dt, targetSize, signal, paperxPreset.value as PaperxPresetId, Number(brightness.value) / 100);
            } else if (renderer) {
              renderer.draw(now, dt, targetSize, audio, signal, look(), mouse);
            }
            if (moving) recordRate(now);
          } catch (error) { showFailure(message(error)); }
        }
        if (meterVisible || forced) drawMeter(signal);
      }
      emblemClock += dt;
      const needWatermark = stamp.checked && (visible || theater || recording);
      if (forced || recording || (now - lastEmblem >= 39 && (emblemVisible || needWatermark))) {
        emblem.draw(emblemClock, dark, stamp.checked);
        lastEmblem = now;
      }
      if (recording && hasActiveEngine()) {
        recorder.compositeFrame(activeCanvas(), stamp.checked ? watermark : null);
      }
    }
    if (moving) requestFrame();
  }

  function resetClock() { last = next = fpsSince = fpsFrames = slowWindows = fastWindows = 0; }
  function refreshTheme() {
    const sheet = getComputedStyle(root);
    dark = sheet.colorScheme !== "light";
    meterColor = sheet.getPropertyValue("--signal").trim() || "#8ab994";
    invalidate();
  }
  new MutationObserver(refreshTheme).observe(document.documentElement, { attributeFilter: ["data-theme"] });
  const resizeObserver = new ResizeObserver(invalidate);
  Object.values(canvases).forEach((canvas) => resizeObserver.observe(canvas));
  const intersection = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (target === aperture) {
        if (visible !== isIntersecting) resetClock();
        visible = isIntersecting;
      } else if (target === emblemCanvas) emblemVisible = isIntersecting;
      else meterVisible = isIntersecting;
    }
    invalidate();
  });
  [aperture, emblemCanvas, meter].forEach((el) => intersection.observe(el));
  document.addEventListener("visibilitychange", () => { resetClock(); invalidate(); });
  window.addEventListener("pagehide", () => {
    away = true;
    recorder.cancel();
    audio.stop();
    setTheater(false, false);
    pipes?.dispose();
    pipes = undefined;
    milkdrop?.dispose();
    milkdrop = undefined;
    paperx?.dispose();
    paperx = undefined;
    clearTimeout(timer);
    clearTimeout(toastTimer);
    clearTimeout(tapFlashTimer);
    cancelAnimationFrame(frameID);
    frameID = 0;
  });
  window.addEventListener("pageshow", () => {
    away = false;
    resetClock();
    if (!hasActiveEngine()) initialize();
    invalidate();
  });
  window.addEventListener("hashchange", () => {
    applyPresetHash(window.location.hash, true);
    invalidate();
  });

  function setTheater(active: boolean, restoreFocus = true) {
    if (theater === active) return;
    theater = active;
    root.dataset.theater = active ? "true" : "false";
    document.body.classList.toggle("rp-theater-lock", active);
    theaterBtn.setAttribute("aria-pressed", String(active));
    theaterExit.hidden = !active;
    if (active) {
      theaterExit.focus();
    } else if (restoreFocus) {
      theaterBtn.focus();
    }
    resetClock();
    invalidate();
  }

  theaterBtn.addEventListener("click", () => setTheater(!theater));
  theaterExit.addEventListener("click", () => setTheater(false));

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && theater) {
      event.preventDefault();
      setTheater(false);
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTypingTarget(event.target) || document.querySelector("dialog[open]") || !hasActiveEngine()) return;
    if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      setTheater(!theater);
    } else if (event.key === "b" || event.key === "B") {
      event.preventDefault();
      triggerTapTempo();
    }
  });

  copyLinkBtn.addEventListener("click", async () => {
    syncHash(true);
    const url = window.location.href;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch {
      copied = false;
    }
    showToast(copied ? "Preset link copied" : "Preset URL updated in address bar");
  });

  recordBtn.addEventListener("click", () => {
    if (!recorder.supported || !hasActiveEngine()) return;
    if (recorder.recording) {
      recorder.stop();
      return;
    }
    if (paused) setPaused(false);
    if (stamp.checked) emblem.draw(emblemClock, dark, true);
    const label = engine === "pipes"
      ? `pipes-${pipesTheme.value}`
      : engine === "milkdrop"
        ? `milkdrop-${milkdropA.value}`
        : engine === "paperx" ? `paperx-${paperxPreset.value}` : selected.id;
    recorder.start(activeCanvas(), stamp.checked ? watermark : null, label);
    invalidate();
  });

  for (const btn of engineButtons) {
    btn.addEventListener("click", () => {
      const targetEngine = btn.dataset.rpEngine as EngineId | undefined;
      if (targetEngine && targetEngine !== engine) setEngine(targetEngine, true);
    });
  }

  function setPaused(value: boolean) { paused = value; markStatus(); resetClock(); invalidate(); }
  reduced.addEventListener("change", () => setPaused(reduced.matches));
  motion.addEventListener("click", () => setPaused(!paused));
  stamp.addEventListener("change", () => {
    watermark.hidden = !stamp.checked;
    syncHash(true);
    invalidate();
  });
  strength.addEventListener("input", () => {
    strengthValue.textContent = `${strength.value}%`;
    syncHash(true);
    invalidate();
  });
  brightness.addEventListener("input", () => {
    brightnessValue.textContent = `${brightness.value}%`;
    syncHash(true);
    invalidate();
  });
  recipe.addEventListener("change", () => {
    const option = recipes.find(([id]) => id === Number(recipe.value));
    if (option && option[0] !== -1) { strength.value = String(option[3]); strengthValue.textContent = `${option[3]}%`; }
    syncHash(true);
    invalidate();
  });
  style.addEventListener("change", () => { syncHash(true); invalidate(); });

  pipesTheme.addEventListener("change", () => { updateRunningLabel(); syncHash(true); invalidate(); });
  pipesJoints.addEventListener("change", () => { updateRunningLabel(); syncHash(true); invalidate(); });
  pipesCamera.addEventListener("change", () => { syncHash(true); invalidate(); });
  pipesWireframe.addEventListener("change", () => { syncHash(true); invalidate(); });
  pipesAudio.addEventListener("change", () => { syncHash(true); invalidate(); });
  pipesReset.addEventListener("click", () => { pipes?.reset(); invalidate(); });

  milkdropA.addEventListener("change", () => { updateRunningLabel(); syncHash(true); invalidate(); });
  milkdropB.addEventListener("change", () => {
    if (milkdropBlend.disabled && milkdropB.value !== "off" && Number(milkdropMix.value) === 0) {
      milkdropMix.value = "0.5";
    }
    updateBlendControls();
    updateRunningLabel();
    syncHash(true);
    invalidate();
  });
  milkdropBlend.addEventListener("change", () => { syncHash(true); invalidate(); });
  milkdropMix.addEventListener("input", () => {
    if (milkdropAuto.checked) milkdropAuto.checked = false;
    updateBlendControls();
    updateRunningLabel();
    syncHash(true);
    invalidate();
  });
  milkdropAuto.addEventListener("change", () => {
    updateBlendControls();
    updateRunningLabel();
    syncHash(true);
    invalidate();
  });
  milkdropBloom.addEventListener("change", () => { syncHash(true); invalidate(); });
  milkdropMirror.addEventListener("change", () => { syncHash(true); invalidate(); });
  milkdropKaleido.addEventListener("change", () => { syncHash(true); invalidate(); });
  milkdropReset.addEventListener("click", () => { milkdrop?.reset(); invalidate(); });

  paperxPreset.addEventListener("change", () => { updateRunningLabel(); syncHash(true); invalidate(); });
  paperxCanvas.addEventListener("pointermove", (event) => {
    const rect = paperxCanvas.getBoundingClientRect();
    if (!paperx || !rect.width || !rect.height) return;
    paperx.point((event.clientX - rect.left) / rect.width, (rect.bottom - event.clientY) / rect.height);
    invalidate();
  });
  paperxCanvas.addEventListener("pointerleave", () => { paperx?.point(0.5, 0.5); invalidate(); });

  // Pointer interaction for GLSL iMouse
  let pointer: number | undefined;
  function setMouse(event: PointerEvent) {
    const rect = stage.getBoundingClientRect();
    const unit = (value: number) => Math.max(0.00001, Math.min(value, 1));
    mouse.x = unit((event.clientX - rect.left) / rect.width);
    mouse.y = unit((rect.bottom - event.clientY) / rect.height);
  }
  stage.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary || !renderer) return;
    pointer = event.pointerId;
    stage.setPointerCapture(pointer);
    setMouse(event);
    mouse.startX = mouse.x; mouse.startY = mouse.y;
    mouse.held = mouse.clicked = true;
    invalidate();
  });
  stage.addEventListener("pointermove", (event) => { if (event.pointerId === pointer) { setMouse(event); invalidate(); } });
  for (const kind of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    stage.addEventListener(kind, (event) => {
      if (event.pointerId !== pointer) return;
      if (kind === "pointerup") setMouse(event);
      pointer = undefined;
      mouse.held = false;
      invalidate();
    });
  }

  // Pointer orbit for 3D Pipes
  let pipesPointer: number | undefined;
  let lastPipeX = 0, lastPipeY = 0;
  pipesCanvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary || !pipes) return;
    pipesPointer = event.pointerId;
    pipesCanvas.setPointerCapture(pipesPointer);
    lastPipeX = event.clientX;
    lastPipeY = event.clientY;
  });
  pipesCanvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== pipesPointer || !pipes) return;
    const rect = pipesCanvas.getBoundingClientRect();
    const dx = (event.clientX - lastPipeX) / Math.max(1, rect.width);
    const dy = (event.clientY - lastPipeY) / Math.max(1, rect.height);
    lastPipeX = event.clientX;
    lastPipeY = event.clientY;
    pipes.nudgeOrbit(dx, dy);
    invalidate();
  });
  for (const kind of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    pipesCanvas.addEventListener(kind, (event) => {
      if (event.pointerId !== pipesPointer) return;
      pipesPointer = undefined;
    });
  }

  // Pointer warp bend for MilkDrop
  let milkdropPointer: number | undefined;
  function setMilkdropPointer(event: PointerEvent, held: boolean) {
    if (!milkdrop) return;
    const rect = milkdropCanvas.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (rect.bottom - event.clientY) / Math.max(1, rect.height);
    milkdrop.nudgePointer(nx, ny, held);
    invalidate();
  }
  milkdropCanvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary || !milkdrop) return;
    milkdropPointer = event.pointerId;
    milkdropCanvas.setPointerCapture(milkdropPointer);
    setMilkdropPointer(event, true);
  });
  milkdropCanvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== milkdropPointer) return;
    setMilkdropPointer(event, true);
  });
  for (const kind of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    milkdropCanvas.addEventListener(kind, (event) => {
      if (event.pointerId !== milkdropPointer) return;
      setMilkdropPointer(event, false);
      milkdropPointer = undefined;
    });
  }

  function feedback(text: string, error = "") {
    compileStatus.textContent = text;
    log.textContent = error;
    log.hidden = !error;
    source.setAttribute("aria-invalid", String(Boolean(error)));
  }

  function updateScene(scene: Scene, working: string) {
    liveSource = working;
    selected = scene;
    updateRunningLabel();
    description.textContent = scene.description;
    invalidate();
  }

  function compileDraft() {
    clearTimeout(timer);
    draftPending = true;
    const gl = renderer && stage.getContext("webgl2");
    if (!renderer || gl?.isContextLost()) return;
    const candidate = source.value;
    try {
      if (candidate !== liveSource) renderer.replace(candidate);
      accepted.set(selected.id, candidate);
      errors.delete(selected.id);
      updateScene(selected, candidate);
      feedback("Compiled. Preview updated.");
    } catch (error) {
      if (gl?.isContextLost()) return;
      errors.set(selected.id, message(error));
      feedback("Compile failed. The last working shader is still running.", message(error));
    }
    draftPending = false;
  }

  picker.value = selected.id;
  source.value = selected.source;
  picker.addEventListener("change", () => {
    clearTimeout(timer);
    const scene = shaders.get(picker.value);
    if (!scene || !renderer) return;
    const working = accepted.get(scene.id) ?? scene.source;
    try {
      renderer.replace(working);
      updateScene(scene, working);
      source.value = drafts.get(scene.id) ?? working;
      const error = errors.get(scene.id);
      draftPending = !error && source.value !== working;
      feedback(error ? "This draft did not compile. The last working shader is running."
        : source.value !== working ? "Uncompiled draft restored." : "Loaded in the editor.", error);
      syncHash(true);
    } catch (error) {
      picker.value = selected.id;
      status.textContent = `Could not switch shaders. ${selected.title} is still running.`;
      feedback("Could not open that shader. The preview was not changed.", message(error));
    }
  });
  source.addEventListener("input", () => {
    drafts.set(selected.id, source.value);
    errors.delete(selected.id);
    draftPending = true;
    feedback("Waiting to compile…");
    clearTimeout(timer);
    timer = window.setTimeout(compileDraft, 475);
  });
  compile.addEventListener("click", compileDraft);
  reset.addEventListener("click", () => { source.value = selected.source; drafts.delete(selected.id); compileDraft(); });
  editor.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); compileDraft(); }
    if (event.key === "Escape" && editor.open) { editor.open = false; editor.querySelector("summary")?.focus(); }
  });

  test.addEventListener("click", () => audio.toggleTest());
  tapBtn.addEventListener("click", triggerTapTempo);
  mic.addEventListener("click", () => void audio.microphone());
  play.addEventListener("click", () => void audio.play());
  stop.addEventListener("click", () => { audio.stop(); test.focus(); });
  get("file-button").addEventListener("click", () => file.click());
  file.addEventListener("change", () => {
    const selectedFile = file.files?.[0];
    if (selectedFile) void audio.file(selectedFile);
    file.value = "";
  });
  root.addEventListener("dragenter", (event) => {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    dropDepth++;
    if (hasActiveEngine()) root.setAttribute("data-dropping", "");
  });
  root.addEventListener("dragover", (event) => {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = hasActiveEngine() ? "copy" : "none";
  });
  root.addEventListener("dragleave", () => { if (dropDepth > 0 && --dropDepth === 0) root.removeAttribute("data-dropping"); });
  root.addEventListener("drop", (event) => {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    dropDepth = 0;
    root.removeAttribute("data-dropping");
    const dropped = event.dataTransfer.files[0];
    if (dropped && hasActiveEngine()) void audio.file(dropped);
  });

  updateBlendControls();
  applyPresetHash(window.location.hash, false);
  refreshTheme();
  initialize();
}
