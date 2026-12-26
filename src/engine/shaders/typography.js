import * as THREE from 'three';
import { GLSL_MATH, GLSL_TONES, GLSL_PIGMENT } from './common.js';

export const TITLE_PARTICLE_COUNT = 18432;

const TITLE_VERT = /* glsl */ `
  uniform vec2 measure;
  uniform float mode, arrival, side;
  attribute float pivot;
  varying vec2 tex;
  varying float face, axis;

  void main() {
    tex = uv;
    face = 1.0;
    axis = pivot;
    vec3 p = vec3(position.xy * measure, 0.0);
    if (arrival < 1.0) {
      float along = side > 0.0 ? pivot : 1.0 - pivot;
      if (mode == 3.0) {
        // Mode 3: Hinged glyphs rotating individually around their vertical pivot
        float lag = 0.48 * along;
        float a = 1.565 * (1.0 - smoothstep(lag, lag + 0.52, arrival));
        float x = (uv.x - pivot) * measure.x;
        p.x += x * (cos(a) - 1.0);
        p.z = side * x * sin(a);
        face = cos(a);
      } else if (mode == 5.0) {
        // Mode 5: Depth stack of letters flying from behind
        float lag = 0.38 * along;
        float depth = 1.0 - smoothstep(lag, lag + 0.62, arrival);
        float lane = sin(17.0 * pivot + side);
        p.z = -depth * (2.7 + 1.2 * lane);
        p.y += depth * measure.y * (0.68 + lane * 0.49);
        p.x -= p.z * measure.x * (pivot - 0.5) / 4.5;
        face = 1.0 - depth;
      } else {
        // Padding so sliding bands / lens echoes never clip at quad bounds
        vec2 pad = vec2(1.42, 1.52);
        tex = (tex - 0.5) * pad + 0.5;
        p.xy *= pad;
      }
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const TITLE_FRAG = /* glsl */ `
  varying vec2 tex;
  varying float face, axis;
  uniform float age, night, ink, section, detail, arrival, mode, side, crystal, caption;
  uniform float titleStyle, titleAura, titleRoughness;
  uniform float useCustomTitleColor;
  uniform vec3 customTitleColor;
  uniform vec2 measure;
  uniform sampler2D atlas;
  uniform vec2 motion;
  ${GLSL_MATH}
  ${GLSL_TONES}
  ${GLSL_PIGMENT}

  vec2 dx, dy;

  float mask(vec2 p) {
    if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 0.0;
    return smoothstep(0.14, 0.86, textureGrad(atlas, p, dx, dy).r);
  }

  vec2 haloSample(vec2 p) {
    if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return vec2(0.0);
    return textureGrad(atlas, p, dx, dy).gb;
  }

  float outline(vec2 d, float inkAtPixel) {
    return min(
      1.0,
      abs(inkAtPixel - mask(tex + d)) +
      abs(inkAtPixel - mask(tex - d)) +
      abs(inkAtPixel - mask(tex + vec2(d.x, -d.y))) +
      abs(inkAtPixel - mask(tex + vec2(-d.x, d.y)))
    );
  }

  vec2 echoPlane(float z) {
    return (tex - 0.5) * (1.0 + 0.139 * z) + 0.5 + vec2(0.032 * side, -0.091) * z;
  }

  float cellOrder(vec2 cell) {
    return fract(sin(dot(cell, vec2(17.17, 71.73))) * 3192.41);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float bandOrder(float row) {
    return fract(row * 0.61803);
  }

  float tracePosition(float along) {
    return along - 0.12 * (tex.y - 0.5);
  }

  float stripe(float x, float width) {
    return 1.0 - smoothstep(0.0, width, abs(x));
  }

  // Organic edge distortion / fluid roughness
  vec2 organicWarp(vec2 uv, vec2 unit) {
    if (titleRoughness <= 0.001) return uv;
    float t = age * 0.85;
    vec2 q = uv / unit;
    float n1 = sin(q.x * 11.0 + t * 1.1) * cos(q.y * 13.0 - t * 0.9);
    float n2 = sin(q.x * 29.0 - q.y * 23.0 + t * 1.55);
    float grain = valueNoise(q * 34.0 + vec2(t * 0.12, -t * 0.09)) - 0.5;
    float amp = titleRoughness * 0.0085;
    vec2 disp = vec2(n1 * 0.55 + n2 * 0.25 + grain * 0.6, n2 * 0.5 - n1 * 0.35 + grain * 0.55);
    return uv + disp * unit * amp * 2.2;
  }

  vec4 digitalInk(vec2 unit, vec2 material, float rim) {
    vec2 pitch = (mode < 0.0 ? 46.0 : 32.0) / unit;
    vec2 footprint = vec2(abs(dx.x), abs(dy.y)) * pitch;
    float resolved = 1.0 - smoothstep(0.24, 0.49, max(footprint.x, footprint.y));
    vec2 cell = abs(fract(tex * pitch) - 0.5);
    float led = 1.0 - smoothstep(0.14, 0.51, max(cell.x, cell.y));
    float f = 0.18 + 0.78 * clamp(material.x, 0.0, 1.0);
    float glow = 0.07 + 0.10 * night + 0.95 * material.y + 0.16 * rim;
    vec3 colour = pigment(section, night, f, glow);
    float ledAlpha = mix(0.92, 0.59 + 0.41 * led, resolved);
    return vec4(colour, mix(ledAlpha, 1.0, rim));
  }

  vec2 imprint(vec2 unit, float along, float coverage, vec2 grid) {
    float x = tex.x, y = tex.y, t = age * 1.14;
    float f = 0.43 + 0.22 * cos(x * 6.0 - t * 0.48) + 0.13 * sin(y * 7.0 + t * 0.47);
    float glow = 0.0;
    if (mode == 0.0) {
      float scan = tracePosition(along) * 9.6 - t;
      float rim = outline(unit * 0.012, coverage);
      f += 0.21 * cos(scan);
      glow = rim * (0.46 + 0.46 * wave(scan)) + 0.43 * shine(scan);
    } else if (mode == 1.0) {
      float rows = y * 17.0;
      float row = floor(rows);
      float lane = bandOrder(row);
      float dir = side * (2.0 * mod(row, 2.0) - 1.0);
      float signal = x * 9.0 + lane * 7.0 + t * dir * (0.88 + 0.41 * lane);
      f = 0.16 + 0.53 * lane + 0.15 * cos(signal);
      glow = 0.68 * shine(signal) + 0.17 * shine(rows * 6.283);
    } else if (mode == 2.0) {
      vec2 cell = floor(tex * grid);
      vec2 fc = fract(tex * grid);
      vec2 centre = (cell + 0.5) / grid;
      float order = cellOrder(cell);
      float rank = 0.38 * order + 0.22 * (side > 0.0 ? centre.x : 1.0 - centre.x) + 0.095 * (1.0 - centre.y);
      float pulse = shine(rank * 15.0 - t * 1.13);
      f = 0.12 + 0.56 * order + 0.17 * fc.y - 0.12 * fc.x + 0.18 * pulse;
      float ridge = 1.0 - smoothstep(0.0, 0.13, min(fc.x, 1.0 - fc.y));
      glow = 0.45 * ridge + 0.67 * pulse;
    } else {
      float scan = x * 7.2 - y * 2.1 - t;
      f = 0.42 + 0.28 * cos(scan);
      glow = 0.48 * shine(scan);
    }
    return vec2(f, glow);
  }

  vec3 amber(vec2 p) {
    vec2 grid = vec2(p.x - 0.49 * p.y, p.y * 1.15) * 19.0;
    vec2 cell = floor(grid);
    vec2 uv = fract(grid);
    float facet = step(1.0, uv.x + uv.y);
    float seed = fract(sin(dot(cell, vec2(57.17, 81.71)) + facet * 17.9) * 1493.24);
    float sheen = wave(10.0 * p.x + 5.0 * p.y - age * 1.8 + seed * 2.35);
    float reflection = pow(sheen, 8.0) * smoothstep(0.28, 0.93, seed);
    if (night > 0.5) {
      float edge = abs(uv.x + uv.y - 1.0);
      float cut = mix(0.18, 0.92, seed) * (0.78 + 0.22 * facet);
      float light = smoothstep(0.12, 0.93, cut + 0.23 * uv.x + 0.12 * sheen);
      vec3 fc = mix(vec3(0.24, 0.044, 0.006), vec3(1.0, 0.61, 0.096), light);
      fc += vec3(0.19, 0.18, 0.06) * stripe(edge, 0.14) * light;
      return mix(fc, vec3(1.0, 0.96, 0.72), reflection);
    }
    vec3 body = mix(vec3(0.245, 0.062, 0.021), vec3(0.83, 0.34, 0.026), 0.12 + 0.52 * seed + 0.21 * facet + 0.13 * uv.y);
    return mix(body, vec3(1.0, 0.86, 0.46), reflection * 0.91);
  }

  void main() {
    dx = dFdx(tex);
    dy = dFdy(tex);

    vec2 unit = vec2(measure.y / max(0.001, measure.x), 1.0);
    vec2 warpedTex = organicWarp(tex, unit);
    float coverage = mask(warpedTex);
    vec2 halo = haloSample(warpedTex);

    float shimmer = wave(tex.x * 5.0 - tex.y * 1.8 - age * 0.57);
    float sweep = shine(4.2 * tex.x - 1.6 * tex.y - age * 0.68);
    float grain = valueNoise((tex / unit) * 44.0 + vec2(age * 0.08, -age * 0.05));
    vec3 bgHue = tones(section, tex.x * 2.5 - tex.y * 1.1 + age * 0.34);
    vec3 bgHueAlt = tones(section, tex.x * 2.5 - tex.y * 1.1 + 1.85 + age * 0.29);
    if (useCustomTitleColor > 0.5) {
      bgHue = mix(bgHue, customTitleColor, 0.72);
      bgHueAlt = mix(bgHueAlt, customTitleColor, 0.55);
    }

    vec2 grid = vec2(16.0 / unit.x, 16.0);
    float along = side > 0.0 ? tex.x : 1.0 - tex.x;
    vec2 d = unit * 0.0085;
    float edgeMask = 1.0 - min(mask(warpedTex - d), mask(warpedTex + d));
    float bevel = mask(warpedTex - d) - mask(warpedTex + d);

    float styleIdx = crystal > 0.5 ? 3.0 : titleStyle;
    vec3 glyphColor = bgHue;
    float glyphAlpha = 1.0;

    if (styleIdx < -0.5) {
      // -1: Plain — crisp default typography without surface effects
      vec3 plainCol = mix(vec3(0.06, 0.12, 0.24), vec3(0.95, 0.97, 1.0), night);
      if (useCustomTitleColor > 0.5) plainCol = customTitleColor;
      glyphColor = plainCol;
      glyphAlpha = 1.0;
    } else if (styleIdx < 0.5) {
      // 0: Aura Glow — luminous sculpted lettering with background-matched outer aura
      vec3 coreNight = mix(vec3(0.95, 0.98, 1.0), bgHue, 0.22 + 0.14 * shimmer);
      coreNight = mix(coreNight, bgHueAlt, (1.0 - tex.y) * 0.32);
      coreNight += vec3(0.18, 0.22, 0.26) * sweep;
      coreNight += bgHue * edgeMask * 0.65;
      coreNight *= 0.90 + 0.16 * (grain - 0.5) * titleRoughness;

      vec3 coreDay = mix(bgHue * 0.42, bgHueAlt * 0.62, 0.35 + 0.45 * shimmer);
      coreDay += vec3(0.32) * sweep;
      coreDay = mix(coreDay, bgHue * 0.95, edgeMask * 0.55);
      glyphColor = mix(coreDay, coreNight, night);
      glyphAlpha = 0.98;
    } else if (styleIdx < 1.5) {
      // 1: Liquid Glass — translucent refractive body with crisp Fresnel rim & caustic sweep
      float caustic = 0.5 + 0.5 * cos(tex.x * 16.0 + tex.y * 11.0 - age * 1.1 + grain * 2.2);
      float glassFlare = shine(tex.x * 5.8 - tex.y * 2.6 - age * 0.82);
      vec3 inner = mix(bgHue * 0.38, bgHueAlt * 0.72, caustic * 0.65 + 0.2 * shimmer);
      vec3 rimCol = mix(bgHue * 1.18, vec3(1.0), 0.58 + 0.32 * glassFlare);
      vec3 nightGlass = mix(inner, rimCol, clamp(edgeMask * 0.92 + glassFlare * 0.48, 0.0, 1.0));
      nightGlass += vec3(0.28, 0.32, 0.38) * max(0.0, bevel) * 1.35;

      vec3 dayGlass = mix(bgHue * 0.58 + vec3(0.22), bgHue * 0.28, edgeMask * 0.65);
      dayGlass += vec3(0.25) * glassFlare;
      glyphColor = mix(dayGlass, nightGlass, night);
      glyphAlpha = mix(0.76, 1.0, clamp(edgeMask * 0.95 + glassFlare * 0.45, 0.0, 1.0));
    } else if (styleIdx < 2.5) {
      // 2: Chromatic Prism — RGB edge dispersion + iridescent sheen
      vec2 disp = unit * (0.008 + 0.009 * titleRoughness) * vec2(1.0, 0.32);
      float mR = mask(warpedTex + disp);
      float mG = coverage;
      float mB = mask(warpedTex - disp);
      float prismCoverage = max(max(mR, mG), mB);
      vec3 prism = vec3(mR, mG, mB);
      vec3 irid = mix(vec3(0.25, 0.95, 1.0), vec3(1.0, 0.32, 0.82), 0.5 + 0.5 * sin(tex.x * 10.0 + age * 0.9));
      irid = mix(irid, vec3(1.0, 0.86, 0.35), sweep * 0.65);
      vec3 nightPrism = prism * mix(vec3(0.92, 0.97, 1.0), irid, 0.42 + 0.45 * edgeMask);
      nightPrism += (prism - vec3(mG)) * irid * 1.4;
      vec3 dayPrism = mix(bgHue * 0.42, irid * 0.68, clamp(abs(mR - mB) * 2.2, 0.0, 1.0));
      glyphColor = mix(dayPrism, nightPrism, night);
      coverage = prismCoverage;
      glyphAlpha = 0.98;
    } else if (styleIdx < 3.5) {
      // 3: Amber Crystal — faceted gold crystal with warm sparks
      glyphColor = amber(warpedTex / unit);
      if (useCustomTitleColor > 0.5) {
        glyphColor = mix(glyphColor, customTitleColor * (0.7 + 0.6 * sweep), 0.35);
      }
      glyphAlpha = 0.99;
    } else {
      // 4: Digital LED — classic subpixel dot-matrix
      vec2 material = imprint(unit, along, coverage, grid);
      vec4 panel = digitalInk(unit, material, edgeMask);
      glyphColor = panel.rgb;
      if (useCustomTitleColor > 0.5) {
        glyphColor = mix(glyphColor, customTitleColor * (0.55 + 0.7 * shimmer) + vec3(0.18 * night * sweep), 0.85);
      }
      glyphAlpha = panel.a;
    }

    // Background-matched outer atmospheric aura
    vec3 auraTint = styleIdx > 2.5 && styleIdx < 3.5
      ? mix(bgHue, vec3(1.0, 0.56, 0.08), 0.76)
      : mix(bgHue, bgHueAlt, 0.35 + 0.35 * sin(tex.x * 3.8 + age * 0.38));
    float auraStrength = (halo.x * 0.88 + halo.y * 0.68) * titleAura * (0.94 + 0.08 * sin(age * 1.25));
    float auraAlpha = clamp(auraStrength * (night > 0.5 ? 0.95 : 0.46), 0.0, 1.0);
    vec3 auraColor = mix(auraTint * 0.85, auraTint * 1.18 + vec3(0.08 * halo.x), night);

    float revealFade = 1.0;
    if (arrival < 1.0) {
      float t = arrival;
      float light = 0.0;
      if (mode == 0.0) {
        float edge = outline(unit * 0.012, coverage);
        float q = t * 1.62 - 0.42 - tracePosition(along);
        float trace = smoothstep(-0.06, 0.19, t - 0.17 * along);
        coverage = mix(min(1.0, edge) * trace, coverage, smoothstep(-0.08, 0.08, q));
        light = 0.92 * (1.0 - smoothstep(-0.025, 0.12, q)) + 0.47 * stripe(q, 0.06);
      } else if (mode == 1.0) {
        float row = floor(tex.y * 17.0);
        float lane = bandOrder(row);
        float gap = 1.0 - smoothstep(0.015 + 0.29 * lane, 0.64 + 0.35 * lane, t);
        float x = (mod(row, 2.0) * 2.0 - 1.0) * side * gap * gap * (0.13 + 0.17 * lane);
        vec2 v = tex - vec2(x, 0.0);
        float trail = mask(v - vec2(x * 0.28, 0.0)) * 0.38 + mask(v - vec2(x * 0.55, 0.0)) * 0.17;
        coverage = (mask(v) + gap * trail) * (1.0 - gap * 0.61);
        light = gap * (0.74 + 0.5 * lane);
      } else if (mode == 2.0) {
        vec2 cell = floor(tex * grid);
        float order = cellOrder(cell);
        float lag = 0.38 * order + 0.22 * along + 0.095 * (1.0 - tex.y);
        float k = smoothstep(lag, lag + 0.305, t);
        vec2 center = (cell + 0.5) / grid;
        vec2 r = abs(fract(tex * grid) - 0.5);
        float block = mask(center) * (1.0 - smoothstep(0.37, 0.52, max(r.x, r.y)));
        coverage = mix(block, coverage, k) * smoothstep(-0.24, 0.06, t - lag);
        light = (1.0 - k) * (0.54 + 0.68 * order);
      } else if (mode == 4.0) {
        float depth = 1.0 - smoothstep(0.04, 1.0, t);
        float echo = 0.0;
        for (int i = 1; i <= 5; i++) {
          float z = depth * float(i);
          vec2 v = echoPlane(z);
          float film = mask(v);
          float edge = abs(film - mask(v + unit * 0.019));
          echo += (0.53 * film + 0.74 * edge) * (0.5 - 0.078 * float(i));
        }
        coverage = mix(coverage, min(1.0, echo), depth * 0.87);
        light = depth;
      } else {
        coverage *= smoothstep(0.012, 0.42, face);
        light = (1.0 - face) * 1.16 + stripe(face - 0.68, 0.26) * 0.6;
      }
      vec3 beam = mix(bgHue * 0.66, bgHue * 0.81 + 0.19, night);
      glyphColor = mix(glyphColor, beam, clamp(light, 0.0, 1.0));
      glyphColor += night * max(0.0, light - 0.86);
      revealFade = smoothstep(0.0, 0.16, t);
      auraAlpha *= smoothstep(0.18, 0.85, t);
    }

    float gA = coverage * glyphAlpha * revealFade;
    float outA = max(gA, auraAlpha * (1.0 - gA * 0.85));
    vec3 outCol = mix(auraColor, glyphColor, gA / max(0.0001, outA));
    // Soft feather on outer edges of quad so aura can never clip abruptly
    float qEdge = smoothstep(0.0, 0.06, tex.x) * smoothstep(1.0, 0.94, tex.x) *
                  smoothstep(0.0, 0.08, tex.y) * smoothstep(1.0, 0.92, tex.y);
    gl_FragColor = vec4(outCol, outA * ink * qEdge);
  }
`;

function splitGlyphColumns(imageData, w, h) {
  const splits = [0];
  let lastFilled = -1;
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      if (imageData[(y * w + x) * 4 + 3] >= 16) {
        if (lastFilled !== -1 && x > lastFilled + 1) {
          splits.push(((lastFilled + x + 1) * 0.5) / w);
        }
        lastFilled = x;
        break;
      }
    }
  }
  splits.push(1);
  return splits;
}

function buildGlyphGeometry(imageData, w, h) {
  const splits = splitGlyphColumns(imageData, w, h);
  const cols = Math.max(1, splits.length - 1);
  const plane = new THREE.PlaneGeometry(1, 1, cols, 1);
  const geo = plane.toNonIndexed();
  plane.dispose();
  const { uv, position } = geo.attributes;
  const pivotAttr = new THREE.BufferAttribute(new Float32Array(uv.count), 1);
  for (let c = 0; c < cols; c++) {
    const x0 = splits[c];
    const x1 = splits[c + 1];
    const mid = (x0 + x1) * 0.5;
    for (let v = c * 6; v < c * 6 + 6; v++) {
      const val = uv.getX(v) < (c + 0.5) / cols ? x0 : x1;
      uv.setX(v, val);
      position.setX(v, val - 0.5);
      pivotAttr.setX(v, mid);
    }
  }
  geo.setAttribute('pivot', pivotAttr);
  return geo;
}

function sampleTextSeeds(imageData, w, h) {
  const hits = [];
  for (let y = 1; y < h; y += 3) {
    for (let x = 1; x < w; x += 3) {
      const idx = x + y * w;
      if (imageData[idx * 4 + 3] > 120) hits.push(idx);
    }
  }
  const out = new Float32Array(TITLE_PARTICLE_COUNT * 3);
  if (!hits.length) return out;
  for (let i = 0; i < TITLE_PARTICLE_COUNT; i++) {
    const u = (i + 0.5) / TITLE_PARTICLE_COUNT;
    const idx = hits[Math.floor(u * hits.length)];
    out[i * 3] = ((idx % w) + Math.random() * 3 - 1) / w - 0.5;
    out[i * 3 + 1] = 0.5 - (Math.floor(idx / w) + Math.random() * 3 - 1) / h;
    out[i * 3 + 2] = u;
  }
  return out;
}

function blurCanvas(srcCanvas, radiusPx) {
  const c = document.createElement('canvas');
  c.width = srcCanvas.width;
  c.height = srcCanvas.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if ('filter' in ctx) {
    ctx.filter = `blur(${radiusPx}px)`;
    ctx.drawImage(srcCanvas, 0, 0);
    ctx.filter = 'none';
  } else {
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = radiusPx * 1.8;
    ctx.drawImage(srcCanvas, 0, 0);
  }
  return ctx.getImageData(0, 0, c.width, c.height).data;
}

export function createTitleMesh(sharedUniforms, { isDetail = false } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;

  const group = new THREE.Group();
  const measure = new THREE.Vector2(1, 1);

  const uniforms = {
    section: sharedUniforms.section,
    useCustomColors: sharedUniforms.useCustomColors,
    customLow: sharedUniforms.customLow,
    customHigh: sharedUniforms.customHigh,
    useCustomTitleColor: sharedUniforms.useCustomTitleColor,
    customTitleColor: sharedUniforms.customTitleColor,
    caption: { value: 0 },
    atlas: { value: texture },
    age: { value: 0 },
    night: { value: 1 },
    motion: { value: new THREE.Vector2(0, 1) },
    crystal: { value: 0 },
    titleStyle: { value: -1 },
    titleAura: { value: 0.0 },
    titleRoughness: { value: 0.0 },
    mode: { value: -1 },
    arrival: { value: 1 },
    side: { value: 1 },
    detail: { value: isDetail ? 1 : 0 },
    ink: { value: 1 },
    measure: { value: measure },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: TITLE_VERT,
    fragmentShader: TITLE_FRAG,
  });
  material.defaultAttributeValues = { pivot: [0] };

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  group.add(mesh);

  let seeds = new Float32Array(TITLE_PARTICLE_COUNT * 3);
  let cacheKey = '';
  let lastText = '';

  function wrapLines(text, maxWidthPx, fontStr, letterSpacing) {
    if (text.includes('\n')) {
      const explicit = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      if (explicit.length) return explicit;
    }
    ctx.font = fontStr;
    ctx.letterSpacing = letterSpacing;
    const fullW = ctx.measureText(text).width;
    if (fullW < Math.max(920, maxWidthPx)) return [text];
    const words = text.trim().split(/\s+/);
    if (words.length < 2) return [text];
    let best = [text];
    let bestMax = fullW * 0.92;
    for (let i = 1; i < words.length; i++) {
      const candidate = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      const wMax = Math.max(...candidate.map((line) => ctx.measureText(line).width));
      if (wMax < bestMax) {
        bestMax = wMax;
        best = candidate;
      }
    }
    return best;
  }

  function typeset(text, viewportW, viewportH, options = {}) {
    const cleanText = String(text || 'Янтарный край').trim() || 'Янтарный край';
    const rtl = Boolean(options.rtl);
    const force = Boolean(options.force);
    const fontScale = Math.max(0.5, Math.min(1.8, Number(options.fontScale ?? 1)));
    const distance = Number(options.distance ?? 4.5);
    const maxWorldFrac = Number(options.maxWidthFraction ?? 0.78);
    const fontFamily = options.fontFamily || '"Unbounded", sans-serif';
    const fontWeight = options.fontWeight || '600';
    const trackingEm = Number(options.tracking ?? -0.02);

    const basePx = 156;
    const fontStr = `${fontWeight} ${basePx}px ${fontFamily}`;
    const letterSpacing = rtl ? '0px' : `${(basePx * trackingEm).toFixed(1)}px`;

    const lines = wrapLines(cleanText, viewportW * 0.95, fontStr, letterSpacing);
    const targetPx = Math.min(126, Math.max(42, Math.min(0.084 * viewportW, 0.126 * viewportH))) * fontScale;

    const applyFont = (cctx) => {
      cctx.font = fontStr;
      cctx.letterSpacing = letterSpacing;
      cctx.direction = rtl ? 'rtl' : 'ltr';
      cctx.textAlign = 'center';
      cctx.textBaseline = 'alphabetic';
    };

    applyFont(ctx);
    const metrics = lines.map((line) => ctx.measureText(line));
    const maxW = Math.max(...metrics.map((m) => m.width));

    // Generous margin so blurred aura never clips at the plane border
    const padX = 112;
    const padY = 92;
    const lineStep = rtl ? 206 : Math.round(basePx * 1.18);
    const contentH = Math.round(basePx * 1.32) + lineStep * (lines.length - 1);
    const canvasW = Math.max(256, Math.ceil(maxW) + padX * 2);
    const canvasH = Math.max(256, contentH + padY * 2);

    const key = `${cleanText}|${canvasW}|${canvasH}|${rtl}|${fontStr}|${letterSpacing}`;
    if (force || key !== cacheKey) {
      const dimsChanged = canvas.width !== canvasW || canvas.height !== canvasH;
      cacheKey = key;
      lastText = cleanText;

      // 1. Sharp text layer
      const sharp = document.createElement('canvas');
      sharp.width = canvasW;
      sharp.height = canvasH;
      const sctx = sharp.getContext('2d', { willReadFrequently: true });
      applyFont(sctx);
      sctx.fillStyle = '#ffffff';
      const firstAscent = metrics[0].actualBoundingBoxAscent || 112;
      const lastDescent = metrics[metrics.length - 1].actualBoundingBoxDescent || 26;
      const startY = padY + Math.round(basePx * 0.66) + (firstAscent - lastDescent) * 0.5;
      lines.forEach((line, idx) => sctx.fillText(line, canvasW * 0.5, startY + lineStep * idx));

      const sharpData = sctx.getImageData(0, 0, canvasW, canvasH).data;
      const nearData = blurCanvas(sharp, 10);
      const wideData = blurCanvas(sharp, 30);

      // 2. Pack into RGB channels with opaque A=255 (prevents premultiplied alpha loss)
      canvas.width = canvasW;
      canvas.height = canvasH;
      const packed = ctx.createImageData(canvasW, canvasH);
      const dst = packed.data;
      const total = canvasW * canvasH * 4;
      for (let i = 0; i < total; i += 4) {
        dst[i] = sharpData[i + 3];
        dst[i + 1] = nearData[i + 3];
        dst[i + 2] = wideData[i + 3];
        dst[i + 3] = 255;
      }
      ctx.putImageData(packed, 0, 0);

      if (!isDetail) {
        mesh.geometry.dispose();
        mesh.geometry = buildGlyphGeometry(sharpData, canvasW, canvasH);
      }
      if (dimsChanged) {
        texture.dispose();
        texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.ClampToEdgeWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.anisotropy = 4;
        uniforms.atlas.value = texture;
      }
      texture.needsUpdate = true;
      seeds = sampleTextSeeds(sharpData, canvasW, canvasH);
    }

    const coreContentW = Math.max(64, maxW + 56);
    const corePxWidth = Math.min(coreContentW * (targetPx / basePx), viewportW * maxWorldFrac);
    const pxWidth = corePxWidth * (canvasW / coreContentW);
    const pxHeight = pxWidth * (canvasH / canvasW);
    const worldPerPx = (distance * 2 * Math.tan(Math.PI / 8)) / Math.max(1, viewportH);
    measure.set(pxWidth * worldPerPx, pxHeight * worldPerPx);
  }

  const screenBox = new THREE.Box2();
  const projVec = new THREE.Vector3();
  const hitPt = new THREE.Vector2();

  function project(camera, viewportW, viewportH) {
    projVec.copy(group.position).project(camera);
    const cx = viewportW * (1 + projVec.x) * 0.5;
    const cy = viewportH * (1 - projVec.y) * 0.5;
    const dz = Math.max(0.5, camera.position.z - group.position.z);
    const pxPerWorld = (viewportH * camera.projectionMatrix.elements[5]) / (2 * dz);
    const halfW = measure.x * pxPerWorld * 0.42;
    const halfH = measure.y * pxPerWorld * 0.40;
    screenBox.min.set(cx - halfW, cy - halfH);
    screenBox.max.set(cx + halfW, cy + halfH);
  }

  function contains(localX, localY) {
    return Boolean(group.visible && screenBox.containsPoint(hitPt.set(localX, localY)));
  }

  return {
    group,
    get map() { return texture; },
    measure,
    get seeds() { return seeds; },
    get text() { return lastText; },
    typeset,
    project,
    contains,
    attenuate(factor) {
      uniforms.ink.value *= factor;
      group.visible = uniforms.ink.value > 0.002;
    },
    frame(camera, age, night, ink, arrival = 1, mode = -1, side = 1, styleIndex = -1, aura = 0.0, roughness = 0.0) {
      uniforms.titleStyle.value = styleIndex;
      uniforms.crystal.value = styleIndex === 3 ? 1 : 0;
      uniforms.titleAura.value = aura;
      uniforms.titleRoughness.value = roughness;
      uniforms.arrival.value = arrival;
      if (!isDetail) {
        uniforms.mode.value = mode;
        uniforms.side.value = side;
      }
      group.quaternion.copy(camera.quaternion);
      group.visible = ink > 0.002;
      uniforms.ink.value = ink;
      uniforms.age.value = age;
      uniforms.night.value = night ? 1 : 0;
    },
    dispose() {
      texture.dispose();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
