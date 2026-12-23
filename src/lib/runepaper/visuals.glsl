// SPDX-License-Identifier: GPL-3.0-only
// Adapted for WebGL2 from papertoy src/shader.zig (63e767b873464a51380ec0501e642dd1d085d5d0).
#undef mainImage

vec3 papertoyRotateHue(vec3 c, float angle) {
    const vec3 k = vec3(0.57735027);
    float cs = cos(angle);
    float sn = sin(angle);
    return max(c * cs + cross(k, c) * sn + k * dot(k, c) * (1.0 - cs), vec3(0.0));
}

vec3 papertoyThemeHighlight(vec3 c) {
    float peak = max(c.r, max(c.g, c.b));
    float valley = min(c.r, min(c.g, c.b));
    float chroma = peak - valley;
    vec3 dir = peak > 1e-4 ? (c / peak) : vec3(1.0);
    float tint = smoothstep(0.02, 0.22, chroma);
    return mix(vec3(1.0), mix(vec3(1.0), dir, 0.72), tint);
}

vec3 papertoyApplyAudioVisuals(vec4 sampleColor, vec2 fragCoord) {
    if (iAudioVisualFx == vec4(0.0)) return sampleColor.rgb;
    vec3 color = sampleColor.rgb;
    vec2 centered = (fragCoord - (iResolution.xy * 0.5)) / max(iResolution.y, 1.0);
    float pulse = iAudioVisualPulse;
    float warp = iAudioVisualWarp;
    float glow = iAudioVisualGlow;
    float energy = iAudioVisualEnergy;
    float style = iAudioVisualStyle.x;

    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    vec3 themeLight = papertoyThemeHighlight(color);
    vec3 themeWarm = papertoyRotateHue(themeLight, 0.26);
    vec3 themeCool = papertoyRotateHue(themeLight, -0.32);
    if (style < 0.5) {
        color = mix(vec3(luma), color, 1.0 + glow * 0.65 + pulse * 0.35);
        color = papertoyRotateHue(color, (pulse * 0.16 - glow * 0.12));
        color = ((color - 0.5) * (1.0 + pulse * 1.10 + energy * 0.45)) + 0.5;
        color += themeWarm * (0.14 * pulse);
        color += themeCool * (0.12 * glow);
        color += themeLight * (0.05 * energy * max(1.0 - length(centered), 0.0));
    } else if (style < 1.5) {
        color = mix(vec3(luma), color, 1.0 + pulse * 0.35);
        color = papertoyRotateHue(color, pulse * 0.20);
        color = ((color - 0.5) * (1.0 + pulse * 1.85 + energy * 0.50)) + 0.5;
        color += themeWarm * (0.18 * pulse);
    } else if (style < 2.5) {
        float drift = sin(iTime * 0.55) * 0.36 * clamp(glow + energy * 0.5, 0.0, 1.5);
        color = mix(vec3(luma), color, 1.0 + glow * 0.75);
        color = papertoyRotateHue(color, drift);
        color += themeCool * (0.11 * (glow + energy * 0.5));
        color = ((color - 0.5) * (1.0 + glow * 0.70)) + 0.5;
    } else if (style < 3.5) {
        float flash = smoothstep(0.35, 0.95, pulse);
        vec3 strobeTint = mix(vec3(max(luma, flash)), themeLight * max(luma + 0.35, flash), 0.58);
        color = mix(color, strobeTint, flash * 0.92);
        color = ((color - 0.5) * (1.0 + flash * 2.20)) + 0.5;
    } else if (style < 4.5) {
        color = papertoyRotateHue(color, 0.34 * clamp(energy + pulse * 0.5, 0.0, 1.4));
        color += themeWarm * (0.15 * (energy + pulse * 0.6));
        color = mix(vec3(luma * 0.92), color, 1.0 + glow * 0.55 + energy * 0.40);
        color = ((color - 0.5) * (1.0 + energy * 0.95)) + 0.5;
    } else if (style < 5.5) {
        // Use short-side units for the curtain's spacing in either orientation.
        centered = (fragCoord - 0.5 * iResolution.xy) / max(min(iResolution.x, iResolution.y), 1.0);
        float hueWave = sin(centered.x * 5.0 + iTime * 0.9) * 0.25 * glow;
        float veil = 0.5 + 0.5 * sin(centered.y * 5.0 + centered.x * 2.0 - iTime * 1.15);
        float ribbon = pow(0.5 + 0.5 * cos(centered.x * 8.0 + veil * 1.7 + iTime * 0.65), 2.0);
        color = papertoyRotateHue(color, hueWave);
        color += mix(themeLight, themeCool, veil) * (0.04 + 0.16 * veil * ribbon) * (glow + energy * 0.45);
    } else if (style < 6.5) {
        centered = (fragCoord - 0.5 * iResolution.xy) / max(min(iResolution.x, iResolution.y), 1.0);
        float ripple = sin(centered.y * 7.0 + iTime * 1.4);
        float specular = pow(0.5 + 0.5 * cos(centered.x * 9.0 + ripple * 1.8 - iTime * 1.1), 4.0);
        color += (color - vec3(luma)) * (0.13 * glow + 0.08 * pulse);
        color += themeLight * specular * (0.10 * glow + 0.10 * pulse + 0.05 * warp);
    } else {
        centered = (fragCoord - 0.5 * iResolution.xy) / max(min(iResolution.x, iResolution.y), 1.0);
        float radius = length(centered);
        if (style < 7.5) {
            float shimmer = sin(radius * 32.0 - iTime * 1.4);
            vec3 light = papertoyRotateHue(themeLight, 0.24 * shimmer);
            color += light * (0.65 + 0.35 * shimmer) * (0.11 * glow + 0.08 * pulse + 0.04 * warp);
        } else {
            float falloff = exp(-5.0 * radius * radius);
            color += themeLight * falloff * (0.13 * pulse + 0.08 * energy);
        }
    }
    // Gate every audio-induced color change, including contrast and flash offsets.
    return max(mix(sampleColor.rgb, color, clamp(sampleColor.a, 0.0, 1.0)), vec3(0.0));
}

vec2 papertoyWarpAudioCoords(vec2 fragCoord) {
    if (iAudioVisualFx == vec4(0.0)) return fragCoord;
    vec2 centered = (fragCoord - (iResolution.xy * 0.5)) / max(iResolution.y, 1.0);
    float pulse = iAudioVisualPulse;
    float warp = iAudioVisualWarp;
    float energy = iAudioVisualEnergy;
    float style = iAudioVisualStyle.x;
    vec2 radial = centered * (pulse * 0.12 * iResolution.y);
    vec2 swirl = vec2(
        sin(iTime * 1.7 + centered.y * 9.0),
        cos(iTime * 1.3 + centered.x * 9.0)
    ) * (warp * 0.057 * iResolution.y);
    vec2 zoom = centered * ((pulse + energy) * -0.08 * iResolution.y);
    if (style < 0.5) {
        return fragCoord + radial + swirl + zoom;
    } else if (style < 1.5) {
        return fragCoord + (centered * (pulse * 0.20 * iResolution.y)) + (centered * (energy * -0.14 * iResolution.y));
    } else if (style < 2.5) {
        return fragCoord + (swirl * 1.55) + (centered.yx * vec2(0.02, -0.02) * iResolution.y * warp);
    } else if (style < 3.5) {
        return fragCoord + (centered * (pulse * 0.16 * iResolution.y));
    } else if (style < 4.5) {
        return fragCoord + (centered * (energy * -0.06 * iResolution.y)) + (swirl * 0.75);
    }
    float shortSide = max(min(iResolution.x, iResolution.y), 1.0);
    centered = (fragCoord - 0.5 * iResolution.xy) / shortSide;
    if (style < 5.5) {
        float curtain = sin(centered.x * 5.0 + centered.y * 2.2 + iTime * 0.9);
        float billow = sin(centered.y * 4.0 - iTime * 0.7);
        vec2 drift = vec2(0.38 * curtain + 0.24 * billow, curtain + 0.35 * billow);
        return fragCoord + drift * shortSide * (0.035 * warp + 0.018 * energy + 0.014 * iAudioVisualGlow);
    }
    if (style < 6.5) {
        float sway = sin(centered.y * 7.0 + iTime * 1.4);
        float crossRipple = sin(centered.x * 8.0 + sway * (0.65 + warp * 0.75) - iTime * 1.2);
        vec2 flow = vec2(sway + 0.35 * crossRipple, crossRipple + 0.28 * sway);
        return fragCoord + flow * shortSide * (0.048 * warp + 0.025 * pulse);
    }
    float r2 = dot(centered, centered);
    float angle;
    if (style < 7.5) {
        // Two diagonal waves form the facets. Move tangentially so
        // even the shifting micro-grid preserves the radius of a sample.
        vec2 diamond = vec2(centered.x + centered.y, centered.x - centered.y) * 52.0;
        float facet = sin(diamond.x + iTime * 1.2) * cos(diamond.y - iTime * 0.9);
        angle = 0.12 * warp * facet * exp(-2.0 * r2);
    } else {
        float breath = 0.85 + 0.15 * sin(iTime * 1.6);
        angle = (0.26 * pulse + 0.16 * energy) * breath * exp(-5.0 * r2);
    }
    float c = cos(angle), s = sin(angle);
    return 0.5 * iResolution.xy + (mat2(c, s, -s, c) * centered) * shortSide;
}

void main() {
    vec4 color = vec4(0.0);
    papertoyUserMainImage(color, papertoyWarpAudioCoords(gl_FragCoord.xy));
    _fragColor = vec4(papertoyApplyAudioVisuals(color, gl_FragCoord.xy) * _rpBrightness, clamp(color.a, 0.0, 1.0));
}
