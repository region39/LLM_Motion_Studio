// Shared GLSL utilities and palette definitions for LLM_Motion Studio Engine.
// NOTE: All ShaderMaterials leave `glslVersion` unset so Three.js automatically
// upgrades shaders to WebGL2 (#version 300 es) with compatibility shims for
// attribute/varying/texture2D/gl_FragColor alongside textureLod/textureGrad/fwidth/gl_VertexID.

export const GLSL_MATH = /* glsl */ `
  const float TAU = 6.2831853;
  mat2 turn(float a) {
    return mat2(cos(a), sin(a), -sin(a), cos(a));
  }
  float wave(float a) {
    return 0.5 + 0.5 * cos(a);
  }
`;

export const GLSL_TONES = /* glsl */ `
  uniform float useCustomColors;
  uniform vec3 customLow;
  uniform vec3 customHigh;

  vec3 tones(float section, float phase) {
    vec3 low, high;
    if (useCustomColors > 0.5) {
      low = customLow;
      high = customHigh;
    } else if (section < 0.5) {
      low = mix(vec3(0.029, 0.092, 1.0), vec3(0.27, 0.048, 1.0), wave(phase * 0.5 + 0.71));
      high = vec3(0.048, 0.75, 1.0);
    } else if (section < 1.5) {
      low = vec3(0.38, 0.036, 1.0);
      high = vec3(0.99, 0.092, 0.59);
    } else if (section < 2.5) {
      low = vec3(1.0, 0.083, 0.17);
      high = vec3(1.0, 0.53, 0.048);
    } else if (section < 3.5) {
      low = vec3(0.012, 0.65, 0.29);
      high = vec3(0.079, 1.0, 0.81);
    } else if (section < 4.5) {
      low = vec3(0.98, 0.37, 0.044);
      high = vec3(1.0, 0.86, 0.36);
    } else if (section < 5.5) {
      low = vec3(0.95, 0.018, 0.37);
      high = vec3(1.0, 0.12, 0.064);
    } else {
      low = vec3(0.025, 0.96, 0.98);
      high = vec3(0.66, 0.38, 1.0);
    }
    return mix(low, high, smoothstep(0.12, 0.93, wave(phase)));
  }
`;

export const GLSL_SPECTRUM = /* glsl */ `
  vec3 spectrum(float a, float v, float k) {
    float phase = a * 2.0 + seed + time * 0.25 + v * 0.91 + k * 0.53 + variant * 0.46;
    return tones(section, phase);
  }
`;

export const GLSL_PIGMENT = /* glsl */ `
  float shine(float x) {
    float k = wave(x);
    k *= k;
    k *= k;
    return k * k;
  }

  vec3 pigment(float chapter, float dark, float face, float glow) {
    vec3 base, lit, edge;
    if (useCustomColors > 0.5) {
      vec3 mid = mix(customLow, customHigh, 0.52);
      base = mix(customLow * 0.42, mix(customLow, vec3(1.0), 0.22), dark);
      lit = mix(mid * 0.78, mix(customHigh, vec3(1.0), 0.18), dark);
      edge = mix(customHigh, vec3(0.96, 0.99, 1.0), dark * 0.85);
    } else if (chapter < 0.5) {
      base = mix(vec3(0.028, 0.069, 0.47), vec3(0.19, 0.43, 1.0), dark);
      lit = mix(vec3(0.012, 0.36, 1.0), vec3(0.29, 0.91, 1.0), dark);
      edge = mix(vec3(0.015, 0.72, 1.0), vec3(0.96, 1.0, 1.0), dark);
    } else if (chapter < 1.5) {
      base = mix(vec3(0.20, 0.024, 0.54), vec3(0.46, 0.31, 1.0), dark);
      lit = mix(vec3(0.72, 0.018, 0.64), vec3(1.0, 0.37, 0.82), dark);
      edge = mix(vec3(0.90, 0.44, 0.99), vec3(1.0, 0.94, 1.0), dark);
    } else if (chapter < 2.5) {
      base = mix(vec3(0.51, 0.008, 0.128), vec3(0.97, 0.20, 0.31), dark);
      lit = mix(vec3(0.899, 0.202, 0.032), vec3(1.0, 0.61, 0.23), dark);
      edge = mix(vec3(1.0, 0.59, 0.052), vec3(1.0, 0.94, 0.68), dark);
    } else if (chapter < 3.5) {
      base = mix(vec3(0.003, 0.17, 0.27), vec3(0.07, 0.65, 0.73), dark);
      lit = mix(vec3(0.0, 0.54, 0.36), vec3(0.12, 1.0, 0.59), dark);
      edge = mix(vec3(0.05, 0.78, 0.64), vec3(0.89, 1.0, 1.0), dark);
    } else if (chapter < 4.5) {
      base = mix(vec3(0.36, 0.096, 0.019), vec3(1.0, 0.47, 0.12), dark);
      lit = mix(vec3(0.78, 0.31, 0.003), vec3(1.0, 0.81, 0.44), dark);
      edge = mix(vec3(1.0, 0.62, 0.058), vec3(1.0, 0.94, 0.75), dark);
    } else if (chapter < 5.5) {
      base = mix(vec3(0.45, 0.0, 0.173), vec3(0.91, 0.125, 0.42), dark);
      lit = mix(vec3(0.934, 0.015, 0.138), vec3(1.0, 0.42, 0.30), dark);
      edge = mix(vec3(1.0, 0.36, 0.46), vec3(1.0, 0.89, 0.77), dark);
    } else {
      base = mix(vec3(0.156, 0.061, 0.61), vec3(0.55, 0.41, 1.0), dark);
      lit = mix(vec3(0.0, 0.43, 0.67), vec3(0.12, 0.86, 1.0), dark);
      edge = mix(vec3(0.07, 0.77, 1.0), vec3(0.94, 1.0, 1.0), dark);
    }
    return mix(mix(base, lit, clamp(face, 0.0, 1.0)), edge, clamp(glow * (0.67 + 0.29 * dark), 0.0, 1.0));
  }
`;

export function clamp(x, min, max) {
  return Math.max(min, Math.min(max, x));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(x, edge0, edge1) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function hexToLinearRGB(hex) {
  const clean = String(hex || '#000000').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((ch) => ch + ch).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return [
    srgbToLinear(((num >> 16) & 255) / 255),
    srgbToLinear(((num >> 8) & 255) / 255),
    srgbToLinear((num & 255) / 255),
  ];
}
