import * as THREE from 'three';

const TWO_PI = Math.PI * 2;
const { sin, cos } = Math;

const ARTIFACT_PALETTES = {
  logo: [0x0561ff, 0x04dcff],
  gift: [0xfa1f7d, 0xff9326],
  card: [0x0561ff, 0x04dcff],
  sim: [0x8033ff, 0xfa33ff],
  crypto: [0xff550d, 0xffc733],
  kyt: [0x00a882, 0x48ffbd],
  api: [0xb71cff, 0x476eff],
};

// ── Spiral Nebula Background (`Wu` + `Z0`) ──────────────────────────────────
const NEBULA_VERT = /* glsl */ `
  varying vec2 p;
  void main() {
    p = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NEBULA_DISC_FRAG = /* glsl */ `
  varying vec2 p;
  uniform float night, alpha;

  float hash(vec2 q) {
    vec3 n = fract(q.xyx * vec3(0.137, 0.173, 0.169));
    n += dot(n, n.yzx + 19.31);
    return fract((n.x + n.y) * n.z);
  }

  float cloud(vec2 q) {
    vec2 i = floor(q);
    vec2 f = fract(q);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x),
      f.y
    );
  }

  void main() {
    float r = length(p);
    if (r > 1.0) discard;
    float twist = 3.75 * log(1.0 + 6.0 * r);
    float a = atan(p.y, p.x) + twist;
    vec2 q = vec2(cos(a), sin(a)) * r;
    float dust = 0.55 * cloud(11.0 * q) + 0.28 * cloud(27.0 * q) + 0.12 * cloud(61.0 * q) + 0.05 * cloud(144.0 * q);
    float arm = 0.5 + 0.5 * sin(3.0 * a + 5.0 * dust + 0.2 * sin(9.0 * a));
    float filament = 0.5 + 0.5 * cos(12.0 * a + 19.0 * dust);
    float gas = pow(arm, 2.6) * (0.35 + filament * 0.78) + 0.31 * pow(1.0 - arm, 4.0);
    float density = (0.16 + gas) * (0.23 + 2.35 * dust * dust) * (1.0 - smoothstep(0.19, 1.0, r));
    float fire = exp(-r * 7.0);
    vec3 blue = mix(vec3(0.10, 0.24, 1.0), vec3(0.20, 0.25, 1.0), night);
    vec3 ice = mix(vec3(0.02, 0.78, 1.0), vec3(0.29, 0.91, 1.0), night);
    vec3 violet = mix(vec3(0.54, 0.14, 0.99), vec3(0.71, 0.31, 1.0), night);
    vec3 color = mix(blue, violet, 0.48 + 0.46 * sin(a + r * 6.0));
    color = mix(color, ice, smoothstep(0.19, 1.13, density));
    color = mix(color, vec3(1.0, 0.8, 0.96), min(0.92, fire + 0.24 * pow(density, 3.0)));
    gl_FragColor = vec4(color, alpha * min(1.0, density + 1.22 * fire));
  }
`;

const NEBULA_FLARE_FRAG = /* glsl */ `
  varying vec2 p;
  uniform float night, alpha, time;
  void main() {
    vec2 q = p * vec2(1.0, 1.22);
    float r = length(q);
    float haze = exp(-r * 4.7);
    float ray = exp(-abs(q.y) * 83.0 - abs(q.x) * 4.5);
    float core = exp(-r * r * 193.0) * (0.89 + 0.11 * cos(1.8 * time));
    float glow = clamp(haze * 1.25 + ray + core, 0.0, 1.0);
    vec3 tint = mix(vec3(0.09, 0.45, 1.0), vec3(0.85, 0.40, 1.0), night);
    vec3 c = mix(tint, vec3(1.0), min(1.0, core + ray + 0.72 * haze));
    gl_FragColor = vec4(c, alpha * glow * (1.0 - smoothstep(0.6, 1.0, r)));
  }
`;

function createNebulaStars(uniforms) {
  const count = 6200;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < arr.length; i++) arr[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: /* glsl */ `
      uniform float night, alpha, time, px;
      varying vec4 light;
      void main() {
        float r = 0.016 + pow(position.x, 0.77) * 0.996;
        float a = position.y * 3.0;
        float spread = fract(a) - 0.5;
        float loose = step(0.67, position.z);
        float angle = 2.094395 * floor(a) + 0.51 - 3.75 * log(1.0 + 6.0 * r) + spread * (0.69 + 1.88 * loose);
        float height = (fract(31.0 * position.z) - 0.5) * (0.045 + 0.19 * loose) * (0.45 + r);
        vec3 pos = vec3(cos(angle) * r, sin(angle) * r, height);
        float sun = pow(fract(position.z * 17.0), 23.0);
        float flash = 0.72 + 0.28 * sin(position.z * 369.0 + time * (0.42 + position.y));
        float faded = (1.0 - smoothstep(0.51, 1.03, r)) * flash;
        vec3 tint = mix(vec3(0.05, 0.25, 0.98), vec3(0.81, 0.95, 1.0), night);
        tint = mix(tint, vec3(1.0, 0.58, 0.85), sun * 0.7);
        light = vec4(tint, alpha * (0.55 + 0.43 * sun) * faded);
        gl_PointSize = max(1.35, px * (1.92 + sun * 4.9));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec4 light;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r = dot(q, q);
        gl_FragColor = vec4(light.rgb, light.a * (exp(-r * 6.0) + 0.16 * exp(-r * 2.0)));
      }
    `,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = -2;
  return pts;
}

// ── Neon-Glass SDF Artifact Shaders (`J0`, `$0`, `hc`, `K0`, `Q0`) ──────────
const ART_VERT = /* glsl */ `
  varying vec2 v;
  varying vec3 sight;
  #ifdef USE_INSTANCING
    varying vec3 color;
  #endif
  void main() {
    v = uv;
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    #ifdef USE_INSTANCING
      p = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      color = instanceColor;
    #else
      sight = normalize(p.xyz) * mat3(modelViewMatrix);
    #endif
    gl_Position = projectionMatrix * p;
  }
`;

const GLASS_SDF_FRAG = /* glsl */ `
  varying vec2 v;
  varying vec3 sight;
  uniform float time, night, alpha, aspect, radius, seed, paint, art, preserveInkColor;
  uniform vec3 cool, warm;
  uniform sampler2D ink;

  float ramp(float a, float b, float x) { return smoothstep(a, b, x); }
  float streak(float a, float s) { return exp(-abs(a) * s); }

  void main() {
    vec2 p = (v - 0.5) * 1.18;
    vec2 q = (abs(p) - 0.5) * vec2(aspect, 1.0) + radius;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
    float aa = max(0.0013, fwidth(d) * 0.65);
    float face = 1.0 - ramp(-aa, aa, d);
    float rim = streak(d, 198.0);
    float halo = streak(d, 68.0);
    float t = time * 0.59 + seed;
    float x = p.x + 0.27 * sight.x;
    float y = p.y - 0.23 * sight.y;
    float shift = sin(t) * 0.12 + sight.x * 0.4;
    float slope = x - 0.49 * y + shift;
    float f = 0.5 + 0.5 * sin(3.4 * x + 4.1 * y + t * 0.53);
    vec3 color = mix(cool, warm, f);
    float band = streak(slope - 0.34, 8.0);
    float flare = streak(slope - 0.34, 72.0) + 0.68 * streak(slope + 0.56, 48.0);
    float facet = 0.16 * ramp(0.076, 0.079, slope) + 0.05 * ramp(0.2, 0.204, slope);
    float caustic = 0.5 + 0.5 * cos(5.2 * x - 3.7 * y + 1.3 * sin(t));
    vec2 field = p * vec2(aspect, 1.0) * 53.0;
    float sampleSize = max(length(dFdx(field)), length(dFdy(field)));
    float grid = (1.0 - ramp(0.06, 0.19, length(fract(field) - 0.5))) * (1.0 - ramp(0.25, 0.64, sampleSize));
    float scan = streak(y + 0.3 * x - 0.55 * sin(t * 0.91), 28.0);
    float lattice = 0.5 + 0.5 * sin(p.y * 207.0 + x * 12.0);
    vec3 base = color * (0.19 + 0.46 * caustic + 0.13 * f + facet + 0.19 * band);
    base += mix(warm, cool, caustic) * (0.15 + 0.27 * band);
    base += vec3(0.64, 0.89, 1.0) * (0.025 + 0.12 * band + 0.07 * flare + facet * 0.38 + 0.014 * lattice);
    vec3 sky = mix(color, vec3(1.0), 0.29 + 0.19 * caustic + 0.15 * band + facet);
    base = mix(sky, base, night);
    float flowV = 0.5 + 0.5 * cos(11.0 * x + 13.0 * y + t * 1.6);
    float cut = streak(d + 0.008, 300.0) + 0.33 * streak(d + 0.024, 420.0);
    float fresnel = rim * (0.65 + 0.6 * flowV) + 0.55 * cut;
    vec3 edge = mix(color * 1.23, vec3(1.0), 0.18 + 0.72 * flowV);
    float spark = streak(d, 80.0) * pow(flowV, 17.0);
    base += edge * fresnel + vec3(0.85, 0.94, 1.0) * spark * 0.95;
    float shineV = pow(max(0.0, 1.0 - abs(d) * 7.0), 3.0);
    base = mix(base, color, 0.22 * shineV);
    vec4 mark = texture2D(ink, clamp(p + 0.5, 0.0, 1.0));
    float amount = mark.a * art;
    vec3 dye = mix(cool, warm, 0.5 + 0.5 * sin(5.0 * p.x - 3.0 * p.y + t * 0.32));
    vec3 maskedPrint = mix(dye + (0.06 + 0.32 * scan) * (1.0 - dye), mark.rgb, night);
    vec3 coloredPrint = mark.rgb + vec3(0.22 * scan + 0.14 * flare);
    vec3 printColor = mix(maskedPrint, coloredPrint, preserveInkColor);
    base += color * (0.32 * scan + 0.35 * grid) + vec3(0.32, 0.84, 1.0) * 0.16 * flare;
    base = mix(base, printColor, amount);
    float glass = paint * (0.55 + 0.22 * caustic + 0.28 * band + 0.15 * facet + 0.33 * flare);
    glass += paint * (grid * (0.76 + 0.74 * scan) + 0.16 * scan + 0.44 * shineV);
    float surface = mix(min(glass, 0.7), 1.0, clamp(amount + fresnel + spark, 0.0, 1.0));
    vec3 outer = mix(color * 1.3, vec3(1.0), 0.28 * rim + spark * 0.6);
    float edgeLight = 0.59 + 0.41 * ramp(0.045, 0.17, paint);
    gl_FragColor = vec4(mix(outer, base, face), alpha * edgeLight * mix(halo * (0.36 + 0.38 * night) + rim * 0.35, surface, face));
  }
`;

const BEAM_FRAG = /* glsl */ `
  varying vec2 v;
  uniform float time, night, alpha, seed, strength;
  uniform vec3 cool, warm;
  void main() {
    float d = abs(2.0 * v.y - 1.0);
    float core = exp(-26.0 * d);
    float beam = exp(-5.7 * d);
    float q = v.x + seed;
    float waveV = 0.5 + 0.5 * cos(6.283 * (q - time * 0.115));
    float hot = pow(waveV, 21.0);
    vec3 color = mix(cool, warm, 0.5 + 0.5 * sin(7.1 * q - time * 0.43));
    vec3 line = mix(color, vec3(1.0), min(1.0, core + 0.67 * hot));
    float fade = smoothstep(0.0, 0.08, v.x) * (1.0 - smoothstep(0.90, 1.0, v.x));
    gl_FragColor = vec4(line, alpha * strength * fade * min(1.0, core + beam * (0.61 + 0.3 * night + hot * 1.7)));
  }
`;

const STAR_FLARE_FRAG = /* glsl */ `
  varying vec2 v;
  uniform float time, night, alpha, seed, strength;
  uniform vec3 cool, warm;
  void main() {
    vec2 p = (v - 0.5) * 2.0;
    float d = length(p);
    float f = 0.79 + 0.21 * sin(1.4 * time + seed);
    float star = exp(-length(p * vec2(6.0, 122.0))) + exp(-length(p * vec2(95.0, 9.0)));
    float value = (exp(-d * 6.4) + star * 0.83 + exp(-d * 19.0)) * f;
    vec3 c = mix(cool, warm, min(1.0, d * 5.0));
    gl_FragColor = vec4(mix(c, vec3(1.0), smoothstep(0.4, 1.5, value)), alpha * strength * value * (1.0 - smoothstep(0.65, 1.0, d)));
  }
`;

const DIAMOND_FRAG = /* glsl */ `
  varying vec2 v;
  varying vec3 color;
  uniform float alpha, night, time;
  void main() {
    vec2 p = 2.0 * v - 1.0;
    float d = abs(p.x) + abs(p.y);
    float f = 0.5 + 0.5 * sin(1.75 * time + gl_FragCoord.x * 0.025);
    float rim = exp(-abs(d - 0.34) * 86.0);
    float shineV = exp(-length(p * vec2(26.0, 6.0))) + exp(-length(p * vec2(8.0, 37.0)));
    float face = 1.0 - smoothstep(0.32, 0.36, d);
    vec3 facet = color * (0.71 + 0.29 * step(0.0, p.y) + 0.13 * step(0.0, p.x));
    vec3 rgb = mix(color, facet, face) + vec3(0.85, 0.96, 1.0) * (rim * 0.75 + shineV * (0.34 + 0.18 * f));
    float glow = exp(-length(p) * 4.8) * (1.0 + night * 0.6) * (1.0 - smoothstep(0.75, 1.0, d));
    gl_FragColor = vec4(rgb, alpha * min(1.0, face + glow + rim));
  }
`;

function hexColor(hex) {
  return new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
}

function makeCanvasTexture(w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = ctx.strokeStyle = '#fff';
  ctx.lineJoin = ctx.lineCap = 'round';
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function buildRibbonStrip(fn, width, segments = 112) {
  const geo = new THREE.BufferGeometry();
  const pos = [];
  const uv = [];
  const idx = [];
  let prev = fn(0);
  for (let i = 0; i <= segments; i++) {
    const next = fn((i + 1) / segments);
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const k = (0.5 * width) / Math.max(1e-5, Math.hypot(dx, dy));
    for (const s of [-1, 1]) {
      pos.push(prev[0] - s * dy * k, prev[1] + s * dx * k, prev[2]);
      uv.push(i / segments, (s + 1) * 0.5);
    }
    const base = i * 2;
    if (i) idx.push(base - 2, base - 1, base, base, base - 1, base + 1);
    prev = next;
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

function drawBrandMark(ctx, x, y, scale = 1, label = 'PASS') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineWidth = 3;
  ctx.stroke(new Path2D('M0 17L16 0H62L78 17L39 58Z M0 17H78 M16 0L25 17L39 58L53 17L62 0 M25 17L39 0L53 17'));
  if (label) {
    ctx.font = 'bold 53px Inter, Arial, sans-serif';
    ctx.fillText(label, 95, 49);
  }
  ctx.restore();
}

function drawCardWaves(ctx, w, h, alpha = 0.18) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 48; i++) {
    ctx.beginPath();
    for (let j = 0; j <= 120; j++) {
      const t = j / 120;
      ctx.lineTo(t * w, h * (0.12 + i * 0.013 + 0.21 * sin(t * 6.7 + i * 0.034) + 0.12 * sin(9 * t + i * 0.06)));
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawCardInk(ctx, w, h, isGift = false) {
  drawCardWaves(ctx, w, h, isGift ? 0.56 : 0.18);
  if (isGift) {
    ctx.save();
    ctx.translate(653, 265);
    ctx.lineWidth = 7;
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.scale(dir, 1);
      ctx.stroke(new Path2D('M0 0 C-245 -210 60 -225 0 0 M0 0 C225 -180 240 50 0 0 L170 168'));
      ctx.restore();
    }
    ctx.restore();
    drawBrandMark(ctx, 62, 60, 0.89, 'GIFT');
    return;
  }
  drawBrandMark(ctx, 58, 64, 1.05, 'PASS');
  ctx.lineWidth = 7;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(845, 96, 26 + i * 15, -0.67, 0.67);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(w / 2, h / 2);
  const step = w * 0.208;
  for (let g = 0; g < 3; g++) {
    for (let d = 0; d < 4; d++) {
      const x = (g - 1.5) * step + (d - 1.5) * step * 0.19;
      ctx.beginPath();
      ctx.arc(x, 0, 10, 0, TWO_PI);
      ctx.fill();
    }
  }
  ctx.font = 'bold 60px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  const last4 = '4829';
  const m = ctx.measureText(last4);
  ctx.fillText(last4, 1.5 * step, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  ctx.restore();
  ctx.font = 'bold 17px Inter, Arial, sans-serif';
  ctx.fillText('VALID THRU', 64, 506);
  ctx.font = '34px Inter, Arial, sans-serif';
  ctx.fillText('12/30', 191, 509);
  for (const [cx, a] of [[786, 0.58], [855, 0.88]]) {
    ctx.beginPath();
    ctx.arc(cx, 487, 59, 0, TWO_PI);
    ctx.globalAlpha = a * 0.31;
    ctx.fill();
    ctx.globalAlpha = a;
    ctx.lineWidth = 5;
    ctx.stroke();
  }
}

// ── Auto-Trim & Logo Raster Stylization ─────────────────────────────────────
function autoTrimImageToCanvas(img) {
  const natW = Math.max(1, img.naturalWidth || img.width || 512);
  const natH = Math.max(1, img.naturalHeight || img.height || 512);
  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const sw = Math.max(1, Math.round(natW * scale));
  const sh = Math.max(1, Math.round(natH * scale));

  const scratch = document.createElement('canvas');
  scratch.width = sw;
  scratch.height = sh;
  const sctx = scratch.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(img, 0, 0, sw, sh);

  const imgData = sctx.getImageData(0, 0, sw, sh);
  const d = imgData.data;

  // Detect transparent vs solid light background from corners
  const alphaCorner = d[3];
  const isTransparentBg = alphaCorner < 24;
  const isWhiteBg = !isTransparentBg && d[0] > 235 && d[1] > 235 && d[2] > 235;

  let minX = sw;
  let minY = sh;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const a = d[i + 3];
      if (isWhiteBg && a > 200 && r > 240 && g > 240 && b > 240) {
        d[i + 3] = 0;
        continue;
      }
      if (d[i + 3] > 20) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (isWhiteBg) sctx.putImageData(imgData, 0, 0);

  if (maxX < minX || maxY < minY) {
    return scratch;
  }

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const pad = Math.max(4, Math.round(Math.max(cw, ch) * 0.06));
  const out = document.createElement('canvas');
  out.width = cw + pad * 2;
  out.height = ch + pad * 2;
  const octx = out.getContext('2d');
  octx.drawImage(scratch, minX, minY, cw, ch, pad, pad, cw, ch);
  return out;
}

function buildHologramOutline(srcCanvas, targetW, targetH) {
  const c = document.createElement('canvas');
  c.width = targetW;
  c.height = targetH;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(srcCanvas, 0, 0, targetW, targetH);

  const src = ctx.getImageData(0, 0, targetW, targetH);
  const s = src.data;
  const dst = ctx.createImageData(targetW, targetH);
  const out = dst.data;

  const sample = (x, y) => {
    if (x < 0 || y < 0 || x >= targetW || y >= targetH) return 0;
    const i = (y * targetW + x) * 4;
    const a = s[i + 3] / 255;
    const luma = (0.299 * s[i] + 0.587 * s[i + 1] + 0.114 * s[i + 2]) / 255;
    return a * (0.45 + 0.55 * luma);
  };

  for (let y = 1; y < targetH - 1; y++) {
    for (let x = 1; x < targetW - 1; x++) {
      const idx = (y * targetW + x) * 4;
      const gx = -sample(x - 1, y - 1) - 2 * sample(x - 1, y) - sample(x - 1, y + 1) +
        sample(x + 1, y - 1) + 2 * sample(x + 1, y) + sample(x + 1, y + 1);
      const gy = -sample(x - 1, y - 1) - 2 * sample(x, y - 1) - sample(x + 1, y - 1) +
        sample(x - 1, y + 1) + 2 * sample(x, y + 1) + sample(x + 1, y + 1);
      const edge = Math.min(1, Math.hypot(gx, gy) * 2.15);
      const interior = s[idx + 3] > 24 ? 0.2 : 0.0;
      const alpha = Math.min(1, Math.max(edge, interior));
      out[idx] = 255;
      out[idx + 1] = 255;
      out[idx + 2] = 255;
      out[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(dst, 0, 0);
  return c;
}

function drawLogoOnCanvas(ctx, w, h, trimmedCanvas, { style = 'card-stack', renderMode = 'neon-mask', label = '' }) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = ctx.strokeStyle = '#fff';
  ctx.lineJoin = ctx.lineCap = 'round';

  if (style === 'card-stack') {
    drawCardWaves(ctx, w, h, 0.2);
    // Decorative framing arcs on card
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(26, 26, w - 52, h - 52, 34);
    ctx.stroke();
    ctx.restore();
  } else if (style === 'badge-plate') {
    drawCardWaves(ctx, w, h, 0.14);
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(38, 38, w - 76, h - 76, 56);
    ctx.stroke();
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(62, 62, w - 124, h - 124, 42);
    ctx.stroke();
    ctx.restore();
  } else if (style === 'medallion') {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.43, 0, TWO_PI);
    ctx.stroke();
    for (let t = 0; t < 96; t++) {
      ctx.rotate(TWO_PI / 96);
      ctx.fillRect(-1.7, w * 0.37, 3.4, t % 4 ? 12 : 20);
    }
    ctx.restore();
  }

  if (trimmedCanvas) {
    const ar = trimmedCanvas.width / Math.max(1, trimmedCanvas.height);
    const hasLabel = Boolean(label && label.trim());
    const boxW = style === 'card-stack' ? w * 0.46 : w * 0.56;
    const boxH = (style === 'card-stack' ? h * (hasLabel ? 0.56 : 0.66) : h * 0.56);
    let dw = boxW;
    let dh = dw / ar;
    if (dh > boxH) {
      dh = boxH;
      dw = dh * ar;
    }
    const dx = (w - dw) * 0.5;
    const dy = (h - dh) * 0.5 - (hasLabel && style === 'card-stack' ? h * 0.06 : 0);

    const tmp = document.createElement('canvas');
    tmp.width = Math.max(2, Math.round(dw));
    tmp.height = Math.max(2, Math.round(dh));
    const tctx = tmp.getContext('2d');

    if (renderMode === 'neon-mask') {
      tctx.drawImage(trimmedCanvas, 0, 0, tmp.width, tmp.height);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = '#ffffff';
      tctx.fillRect(0, 0, tmp.width, tmp.height);
      ctx.save();
      ctx.shadowColor = 'rgba(255,255,255,0.92)';
      ctx.shadowBlur = 16;
      ctx.drawImage(tmp, dx, dy);
      ctx.shadowBlur = 0;
      ctx.drawImage(tmp, dx, dy);
      ctx.restore();
    } else if (renderMode === 'hologram-outline') {
      const outline = buildHologramOutline(trimmedCanvas, tmp.width, tmp.height);
      ctx.save();
      ctx.shadowColor = 'rgba(255,255,255,0.9)';
      ctx.shadowBlur = 12;
      ctx.drawImage(outline, dx, dy);
      ctx.shadowBlur = 0;
      ctx.drawImage(outline, dx, dy);
      ctx.restore();
    } else {
      // color-glass
      ctx.save();
      ctx.shadowColor = 'rgba(255,255,255,0.45)';
      ctx.shadowBlur = 12;
      ctx.drawImage(trimmedCanvas, dx, dy, tmp.width, tmp.height);
      ctx.restore();
    }
  }

  if (label && label.trim()) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = `600 ${style === 'card-stack' ? 44 : 34}px Inter, Arial, sans-serif`;
    ctx.shadowColor = 'rgba(255,255,255,0.75)';
    ctx.shadowBlur = 10;
    const ly = style === 'card-stack' ? h * 0.84 : h * 0.84;
    ctx.fillText(label.trim().toUpperCase(), w * 0.5, ly);
    ctx.restore();
  }
}

function buildArtifactGroup(kind, timeU, nightU, alphaU, { customPalette = null, logoCanvas = null, logoStyle = 'card-stack', logoRenderMode = 'neon-mask', logoLabel = '' } = {}) {
  const root = new THREE.Group();
  const palette = customPalette || ARTIFACT_PALETTES[kind] || ARTIFACT_PALETTES.card;
  const quad = new THREE.PlaneGeometry(1, 1);
  const emptyTex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  emptyTex.needsUpdate = true;
  const animators = [];
  const preserveColor = kind === 'logo' && logoRenderMode === 'color-glass' ? 1.0 : 0.0;

  const addMesh = (parent, geo, frag, order, extraUniforms = {}, pal = palette, instanceCount = 0) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        time: timeU,
        night: nightU,
        alpha: alphaU,
        cool: { value: hexColor(pal[0]) },
        warm: { value: hexColor(pal[1]) },
        seed: { value: order * 0.71 },
        preserveInkColor: { value: 0.0 },
        ...extraUniforms,
      },
      vertexShader: ART_VERT,
      fragmentShader: frag,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    });
    const obj = instanceCount ? new THREE.InstancedMesh(geo, mat, instanceCount) : new THREE.Mesh(geo, mat);
    obj.renderOrder = order;
    parent.add(obj);
    return obj;
  };

  const addFlare = (parent, x, y, z, scale, strength, order = 50, pal = palette) => {
    const m = addMesh(parent, quad, STAR_FLARE_FRAG, order, { strength: { value: strength } }, pal);
    m.scale.setScalar(scale);
    m.position.set(x, y, z);
    return m;
  };

  const addBeam = (fn, width, strength, order = 2, pal = palette, parent = root) => {
    return addMesh(parent, buildRibbonStrip(fn, width), BEAM_FRAG, order, { strength: { value: strength } }, pal);
  };

  const addOrbit = (rx, ry, y0, rotZ, strength = 1, width = 0.041, z0 = 0, parent = root) => {
    const b = addBeam((t) => {
      const a = t * TWO_PI;
      return [rx * sin(a), ry * cos(a) + y0, z0 - 0.08 * cos(a)];
    }, width, strength, 3, palette, parent);
    b.rotation.z = rotZ;
    return b;
  };

  const addGlassPane = (parent, w, h, radius, tex, order, paint = 0.42, pal = palette, keepRgb = 0.0) => {
    const g = new THREE.Group();
    parent.add(g);
    const aspect = w / h;
    for (const front of [false, true]) {
      const m = addMesh(g, quad, GLASS_SDF_FRAG, order + (front ? 1 : 0), {
        aspect: { value: aspect },
        radius: { value: radius / h },
        ink: { value: front && tex ? tex : emptyTex },
        art: { value: front && tex ? 1 : 0 },
        paint: { value: front ? paint : 0.045 },
        preserveInkColor: { value: front ? keepRgb : 0.0 },
      }, pal);
      m.scale.set(w * 1.18, h * 1.18, 1);
      m.position.z = front ? 0 : -0.022 * h;
    }
    return g;
  };

  addFlare(root, 0, 0, -0.38, 2.16, 0.29, 1);

  if (kind === 'logo') {
    if (logoStyle === 'badge-plate') {
      const ink = makeCanvasTexture(768, 768, (ctx, w, h) => drawLogoOnCanvas(ctx, w, h, logoCanvas, { style: logoStyle, renderMode: logoRenderMode, label: logoLabel }));
      for (let i = 0; i < 3; i++) {
        const isFront = i === 2;
        const pane = addGlassPane(root, 0.72, 0.72, 0.13, isFront ? ink : null, 12 + i * 4, isFront ? 0.34 : 0.11, palette, preserveColor);
        const offset = i - 1;
        pane.position.set(offset * 0.05, offset * 0.04, offset * 0.13);
        pane.rotation.set(0.14, -0.22 + offset * 0.04, 0.08 - offset * 0.03);
        animators.push((t) => {
          pane.position.y = offset * 0.04 + 0.018 * sin(t * 1.1 + i * 0.95);
        });
        if (isFront) {
          addFlare(pane, -0.31, 0.31, 0.005, 0.32, 1.55);
          addFlare(pane, 0.31, -0.31, 0.005, 0.26, 1.25);
        }
      }
      for (let i = 0; i < 6; i++) addOrbit(0.54 + i * 0.035, 0.2 + i * 0.02, 0, 0.28, 0.34 - i * 0.035, 0.014);
    } else if (logoStyle === 'medallion') {
      const ink = makeCanvasTexture(768, 768, (ctx, w, h) => drawLogoOnCanvas(ctx, w, h, logoCanvas, { style: logoStyle, renderMode: logoRenderMode, label: logoLabel }));
      for (let i = 0; i < 2; i++) {
        const isFront = i === 1;
        const disc = addGlassPane(root, 0.74, 0.74, 0.37, isFront ? ink : null, 12 + i * 5, isFront ? 0.38 : 0.12, palette, preserveColor);
        disc.position.set((i - 0.5) * 0.06, 0, (i - 0.5) * 0.11);
        disc.rotation.set(0.09, -0.2, 0.05);
        animators.push((t) => {
          disc.position.y = 0.02 * sin(t * 1.05 + i * 1.2);
        });
        if (isFront) addFlare(disc, 0, 0.365, 0.004, 0.34, 1.48);
      }
      for (const ang of [0.49, -0.31]) {
        addOrbit(0.64, 0.17, 0, ang, 0.26, 0.023);
        addOrbit(0.68, 0.195, 0, ang, 0.13, 0.015);
      }
    } else {
      // card-stack (default, identical rhythm to original gift/card stack)
      const ink = makeCanvasTexture(960, 600, (ctx, w, h) => drawLogoOnCanvas(ctx, w, h, logoCanvas, { style: 'card-stack', renderMode: logoRenderMode, label: logoLabel }));
      for (let i = 0; i < 3; i++) {
        const isFront = i === 2;
        const pane = addGlassPane(root, 0.94, 0.586, 0.046, isFront ? ink : null, 10 + i * 4, isFront ? 0.42 : 0.105, palette, preserveColor);
        const offset = i - 1;
        pane.position.set(offset * 0.146, -offset * 0.088, offset * 0.128);
        pane.rotation.set(0.17, -0.32 + 0.038 * offset, 0.2 - 0.032 * offset);
        animators.push((t) => {
          pane.position.y = -0.088 * offset + 0.014 * sin(t * 1.15 + i * 0.9);
        });
        if (isFront) {
          addFlare(pane, -0.351, 0.289, 0.004, 0.38, 1.64);
          addFlare(pane, 0.37, -0.291, 0.004, 0.26, 1.24);
        }
      }
      for (let i = 0; i < 7; i++) addOrbit(0.52 + i * 0.033, 0.167 + i * 0.017, -0.046, 0.14, 0.37 - i * 0.033, 0.013);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          addBeam((t) => [1.7 * (t - 0.5), side * (0.27 * sin(t * 5.2 - 0.81) + 0.046 + 0.011 * i), -0.15], i ? 0.014 : 0.064, i ? 0.43 : 0.8, 4);
        }
      }
    }
  } else if (kind === 'card' || kind === 'gift') {
    const isGift = kind === 'gift';
    const ink = makeCanvasTexture(960, 600, (ctx, w, h) => drawCardInk(ctx, w, h, isGift));
    for (let i = 0; i < 3; i++) {
      const isFront = i === 2;
      const pane = addGlassPane(root, 0.94, 0.586, 0.046, isFront ? ink : null, 10 + i * 4, isFront ? 0.42 : 0.105);
      const offset = i - 1;
      if (isGift) {
        pane.position.set(0.032 * offset, -0.178 * offset, 0.117 * offset);
        pane.rotation.set(-0.88, 0.1, -0.49, 'YXZ');
      } else {
        pane.position.set(offset * 0.146, -offset * 0.088, offset * 0.128);
        pane.rotation.set(0.17, -0.32 + 0.038 * offset, 0.2 - 0.032 * offset);
      }
      animators.push((t) => {
        pane.position.y = (isGift ? -0.178 : -0.088) * offset + 0.014 * sin(t * 1.15 + i * 0.9);
      });
      if (isFront) {
        addFlare(pane, -0.351, 0.289, 0.004, 0.38, 1.64);
        addFlare(pane, 0.37, -0.291, 0.004, 0.26, 1.24);
      }
    }
    for (let i = 0; i < 7; i++) addOrbit(0.52 + i * 0.033, 0.167 + i * 0.017, -0.046, 0.14, 0.37 - i * 0.033, 0.013);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        addBeam((t) => [1.7 * (t - 0.5), side * (0.27 * sin(t * 5.2 - 0.81) + 0.046 + 0.011 * i), -0.15], i ? 0.014 : 0.064, i ? 0.43 : 0.8, 4);
      }
    }
  } else if (kind === 'sim') {
    const chipInk = makeCanvasTexture(512, 512, (ctx) => {
      ctx.lineWidth = 7;
      ctx.stroke(new Path2D('M135 78H290L378 166V428H135Z'));
      ctx.stroke(new Path2D('M184 242H330V368H184Z M236 242V368 M282 242V368 M184 284H236 M184 324H236 M282 284H330 M282 324H330'));
    });
    for (let i = 0; i < 3; i++) {
      const pane = addGlassPane(root, 0.78, 0.78, 0.03, i === 2 ? chipInk : null, 12 + i * 4, 0.15 + i * 0.045);
      pane.rotation.set(-1.12, 0, -0.74, 'YXZ');
      animators.push((t) => {
        pane.position.y = 0.015 + i * 0.146 + 0.018 * sin(t + i * 1.3);
      });
      addFlare(pane, 0.39, 0.36, 0.004, 0.26, 1.6, 24);
    }
    for (let i = 0; i < 11; i++) {
      const tilt = sin(i * 77) * 0.23;
      addBeam((t) => [tilt * t, -0.28 + 0.54 * t, 0.04], 0.018, 0.69, 9);
    }
    for (let i = 0; i < 11; i++) {
      const ang = (i * Math.PI) / 11;
      addBeam((t) => [0.357 * cos(t * Math.PI) * cos(ang), -0.362 + 0.29 * sin(t * Math.PI), 0.357 * cos(t * Math.PI) * sin(ang)], 0.018, 0.86, 5);
      if (i < 6) addOrbit(0.358 * cos(i * 0.235), 0.078 * cos(i * 0.235), -0.362 + 0.29 * sin(i * 0.235), 0, 0.68, 0.022);
      addFlare(root, 0.31 * cos(ang * 12), -0.3 + 0.16 * sin(ang * 12), 0.06, 0.14, 1.6);
    }
    addFlare(root, 0, -0.102, 0.08, 0.76, 1.7);
  } else if (kind === 'crypto') {
    const coins = [
      [ARTIFACT_PALETTES.kyt, -0.285, -0.078, -0.038, 0.32, -0.14],
      [palette, 0.285, -0.078, 0.022, -0.32, 0.19],
      [ARTIFACT_PALETTES.card, 0, 0.199, 0.078, -0.095, 0.055],
    ];
    coins.forEach(([pal, x, y, z, ry, rz], idx) => {
      const ink = makeCanvasTexture(512, 512, (ctx, w, h) => {
        ctx.translate(w / 2, h / 2);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 220, 0, TWO_PI);
        ctx.stroke();
        for (let t = 0; t < 96; t++) {
          ctx.rotate(TWO_PI / 96);
          ctx.fillRect(-1.7, 190, 3.4, t % 4 ? 12 : 20);
        }
        if (idx === 2) {
          ctx.lineWidth = 15;
          ctx.stroke(new Path2D('M-115 -95H115Q148 -95 131 -65L12 134Q0 155 -12 134L-131 -65Q-148 -95 -115 -95Z M0 -95V137'));
        } else if (idx === 1) {
          ctx.font = 'bold 290px Inter, Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 10;
          ctx.strokeText('B', 0, 101);
          for (const bx of [-43, 12]) for (const by of [-141, 94]) ctx.fillRect(bx, by, 21, 45);
        } else {
          ctx.lineWidth = 10;
          ctx.stroke(new Path2D('M-111 -108H111V-74H22V139H-22V-74H-111Z'));
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.ellipse(0, -12, 135, 29, 0, 0, TWO_PI);
          ctx.stroke();
        }
      });
      const coin = addGlassPane(root, 0.477, 0.477, 0.2385, ink, 11 + 4 * idx, 0.42, pal);
      coin.position.set(x, y, z);
      coin.rotation.set(0.13, ry, rz);
      animators.push((t) => {
        coin.position.y = y + 0.018 * sin(t * 1.1 + idx * 1.8);
      });
      addFlare(coin, 0, 0.236, 0.001, 0.26, 1.32, 40, pal);
    });
    for (const ang of [0.49, -0.31]) {
      addOrbit(0.645, 0.168, 0, ang, 0.23, 0.023);
      addOrbit(0.683, 0.194, 0, ang, 0.12, 0.015);
    }
  } else if (kind === 'kyt') {
    const base = addGlassPane(root, 0.88, 0.88, 0.038, null, 6, 0.156);
    base.rotation.set(-1.055, 0, Math.PI / 4, 'YXZ');
    base.position.y = -0.067;
    for (let i = -3; i <= 3; i++) {
      const o = i * 0.127;
      addBeam((t) => [o, 0.86 * (t - 0.5), 0.02], 0.022, 0.9, 9, palette, base);
      addBeam((t) => [0.86 * (t - 0.5), o, 0.02], 0.022, 0.9, 9, palette, base);
    }
    const inst = addMesh(root, quad, DIAMOND_FRAG, 15, {}, palette, 50);
    const mat4 = new THREE.Matrix4();
    let idx = 0;
    const put = (x, y, z, scale, hex) => {
      inst.setMatrixAt(idx, mat4.makeScale(scale, scale, 1).setPosition(x, y, z));
      inst.setColorAt(idx++, hexColor(hex));
    };
    for (let a = -2; a <= 2; a++) {
      for (let b = -2; b <= 2; b++) {
        const x = (a + b) * 0.114;
        const y = 0.056 * (a - b) - 0.062;
        const isAlert = a === 1 && b === 0;
        const z = 0.108 - 0.04 * (a - b);
        const h = 0.19 + 0.097 * (1 + sin(a * 1.39 + b * 1.94)) * 0.5;
        const pal = isAlert ? [0xff1c50, 0xff9b73] : palette;
        addMesh(root, buildRibbonStrip((t) => [x, y + h * (1.58 * t - 0.58), z], 0.027, 1), BEAM_FRAG, 11, { strength: { value: 1.18 } }, pal);
        put(x, y + h, z, isAlert ? 0.24 : 0.167, isAlert ? 0xff3b66 : 0x12ec89);
        put(x, y - h * 0.58, z, 0.112, 0x0adb57);
        if (isAlert) addFlare(root, x, y + h, z, 0.49, 1.35, 42, pal);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  } else if (kind === 'api') {
    const ink = makeCanvasTexture(512, 512, (ctx) => {
      ctx.font = 'bold 182px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 6;
      ctx.strokeText('API', 256, 317);
      for (const s of [-1, 1]) ctx.fillRect(162, 256 + s * 153, 188, 6);
    });
    const chip = addGlassPane(root, 0.61, 0.61, 0.071, ink, 20, 0.35);
    chip.position.set(0, 0.043, 0.09);
    chip.rotation.set(0.096, -0.31, 0.13);
    animators.push((t) => {
      chip.position.y = 0.043 + 0.015 * sin(t * 1.2);
    });
    for (const s of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        const len = 0.55 + 0.053 * (i % 2);
        addBeam((t) => [s * (0.22 + t * (len - 0.22)), i * 0.137 + 0.049 * sin(5 * t), 0.01], 0.046, 0.99, 13);
        addFlare(root, s * len, i * 0.137 - 0.045, 0.015, 0.19, 1.9);
      }
    }
  }

  return {
    group: root,
    animate(t) {
      for (const fn of animators) fn(t);
    },
    dispose() {
      const disposed = new Set();
      root.traverse((obj) => {
        if (obj.isMesh || obj.isPoints || obj.isInstancedMesh) {
          if (obj.geometry && !disposed.has(obj.geometry)) {
            obj.geometry.dispose();
            disposed.add(obj.geometry);
          }
          const mat = obj.material;
          if (mat && !disposed.has(mat)) {
            const inkTex = mat.uniforms?.ink?.value;
            if (inkTex && !disposed.has(inkTex)) {
              inkTex.dispose();
              disposed.add(inkTex);
            }
            mat.dispose();
            disposed.add(mat);
          }
        }
      });
    },
  };
}

export function createCenterArtifacts(scene) {
  const timeU = { value: 0 };
  const nightU = { value: 1 };
  const alphaU = { value: 0 };
  const pxU = { value: 1 };

  const nebulaUniforms = { time: timeU, night: nightU, alpha: alphaU, px: pxU };
  const makeNebulaQuad = (frag, order) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: nebulaUniforms,
      vertexShader: NEBULA_VERT,
      fragmentShader: frag,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    m.renderOrder = order;
    return m;
  };

  const nebulaGroup = new THREE.Group();
  const belt = new THREE.Group();
  const disc = makeNebulaQuad(NEBULA_DISC_FRAG, -3);
  const stars = createNebulaStars(nebulaUniforms);
  const core = makeNebulaQuad(NEBULA_FLARE_FRAG, -1);
  belt.add(disc, stars);
  nebulaGroup.add(belt, core);
  scene.add(nebulaGroup);

  const root = new THREE.Group();
  scene.add(root);

  let currentObj = null;
  let currentKey = '';
  let state = {
    kind: 'none',
    logoSrc: './sample-logo.svg',
    logoStyle: 'card-stack',
    logoRenderMode: 'neon-mask',
    logoLabel: '',
    customPalette: null,
  };
  let loadedLogoSrc = '';
  let trimmedLogoCanvas = null;
  let loadSeq = 0;

  function rebuild() {
    const palKey = state.customPalette ? state.customPalette.join(',') : 'default';
    const nextKey = `${state.kind}|${state.logoStyle}|${state.logoRenderMode}|${state.logoLabel}|${palKey}|${loadedLogoSrc}`;
    if (nextKey === currentKey) return;
    currentKey = nextKey;

    if (currentObj) {
      root.remove(currentObj.group);
      currentObj.dispose();
      currentObj = null;
    }

    if (state.kind && state.kind !== 'none' && ARTIFACT_PALETTES[state.kind]) {
      currentObj = buildArtifactGroup(state.kind, timeU, nightU, alphaU, {
        customPalette: state.customPalette,
        logoCanvas: trimmedLogoCanvas,
        logoStyle: state.logoStyle,
        logoRenderMode: state.logoRenderMode,
        logoLabel: state.logoLabel,
      });
      root.add(currentObj.group);
    }
  }

  function ensureLogoLoaded(src) {
    if (!src || src === loadedLogoSrc) return;
    const seq = ++loadSeq;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (seq !== loadSeq) return;
      trimmedLogoCanvas = autoTrimImageToCanvas(img);
      loadedLogoSrc = src;
      rebuild();
    };
    img.onerror = () => {
      if (seq !== loadSeq) return;
      trimmedLogoCanvas = null;
      loadedLogoSrc = '';
    };
    img.src = src;
  }

  function setOptions(opts = {}) {
    const nextKind = opts.kind !== undefined
      ? (opts.kind && ARTIFACT_PALETTES[opts.kind] ? opts.kind : 'none')
      : state.kind;

    state = {
      ...state,
      ...opts,
      kind: nextKind,
    };

    if (state.kind === 'logo' && state.logoSrc) {
      ensureLogoLoaded(state.logoSrc);
    }
    rebuild();
  }

  function setKind(kind) {
    setOptions({ kind });
  }

  return {
    setKind,
    setOptions,
    frame(camera, { time, night, alpha, pointer, showNebula, viewportW, viewportH, px, yOffset = -0.18, scale = 1.0 }) {
      timeU.value = time;
      nightU.value = night ? 1 : 0;
      alphaU.value = alpha * (night ? 0.68 : 0.56);
      pxU.value = px;

      const worldScale = Math.min(viewportW, viewportH) * (2.6 / Math.max(1, viewportH)) * scale;

      nebulaGroup.visible = Boolean(showNebula && alpha > 0.01);
      if (nebulaGroup.visible) {
        const ns = worldScale * 1.15;
        nebulaGroup.quaternion.copy(camera.quaternion);
        nebulaGroup.position.set(0, yOffset - 0.12, 0.25);
        belt.scale.set(ns, ns, ns * 0.16);
        belt.rotation.set(-1.31, 0, -0.115 - 0.12 * time, 'ZXY');
        core.scale.setScalar(ns * 0.35);
      }

      root.visible = Boolean(currentObj && alpha > 0.01);
      if (root.visible && currentObj) {
        root.position.set(0, yOffset + 0.04 * sin(time * 0.92), 0.72);
        root.rotation.set(
          -0.045 + 0.052 * sin(0.78 * time) + pointer.y * 0.14,
          0.12 * sin(0.6 * time) + pointer.x * 0.21,
          0.036 * cos(0.53 * time)
        );
        root.scale.setScalar(worldScale * 0.92);
        currentObj.animate(time);
      }
    },
    dispose() {
      loadSeq++;
      if (currentObj) {
        root.remove(currentObj.group);
        currentObj.dispose();
        currentObj = null;
      }
      disc.geometry.dispose();
      disc.material.dispose();
      core.geometry.dispose();
      core.material.dispose();
      stars.geometry.dispose();
      stars.material.dispose();
      scene.remove(nebulaGroup, root);
    },
  };
}
