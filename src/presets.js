export const BG_SCENES = [
  { id: 0, key: 'double-caustic', name: 'Двойная каустика', desc: 'Шёлковые петли с перехлёстом' },
  { id: 1, key: 'glass-shutters', name: 'Стеклянные створки', desc: 'Слоистые панели с бликом по фаске' },
  { id: 2, key: 'pleated-rosette', name: 'Металлическая розетта', desc: 'Замкнутые гофрированные складки' },
  { id: 3, key: 'orbital-sphere', name: 'Орбитальная сфера', desc: 'Меридианы с импульсом от полюса к полюсу' },
  { id: 4, key: 'flux-tubes', name: 'Тороидальный узел 2:3', desc: 'Переплетённые потоки со встречным светом' },
  { id: 5, key: 'fault-line', name: 'Призматический разлом', desc: 'Ряды рёбер вдоль линии сдвига' },
  { id: 6, key: 'wave-interference', name: 'Интерференция волн', desc: 'Две волны с живым негативным пространством' },
];

export const BG_MORPHS = [
  { id: 0, key: 'inward-spiral', name: 'Спираль внутрь' },
  { id: 1, key: 'glass-helix', name: 'Туннель рамок' },
  { id: 2, key: 'transverse-tide', name: 'Поперечная волна' },
  { id: 3, key: 'rolling-horizon', name: 'Сетчатый горизонт' },
  { id: 4, key: 'page-turn', name: 'Перелистывание' },
  { id: 5, key: 'light-curtains', name: 'Световые шторы' },
  { id: 6, key: 'grazing-limb', name: 'Касательная дуга' },
  { id: 7, key: 'five-cables', name: 'Пять кабелей' },
];

export const TITLE_REVEALS = [
  { id: -1, key: 'opening-cloud', name: 'Облако точек', desc: 'Переливчатая волна поверх LED-матрицы' },
  { id: 0, key: 'circuit-scan', name: 'Контур + скан', desc: 'Неоновая обводка и наклонный сканер' },
  { id: 1, key: 'signal-bands', name: 'Сигнальные полосы', desc: '17 встречных строк со шлейфом' },
  { id: 2, key: 'quantized-blocks', name: 'Диагональные блоки', desc: 'Мозаика пикселей, собирающаяся в шрифт' },
  { id: 3, key: 'hinged-glyphs', name: '3D-створки букв', desc: 'Поворот каждой буквы вокруг своей оси' },
  { id: 4, key: 'focal-echo', name: 'Фокальное эхо', desc: '5 сходящихся оптических проекций' },
  { id: 5, key: 'depth-stack', name: 'Стопка глубины', desc: 'Сборка букв из Z-пространства' },
];

export const PARTICLE_MORPHS = [
  { id: 0, key: 'ink-sheets', name: 'Листы чернил', desc: 'Тонкие волны ветра из 18 432 частиц' },
  { id: 1, key: 'equalizer-cascade', name: 'Эквалайзер', desc: 'Вертикальный каскад колонками' },
  { id: 2, key: 'braided-strands', name: 'Двойная спираль', desc: 'Две переплетённые нити на разной глубине' },
  { id: 3, key: 'orbital-ring', name: 'Орбитальное кольцо', desc: 'Косой пролёт частиц по орбите' },
];

export const RIBBON_TRANSITIONS = [
  { id: 0, key: 'parallel-ribbons', name: 'Параллельные ленты', desc: 'Ускоряющиеся строки влево/вправо' },
  { id: 1, key: 'vertical-slats', name: 'Вертикальные ламели', desc: 'Волна поворота вертикальных жалюзи' },
  { id: 2, key: 'optical-echo', name: 'Оптическое эхо', desc: 'Глубина с 4 контурными проекциями' },
  { id: 3, key: 'flip-tiles', name: 'Переворот плиток', desc: 'Сетка 28×16 поворачивающихся 3D-плиток' },
];

export const CENTER_ARTIFACTS = [
  { id: 'none', name: 'Нет', desc: 'Чистый фокус на типографике и фоне' },
  { id: 'logo', name: 'Свой логотип', desc: 'Неон-стекло с авто-обрезкой (PNG/SVG)' },
  { id: 'gift', name: 'Подарочные карты', desc: 'Стопка карт с бантом (розовый неон)' },
  { id: 'card', name: 'Карты', desc: '3 стеклянные SDF-пластины с логотипом' },
  { id: 'sim', name: 'Пластины', desc: 'Изометрические слои и дуги глобуса' },
  { id: 'crypto', name: 'Медальоны', desc: '3 парящих круглых жетона на орбите' },
  { id: 'kyt', name: 'Кристалл-сетка', desc: '50 ромбов InstancedMesh и сигнальный узел' },
  { id: 'api', name: 'Чип', desc: 'Стеклянный модуль со световыми дорожками' },
];

export const LOGO_STYLES = [
  { id: 'card-stack', name: 'Стопка карт' },
  { id: 'badge-plate', name: 'Стеклянный значок' },
  { id: 'medallion', name: 'Медальон' },
];

export const LOGO_RENDER_MODES = [
  { id: 'neon-mask', name: 'Неоновая маска (как в оригинале)' },
  { id: 'hologram-outline', name: 'Голограмма-контур' },
  { id: 'color-glass', name: 'Исходный цвет в стекле' },
];

export const TITLE_FONTS = [
  { id: 'unbounded', name: 'Unbounded (дисплейный)', css: '"Unbounded", sans-serif', weight: '600', tracking: -0.02 },
  { id: 'cormorant', name: 'Cormorant (антиква)', css: '"Cormorant Garamond", Georgia, serif', weight: '700', tracking: -0.01 },
  { id: 'oswald', name: 'Oswald (высокий гротеск)', css: '"Oswald", sans-serif', weight: '600', tracking: 0.01 },
  { id: 'montserrat', name: 'Montserrat (широкий)', css: '"Montserrat", sans-serif', weight: '700', tracking: -0.025 },
  { id: 'inter', name: 'Inter (нейтральный)', css: '"Inter", sans-serif', weight: '600', tracking: -0.03 },
];

export const TITLE_STYLES = [
  { id: 'aura-glow', index: 0, name: 'Неоновая аура (цвет фона)' },
  { id: 'liquid-glass', index: 1, name: 'Жидкое стекло' },
  { id: 'chromatic-prism', index: 2, name: 'Хроматическая призма' },
  { id: 'amber-crystal', index: 3, name: 'Янтарный кристалл' },
  { id: 'digital-led', index: 4, name: 'LED-матрица (классика)' },
];

export const PRESETS = [
  {
    id: 'baltic-coast',
    label: 'Балтийский берег',
    shortDesc: 'Unbounded · Неоновая аура · туманность',
    swatch: 'linear-gradient(135deg, #0717ff, #0cbfff)',
    background: { scene: 0, morphPass: 0, particles: 1.0, starfield: 1.0, useCustomColors: false, colorLow: '#0717ff', colorHigh: '#0cbfff' },
    typography: { titleA: 'Янтарный край', titleB: 'Берег Балтики', fontScale: 0.94, fontFamily: 'unbounded', style: 'aura-glow', aura: 1.1, roughness: 0.22, revealMode: 2, morphType: 'particles', morphStyle: 0 },
    artifact: { kind: 'none', nebula: true, scale: 1.0 },
    prose: {
      lead: 'Куршская коса, дюны, хвойные леса и широкие пляжи Балтийского моря в одном путешествии.',
      body: 'Откройте маршруты от Зеленоградска до Светлогорска: закаты над морем, танцующий лес, старинные маяки и неспешные прогулки по променадам.',
      chips: ['Куршская коса', 'Зеленоградск', 'Светлогорск', 'Балтика'],
    },
  },
  {
    id: 'curonian-spit',
    label: 'Куршская коса',
    shortDesc: 'Cormorant · Жидкое стекло · ламели',
    swatch: 'linear-gradient(135deg, #6109ff, #fc1796)',
    background: { scene: 1, morphPass: 1, particles: 0.55, starfield: 0.35, useCustomColors: false, colorLow: '#6109ff', colorHigh: '#fc1796' },
    typography: { titleA: 'Куршская коса', titleB: 'Высота Эфа', fontScale: 1.08, fontFamily: 'cormorant', style: 'liquid-glass', aura: 0.95, roughness: 0.38, revealMode: 1, morphType: 'ribbons', morphStyle: 1 },
    artifact: { kind: 'none', nebula: false, scale: 1.0 },
    prose: {
      lead: 'Узкая песчаная полоса между Балтийским морем и Куршским заливом, включённая в список ЮНЕСКО.',
      body: 'Пологие экотропы ведут через реликтовые боры и Танцующий лес к смотровым площадкам с видом на белые дюны и гладь залива.',
      chips: ['Высота Эфа', 'Танцующий лес', 'Озеро Лебедь', 'Экотропы'],
    },
  },
  {
    id: 'svetlogorsk',
    label: 'Светлогорск',
    shortDesc: 'Cormorant · Неоновая аура · розетта',
    swatch: 'linear-gradient(135deg, #ff152b, #ff870c)',
    background: { scene: 2, morphPass: 4, particles: 0.35, starfield: 0.8, useCustomColors: false, colorLow: '#ff152b', colorHigh: '#ff870c' },
    typography: { titleA: 'Светлогорск', titleB: 'Сосны и виллы', fontScale: 1.12, fontFamily: 'cormorant', style: 'aura-glow', aura: 1.05, roughness: 0.2, revealMode: 3, morphType: 'particles', morphStyle: 1 },
    artifact: { kind: 'none', nebula: false, scale: 1.0 },
    prose: {
      lead: 'Курортный город среди высоких сосен с черепичными виллами, старинными лестницами и тихим берегом.',
      body: 'Прогуляйтесь к водонапорной башне, спуститесь по канатной дороге к морю и послушайте органный концерт в зале у озера Тихое.',
      chips: ['Озеро Тихое', 'Канатная дорога', 'Водонапорная башня', 'Променад'],
    },
  },
  {
    id: 'kant-island',
    label: 'Остров Канта',
    shortDesc: 'Montserrat · Хроматическая призма',
    swatch: 'linear-gradient(135deg, #03a64a, #14ffcf)',
    background: { scene: 3, morphPass: 3, particles: 0.65, starfield: 0.5, useCustomColors: false, colorLow: '#03a64a', colorHigh: '#14ffcf' },
    typography: { titleA: 'Остров Канта', titleB: 'Сердце города', fontScale: 0.98, fontFamily: 'montserrat', style: 'chromatic-prism', aura: 1.0, roughness: 0.32, revealMode: 0, morphType: 'particles', morphStyle: 3 },
    artifact: { kind: 'none', nebula: false, scale: 1.0 },
    prose: {
      lead: 'Зелёный парк в самом центре Калининграда с готическим Кафедральным собором и набережной Преголи.',
      body: 'Рядом раскинулась Рыбная деревня со смотровой башней Маяк — отсюда удобно начинать пешие и речные прогулки по историческим кварталам.',
      chips: ['Кафедральный собор', 'Рыбная деревня', 'Преголя', 'Маяк'],
    },
  },
  {
    id: 'yantarny',
    label: 'Янтарный',
    shortDesc: 'Unbounded · Янтарный кристалл',
    swatch: 'linear-gradient(135deg, #fa5e0b, #ffdb5c)',
    background: { scene: 4, morphPass: 2, particles: 0.6, starfield: 0.45, useCustomColors: false, colorLow: '#fa5e0b', colorHigh: '#ffdb5c' },
    typography: { titleA: 'Янтарный', titleB: 'Солнечный камень', fontScale: 1.0, fontFamily: 'unbounded', style: 'amber-crystal', aura: 1.15, roughness: 0.18, revealMode: 4, morphType: 'particles', morphStyle: 2 },
    artifact: { kind: 'none', nebula: false, scale: 1.0 },
    prose: {
      lead: 'Побережье с самым широким песчаным пляжем региона и знаменитым месторождением балтийского янтаря.',
      body: 'После шторма волны приносят на берег тёплые солнечные камни, а с обзорной площадки открывается панорама карьера и парка имени Беккера.',
      chips: ['Пляж Голубой флаг', 'Парк Беккера', 'Янтарный комбинат', 'Лагуна'],
    },
  },
  {
    id: 'forts-castles',
    label: 'Форты и замки',
    shortDesc: 'Oswald · Жидкое стекло · 3D-плитки',
    swatch: 'linear-gradient(135deg, #f2055e, #ff1f10)',
    background: { scene: 5, morphPass: 5, particles: 0.45, starfield: 0.35, useCustomColors: false, colorLow: '#f2055e', colorHigh: '#ff1f10' },
    typography: { titleA: 'Форты и замки', titleB: 'Живая история', fontScale: 1.06, fontFamily: 'oswald', style: 'liquid-glass', aura: 1.0, roughness: 0.45, revealMode: 5, morphType: 'ribbons', morphStyle: 3 },
    artifact: { kind: 'none', nebula: false, scale: 1.0 },
    prose: {
      lead: 'Кольцо кирпичных фортов XIX века, рыцарские руины и музейные комплексы по всей области.',
      body: 'Посетите форт № 11 «Дёнхофф», замки Шаакен и Нессельбек или отправляйтесь к маяку и каналу в Балтийск за морской историей.',
      chips: ['Форт № 11', 'Замок Шаакен', 'Балтийск', 'Музеи'],
    },
  },
  {
    id: 'baltic-cuisine',
    label: 'Вкусы и маршруты',
    shortDesc: 'Cormorant · Хроматическая призма',
    swatch: 'linear-gradient(135deg, #06f5fa, #a861ff)',
    background: { scene: 6, morphPass: 7, particles: 0.75, starfield: 0.65, useCustomColors: false, colorLow: '#06f5fa', colorHigh: '#a861ff' },
    typography: { titleA: 'Балтийская кухня', titleB: 'Гид по сезонам', fontScale: 1.02, fontFamily: 'cormorant', style: 'chromatic-prism', aura: 1.05, roughness: 0.28, revealMode: -1, morphType: 'ribbons', morphStyle: 2 },
    artifact: { kind: 'none', nebula: false, scale: 1.0 },
    prose: {
      lead: 'Копчёный угорь, строганина из пеламиды, кёнигсбергские клопсы и тёплый марципан.',
      body: 'Планируйте поездки в любое время года: летом — море и фестивали, осенью — тихие леса и термы, зимой — ярмарки и музеи.',
      chips: ['Балтийская рыба', 'Клопсы', 'Марципан', 'Выходные у моря'],
    },
  },
];
