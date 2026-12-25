// SPDX-License-Identifier: GPL-3.0-only
// Procedural WebGL2 3D Pipes renderer with Utah Teapot joints, 9 themes,
// 3 camera modes, wireframe rendering, and audio-reactive modulation.
import type { Signal } from "./audio";
import type { PipeCameraMode, PipeJointStyle, PipeThemeId } from "./presets";

export interface PipesOptions {
  theme: PipeThemeId;
  joints: PipeJointStyle;
  camera: PipeCameraMode;
  wireframe: boolean;
  audioReactive: boolean;
  brightness: number;
}

type Vec3 = [number, number, number];

interface ThemeSpec {
  bg: Vec3;
  accent: Vec3;
  shininess: number;
  specular: number;
  palette: Vec3[];
}

const hex = (h: string): Vec3 => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
];

const THEMES: Record<PipeThemeId, ThemeSpec> = {
  classic: {
    bg: hex("#070a10"),
    accent: hex("#ffd66b"),
    shininess: 56,
    specular: 0.72,
    palette: [hex("#2d7ff9"), hex("#2ec27e"), hex("#e04850"), hex("#f5c211"), hex("#9a6bff"), hex("#c6d1dc")],
  },
  everforest: {
    bg: hex("#151a1d"),
    accent: hex("#dbbc7f"),
    shininess: 38,
    specular: 0.52,
    palette: [hex("#a7c080"), hex("#83c092"), hex("#dbbc7f"), hex("#e67e80"), hex("#7fbbb3"), hex("#d699b6")],
  },
  cyber: {
    bg: hex("#070612"),
    accent: hex("#00f5ff"),
    shininess: 72,
    specular: 0.9,
    palette: [hex("#00f0ff"), hex("#ff2a85"), hex("#b4ff39"), hex("#9d4edd"), hex("#ffbe0b"), hex("#d2e4ff")],
  },
  nord: {
    bg: hex("#141923"),
    accent: hex("#88c0d0"),
    shininess: 42,
    specular: 0.56,
    palette: [hex("#88c0d0"), hex("#81a1c1"), hex("#5e81ac"), hex("#a3be8c"), hex("#bf616a"), hex("#d8dee9")],
  },
  jade: {
    bg: hex("#0a1411"),
    accent: hex("#d5bb84"),
    shininess: 52,
    specular: 0.68,
    palette: [hex("#8ab994"), hex("#2ea87e"), hex("#d5bb84"), hex("#52b788"), hex("#a9d6b8"), hex("#d8dab8")],
  },
  copper: {
    bg: hex("#130e0b"),
    accent: hex("#f0c674"),
    shininess: 68,
    specular: 0.88,
    palette: [hex("#d97742"), hex("#4db6ac"), hex("#b87333"), hex("#e6c27a"), hex("#8c4a2f"), hex("#8d99ae")],
  },
  sunset: {
    bg: hex("#170b15"),
    accent: hex("#ffd166"),
    shininess: 48,
    specular: 0.66,
    palette: [hex("#ff6b6b"), hex("#ff9f43"), hex("#ffd166"), hex("#f15bb5"), hex("#9b5de5"), hex("#ff8fab")],
  },
  tokyo: {
    bg: hex("#10121d"),
    accent: hex("#7dcfff"),
    shininess: 58,
    specular: 0.74,
    palette: [hex("#7aa2f7"), hex("#7dcfff"), hex("#bb9af7"), hex("#f7768e"), hex("#9ece6a"), hex("#e0af68")],
  },
  vapor: {
    bg: hex("#150b21"),
    accent: hex("#05ffa1"),
    shininess: 60,
    specular: 0.78,
    palette: [hex("#ff71ce"), hex("#01cdfe"), hex("#05ffa1"), hex("#b967ff"), hex("#fffb96"), hex("#ff9e9e")],
  },
};

const VERTEX_SHADER = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNorm;
uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat3 uNormalMat;
out vec3 vWorldPos;
out vec3 vNormal;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(uNormalMat * aNorm);
  gl_Position = uViewProj * wp;
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vNormal;
uniform vec3 uCameraPos;
uniform vec3 uColor;
uniform vec3 uBg;
uniform vec3 uAccent;
uniform float uShininess;
uniform float uSpecular;
uniform float uPulse;
uniform float uGlow;
uniform float uBrightness;
uniform float uWireMode;
out vec4 fragColor;
void main() {
  float dist = length(uCameraPos - vWorldPos);
  float fog = clamp((dist - 12.0) / 26.0, 0.0, 0.88);
  if (uWireMode > 1.5) {
    vec3 wireCol = mix(uColor * 1.25 + 0.14, uAccent * 1.35, clamp(uPulse * 0.55 + uGlow * 0.45, 0.0, 0.85));
    wireCol = mix(wireCol, uBg, fog * 0.75) * uBrightness;
    fragColor = vec4(wireCol, 1.0);
    return;
  }
  if (uWireMode > 0.5) {
    vec3 fillCol = mix(uBg * 1.08 + uColor * 0.06, uBg, fog) * uBrightness;
    fragColor = vec4(fillCol, 1.0);
    return;
  }
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCameraPos - vWorldPos);
  vec3 L1 = normalize(vec3(0.55, 0.82, 0.45));
  vec3 L2 = normalize(vec3(-0.75, 0.25, -0.58));
  vec3 L3 = normalize(vec3(0.15, -0.9, 0.3));
  float d1 = max(dot(N, L1), 0.0);
  float d2 = max(dot(N, L2), 0.0);
  float d3 = max(dot(N, L3), 0.0);
  vec3 H1 = normalize(L1 + V);
  vec3 H2 = normalize(L2 + V);
  float s1 = pow(max(dot(N, H1), 0.0), uShininess) * uSpecular;
  float s2 = pow(max(dot(N, H2), 0.0), uShininess * 0.65) * (uSpecular * 0.35);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 base = uColor * (0.19 + d1 * 0.78 + d2 * 0.32 + d3 * 0.14);
  vec3 spec = mix(vec3(1.0), uAccent, 0.35) * (s1 + s2);
  vec3 rim = mix(uColor, uAccent, 0.65) * fresnel * (0.28 + uPulse * 0.72 + uGlow * 0.48);
  vec3 emissive = mix(uColor, uAccent, 0.5) * (uGlow * 0.24 + uPulse * 0.16);
  vec3 color = mix(base + spec + rim + emissive, uBg, fog) * uBrightness;
  fragColor = vec4(color, 1.0);
}`;

interface MeshData {
  vertices: Float32Array;
  indices: Uint16Array;
  wireIndices: Uint16Array;
}

interface GPUMesh {
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  ibo: WebGLBuffer;
  wireIbo: WebGLBuffer;
  count: number;
  wireCount: number;
}

function buildWireIndices(indices: number[]): Uint16Array {
  const seen = new Set<number>();
  const lines: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const tri = [indices[i], indices[i + 1], indices[i + 2]];
    for (let e = 0; e < 3; e++) {
      const a = tri[e], b = tri[(e + 1) % 3];
      const lo = a < b ? a : b, hi = a < b ? b : a;
      const key = (lo << 16) | hi;
      if (!seen.has(key)) {
        seen.add(key);
        lines.push(lo, hi);
      }
    }
  }
  return new Uint16Array(lines);
}

function buildCylinder(segments = 20): MeshData {
  const verts: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= 1; r++) {
    const z = r;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      verts.push(c, s, z, c, s, 0);
    }
  }
  const stride = segments + 1;
  for (let i = 0; i < segments; i++) {
    const a = i, b = i + 1, c = stride + i, d = stride + i + 1;
    idx.push(a, b, d, a, d, c);
  }
  return { vertices: new Float32Array(verts), indices: new Uint16Array(idx), wireIndices: buildWireIndices(idx) };
}

function buildSphere(slices = 18, stacks = 12): MeshData {
  const verts: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= stacks; j++) {
    const v = j / stacks;
    const phi = v * Math.PI;
    const sp = Math.sin(phi), cp = Math.cos(phi);
    for (let i = 0; i <= slices; i++) {
      const u = i / slices;
      const theta = u * Math.PI * 2;
      const nx = sp * Math.cos(theta), ny = cp, nz = sp * Math.sin(theta);
      verts.push(nx, ny, nz, nx, ny, nz);
    }
  }
  const stride = slices + 1;
  for (let j = 0; j < stacks; j++) {
    for (let i = 0; i < slices; i++) {
      const a = j * stride + i, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  return { vertices: new Float32Array(verts), indices: new Uint16Array(idx), wireIndices: buildWireIndices(idx) };
}

// Quarter-torus in local XY plane: center at origin, major radius R, tube radius r.
// Sweeps theta in [0, pi/2] from (R, 0, 0) with tangent +Y to (0, R, 0) with tangent -X.
function buildElbow(majorR = 0.24, tubeR = 0.21, arcSteps = 12, ringSteps = 16): MeshData {
  const verts: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= arcSteps; i++) {
    const theta = (i / arcSteps) * (Math.PI * 0.5);
    const ct = Math.cos(theta), st = Math.sin(theta);
    const cx = majorR * ct, cy = majorR * st;
    for (let j = 0; j <= ringSteps; j++) {
      const phi = (j / ringSteps) * Math.PI * 2;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const nx = ct * cp, ny = st * cp, nz = sp;
      verts.push(cx + tubeR * nx, cy + tubeR * ny, tubeR * nz, nx, ny, nz);
    }
  }
  const stride = ringSteps + 1;
  for (let i = 0; i < arcSteps; i++) {
    for (let j = 0; j < ringSteps; j++) {
      const a = i * stride + j, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  return { vertices: new Float32Array(verts), indices: new Uint16Array(idx), wireIndices: buildWireIndices(idx) };
}

function buildLathe(profile: [number, number][], slices = 22, verts: number[], idx: number[]) {
  const base = verts.length / 6;
  const normals: [number, number][] = [];
  for (let j = 0; j < profile.length; j++) {
    const prev = profile[Math.max(0, j - 1)];
    const next = profile[Math.min(profile.length - 1, j + 1)];
    const dr = next[0] - prev[0], dy = next[1] - prev[1];
    const len = Math.hypot(dr, dy) || 1;
    // Outward normal for bottom-to-top profile: (dy, -dr)
    normals.push([dy / len, -dr / len]);
  }
  for (let j = 0; j < profile.length; j++) {
    const [r, y] = profile[j];
    const [nr, ny] = normals[j];
    for (let i = 0; i <= slices; i++) {
      const a = (i / slices) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      verts.push(r * c, y, r * s, nr * c, ny, nr * s);
    }
  }
  const stride = slices + 1;
  for (let j = 0; j < profile.length - 1; j++) {
    for (let i = 0; i < slices; i++) {
      const a = base + j * stride + i, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
}

function cubicBezier(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): Vec3 {
  const u = 1 - t;
  const uu = u * u, tt = t * t;
  const b0 = uu * u, b1 = 3 * uu * t, b2 = 3 * u * tt, b3 = tt * t;
  return [
    b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0],
    b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1],
    b0 * p0[2] + b1 * p1[2] + b2 * p2[2] + b3 * p3[2],
  ];
}

function sub3(a: Vec3, b: Vec3): Vec3 { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross3(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function norm3(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function buildTube(points: Vec3[], radii: number[], ringSteps: number, verts: number[], idx: number[]) {
  const base = verts.length / 6;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const tang = norm3(sub3(next, prev));
    // All teapot spout/handle points lie in XY plane, so +Z is a smooth binormal.
    const binorm: Vec3 = [0, 0, 1];
    const side = norm3(cross3(binorm, tang));
    const rad = radii[i];
    for (let j = 0; j <= ringSteps; j++) {
      const a = (j / ringSteps) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const nx = side[0] * c + binorm[0] * s;
      const ny = side[1] * c + binorm[1] * s;
      const nz = side[2] * c + binorm[2] * s;
      verts.push(p[0] + rad * nx, p[1] + rad * ny, p[2] + rad * nz, nx, ny, nz);
    }
  }
  const stride = ringSteps + 1;
  for (let i = 0; i < points.length - 1; i++) {
    for (let j = 0; j < ringSteps; j++) {
      const a = base + i * stride + j, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
}

// Stylized procedural Utah Teapot (Martin Newell silhouette: lathe body + lid + finial + S-spout + D-handle).
function buildUtahTeapot(): MeshData {
  const verts: number[] = [];
  const idx: number[] = [];
  const body: [number, number][] = [
    [0.001, -0.44],
    [0.40, -0.44],
    [0.46, -0.40],
    [0.64, -0.28],
    [0.76, -0.10],
    [0.79, 0.08],
    [0.72, 0.24],
    [0.58, 0.36],
    [0.49, 0.42],
    [0.54, 0.46],
    [0.47, 0.46],
    [0.44, 0.42],
  ];
  buildLathe(body, 22, verts, idx);

  const lid: [number, number][] = [
    [0.45, 0.42],
    [0.40, 0.48],
    [0.24, 0.54],
    [0.09, 0.56],
    [0.06, 0.60],
    [0.13, 0.65],
    [0.12, 0.70],
    [0.05, 0.73],
    [0.001, 0.74],
  ];
  buildLathe(lid, 18, verts, idx);

  const spoutPts: Vec3[] = [];
  const spoutRad: number[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    spoutPts.push(cubicBezier([0.56, -0.16, 0], [0.98, -0.12, 0], [0.88, 0.28, 0], [1.18, 0.44, 0], t));
    const flare = t > 0.85 ? (t - 0.85) * 0.14 : 0;
    spoutRad.push(0.20 * (1 - t * 0.64) + flare);
  }
  buildTube(spoutPts, spoutRad, 12, verts, idx);

  const handlePts: Vec3[] = [];
  const handleRad: number[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    handlePts.push(cubicBezier([-0.50, 0.32, 0], [-1.06, 0.40, 0], [-1.08, -0.18, 0], [-0.62, -0.22, 0], t));
    handleRad.push(0.072 + 0.014 * Math.sin(t * Math.PI));
  }
  buildTube(handlePts, handleRad, 10, verts, idx);

  return { vertices: new Float32Array(verts), indices: new Uint16Array(idx), wireIndices: buildWireIndices(idx) };
}

function buildCollar(): MeshData {
  const verts: number[] = [];
  const idx: number[] = [];
  const profile: [number, number][] = [
    [0.20, -0.14],
    [0.29, -0.12],
    [0.31, -0.06],
    [0.31, 0.06],
    [0.29, 0.12],
    [0.20, 0.14],
  ];
  buildLathe(profile, 18, verts, idx);
  return { vertices: new Float32Array(verts), indices: new Uint16Array(idx), wireIndices: buildWireIndices(idx) };
}

// Column-major 4x4 matrix helpers
function perspective(fovy: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fovy * 0.5);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function lookAt(eye: Vec3, target: Vec3, up: Vec3): Float32Array {
  const z = norm3(sub3(eye, target));
  const x = norm3(cross3(up, z));
  const y = cross3(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]),
    -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]),
    -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]),
    1,
  ]);
}

function mulMat4(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function normalMatFromModel(m: Float32Array, out: Float32Array) {
  const a00 = m[0], a01 = m[1], a02 = m[2];
  const a10 = m[4], a11 = m[5], a12 = m[6];
  const a20 = m[8], a21 = m[9], a22 = m[10];
  const b01 = a22 * a11 - a12 * a21;
  const b11 = -a22 * a10 + a12 * a20;
  const b21 = a21 * a10 - a11 * a20;
  let det = a00 * b01 + a01 * b11 + a02 * b21;
  if (!det) det = 1;
  det = 1 / det;
  // Transpose of inverse = cofactor / det
  out[0] = b01 * det;
  out[1] = b11 * det;
  out[2] = b21 * det;
  out[3] = (-a22 * a01 + a02 * a21) * det;
  out[4] = (a22 * a00 - a02 * a20) * det;
  out[5] = (-a21 * a00 + a01 * a20) * det;
  out[6] = (a12 * a01 - a02 * a11) * det;
  out[7] = (-a12 * a00 + a02 * a10) * det;
  out[8] = (a11 * a00 - a01 * a10) * det;
}

function basisMatrix(x: Vec3, y: Vec3, z: Vec3, t: Vec3, out: Float32Array) {
  out[0] = x[0]; out[1] = x[1]; out[2] = x[2]; out[3] = 0;
  out[4] = y[0]; out[5] = y[1]; out[6] = y[2]; out[7] = 0;
  out[8] = z[0]; out[9] = z[1]; out[10] = z[2]; out[11] = 0;
  out[12] = t[0]; out[13] = t[1]; out[14] = t[2]; out[15] = 1;
}

function scaleVec(v: Vec3, s: number): Vec3 { return [v[0] * s, v[1] * s, v[2] * s]; }

const DIRS: Vec3[] = [
  [1, 0, 0], [-1, 0, 0],
  [0, 1, 0], [0, -1, 0],
  [0, 0, 1], [0, 0, -1],
];

const GRID_X = 13, GRID_Y = 11, GRID_Z = 13;
const HALF_X = (GRID_X - 1) * 0.5, HALF_Y = (GRID_Y - 1) * 0.5, HALF_Z = (GRID_Z - 1) * 0.5;
const TOTAL_CELLS = GRID_X * GRID_Y * GRID_Z;
const MAX_OCCUPANCY = Math.floor(TOTAL_CELLS * 0.30);
const PIPE_RADIUS = 0.21;
const ELBOW_INSET = 0.24;

interface PipeSegment {
  from: Vec3;
  dir: Vec3;
  length: number;
  colorIdx: number;
  startTrim: boolean;
  endTrim: boolean;
  head: boolean;
}

interface PipeJoint {
  pos: Vec3;
  dirIn: Vec3;
  dirOut: Vec3;
  kind: "cap" | "turn" | "straight";
  colorIdx: number;
  seed: number;
  yaw: number;
}

interface PipeBuilder {
  gx: number;
  gy: number;
  gz: number;
  dirIdx: number;
  colorIdx: number;
  progress: number;
  stepsLeft: number;
  activeSegment: PipeSegment | null;
  lastSegment: PipeSegment | null;
}

const cellIndex = (x: number, y: number, z: number) => (y * GRID_Z + z) * GRID_X + x;
const toWorld = (x: number, y: number, z: number): Vec3 => [x - HALF_X, y - HALF_Y, z - HALF_Z];

export class PipesRenderer {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly uniforms: Record<string, WebGLUniformLocation | null>;
  private readonly cylinder: GPUMesh;
  private readonly sphere: GPUMesh;
  private readonly elbow: GPUMesh;
  private readonly collar: GPUMesh;
  private readonly teapot: GPUMesh;
  private readonly occupied = new Uint8Array(TOTAL_CELLS);
  private readonly segments: PipeSegment[] = [];
  private readonly joints: PipeJoint[] = [];
  private readonly builders: PipeBuilder[] = [];
  private readonly modelMat = new Float32Array(16);
  private readonly normalMat = new Float32Array(9);
  private occupiedCount = 0;
  private turnCounter = 0;
  private colorCursor = 0;
  private time = 0;
  private orbitYaw = 0.55;
  private orbitPitch = 0.34;
  private focusTarget: Vec3 = [0, 0, 0];
  private fade = 1;
  private resetting = false;
  private disposed = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, depth: true });
    if (!gl) throw new Error("WebGL2 is unavailable for 3D Pipes.");
    this.gl = gl;
    const vs = this.compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      throw new Error("WebGL could not allocate the 3D Pipes program.");
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.detachShader(program, vs);
    gl.detachShader(program, fs);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(log || "Could not link the 3D Pipes shader.");
    }
    this.program = program;
    const names = [
      "uModel", "uViewProj", "uNormalMat", "uCameraPos",
      "uColor", "uBg", "uAccent", "uShininess", "uSpecular",
      "uPulse", "uGlow", "uBrightness", "uWireMode",
    ];
    this.uniforms = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(program, n)]));
    this.cylinder = this.uploadMesh(buildCylinder(20));
    this.sphere = this.uploadMesh(buildSphere(18, 12));
    this.elbow = this.uploadMesh(buildElbow(ELBOW_INSET, PIPE_RADIUS * 1.04, 12, 16));
    this.collar = this.uploadMesh(buildCollar());
    this.teapot = this.uploadMesh(buildUtahTeapot());
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    this.reset();
  }

  private compileShader(kind: number, src: string) {
    const gl = this.gl;
    const s = gl.createShader(kind);
    if (!s) throw new Error("WebGL could not allocate a shader.");
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s;
    const info = gl.getShaderInfoLog(s) || "Could not compile 3D Pipes shader.";
    gl.deleteShader(s);
    throw new Error(info);
  }

  private uploadMesh(mesh: MeshData): GPUMesh {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    const ibo = gl.createBuffer();
    const wireIbo = gl.createBuffer();
    if (!vao || !vbo || !ibo || !wireIbo) throw new Error("WebGL could not allocate mesh buffers.");
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.wireIndices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    return { vao, vbo, ibo, wireIbo, count: mesh.indices.length, wireCount: mesh.wireIndices.length };
  }

  nudgeOrbit(dx: number, dy: number) {
    this.orbitYaw += dx * 2.6;
    this.orbitPitch = Math.max(-1.15, Math.min(1.15, this.orbitPitch + dy * 2.0));
  }

  reset() {
    this.occupied.fill(0);
    this.segments.length = 0;
    this.joints.length = 0;
    this.builders.length = 0;
    this.occupiedCount = 0;
    this.turnCounter = 0;
    this.fade = 1;
    this.resetting = false;
    for (let i = 0; i < 3; i++) this.spawnBuilder();
    // Pre-warm a small opening lattice so the first frame already looks rich.
    for (let step = 0; step < 18; step++) this.advance(0.14);
  }

  private pickFreeCell(): [number, number, number] | null {
    for (let attempt = 0; attempt < 64; attempt++) {
      const gx = 1 + Math.floor(Math.random() * (GRID_X - 2));
      const gy = 1 + Math.floor(Math.random() * (GRID_Y - 2));
      const gz = 1 + Math.floor(Math.random() * (GRID_Z - 2));
      if (!this.occupied[cellIndex(gx, gy, gz)]) return [gx, gy, gz];
    }
    return null;
  }

  private neighbors(gx: number, gy: number, gz: number): number[] {
    const out: number[] = [];
    for (let d = 0; d < 6; d++) {
      const [dx, dy, dz] = DIRS[d];
      const nx = gx + dx, ny = gy + dy, nz = gz + dz;
      if (nx < 0 || nx >= GRID_X || ny < 0 || ny >= GRID_Y || nz < 0 || nz >= GRID_Z) continue;
      if (!this.occupied[cellIndex(nx, ny, nz)]) out.push(d);
    }
    return out;
  }

  private spawnBuilder(): boolean {
    const start = this.pickFreeCell();
    if (!start) return false;
    const [gx, gy, gz] = start;
    const open = this.neighbors(gx, gy, gz);
    if (!open.length) return false;
    const dirIdx = open[Math.floor(Math.random() * open.length)];
    const colorIdx = this.colorCursor++ % 6;
    this.occupied[cellIndex(gx, gy, gz)] = 1;
    this.occupiedCount++;
    const pos = toWorld(gx, gy, gz);
    this.joints.push({
      pos,
      dirIn: DIRS[dirIdx],
      dirOut: DIRS[dirIdx],
      kind: "cap",
      colorIdx,
      seed: Math.random(),
      yaw: Math.random() * Math.PI * 2,
    });
    this.builders.push({
      gx, gy, gz, dirIdx, colorIdx,
      progress: 0,
      stepsLeft: 16 + Math.floor(Math.random() * 20),
      activeSegment: null,
      lastSegment: null,
    });
    return true;
  }

  private advance(dt: number) {
    if (this.resetting) {
      this.fade = Math.max(0, this.fade - dt * 1.4);
      if (this.fade <= 0.02) this.reset();
      return;
    }
    if (this.occupiedCount >= MAX_OCCUPANCY) {
      this.resetting = true;
      return;
    }
    const speed = 3.4;
    for (let i = this.builders.length - 1; i >= 0; i--) {
      const b = this.builders[i];
      if (!b.activeSegment) {
        const open = this.neighbors(b.gx, b.gy, b.gz);
        if (!open.length || b.stepsLeft <= 0) {
          this.joints.push({
            pos: toWorld(b.gx, b.gy, b.gz),
            dirIn: DIRS[b.dirIdx],
            dirOut: DIRS[b.dirIdx],
            kind: "cap",
            colorIdx: b.colorIdx,
            seed: Math.random(),
            yaw: Math.random() * Math.PI * 2,
          });
          this.builders.splice(i, 1);
          this.spawnBuilder();
          continue;
        }
        const canContinue = open.includes(b.dirIdx);
        let nextDir = b.dirIdx;
        if (!canContinue || Math.random() < 0.44) {
          const turns = open.filter((d) => d !== b.dirIdx);
          nextDir = turns.length ? turns[Math.floor(Math.random() * turns.length)] : b.dirIdx;
        }
        const turned = nextDir !== b.dirIdx;
        const pos = toWorld(b.gx, b.gy, b.gz);
        let isElbowSeed = false;
        if (turned) {
          this.turnCounter++;
          const seed = this.turnCounter === 6 ? 0.02 : Math.random();
          isElbowSeed = seed >= 0.34;
          if (isElbowSeed && b.lastSegment) b.lastSegment.endTrim = true;
          this.joints.push({
            pos,
            dirIn: DIRS[b.dirIdx],
            dirOut: DIRS[nextDir],
            kind: "turn",
            colorIdx: b.colorIdx,
            seed,
            yaw: Math.atan2(DIRS[nextDir][0] - DIRS[b.dirIdx][0], DIRS[nextDir][2] - DIRS[b.dirIdx][2]),
          });
        } else if (Math.random() < 0.25) {
          this.joints.push({
            pos,
            dirIn: DIRS[b.dirIdx],
            dirOut: DIRS[nextDir],
            kind: "straight",
            colorIdx: b.colorIdx,
            seed: Math.random(),
            yaw: 0,
          });
        }
        b.dirIdx = nextDir;
        const [dx, dy, dz] = DIRS[nextDir];
        const nx = b.gx + dx, ny = b.gy + dy, nz = b.gz + dz;
        this.occupied[cellIndex(nx, ny, nz)] = 1;
        this.occupiedCount++;
        const seg: PipeSegment = {
          from: pos,
          dir: DIRS[nextDir],
          length: 0.02,
          colorIdx: b.colorIdx,
          startTrim: turned && isElbowSeed,
          endTrim: false,
          head: true,
        };
        this.segments.push(seg);
        b.activeSegment = seg;
        b.progress = 0;
      }

      b.progress += dt * speed;
      if (b.progress >= 1) {
        const seg = b.activeSegment!;
        seg.length = 1;
        seg.head = false;
        const [dx, dy, dz] = DIRS[b.dirIdx];
        b.gx += dx; b.gy += dy; b.gz += dz;
        b.stepsLeft--;
        b.lastSegment = seg;
        b.activeSegment = null;
      } else {
        b.activeSegment!.length = Math.max(0.02, b.progress);
      }
    }
    while (this.builders.length < 3 && this.occupiedCount < MAX_OCCUPANCY) {
      if (!this.spawnBuilder()) break;
    }
  }

  private drawMesh(mesh: GPUMesh, wireframe: boolean) {
    const gl = this.gl;
    gl.bindVertexArray(mesh.vao);
    if (wireframe) {
      gl.uniform1f(this.uniforms.uWireMode, 1);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.0, 1.0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.POLYGON_OFFSET_FILL);

      gl.uniform1f(this.uniforms.uWireMode, 2);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.wireIbo);
      gl.drawElements(gl.LINES, mesh.wireCount, gl.UNSIGNED_SHORT, 0);
    } else {
      gl.uniform1f(this.uniforms.uWireMode, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    const gl = this.gl;
    if (!gl.isContextLost()) {
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
      gl.useProgram(null);
      for (const mesh of [this.cylinder, this.sphere, this.elbow, this.collar, this.teapot]) {
        gl.deleteBuffer(mesh.vbo);
        gl.deleteBuffer(mesh.ibo);
        gl.deleteBuffer(mesh.wireIbo);
        gl.deleteVertexArray(mesh.vao);
      }
      gl.deleteProgram(this.program);
    }
    this.segments.length = 0;
    this.joints.length = 0;
    this.builders.length = 0;
  }

  draw(dt: number, size: number, signal: Signal, options: PipesOptions) {
    const gl = this.gl;
    if (this.disposed || gl.isContextLost()) return;
    const cssW = this.canvas.clientWidth, cssH = this.canvas.clientHeight;
    if (!cssW || !cssH) return;
    const ratio = Math.min(devicePixelRatio || 1, 1.5, size / Math.max(cssW, cssH));
    const width = Math.max(1, Math.round(cssW * ratio));
    const height = Math.max(1, Math.round(cssH * ratio));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    gl.viewport(0, 0, width, height);

    const reactive = options.audioReactive && signal.active > 0;
    const bass = reactive ? signal.bass : 0;
    const beat = reactive ? signal.beat : 0;
    const energy = reactive ? signal.energy : 0;
    const impact = reactive ? signal.impact : 0;

    this.time += dt;
    if (dt > 0) this.advance(dt * (1 + energy * 0.75));

    const theme = THEMES[options.theme] ?? THEMES.classic;
    const fadeBrightness = options.brightness * this.fade;
    gl.clearColor(theme.bg[0] * fadeBrightness, theme.bg[1] * fadeBrightness, theme.bg[2] * fadeBrightness, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // Camera rig
    let camPos: Vec3;
    let camTarget: Vec3 = [0, 0, 0];
    if (options.camera === "orbit") {
      const yaw = this.orbitYaw + this.time * 0.24;
      const pitch = Math.max(-1.05, Math.min(1.05, this.orbitPitch + Math.sin(this.time * 0.31) * 0.16));
      const radius = 15.8 - beat * 0.55;
      camPos = [
        Math.cos(pitch) * Math.sin(yaw) * radius,
        Math.sin(pitch) * radius,
        Math.cos(pitch) * Math.cos(yaw) * radius,
      ];
    } else if (options.camera === "drift") {
      const lead = this.builders[0];
      const desired: Vec3 = lead ? toWorld(lead.gx, lead.gy, lead.gz) : [0, 0, 0];
      const blend = 1 - Math.exp(-Math.max(dt, 0.016) * 1.4);
      this.focusTarget = [
        this.focusTarget[0] + (desired[0] * 0.45 - this.focusTarget[0]) * blend,
        this.focusTarget[1] + (desired[1] * 0.45 - this.focusTarget[1]) * blend,
        this.focusTarget[2] + (desired[2] * 0.45 - this.focusTarget[2]) * blend,
      ];
      camTarget = this.focusTarget;
      const yaw = this.orbitYaw + Math.sin(this.time * 0.19) * 1.6;
      const r = 11.4 + Math.sin(this.time * 0.37) * 2.4 - beat * 0.4;
      camPos = [
        camTarget[0] + Math.sin(yaw) * r,
        camTarget[1] + Math.sin(this.time * 0.27) * 4.4 + this.orbitPitch * 4.0,
        camTarget[2] + Math.cos(yaw) * r,
      ];
    } else {
      const yaw = this.orbitYaw;
      const pitch = this.orbitPitch;
      const radius = 16.5;
      camPos = [
        Math.cos(pitch) * Math.sin(yaw) * radius,
        Math.sin(pitch) * radius,
        Math.cos(pitch) * Math.cos(yaw) * radius,
      ];
    }

    const proj = perspective(Math.PI / 4, width / height, 0.2, 80);
    const view = lookAt(camPos, camTarget, [0, 1, 0]);
    const viewProj = mulMat4(proj, view);

    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.uniforms.uViewProj, false, viewProj);
    gl.uniform3fv(this.uniforms.uCameraPos, camPos);
    gl.uniform3fv(this.uniforms.uBg, theme.bg);
    gl.uniform3fv(this.uniforms.uAccent, theme.accent);
    gl.uniform1f(this.uniforms.uShininess, theme.shininess);
    gl.uniform1f(this.uniforms.uSpecular, theme.specular + impact * 0.28);
    gl.uniform1f(this.uniforms.uBrightness, fadeBrightness);

    const pulseScale = 1 + bass * 0.16 + beat * 0.12;
    const pipeR = PIPE_RADIUS * pulseScale;
    const useElbows = options.joints === "mixed";

    // Draw pipe segments
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      const color = theme.palette[seg.colorIdx % theme.palette.length];
      const startOff = useElbows && seg.startTrim ? ELBOW_INSET : 0;
      const endOff = useElbows && seg.endTrim ? ELBOW_INSET : 0;
      const len = Math.max(0.01, seg.length - startOff - endOff);
      const d = seg.dir;
      const upRef: Vec3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const bx = norm3(cross3(upRef, d));
      const by = cross3(d, bx);
      const origin: Vec3 = [
        seg.from[0] + d[0] * startOff,
        seg.from[1] + d[1] * startOff,
        seg.from[2] + d[2] * startOff,
      ];
      basisMatrix(scaleVec(bx, pipeR), scaleVec(by, pipeR), scaleVec(d, len), origin, this.modelMat);
      normalMatFromModel(this.modelMat, this.normalMat);
      gl.uniformMatrix4fv(this.uniforms.uModel, false, this.modelMat);
      gl.uniformMatrix3fv(this.uniforms.uNormalMat, false, this.normalMat);
      gl.uniform3fv(this.uniforms.uColor, color);
      gl.uniform1f(this.uniforms.uPulse, beat * 0.85 + bass * 0.35);
      gl.uniform1f(this.uniforms.uGlow, seg.head ? 0.55 + impact * 0.65 : 0);
      this.drawMesh(this.cylinder, options.wireframe);
    }

    // Draw joints (spheres, elbows, collars, and Utah Teapots!)
    const sphereR = PIPE_RADIUS * 1.46 * (1 + beat * 0.18 + bass * 0.10);
    const teapotScale = 0.44 * (1 + beat * 0.22 + bass * 0.10);
    for (let i = 0; i < this.joints.length; i++) {
      const j = this.joints[i];
      const color = theme.palette[j.colorIdx % theme.palette.length];
      gl.uniform1f(this.uniforms.uPulse, beat * 0.9 + impact * 0.4);

      if (j.kind === "cap") {
        basisMatrix([sphereR, 0, 0], [0, sphereR, 0], [0, 0, sphereR], j.pos, this.modelMat);
        normalMatFromModel(this.modelMat, this.normalMat);
        gl.uniformMatrix4fv(this.uniforms.uModel, false, this.modelMat);
        gl.uniformMatrix3fv(this.uniforms.uNormalMat, false, this.normalMat);
        gl.uniform3fv(this.uniforms.uColor, color);
        gl.uniform1f(this.uniforms.uGlow, 0.12);
        this.drawMesh(this.sphere, options.wireframe);
        continue;
      }

      if (j.kind === "straight") {
        if (options.joints === "classic") continue;
        const d = j.dirOut;
        const upRef: Vec3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        const bx = norm3(cross3(upRef, d));
        const bz = cross3(bx, d);
        const s = pulseScale;
        basisMatrix(scaleVec(bx, s), scaleVec(d, s), scaleVec(bz, s), j.pos, this.modelMat);
        normalMatFromModel(this.modelMat, this.normalMat);
        gl.uniformMatrix4fv(this.uniforms.uModel, false, this.modelMat);
        gl.uniformMatrix3fv(this.uniforms.uNormalMat, false, this.normalMat);
        gl.uniform3fv(this.uniforms.uColor, theme.accent);
        gl.uniform1f(this.uniforms.uGlow, 0.15 + impact * 0.3);
        this.drawMesh(this.collar, options.wireframe);
        continue;
      }

      // Turn joint
      const isTeapot =
        options.joints === "teapot" ||
        (options.joints === "mixed" && j.seed < 0.10);

      if (isTeapot) {
        const spin = j.yaw + this.time * (0.45 + energy * 0.6);
        const c = Math.cos(spin) * teapotScale, s = Math.sin(spin) * teapotScale;
        basisMatrix([c, 0, -s], [0, teapotScale, 0], [s, 0, c], j.pos, this.modelMat);
        normalMatFromModel(this.modelMat, this.normalMat);
        gl.uniformMatrix4fv(this.uniforms.uModel, false, this.modelMat);
        gl.uniformMatrix3fv(this.uniforms.uNormalMat, false, this.normalMat);
        const potColor = options.joints === "mixed" ? theme.accent : color;
        gl.uniform3fv(this.uniforms.uColor, potColor);
        gl.uniform1f(this.uniforms.uGlow, 0.28 + beat * 0.45);
        this.drawMesh(this.teapot, options.wireframe);
      } else if (options.joints === "mixed" && j.seed >= 0.34) {
        // Exact tangent-matched 90-degree torus elbow
        const u: Vec3 = [-j.dirOut[0], -j.dirOut[1], -j.dirOut[2]];
        const v: Vec3 = j.dirIn;
        const w = cross3(u, v);
        const center: Vec3 = [
          j.pos[0] + (-j.dirIn[0] + j.dirOut[0]) * ELBOW_INSET,
          j.pos[1] + (-j.dirIn[1] + j.dirOut[1]) * ELBOW_INSET,
          j.pos[2] + (-j.dirIn[2] + j.dirOut[2]) * ELBOW_INSET,
        ];
        basisMatrix(u, v, w, center, this.modelMat);
        normalMatFromModel(this.modelMat, this.normalMat);
        gl.uniformMatrix4fv(this.uniforms.uModel, false, this.modelMat);
        gl.uniformMatrix3fv(this.uniforms.uNormalMat, false, this.normalMat);
        gl.uniform3fv(this.uniforms.uColor, color);
        gl.uniform1f(this.uniforms.uGlow, 0.06);
        this.drawMesh(this.elbow, options.wireframe);
      } else {
        // Classic sphere joint
        basisMatrix([sphereR, 0, 0], [0, sphereR, 0], [0, 0, sphereR], j.pos, this.modelMat);
        normalMatFromModel(this.modelMat, this.normalMat);
        gl.uniformMatrix4fv(this.uniforms.uModel, false, this.modelMat);
        gl.uniformMatrix3fv(this.uniforms.uNormalMat, false, this.normalMat);
        gl.uniform3fv(this.uniforms.uColor, color);
        gl.uniform1f(this.uniforms.uGlow, 0.08);
        this.drawMesh(this.sphere, options.wireframe);
      }
    }

    gl.bindVertexArray(null);
  }
}
