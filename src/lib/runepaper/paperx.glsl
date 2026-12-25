#version 300 es
// SPDX-License-Identifier: GPL-3.0-only
// Adapted from the PaperSuite launch playground, not from native hack sources.

precision highp float;
const float TAU = 6.28318530718;
in vec2 vUv;
out vec4 fragColor;
uniform vec2 uRes;
uniform float uTime;
uniform float uKick;
uniform float uBass;
uniform vec2 uMouse;
uniform int uHack;
uniform float uBrightness;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

vec3 pal(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
  return a + b * cos(TAU * (c * t + d));
}

// 0: GLMatrix
float glyph(vec2 cellUv, float seed) {
  vec2 g = floor(cellUv * vec2(4.0, 6.0));
  if (g.x < 0.0 || g.x > 3.0 || g.y < 0.0 || g.y > 5.0) return 0.0;
  float h = hash21(g + vec2(floor(seed * 23.0), floor(seed * 41.0)));
  vec2 f = fract(cellUv * vec2(4.0, 6.0));
  float box = smoothstep(0.14, 0.24, f.x) * (1.0 - smoothstep(0.76, 0.86, f.x))
            * smoothstep(0.14, 0.24, f.y) * (1.0 - smoothstep(0.76, 0.86, f.y));
  return step(0.46, h) * box;
}
vec3 hackMatrix(vec2 rawUv, float t) {
  vec3 col = vec3(0.012, 0.024, 0.020);
  // Two parallax depth layers
  for (int l = 0; l < 2; l++) {
    float fl = float(l);
    float cols = 42.0 + fl * 26.0;
    vec2 grid = rawUv * vec2(cols, cols * 0.56);
    vec2 id = floor(grid);
    vec2 f = fract(grid);
    float speed = 3.2 + hash21(vec2(id.x, 7.3 + fl * 5.0)) * 5.5;
    float head = mod(-t * speed + hash21(vec2(id.x, 19.1 + fl)) * 40.0, 26.0);
    float dist = mod(id.y + head, 26.0);
    float trail = (1.0 - smoothstep(0.0, 14.0, dist));
    float lead = (1.0 - smoothstep(0.0, 1.2, dist));
    float ch = glyph(f, hash21(id + floor(t * 5.0 + id.x)));
    vec3 gCol = mix(vec3(0.10, 0.62, 0.42), vec3(0.75, 1.0, 0.85), lead);
    col += gCol * ch * (trail * 0.82 + lead * 0.95) * (l == 0 ? 0.95 : 0.42);
  }
  // Subtle CRT scanline
  col *= 0.88 + 0.12 * sin(rawUv.y * uRes.y * 1.1);
  col += vec3(0.04, 0.16, 0.12) * uKick * 0.35;
  return col;
}

// 1: Hypertorus (4D-inspired glowing twisted torus raymarch)
float sdHypertorus(vec3 p, float t) {
  p.xz = rot2(t * 0.42 + (uMouse.x - 0.5) * 1.2) * p.xz;
  p.xy = rot2(t * 0.31 + (uMouse.y - 0.5) * 0.8) * p.xy;
  float R = 1.15;
  vec2 q = vec2(length(p.xz) - R, p.y);
  float a = atan(p.z, p.x);
  q = rot2(a * 1.5 + t * 0.9) * q;
  float tube = length(vec2(abs(q.x) - 0.24, abs(q.y) - 0.10)) - 0.14;
  float ring = length(q) - 0.42 - 0.06 * sin(a * 4.0 + t * 2.0 + uBass * 1.6);
  return min(tube, ring);
}
vec3 hackHypertorus(vec2 uv, float t) {
  vec3 ro = vec3(0.0, 0.25, 4.7);
  vec3 rd = normalize(vec3(uv, -1.55));
  float d = 0.0;
  bool hit = false;
  float glow = 0.0;
  for (int i = 0; i < 48; i++) {
    vec3 p = ro + rd * d;
    float s = sdHypertorus(p, t);
    glow += exp(-10.0 * abs(s)) * 0.022;
    if (s < 0.006) { hit = true; break; }
    d += s * 0.78;
    if (d > 10.0) break;
  }
  vec3 col = vec3(0.022, 0.032, 0.048);
  if (hit) {
    vec3 p = ro + rd * d;
    vec2 e = vec2(0.008, 0.0);
    vec3 n = normalize(vec3(
      sdHypertorus(p + e.xyy, t) - sdHypertorus(p - e.xyy, t),
      sdHypertorus(p + e.yxy, t) - sdHypertorus(p - e.yxy, t),
      sdHypertorus(p + e.yyx, t) - sdHypertorus(p - e.yyx, t)
    ));
    vec3 l = normalize(vec3(0.6, 0.8, 0.9));
    float diff = max(dot(n, l), 0.0);
    float spec = pow(max(dot(reflect(-l, n), -rd), 0.0), 30.0);
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 2.5);
    vec3 irid = pal(dot(n, rd) * 0.6 + t * 0.14 + length(p) * 0.3, vec3(0.45, 0.55, 0.62), vec3(0.42), vec3(1.0), vec3(0.08, 0.36, 0.55));
    col = irid * (0.25 + diff * 0.95) + vec3(0.95, 0.96, 1.0) * spec + vec3(0.42, 0.92, 0.88) * fres * (0.6 + uKick * 0.6);
  }
  col += vec3(0.32, 0.78, 0.86) * glow * (0.6 + uKick * 0.45);
  return col;
}

// 2: Cubic Grid (infinite glowing 3D cube lattice)
float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
vec3 hackCubicGrid(vec2 uv, float t) {
  vec3 ro = vec3(t * 0.8, sin(t * 0.35) * 0.9, t * 2.1);
  vec3 rd = normalize(vec3(uv, 1.35));
  rd.xz = rot2(sin(t * 0.22) * 0.35 + (uMouse.x - 0.5) * 0.5) * rd.xz;
  rd.yz = rot2(cos(t * 0.18) * 0.25 + (uMouse.y - 0.5) * 0.4) * rd.yz;
  float d = 0.0;
  vec3 col = vec3(0.025, 0.036, 0.044);
  float acc = 0.0;
  for (int i = 0; i < 40; i++) {
    vec3 p = ro + rd * d;
    vec3 cell = floor(p / 2.2);
    vec3 q = mod(p, 2.2) - 1.1;
    float s = sdBox(q, vec3(0.28 + 0.08 * sin(t * 1.4 + cell.x + cell.z) + uBass * 0.06));
    if (s < 0.01) {
      float pulse = step(0.84, fract(sin(dot(cell, vec3(12.9, 78.2, 37.7)) + floor(t * 1.5)) * 43758.5));
      vec3 base = mix(vec3(0.14, 0.32, 0.34), vec3(0.68, 0.84, 0.52), pulse);
      base = mix(base, vec3(0.92, 0.72, 0.42), uKick * pulse);
      vec3 aq = abs(q);
      float edge = smoothstep(0.22, 0.27, max(min(aq.x, aq.y), min(aq.y, aq.z)));
      col = base * (0.45 + 0.55 * edge);
      float fog = 1.0 - exp(-d * 0.08);
      col = mix(col, vec3(0.035, 0.055, 0.062), fog);
      break;
    }
    acc += exp(-8.0 * s) * 0.012;
    d += max(s * 0.85, 0.03);
    if (d > 24.0) break;
  }
  col += vec3(0.28, 0.72, 0.66) * acc * (0.65 + uKick * 0.45);
  return col;
}

// 3: Starfield Warp (hyperspace streaks)
vec3 hackStarfield(vec2 uv, float t) {
  vec2 p = uv + (uMouse - 0.5) * 0.16;
  float r = length(p);
  float a = r > 0.00001 ? atan(p.y, p.x) : 0.0;
  vec3 col = vec3(0.012, 0.018, 0.036);
  col += vec3(0.06, 0.18, 0.28) * exp(-2.8 * r);
  for (int l = 0; l < 3; l++) {
    float fl = float(l);
    float angGrid = (a / TAU + 0.5) * (44.0 + fl * 26.0);
    float ai = floor(angGrid);
    float af = abs(fract(angGrid) - 0.5);
    float rnd = hash21(vec2(ai, fl * 17.3));
    float speed = 0.65 + fl * 0.45 + rnd * 0.9;
    float z = fract(rnd * 9.7 - t * speed * 0.35 + (0.04 / max(r, 0.05)) * 0.12);
    float rad = 1.0 / (z * 3.8 + 0.18);
    float streak = (1.0 - smoothstep(0.0, 0.18, af)) * smoothstep(0.0, 0.08, r);
    float seg = (1.0 - smoothstep(0.55, 0.95, z)) * smoothstep(0.0, 0.14, z);
    vec3 sc = mix(vec3(0.65, 0.88, 1.0), vec3(0.98, 0.82, 0.58), step(0.75, rnd));
    col += sc * streak * seg * smoothstep(0.02, 0.35, r) * (0.45 + uKick * 0.55) * (0.85 - fl * 0.16) * clamp(rad * 0.16, 0.0, 1.0);
  }
  return col;
}

void main() {
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 uv = (vUv - 0.5) * vec2(aspect, 1.0);
  vec3 color;
  if (uHack == 0) color = hackMatrix(vUv, uTime);
  else if (uHack == 1) color = hackHypertorus(uv, uTime);
  else if (uHack == 2) color = hackCubicGrid(uv, uTime);
  else color = hackStarfield(uv, uTime);
  fragColor = vec4(color * uBrightness, 1.0);
}
