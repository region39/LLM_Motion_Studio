import * as THREE from 'three';

const FULLSCREEN_VERT = /* glsl */ `
  varying vec2 sampleAt;
  void main() {
    sampleAt = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const POST_FRAG = /* glsl */ `
  varying vec2 sampleAt;
  uniform sampler2D field;
  uniform float night, passage, reading, compact, moment, ratio, pass, progress, hand, localPulse;
  uniform float bloomIntensity, vignetteStrength;

  vec3 at(vec2 uv, float n) {
    return textureLod(field, uv, n).rgb;
  }

  float noise(vec2 p) {
    return fract(52.982 * fract(dot(p, vec2(0.06711, 0.00584))));
  }

  void main() {
    vec2 uv = sampleAt;
    vec2 p = uv - 0.5;
    vec2 sampleUv = uv;

    // Refract existing mip chain during chapter passages (no extra pass needed).
    if (passage > 0.001) {
      float r = length(p);
      if (pass < 0.5) {
        sampleUv += vec2(-p.y, p.x) * hand * 0.23 * passage * (1.0 - r);
      } else if (pass < 1.5) {
        sampleUv -= p * passage * 0.09;
      } else if (pass < 2.5) {
        sampleUv.x += hand * 0.033 * passage * cos(progress * 5.0 + p.y * 4.0);
      } else if (pass < 3.5) {
        sampleUv.y += 0.035 * passage * sin(7.0 * p.x + progress * 6.0 + p.y * 3.0);
      } else if (pass < 4.5) {
        sampleUv += vec2(1.0, hand * 0.62) * passage * 0.017 * cos(p.x * 14.0 + hand * p.y * 9.0 - progress * 6.0);
      } else if (pass < 5.5) {
        sampleUv.y += hand * 0.044 * passage * cos(12.0 * p.x + progress * 3.0);
      } else if (pass < 6.5) {
        sampleUv.x += hand * 0.032 * passage * (0.4 - p.y * p.y);
      } else {
        sampleUv.y += passage * 0.024 * sin(10.0 * p.x + progress * 8.0);
      }
      vec2 weight = 1.0 - smoothstep(vec2(0.39), vec2(0.5), abs(p));
      sampleUv = clamp(mix(uv, sampleUv, weight), 0.001, 0.999);
    }

    vec3 raw = at(sampleUv, 0.0);
    vec3 small = at(sampleUv, 2.4);
    vec3 mid = at(sampleUv, 4.4);
    vec3 wide = at(sampleUv, 6.1);
    vec3 light = raw * 1.32 + (small * 0.67 + mid * 0.8 + wide * 0.78) * bloomIntensity;

    float radius = length(p * vec2(min(ratio, 1.6), 1.0));
    float rim = 1.0 - smoothstep(0.24, 0.91, radius);
    float horizon = 0.5 + 0.5 * sin(4.0 * p.x + moment * 0.18 + 7.0 * p.y);
    float peak = max(max(light.b, light.r), light.g);

    vec3 bg, final;
    if (night > 0.5) {
      bg = vec3(0.003, 0.009, 0.032) + vec3(0.006, 0.014, 0.032) * rim * (1.0 + horizon);
      vec3 hot = 1.0 - exp(-light * 1.2);
      final = min(vec3(1.0), bg + hot + 0.35 * smoothstep(1.73, 3.95, peak));
    } else {
      bg = vec3(0.985, 0.992, 1.0) - vec3(0.044, 0.026, 0.009) * rim * horizon;
      vec3 dye = vec3(peak) - light * 0.884;
      final = bg * exp(-dye * 1.38);
      final += 0.19 * smoothstep(1.95, 4.3, peak);
    }

    // Soft readability mask behind centered titles and prose zones.
    float center = length((p - vec2(0.0, 0.164)) * vec2(1.1, 3.14));
    float cap = length((p + vec2(0.0, 0.103)) * vec2(1.24, 2.67));
    float cut = max(1.0 - smoothstep(0.22, 0.6, center), 1.0 - smoothstep(0.36, 0.63, cap)) * 0.84 * (1.0 - passage);
    vec2 landing = vec2(p.x, p.y - 0.102);
    float halo = length(landing * vec2(mix(2.1, 1.73, compact), 2.54));
    float body = length((landing + vec2(0.0, 0.129)) * vec2(mix(1.86, 1.5, compact), 3.14));
    float shade = max(0.85 * (1.0 - smoothstep(0.42, 1.14, halo)), 0.94 * (1.0 - smoothstep(0.52, 1.11, body)));
    shade *= 1.0 - passage * 0.84;
    shade *= 1.0 - localPulse * 0.43;

    float lower = 1.0 - smoothstep(0.052, 0.232, uv.y);
    float upper = smoothstep(0.785, 0.982, uv.y);
    float dock = 1.0 - smoothstep(0.08, 0.247, abs(p.y + 0.228));
    float fade = max(mix(cut, shade, reading), dock * 0.76 * (1.0 - passage));
    float edgeFade = max(upper * 0.95, lower * 0.94);
    final = mix(final, bg, max(fade, edgeFade) * vignetteStrength);

    final += (noise(gl_FragCoord.xy) - 0.5) * 0.022;
    gl_FragColor = vec4(final, 1.0);
  }
`;

export function createPostProcessor(renderer, sharedUniforms) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: true,
  });

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    pass: sharedUniforms.pass,
    progress: sharedUniforms.progress,
    hand: sharedUniforms.hand,
    localPulse: sharedUniforms.localPulse,
    field: { value: target.texture },
    night: { value: 1 },
    passage: { value: 0 },
    reading: { value: 0 },
    compact: { value: 0 },
    moment: { value: 0 },
    ratio: { value: 1 },
    bloomIntensity: { value: 1.0 },
    vignetteStrength: { value: 0.75 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: POST_FRAG,
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  scene.add(quad);

  return {
    prepare(bgScene, bgCamera) {
      if (typeof renderer.compileAsync !== 'function') return Promise.resolve();
      renderer.setRenderTarget(target);
      const p1 = renderer.compileAsync(bgScene, bgCamera);
      renderer.setRenderTarget(null);
      return Promise.all([p1, renderer.compileAsync(scene, camera)]);
    },
    resize(width, height) {
      target.setSize(Math.max(1, width), Math.max(1, height));
      uniforms.ratio.value = width / Math.max(1, height);
    },
    compose(bgScene, bgCamera, { night, moment, passage, reading, compact, bloomIntensity = 1.0, vignetteStrength = 0.75 }) {
      uniforms.night.value = night ? 1 : 0;
      uniforms.moment.value = moment;
      uniforms.passage.value = passage;
      uniforms.reading.value = reading;
      uniforms.compact.value = compact ? 1 : 0;
      uniforms.bloomIntensity.value = bloomIntensity;
      uniforms.vignetteStrength.value = vignetteStrength;

      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(bgScene, bgCamera);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    dispose() {
      target.dispose();
      material.dispose();
      quad.geometry.dispose();
    },
  };
}
