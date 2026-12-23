// SPDX-License-Identifier: GPL-3.0-only
import community from "./community.json";
import { AudioInput, type Signal } from "./audio";
import { Renderer, type Look, type Mouse } from "./renderer";
import { Emblem } from "./emblem";
import { initialShader, recipes } from "./options";

type Scene = (typeof community)[number];
const shaders = new Map(community.map((scene) => [scene.id, scene]));
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function mountStudio(root: HTMLElement) {
  const get = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-rp-${name}]`)!;
  const stage = get<HTMLCanvasElement>("stage"), aperture = get("aperture");
  const fallback = get("fallback"), status = get("status"), fps = get("fps"), running = get("running");
  const controls = get<HTMLFieldSetElement>("controls"), transport = get<HTMLFieldSetElement>("transport");
  const picker = get<HTMLSelectElement>("shader"), description = get("description");
  const recipe = get<HTMLSelectElement>("recipe"), style = get<HTMLSelectElement>("style");
  const strength = get<HTMLInputElement>("strength"), brightness = get<HTMLInputElement>("brightness");
  const strengthValue = get("strength-value"), brightnessValue = get("brightness-value");
  const motion = get<HTMLButtonElement>("motion"), stamp = get<HTMLInputElement>("stamp");
  const emblemCanvas = get<HTMLCanvasElement>("emblem"), watermark = get<HTMLCanvasElement>("watermark");
  const meter = get<HTMLCanvasElement>("meter"), meterCtx = meter.getContext("2d");
  const test = get<HTMLButtonElement>("test"), mic = get<HTMLButtonElement>("mic"), stop = get<HTMLButtonElement>("stop");
  const play = get<HTMLButtonElement>("play");
  const audioStatus = get("audio-status"), file = get<HTMLInputElement>("file");
  const editor = get<HTMLDetailsElement>("editor"), source = get<HTMLTextAreaElement>("source");
  const compile = get<HTMLButtonElement>("compile"), reset = get<HTMLButtonElement>("reset");
  const compileStatus = get("compile-status"), log = get("log");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const emblem = new Emblem(emblemCanvas, watermark);
  const mouse: Mouse = { x: 0, y: 0, startX: 0, startY: 0, held: false, clicked: false };
  const drafts = new Map<string, string>(), accepted = new Map<string, string>(), errors = new Map<string, string>();
  let selected = shaders.get(initialShader)!;
  let liveSource = selected.source;
  let renderer: Renderer | undefined;
  let draftPending = false;
  let paused = reduced.matches, visible = true, emblemVisible = true, meterVisible = true, away = false;
  let last = 0, next = 0, emblemClock = 0, lastEmblem = -Infinity, frameID = 0, timer = 0;
  let drawSize = 1280, fpsFrames = 0, fpsSince = 0, slowWindows = 0, fastWindows = 0;
  let dirty = true, dark = true, meterColor = "#8ab994", dropDepth = 0;

  const audio = new AudioInput(() => {
    test.setAttribute("aria-pressed", String(audio.mode === "test"));
    mic.setAttribute("aria-pressed", String(audio.mode === "microphone" || audio.pendingKind === "microphone"));
    stop.disabled = audio.mode === "silent";
    const wasPlayingFocused = document.activeElement === play;
    play.hidden = !audio.canPlay;
    if (wasPlayingFocused && play.hidden) (stop.disabled ? test : stop).focus();
    audioStatus.textContent = audio.message;
    renderer?.resetAudio();
    invalidate();
  });

  function markStatus() {
    if (!renderer) return;
    root.dataset.state = paused ? "paused" : "live";
    status.textContent = paused ? "Motion paused" : "Renderer running";
    motion.textContent = paused ? "Play motion" : "Pause motion";
    if (paused) fps.textContent = "Still";
  }

  function setEnabled(enabled: boolean) {
    controls.disabled = transport.disabled = test.disabled = source.disabled = compile.disabled = reset.disabled = !enabled;
  }

  function showFailure(text: string) {
    renderer = undefined;
    audio.stop();
    setEnabled(false);
    root.dataset.state = "unavailable";
    status.textContent = "Renderer unavailable";
    fps.textContent = "— fps";
    fallback.hidden = false;
    fallback.textContent = text;
  }

  function initialize() {
    try {
      const nextRenderer = new Renderer(stage);
      nextRenderer.replace(liveSource);
      renderer = nextRenderer;
      setEnabled(true);
      fallback.hidden = true;
      markStatus();
      if (draftPending) compileDraft();
    } catch (error) { showFailure(message(error)); }
    invalidate();
  }

  stage.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    showFailure("WebGL stopped. The studio will restore the last working shader when the GPU reconnects. Reload if it doesn’t return.");
  });
  stage.addEventListener("webglcontextrestored", initialize);

  function look(): Look {
    return { recipe: Number(recipe.value), style: Number(style.value), strength: Number(strength.value) / 100,
      brightness: Number(brightness.value) / 100 };
  }

  function drawMeter(s: Signal) {
    if (!meterCtx) return;
    meterCtx.clearRect(0, 0, meter.width, meter.height);
    meterCtx.fillStyle = meterColor;
    const bands = [s.bass, s.mid, s.treble];
    for (let i = 0; i < 25; i++) {
      // A broad, slowly falling spectrum is easier to read at this scale than 512 bars.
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
    slowWindows = rate < 49 ? slowWindows + 1 : 0;
    fastWindows = rate > 57 ? fastWindows + 1 : 0;
    if (slowWindows >= 2) {
      // Aim for 60 Hz by trading some resolution on slower GPUs. Do not drop
      // below 480 px on the longest edge; the scope's readout shows real FPS.
      drawSize = Math.max(480, Math.min(drawSize, Math.max(stage.width, stage.height)) * 0.8);
      slowWindows = 0;
    } else if (fastWindows >= 8 && drawSize < 1280) {
      drawSize = Math.min(1280, drawSize * 1.16);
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
    const moving = !paused && (emblemVisible || Boolean(renderer && (visible || meterVisible && audio.hasTexture)));
    if (dirty || (moving && now + 0.8 >= next)) {
      const dt = !paused && last ? Math.min(0.2, Math.max(0, now - last) / 1000) : 0;
      last = moving ? now : 0;
      next = dirty && now + 0.8 < next ? now + 1000 / 60 : Math.max(now - 1, next + 1000 / 60);
      const forced = dirty;
      dirty = false;
      if (renderer && (visible || meterVisible || forced)) {
        const signal = audio.sample(now);
        if (visible || forced) {
          try {
            renderer.draw(now, dt, drawSize, audio, signal, look(), mouse);
            if (moving) recordRate(now);
          } catch (error) { showFailure(message(error)); }
        }
        if (meterVisible || forced) drawMeter(signal);
      }
      emblemClock += dt;
      if (forced || now - lastEmblem >= 39 && (emblemVisible || watermark.hidden === false && visible)) {
        emblem.draw(emblemClock, dark, stamp.checked);
        lastEmblem = now;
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
  new ResizeObserver(invalidate).observe(stage);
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
    audio.stop();
    clearTimeout(timer);
    cancelAnimationFrame(frameID);
    frameID = 0;
  });
  window.addEventListener("pageshow", () => { away = false; resetClock(); invalidate(); });

  function setPaused(value: boolean) { paused = value; markStatus(); resetClock(); invalidate(); }
  reduced.addEventListener("change", () => setPaused(reduced.matches));
  motion.addEventListener("click", () => setPaused(!paused));
  stamp.addEventListener("change", () => { watermark.hidden = !stamp.checked; invalidate(); });
  strength.addEventListener("input", () => { strengthValue.textContent = `${strength.value}%`; invalidate(); });
  brightness.addEventListener("input", () => { brightnessValue.textContent = `${brightness.value}%`; invalidate(); });
  recipe.addEventListener("change", () => {
    const option = recipes.find(([id]) => id === Number(recipe.value));
    if (option && option[0] !== -1) { strength.value = String(option[3]); strengthValue.textContent = `${option[3]}%`; }
    invalidate();
  });
  style.addEventListener("change", invalidate);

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

  function feedback(text: string, error = "") {
    compileStatus.textContent = text;
    log.textContent = error;
    log.hidden = !error;
    source.setAttribute("aria-invalid", String(Boolean(error)));
  }

  function updateScene(scene: Scene, working: string) {
    liveSource = working;
    selected = scene;
    running.textContent = working === scene.source ? scene.title : `${scene.title} / edited`;
    description.textContent = scene.description;
    invalidate();
  }

  function compileDraft() {
    clearTimeout(timer);
    // The debounce can expire before or during context loss. Keep the work
    // pending until initialize() has restored the last working program.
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
    if (renderer) root.setAttribute("data-dropping", "");
  });
  root.addEventListener("dragover", (event) => {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = renderer ? "copy" : "none";
  });
  root.addEventListener("dragleave", () => { if (dropDepth > 0 && --dropDepth === 0) root.removeAttribute("data-dropping"); });
  root.addEventListener("drop", (event) => {
    if (!event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    dropDepth = 0;
    root.removeAttribute("data-dropping");
    const dropped = event.dataTransfer.files[0];
    if (dropped && renderer) void audio.file(dropped);
  });

  refreshTheme();
  initialize();
}
