import * as THREE from "three/webgpu";
import { MeshBasicNodeMaterial } from "three/webgpu";
import {
  Fn,
  abs,
  clamp,
  cos,
  float,
  max,
  select,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";

export interface ColonySpecies {
  id: string;
  name: string;
  feed: number;
  kill: number;
  warmup: number;
}

export const COLONY_SPECIES: ColonySpecies[] = [
  { id: "coral", name: "Coral", feed: 0.052, kill: 0.0615, warmup: 320 },
  { id: "labyrinth", name: "Labyrinth", feed: 0.037, kill: 0.060, warmup: 320 },
  { id: "mitosis", name: "Mitosis", feed: 0.029, kill: 0.0615, warmup: 260 },
  { id: "lichen", name: "Lichen", feed: 0.044, kill: 0.0612, warmup: 300 },
];

export class ColonySimulation {
  private readonly size = 256;
  private readonly targets: [THREE.RenderTarget, THREE.RenderTarget];
  private readonly displayTarget: THREE.RenderTarget;
  private readonly stepScene = new THREE.Scene();
  private readonly displayScene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  private readonly stateTexNode: ReturnType<typeof texture>;
  private readonly displayTexNode: ReturnType<typeof texture>;
  private readonly seedMode = uniform(float(0));
  private readonly brushPos = uniform(new THREE.Vector2(-2, -2));
  private readonly brushRadius = uniform(float(0.032));
  private readonly brushStrength = uniform(float(0));
  private readonly seedPhase = uniform(float(0));
  private readonly feedBase = uniform(float(COLONY_SPECIES[0].feed));
  private readonly killBase = uniform(float(COLONY_SPECIES[0].kill));

  private readIndex = 0;
  private warmedUp = false;
  private speciesIndex = 0;
  private pendingBurst: { x: number; y: number; radius: number } | null = null;
  private lastPointer = new THREE.Vector2(-1, -1);

  constructor() {
    const rtOptions: THREE.RenderTargetOptions = {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      depthBuffer: false,
      stencilBuffer: false,
    };

    this.targets = [
      new THREE.RenderTarget(this.size, this.size, rtOptions),
      new THREE.RenderTarget(this.size, this.size, rtOptions),
    ];
    this.displayTarget = new THREE.RenderTarget(this.size, this.size, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    });

    const texel = float(1 / this.size);
    this.stateTexNode = texture(this.targets[0].texture);
    this.displayTexNode = texture(this.targets[0].texture);

    const stepMaterial = new MeshBasicNodeMaterial();
    stepMaterial.depthTest = false;
    stepMaterial.depthWrite = false;

    stepMaterial.colorNode = Fn(() => {
      const p = uv();

      // Asymmetric multi-scale starter spores across the Hero Scope and page margins
      const noiseA = sin(p.x.mul(47.0).add(this.seedPhase))
        .mul(cos(p.y.mul(53.0).sub(this.seedPhase.mul(1.3))));
      const noiseB = sin(p.x.mul(91.0).sub(p.y.mul(73.0)).add(this.seedPhase.mul(0.7)));
      const jitter = noiseA.mul(0.022).add(noiseB.mul(0.012));

      const spore = (cx: number, cy: number, r: number) =>
        float(1).sub(smoothstep(r * 0.45, r, p.sub(vec2(cx, cy)).length().add(jitter)));

      const fieldA = max(max(spore(0.70, 0.74, 0.075), spore(0.78, 0.67, 0.055)), spore(0.62, 0.65, 0.05));
      const fieldB = max(max(spore(0.10, 0.78, 0.07), spore(0.08, 0.45, 0.065)), spore(0.12, 0.18, 0.06));
      const fieldC = max(max(spore(0.92, 0.80, 0.065), spore(0.90, 0.44, 0.07)), spore(0.88, 0.16, 0.06));
      const fieldD = max(max(spore(0.35, 0.85, 0.055), spore(0.45, 0.50, 0.06)), spore(0.55, 0.24, 0.06));
      const speckle = smoothstep(0.62, 0.85, noiseA.mul(noiseB));
      const seedV = clamp(max(max(fieldA, fieldB), max(fieldC, fieldD)).mul(float(0.65).add(speckle.mul(0.35))), float(0), float(1));
      const seedState = vec4(float(1).sub(seedV.mul(0.5)), seedV, float(0), float(1));

      // 9-point weighted Laplacian stencil
      const cur = this.stateTexNode.sample(p);
      const n = this.stateTexNode.sample(p.add(vec2(0, texel)));
      const s = this.stateTexNode.sample(p.add(vec2(0, texel.negate())));
      const e = this.stateTexNode.sample(p.add(vec2(texel, 0)));
      const w = this.stateTexNode.sample(p.add(vec2(texel.negate(), 0)));
      const ne = this.stateTexNode.sample(p.add(vec2(texel, texel)));
      const nw = this.stateTexNode.sample(p.add(vec2(texel.negate(), texel)));
      const se = this.stateTexNode.sample(p.add(vec2(texel, texel.negate())));
      const sw = this.stateTexNode.sample(p.add(vec2(texel.negate(), texel.negate())));

      const lapU = n.r.add(s.r).add(e.r).add(w.r).mul(0.2)
        .add(ne.r.add(nw.r).add(se.r).add(sw.r).mul(0.05))
        .sub(cur.r);
      const lapV = n.g.add(s.g).add(e.g).add(w.g).mul(0.2)
        .add(ne.g.add(nw.g).add(se.g).add(sw.g).mul(0.05))
        .sub(cur.g);

      // Species base regime + gentle spatial gradient so neighboring colonies vary organically
      const feed = this.feedBase.add(p.x.sub(0.5).mul(0.008));
      const kill = this.killBase.add(p.y.sub(0.5).mul(0.002));

      const u = cur.r;
      const v = cur.g;
      const uvv = u.mul(v).mul(v);
      const du = float(1.0);
      const dv = float(0.5);

      let nextU = u.add(du.mul(lapU).sub(uvv).add(feed.mul(float(1).sub(u))));
      let nextV = v.add(dv.mul(lapV).add(uvv).sub(feed.add(kill).mul(v)));

      const distToBrush = p.sub(this.brushPos).length();
      const brushMask = float(1)
        .sub(smoothstep(this.brushRadius.mul(0.35), this.brushRadius, distToBrush))
        .mul(this.brushStrength);

      nextU = clamp(nextU.sub(brushMask.mul(0.25)), float(0), float(1));
      nextV = clamp(max(nextV, brushMask.mul(0.78)), float(0), float(1));

      const simState = vec4(nextU, nextV, float(0), float(1));
      return select(this.seedMode.greaterThan(float(0.5)), seedState, simState);
    })();

    const stepQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), stepMaterial);
    this.stepScene.add(stepQuad);

    const displayMaterial = new MeshBasicNodeMaterial();
    displayMaterial.depthTest = false;
    displayMaterial.depthWrite = false;

    displayMaterial.colorNode = Fn(() => {
      const p = uv();
      const cur = this.displayTexNode.sample(p);
      const dx = this.displayTexNode.sample(p.add(vec2(texel, 0))).g
        .sub(this.displayTexNode.sample(p.add(vec2(texel.negate(), 0))).g);
      const dy = this.displayTexNode.sample(p.add(vec2(0, texel))).g
        .sub(this.displayTexNode.sample(p.add(vec2(0, texel.negate()))).g);
      const edge = abs(dx).add(abs(dy)).mul(2.4);

      const core = smoothstep(0.07, 0.34, cur.g);
      const signal = clamp(core.mul(0.86).add(edge.mul(0.55)), float(0), float(1));
      return vec3(signal, signal, signal);
    })();

    const displayQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), displayMaterial);
    this.displayScene.add(displayQuad);
  }

  get texture(): THREE.Texture {
    return this.displayTarget.texture;
  }

  get currentSpecies(): ColonySpecies {
    return COLONY_SPECIES[this.speciesIndex];
  }

  triggerBurst(x: number, y: number, radius = 0.05) {
    this.pendingBurst = { x, y: 1 - y, radius };
  }

  paintStroke(x: number, y: number) {
    this.pendingBurst = { x, y: 1 - y, radius: 0.036 };
  }

  selectSpecies(id?: string): ColonySpecies {
    if (id) {
      const idx = COLONY_SPECIES.findIndex((s) => s.id === id);
      if (idx >= 0) this.speciesIndex = idx;
    } else {
      this.speciesIndex = (this.speciesIndex + 1) % COLONY_SPECIES.length;
    }
    const species = this.currentSpecies;
    this.feedBase.value = species.feed;
    this.killBase.value = species.kill;
    this.warmedUp = false;
    return species;
  }

  private runStep(renderer: THREE.WebGPURenderer) {
    const readTarget = this.targets[this.readIndex];
    const writeIndex = 1 - this.readIndex;
    const writeTarget = this.targets[writeIndex];

    this.stateTexNode.value = readTarget.texture;
    renderer.setRenderTarget(writeTarget);
    renderer.render(this.stepScene, this.camera);
    this.readIndex = writeIndex;
  }

  update(renderer: THREE.WebGPURenderer, pointerX: number, pointerY: number) {
    if (!this.warmedUp) {
      this.warmedUp = true;
      const species = this.currentSpecies;
      this.feedBase.value = species.feed;
      this.killBase.value = species.kill;
      this.seedPhase.value = Math.random() * 6.283;
      this.seedMode.value = 1;
      this.brushStrength.value = 0;
      this.runStep(renderer);
      this.seedMode.value = 0;

      for (let i = 0; i < species.warmup; i++) {
        this.runStep(renderer);
      }
      this.lastPointer.set(pointerX, pointerY);
    }

    const moved = Math.hypot(pointerX - this.lastPointer.x, pointerY - this.lastPointer.y);
    this.lastPointer.set(pointerX, pointerY);

    if (this.pendingBurst) {
      this.brushPos.value.set(this.pendingBurst.x, this.pendingBurst.y);
      this.brushRadius.value = this.pendingBurst.radius;
      this.brushStrength.value = 1.0;
      this.pendingBurst = null;
      this.runStep(renderer);
      this.brushStrength.value = 0;
    } else if (moved > 0.004) {
      this.brushPos.value.set(pointerX, pointerY);
      this.brushRadius.value = 0.024;
      this.brushStrength.value = 0.85;
      this.runStep(renderer);
      this.brushStrength.value = 0;
    }

    this.brushStrength.value = 0;
    for (let i = 0; i < 10; i++) {
      this.runStep(renderer);
    }

    this.displayTexNode.value = this.targets[this.readIndex].texture;
    renderer.setRenderTarget(this.displayTarget);
    renderer.render(this.displayScene, this.camera);
    renderer.setRenderTarget(null);
  }

  dispose() {
    this.targets[0].dispose();
    this.targets[1].dispose();
    this.displayTarget.dispose();
  }
}
