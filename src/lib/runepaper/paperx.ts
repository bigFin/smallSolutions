// SPDX-License-Identifier: GPL-3.0-only
import type { Signal } from "./audio";
import fragment from "./paperx.glsl?raw";
import { paperxPresets, type PaperxPresetId } from "./presets";
import { compile, fullscreenVertex, link } from "./renderer";

export class PaperxRenderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: ReturnType<typeof link>;
  private time = 0;
  private preset?: PaperxPresetId;
  private pointerX = 0.5;
  private pointerY = 0.5;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    if (!gl) throw new Error("WebGL2 is unavailable for PaperX. Enable hardware acceleration or try another browser.");
    this.gl = gl;
    const vs = compile(gl, gl.VERTEX_SHADER, fullscreenVertex);
    try {
      this.program = link(gl, vs, fragment, ["uRes", "uTime", "uKick", "uBass", "uMouse", "uHack", "uBrightness"]);
    } finally {
      gl.deleteShader(vs);
    }
  }

  point(x: number, y: number) {
    this.pointerX = x;
    this.pointerY = y;
  }

  draw(dt: number, size: number, signal: Signal, preset: PaperxPresetId, brightness: number) {
    const { gl, canvas } = this;
    const cssW = canvas.clientWidth, cssH = canvas.clientHeight;
    if (!cssW || !cssH || gl.isContextLost()) return;
    const ratio = Math.min(devicePixelRatio || 1, 1.5, size / Math.max(cssW, cssH));
    const width = Math.max(1, Math.round(cssW * ratio)), height = Math.max(1, Math.round(cssH * ratio));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    if (this.preset !== preset) {
      this.preset = preset;
      this.time = 0;
    } else {
      this.time += dt;
    }

    const { handle, uniforms: u } = this.program;
    gl.viewport(0, 0, width, height);
    gl.useProgram(handle);
    gl.uniform2f(u.uRes, width, height);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uKick, Math.max(signal.beat, signal.impact, signal.energy * 0.55));
    gl.uniform1f(u.uBass, signal.bass);
    gl.uniform2f(u.uMouse, this.pointerX, this.pointerY);
    gl.uniform1i(u.uHack, paperxPresets.findIndex(([id]) => id === preset));
    gl.uniform1f(u.uBrightness, brightness);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose() {
    if (this.gl.isContextLost()) return;
    this.gl.useProgram(null);
    this.gl.deleteProgram(this.program.handle);
  }
}
