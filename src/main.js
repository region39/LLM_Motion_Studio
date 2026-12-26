import { createMotionStage, DEFAULT_CONFIG } from './engine/index.js';
import {
  PRESETS,
  BG_SCENES,
  BG_MORPHS,
  TITLE_REVEALS,
  PARTICLE_MORPHS,
  RIBBON_TRANSITIONS,
  CENTER_ARTIFACTS,
  LOGO_STYLES,
  LOGO_RENDER_MODES,
  TITLE_FONTS,
  TITLE_STYLES,
} from './presets.js';
import {
  serializeConfig,
  generateAgentPrompt,
  encodeConfigToHash,
  decodeConfigFromHash,
} from './exporter.js';

const $ = (id) => document.getElementById(id);

const STORAGE_KEY = 'motion_studio_state_v1';

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { activePresetId: PRESETS[0].id, perPresetText: {}, drafts: [] };
    const parsed = JSON.parse(raw);
    return {
      activePresetId: PRESETS.some((p) => p.id === parsed.activePresetId) ? parsed.activePresetId : PRESETS[0].id,
      perPresetText: parsed.perPresetText && typeof parsed.perPresetText === 'object' ? parsed.perPresetText : {},
      drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
    };
  } catch {
    return { activePresetId: PRESETS[0].id, perPresetText: {}, drafts: [] };
  }
}

const savedState = loadSavedState();
let persistTimer = null;
function formatClock(date = new Date()) {
  return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function writeSavedState(showClock = true) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      activePresetId: savedState.activePresetId,
      perPresetText: savedState.perPresetText,
      drafts: savedState.drafts,
      lastUpdated: Date.now(),
    }));
    if (showClock && $('text-save-status')) {
      $('text-save-status').textContent = `Сохранено в ${formatClock()}`;
    }
  } catch {
    if ($('text-save-status')) $('text-save-status').textContent = 'Не удалось сохранить в localStorage';
  }
}

function schedulePersistCurrentText() {
  const cfg = stage.getConfig();
  savedState.activePresetId = activePresetId;
  savedState.perPresetText[activePresetId] = {
    background: { textAvoid: cfg.background.textAvoid ?? 0 },
    typography: {
      titleA: cfg.typography.titleA,
      titleB: cfg.typography.titleB,
      fontFamily: cfg.typography.fontFamily,
      style: cfg.typography.style,
      aura: cfg.typography.aura,
      roughness: cfg.typography.roughness,
      useCustomColor: Boolean(cfg.typography.useCustomColor),
      color: cfg.typography.color,
    },
    prose: {
      lead: cfg.prose.lead,
      body: cfg.prose.body,
      chips: [...(cfg.prose.chips || [])],
      useCustomColors: Boolean(cfg.prose.useCustomColors),
      leadColor: cfg.prose.leadColor,
      bodyColor: cfg.prose.bodyColor,
    },
  };
  if ($('text-save-status')) $('text-save-status').textContent = 'Сохранение…';
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => writeSavedState(true), 200);
}

function buildPresetPayload(preset) {
  const override = savedState.perPresetText[preset.id];
  if (!override) return preset;
  return {
    ...preset,
    background: { ...preset.background, ...(override.background || {}) },
    typography: { ...preset.typography, ...(override.typography || {}) },
    prose: {
      ...preset.prose,
      ...(override.prose || {}),
      chips: Array.isArray(override.prose?.chips) ? [...override.prose.chips] : [...preset.prose.chips],
    },
  };
}

const hashConfig = decodeConfigFromHash(location.hash);
let activePresetId = hashConfig ? PRESETS[0].id : savedState.activePresetId;
const initialPresetBase = PRESETS.find((p) => p.id === activePresetId) || PRESETS[0];
const initialPreset = hashConfig ? initialPresetBase : buildPresetPayload(initialPresetBase);
const initialConfig = hashConfig
  ? { ...DEFAULT_CONFIG, ...hashConfig }
  : {
      ...DEFAULT_CONFIG,
      background: { ...DEFAULT_CONFIG.background, ...initialPreset.background },
      typography: { ...DEFAULT_CONFIG.typography, ...initialPreset.typography },
      artifact: { ...DEFAULT_CONFIG.artifact, ...initialPreset.artifact },
      prose: { ...initialPreset.prose, chips: [...initialPreset.prose.chips] },
      theme: (() => {
        try {
          const saved = localStorage.getItem('color-scheme');
          return saved === 'light' || saved === 'dark' ? saved : 'dark';
        } catch {
          return 'dark';
        }
      })(),
    };

const stage = createMotionStage($('motion-stage'), initialConfig);
let exportView = 'prompt';
let autoplayTimer = null;

// Sync <meta name="color-scheme"> with selected theme
function applyMetaTheme(theme) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.content = theme === 'system' ? 'light dark' : theme;
  }
  try {
    if (theme === 'system') localStorage.removeItem('color-scheme');
    else localStorage.setItem('color-scheme', theme);
  } catch {}
}
applyMetaTheme(initialConfig.theme);

let toastTimer = null;
function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
}

// ── Populate Static Options & Galleries ─────────────────────────────────────
function fillSelect(el, items, labelFn = (x) => x.name, valFn = (x) => x.id) {
  el.innerHTML = '';
  for (const item of items) {
    const opt = document.createElement('option');
    opt.value = String(valFn(item));
    opt.textContent = labelFn(item);
    el.append(opt);
  }
}

fillSelect($('select-reveal-mode'), TITLE_REVEALS, (x) => `${x.name} (${x.key})`);
fillSelect($('select-bg-scene'), BG_SCENES, (x) => `${x.id}. ${x.name}`);
fillSelect($('select-bg-morph'), BG_MORPHS, (x) => `${x.id}. ${x.name}`);
fillSelect($('select-artifact'), CENTER_ARTIFACTS, (x) => `${x.name} — ${x.desc}`, (x) => x.id);
fillSelect($('select-logo-style'), LOGO_STYLES, (x) => x.name, (x) => x.id);
fillSelect($('select-logo-mode'), LOGO_RENDER_MODES, (x) => x.name, (x) => x.id);
fillSelect($('select-font-family'), TITLE_FONTS, (x) => x.name, (x) => x.id);
fillSelect($('select-title-style'), TITLE_STYLES, (x) => x.name, (x) => x.id);

function refreshMorphStyleSelect(type, selectedStyle) {
  const list = type === 'ribbons' ? RIBBON_TRANSITIONS : PARTICLE_MORPHS;
  fillSelect($('select-morph-style'), list, (x) => `${x.id}. ${x.name}`);
  $('select-morph-style').value = String(selectedStyle);
}

// Preset cards + bottom dock
const presetGrid = $('preset-grid');
const bottomDock = $('bottom-dock');
PRESETS.forEach((preset) => {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'preset-card';
  card.dataset.preset = preset.id;
  card.innerHTML = `
    <span class="preset-swatch" style="background:${preset.swatch}"></span>
    <span class="preset-meta">
      <strong>${preset.label}</strong>
      <span>${preset.shortDesc}</span>
    </span>
  `;
  card.addEventListener('click', () => selectPreset(preset.id));
  presetGrid.append(card);

  const dock = document.createElement('button');
  dock.type = 'button';
  dock.className = 'dock-item';
  dock.dataset.preset = preset.id;
  dock.innerHTML = `<span class="dock-dot" style="background:${preset.swatch}"></span><span>${preset.label}</span>`;
  dock.addEventListener('click', () => selectPreset(preset.id));
  bottomDock.append(dock);
});

function buildChipGrid(containerId, items, onPick) {
  const container = $(containerId);
  items.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-btn';
    btn.dataset.id = String(item.id);
    btn.textContent = item.name;
    btn.title = item.desc || item.key;
    btn.addEventListener('click', () => onPick(item));
    container.append(btn);
  });
}

buildChipGrid('reveal-grid', TITLE_REVEALS, (item) => {
  stage.setConfig({ typography: { revealMode: item.id } });
  stage.triggerTitleReveal(item.id);
});

buildChipGrid('particle-morph-grid', PARTICLE_MORPHS, (item) => {
  stage.setConfig({ typography: { morphType: 'particles', morphStyle: item.id } });
  stage.triggerTitleMorph('particles', item.id);
});

buildChipGrid('ribbon-morph-grid', RIBBON_TRANSITIONS, (item) => {
  stage.setConfig({ typography: { morphType: 'ribbons', morphStyle: item.id } });
  stage.triggerTitleMorph('ribbons', item.id);
});

buildChipGrid('bg-morph-grid', BG_MORPHS, (item) => {
  stage.triggerBgMorph(item.id);
});

function selectPreset(id) {
  const basePreset = PRESETS.find((p) => p.id === id);
  if (!basePreset) return;
  activePresetId = id;
  savedState.activePresetId = id;
  writeSavedState(false);
  stage.applyPreset(buildPresetPayload(basePreset), { animate: true });
  updateActiveMarkers();
}

function renderDraftList() {
  const listEl = $('draft-list');
  if (!listEl) return;
  listEl.innerHTML = '';
  if (!savedState.drafts.length) {
    const empty = document.createElement('div');
    empty.className = 'save-status';
    empty.textContent = 'Сохранённых черновиков пока нет';
    listEl.append(empty);
    return;
  }
  savedState.drafts.forEach((draft) => {
    const row = document.createElement('div');
    row.className = 'draft-item';
    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'draft-load';
    const strong = document.createElement('strong');
    strong.textContent = draft.name || 'Черновик';
    const meta = document.createElement('span');
    meta.textContent = draft.savedAt || '';
    loadBtn.append(strong, meta);
    loadBtn.addEventListener('click', () => {
      stage.setConfig({
        background: { ...(draft.background || {}) },
        typography: {
          titleA: draft.typography?.titleA ?? '',
          titleB: draft.typography?.titleB ?? '',
          ...(draft.typography?.useCustomColor !== undefined ? { useCustomColor: draft.typography.useCustomColor } : {}),
          ...(draft.typography?.color ? { color: draft.typography.color } : {}),
        },
        prose: {
          lead: draft.prose?.lead ?? '',
          body: draft.prose?.body ?? '',
          chips: Array.isArray(draft.prose?.chips) ? [...draft.prose.chips] : [],
          ...(draft.prose?.useCustomColors !== undefined ? { useCustomColors: draft.prose.useCustomColors } : {}),
          ...(draft.prose?.leadColor ? { leadColor: draft.prose.leadColor } : {}),
          ...(draft.prose?.bodyColor ? { bodyColor: draft.prose.bodyColor } : {}),
        },
      });
      stage.triggerTitleReveal();
      schedulePersistCurrentText();
      showToast(`Загружен черновик «${draft.name}»`);
    });
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'draft-del';
    delBtn.textContent = '×';
    delBtn.title = 'Удалить черновик';
    delBtn.addEventListener('click', () => {
      savedState.drafts = savedState.drafts.filter((d) => d.id !== draft.id);
      writeSavedState(false);
      renderDraftList();
    });
    row.append(loadBtn, delBtn);
    listEl.append(row);
  });
}

function updateActiveMarkers() {
  document.querySelectorAll('[data-preset]').forEach((el) => {
    el.classList.toggle('active', el.dataset.preset === activePresetId);
  });
}

function refreshExport() {
  const cfg = stage.getConfig();
  $('export-preview').textContent = exportView === 'prompt'
    ? generateAgentPrompt(cfg)
    : JSON.stringify(serializeConfig(cfg), null, 2);
}

function syncUI(snap) {
  const cfg = snap.config;
  $('theme-select').value = cfg.theme;
  $('pause-toggle').textContent = snap.paused ? 'Старт' : 'Пауза';
  $('sound-label').textContent = snap.audioEnabled ? 'Звук: вкл' : 'Звук: выкл';

  const setFieldValue = (id, val) => {
    const el = $(id);
    if (document.activeElement !== el) el.value = val;
  };
  setFieldValue('input-title-a', cfg.typography.titleA);
  setFieldValue('input-title-b', cfg.typography.titleB);
  setFieldValue('input-lead', cfg.prose.lead);
  setFieldValue('input-prose', cfg.prose.body);
  setFieldValue('input-chips', (cfg.prose.chips || []).join(' / '));

  $('select-reveal-mode').value = String(cfg.typography.revealMode);
  $('select-morph-type').value = cfg.typography.morphType;
  refreshMorphStyleSelect(cfg.typography.morphType, cfg.typography.morphStyle);
  $('range-reveal-dur').value = String(cfg.typography.revealDuration);
  $('val-reveal-dur').textContent = `${cfg.typography.revealDuration.toFixed(2)}с`;
  $('range-morph-dur').value = String(cfg.typography.morphDuration);
  $('val-morph-dur').textContent = `${cfg.typography.morphDuration.toFixed(2)}с`;
  $('range-font-scale').value = String(cfg.typography.fontScale);
  $('val-font-scale').textContent = cfg.typography.fontScale.toFixed(2);
  $('select-direction').value = String(cfg.typography.direction);
  $('select-font-family').value = cfg.typography.fontFamily || 'unbounded';
  $('select-title-style').value = cfg.typography.style || 'aura-glow';
  const auraVal = cfg.typography.aura ?? 1.05;
  $('range-title-aura').value = String(auraVal);
  $('val-title-aura').textContent = `${Math.round(auraVal * 100)}%`;
  const roughVal = cfg.typography.roughness ?? 0.22;
  $('range-title-roughness').value = String(roughVal);
  $('val-title-roughness').textContent = `${Math.round(roughVal * 100)}%`;
  const customTextOn = Boolean(cfg.typography.useCustomColor || cfg.prose.useCustomColors);
  $('chk-custom-text-colors').checked = customTextOn;
  $('color-title').value = cfg.typography.color || '#7dd3fc';
  $('color-lead').value = cfg.prose.leadColor || '#f2f8ff';
  $('color-body').value = cfg.prose.bodyColor || '#9db4d8';
  $('custom-text-colors-row').style.opacity = customTextOn ? '1' : '0.45';
  const avoidVal = cfg.background.textAvoid ?? 0;
  $('range-text-avoid').value = String(avoidVal);
  $('val-text-avoid').textContent = `${Math.round(avoidVal * 100)}%`;

  $('select-bg-scene').value = String(cfg.background.scene);
  $('select-bg-morph').value = String(cfg.background.morphPass);
  $('chk-custom-colors').checked = Boolean(cfg.background.useCustomColors);
  $('color-low').value = cfg.background.colorLow;
  $('color-high').value = cfg.background.colorHigh;
  $('custom-colors-row').style.opacity = cfg.background.useCustomColors ? '1' : '0.45';

  $('select-artifact').value = cfg.artifact.kind;
  $('logo-settings').hidden = cfg.artifact.kind !== 'logo';
  $('select-logo-style').value = cfg.artifact.logoStyle || 'card-stack';
  $('select-logo-mode').value = cfg.artifact.logoRenderMode || 'neon-mask';
  setFieldValue('input-logo-label', cfg.artifact.logoLabel || '');
  $('chk-nebula').checked = Boolean(cfg.artifact.nebula);
  $('chk-autoplay').checked = Boolean(cfg.autoplay);

  $('range-bg-particles').value = String(cfg.background.particles);
  $('val-bg-particles').textContent = `${Math.round(cfg.background.particles * 100)}%`;
  $('range-starfield').value = String(cfg.background.starfield);
  $('val-starfield').textContent = `${Math.round(cfg.background.starfield * 100)}%`;
  $('range-bloom').value = String(cfg.postprocess.bloom);
  $('val-bloom').textContent = cfg.postprocess.bloom.toFixed(2);
  $('range-vignette').value = String(cfg.postprocess.vignette);
  $('val-vignette').textContent = cfg.postprocess.vignette.toFixed(2);
  $('range-speed').value = String(cfg.camera.speed);
  $('val-speed').textContent = `${cfg.camera.speed.toFixed(2)}×`;
  $('range-parallax').value = String(cfg.camera.pointerStrength);
  $('val-parallax').textContent = cfg.camera.pointerStrength.toFixed(2);

  document.querySelectorAll('#reveal-grid .chip-btn').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.id) === cfg.typography.revealMode);
  });
  document.querySelectorAll('#particle-morph-grid .chip-btn').forEach((b) => {
    b.classList.toggle('active', cfg.typography.morphType === 'particles' && Number(b.dataset.id) === cfg.typography.morphStyle);
  });
  document.querySelectorAll('#ribbon-morph-grid .chip-btn').forEach((b) => {
    b.classList.toggle('active', cfg.typography.morphType === 'ribbons' && Number(b.dataset.id) === cfg.typography.morphStyle);
  });
  document.querySelectorAll('#bg-morph-grid .chip-btn').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.id) === cfg.background.morphPass);
  });

  updateActiveMarkers();
  refreshExport();
}

stage.subscribe(syncUI);
syncUI(stage.getState());
renderDraftList();
if (Object.keys(savedState.perPresetText).length > 0 && $('text-save-status')) {
  $('text-save-status').textContent = 'Загружены сохранённые тексты';
}

// Autoplay cycle
function syncAutoplay(enabled) {
  clearInterval(autoplayTimer);
  autoplayTimer = null;
  if (enabled) {
    autoplayTimer = setInterval(() => {
      if (stage.getState().paused || document.hidden) return;
      const idx = PRESETS.findIndex((p) => p.id === activePresetId);
      const next = PRESETS[(idx + 1) % PRESETS.length];
      selectPreset(next.id);
    }, 6000);
  }
}

// ── Wheel Preset Navigation ─────────────────────────────────────────────────
let lastWheelAt = 0;
window.addEventListener('wheel', (e) => {
  if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) < 6) return;
  if (e.target.closest('#constructor-drawer, .bottom-dock, .hud-topbar')) return;
  const now = performance.now();
  if (now - lastWheelAt < 450) return;
  lastWheelAt = now;
  const dir = Math.sign(e.deltaY);
  const idx = PRESETS.findIndex((p) => p.id === activePresetId);
  const next = PRESETS[(idx + dir + PRESETS.length) % PRESETS.length];
  selectPreset(next.id);
}, { passive: true });

// ── Top Bar Controls ────────────────────────────────────────────────────────
$('act-bg-morph').addEventListener('click', () => stage.triggerBgMorph());
$('act-reveal').addEventListener('click', () => stage.triggerTitleReveal());
$('act-morph').addEventListener('click', () => stage.triggerTitleMorph());
$('act-shed').addEventListener('click', () => stage.triggerProseShed());
$('panel-shed-btn').addEventListener('click', () => stage.triggerProseShed());

$('theme-select').addEventListener('change', (e) => {
  const theme = e.target.value;
  applyMetaTheme(theme);
  stage.setTheme(theme);
});

$('sound-toggle').addEventListener('click', () => {
  const next = !stage.getConfig().audio.enabled;
  stage.setConfig({ audio: { enabled: next } });
});

$('pause-toggle').addEventListener('click', () => {
  stage.setPaused(!stage.getState().paused);
});

const drawer = $('constructor-drawer');
function syncDrawerBodyClass() {
  document.body.classList.toggle('drawer-open', !drawer.classList.contains('closed'));
}
syncDrawerBodyClass();
$('drawer-toggle').addEventListener('click', () => {
  const willClose = !drawer.classList.contains('closed');
  drawer.classList.toggle('closed', willClose);
  $('drawer-toggle').setAttribute('aria-expanded', String(!willClose));
  syncDrawerBodyClass();
});

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    $('drawer-toggle').click();
  }
});

// ── Tabs ────────────────────────────────────────────────────────────────────
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const active = b.dataset.tab === tab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      const active = p.dataset.panel === tab;
      p.classList.toggle('active', active);
      p.hidden = !active;
    });
    if (tab === 'export') refreshExport();
  });
});

// ── Text Tab Bindings ───────────────────────────────────────────────────────
$('input-title-a').addEventListener('input', (e) => {
  stage.setConfig({ typography: { titleA: e.target.value } });
  schedulePersistCurrentText();
});
$('input-title-b').addEventListener('input', (e) => {
  stage.setConfig({ typography: { titleB: e.target.value } });
  schedulePersistCurrentText();
});
$('input-lead').addEventListener('input', (e) => {
  stage.setConfig({ prose: { lead: e.target.value } });
  schedulePersistCurrentText();
});
$('input-prose').addEventListener('input', (e) => {
  stage.setConfig({ prose: { body: e.target.value } });
  schedulePersistCurrentText();
});
$('input-chips').addEventListener('input', (e) => {
  const chips = e.target.value.split('/').map((s) => s.trim()).filter(Boolean).slice(0, 6);
  stage.setConfig({ prose: { chips } });
  schedulePersistCurrentText();
});
$('input-chips').addEventListener('blur', (e) => {
  e.target.value = (stage.getConfig().prose.chips || []).join(' / ');
});

$('btn-save-draft').addEventListener('click', () => {
  const cfg = stage.getConfig();
  const basePreset = PRESETS.find((p) => p.id === activePresetId);
  const draft = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cfg.typography.titleA?.trim() || basePreset?.label || 'Черновик',
    savedAt: `${new Date().toLocaleDateString('ru-RU')} ${formatClock()}`,
    presetId: activePresetId,
    background: { textAvoid: cfg.background.textAvoid ?? 0 },
    typography: {
      titleA: cfg.typography.titleA,
      titleB: cfg.typography.titleB,
      fontFamily: cfg.typography.fontFamily,
      style: cfg.typography.style,
      aura: cfg.typography.aura,
      roughness: cfg.typography.roughness,
      useCustomColor: Boolean(cfg.typography.useCustomColor),
      color: cfg.typography.color,
    },
    prose: {
      lead: cfg.prose.lead,
      body: cfg.prose.body,
      chips: [...(cfg.prose.chips || [])],
      useCustomColors: Boolean(cfg.prose.useCustomColors),
      leadColor: cfg.prose.leadColor,
      bodyColor: cfg.prose.bodyColor,
    },
  };
  savedState.drafts.unshift(draft);
  savedState.drafts = savedState.drafts.slice(0, 15);
  writeSavedState(true);
  renderDraftList();
  showToast(`Черновик «${draft.name}» сохранён`);
});

$('btn-reset-preset-text').addEventListener('click', () => {
  const basePreset = PRESETS.find((p) => p.id === activePresetId);
  if (!basePreset) return;
  delete savedState.perPresetText[activePresetId];
  writeSavedState(false);
  stage.setConfig({
    background: { textAvoid: 0 },
    typography: {
      titleA: basePreset.typography.titleA,
      titleB: basePreset.typography.titleB,
      useCustomColor: false,
    },
    prose: {
      lead: basePreset.prose.lead,
      body: basePreset.prose.body,
      chips: [...basePreset.prose.chips],
      useCustomColors: false,
    },
  });
  stage.triggerTitleReveal();
  if ($('text-save-status')) $('text-save-status').textContent = 'Восстановлен исходный текст пресета';
  showToast('Текст пресета сброшен');
});

$('select-reveal-mode').addEventListener('change', (e) => {
  const mode = Number(e.target.value);
  stage.setConfig({ typography: { revealMode: mode } });
  stage.triggerTitleReveal(mode);
});
$('select-morph-type').addEventListener('change', (e) => {
  const type = e.target.value;
  stage.setConfig({ typography: { morphType: type, morphStyle: 0 } });
  stage.triggerTitleMorph(type, 0);
});
$('select-morph-style').addEventListener('change', (e) => {
  const style = Number(e.target.value);
  const type = stage.getConfig().typography.morphType;
  stage.setConfig({ typography: { morphStyle: style } });
  stage.triggerTitleMorph(type, style);
});
$('range-reveal-dur').addEventListener('input', (e) => {
  stage.setConfig({ typography: { revealDuration: Number(e.target.value) } });
});
$('range-morph-dur').addEventListener('input', (e) => {
  stage.setConfig({ typography: { morphDuration: Number(e.target.value) } });
});
$('range-font-scale').addEventListener('input', (e) => {
  stage.setConfig({ typography: { fontScale: Number(e.target.value) } });
});
$('select-direction').addEventListener('change', (e) => {
  stage.setConfig({ typography: { direction: Number(e.target.value) } });
});
$('select-font-family').addEventListener('change', (e) => {
  stage.setConfig({ typography: { fontFamily: e.target.value } });
  schedulePersistCurrentText();
});
$('select-title-style').addEventListener('change', (e) => {
  stage.setConfig({ typography: { style: e.target.value } });
  schedulePersistCurrentText();
});
$('range-title-aura').addEventListener('input', (e) => {
  stage.setConfig({ typography: { aura: Number(e.target.value) } });
  schedulePersistCurrentText();
});
$('range-title-roughness').addEventListener('input', (e) => {
  stage.setConfig({ typography: { roughness: Number(e.target.value) } });
  schedulePersistCurrentText();
});
$('chk-custom-text-colors').addEventListener('change', (e) => {
  const on = e.target.checked;
  stage.setConfig({
    typography: { useCustomColor: on },
    prose: { useCustomColors: on },
  });
  schedulePersistCurrentText();
});
$('color-title').addEventListener('input', (e) => {
  stage.setConfig({ typography: { useCustomColor: true, color: e.target.value } });
  schedulePersistCurrentText();
});
$('color-lead').addEventListener('input', (e) => {
  stage.setConfig({ prose: { useCustomColors: true, leadColor: e.target.value } });
  schedulePersistCurrentText();
});
$('color-body').addEventListener('input', (e) => {
  stage.setConfig({ prose: { useCustomColors: true, bodyColor: e.target.value } });
  schedulePersistCurrentText();
});
$('range-text-avoid').addEventListener('input', (e) => {
  stage.setConfig({ background: { textAvoid: Number(e.target.value) } });
  schedulePersistCurrentText();
});

$('btn-play-reveal').addEventListener('click', () => stage.triggerTitleReveal());
$('btn-play-morph').addEventListener('click', () => stage.triggerTitleMorph());
$('btn-play-shed').addEventListener('click', () => stage.triggerProseShed());

// ── Scene Tab Bindings ──────────────────────────────────────────────────────
$('select-bg-scene').addEventListener('change', (e) => {
  const scene = Number(e.target.value);
  stage.triggerBgMorph(stage.getConfig().background.morphPass, scene);
});
$('select-bg-morph').addEventListener('change', (e) => {
  const pass = Number(e.target.value);
  stage.setConfig({ background: { morphPass: pass } });
  stage.triggerBgMorph(pass);
});
$('btn-play-bg-morph').addEventListener('click', () => stage.triggerBgMorph());

$('chk-custom-colors').addEventListener('change', (e) => {
  stage.setConfig({ background: { useCustomColors: e.target.checked } });
});
$('color-low').addEventListener('input', (e) => {
  stage.setConfig({ background: { useCustomColors: true, colorLow: e.target.value } });
});
$('color-high').addEventListener('input', (e) => {
  stage.setConfig({ background: { useCustomColors: true, colorHigh: e.target.value } });
});
$('select-artifact').addEventListener('change', (e) => {
  stage.setConfig({ artifact: { kind: e.target.value } });
});
$('input-logo-file').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    stage.setConfig({ artifact: { kind: 'logo', logoSrc: String(reader.result) } });
    showToast(`Логотип «${file.name}» загружен`);
  };
  reader.readAsDataURL(file);
  e.target.value = '';
});
$('btn-logo-sample').addEventListener('click', () => {
  stage.setConfig({ artifact: { kind: 'logo', logoSrc: './sample-logo.svg' } });
  showToast('Загружен пример логотипа');
});
$('select-logo-style').addEventListener('change', (e) => {
  stage.setConfig({ artifact: { logoStyle: e.target.value } });
});
$('select-logo-mode').addEventListener('change', (e) => {
  stage.setConfig({ artifact: { logoRenderMode: e.target.value } });
});
$('input-logo-label').addEventListener('input', (e) => {
  stage.setConfig({ artifact: { logoLabel: e.target.value } });
});
$('chk-nebula').addEventListener('change', (e) => {
  stage.setConfig({ artifact: { nebula: e.target.checked } });
});
$('chk-autoplay').addEventListener('change', (e) => {
  stage.setConfig({ autoplay: e.target.checked });
  syncAutoplay(e.target.checked);
});
$('range-bg-particles').addEventListener('input', (e) => {
  stage.setConfig({ background: { particles: Number(e.target.value) } });
});
$('range-starfield').addEventListener('input', (e) => {
  stage.setConfig({ background: { starfield: Number(e.target.value) } });
});
$('range-bloom').addEventListener('input', (e) => {
  stage.setConfig({ postprocess: { bloom: Number(e.target.value) } });
});
$('range-vignette').addEventListener('input', (e) => {
  stage.setConfig({ postprocess: { vignette: Number(e.target.value) } });
});
$('range-speed').addEventListener('input', (e) => {
  stage.setConfig({ camera: { speed: Number(e.target.value) } });
});
$('range-parallax').addEventListener('input', (e) => {
  stage.setConfig({ camera: { pointerStrength: Number(e.target.value) } });
});

// ── Export Tab Bindings ─────────────────────────────────────────────────────
document.querySelectorAll('[data-export-view]').forEach((btn) => {
  btn.addEventListener('click', () => {
    exportView = btn.dataset.exportView;
    document.querySelectorAll('[data-export-view]').forEach((b) => {
      b.classList.toggle('active', b.dataset.exportView === exportView);
    });
    refreshExport();
  });
});

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
  } catch {
    showToast('Не удалось скопировать — выделите текст вручную');
  }
}

$('btn-copy-prompt').addEventListener('click', () => {
  copyText(generateAgentPrompt(stage.getConfig()), 'Промпт для агента скопирован');
});
$('btn-copy-json').addEventListener('click', () => {
  copyText(JSON.stringify(serializeConfig(stage.getConfig()), null, 2), 'JSON-конфиг скопирован');
});
$('btn-download-json').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(serializeConfig(stage.getConfig()), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `motion-preset-${activePresetId}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Файл JSON скачан');
});
$('btn-copy-link').addEventListener('click', () => {
  const hash = encodeConfigToHash(stage.getConfig());
  const url = `${location.origin}${location.pathname}${hash}`;
  history.replaceState(null, '', hash);
  copyText(url, 'Ссылка с пресетом скопирована');
});
$('btn-apply-import').addEventListener('click', () => {
  try {
    const parsed = JSON.parse($('import-json').value.trim());
    stage.setConfig(parsed);
    if (parsed.theme) applyMetaTheme(parsed.theme);
    stage.triggerTitleReveal();
    showToast('JSON-конфиг применён');
  } catch {
    showToast('Ошибка: некорректный JSON');
  }
});

// Trigger initial title reveal on load
setTimeout(() => stage.triggerTitleReveal(initialConfig.typography.revealMode), 120);
