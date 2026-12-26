import {
  BG_SCENES,
  BG_MORPHS,
  TITLE_REVEALS,
  PARTICLE_MORPHS,
  RIBBON_TRANSITIONS,
  CENTER_ARTIFACTS,
} from './presets.js';

function lookupName(list, id) {
  return list.find((item) => item.id === id)?.key || String(id);
}

export function serializeConfig(config) {
  return {
    version: 1,
    theme: config.theme,
    background: {
      scene: config.background.scene,
      morphPass: config.background.morphPass,
      particles: Number(config.background.particles.toFixed(2)),
      starfield: Number(config.background.starfield.toFixed(2)),
      useCustomColors: Boolean(config.background.useCustomColors),
      colorLow: config.background.colorLow,
      colorHigh: config.background.colorHigh,
      textAvoid: Number((config.background.textAvoid ?? 0).toFixed(2)),
    },
    typography: {
      titleA: config.typography.titleA,
      titleB: config.typography.titleB,
      fontScale: Number(config.typography.fontScale.toFixed(2)),
      fontFamily: config.typography.fontFamily || 'unbounded',
      style: config.typography.style || 'aura-glow',
      aura: Number((config.typography.aura ?? 1.05).toFixed(2)),
      roughness: Number((config.typography.roughness ?? 0.22).toFixed(2)),
      revealMode: config.typography.revealMode,
      morphType: config.typography.morphType,
      morphStyle: config.typography.morphStyle,
      morphDuration: Number(config.typography.morphDuration.toFixed(2)),
      revealDuration: Number(config.typography.revealDuration.toFixed(2)),
      direction: config.typography.direction,
      useCustomColor: Boolean(config.typography.useCustomColor),
      color: config.typography.color || '#7dd3fc',
    },
    prose: {
      lead: config.prose.lead,
      body: config.prose.body,
      chips: config.prose.chips || [],
      useCustomColors: Boolean(config.prose.useCustomColors),
      leadColor: config.prose.leadColor || '#f2f8ff',
      bodyColor: config.prose.bodyColor || '#9db4d8',
    },
    artifact: {
      kind: config.artifact.kind,
      nebula: Boolean(config.artifact.nebula),
      scale: Number(config.artifact.scale.toFixed(2)),
      ...(config.artifact.kind === 'logo' ? {
        logoSrc: String(config.artifact.logoSrc || '').startsWith('data:')
          ? '<your-logo-url.png>'
          : (config.artifact.logoSrc || './sample-logo.svg'),
        logoStyle: config.artifact.logoStyle || 'card-stack',
        logoRenderMode: config.artifact.logoRenderMode || 'neon-mask',
        logoLabel: config.artifact.logoLabel || '',
      } : {}),
    },
    camera: {
      fov: Math.round(config.camera.fov),
      pointerStrength: Number(config.camera.pointerStrength.toFixed(2)),
      speed: Number(config.camera.speed.toFixed(2)),
    },
    postprocess: {
      bloom: Number(config.postprocess.bloom.toFixed(2)),
      vignette: Number(config.postprocess.vignette.toFixed(2)),
    },
    audio: {
      enabled: Boolean(config.audio.enabled),
    },
  };
}

export function generateAgentPrompt(config) {
  const clean = serializeConfig(config);
  const bgKey = lookupName(BG_SCENES, clean.background.scene);
  const morphKey = lookupName(BG_MORPHS, clean.background.morphPass);
  const revealKey = lookupName(TITLE_REVEALS, clean.typography.revealMode);
  const textMorphKey = clean.typography.morphType === 'particles'
    ? lookupName(PARTICLE_MORPHS, clean.typography.morphStyle)
    : lookupName(RIBBON_TRANSITIONS, clean.typography.morphStyle);
  const artifactInfo = CENTER_ARTIFACTS.find((a) => a.id === clean.artifact.kind);

  const requiredFiles = [
    '`src/engine/index.js` — оркестратор `createMotionStage(containerEl, config)`',
    '`src/engine/shaders/common.js` — общие GLSL-функции, палитры `tones()` и `pigment()`',
    '`src/engine/shaders/background.js` — параметрическая 3D-скульптура, 8 морфингов, частицы и звёзды',
    '`src/engine/shaders/postprocess.js` — offscreen mipmap-bloom, преломление, тонмаппинг light/dark',
    '`src/engine/shaders/typography.js` — WebGL-заголовки с разбивкой по буквам, 7 reveal-режимов и Amber Crystal',
    clean.typography.morphType === 'particles'
      ? '`src/engine/shaders/textParticles.js` — морфинг текста на 18 432 частицах (4 хореографии)'
      : '`src/engine/shaders/textRibbons.js` — переход текста на сетке 28×16 (ленты, ламели, плитки)',
    '`src/engine/shaders/proseShed.js` — захват реального DOM-текста (`TreeWalker`+`Range`) и рассыпание в 7 800 частиц',
    '`src/engine/css3dLayer.js` — синхронный `CSS3DRenderer` для лида, абзаца и плашек',
  ];
  if (clean.artifact.kind !== 'none' || clean.artifact.nebula) {
    requiredFiles.push('`src/engine/shaders/artifacts.js` — спиральная туманность и процедурные SDF-объекты');
  } else {
    requiredFiles.push('_(опционально)_ `src/engine/shaders/artifacts.js` — сейчас отключён (`kind: "none"`, `nebula: false`)');
  }
  if (clean.audio.enabled) {
    requiredFiles.push('`src/engine/audioSynth.js` — процедурный FM-синтезатор на Web Audio API');
  } else {
    requiredFiles.push('_(опционально)_ `src/engine/audioSynth.js` — сейчас выключен (`audio.enabled: false`)');
  }

  return `# Внедрение WebGL2-сцены и кинетической типографики (LLM_Motion Studio)

## 1. Задача
Внедри интерактивную процедурную WebGL2-сцену с кинетической типографикой на базе **Three.js + GLSL + CSS3DRenderer** (без видеофайлов, 3D-моделей и аудиофайлов).
Поддерживаются интерактивные жесты: **клик по 3D-заголовку** запускает морфинг текста \`A ↔ B\`, а **колёсико мыши** можно привязать к переключению сцен/пресетов.

## 2. Выбранная конфигурация
- **Тема:** \`${clean.theme}\`
- **Фон:** \`${clean.background.scene}\` (\`${bgKey}\`), переход \`${clean.background.morphPass}\` (\`${morphKey}\`)${clean.background.useCustomColors ? `, кастомные цвета \`${clean.background.colorLow}\` → \`${clean.background.colorHigh}\`` : ', фирменная палитра'}
- **Заголовки:** \`"${clean.typography.titleA}"\` ↔ \`"${clean.typography.titleB}"\`
- **Появление заголовка:** \`${clean.typography.revealMode}\` (\`${revealKey}\`), \`${clean.typography.revealDuration}s\`
- **Морфинг текста:** \`${clean.typography.morphType}\` / стиль \`${clean.typography.morphStyle}\` (\`${textMorphKey}\`), \`${clean.typography.morphDuration}s\`, направление \`${clean.typography.direction}\`
- **Эффекты шрифта:** \`fontFamily: ${clean.typography.fontFamily}\`, \`style: ${clean.typography.style}\`, \`aura: ${clean.typography.aura}\`, \`roughness: ${clean.typography.roughness}\`, \`fontScale: ${clean.typography.fontScale}\`${clean.typography.useCustomColor ? `, цвет заголовка \`${clean.typography.color}\`` : ''}${clean.prose.useCustomColors ? `, цвета лида/абзаца \`${clean.prose.leadColor}\` / \`${clean.prose.bodyColor}\`` : ''}
- **Облёт текста графикой:** \`background.textAvoid: ${clean.background.textAvoid}\` (раздвигает 3D-ленты, частицы и звёзды вокруг центральной текстовой зоны)
- **Центральный 3D-объект:** \`${clean.artifact.kind}\` (${artifactInfo?.name || '—'}), туманность \`nebula: ${clean.artifact.nebula}\`
- **Пост-процессинг:** \`bloom: ${clean.postprocess.bloom}\`, \`vignette: ${clean.postprocess.vignette}\`, параллакс \`${clean.camera.pointerStrength}\`

## 3. Зависимости и файлы движка
\`\`\`bash
npm install three
\`\`\`
Скопируй папку \`src/engine/\` из репозитория [LLM_Motion Studio](https://github.com/region39/LLM_Motion_Studio) (\`git clone https://github.com/region39/LLM_Motion_Studio.git\`). Нужные модули:
${requiredFiles.map((line) => `- ${line}`).join('\n')}

## 4. JSON-конфиг
\`\`\`json
${JSON.stringify(clean, null, 2)}
\`\`\`

## 5. Инициализация в коде
\`\`\`js
import { createMotionStage } from './engine/index.js';

const container = document.getElementById('motion-stage');
const stage = createMotionStage(container, ${JSON.stringify(clean, null, 2)});

// Триггеры анимации по событиям UI (плюс встроенный клик по заголовку → морфинг A↔B):
// stage.triggerTitleReveal(${clean.typography.revealMode});
// stage.triggerTitleMorph('${clean.typography.morphType}', ${clean.typography.morphStyle});
// stage.triggerBgMorph(${clean.background.morphPass});
// stage.triggerProseShed({ body: 'Новый текст абзаца...' });
// stage.setPaused(true / false);
// stage.setTheme('dark' | 'light' | 'system');
// stage.dispose(); // обязательно при unmount
\`\`\`

## 6. Чеклист качества и доступности
- **WebGL2 шейдеры:** не задавать \`glslVersion: THREE.GLSL3\` в \`ShaderMaterial\`, чтобы Three.js сохранил совместимость с \`attribute\`/\`varying\`/\`texture2D\`/\`gl_FragColor\` вместе с \`textureLod\`, \`textureGrad\`, \`fwidth\` и \`gl_VertexID\`.
- **DPR и производительность:** потолок разрешения \`<= 2.15 Мп\` на десктопе (\`dpr <= 1.75\`) и \`<= 1.05 Мп\` на мобильных; остановка цикла при \`visibilitychange\`, \`IntersectionObserver\` вне экрана и \`webglcontextlost\`.
- **Доступность:** обязательно оставить видимую кнопку «Пауза / Старт» и уважать \`prefers-reduced-motion: reduce\`.
- **Слои и клики:** на контейнере CSS3D держать \`pointer-events: none\`, а интерактивные элементы интерфейса размещать поверх с более высоким \`z-index\`.
`;
}

export function encodeConfigToHash(config) {
  const json = JSON.stringify(serializeConfig(config));
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return '#cfg=' + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeConfigFromHash(hash) {
  if (!hash || !hash.startsWith('#cfg=')) return null;
  try {
    const b64 = hash.slice(5).replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}
