import * as THREE from 'three';
import { GLSL_MATH, GLSL_TONES, GLSL_SPECTRUM } from './common.js';

const FLOW_GLSL = /* glsl */ `
  uniform float time, section, seed, variant, aspect, activity;
  ${GLSL_MATH}
  ${GLSL_TONES}
  ${GLSL_SPECTRUM}

  vec3 flow(float u, float v, float k) {
    float a = u * TAU;
    float t = time * 0.29 + seed;
    float b = k * 0.42;
    float p = v + 0.15 * sin(t * 1.2 + 3.0 * a + 0.24 * v);
    float width = clamp(aspect * 0.8, 0.61, 1.38);
    vec3 r;
    if (section < 0.5) {
      // 0: Double caustic
      float phase = a * 3.0 + t * 0.79 + b + variant;
      float twist = a * 2.0 - t * 0.61 + b * 0.74;
      float l = 0.38 + 0.15 * sin(twist + a) + 0.08 * cos(phase);
      float f = p * l;
      float radius = 1.13 + 0.15 * sin(phase + 0.94 * p) + f * cos(twist + p * 0.8) + 0.06 * k;
      r = vec3(
        radius * cos(a) * 1.16,
        (radius * 0.64 + 0.10 * sin(a * 2.0 + t) + 0.07 * p) * sin(a),
        0.39 * sin(2.0 * a + t * 0.51) + f * sin(twist + p * 0.8) + 0.095 * k + 0.12 * cos(phase)
      );
      r.xy = turn(0.26 + 0.18 * sin(t * 0.53)) * r.xy;
      r.x *= width;
    } else if (section < 1.5) {
      // 1: Spectral glass shutters
      float s = p * 0.98 + b * 0.48;
      vec2 rect = vec2(cos(a), sin(a));
      vec2 fourth = rect * rect;
      fourth *= fourth;
      rect *= inversesqrt(sqrt(sqrt(max(1e-6, dot(fourth, fourth)))));
      rect *= vec2(1.05, 0.67) * (0.96 + 0.06 * cos(t + 3.0 * s));
      rect = turn((0.68 + variant * 0.13) * s + 0.4 * sin(t * 0.94 + s * 0.93)) * rect;
      r = vec3(rect + vec2(0.46 * s, 0.14 * sin(2.0 * s + t)), s * 1.05 - 0.39);
      r.x *= width;
      r.xz = turn(0.24 + 0.28 * cos(t * 0.73)) * r.xz;
    } else if (section < 2.5) {
      // 2: Pleated metallic rosette
      float fold = (5.0 + floor(variant + 0.5)) * a + 0.78 * v - t + b;
      float rad = 0.86 + 0.245 * cos(fold) + 0.24 * p + 0.054 * k;
      r = vec3(rad * cos(a), rad * sin(a), 0.46 * sin(fold) + 0.24 * cos(a * 3.0 + t) + 0.077 * k);
      r.xy = turn(t * 0.39 + v * 0.29) * r.xy;
      r.xz = turn(0.48 * sin(0.51 * t) + 0.28) * r.xz;
      r.x *= width * 1.22;
    } else if (section < 3.5) {
      // 3: Spherical horizon
      float latitude = v * 1.48;
      float phase = t * 0.63 + b * 0.37 + a;
      float ridge = 0.045 * sin(5.0 * a + t + latitude * 7.0) * cos(6.0 * latitude - 0.7 * t);
      float rad = 0.89 + 0.048 * k + ridge + 0.07 * sin(2.0 * a + t);
      r = vec3(cos(latitude) * cos(phase), sin(latitude), cos(latitude) * sin(phase)) * rad;
      r.yz = turn(0.38 * sin(0.61 * t) + 0.06 * k + variant * 0.14) * r.yz;
      r.xy = turn(0.41 + 0.17 * cos(t)) * r.xy;
      r *= min(1.0, width * 1.16);
    } else if (section < 4.5) {
      // 4: Linked 2:3 flux tubes
      float f = 3.0 * a + 0.43 * t + b * 0.41;
      float q = 0.755 + (0.325 + 0.046 * variant) * cos(f) + p * 0.154 + 0.038 * k;
      r = vec3(q * cos(2.0 * a), q * sin(2.0 * a), 0.39 * sin(f) + 0.17 * v * sin(5.0 * a + t));
      r.yz = turn(0.68 * sin(t * 0.6 + 0.4)) * r.yz;
      r.xy = turn(-0.28 * t) * r.xy;
      r.x *= width * 1.21;
    } else if (section < 5.5) {
      // 5: Digital fault line
      float d = (u - 0.5) * 4.6;
      float s = 0.78 + v * 0.35 + 0.19 * k + 0.22 * cos(2.0 * d + t + v);
      r = vec3(d, s * sign(k + 0.05) + 0.14 * cos(5.0 * d + t), 0.58 * sin(3.0 * d + v - t) + 0.1 * k);
      r.xy = turn(0.66 + 0.26 * sin(0.54 * t) + 0.13 * variant) * r.xy;
      r.x *= width;
    } else {
      // 6: Two interfering waves
      float d = (u - 0.5) * 4.93;
      float f = (1.97 + 0.19 * variant) * d + t + 0.94 * p + b;
      r = vec3(d, 0.31 * sin(f) + 0.31 * p + 0.28 * k + 0.16 * cos(f * 1.7 + d), 0.7 * cos(f) + 0.15 * k);
      r.yz = turn(0.32 + 0.1 * sin(t)) * r.yz;
      r.xy = turn(-0.16 + 0.28 * cos(t * 0.63)) * r.xy;
      r.x *= max(0.81, width);
    }
    r.z += 0.075 * sin(6.0 * a + 0.51 * t + v * 3.0 + b) * activity;
    return r;
  }
`;

export const THROUGH_GLSL = /* glsl */ `
  uniform float pass, phase, hand, progress, morph, destination;

  vec3 through(float a, float v, float k) {
    float s = v * 0.5 + 0.5;
    float f = phase + progress * hand * 4.6;
    float b = k * 0.11;
    float x = a / TAU * 2.0 - 1.0;
    float travel = hand * (progress - 0.425);
    float depth;
    vec2 p;
    if (pass < 0.5) {
      // 0: Inward spiral
      float az = a + hand * (s * 3.7 + progress * 3.1 + b);
      float r = 1.37 + 0.28 * sin(3.0 * a + f + b) + 0.19 * cos(5.0 * a + v * 3.0) + 0.36 * b;
      depth = 1.75 + 9.7 * s + 0.36 * cos(az * 2.0 + v);
      p = vec2(cos(az), sin(az)) * r;
      p += s * 0.58 * vec2(cos(f + s * 4.0), sin(f + s * 4.0));
      p += depth * vec2(0.12 * sin(f), 0.16 * travel);
    } else if (pass < 1.5) {
      // 1: Helix of rounded glass frames
      vec2 unit = vec2(cos(a), sin(a));
      vec2 fourth = unit * unit;
      fourth *= fourth;
      unit *= inversesqrt(sqrt(sqrt(max(1e-6, dot(fourth, fourth)))));
      depth = 1.25 + s * 10.0 + 0.64 * b;
      p = turn(hand * (s * 1.52 + progress * 2.9) + phase * 0.26 + b * 0.4) *
        (unit * vec2(1.48, 1.12)) * (1.0 + 0.08 * sin(s * 9.0 - f));
      p.x += depth * (0.12 * sin(f) + travel * 0.48);
    } else if (pass < 2.5) {
      // 2: Transverse tide
      float twist = x * 3.3 + f;
      depth = 5.3 + 1.12 * sin(x * 3.14) + v * cos(twist) + b;
      float rise = 0.91 * sin(3.16 * x + f) + 0.29 * cos(x * 6.0 + phase);
      p = turn(0.34 * hand) * vec2(4.5 * x + 0.32 * sin(f), rise + v * (0.87 + 0.48 * sin(twist)) + b * 1.6);
      p.y += depth * (1.09 * travel + 0.062 * sin(phase));
    } else if (pass < 3.5) {
      // 3: Rolling horizon
      depth = 1.34 + 9.7 * s + 0.19 * k;
      float lateral = x * depth * 0.69;
      float crest = sin(lateral * 1.24 + depth * 0.64 + f) + 0.43 * cos(depth * 2.1 - f);
      float altitude = 0.27 * crest + 0.19 * k - 0.6 + depth * (0.097 + travel * 0.91);
      p = turn(0.17 * hand + 0.11 * sin(f)) * vec2(lateral, altitude);
    } else if (pass < 4.5) {
      // 4: Glass page turn
      float arc = v * 1.06 + b + 0.52 * sin(phase) + travel * 2.6;
      depth = 5.8 - 2.1 * cos(arc) + 0.84 * x + 0.21 * k;
      float fold = 1.58 * sin(arc) + 0.26 * k + 0.43 * x * x;
      p = turn(0.63 * hand + 0.23 * sin(phase)) * vec2(fold + depth * travel * 0.76, 4.1 * x);
    } else if (pass < 5.5) {
      // 5: Falling light curtains
      float h = sin(5.7 * x + phase + k * 0.62) + 0.36 * sin(14.0 * x + f);
      depth = 5.35 + 0.69 * k + 0.47 * h + 0.24 * v;
      p.x = x * depth * 0.66 + 0.24 * sin(v * 2.0 + f);
      p.y = depth * (travel * 1.53 + 0.14 * h + 0.22 * v) + v * 0.58 + 0.31 * k;
    } else if (pass < 6.5) {
      // 6: Grazing limb
      float az = x * 0.96 + 0.24 * sin(f);
      float radius = 4.97 + 0.69 * v + 0.16 * k + 0.13 * cos(az * 5.0 + f);
      depth = 5.54 + 0.76 * sin(az + f) + 0.55 * v;
      p = vec2(hand * (5.42 - radius * cos(az)) + depth * travel * 1.12, radius * sin(az));
      p = turn(0.46 * sin(phase) + 0.37 * travel) * p;
    } else {
      // 7: Five light cables
      float twist = x * 4.5 + phase + travel * 8.0 + k * 1.256637;
      depth = 5.14 + 1.18 * cos(twist) + 0.22 * v;
      float lift = sin(twist) * (0.81 + 0.31 * v) + 0.39 * v + 0.48 * x * x;
      p = turn(hand * 0.65) * vec2(4.52 * x, lift + depth * (0.57 * travel - 0.06));
    }
    p.x *= clamp(aspect, 0.68, 1.49);
    return vec3(p * (2.41421356 / projectionMatrix[1][1]), -depth);
  }
`;

const AVOID_TEXT_GLSL = /* glsl */ `
  uniform float textAvoid;
  uniform vec2 textAvoidCenter;

  vec3 avoidText(vec3 eye, float factor) {
    float strength = textAvoid * factor;
    if (strength <= 0.001) return eye;
    float zDist = max(1.0, -eye.z);
    vec2 scale = vec2(max(aspect, 0.7), 1.0) * (zDist * 0.41421356);
    vec2 ndc = eye.xy / max(vec2(0.001), scale);
    vec2 rel = (ndc - textAvoidCenter) * vec2(1.08, 1.48);
    float dist = length(rel);
    float radius = 0.42 + 0.56 * strength;
    float influence = exp(-(dist * dist) / max(0.08, radius * radius * 0.55));
    vec2 dir = dist > 0.001 ? rel / dist : vec2(1.0, 0.0);
    vec2 push = dir * (1.08 * strength * influence);
    vec2 swirl = vec2(-dir.y, dir.x) * (0.24 * strength * influence);
    float pushZ = -0.95 * strength * influence;
    return vec3(eye.xy + (push + swirl) * scale, eye.z + pushZ);
  }
`;

const RIBBON_VERT = FLOW_GLSL + THROUGH_GLSL + AVOID_TEXT_GLSL + /* glsl */ `
  varying vec3 uvw, hue;
  varying float blend;

  void main() {
    float u = position.x, v = position.y, k = position.z;
    float a = u * TAU;
    uvw = position;
    float lead = pass < 1.5 ? 0.48 * sin(a * 2.0 + phase) : hand * 0.48 * (u * 2.0 - 1.0);
    blend = morph + morph * (1.0 - morph) * (lead + 0.15 * k + 0.19 * v);
    vec3 p;
    if (morph < 1.0) {
      p = (modelViewMatrix * vec4(flow(u, v, k), 1.0)).xyz;
      hue = spectrum(a, v, k);
    }
    if (morph > 0.0) {
      vec3 bridge = through(a, v, k);
      vec3 tint = tones(destination, a * 2.0 + v * 1.6 + phase + k * 0.43 + progress * 2.7);
      if (morph >= 1.0) {
        p = bridge;
        hue = tint;
      } else {
        p = mix(p, bridge, blend);
        hue = mix(hue, tint, smoothstep(0.0, 0.74, morph));
      }
    }
    p = avoidText(p, 1.0 - smoothstep(0.0, 0.55, morph));
    gl_Position = projectionMatrix * vec4(p, 1.0);
  }
`;

const RIBBON_FRAG = /* glsl */ `
  varying vec3 uvw, hue;
  varying float blend;
  uniform float time, seed, section, activity, variant, morph, progress, phase, pass;

  float wave(float a) { return 0.5 + 0.5 * cos(a); }
  float line(float d, float width) { return width / (width + d * d); }
  float stripe(float s, float w) {
    float footprint = min(0.5, fwidth(s));
    float d = abs(fract(s) - 0.5);
    return (1.0 - smoothstep(w * 0.32, w + footprint * 0.58, d)) * w / (w + footprint * 0.39);
  }

  void main() {
    float u = uvw.x, v = uvw.y, k = uvw.z;
    float a = u * 6.2831853;
    float t = time * 0.48 + seed;
    float power = 0.0;
    if (morph >= 1.0) {
      // Transition takes over full ribbon fiber shading below
    } else if (section < 0.5) {
      float m = v + 0.063 * sin(a * 4.0 - t + 0.7 * k + v * 3.0) + 0.025 * cos(a * 9.0 + k + v * 7.0 + t * 0.49);
      float h = m * 8.0 + 0.33 * sin(a * 2.0 + t + k) + 0.14 * cos(m * 19.0 + t * 0.7);
      float band = wave(h * 1.2 + a - t);
      float runner = pow(wave(a * 3.0 + h * 0.28 - t * 2.3 + k), 5.0);
      float caustic = 0.23 + 0.72 * wave(a * 2.0 + 2.3 * m + t + 0.45 * k);
      float silk = wave(m * 190.0 + sin(a * 5.0 + h) + k);
      float fibre = pow(silk, 8.0) * 0.6 + pow(wave(m * 329.0 + h * 2.0), 6.0) * 0.42;
      power = 0.042 + 0.114 * band * band * band + 0.079 * fibre;
      power += line(m - 0.035 * k, 0.00042) * (0.19 + 0.76 * runner);
      power += line(m + 0.412, 0.000044) * (0.32 + 0.31 * runner);
      power += line(m - 0.642, 0.000035) * 0.36;
      power *= caustic * (0.72 + runner) * (0.64 + 0.67 * wave(h + 1.7 * a));
    } else if (section < 1.5) {
      float plane = v * (6.5 + variant) + t * 0.21 + k * 0.33;
      float bevel = stripe(plane, 0.051);
      float panel = smoothstep(0.29, 0.51, fract(plane)) * (1.0 - smoothstep(0.51, 0.55, fract(plane)));
      float flare = wave(4.0 * a + 3.0 * v - t * 1.4 + k);
      power = (0.017 + 0.49 * bevel + 0.088 * panel) * (0.22 + 0.87 * flare * flare);
      power += line(v - 0.24 * sin(2.0 * a + t), 0.0021) * 0.081;
    } else if (section < 2.5) {
      float rim = v + 0.18 * cos(3.0 * a + 0.71 * t + 0.65 * k);
      float cut = wave(5.0 * a - t * 1.28 + 1.4 * rim + k);
      float light = wave(11.0 * rim + 2.0 * a - t);
      power = (0.032 + 0.094 * light * light + stripe(rim * 19.0 + k * 0.38, 0.073) * 0.126) * (0.26 + 0.91 * cut);
      power += line(rim + 0.53, 0.00028) * (0.17 + 0.55 * cut) + line(rim - 0.28, 0.00014) * (0.11 + 0.42 * light);
    } else if (section < 3.5) {
      float lat = stripe(v * 13.0 + 0.5, 0.056);
      float meridian = stripe(u * 30.0 + t * 0.23, 0.045);
      float pulse = wave(6.0 * v - t * 2.36 + 0.31 * k + variant);
      pulse *= pulse;
      pulse *= pulse;
      power = 0.008 + (0.043 * meridian + 0.098 * lat + 0.35 * lat * meridian) * (0.5 + 2.5 * pulse);
      power += line(v - 0.57 * sin(0.92 * t + 0.25 * k), 0.00032) * 0.27;
    } else if (section < 4.5) {
      float current = wave(4.0 * a + v * 2.0 + t * 3.2 + k);
      float sweep = wave(3.0 * a - t * 2.2 - v * 0.7);
      float cord = v + 0.145 * sin(6.0 * a + t + 0.64 * k);
      power = (0.027 + 0.102 * stripe(cord * 9.6, 0.086)) * (0.33 + current);
      power += line(cord + 0.45, 0.0013) * (0.084 + 0.49 * current * current);
      power += line(cord - 0.39, 0.00065) * (0.093 + 0.52 * sweep * sweep);
    } else if (section < 5.5) {
      float col = u * (67.0 + variant * 13.0);
      float bar = stripe(col, 0.107);
      float end = 0.065 + 0.64 * sin(floor(col) * 2.43 + 0.73 * t + 0.6 * k);
      float light = wave(a * 3.0 - 1.03 * t + 0.36 * k);
      power = (0.021 + bar * (0.055 + 0.19 * smoothstep(end - 0.44, end, v) + 0.51 * line(v - end, 0.00092))) *
        (0.29 + light * light * 1.3);
    } else {
      float phaseW = a * 2.0 + 1.3 * v + 0.4 * k;
      float crest = v + 0.076 * cos(phaseW * 3.0 + t);
      float surge = wave(phaseW + 2.4 * t);
      float thread = stripe(crest * (13.0 + 1.45 * k), 0.092);
      power = (0.012 + 0.16 * thread) * (0.25 + surge);
      power += line(crest + 0.12 * k, 0.00084) * (0.14 + 0.45 * surge * surge);
    }
    float edge = 1.0 - smoothstep(0.58, 1.0, abs(v));
    float openEnds = mix(step(4.5, section), step(1.5, pass), blend);
    edge *= mix(1.0, smoothstep(0.0, 0.08, u) * smoothstep(0.0, 0.08, 1.0 - u), openEnds);
    if (morph > 0.0) {
      float m = v * 10.0 + k * 0.47 + progress * 2.0;
      float glint = wave(a * 3.0 + phase + k - progress * 8.0 + m * 0.16);
      float filament = stripe(m, 0.044);
      float surge = wave(a * 2.0 + v * 2.4 + k * 0.58 + phase + progress * 7.0);
      float silk = (0.016 + 0.11 * filament) * (0.42 + glint * glint * 1.62);
      silk += line(v + 0.16 * sin(a * 3.0 + phase + progress * 4.0 + k * 0.4), 0.00052) * (0.12 + 0.6 * surge);
      if (pass < 0.5) silk += stripe(u * 38.0 + v * 0.38, 0.064) * (0.045 + glint * 0.117);
      else if (pass < 1.5) silk += stripe(v * 4.0 + progress * 2.0 + k * 0.21, 0.031) * (0.14 + 0.32 * glint);
      else if (pass < 2.5) silk += stripe(m * 2.0 + 0.16 * sin(a * 6.0 + v), 0.084) * 0.08 * glint;
      else if (pass < 3.5) {
        float grid = stripe(u * 34.0, 0.045);
        float ripple = stripe(v * 12.0 + progress * 8.0, 0.065);
        silk = 0.012 + (0.09 * grid + 0.22 * ripple + 0.45 * grid * ripple) * (0.18 + 0.86 * surge);
      } else if (pass < 4.5) {
        float rib = v * 4.5 + 0.22 * k + progress * 2.0;
        silk = (0.019 + 0.097 * smoothstep(0.27, 0.96, fract(rib)) + 0.66 * stripe(rib, 0.031)) * (0.28 + 0.69 * glint);
      } else if (pass < 5.5) {
        float streak = u * 79.0 + k * 0.23;
        float tip = 0.56 * sin(floor(streak) * 2.391 + phase + k);
        silk = 0.019 + stripe(streak, 0.128) * (0.14 + 0.72 * line(v - tip, 0.0023)) * (0.36 + surge);
      } else if (pass < 6.5) {
        silk = 0.19 * silk + line(v + 0.23, 0.0012) * (0.61 + 0.58 * surge) + 0.16 * line(v - 0.17, 0.008);
        silk += stripe(m * 0.87, 0.046) * 0.12 * glint;
      } else {
        silk = 0.41 * silk + line(v, 0.0032) * (0.23 + 0.52 * surge) + 0.18 * line(v - 0.58, 0.00072);
      }
      power = mix(power, silk, blend);
    }
    vec3 color = mix(hue, vec3(1.0), smoothstep(0.39, 1.15, power) * 0.66);
    gl_FragColor = vec4(color * power * edge * (1.0 + activity * 0.24), 1.0);
  }
`;

const SILK_PARTICLES_VERT = FLOW_GLSL + AVOID_TEXT_GLSL + /* glsl */ `
  attribute float core;
  varying vec3 glow;
  uniform float px, visibility;

  void main() {
    float k = position.z;
    float speed = 0.016 + 0.009 * fract(core * 78.4);
    float u = fract(position.x + time * speed);
    float v = position.y;
    vec3 p = flow(u, v, k);
    float m = fract(core * 392.77);
    float d = section < 0.5 ? 0.02 + 0.60 * pow(m, 5.0) : 0.03 * m;
    p += d * vec3(sin(core * 850.0 + time), cos(core * 379.0 + time * 0.6), sin(core * 321.0));
    vec4 eye = modelViewMatrix * vec4(p, 1.0);
    eye.xyz = avoidText(eye.xyz, visibility);
    float bright = pow(wave(core * 119.0 + time * 1.81), 7.0);
    float lens = clamp(6.0 / max(0.5, -eye.z), 0.5, 4.0);
    float pearl = pow(core, 15.0);
    gl_PointSize = clamp(px * lens * (0.69 + 0.86 * core + pearl * (2.0 + bright * 3.9)), 1.0, 16.0);
    glow = mix(spectrum(u * TAU, v, k), vec3(1.0), bright * 0.69) * visibility * (0.25 + 0.51 * core + bright * 0.67);
    gl_Position = projectionMatrix * eye;
  }
`;

const STARFIELD_VERT = /* glsl */ `
  uniform float time, px, activity, visibility, section, seed, variant, destination, aspect;
  ${GLSL_MATH}
  ${GLSL_TONES}
  ${GLSL_SPECTRUM}
  ${AVOID_TEXT_GLSL}
  varying vec3 glow;

  void main() {
    float a = position.x * 6.283185;
    float d = fract(position.z + time * 0.006);
    float z = 5.0 - d * 38.0;
    float rad = 1.3 + position.y * 27.0;
    vec3 p = vec3(cos(a) * rad, sin(a) * rad, z);
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    view.xyz = avoidText(view.xyz, visibility * 0.75);
    float g = fract(317.31 * position.z);
    float flash = pow(0.5 + 0.5 * cos(position.x * 352.0 + time * (0.27 + g)), 5.0);
    float fade = smoothstep(0.04, 0.18, d) * (1.0 - smoothstep(0.78, 1.0, d));
    float star = pow(g, 29.0);
    gl_PointSize = px * clamp(0.98 + g + star * 4.6 * (0.5 + flash), 1.0, 7.0);
    glow = mix(mix(spectrum(a, g, d), tones(destination, a + d * 3.0), activity), vec3(1.0), 0.16) *
      visibility * fade * (0.19 + 0.37 * g + 0.62 * flash + star * 0.6);
    gl_Position = projectionMatrix * view;
  }
`;

const POINT_GLOW_FRAG = /* glsl */ `
  varying vec3 glow;
  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    float r = dot(c, c);
    gl_FragColor = vec4(glow * (exp(-r * 6.0) + 0.14 * exp(-r * 1.8)), 1.0);
  }
`;

function buildRibbonGeometry() {
  const cols = 196;
  const rows = 48;
  const positions = [];
  const indices = [];
  for (let k = -2; k <= 2; k++) {
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const idx = positions.length / 3;
        positions.push(c / cols, (2 * r) / rows - 1, k);
        if (c < cols && r < rows) {
          indices.push(idx, idx + 1, idx + cols + 1, idx + cols + 1, idx + 1, idx + cols + 2);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

const MAX_SILK_PARTICLES = 39500;
const MAX_STARS = 6800;

function buildSilkParticlesGeometry() {
  const pos = new Float32Array(MAX_SILK_PARTICLES * 3);
  const core = new Float32Array(MAX_SILK_PARTICLES);
  for (let i = 0; i < MAX_SILK_PARTICLES; i++) {
    pos[i * 3] = Math.random();
    pos[i * 3 + 1] = 2 * Math.random() - 1;
    pos[i * 3 + 2] = Math.floor(5 * Math.random()) - 2;
    core[i] = Math.random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('core', new THREE.BufferAttribute(core, 1));
  return geometry;
}

function buildStarfieldGeometry() {
  const pos = new Float32Array(MAX_STARS * 3);
  for (let i = 0; i < pos.length; i++) pos[i] = Math.random();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return geometry;
}

function makeAdditiveObject(geometry, uniforms, vertexShader, fragmentShader, isPoints = false) {
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const obj = isPoints ? new THREE.Points(geometry, material) : new THREE.Mesh(geometry, material);
  obj.frustumCulled = false;
  return obj;
}

export function createBackgroundLayer(scene, sharedUniforms) {
  const group = new THREE.Group();

  const ribbonMesh = makeAdditiveObject(
    buildRibbonGeometry(),
    sharedUniforms,
    RIBBON_VERT,
    RIBBON_FRAG,
    false
  );

  const silkParticles = makeAdditiveObject(
    buildSilkParticlesGeometry(),
    sharedUniforms,
    SILK_PARTICLES_VERT,
    POINT_GLOW_FRAG,
    true
  );

  const starfield = makeAdditiveObject(
    buildStarfieldGeometry(),
    sharedUniforms,
    STARFIELD_VERT,
    POINT_GLOW_FRAG,
    true
  );

  group.add(ribbonMesh, silkParticles);
  scene.add(group, starfield);

  return {
    group,
    update(zOffset, cameraOffset, config) {
      const visible = sharedUniforms.visibility.value > 0.002;
      const silkFraction = Math.max(0, Math.min(1, config.background?.particles ?? 1));
      const starFraction = Math.max(0, Math.min(1, config.background?.starfield ?? 1));

      silkParticles.visible = visible && silkFraction > 0.001;
      if (silkParticles.visible) {
        silkParticles.geometry.setDrawRange(0, Math.floor(MAX_SILK_PARTICLES * silkFraction));
      }

      starfield.visible = visible && starFraction > 0.001;
      if (starfield.visible) {
        starfield.geometry.setDrawRange(0, Math.floor(MAX_STARS * starFraction));
        starfield.position.copy(cameraOffset);
        starfield.position.z += zOffset;
      }
    },
    dispose() {
      ribbonMesh.geometry.dispose();
      ribbonMesh.material.dispose();
      silkParticles.geometry.dispose();
      silkParticles.material.dispose();
      starfield.geometry.dispose();
      starfield.material.dispose();
      scene.remove(group, starfield);
    },
  };
}
