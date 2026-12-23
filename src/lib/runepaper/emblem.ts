// SPDX-License-Identifier: GPL-3.0-only
// Canvas port of RunePaper desktop/companion/src/emblem.rs (aa2a10e7).
// Keeps the native topology, motion envelopes and 18-second choreography;
// the Canvas 2D rasterizer replaces the native 80×80 software painter.
type Vec = [number, number, number];
type Edge = [number, number];
const tau = 2 * Math.PI;
const phi = (1 + Math.sqrt(5)) * 0.5;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number) => Math.max(0, Math.min(x, 1));
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const pulse = (p: number, lo: number, hi: number) => 0.5 - 0.5 * Math.cos(tau * clamp((p - lo) / (hi - lo)));
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (p: Vec) => Math.sqrt(dot(p, p));
const scale = (p: Vec, s: number): Vec => [p[0] * s, p[1] * s, p[2] * s];
const unit = (p: Vec) => scale(p, 1 / length(p));
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mix = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const rotation = (axis: Vec, angle: number) => {
  const normal = unit(axis), sin = Math.sin(angle), cos = Math.cos(angle);
  return (p: Vec) => add(add(scale(p, cos), scale(cross(normal, p), sin)), scale(normal, dot(normal, p) * (1 - cos)));
};

function geometry() {
  const vertices: Vec[] = [], normals: Vec[] = [], edges: Edge[] = [], signs = [-1, 1];
  for (const x of signs) for (const y of signs) for (const z of signs) vertices.push(unit([x, y, z]));
  for (const a of signs) for (const b of signs) vertices.push(unit([0, a / phi, b * phi]));
  for (const a of signs) for (const b of signs) vertices.push(unit([a / phi, b * phi, 0]));
  for (const a of signs) for (const b of signs) vertices.push(unit([a * phi, 0, b / phi]));
  for (const a of signs) for (const b of signs) normals.push(unit([0, a * phi, b]));
  for (const a of signs) for (const b of signs) normals.push(unit([a, 0, b * phi]));
  for (const a of signs) for (const b of signs) normals.push(unit([a * phi, b, 0]));
  vertices.forEach((a, i) => vertices.forEach((b, j) => {
    if (j > i && Math.abs(length(sub(a, b)) - 2 / (phi * Math.sqrt(3))) < 1e-4) edges.push([i, j]);
  }));
  const sample = (steps: number, s: number) => [
    ...vertices, ...edges.flatMap(([a, b]) => Array.from({ length: steps - 1 }, (_, i) => mix(vertices[a], vertices[b], (i + 1) / steps))),
  ].map((p) => scale(p, s));
  const seenVertices = new Set<number>(), seenEdges = new Set<string>();
  const faces = normals.map((n, i) => {
    const u = unit(cross(Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0], n));
    const w = cross(n, u);
    const angle = (id: number) => Math.atan2(dot(vertices[id], w), dot(vertices[id], u));
    const ids = vertices.map((_, k) => k).sort((a, b) => dot(vertices[b], n) - dot(vertices[a], n))
      .slice(0, 5).sort((a, b) => angle(a) - angle(b));
    const points = ids.map((id) => vertices[id]);
    const center = points.reduce<Vec>((sum, p) => add(sum, scale(p, 0.2)), [0, 0, 0]);
    const candidates = normals.flatMap((other, j) => j !== i && Math.abs(dot(n, other) - 1 / Math.sqrt(5)) < 1e-3
      ? [{ j, point: unit(add(scale(n, 2), other)) }] : []);
    const score = (sign: number) => Math.max(...candidates.map(({ point }) => dot(rotation(n, sign * Math.PI / 5)(points[0]), point)));
    const turn = score(-1) > score(1) ? -1 : 1;
    const neighbor = new Map<number, number>();
    const target = points.map((p, k) => {
      const rotated = rotation(n, turn * Math.PI / 5)(p);
      candidates.sort((a, b) => dot(rotated, b.point) - dot(rotated, a.point));
      const match = candidates.shift()!;
      neighbor.set(match.j, k);
      return match.point;
    });
    const duplicate = ids.map((id) => { const prior = seenVertices.has(id); seenVertices.add(id); return prior; });
    const twin = ids.map((id, k) => {
      const key = [id, ids[(k + 1) % 5]].sort().join(":");
      const prior = seenEdges.has(key); seenEdges.add(key); return prior;
    });
    return { n, points, center, target, neighbor, turn, twin, duplicate, hinge: unit([n[2], 0, -n[0]]) };
  });
  const bridges = faces.flatMap((face, i) => Array.from(face.neighbor)
    .filter(([j]) => i < j).map(([j, k]): [Edge, Edge] => [[i, k], [j, faces[j].neighbor.get(i)!]]));
  return { outer: sample(4, 1), inner: sample(3, 0.52), faces, bridges };
}

const shape = geometry();
type Dot = { jade: boolean; z: number; x: number; y: number; radius: number; depth: number; opacity: number };
const darkPalette: Vec[] = [[255, 255, 255], [154, 174, 184], [152, 240, 216], [48, 128, 108]];
const lightPalette: Vec[] = [[17, 28, 24], [72, 92, 84], [0, 125, 104], [52, 134, 116]];

export class Emblem {
  private readonly header: CanvasRenderingContext2D | null;
  private readonly stamp: CanvasRenderingContext2D | null;
  private readonly dots: Dot[] = [];

  constructor(header: HTMLCanvasElement, watermark: HTMLCanvasElement) {
    this.header = header.getContext("2d");
    this.stamp = watermark.getContext("2d");
  }

  draw(seconds: number, dark: boolean, watermark: boolean) {
    const p = (12 / 540 + seconds / 18) % 1;
    const turn = tau * 6 * p;
    const wx = 0.20 * Math.sin(turn), wz = 0.12 * Math.cos(turn);
    const spin = (axis: Vec, a: number, x: number, z: number) => {
      const r1 = rotation(axis, a), r2 = rotation([1, 0, 0], x), r3 = rotation([0, 0, 1], z);
      return (v: Vec) => r3(r2(r1(v)));
    };
    const outer = spin([0.28, 0.93, 0.22], turn, 0.34 + wx, wz);
    const inner = spin([-0.40, 0.85, -0.34], -turn, -0.24 + wx, -wz);
    const u = (p - 0.07) / 0.26;
    const morph = u < 0.28 ? smooth(u / 0.28) : 1 - smooth((u - 0.72) / 0.28);
    const breathe = pulse(u, 0.24, 0.76) ** 1.05;
    const camera = lerp(3.38, 3.88, morph) + 0.16 * breathe;
    const focal = lerp(1.06, 1.10, morph);
    this.dots.length = 0;
    const push = (jade: boolean, v: Vec, r: number, depthScale: number, opacity = 1) => {
      const z = Math.max(0.8, camera - v[2]);
      this.dots.push({ jade, z, x: 0.5 + focal * v[0] / z, y: 0.5 - focal * v[1] / z,
        radius: r * 1.16 / 400 * (camera / z) ** 1.55,
        depth: clamp(0.5 + (z - camera) / (2.16 * depthScale)), opacity });
    };

    if (morph > 1e-4) {
      // Act 2: 36-degree iris unzip into the C60 pentagons and bridges.
      const s = lerp(1, 1.18, morph) * (1 + 0.13 * breathe);
      const pents = shape.faces.map(({ n, points, target, turn }) => {
        const rotate = rotation(n, morph * turn * Math.PI / 5);
        return points.map((v, k) => {
          const dn = dot(v, n), cn = dot(target[k], n);
          const a = rotate(sub(v, scale(n, dn))), b = sub(target[k], scale(n, cn));
          const r = lerp(length(a), length(b), morph) * (1 - 0.05 * breathe);
          return scale(add(scale(n, lerp(dn, cn, morph) + 0.10 * breathe), scale(unit(a), r)), s);
        });
      });
      const edgeSize = lerp(4.65, 2.55, morph), fade = smooth(morph / 0.28);
      pents.forEach((points, i) => points.forEach((v, k) => {
        const face = shape.faces[i], opacity = face.twin[k] ? fade : 1;
        if (opacity < 0.02) return;
        push(false, outer(v), lerp(4.65, 3.25, morph) * (1 + 0.08 * breathe), s, face.duplicate[k] ? fade : 1);
        for (let j = 1; j < 4; j++) push(false, outer(mix(v, points[(k + 1) % 5], j / 4)), edgeSize, s, opacity);
      }));
      const bridge = smooth((morph - 0.08) / 0.35);
      if (bridge > 0.02) for (const [[a, k], [b, l]] of shape.bridges) {
        for (let j = 1; j < 4; j++) push(false, outer(mix(pents[a][k], pents[b][l], j / 4)), edgeSize * 0.96, s, bridge);
      }
      const core = lerp(1, 1.44, morph) * (1 + 0.20 * breathe);
      for (const v of shape.inner) push(true, inner(scale(mix(v, scale(unit(v), 0.52), 0.65 * morph), core)),
        lerp(3, 2.5, morph) * (1 + 0.14 * breathe), 0.56 * core);
    } else if (p > 0.33 && p < 0.46) {
      // Act 3: inside-out shell swap.
      const swap = pulse(p, 0.33, 0.46), a = lerp(1, 0.52, swap), b = lerp(1, 1 / 0.52, swap);
      for (const v of shape.outer) push(false, outer(scale(v, a)), lerp(4.65, 3, swap), Math.max(0.56, a));
      for (const v of shape.inner) push(true, inner(scale(v, b)), lerp(3, 4.65, swap), 0.56 * b);
    } else if (p >= 0.46 && p < 0.57) {
      // Act 4: elastic torsion.
      const t = (p - 0.46) / 0.11, twist = 1.45 * Math.sin(tau * t) * Math.sin(Math.PI * t) ** 1.1;
      const torsion = (x: number, y: number, z: number, angle: number, pinch: number): Vec => [
        (x * Math.cos(angle) - z * Math.sin(angle)) * pinch, y, (x * Math.sin(angle) + z * Math.cos(angle)) * pinch,
      ];
      for (const [x, y, z] of shape.outer) push(false, outer(torsion(x, y * (1 + 0.07 * Math.abs(twist)), z, twist * y,
        1 - 0.13 * (twist * twist / 2.1) * (1 - Math.min(1, Math.abs(y))))), 4.65, 1);
      for (const [x, y, z] of shape.inner) push(true, inner(torsion(x, y, z, -1.6 * twist * y / 0.52, 1)), 3, 0.56);
    } else if (p >= 0.57 && p < 0.70) {
      // Act 5: the pentagons hinge outward like petals.
      const bloom = pulse(p, 0.57, 0.70) ** 1.15, fade = smooth(bloom / 0.25);
      for (const { points, center, n, hinge, twin, duplicate } of shape.faces) {
        const tilt = rotation(hinge, 0.62 * bloom);
        points.forEach((v, k) => {
          const a = twin[k] ? fade : 1;
          if (a < 0.02) return;
          for (let j = 0; j < 4; j++) {
            const point = mix(v, points[(k + 1) % 5], j / 4);
            const local = tilt(scale(sub(point, center), 1 - 0.10 * bloom));
            const pos = scale(add(add(center, local), scale(n, 0.22 * bloom)), 1 - 0.07 * bloom);
            push(false, outer(pos), lerp(4.65, j ? 3.45 : 3.95, bloom), 1.05, !j && duplicate[k] ? fade : a);
          }
        });
      }
      for (const v of shape.inner) push(true, inner(scale(v, lerp(1, 1.32, bloom))), lerp(3, 3.6, bloom), 0.68);
    } else if (p >= 0.70 && p < 0.81) {
      // Act 6: latitude ripples travel in opposite directions.
      const t = tau * 2 * (p - 0.70) / 0.11, env = pulse(p, 0.70, 0.81);
      for (const v of shape.outer) {
        const w = Math.sin(3.6 * v[1] - t) * env;
        push(false, outer(scale(v, 1 + 0.14 * w)), 4.65 + 1.5 * Math.max(0, w), 1.06);
      }
      for (const v of shape.inner) {
        const w = Math.sin(4.2 * v[1] / 0.52 + t) * env;
        push(true, inner(scale(v, 1 + 0.18 * w)), 3 + 1.05 * Math.max(0, w), 0.62);
      }
    } else if (p >= 0.81 && p < 0.93) {
      // Act 7: accordion crush, then release into the counter-spin.
      const crush = pulse(p, 0.81, 0.93) ** 1.3, flare = lerp(1, 1.15, crush);
      const flatten = ([x, y, z]: Vec, f: number): Vec => [x * f, y * f, z * lerp(1, 0.07, crush)];
      for (const v of shape.outer) push(false, flatten(outer(v), flare), lerp(4.65, 3.95, crush), 1);
      for (const v of shape.inner) push(true, flatten(inner(v), flare * lerp(1, 1.14, crush)), lerp(3, 3.45, crush), lerp(0.56, 0.60, crush));
    } else {
      // Act 1 and the loop seam: classic counter-spin.
      for (const v of shape.outer) push(false, outer(v), 4.65, 1);
      for (const v of shape.inner) push(true, inner(v), 3, 0.56);
    }

    this.dots.sort((a, b) => b.z - a.z);
    if (this.header) this.paint(this.header, dark ? darkPalette : lightPalette);
    if (watermark && this.stamp) this.paint(this.stamp, darkPalette);
  }

  private paint(ctx: CanvasRenderingContext2D, palette: Vec[]) {
    const size = ctx.canvas.width;
    ctx.clearRect(0, 0, size, size);
    for (const { jade, x, y, radius, depth, opacity } of this.dots) {
      if (opacity <= 0.004) continue;
      const i = jade ? 2 : 0;
      const [r, g, b] = mix(palette[i], palette[i + 1], jade ? depth : depth ** 0.9);
      ctx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
      ctx.globalAlpha = opacity * (jade ? lerp(0.94, 0.28, depth ** 1.1) : lerp(0.98, 0.22, depth ** 1.25));
      ctx.beginPath(); ctx.arc(x * size, y * size, radius * size, 0, tau); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
