import * as THREE from 'three';
import { clamp, lerp, smoothstep, hexToLinearRGB } from './shaders/common.js';
import { createBackgroundLayer } from './shaders/background.js';
import { createPostProcessor } from './shaders/postprocess.js';
import { createTitleMesh } from './shaders/typography.js';
import { createParticleMorph } from './shaders/textParticles.js';
import { createRibbonTransition } from './shaders/textRibbons.js';
import { createProseShedder } from './shaders/proseShed.js';
import { createCenterArtifacts } from './shaders/artifacts.js';
import { createCSS3DLayer } from './css3dLayer.js';
import { createAudioSynth } from './audioSynth.js';

export const DEFAULT_CONFIG = {
  version: 1,
  theme: 'dark', // 'dark' | 'light' | 'system'
  background: {
    scene: 0, // 0..6
    morphPass: 0, // 0..7
    particles: 1.0, // 0..1
    starfield: 1.0, // 0..1
    useCustomColors: false,
    colorLow: '#0717ff',
    colorHigh: '#0cbfff',
    textAvoid: 0.0, // 0..1.5 graphics parting around text
  },
  typography: {
    titleA: 'Янтарный край',
    titleB: 'Берег Балтики',
    fontScale: 1.0,
    fontFamily: 'inter', // 'inter' | 'unbounded' | 'cormorant' | 'oswald' | 'montserrat'
    style: 'plain', // 'plain' | 'aura-glow' | 'liquid-glass' | 'chromatic-prism' | 'amber-crystal' | 'digital-led'
    aura: 0.0, // 0..1.5
    roughness: 0.0, // 0..1.0
    revealMode: 2, // -1..5
    morphType: 'particles', // 'particles' | 'ribbons'
    morphStyle: 0, // 0..3
    morphDuration: 1.15,
    revealDuration: 1.05,
    direction: 1, // 1 | -1
    useCustomColor: false,
    color: '#7dd3fc',
  },
  prose: {
    lead: 'Куршская коса, дюны, хвойные леса и широкие пляжи Балтийского моря в одном путешествии.',
    body: 'Откройте маршруты от Зеленоградска до Светлогорска: закаты над морем, танцующий лес, старинные маяки и неспешные прогулки по променадам.',
    chips: ['Куршская коса', 'Зеленоградск', 'Светлогорск', 'Балтика'],
    useCustomColors: false,
    leadColor: '#f2f8ff',
    bodyColor: '#9db4d8',
  },
  artifact: {
    kind: 'none', // 'none' | 'logo' | 'gift' | 'card' | 'sim' | 'crypto' | 'kyt' | 'api'
    nebula: true,
    scale: 1.0,
    logoSrc: './sample-logo.svg',
    logoStyle: 'card-stack', // 'card-stack' | 'badge-plate' | 'medallion'
    logoRenderMode: 'neon-mask', // 'neon-mask' | 'hologram-outline' | 'color-glass'
    logoLabel: '',
  },
  camera: {
    fov: 45,
    pointerStrength: 1.0,
    speed: 0.6,
  },
  postprocess: {
    bloom: 1.0,
    vignette: 0.72,
  },
  audio: {
    enabled: false,
  },
  autoplay: false,
};

function mergeConfig(base, patch) {
  return {
    ...base,
    ...patch,
    background: { ...base.background, ...(patch?.background || {}) },
    typography: { ...base.typography, ...(patch?.typography || {}) },
    prose: {
      ...base.prose,
      ...(patch?.prose || {}),
      chips: Array.isArray(patch?.prose?.chips) ? [...patch.prose.chips] : [...base.prose.chips],
    },
    artifact: { ...base.artifact, ...(patch?.artifact || {}) },
    camera: { ...base.camera, ...(patch?.camera || {}) },
    postprocess: { ...base.postprocess, ...(patch?.postprocess || {}) },
    audio: { ...base.audio, ...(patch?.audio || {}) },
  };
}

const FONT_MAP = {
  unbounded: { css: '"Unbounded", sans-serif', weight: '600', tracking: -0.02 },
  cormorant: { css: '"Cormorant Garamond", Georgia, serif', weight: '700', tracking: -0.01 },
  oswald: { css: '"Oswald", sans-serif', weight: '600', tracking: 0.01 },
  montserrat: { css: '"Montserrat", sans-serif', weight: '700', tracking: -0.025 },
  inter: { css: '"Inter", sans-serif', weight: '600', tracking: -0.03 },
};

const STYLE_INDEX_MAP = {
  plain: -1,
  'aura-glow': 0,
  'liquid-glass': 1,
  'chromatic-prism': 2,
  'amber-crystal': 3,
  'digital-led': 4,
};

const CHAPTER_HEX_PALETTES = [
  [0x0561ff, 0x04dcff],
  [0x6109ff, 0xfc1796],
  [0xff152b, 0xff870c],
  [0x03a64a, 0x14ffcf],
  [0xfa5e0b, 0xffdb5c],
  [0xf2055e, 0xff1f10],
  [0x06f5fa, 0xa861ff],
];

function parseHexInt(hex) {
  const clean = String(hex || '#000000').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  return parseInt(full, 16);
}

function easeQuint(t) {
  return t * t * t * (10 + t * (6 * t - 15));
}

function easeBgMorph(t) {
  const pivot = 0.425;
  const x = t < pivot ? t / pivot : (1 - t) / (1 - pivot);
  return x * x * (3 - 2 * x);
}

function cameraChoreography(pass, progress, pulse, side, out) {
  const h = progress * Math.PI;
  const d = 2 * h * side;
  const c = pass % 8;
  let fx = 0, fy = 0, roll = 0, zoom = 0, z = 0;
  if (c === 0) { fx = Math.cos(d) * 0.9; fy = Math.sin(d) * 0.6; roll = side * 0.72; zoom = 16; z = -1.6; }
  else if (c === 1) { fx = 0.17 * side * Math.cos(h); fy = 0.16 * Math.sin(d); roll = side * 1.1; zoom = 19; z = 1.8 * Math.cos(h); }
  else if (c === 2) { fx = side * 1.2 * Math.cos(h); fy = 0.55 * Math.sin(d); roll = -side * 0.48; zoom = 6; z = 1.1; }
  else if (c === 3) { fx = side * 0.35; fy = 2.0 * Math.cos(h); roll = 0.25 * side * Math.sin(2 * h); zoom = 12; z = -1.3; }
  else if (c === 4) { fx = side * 0.25 * Math.sin(d); fy = -0.3; roll = 0.22 * side; zoom = 8 + 12 * Math.cos(h); z = 2.8; }
  else if (c === 5) { fx = 0.5 * Math.sin(d); fy = side * 1.2; roll = 0.13 * Math.cos(h); zoom = 4; z = 0.9 * Math.sin(2 * h); }
  else if (c === 6) { fx = side * 1.3; fy = 0.35 * Math.cos(d); roll = side * 0.55 * Math.cos(h); zoom = -5; z = 1.2; }
  else { fx = side * 1.1 * Math.sin(2 * h); fy = 0.8 * Math.cos(2 * h); roll = side * 0.5 * Math.sin(d); zoom = 6.5; z = -0.9; }
  out.x = fx * pulse;
  out.y = fy * pulse;
  out.roll = roll * pulse;
  out.zoom = zoom * pulse;
  out.z = z * pulse;
}

export function createMotionStage(mountEl, initialConfig = {}) {
  const config = mergeConfig(DEFAULT_CONFIG, initialConfig);

  const canvas = document.createElement('canvas');
  canvas.className = 'stage-webgl-canvas';
  canvas.setAttribute('aria-hidden', 'true');

  const css3dOverlay = document.createElement('div');
  css3dOverlay.className = 'stage-css3d-overlay';

  mountEl.append(canvas, css3dOverlay);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: 'low-power',
  });
  renderer.autoClear = false;
  renderer.setClearColor(0x000000);

  const bgScene = new THREE.Scene();
  const fgScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(config.camera.fov, 1, 0.06, 96);

  const customLowVec = new THREE.Vector3(...hexToLinearRGB(config.background.colorLow));
  const customHighVec = new THREE.Vector3(...hexToLinearRGB(config.background.colorHigh));
  const customTitleVec = new THREE.Vector3(...hexToLinearRGB(config.typography.color));

  const sharedUniforms = {
    time: { value: 0 },
    localPulse: { value: 0 },
    section: { value: config.background.scene },
    activity: { value: 0 },
    aspect: { value: 1 },
    seed: { value: 0.25 },
    variant: { value: 0.15 },
    visibility: { value: 1 },
    px: { value: 1 },
    phase: { value: 0 },
    pass: { value: config.background.morphPass },
    morph: { value: 0 },
    hand: { value: config.typography.direction },
    destination: { value: config.background.scene },
    progress: { value: 1 },
    useCustomColors: { value: config.background.useCustomColors ? 1 : 0 },
    customLow: { value: customLowVec },
    customHigh: { value: customHighVec },
    useCustomTitleColor: { value: config.typography.useCustomColor ? 1 : 0 },
    customTitleColor: { value: customTitleVec },
    textAvoid: { value: config.background.textAvoid ?? 0 },
    textAvoidCenter: { value: new THREE.Vector2(0, -0.04) },
  };

  const bgLayer = createBackgroundLayer(bgScene, sharedUniforms);
  const postProcessor = createPostProcessor(renderer, sharedUniforms);
  const titleMeshA = createTitleMesh(sharedUniforms, { isDetail: false });
  const titleMeshB = createTitleMesh(sharedUniforms, { isDetail: false });
  titleMeshB.group.visible = false;
  fgScene.add(titleMeshA.group, titleMeshB.group);

  const particleMorph = createParticleMorph(fgScene, sharedUniforms);
  const ribbonTransition = createRibbonTransition(fgScene, sharedUniforms);
  const proseShedder = createProseShedder(fgScene, sharedUniforms);
  const centerArtifacts = createCenterArtifacts(fgScene);
  const css3d = createCSS3DLayer(css3dOverlay);
  const audio = createAudioSynth();

  function syncArtifactOptions() {
    const customPalette = config.background.useCustomColors
      ? [parseHexInt(config.background.colorLow), parseHexInt(config.background.colorHigh)]
      : (config.artifact.kind === 'logo'
          ? (CHAPTER_HEX_PALETTES[config.background.scene] || CHAPTER_HEX_PALETTES[0])
          : null);
    centerArtifacts.setOptions({
      kind: config.artifact.kind,
      logoSrc: config.artifact.logoSrc,
      logoStyle: config.artifact.logoStyle,
      logoRenderMode: config.artifact.logoRenderMode,
      logoLabel: config.artifact.logoLabel,
      customPalette,
    });
  }

  css3d.setContent(config.prose);
  syncArtifactOptions();

  let width = 1280;
  let height = 720;
  let dpr = 1;
  let elapsedTime = 0;
  let lastFrameMs = 0;
  let rafId = 0;
  let paused = false;
  let contextLost = false;
  let isVisible = true;
  let currentMesh = titleMeshA;
  let otherMesh = titleMeshB;
  let showingVariant = 'A'; // 'A' = config.typography.titleA, 'B' = config.typography.titleB
  let disposed = false;

  const pointerTarget = new THREE.Vector2(0, 0);
  const pointerCurrent = new THREE.Vector2(0, 0);
  const camOffset = { x: 0, y: 0, roll: 0, zoom: 0, z: 0 };

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

  // Active animation state slots
  let revealAnim = null; // { elapsed, duration, mode, side }
  let textMorphAnim = null; // { elapsed, duration, type, style, direction, phase, fromTitle, toTitle, swapped }
  let bgMorphAnim = null; // { elapsed, duration, pass, fromScene, toScene, side, phase, switched, onMid }
  let proseShedAnim = null; // { elapsed, duration, pendingProse, swapped }
  let proseFade = 1;

  const listeners = new Set();
  const emitState = () => {
    const snap = getStateSnapshot();
    listeners.forEach((cb) => cb(snap));
  };

  function resolveIsDark() {
    if (config.theme === 'dark') return true;
    if (config.theme === 'light') return false;
    return systemDark.matches;
  }

  function syncColorUniforms() {
    sharedUniforms.useCustomColors.value = config.background.useCustomColors ? 1 : 0;
    const low = hexToLinearRGB(config.background.colorLow);
    const high = hexToLinearRGB(config.background.colorHigh);
    customLowVec.set(low[0], low[1], low[2]);
    customHighVec.set(high[0], high[1], high[2]);
    sharedUniforms.useCustomTitleColor.value = config.typography.useCustomColor ? 1 : 0;
    const titleRgb = hexToLinearRGB(config.typography.color);
    customTitleVec.set(titleRgb[0], titleRgb[1], titleRgb[2]);
    sharedUniforms.textAvoid.value = config.background.textAvoid ?? 0;
  }

  function resolveFontSpec() {
    return FONT_MAP[config.typography.fontFamily] || FONT_MAP.inter;
  }

  function resolveStyleIndex() {
    return STYLE_INDEX_MAP[config.typography.style] ?? -1;
  }

  function layoutTitles(force = false) {
    const fontSpec = resolveFontSpec();
    const activeText = showingVariant === 'A' ? config.typography.titleA : config.typography.titleB;
    const altText = showingVariant === 'A' ? config.typography.titleB : config.typography.titleA;
    currentMesh.typeset(activeText, width, height, {
      rtl: /^[\u0591-\u07FF]/.test(activeText),
      fontScale: config.typography.fontScale,
      distance: 4.5,
      maxWidthFraction: 0.78,
      fontFamily: fontSpec.css,
      fontWeight: fontSpec.weight,
      tracking: fontSpec.tracking,
      force,
    });
    otherMesh.typeset(altText, width, height, {
      rtl: /^[\u0591-\u07FF]/.test(altText),
      fontScale: config.typography.fontScale,
      distance: 4.5,
      maxWidthFraction: 0.78,
      fontFamily: fontSpec.css,
      fontWeight: fontSpec.weight,
      tracking: fontSpec.tracking,
      force,
    });
  }

  function reloadFontAndLayout() {
    const fontSpec = resolveFontSpec();
    if (document.fonts?.load) {
      document.fonts.load(`${fontSpec.weight} 96px ${fontSpec.css}`, config.typography.titleA + config.typography.titleB).then(() => {
        if (!disposed) {
          layoutTitles(true);
          renderFrame(0);
        }
      }).catch(() => {});
    }
    layoutTitles(false);
  }

  function resize() {
    width = Math.max(1, mountEl.clientWidth || window.innerWidth);
    height = Math.max(1, mountEl.clientHeight || window.innerHeight);
    const maxPixels = width < 700 ? 1.05e6 : 2.15e6;
    const maxDpr = width < 700 ? 1.35 : 1.75;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr, Math.sqrt(maxPixels / (width * height)));

    const pw = Math.round(width * dpr);
    const ph = Math.round(height * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      renderer.setSize(pw, ph, false);
    }
    postProcessor.resize(pw, ph);
    camera.aspect = width / height;
    sharedUniforms.aspect.value = camera.aspect;
    sharedUniforms.px.value = dpr;
    camera.fov = config.camera.fov;
    camera.updateProjectionMatrix();

    layoutTitles();
    css3d.resize(width, height);
  }

  function getActiveTitles() {
    return { current: currentMesh, other: otherMesh };
  }

  function swapTitleBuffers() {
    const tmp = currentMesh;
    currentMesh = otherMesh;
    otherMesh = tmp;
  }

  function triggerTitleReveal(mode) {
    if (mode !== undefined) config.typography.revealMode = mode;
    const activeMode = config.typography.revealMode;
    revealAnim = {
      elapsed: 0,
      duration: Math.max(0.35, config.typography.revealDuration || 1.05),
      mode: activeMode,
      side: config.typography.direction || 1,
    };
    audio.play({ kind: Math.max(0, activeMode + 1), chapter: config.background.scene, local: true, side: revealAnim.side, duration: 0.85 });
    ensureLoop();
  }

  function triggerTitleMorph(type, style) {
    if (type) config.typography.morphType = type;
    if (style !== undefined) config.typography.morphStyle = style;
    const prevMesh = currentMesh;
    const nextMesh = otherMesh;
    const nextVariant = showingVariant === 'A' ? 'B' : 'A';
    const nextText = nextVariant === 'A' ? config.typography.titleA : config.typography.titleB;
    const fontSpec = resolveFontSpec();
    nextMesh.typeset(nextText, width, height, {
      rtl: /^[\u0591-\u07FF]/.test(nextText),
      fontScale: config.typography.fontScale,
      distance: 4.5,
      maxWidthFraction: 0.78,
      fontFamily: fontSpec.css,
      fontWeight: fontSpec.weight,
      tracking: fontSpec.tracking,
    });
    showingVariant = nextVariant;
    swapTitleBuffers();
    const nextSide = config.typography.direction || 1;
    textMorphAnim = {
      elapsed: 0,
      duration: Math.max(0.45, config.typography.morphDuration || 1.15),
      type: config.typography.morphType,
      style: config.typography.morphStyle,
      direction: nextSide,
      phase: Math.random() * Math.PI * 2,
      fromTitle: prevMesh,
      toTitle: nextMesh,
    };
    audio.play({
      kind: textMorphAnim.style + (textMorphAnim.type === 'ribbons' ? 4 : 0),
      chapter: config.background.scene,
      local: true,
      side: nextSide,
      duration: textMorphAnim.duration,
    });
    ensureLoop();
    emitState();
  }

  function triggerBgMorph(passIndex, nextSceneIndex, onMid) {
    const pass = passIndex !== undefined ? passIndex : config.background.morphPass;
    config.background.morphPass = pass;
    const targetScene = nextSceneIndex !== undefined ? nextSceneIndex : config.background.scene;
    const side = config.typography.direction || 1;
    bgMorphAnim = {
      elapsed: 0,
      duration: 1.15,
      pass,
      fromScene: sharedUniforms.section.value,
      toScene: targetScene,
      side,
      phase: Math.random() * Math.PI * 2,
      switched: false,
      onMid,
    };
    sharedUniforms.pass.value = pass;
    sharedUniforms.hand.value = side;
    sharedUniforms.phase.value = bgMorphAnim.phase;
    sharedUniforms.destination.value = targetScene;
    audio.play({ kind: pass, chapter: targetScene, local: false, side, duration: 1.35 });
    ensureLoop();
  }

  function triggerProseShed(nextProsePatch) {
    if (reducedMotion.matches) {
      if (nextProsePatch) {
        config.prose = { ...config.prose, ...nextProsePatch };
        css3d.setContent(config.prose);
      }
      proseFade = 1;
      return;
    }
    const count = proseShedder.capture(css3d.proseEl, camera, width, height);
    proseShedAnim = {
      elapsed: 0,
      duration: count > 0 ? 1.15 : 0.45,
      pendingProse: nextProsePatch || null,
      swapped: false,
    };
    audio.play({ kind: 6, chapter: config.background.scene, local: true, side: 1, duration: 0.72 });
    ensureLoop();
  }

  function applyPreset(preset, { animate = true } = {}) {
    if (!preset) return;
    const prevMesh = currentMesh;
    const nextMesh = otherMesh;
    const nextScene = preset.background?.scene ?? config.background.scene;
    const pass = preset.background?.morphPass ?? config.background.morphPass;

    Object.assign(config.background, preset.background || {});
    Object.assign(config.typography, preset.typography || {});
    if (preset.artifact) Object.assign(config.artifact, preset.artifact);
    if (preset.postprocess) Object.assign(config.postprocess, preset.postprocess);
    if (preset.prose) {
      config.prose = {
        ...config.prose,
        ...preset.prose,
        chips: Array.isArray(preset.prose.chips) ? [...preset.prose.chips] : config.prose.chips,
      };
    }

    syncColorUniforms();
    syncArtifactOptions();

    if (!animate || reducedMotion.matches) {
      sharedUniforms.section.value = nextScene;
      sharedUniforms.destination.value = nextScene;
      sharedUniforms.morph.value = 0;
      showingVariant = 'A';
      layoutTitles();
      css3d.setContent(config.prose);
      proseFade = 1;
      renderFrame(0.016);
      emitState();
      return;
    }

    triggerProseShed(config.prose);
    triggerBgMorph(pass, nextScene, () => {
      sharedUniforms.seed.value = (Math.random() * 2 - 1) * 1.4;
      sharedUniforms.variant.value = (Math.random() * 2 - 1) * 1.2;
    });

    // Morph smoothly from previous title mesh to new titleA without disturbing prevMesh
    const fontSpec = resolveFontSpec();
    nextMesh.typeset(config.typography.titleA, width, height, {
      rtl: /^[\u0591-\u07FF]/.test(config.typography.titleA),
      fontScale: config.typography.fontScale,
      distance: 4.5,
      maxWidthFraction: 0.78,
      fontFamily: fontSpec.css,
      fontWeight: fontSpec.weight,
      tracking: fontSpec.tracking,
    });
    reloadFontAndLayout();
    showingVariant = 'A';
    swapTitleBuffers();
    textMorphAnim = {
      elapsed: 0,
      duration: Math.max(0.65, config.typography.morphDuration || 1.1),
      type: config.typography.morphType,
      style: config.typography.morphStyle,
      direction: config.typography.direction || 1,
      phase: Math.random() * Math.PI * 2,
      fromTitle: prevMesh,
      toTitle: nextMesh,
    };
    emitState();
  }

  function setConfig(patch) {
    const prevFontScale = config.typography.fontScale;
    const prevFontFamily = config.typography.fontFamily;
    const prevTitleA = config.typography.titleA;
    const prevTitleB = config.typography.titleB;
    const prevArtifact = config.artifact.kind;
    const prevAudio = config.audio.enabled;

    Object.assign(config, {
      ...config,
      ...patch,
      background: { ...config.background, ...(patch.background || {}) },
      typography: { ...config.typography, ...(patch.typography || {}) },
      prose: patch.prose
        ? {
            ...config.prose,
            ...patch.prose,
            chips: Array.isArray(patch.prose.chips) ? [...patch.prose.chips] : config.prose.chips,
          }
        : config.prose,
      artifact: { ...config.artifact, ...(patch.artifact || {}) },
      camera: { ...config.camera, ...(patch.camera || {}) },
      postprocess: { ...config.postprocess, ...(patch.postprocess || {}) },
      audio: { ...config.audio, ...(patch.audio || {}) },
    });

    syncColorUniforms();
    if (!bgMorphAnim) {
      sharedUniforms.section.value = config.background.scene;
      sharedUniforms.destination.value = config.background.scene;
      sharedUniforms.pass.value = config.background.morphPass;
    }

    if (
      prevFontScale !== config.typography.fontScale ||
      prevFontFamily !== config.typography.fontFamily ||
      prevTitleA !== config.typography.titleA ||
      prevTitleB !== config.typography.titleB
    ) {
      if (prevFontFamily !== config.typography.fontFamily) reloadFontAndLayout();
      else layoutTitles();
    }

    if (patch.prose) {
      css3d.setContent(config.prose);
    }

    if (
      prevArtifact !== config.artifact.kind ||
      patch.artifact ||
      patch.background?.useCustomColors !== undefined ||
      patch.background?.colorLow !== undefined ||
      patch.background?.colorHigh !== undefined ||
      patch.background?.scene !== undefined
    ) {
      syncArtifactOptions();
    }

    if (config.camera.fov !== camera.fov) {
      camera.fov = config.camera.fov;
      camera.updateProjectionMatrix();
    }

    if (prevAudio !== config.audio.enabled) {
      if (config.audio.enabled) {
        audio.enable(true).then((ok) => {
          if (ok) audio.play({ kind: 2, chapter: config.background.scene, local: true, duration: 0.6 });
          else {
            config.audio.enabled = false;
            emitState();
          }
        });
      } else {
        audio.disable();
      }
    }

    renderFrame(0);
    emitState();
  }

  function renderFrame(dt) {
    const isDark = resolveIsDark();
    const isReduced = reducedMotion.matches || paused;
    const speed = isReduced ? 0 : (config.camera.speed ?? 1);
    elapsedTime += dt * speed;

    // Smooth pointer parallax
    const pFactor = isReduced ? 0 : 1 - Math.exp(-Math.max(0.001, dt) * 4.7);
    pointerCurrent.lerp(pointerTarget, pFactor);
    const pStrength = config.camera.pointerStrength ?? 1.0;

    // Background morph update
    let bgMorphVal = 0;
    let bgActivity = 0;
    let bgZ = 0;
    camOffset.x = camOffset.y = camOffset.roll = camOffset.zoom = camOffset.z = 0;

    if (bgMorphAnim) {
      bgMorphAnim.elapsed += dt;
      const t = clamp(bgMorphAnim.elapsed / bgMorphAnim.duration, 0, 1);
      const eased = easeQuint(t);
      bgMorphVal = easeBgMorph(t);
      bgActivity = Math.sin(Math.PI * t) ** 2;
      bgZ = -26 * eased;
      cameraChoreography(bgMorphAnim.pass, t, bgActivity, bgMorphAnim.side, camOffset);
      sharedUniforms.progress.value = t;

      if (t >= 0.425 && !bgMorphAnim.switched) {
        bgMorphAnim.switched = true;
        sharedUniforms.section.value = bgMorphAnim.toScene;
        config.background.scene = bgMorphAnim.toScene;
        syncArtifactOptions();
        bgMorphAnim.onMid?.();
      }
      if (t >= 1) {
        bgMorphAnim = null;
        bgMorphVal = 0;
        bgActivity = 0;
        bgZ = 0;
        sharedUniforms.progress.value = 1;
      }
    }

    // Text morph update
    let textMorphProgress = 1;
    let localPulse = 0;
    if (textMorphAnim) {
      textMorphAnim.elapsed += dt;
      textMorphProgress = clamp(textMorphAnim.elapsed / textMorphAnim.duration, 0, 1);
      localPulse = Math.sin(Math.PI * textMorphProgress) ** 2;
      sharedUniforms.progress.value = textMorphProgress;
    }

    // Title reveal update
    let arrival = 1;
    if (revealAnim) {
      revealAnim.elapsed += dt;
      arrival = clamp(revealAnim.elapsed / revealAnim.duration, 0, 1);
      if (arrival >= 1) {
        revealAnim = null;
      }
    }

    // Prose shedding update
    if (proseShedAnim) {
      proseShedAnim.elapsed += dt;
      const t = clamp(proseShedAnim.elapsed / proseShedAnim.duration, 0, 1);
      proseShedder.frame(t);
      if (t < 0.25) {
        proseFade = 1 - smoothstep(t, 0, 0.2);
      } else {
        if (!proseShedAnim.swapped) {
          proseShedAnim.swapped = true;
          if (proseShedAnim.pendingProse) {
            css3d.setContent({ ...config.prose, ...proseShedAnim.pendingProse });
          }
        }
        proseFade = smoothstep(t, 0.34, 0.85);
      }
      if (t >= 1) {
        proseShedAnim = null;
        proseShedder.frame(0);
        proseFade = 1;
      }
    } else {
      proseShedder.frame(0);
      proseFade = 1;
    }

    // Camera positioning
    const px = (pointerCurrent.x * 0.33 * pStrength) + (isReduced ? 0 : 0.14 * Math.cos(elapsedTime * 0.32));
    const py = (pointerCurrent.y * 0.23 * pStrength) + (isReduced ? 0 : 0.10 * Math.sin(elapsedTime * 0.4));
    camera.position.set(px + camOffset.x, py + camOffset.y, 6 + camOffset.z + bgZ);
    camera.rotation.set(
      -py * 0.13 - camOffset.y * 0.068,
      px * 0.134 + camOffset.x * 0.089,
      camOffset.roll,
      'YXZ'
    );
    camera.fov = config.camera.fov + camOffset.zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Update shared uniforms
    const hasArtifactNow = config.artifact.kind !== 'none' || config.artifact.nebula;
    sharedUniforms.time.value = elapsedTime;
    sharedUniforms.localPulse.value = localPulse;
    sharedUniforms.activity.value = bgActivity;
    sharedUniforms.morph.value = bgMorphVal;
    sharedUniforms.visibility.value = 1 - smoothstep(bgMorphVal, 0.02, 0.76);
    sharedUniforms.textAvoid.value = config.background.textAvoid ?? 0;
    sharedUniforms.textAvoidCenter.value.set(0, hasArtifactNow ? -0.02 : -0.04);

    // Background layer placement
    bgLayer.group.position.set(0, 0, bgZ);
    bgLayer.group.rotation.set(
      0.14 * Math.sin(elapsedTime * 0.233) + pointerCurrent.y * 0.18 * pStrength + 0.24 * bgActivity,
      0.14 * Math.sin(elapsedTime * 0.412) + pointerCurrent.x * 0.2 * pStrength,
      elapsedTime * 0.009 + 0.055 * Math.sin(elapsedTime * 0.39)
    );
    bgLayer.group.scale.setScalar(2.48);
    bgLayer.update(bgZ, new THREE.Vector3(), config);

    // Render background into mipmap RT + post-process to screen
    postProcessor.compose(bgScene, camera, {
      night: isDark,
      moment: elapsedTime,
      passage: bgActivity,
      reading: 0,
      compact: width < 700,
      bloomIntensity: config.postprocess.bloom ?? 1.0,
      vignetteStrength: config.postprocess.vignette ?? 0.72,
    });

    // Title & artifact positioning
    const hasArtifact = config.artifact.kind !== 'none' || config.artifact.nebula;
    const titleY = hasArtifact ? 0.96 : 0.46;
    const titleX = -px * 0.08 + 0.032 * Math.sin(elapsedTime * 0.34);

    const { current, other } = getActiveTitles();
    current.group.position.set(titleX, titleY - 0.014 * Math.cos(elapsedTime * 0.59), 1.5);
    other.group.position.set(titleX, titleY - 0.014 * Math.cos(elapsedTime * 0.59), 1.5);

    particleMorph.hide();
    ribbonTransition.hide();

    const activeMode = config.typography.revealMode;
    const activeSide = config.typography.direction || 1;
    const styleIdx = resolveStyleIndex();
    const isCrystal = styleIdx === 3;
    const aura = config.typography.aura ?? 0;
    const roughness = config.typography.roughness ?? 0;

    if (textMorphAnim) {
      const { fromTitle, toTitle, type, style, direction, phase } = textMorphAnim;
      if (type === 'particles') {
        const oldAlpha = 1 - smoothstep(textMorphProgress, 0.02, 0.25);
        const newAlpha = smoothstep(textMorphProgress, 0.58, 0.92);
        fromTitle.frame(camera, elapsedTime, isDark, oldAlpha, 1, activeMode, direction, styleIdx, aura, roughness);
        toTitle.frame(camera, elapsedTime, isDark, newAlpha, 1, activeMode, direction, styleIdx, aura, roughness);
        particleMorph.draw(fromTitle, toTitle, {
          style,
          direction,
          phase,
          sweep: 1.0,
          rise: 1.0,
          pitch: 1.0,
          spread: 0,
          amount: Math.sin(Math.PI * textMorphProgress) * 1.15,
          night: isDark,
          density: dpr * 1.35,
          crystal: isCrystal,
        });
      } else {
        fromTitle.frame(camera, elapsedTime, isDark, 1, 1, activeMode, direction, styleIdx, aura, roughness);
        toTitle.frame(camera, elapsedTime, isDark, 1, 1, activeMode, direction, styleIdx, aura, roughness);
        ribbonTransition.draw(fromTitle, toTitle, {
          style,
          direction,
          phase,
          pitch: 1.0,
          sweep: 1.0,
          rise: 1.0,
          travel: textMorphProgress,
          night: isDark,
        });
      }
      if (textMorphProgress >= 1) {
        textMorphAnim = null;
        fromTitle.group.visible = false;
        particleMorph.hide();
        ribbonTransition.hide();
      }
    } else {
      other.group.visible = false;
      current.frame(camera, elapsedTime, isDark, 1, arrival, activeMode, activeSide, styleIdx, aura, roughness);
      current.project(camera, width, height);
    }

    // Center SDF neon-glass artifact + spiral nebula
    centerArtifacts.frame(camera, {
      time: elapsedTime,
      night: isDark,
      alpha: 1 - bgActivity * 0.55,
      pointer: { x: pointerCurrent.x * pStrength, y: pointerCurrent.y * pStrength },
      showNebula: config.artifact.nebula,
      viewportW: width,
      viewportH: height,
      px: dpr,
      yOffset: -0.08,
      scale: config.artifact.scale ?? 1.0,
    });

    // Render foreground WebGL scene (title, particles, ribbons, artifacts, prose shed)
    renderer.clearDepth();
    renderer.render(fgScene, camera);

    // Synchronized CSS3D DOM layer (lead, prose, topic chips)
    css3d.frame(camera, {
      opacity: proseFade * (1 - bgActivity * 0.5),
      pointer: { x: pointerCurrent.x * pStrength, y: pointerCurrent.y * pStrength },
      time: elapsedTime,
      titleX,
      hasArtifact,
    });
  }

  function loop(now) {
    rafId = 0;
    if (disposed || contextLost || !isVisible || document.hidden) return;
    const dt = lastFrameMs ? clamp((now - lastFrameMs) / 1000, 0.001, 0.16) : 0.016;
    lastFrameMs = now;

    renderFrame(dt);

    const isAnimating = Boolean(bgMorphAnim || textMorphAnim || revealAnim || proseShedAnim);
    if (!paused || isAnimating) {
      ensureLoop();
    }
  }

  function ensureLoop() {
    if (!rafId && !disposed && !contextLost && isVisible && !document.hidden) {
      rafId = requestAnimationFrame(loop);
    }
  }

  let downPos = null;

  function isOverTitle(e) {
    if (textMorphAnim || bgMorphAnim) return false;
    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    return currentMesh.contains(lx, ly);
  }

  function onCanvasPointerMove(e) {
    canvas.style.cursor = isOverTitle(e) ? 'pointer' : '';
  }

  function onCanvasPointerDown(e) {
    if (e.button !== 0) return;
    downPos = { x: e.clientX, y: e.clientY, overTitle: isOverTitle(e) };
  }

  function onCanvasPointerUp(e) {
    if (downPos && downPos.overTitle && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) < 10 && isOverTitle(e)) {
      triggerTitleMorph();
    }
    downPos = null;
  }

  function onPointerMove(e) {
    if (e.pointerType === 'touch') return;
    const rect = mountEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerTarget.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2
    );
  }

  function onPointerLeave() {
    pointerTarget.set(0, 0);
  }

  function onVisibility() {
    if (document.hidden) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      lastFrameMs = 0;
    } else {
      ensureLoop();
    }
  }

  function onContextLost(e) {
    e.preventDefault();
    contextLost = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function onContextRestored() {
    contextLost = false;
    resize();
    ensureLoop();
  }

  function onThemeChange() {
    renderFrame(0);
    emitState();
  }

  const resizeObserver = new ResizeObserver(() => {
    resize();
    renderFrame(0);
  });
  resizeObserver.observe(mountEl);

  const intersectionObserver = new IntersectionObserver((entries) => {
    isVisible = entries[entries.length - 1]?.isIntersecting ?? true;
    if (isVisible) ensureLoop();
    else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  });
  intersectionObserver.observe(mountEl);

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  canvas.addEventListener('pointermove', onCanvasPointerMove, { passive: true });
  canvas.addEventListener('pointerdown', onCanvasPointerDown);
  canvas.addEventListener('pointerup', onCanvasPointerUp);
  document.body.addEventListener('pointerleave', onPointerLeave);
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  systemDark.addEventListener('change', onThemeChange);
  reducedMotion.addEventListener('change', onThemeChange);

  function getStateSnapshot() {
    return {
      paused,
      isDark: resolveIsDark(),
      showingTitleB: showingVariant === 'B',
      audioEnabled: audio.isEnabled,
      config: JSON.parse(JSON.stringify(config)),
    };
  }

  resize();
  document.fonts?.ready?.then(() => {
    if (!disposed) {
      layoutTitles(true);
      renderFrame(0);
    }
  });

  postProcessor.prepare(bgScene, camera).then(() => {
    if (!disposed) {
      renderFrame(0.016);
      ensureLoop();
    }
  }).catch(() => {
    if (!disposed) {
      renderFrame(0.016);
      ensureLoop();
    }
  });

  return {
    setConfig,
    applyPreset,
    triggerTitleReveal,
    triggerTitleMorph,
    triggerBgMorph,
    triggerProseShed,
    setPaused(val) {
      paused = Boolean(val);
      if (paused) {
        audio.silence();
        renderFrame(0);
      } else {
        lastFrameMs = 0;
        ensureLoop();
      }
      emitState();
    },
    setTheme(theme) {
      config.theme = theme;
      renderFrame(0);
      emitState();
    },
    getConfig() {
      return JSON.parse(JSON.stringify(config));
    },
    getState: getStateSnapshot,
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointermove', onCanvasPointerMove);
      canvas.removeEventListener('pointerdown', onCanvasPointerDown);
      canvas.removeEventListener('pointerup', onCanvasPointerUp);
      document.body.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      systemDark.removeEventListener('change', onThemeChange);
      reducedMotion.removeEventListener('change', onThemeChange);
      audio.dispose();
      bgLayer.dispose();
      postProcessor.dispose();
      titleMeshA.dispose();
      titleMeshB.dispose();
      particleMorph.dispose();
      ribbonTransition.dispose();
      proseShedder.dispose();
      centerArtifacts.dispose();
      css3d.dispose();
      renderer.dispose();
      canvas.remove();
      css3dOverlay.remove();
    },
  };
}
