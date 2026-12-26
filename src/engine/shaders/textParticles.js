import * as THREE from 'three';
import { GLSL_MATH, GLSL_TONES } from './common.js';
import { THROUGH_GLSL } from './background.js';
import { TITLE_PARTICLE_COUNT } from './typography.js';

const PARTICLE_MORPH_VERT = /* glsl */ `
  ${GLSL_MATH}
  ${GLSL_TONES}
  uniform float useCustomTitleColor;
  uniform vec3 customTitleColor;
  uniform float aspect;
  ${THROUGH_GLSL}
  uniform float time, section, night, density, amount, spread, style, direction, angle, crystal, pitch, sweep, rise;
  uniform vec2 spanA, spanB;
  uniform vec3 start, finish;
  attribute vec3 target;
  attribute vec3 randoms;
  varying vec4 tint;
  varying float flare;

  vec3 glyph(vec3 anchor, vec2 span, vec2 uv) {
    return (modelViewMatrix * vec4(anchor, 1.0)).xyz + vec3(uv * span, 0.0);
  }

  vec3 weave(vec3 a, vec3 b, float u, float v, float seed, out float lift) {
    float lane = floor(6.0 * v);
    float trail = direction > 0.0 ? u : 1.0 - u;
    float delay = 0.16 * trail + 0.056 * seed;
    if (style > 0.5 && style < 1.5) delay = 0.14 * v + 0.061 * wave(floor(u * 37.0) + angle);
    if (style > 1.5 && style < 2.5) delay = 0.18 * abs(u - 0.5) + 0.11 * mod(lane, 2.0);
    if (style > 2.5) delay = 0.2 * wave(6.28 * u + angle);

    float depart = smoothstep(0.008 + delay, 0.3 + delay, progress);
    float arrive = smoothstep(0.442 + delay, 0.779 + delay, progress);
    lift = depart * (1.0 - arrive);

    float x = 2.0 * u - 1.0;
    float ph = angle + direction * progress * 4.4 * pitch;
    float phi = x * 4.4 * pitch + ph;
    float w = min(aspect, 1.46) * sweep;
    vec3 bend;

    if (style < 0.5) {
      // 0: Wind ink sheets
      float fold = phi + lane * 0.31;
      bend = vec3(x * 1.51 * w, 0.34 * sin(fold) + 0.12 * cos(2.0 * phi) + 0.052 * (lane - 3.0), 0.64 * cos(fold));
    } else if (style < 1.5) {
      // 1: Vertical equalizer cascade
      float drop = fract(v * 5.0 + seed * 0.06) + direction * (progress - 0.5) * 0.42;
      float count = floor(32.0 * pitch);
      float edge = cos(floor(u * count) * 0.85 + ph);
      bend = vec3(
        ((floor(u * count) + 0.5) * 2.0 / count - 1.0) * 1.46 * w + 0.04 * w * sin(ph + drop),
        (drop - 0.56) * 0.92 + 0.16 * edge + 0.15 * sin(ph + x * 3.0),
        0.48 * edge + 0.42 * drop
      );
    } else if (style < 2.5) {
      // 2: Dual braided strands
      float twist = phi + 3.141593 * mod(lane, 2.0) + 0.37 * (v - 0.5) + 0.067 * lane;
      bend = vec3(x * 1.49 * w, 0.39 * sin(twist), 0.91 * cos(twist));
    } else {
      // 3: Oblique orbital ring
      float arc = 6.2831853 * u + ph + lane * 0.093;
      float r = 0.79 + 0.068 * lane + 0.068 * cos(arc * 3.0 + angle);
      bend = vec3(w * r * 1.23 * cos(arc), r * 0.33 * sin(arc) + 0.27 * cos(arc + ph), 1.06 * sin(arc));
    }

    float spray = seed * seed * seed * seed;
    float scatter = (style > 0.5 && style < 1.5) ? 0.004 + 0.065 * spray : 0.011 + 0.124 * spray;
    bend.y *= rise;
    bend.xy += vec2(0.0, 0.36) + scatter * vec2(cos(24.0 * v), sin(53.0 * v));
    bend.z += -4.5 + 0.43 * (seed - 0.5);
    bend.xy *= (0.145 - 0.19 * bend.z) * (2.41421356 / projectionMatrix[1][1]);
    return mix(mix(a, bend, depart), b, arrive);
  }

  void main() {
    float u = position.z, v = randoms.x, seed = randoms.y, energy = randoms.z;
    vec3 p = glyph(start, spanA, position.xy);
    float lift = 0.0;

    if (style >= 0.0) {
      p = weave(p, glyph(finish, spanB, target.xy), u, v, seed, lift);
    } else if (spread > 0.0) {
      vec3 f = through(u * TAU, v * 2.0 - 1.0, floor(seed * 5.0) - 2.0);
      float lag = 0.245 * seed + 0.17 * (0.5 + 0.5 * hand * (2.0 * u - 1.0));
      lift = smoothstep(lag, 0.58 + lag, spread);
      p = lift >= 1.0 ? f : mix(p, f, lift);
    }

    float drift = smoothstep(0.972, 1.0, v) * (1.0 - lift);
    if (drift > 0.0) {
      float spin = time * (0.48 + seed) + u * 41.0 + energy * 12.0;
      p += drift * vec3(0.126 * cos(spin), 0.117 * sin(spin), 0.14 * cos(spin + v * 2.0));
    }

    float sparkle = wave(energy * 61.0 + time * (1.4 + seed * 2.7) + lift * 6.0);
    float core = sparkle * sparkle;
    core *= core;
    flare = smoothstep(0.981, 1.0, energy) * core;

    float depth = clamp(4.5 / max(0.1, -p.z), 0.58, 2.05);
    float band = u * 4.6 + v * 2.4 + seed * 2.0 + time * 0.47 + lift * 3.0;
    vec3 colour = tones(lift >= 0.54 ? destination : section, band);
    if (spread > 0.0 && lift > 0.0 && lift < 0.54) {
      colour = mix(colour, tones(destination, band), smoothstep(0.0, 0.54, lift));
    }
    if (useCustomTitleColor > 0.5 && crystal < 0.5) {
      colour = mix(colour, customTitleColor, 0.85);
    }

    float fire = 0.074 + 0.39 * energy + 0.53 * core;
    vec3 moon = mix(colour * (0.49 + 0.33 * v), vec3(1.0), fire);
    vec3 sun = mix(vec3(0.011, 0.04, 0.136), colour * 0.83, fire * (0.63 + 0.35 * lift));
    float alpha = amount * (0.31 + 0.39 * energy + 0.30 * core) * (1.0 - 0.64 * drift);
    float pointScale = 1.0;

    if (crystal > 0.5 && night > 0.5) {
      float settled = 1.0 - smoothstep(0.0, 0.46, lift);
      float glint = smoothstep(0.48, 0.92, fire + 0.12 * v);
      vec3 spark = mix(vec3(1.0, 0.43, 0.024), vec3(1.0, 0.995, 0.86), glint);
      moon = mix(moon, spark, settled);
      alpha *= mix(1.0, 0.18 + 1.02 * glint, settled);
      pointScale = mix(1.0, 0.67 + 0.18 * glint, settled);
    } else if (crystal > 0.5 && night < 0.5) {
      float settled = 1.0 - smoothstep(0.0, 0.46, lift);
      float shineC = smoothstep(0.42, 0.91, fire + 0.13 * v);
      vec3 chip = mix(vec3(0.33, 0.055, 0.008), vec3(1.0, 0.53, 0.03), shineC);
      chip = mix(chip, vec3(1.0, 0.976, 0.79), smoothstep(0.69, 0.95, fire));
      sun = mix(sun, chip, settled);
      alpha *= mix(1.0, 0.41 + 0.94 * shineC, settled);
    }

    tint = vec4(mix(sun, moon, night), alpha);
    gl_Position = projectionMatrix * vec4(p, 1.0);
    gl_PointSize = clamp((1.23 + 1.47 * energy + 0.86 * core + 6.0 * flare + 0.71 * lift) * density * depth * pointScale, 1.25, 13.0);
  }
`;

const PARTICLE_MORPH_FRAG = /* glsl */ `
  varying vec4 tint;
  varying float flare;

  void main() {
    vec2 d = gl_PointCoord * 2.0 - 1.0;
    float r = dot(d, d);
    float light = exp(-3.9 * r) + 0.09 * exp(-1.8 * r);
    if (flare > 0.05) light += flare * exp(-26.0 * abs(d.x * d.y) - 2.0 * r);
    gl_FragColor = vec4(tint.rgb, tint.a * light * (1.0 - smoothstep(0.62, 1.0, r)));
  }
`;

export function createParticleMorph(scene, sharedUniforms) {
  const geometry = new THREE.BufferGeometry();
  const makeAttr = () => new THREE.BufferAttribute(new Float32Array(TITLE_PARTICLE_COUNT * 3), 3);

  const randoms = makeAttr();
  for (let i = 0; i < randoms.array.length; i++) randoms.array[i] = Math.random();
  geometry.setAttribute('randoms', randoms);

  const bindDynamic = (name) => {
    const attr = makeAttr().setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attr);
    let lastRef = null;
    return (arr) => {
      if (lastRef !== arr && arr) {
        lastRef = arr;
        attr.array.set(arr);
        attr.needsUpdate = true;
      }
    };
  };

  const setSource = bindDynamic('position');
  const setTarget = bindDynamic('target');

  const uniforms = {
    ...sharedUniforms,
    night: { value: 1 },
    crystal: { value: 0 },
    density: { value: 1.5 },
    amount: { value: 0 },
    spread: { value: 0 },
    style: { value: -1 },
    direction: { value: 1 },
    angle: { value: 0 },
    sweep: { value: 1 },
    rise: { value: 1 },
    pitch: { value: 1 },
    start: { value: new THREE.Vector3() },
    finish: { value: new THREE.Vector3() },
    spanA: { value: new THREE.Vector2(1, 1) },
    spanB: { value: new THREE.Vector2(1, 1) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: PARTICLE_MORPH_VERT,
    fragmentShader: PARTICLE_MORPH_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 3;
  points.visible = false;
  scene.add(points);

  return {
    draw(titleA, titleB, { style = -1, direction = 1, phase = 0, sweep = 1, rise = 1, pitch = 1, spread = 0, amount = 0, night = true, density = 1.5, crystal = false }) {
      points.visible = amount > 0.001;
      if (!points.visible) return;
      setSource(titleA.seeds);
      if (style >= 0 && titleB) setTarget(titleB.seeds);
      uniforms.start.value.copy(titleA.group.position);
      uniforms.finish.value.copy((titleB || titleA).group.position);
      uniforms.spanA.value.copy(titleA.measure);
      uniforms.spanB.value.copy((titleB || titleA).measure);
      uniforms.style.value = style;
      uniforms.direction.value = direction;
      uniforms.angle.value = phase;
      uniforms.sweep.value = sweep;
      uniforms.rise.value = rise;
      uniforms.pitch.value = pitch;
      uniforms.spread.value = spread;
      uniforms.amount.value = amount;
      uniforms.night.value = night ? 1 : 0;
      uniforms.density.value = density;
      uniforms.crystal.value = crystal ? 1 : 0;
    },
    hide() {
      points.visible = false;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      scene.remove(points);
    },
  };
}
