import * as THREE from 'three';
import { GLSL_MATH, GLSL_TONES } from './common.js';

const MAX_PROSE_PARTICLES = 7800;

const SHED_VERT = /* glsl */ `
  uniform float departure, hand, phase, px, destination;
  ${GLSL_MATH}
  ${GLSL_TONES}
  varying vec3 glow;

  void main() {
    float seed = fract(sin(dot(position.xy, vec2(15.123, 64.975))) * 1523.43);
    float t = smoothstep(0.012 + 0.09 * seed, 0.54, departure);
    float k = fract(seed * 11.935);
    float a = seed * 6.283185 + phase + hand * t * (0.36 + 4.0 * k);
    vec3 p = position;
    p.xy += vec2(cos(a), sin(a)) * t * (0.13 + 1.63 * k);
    p.y += t * (0.24 + 1.37 * seed);
    p.z += t * (0.53 + 4.38 * k);
    vec4 eye = modelViewMatrix * vec4(p, 1.0);
    float fade = smoothstep(0.025, 0.14, departure) * (1.0 - smoothstep(0.28, 0.65, departure));
    glow = mix(tones(destination, a), vec3(1.0), seed * 0.37) * fade * (0.32 + 0.85 * k);
    gl_PointSize = clamp((1.35 + 1.35 * k) * px * 5.68 / max(-eye.z, 0.45), 1.2, 9.5);
    gl_Position = projectionMatrix * eye;
  }
`;

const SHED_FRAG = /* glsl */ `
  varying vec3 glow;
  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    float r = dot(c, c);
    gl_FragColor = vec4(glow * (exp(-r * 6.0) + 0.14 * exp(-r * 1.8)), 1.0);
  }
`;

export function createProseShedder(scene, sharedUniforms) {
  const scratchCanvas = document.createElement('canvas');
  const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(new Float32Array(MAX_PROSE_PARTICLES * 3), 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', posAttr);
  geometry.setDrawRange(0, 0);

  const departure = { value: 0 };
  const uniforms = {
    ...sharedUniforms,
    departure,
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SHED_VERT,
    fragmentShader: SHED_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.visible = false;
  scene.add(points);

  const range = document.createRange();
  const tmpVec = new THREE.Vector3();

  function capture(containerEl, camera, viewportW, viewportH) {
    geometry.setDrawRange(0, 0);
    if (!containerEl || !ctx || !viewportW || !viewportH) return 0;

    const rect = containerEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return 0;

    const scale = Math.min(1, 880 / rect.width, 400 / rect.height);
    const cw = Math.max(1, Math.ceil(rect.width * scale));
    const ch = Math.max(1, Math.ceil(rect.height * scale));
    scratchCanvas.width = cw;
    scratchCanvas.height = ch;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.scale(scale, scale);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';

    const walker = document.createTreeWalker(containerEl, NodeFilter.SHOW_TEXT);
    let node;
    let wordBudget = 160;

    while (wordBudget > 0 && (node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || !node.textContent || !node.textContent.trim()) continue;
      const pRect = parent.getBoundingClientRect();
      if (!pRect.width || pRect.top > rect.bottom || pRect.bottom < rect.top) continue;

      const style = getComputedStyle(parent);
      ctx.direction = style.direction || 'ltr';

      for (const match of node.textContent.matchAll(/\S+/gu)) {
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const wRect = range.getBoundingClientRect();
        if (wRect.top >= rect.bottom || --wordBudget <= 0) break;
        if (wRect.bottom <= rect.top || wRect.width <= 0) continue;

        ctx.font = `${style.fontWeight || '500'} ${Math.max(10, wRect.height * 0.88)}px ${style.fontFamily || 'Inter, sans-serif'}`;
        const x = (style.direction === 'rtl' ? wRect.right : wRect.left) - rect.left;
        const y = wRect.top + wRect.height * 0.5 - rect.top;
        ctx.fillText(match[0], x, y, wRect.width + 2);
      }
    }
    ctx.restore();

    const data = ctx.getImageData(0, 0, cw, ch).data;
    const m00 = camera.projectionMatrix.elements[0];
    const m11 = camera.projectionMatrix.elements[5];
    const depth = 5.68;
    let count = 0;

    for (let y = 0; y < ch && count < MAX_PROSE_PARTICLES; y += 2) {
      for (let x = y % 3; x < cw && count < MAX_PROSE_PARTICLES; x += 2) {
        if (data[4 * (y * cw + x) + 3] < 90) continue;
        const ndcX = ((rect.left + x / scale) / viewportW) * 2 - 1;
        const ndcY = 1 - ((rect.top + y / scale) / viewportH) * 2;
        tmpVec.set((ndcX * depth) / m00, (ndcY * depth) / m11, -depth).applyMatrix4(camera.matrixWorld);
        posAttr.setXYZ(count++, tmpVec.x, tmpVec.y, tmpVec.z);
      }
    }

    posAttr.needsUpdate = true;
    geometry.setDrawRange(0, count);
    return count;
  }

  function frame(value) {
    departure.value = value;
    points.visible = value > 0 && value < 0.68 && geometry.drawRange.count > 0;
  }

  return {
    capture,
    frame,
    dispose() {
      geometry.dispose();
      material.dispose();
      scene.remove(points);
    },
  };
}
