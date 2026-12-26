# LLM_Motion Studio

[![Three.js](https://img.shields.io/badge/Three.js-0.180-0ea5e9?style=flat-square&logo=three.js&logoColor=white)](https://threejs.org/)
[![WebGL2](https://img.shields.io/badge/WebGL2-GLSL-2563eb?style=flat-square)](https://registry.khronos.org/webgl/)
[![Vite](https://img.shields.io/badge/Vite-7-7c3aed?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981?style=flat-square)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-0284c7?style=flat-square)](https://region39.github.io/LLM_Motion_Studio/)

Интерактивная галерея-конструктор процедурной **WebGL2-графики и кинетической типографики** с готовым экспортом конфигурации и промпта для любого ИИ-агента.

Работает целиком в браузере на **Three.js + WebGL2 + GLSL + CSS3DRenderer + Web Audio API** — **без видеофайлов, готовых 3D-моделей и аудиофайлов**.

<p align="center">
  <img src="docs/preview/studio-hero.png" alt="LLM_Motion Studio — интерфейс конструктора и WebGL2-сцена" width="100%" />
</p>

## Галерея пресетов

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/preview/sunset-aura.png" alt="Светлогорск — Неоновая аура" width="100%" /><br />
      <sub><b>Cormorant Garamond · Неоновая аура</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/preview/liquid-glass.png" alt="Куршская коса — Жидкое стекло" width="100%" /><br />
      <sub><b>Cormorant Garamond · Жидкое стекло</b></sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/preview/amber-crystal.png" alt="Янтарный — Янтарный кристалл" width="100%" /><br />
      <sub><b>Unbounded · Янтарный кристалл</b></sub>
    </td>
  </tr>
</table>

## Возможности

- **7 процедурных 3D-скульптур фона** (`double-caustic`, `glass-shutters`, `pleated-rosette`, `orbital-sphere`, `flux-tubes`, `fault-line`, `wave-interference`), до **39 500** частиц потока и **6 800** глубоких звёзд.
- **8 3D-переходов между сценами** (`inward-spiral`, `glass-helix`, `transverse-tide`, `rolling-horizon`, `page-turn`, `light-curtains`, `grazing-limb`, `five-cables`) с преломлением и mipmap-bloom.
- **Облёт текста графикой (`0%..150%`)**: вершинное поле `avoidText()`, плавно раздвигающее и закручивающее ленты, частицы и звёзды вокруг текстового блока.
- **5 кириллических дисплейных шрифтов** (`Unbounded`, `Cormorant Garamond`, `Oswald`, `Montserrat`, `Inter`) с автоматической пересборкой атласа после загрузки `.woff2`.
- **Многоканальный атлас свечения и 5 поверхностей заголовка**: `aura-glow` (неоновая аура в цвет фона), `liquid-glass` (жидкое стекло), `chromatic-prism` (RGB-призма), `amber-crystal` (гранёный кристалл), `digital-led` (LED-матрица) + настройка органической неровности краёв.
- **7 режимов появления заголовка** (`opening-cloud`, `circuit-scan`, `signal-bands`, `quantized-blocks`, `hinged-glyphs`, `focal-echo`, `depth-stack`).
- **Морфинг текста A ↔ B** (по кнопке или клику прямо по 3D-заголовку): 4 хореографии на **18 432 частицах** и 4 ленточных/плиточных перехода на сетке `28×16`.
- **DOM → WebGL частицы**: захват реальных слов из абзаца (`TreeWalker` + `Range`) и рассыпание в **7 800** 3D-частиц.
- **Спиральная туманность (`6 200` звёзд) и процедурные SDF-объекты**: загрузка своего логотипа (`PNG`/`SVG`/`WebP`/`JPG`) с авто-обрезкой, формами (`card-stack`, `badge-plate`, `medallion`) и режимами (`neon-mask`, `hologram-outline`, `color-glass`), плюс `gift`, `card`, `sim`, `crypto`, `kyt`, `api`.
- **Навигация и сохранение**: переключение пресетов колёсиком мыши, переносы строк (`\n`), раздельные цвета текста, светлая/тёмная/системная тема, автосохранение черновиков в `localStorage`.
- **Процедурный FM-синтезатор** (Web Audio API) для звуков переходов.
- **Экспорт «Агенту»**: готовый Markdown-промпт, JSON-конфиг, ссылка `#cfg=...` и импорт JSON.

## Быстрый старт

```bash
git clone https://github.com/region39/LLM_Motion_Studio.git
cd LLM_Motion_Studio
npm install
npm run dev
```

Сборка production-версии:

```bash
npm run build
npm run preview
```

## Перенос сцены в любой проект

1. Настройте сцену, шрифт, эффекты, цвета и тексты в конструкторе.
2. Откройте вкладку **«Агенту»** и нажмите **«Копировать промпт»** (или **«Копировать JSON»**).
3. Скопируйте каталог `src/engine/` в целевой проект и установите зависимость `npm install three`.
4. Передайте скопированный промпт любому ИИ-агенту — в нём уже перечислены нужные модули, JSON-параметры и пример вызова `createMotionStage(container, config)`.

## Архитектура движка

```text
src/engine/
  index.js              # оркестратор createMotionStage(mountEl, config)
  css3dLayer.js         # синхронный CSS3DRenderer для лида, абзаца и плашек
  audioSynth.js         # процедурный Web Audio API FM-синтезатор
  shaders/
    common.js           # GLSL-математика, палитры tones() и pigment()
    background.js       # 7 скульптур flow(), 8 переходов through(), avoidText(), звёзды
    postprocess.js      # offscreen mipmap-bloom, refraction, light/dark tonemap
    typography.js       # RGB glow-атлас, 5 стилей, 7 reveal, органическая неровность
    textParticles.js    # морфинг текста на 18 432 частицах
    textRibbons.js      # переходы текста на сетке 28×16
    proseShed.js        # DOM → WebGL частицы (TreeWalker + Range)
    artifacts.js        # спиральная туманность, свой логотип и SDF-объекты
```

## Contributors

- [@region39](https://github.com/region39) — автор идеи, постановка задачи и публикация
- Antigravity (Google DeepMind) — реверс-инжиниринг графики, реализация WebGL2/GLSL-движка, UI конструктора и документации

## Лицензия

[MIT](LICENSE)
