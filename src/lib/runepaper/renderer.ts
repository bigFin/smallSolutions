// SPDX-License-Identifier: GPL-3.0-only
import recipeSource from "./recipes.glsl?raw";
import visualsSource from "./visuals.glsl?raw";
import { audioWidth, type AudioInput, type Signal } from "./audio";

export const fullscreenVertex = `#version 300 es
out vec2 vUv;
void main() {
  vec2 uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = uv;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

const preamble = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform vec3 iResolution;
uniform float iTime, iTimeDelta, iFrameRate, iSampleRate, iChannelTime[4];
uniform int iFrame;
uniform vec3 iChannelResolution[4];
uniform vec4 iMouse, iDate;
uniform sampler2D iChannel0, iChannel1, iChannel2, iChannel3;
uniform vec4 iAudioBands, iAudioState, iAudioVisualizer, iAudioVisualFx, iAudioVisualStyle;
uniform float _rpBrightness;
#define uAudioBands iAudioBands
#define uAudioState iAudioState
#define uAudioVisualizer iAudioVisualizer
#define iAudioLevel iAudioBands.x
#define iAudioBass iAudioBands.y
#define iAudioMid iAudioBands.z
#define iAudioTreble iAudioBands.w
#define iAudioBeat iAudioState.x
#define iAudioActive iAudioState.y
#define iAudioImpact iAudioVisualizer.x
#define iAudioEnergy iAudioVisualizer.y
#define iAudioDrive iAudioVisualizer.z
#define iAudioBrightness iAudioVisualizer.w
#define iAudioVisualPulse iAudioVisualFx.x
#define iAudioVisualWarp iAudioVisualFx.y
#define iAudioVisualGlow iAudioVisualFx.z
#define iAudioVisualEnergy iAudioVisualFx.w
#define texture2D texture
#define mainImage papertoyUserMainImage
out vec4 _fragColor;
`;

const shaderUniforms = ["iResolution", "iTime", "iTimeDelta", "iFrameRate", "iFrame", "iMouse", "iDate",
  "iSampleRate", "iChannelTime[0]", "iChannelResolution[0]", "iChannel0", "iChannel1", "iChannel2", "iChannel3",
  "iAudioBands", "iAudioState", "iAudioVisualizer", "iAudioVisualFx", "iAudioVisualStyle", "_rpBrightness"];
const recipeUniforms = ["uInputTexture", "uResolution", "uAudioBands", "uAudioState", "uAudioVisualizer",
  "uTime", "uShockAge", "uShockStrength", "uEffect", "uStrength", "uBrightness"];

interface Program {
  handle: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

export function compile(gl: WebGL2RenderingContext, kind: number, source: string) {
  const shader = gl.createShader(kind);
  if (!shader) throw new Error("WebGL could not allocate a shader.");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  const log = gl.getShaderInfoLog(shader)?.trim();
  gl.deleteShader(shader);
  throw new Error((log || "The GPU could not compile this shader.")
    .replace(/\b1:(\d+):/g, "line $1:")
    .replace(/papertoyUserMainImage/g, "mainImage"));
}

export function link(gl: WebGL2RenderingContext, vs: WebGLShader, source: string, names: string[]): Program {
  const fragment = compile(gl, gl.FRAGMENT_SHADER, source);
  const handle = gl.createProgram();
  if (!handle) { gl.deleteShader(fragment); throw new Error("WebGL could not allocate a program."); }
  gl.attachShader(handle, vs);
  gl.attachShader(handle, fragment);
  gl.linkProgram(handle);
  gl.detachShader(handle, fragment);
  gl.detachShader(handle, vs);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(handle);
    gl.deleteProgram(handle);
    throw new Error(log || "The GPU could not link this shader.");
  }
  return { handle, uniforms: Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(handle, name)])) };
}

function texture(gl: WebGL2RenderingContext) {
  const handle = gl.createTexture();
  if (!handle) throw new Error("WebGL could not allocate a texture.");
  gl.bindTexture(gl.TEXTURE_2D, handle);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return handle;
}

export interface Look { recipe: number; style: number; strength: number; brightness: number }
export interface Mouse { x: number; y: number; startX: number; startY: number; held: boolean; clicked: boolean }

export class Renderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly vertex: WebGLShader;
  private readonly recipe: Program;
  private readonly audio: WebGLTexture;
  private readonly empty: WebGLTexture;
  private readonly target: WebGLTexture;
  private readonly framebuffer: WebGLFramebuffer;
  private readonly floatTarget: boolean;
  private targetWidth = 0;
  private targetHeight = 0;
  private audioWasLive = false;
  private channelTime = new Float32Array(4);
  private channelResolution = new Float32Array([audioWidth, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  private shader?: Program;
  private frame = 0;
  private time = 0;
  private onset = -Infinity;
  private peak = 0;
  private armed = true;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
    if (!gl) throw new Error("WebGL2 is unavailable. Enable hardware acceleration or try another browser.");
    this.gl = gl;
    this.vertex = compile(gl, gl.VERTEX_SHADER, fullscreenVertex);
    this.recipe = link(gl, this.vertex, recipeSource, recipeUniforms);
    this.floatTarget = !!gl.getExtension("EXT_color_buffer_float") && !!gl.getExtension("OES_texture_float_linear");
    this.audio = texture(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, audioWidth, 2, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    this.empty = texture(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    this.target = texture(gl);
    const fb = gl.createFramebuffer();
    if (!fb) throw new Error("WebGL could not allocate a render target.");
    this.framebuffer = fb;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.target, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  replace(source: string) {
    if (source.length > 100_000) throw new Error("Keep the shader source under 100,000 characters.");
    if (this.gl.isContextLost()) throw new Error("WebGL is recovering; try again after it reconnects.");
    // Keep line count for diagnostics even if a paste includes an ES version header.
    const user = source.replace(/^\uFEFF/, "").replace(/^[\t ]*#version[^\r\n]*/m, "");
    const next = link(this.gl, this.vertex, `${preamble}#line 1 1\n${user}\n#line 1 2\n${visualsSource}`, shaderUniforms);
    if (this.shader) this.gl.deleteProgram(this.shader.handle);
    this.shader = next;
    this.time = this.frame = 0;
  }

  resetAudio() { this.onset = -Infinity; this.peak = 0; this.armed = true; }

  private bind(unit: number, texture: WebGLTexture) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }

  draw(now: number, dt: number, size: number, input: AudioInput, s: Signal, look: Look, mouse: Mouse) {
    const gl = this.gl, shader = this.shader;
    if (!shader || gl.isContextLost()) return;
    const cssW = this.canvas.clientWidth, cssH = this.canvas.clientHeight;
    if (!cssW || !cssH) return;
    const ratio = Math.min(devicePixelRatio || 1, 1.5, size / Math.max(cssW, cssH));
    const width = Math.max(1, Math.round(cssW * ratio)), height = Math.max(1, Math.round(cssH * ratio));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    gl.viewport(0, 0, width, height);

    const fx = s.active && look.recipe !== -1 && look.strength > 0;
    if (fx && (width !== this.targetWidth || height !== this.targetHeight)) {
      this.bind(0, this.target);
      gl.texImage2D(gl.TEXTURE_2D, 0, this.floatTarget ? gl.RGBA16F : gl.RGBA8, width, height, 0, gl.RGBA,
        this.floatTarget ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffer);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("The GPU could not resize the effects buffer.");
      this.targetWidth = width;
      this.targetHeight = height;
    }
    if (this.frame > 0) this.time += dt;
    const delta = this.frame === 0 ? 0 : dt;
    const u = shader.uniforms;
    this.bind(0, this.audio);
    if (u.iChannel0 && (input.hasTexture || this.audioWasLive)) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, audioWidth, 2, gl.RED, gl.UNSIGNED_BYTE, input.pixels);
      this.audioWasLive = input.hasTexture;
    }
    this.bind(1, this.empty);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fx ? this.framebuffer : null);
    gl.useProgram(shader.handle);
    gl.uniform3f(u.iResolution, width, height, 1);
    gl.uniform1f(u.iTime, this.time);
    gl.uniform1f(u.iTimeDelta, delta);
    gl.uniform1f(u.iFrameRate, dt > 0 ? 1 / dt : 60);
    gl.uniform1i(u.iFrame, this.frame++);
    const x = mouse.startX * width, y = mouse.startY * height;
    gl.uniform4f(u.iMouse, mouse.x * width, mouse.y * height, mouse.held ? x : -x, mouse.clicked ? y : -y);
    mouse.clicked = false;
    if (u.iDate) {
      const date = new Date();
      gl.uniform4f(u.iDate, date.getFullYear(), date.getMonth() + 1, date.getDate(),
        date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds() + date.getMilliseconds() / 1000);
    }
    gl.uniform1f(u.iSampleRate, input.sampleRate);
    gl.uniform1i(u.iChannel0, 0);
    gl.uniform1i(u.iChannel1, 1); gl.uniform1i(u.iChannel2, 1); gl.uniform1i(u.iChannel3, 1);
    this.channelTime[0] = input.hasTexture ? input.channelTime : 0;
    gl.uniform1fv(u["iChannelTime[0]"], this.channelTime);
    gl.uniform3fv(u["iChannelResolution[0]"], this.channelResolution);
    gl.uniform4f(u.iAudioBands, s.level, s.bass, s.mid, s.treble);
    gl.uniform4f(u.iAudioState, s.beat, s.active, 0, 0);
    gl.uniform4f(u.iAudioVisualizer, s.impact, s.energy, s.drive, s.brightness);
    const gain = look.style >= 0 && s.active ? look.strength : 0;
    gl.uniform4f(u.iAudioVisualFx, Math.min(1.5, s.impact * gain), Math.min(1.2, s.drive * gain * 0.85),
      Math.min(1.2, s.brightness * gain * 0.75), Math.min(1, s.energy * gain * 0.65));
    gl.uniform4f(u.iAudioVisualStyle, Math.max(0, look.style), 0, 0, 0);
    gl.uniform1f(u._rpBrightness, fx ? 1 : look.brightness);
    // A snippet using discard should not expose stale pixels from a previous frame.
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const transient = Math.max(s.beat, s.impact);
    if (!s.active) { this.armed = true; this.peak = 0; }
    else if (transient < 0.36) this.armed = true;
    else if (this.armed && transient >= 0.45) {
      this.armed = false;
      if (now - this.onset >= 140) { this.onset = now; this.peak = transient; }
    }
    if (!fx) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.bind(0, this.target);
    gl.useProgram(this.recipe.handle);
    const r = this.recipe.uniforms;
    const strength = look.strength;
    // The newer five recipes apply strength to the raw drivers in GLSL.
    const scale = look.recipe < 5 ? strength : 1;
    gl.uniform1i(r.uInputTexture, 0);
    gl.uniform2f(r.uResolution, width, height);
    gl.uniform4f(r.uAudioBands, s.level, s.bass * scale, s.mid, s.treble);
    gl.uniform4f(r.uAudioState, s.beat * scale, s.active, 0, 0);
    gl.uniform4f(r.uAudioVisualizer, s.impact * scale, s.energy * scale, s.drive * scale, s.brightness * scale);
    gl.uniform1f(r.uTime, this.time);
    const age = (now - this.onset) / 1000;
    gl.uniform1f(r.uShockAge, Math.min(0.42, age));
    gl.uniform1f(r.uShockStrength, age < 0.42 ? this.peak * (look.recipe === 4 ? strength : 1) : 0);
    gl.uniform1i(r.uEffect, look.recipe);
    gl.uniform1f(r.uStrength, strength);
    gl.uniform1f(r.uBrightness, look.brightness);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
