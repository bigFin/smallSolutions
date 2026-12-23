#version 300 es
// SPDX-License-Identifier: GPL-3.0-only
// Adapted for WebGL2 from papertoy src/postprocess.zig (63e767b873464a51380ec0501e642dd1d085d5d0).
precision highp float;
precision highp int;
precision highp sampler2D;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uInputTexture;
uniform vec2 uResolution;
uniform vec4 uAudioBands;
uniform vec4 uAudioState;
uniform vec4 uAudioVisualizer;
uniform float uTime;
uniform float uShockAge;
uniform float uShockStrength;
uniform int uEffect;
uniform float uStrength;
uniform float uBrightness;

vec4 sampleInput(vec2 uv) {
    return texture(uInputTexture, clamp(uv, 0.0, 1.0));
}
vec4 gradeWithCoverage(vec4 sampleColor, vec3 graded) {
    float vis = max(clamp(sampleColor.a, 0.0, 1.0), clamp(max(sampleColor.r, max(sampleColor.g, sampleColor.b)), 0.0, 1.0));
    return vec4(max(mix(sampleColor.rgb, graded, vis), vec3(0.0)), clamp(sampleColor.a, 0.0, 1.0));
}
vec3 rotateHue(vec3 c, float angle) {
    const vec3 k = vec3(0.57735027);
    float cs = cos(angle);
    float sn = sin(angle);
    return max(c * cs + cross(k, c) * sn + k * dot(k, c) * (1.0 - cs), vec3(0.0));
}
float chromaOf(vec3 c) {
    return max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
}
vec4 splitThemeChannels(vec4 red, vec4 green, vec4 blue) {
    // Keep spatial movement on gray textures, but never turn a luminance
    // edge into an RGB fringe just because the taps moved apart.
    float chroma = max(chromaOf(red.rgb), max(chromaOf(green.rgb), chromaOf(blue.rgb)));
    float split = smoothstep(0.004, 0.028, chroma);
    vec3 color = mix((red.rgb + green.rgb + blue.rgb) / 3.0, vec3(red.r, green.g, blue.b), split);
    return vec4(color, (red.a + green.a + blue.a) / 3.0);
}
vec4 sampleThemePalette() {
    // Sample five points across the shader frame to derive a palette-consistent
    // accent weighted by chroma so dark backgrounds do not wash out theme hues.
    vec3 taps[5];
    taps[0] = sampleInput(vec2(0.50, 0.50)).rgb;
    taps[1] = sampleInput(vec2(0.25, 0.25)).rgb;
    taps[2] = sampleInput(vec2(0.75, 0.25)).rgb;
    taps[3] = sampleInput(vec2(0.25, 0.75)).rgb;
    taps[4] = sampleInput(vec2(0.75, 0.75)).rgb;
    vec3 accum = vec3(0.0);
    float wSum = 0.0;
    float maxChroma = 0.0;
    for (int i = 0; i < 5; i++) {
        vec3 c = taps[i];
        float chroma = chromaOf(c);
        float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float w = chroma * chroma + 0.025 * luma + 1e-4;
        accum += c * w;
        wSum += w;
        maxChroma = max(maxChroma, chroma);
    }
    return vec4(accum / max(wSum, 1e-4), maxChroma);
}
vec4 framePalette;
vec3 themeAccent(vec3 localColor) {
    float localChroma = chromaOf(localColor);
    vec3 blended = mix(framePalette.rgb, localColor, 0.35);
    float peak = max(blended.r, max(blended.g, blended.b));
    vec3 dir = peak > 1e-4 ? (blended / peak) : vec3(1.0);
    float tint = smoothstep(0.02, 0.22, max(framePalette.a, localChroma));
    return mix(vec3(1.0), mix(vec3(1.0), dir, 0.78), tint);
}
vec4 applyPulseZoom(vec2 uv) {
    vec2 centered = uv - 0.5;
    float impact = uAudioVisualizer.x;
    float energy = uAudioVisualizer.y;
    float brightness = uAudioVisualizer.w;
    float zoom = 1.0 - (impact * 0.07) + (energy * 0.025);
    vec2 sampleUv = centered * zoom + 0.5;
    vec2 swirl = vec2(
        sin(uTime * 1.6 + centered.y * 11.0),
        cos(uTime * 1.3 + centered.x * 11.0)
    ) * (impact * 0.01);
    vec4 sampleColor = sampleInput(sampleUv + swirl);
    vec3 color = sampleColor.rgb;
    vec3 accent = themeAccent(color);
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = mix(vec3(luma), color, 1.0 + brightness * 0.18);
    color = ((color - 0.5) * (1.0 + impact * 0.35 + energy * 0.16)) + 0.5;
    color += accent * (0.055 * impact);
    return gradeWithCoverage(sampleColor, color);
}

vec4 applyGlowGrade(vec2 uv) {
    vec2 texel = 1.0 / max(uResolution, vec2(1.0));
    float energy = uAudioVisualizer.y;
    float brightness = uAudioVisualizer.w;
    vec4 sampleColor = sampleInput(uv);
    vec3 color = sampleColor.rgb;
    vec3 glow = sampleInput(uv + texel * vec2(2.0, 0.0)).rgb;
    glow += sampleInput(uv + texel * vec2(-2.0, 0.0)).rgb;
    glow += sampleInput(uv + texel * vec2(0.0, 2.0)).rgb;
    glow += sampleInput(uv + texel * vec2(0.0, -2.0)).rgb;
    glow *= 0.25;
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    vec3 graded = mix(vec3(luma), color, 1.0 + brightness * 0.22);
    graded = ((graded - 0.5) * (1.0 + energy * 0.16)) + 0.5;
    graded += glow * (energy * 0.10 + brightness * 0.06);
    return gradeWithCoverage(sampleColor, graded);
}

vec4 applyHeatShift(vec2 uv) {
    vec2 centered = uv - 0.5;
    float bass = uAudioBands.y;
    float impact = uAudioVisualizer.x;
    float energy = uAudioVisualizer.y;
    float wave = sin((centered.y * 18.0) + (uTime * 2.2)) * (bass * 0.002 + impact * 0.006);
    vec2 offset = vec2(wave, 0.0);
    vec4 red = sampleInput(uv + offset);
    vec4 green = sampleInput(uv);
    vec4 blue = sampleInput(uv - offset);
    vec4 sampleColor = splitThemeChannels(red, green, blue);
    vec3 color = sampleColor.rgb;
    vec3 accent = themeAccent(color);
    float shiftAngle = 0.30 * clamp(impact * 0.75 + energy * 0.35, 0.0, 1.2);
    color = rotateHue(color, shiftAngle);
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = mix(vec3(luma), color, 1.0 + energy * 0.14 + bass * 0.08);
    color += rotateHue(accent, 0.24) * (0.07 * impact);
    return gradeWithCoverage(sampleColor, color);
}

vec4 applyImpactFlash(vec2 uv) {
    vec2 aspect = uResolution / max(min(uResolution.x, uResolution.y), 1.0);
    vec2 p = (uv - 0.5) * aspect;
    float radius = length(p);
    float beat = uAudioState.x;
    float impact = uAudioVisualizer.x;
    float brightness = uAudioVisualizer.w;
    vec4 sampleColor = sampleInput(uv);
    vec3 color = sampleColor.rgb;
    vec3 accent = themeAccent(color);
    vec3 highlight = mix(vec3(1.0), accent, 0.45);
    float flash = clamp((impact * 0.75) + (beat * 0.55), 0.0, 1.5);
    float ring = 1.0 - smoothstep(0.18, 0.46, abs(radius - (0.22 + flash * 0.10)));
    float vignette = 1.0 - smoothstep(0.20, 0.82, radius);
    color = mix(color, highlight, flash * (0.10 + ring * 0.20));
    color += accent * (0.16 * flash * vignette);
    color = ((color - 0.5) * (1.0 + flash * 0.22 + brightness * 0.18)) + 0.5;
    return gradeWithCoverage(sampleColor, color);
}

vec4 applyShockRing(vec2 uv) {
    if (uShockStrength <= 0.0) return sampleInput(uv);
    vec2 aspect = uResolution / max(min(uResolution.x, uResolution.y), 1.0);
    vec2 p = (uv - 0.5) * aspect;
    float radius = length(p);
    float phase = clamp(uShockAge / 0.42, 0.0, 1.0);
    float distanceToFront = radius - mix(0.08, length(aspect) * 0.5, phase);
    float ring = (1.0 - smoothstep(0.008, 0.052, abs(distanceToFront)))
                 * (1.0 - smoothstep(0.48, 1.0, phase)) * uShockStrength;
    if (ring <= 0.0) return sampleInput(uv);
    float angle = atan(p.y, p.x);
    vec2 direction = vec2(cos(angle), sin(angle));
    vec2 warp = direction * (0.022 * sin(distanceToFront * 80.0) * ring);
    vec4 red = sampleInput(uv + warp * 1.4 / aspect);
    vec4 green = sampleInput(uv - warp * 0.6 / aspect);
    vec4 blue = sampleInput(uv + vec2(-warp.y, warp.x) / aspect);
    vec4 sampleColor = splitThemeChannels(red, green, blue);
    vec3 color = sampleColor.rgb;
    vec3 accent = themeAccent(color);
    vec3 crest = mix(vec3(1.0), accent, 0.58);
    vec3 rim = rotateHue(accent, -0.38);
    color = mix(color, crest, ring * 0.34);
    color += rim * (0.14 * ring);
    return gradeWithCoverage(sampleColor, color);
}

vec4 applyPrismBloom(vec2 uv) {
    const vec3 lumaWeights = vec3(0.2126, 0.7152, 0.0722);
    float treble = clamp(uAudioBands.w * uStrength, 0.0, 1.0);
    float impact = clamp(uAudioVisualizer.x * uStrength, 0.0, 1.0);
    float energy = clamp(uAudioVisualizer.y * uStrength, 0.0, 1.0);
    vec4 source = sampleInput(uv);
    float lift = 0.10 * treble + 0.15 * impact + 0.15 * energy;
    if (lift <= 0.0) return source;
    vec3 accent = themeAccent(source.rgb);
    vec2 aspect = uResolution / max(min(uResolution.x, uResolution.y), 1.0);
    vec2 span = (0.009 + 0.011 * energy) / aspect;
    float luma = dot(source.rgb, lumaWeights);
    float halo = 0.24 * luma + 0.13 * (
        dot(sampleInput(uv + vec2(span.x, 0.0)).rgb, lumaWeights) +
        dot(sampleInput(uv - vec2(span.x, 0.0)).rgb, lumaWeights) +
        dot(sampleInput(uv + vec2(0.0, span.y)).rgb, lumaWeights) +
        dot(sampleInput(uv - vec2(0.0, span.y)).rgb, lumaWeights));
    halo += 0.06 * (
        dot(sampleInput(uv + span).rgb, lumaWeights) +
        dot(sampleInput(uv - span).rgb, lumaWeights) +
        dot(sampleInput(uv + vec2(span.x, -span.y)).rgb, lumaWeights) +
        dot(sampleInput(uv + vec2(-span.x, span.y)).rgb, lumaWeights));
    // Split luminance edges, not RGB channels, so even textured grays stay gray.
    vec2 radial = (uv - 0.5) * (0.013 * treble + 0.008 * impact);
    float inner = max(dot(sampleInput(uv - radial).rgb, lumaWeights) - luma, 0.0);
    float outer = max(dot(sampleInput(uv + radial).rgb, lumaWeights) - luma, 0.0);
    float angle = 0.28 * max(treble, impact);
    vec3 prism = rotateHue(accent, angle) * inner + rotateHue(accent, -angle) * outer;
    return gradeWithCoverage(source, source.rgb + accent * lift * halo + prism * (0.22 * treble + 0.15 * impact));
}

vec4 applyBassRipple(vec2 uv) {
    vec2 aspect = uResolution / max(min(uResolution.x, uResolution.y), 1.0);
    vec2 p = (uv - 0.5) * aspect;
    float radius = length(p);
    float bass = clamp(uAudioBands.y * uStrength, 0.0, 1.0);
    float kick = clamp(uShockStrength * uStrength, 0.0, 1.0);
    float beat = clamp((0.45 * uAudioState.x + 0.55 * uAudioVisualizer.x) * uStrength, 0.0, 1.0);
    if (max(bass, max(kick, beat)) <= 0.0) return sampleInput(uv);
    float age = clamp(uShockAge / 0.42, 0.0, 1.0);
    float front = age * (length(aspect) * 0.5 + 0.18);
    float wavefront = (1.0 - smoothstep(0.025, 0.19, abs(radius - front))) * (1.0 - smoothstep(0.70, 1.0, age));
    float wave = (0.56 * bass + 0.22 * beat) * sin(radius * 28.0 - uTime * 5.8);
    wave += kick * wavefront * cos((radius - front) * 23.0);
    vec2 direction = p / max(radius, 0.055);
    vec4 source = sampleInput(uv + direction * (0.043 * wave) / aspect);
    vec3 accent = themeAccent(source.rgb);
    vec3 crest = mix(vec3(1.0), accent, 0.55);
    float crestAmount = smoothstep(0.0, 1.0, max(wave, 0.0));
    vec3 color = mix(source.rgb, crest, 0.20 * crestAmount);
    color += rotateHue(accent, 0.16 * beat) * (0.04 * kick * wavefront);
    return gradeWithCoverage(source, color);
}

vec4 applyKaleidoPulse(vec2 uv) {
    float impact = uAudioVisualizer.x;
    float energy = uAudioVisualizer.y;
    float blend = clamp((impact * 0.65 + energy * 0.45) * uStrength, 0.0, 0.65);
    vec4 source = sampleInput(uv);
    if (blend <= 0.0) return source;
    vec2 aspect = uResolution / max(min(uResolution.x, uResolution.y), 1.0);
    vec2 p = (uv - 0.5) * aspect;
    float radius = length(p);
    float angle = p.x != 0.0 ? atan(p.y, p.x) : (p.y < 0.0 ? -1.5707963 : 1.5707963);
    const float sector = 1.04719755;
    float axis = 0.21 + 0.16 * sin(uTime * 1.3);
    float fold = abs(mod(angle - axis + sector, 2.0 * sector) - sector) + axis;
    vec4 reflected = sampleInput(vec2(cos(fold), sin(fold)) * radius / aspect + 0.5);
    source = mix(source, reflected, blend);
    float luma = dot(source.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 color = mix(vec3(luma), source.rgb, 1.0 + 0.28 * blend);
    vec3 accent = rotateHue(themeAccent(color), 0.12 * blend * sin(fold * 3.0));
    return gradeWithCoverage(source, color + accent * (0.09 * luma * blend));
}

vec4 applyFilmGrain(vec2 uv) {
    vec4 source = sampleInput(uv);
    float breath = clamp((0.72 * uAudioVisualizer.y + 0.55 * uAudioBands.w) * uStrength, 0.0, 1.0);
    if (breath <= 0.0) return source;
    // A single zero-mean scalar adds luminance texture, never RGB speckle.
    uvec2 pixel = uvec2(gl_FragCoord.xy);
    uint hash = pixel.x * 1597334677u ^ pixel.y * 3812015801u ^ uint(mod(floor(uTime * 24.0), 65536.0)) * 2798796415u;
    hash = (hash ^ (hash >> 16u)) * 2246822519u;
    hash = (hash ^ (hash >> 13u)) * 3266489917u;
    float noise = float((hash ^ (hash >> 16u)) & 65535u) / 65535.0 - 0.5;
    float luma = dot(source.rgb, vec3(0.2126, 0.7152, 0.0722));
    float midtone = 4.0 * luma * (1.0 - luma);
    float tone = midtone * (noise * 0.22 + 0.022 + (luma - 0.5) * 0.10);
    vec2 aspect = uResolution / max(min(uResolution.x, uResolution.y), 1.0);
    float edge = smoothstep(0.24, 0.70, length((uv - 0.5) * aspect));
    vec3 accent = rotateHue(themeAccent(source.rgb), 0.16 * sin(uTime * 2.0));
    return gradeWithCoverage(source, source.rgb + breath * (vec3(tone) + accent * (0.045 * edge)));
}

vec4 applyRadialBlur(vec2 uv) {
    float hit = clamp((0.78 * uAudioVisualizer.x + 0.48 * uAudioState.x) * uStrength, 0.0, 1.0);
    if (hit <= 0.0) return sampleInput(uv);
    vec2 aspect = uResolution / max(min(uResolution.x, uResolution.y), 1.0);
    vec2 p = (uv - 0.5) * aspect;
    float radius = length(p);
    float burst = smoothstep(0.0, 0.85, hit);
    // Read inward so features trail outward; measure the span in pixels.
    vec2 span = p / max(radius, 0.20) / aspect * (0.15 * burst);
    vec4 source = vec4(0.0);
    for (int tap = 0; tap < 8; tap++) {
        source += sampleInput(uv - span * (float(tap) / 7.0)) * (float(8 - tap) / 36.0);
    }
    float glow = 0.11 * hit * (1.0 - smoothstep(0.06, 0.75, radius));
    return gradeWithCoverage(source, source.rgb + themeAccent(source.rgb) * glow);
}

void main() {
    // Share the frame taps before dispatch. Otherwise Mesa inlines and
    // compiles the same texture-sampling loop separately for every recipe.
    if (uEffect >= 0 && uEffect <= 9 && uEffect != 1 && (uEffect != 4 || uShockStrength > 0.0)
        && (uEffect < 5 || uStrength > 0.0)) {
        framePalette = sampleThemePalette();
    }
    vec4 result;
    if (uEffect == 0) {
        result = applyPulseZoom(vUv);
    } else if (uEffect == 1) {
        result = applyGlowGrade(vUv);
    } else if (uEffect == 2) {
        result = applyHeatShift(vUv);
    } else if (uEffect == 3) {
        result = applyImpactFlash(vUv);
    } else if (uEffect == 4) {
        result = applyShockRing(vUv);
    } else if (uEffect == 5) {
        result = applyPrismBloom(vUv);
    } else if (uEffect == 6) {
        result = applyBassRipple(vUv);
    } else if (uEffect == 7) {
        result = applyKaleidoPulse(vUv);
    } else if (uEffect == 8) {
        result = applyFilmGrain(vUv);
    } else if (uEffect == 9) {
        result = applyRadialBlur(vUv);
    } else {
        result = sampleInput(vUv);
    }
    float op = clamp(uBrightness, 0.0, 1.0);
    fragColor = vec4(max(result.rgb, vec3(0.0)) * op, 1.0);
}
