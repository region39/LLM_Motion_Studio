import * as THREE from 'three';
import { GLSL_MATH, GLSL_TONES, smoothstep } from './common.js';

const RIBBON_TEXT_VERT = /* glsl */ `
  uniform vec3 start, finish;
  uniform vec2 spanA, spanB, grid;
  uniform float progress, travel, phase, side, style, reach, pitch, rise;
  varying vec2 tex, cell;
  varying float blend, light, alpha;

  void main() {
    float i = floor(float(gl_VertexID) / 6.0);
    vec2 tile = vec2(mod(i, grid.x), grid.y - 1.0 - floor(i / grid.x));
    vec2 centre = (tile + 0.5) / grid;
    float t = progress;
    float pulse = sin(t * 3.14159265);
    float seed = fract(sin(dot(tile, vec2(71.93, 41.37)) + phase) * 2549.0);
    tex = uv;
    cell = uv * grid - tile;
    vec3 p = vec3(0.0);
    alpha = 1.0;

    if (style < 0.5) {
      // 0: Accelerating parallel ribbons
      float rank = fract(tile.y * 0.618 + phase);
      float k = smoothstep(0.31 * rank, 0.69 + 0.31 * rank, t);
      float dir = side * (2.0 * mod(tile.y, 2.0) - 1.0);
      blend = step(0.5, k);
      float speed = 1.0 - abs(2.0 * k - 1.0);
      p.xy = (uv - 0.5) * mix(spanA, spanB, blend);
      p.x += dir * (k - blend) * 1.94 * reach * (0.48 + rank);
      p.z = 0.55 * rise * speed * speed;
      p.y += 0.064 * sin(tile.y * pitch + phase) * speed;
      light = speed;
      alpha = 1.0 - smoothstep(0.78, 1.0, speed);
    } else if (style < 1.5) {
      // 1: Rolling vertical slats
      float lag = 0.48 * (side > 0.0 ? centre.x : 1.0 - centre.x);
      float k = smoothstep(lag, lag + 0.52, t);
      float a = k * 3.14159265;
      blend = step(0.5, k);
      vec2 span = mix(spanA, spanB, blend);
      float dx = (uv.x - centre.x) * span.x;
      p.xy = (uv - 0.5) * span;
      p.x += dx * (abs(cos(a)) - 1.0);
      p.z = sin(a) * (side * dx + 0.34 * reach);
      p.y += sin(a) * 0.11 * rise * sin(phase + centre.x * 7.0 * pitch);
      light = sin(a);
    } else if (style < 2.5) {
      // 2: Optical depth with echo projections
      blend = smoothstep(0.35, 0.65, t);
      light = pulse;
      p.xy = (uv - 0.5) * mix(spanA, spanB, blend);
      p.z = sin(t * 6.2831853) * pulse * 1.62 * reach;
      p.x += side * 0.15 * pulse * cos(phase) * rise;
    } else {
      // 3: Mid-air flipping 3D tiles
      float lag = 0.29 * (side > 0.0 ? centre.y : 1.0 - centre.y) + 0.21 * seed;
      float k = smoothstep(lag, lag + 0.5, t);
      float a = k * 3.14159265;
      blend = step(0.5, k);
      vec2 span = mix(spanA, spanB, blend);
      p.xy = (uv - 0.5) * span;
      float dy = (uv.y - centre.y) * span.y;
      p.y += dy * (abs(cos(a)) - 1.0);
      vec2 dir = vec2(cos(seed * 17.0 + phase), sin(seed * 17.0 + phase));
      p.xy += sin(a) * dir * vec2(0.24 * reach, 0.38 * rise);
      p.z = sin(a) * (dy + 0.77 * seed);
      light = sin(a);
    }

    vec3 eye = (modelViewMatrix * vec4(mix(start, finish, travel), 1.0)).xyz;
    eye += p;
    gl_Position = projectionMatrix * vec4(eye, 1.0);
  }
`;

const RIBBON_TEXT_FRAG = /* glsl */ `
  ${GLSL_MATH}
  ${GLSL_TONES}
  uniform float useCustomTitleColor;
  uniform vec3 customTitleColor;
  uniform sampler2D oldInk, newInk;
  uniform float style, night, section, side, phase, time, pitch, progress, opacity;
  varying vec2 tex, cell;
  varying float blend, light, alpha;

  float stamp(vec2 uv) {
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
    return mix(texture2D(oldInk, uv).r, texture2D(newInk, uv).r, blend);
  }

  void main() {
    float fill = smoothstep(0.1, 0.9, stamp(tex));
    vec3 hue = tones(section, tex.x * 3.4 - tex.y + time * 0.31);
    float shimmer = wave(tex.x * 5.0 - tex.y * 1.8 - time * 0.57);
    vec3 day = vec3(0.023, 0.061, 0.151) + hue * (0.08 + 0.14 * shimmer);
    vec3 dusk = mix(vec3(0.74, 0.86, 1.0), vec3(1.0), clamp(tex.y + 0.14, 0.0, 1.0));
    vec3 base = mix(day, dusk, night);
    vec3 edge = mix(hue * 0.63, hue * 0.8 + 0.2, night);
    vec3 colour = mix(base, edge, light);
    if (useCustomTitleColor > 0.5) {
      colour = mix(colour, customTitleColor * (0.65 + 0.45 * shimmer) + vec3(0.16 * light), 0.88);
    }

    if (style > 1.5 && style < 2.5) {
      vec2 axis = vec2(0.014 * side, 0.038 * cos(phase));
      float trace = 0.0;
      for (int i = 1; i <= 4; i++) {
        float z = float(i) * light * pitch;
        vec2 echo = (tex - 0.5) * (1.0 + z * 0.16) + 0.5 + axis * z;
        float rim = abs(stamp(echo) - stamp(echo + vec2(0.003, 0.009)));
        trace += rim * (1.0 - 0.128 * float(i));
      }
      fill = mix(fill, min(1.0, 0.42 * fill + trace), light * light);
    } else if (style > 2.5) {
      vec2 d = min(cell, 1.0 - cell);
      float bevel = 1.0 - smoothstep(0.015, 0.10, min(d.x, d.y));
      colour = mix(colour, mix(base, vec3(1.0), night), bevel * light);
    } else {
      float glint = pow(wave(18.0 * tex.x + phase + progress * side * 10.0), 8.0);
      colour = mix(colour, vec3(1.0), glint * light * 0.53 * night);
    }

    gl_FragColor = vec4(colour, fill * alpha * opacity);
  }
`;

export function createRibbonTransition(scene, sharedUniforms) {
  const grid = new THREE.Vector2(28, 16);
  const plane = new THREE.PlaneGeometry(1, 1, grid.x, grid.y);
  const geometry = plane.toNonIndexed();
  plane.dispose();

  const uniforms = {
    section: sharedUniforms.section,
    useCustomColors: sharedUniforms.useCustomColors,
    customLow: sharedUniforms.customLow,
    customHigh: sharedUniforms.customHigh,
    useCustomTitleColor: sharedUniforms.useCustomTitleColor,
    customTitleColor: sharedUniforms.customTitleColor,
    time: sharedUniforms.time,
    progress: sharedUniforms.progress,
    grid: { value: grid },
    oldInk: { value: null },
    newInk: { value: null },
    spanA: { value: new THREE.Vector2(1, 1) },
    spanB: { value: new THREE.Vector2(1, 1) },
    start: { value: new THREE.Vector3() },
    finish: { value: new THREE.Vector3() },
    night: { value: 1 },
    style: { value: 0 },
    opacity: { value: 0 },
    travel: { value: 0 },
    side: { value: 1 },
    phase: { value: 0 },
    pitch: { value: 1 },
    reach: { value: 1 },
    rise: { value: 1 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: RIBBON_TEXT_VERT,
    fragmentShader: RIBBON_TEXT_FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  scene.add(mesh);

  return {
    draw(titleA, titleB, { style = 0, direction = 1, phase = 0, pitch = 1, sweep = 1, rise = 1, travel = 0, night = true }) {
      const p = sharedUniforms.progress.value;
      const fadeOutOld = 1 - smoothstep(p, 0, 0.145);
      const fadeInNew = smoothstep(p, 0.855, 1);

      titleA.attenuate(fadeOutOld);
      titleB.attenuate(fadeInNew);

      mesh.visible = true;
      uniforms.opacity.value = Math.max(0.0, 1 - fadeOutOld - fadeInNew);
      uniforms.oldInk.value = titleA.map;
      uniforms.newInk.value = titleB.map;
      uniforms.start.value.copy(titleA.group.position);
      uniforms.finish.value.copy(titleB.group.position);
      uniforms.spanA.value.copy(titleA.measure);
      uniforms.spanB.value.copy(titleB.measure);
      uniforms.night.value = night ? 1 : 0;
      uniforms.travel.value = travel;
      uniforms.style.value = style;
      uniforms.side.value = direction;
      uniforms.phase.value = phase;
      uniforms.pitch.value = pitch;
      uniforms.reach.value = sweep;
      uniforms.rise.value = rise;
    },
    hide() {
      mesh.visible = false;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      scene.remove(mesh);
    },
  };
}
