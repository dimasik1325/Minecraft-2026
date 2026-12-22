// Реестр блоков, предметов и рецептов.
export const B = {
  AIR: 0, TURF: 1, SOIL: 2, SLATE: 3, SAND: 4, WATER: 5, AMBER: 6, CORAL: 7, PLANK: 8, RUBBLE: 9,
  HEAT: 10, COPPER: 11, MOON: 12, CLUSTER: 13, GLASS: 14, LAMP: 15, BRICK: 16, CORE: 17, SNOW: 18,
  BENCH: 19, FORGE: 20, OBE: 21, OBE_LIT: 22, REED: 23, GLOWER: 24, BUSH: 25, VIOLET: 26, WICK: 27,
  MOSS: 28, NEST: 29, VTRUNK: 30, VTURF: 31, POLISH: 32, COPPERB: 33, MOONB: 34, GEMB: 35,
};
const t = (all, top, bottom) => ({ side: all, top: top || all, bottom: bottom || top || all });
// hard — секунды на добычу рукой; tool — подходящий инструмент; tier — минимальный уровень кирки
const D = {
  [B.TURF]: { n: 'Бирюзовый дёрн', tex: t('turfSide', 'turf', 'soil'), hard: .8, tool: 'shovel', drop: B.SOIL, snd: 'soft' },
  [B.VTURF]: { n: 'Сумеречный дёрн', tex: t('vturfSide', 'vturf', 'soil'), hard: .8, tool: 'shovel', drop: B.SOIL, snd: 'soft' },
  [B.SOIL]: { n: 'Почва', tex: t('soil'), hard: .7, tool: 'shovel', snd: 'soft' },
  [B.SLATE]: { n: 'Сланец', tex: t('slate', 'slateTop'), hard: 4, tool: 'pick', tier: 1, drop: B.RUBBLE, snd: 'hard' },
  [B.SAND]: { n: 'Розовый песок', tex: t('sand'), hard: .7, tool: 'shovel', snd: 'soft' },
  [B.WATER]: { n: 'Вода', tex: t('water'), liquid: true, op: 2 },
  [B.AMBER]: { n: 'Янтарный ствол', tex: t('amber', 'amberTop'), hard: 2.4, tool: 'axe', snd: 'wood' },
  [B.VTRUNK]: { n: 'Сумеречный ствол', tex: t('vtrunk', 'vtrunkTop'), hard: 2.4, tool: 'axe', snd: 'wood' },
  [B.CORAL]: { n: 'Коралловая крона', tex: t('coral'), hard: .3, cut: true, op: 1, snd: 'leaf' },
  [B.VIOLET]: { n: 'Лиловая крона', tex: t('violet'), hard: .3, cut: true, op: 1, snd: 'leaf' },
  [B.PLANK]: { n: 'Янтарный паркет', tex: t('plank'), hard: 1.8, tool: 'axe', snd: 'wood' },
  [B.RUBBLE]: { n: 'Щебень', tex: t('rubble'), hard: 4, tool: 'pick', tier: 1, snd: 'hard' },
  [B.HEAT]: { n: 'Жаркамень', tex: t('heat'), hard: 5, tool: 'pick', tier: 1, drop: 101, dropN: 2, snd: 'hard' },
  [B.COPPER]: { n: 'Медная жила', tex: t('copper'), hard: 6, tool: 'pick', tier: 2, drop: 102, dropN: 2, snd: 'hard' },
  [B.MOON]: { n: 'Лунная жила', tex: t('moon'), hard: 8, tool: 'pick', tier: 3, drop: 103, light: 3, snd: 'hard' },
  [B.CLUSTER]: { n: 'Друза самосвета', tex: t('cluster'), hard: 1.5, tool: 'pick', cross: true, light: 11, drop: 104, dropN: 2, snd: 'glass', need: 'solid' },
  [B.GLASS]: { n: 'Стекло', tex: t('glass'), hard: .5, cut: true, op: 0, snd: 'glass' },
  [B.LAMP]: { n: 'Самосветная лампа', tex: t('lamp'), hard: .8, light: 15, snd: 'glass' },
  [B.BRICK]: { n: 'Сланцевый кирпич', tex: t('brick'), hard: 4.5, tool: 'pick', tier: 1, snd: 'hard' },
  [B.CORE]: { n: 'Основа мира', tex: t('core'), hard: Infinity, snd: 'hard' },
  [B.SNOW]: { n: 'Снежник', tex: t('snowSide', 'snow', 'soil'), hard: .8, tool: 'shovel', snd: 'soft' },
  [B.BENCH]: { n: 'Верстак', tex: t('benchSide', 'bench', 'plank'), hard: 2, tool: 'axe', snd: 'wood' },
  [B.FORGE]: { n: 'Горн', tex: t('forge', 'brick'), hard: 4, tool: 'pick', tier: 1, light: 9, snd: 'hard' },
  [B.OBE]: { n: 'Спящий маяк', tex: t('obe', 'obeTop'), hard: Infinity, light: 4, snd: 'hard' },
  [B.OBE_LIT]: { n: 'Горящий маяк', tex: t('obeLit', 'obeLit'), hard: Infinity, light: 15, snd: 'hard' },
  [B.REED]: { n: 'Шепчущая трава', tex: t('reed'), hard: .05, cross: true, drop: 0, snd: 'leaf', need: 'soil', soft: true },
  [B.GLOWER]: { n: 'Светоцвет', tex: t('glower'), hard: .05, cross: true, light: 7, snd: 'leaf', need: 'soil' },
  [B.BUSH]: { n: 'Ягодник', tex: t('bush'), hard: .2, cross: true, drop: 105, dropN: 2, snd: 'leaf', need: 'soil' },
  [B.WICK]: { n: 'Светильня', tex: t('wick'), hard: .05, cross: true, light: 13, snd: 'wood', need: 'solid' },
  [B.MOSS]: { n: 'Пуховик', tex: t('moss'), hard: .6, snd: 'soft' },
  [B.NEST]: { n: 'Лежанка', tex: t('nestSide', 'nest', 'plank'), hard: .8, tool: 'axe', snd: 'soft' },
  [B.POLISH]: { n: 'Полированный сланец', tex: t('polish'), hard: 4, tool: 'pick', tier: 1, snd: 'hard' },
  [B.COPPERB]: { n: 'Медный блок', tex: t('copperb'), hard: 5, tool: 'pick', tier: 1, snd: 'hard' },
  [B.MOONB]: { n: 'Лунный блок', tex: t('moonb'), hard: 6, tool: 'pick', tier: 1, light: 6, snd: 'hard' },
  [B.GEMB]: { n: 'Самоцветный блок', tex: t('gemb'), hard: 3, tool: 'pick', tier: 1, light: 12, snd: 'glass' },
};
export const BLOCKS = [];
for (let i = 0; i < 64; i++) {
  const d = D[i];
  if (!d) { BLOCKS[i] = { id: i, n: 'Пусто', air: true, solid: false, opaque: false, op: 0, light: 0 }; continue; }
  const see = d.cut || d.cross || d.liquid;
  BLOCKS[i] = { id: i, light: 0, tier: 0, ...d, solid: !(d.cross || d.liquid), opaque: !see, op: d.op ?? (see ? 0 : 15) };
}
export const TILES = [...new Set(BLOCKS.flatMap(b => b.tex ? [b.tex.side, b.tex.top, b.tex.bottom] : []))];
export const OP = Uint8Array.from(BLOCKS, b => b.op), EMIT = Uint8Array.from(BLOCKS, b => b.light);
export const OPAQUE = Uint8Array.from(BLOCKS, b => +b.opaque), SOLID = Uint8Array.from(BLOCKS, b => +b.solid);

export const ITEMS = {
  100: { n: 'Рейка', icon: 'stick' }, 101: { n: 'Осколок жаркамня', icon: 'gem', c: '#ff7a3c' },
  102: { n: 'Самородная медь', icon: 'nugget', c: '#e58a55' }, 103: { n: 'Лунное серебро', icon: 'nugget', c: '#cfe4ff' },
  104: { n: 'Самосвет', icon: 'shard', c: '#6ff5e0' }, 105: { n: 'Кислые ягоды', icon: 'berry', food: 3 },
  106: { n: 'Сырое филе', icon: 'meat', c: '#e88a94', food: 2 }, 107: { n: 'Печёное филе', icon: 'meat', c: '#b86a3a', food: 8 },
  108: { n: 'Пух', icon: 'fluff', c: '#f3ead6' }, 109: { n: 'Медный слиток', icon: 'ingot', c: '#e58a55' },
  110: { n: 'Лунный слиток', icon: 'ingot', c: '#cfe4ff' }, 111: { n: 'Ягодный пирог', icon: 'pie', food: 10 },
};
const MATS = [['Янтарн', '#e8a94a', 2, 3], ['Сланцев', '#8a93ad', 3.5, 4], ['Медн', '#e58a55', 6, 6], ['Лунн', '#cfe4ff', 10, 8]];
export const TOOL0 = 120;
const KINDS = [['pick', 'ая кирка'], ['axe', 'ый топор'], ['shovel', 'ая лопата'], ['blade', 'ый клинок']];
MATS.forEach(([m, c, sp, dmg], ti) => KINDS.forEach(([k, suf], ki) => {
  ITEMS[TOOL0 + ti * 4 + ki] = { n: m + suf, icon: k, c, tool: k, tier: ti + 1, speed: sp, dmg: k === 'blade' ? dmg + 2 : k === 'axe' ? dmg : 2, stack: 1 };
}));
export const itemOf = id => id < 100 ? BLOCKS[id] : ITEMS[id];
export const maxStack = id => ITEMS[id]?.stack || 99;

// Рецепты: out, count, {ингредиенты}, станция. Массив id = подойдёт любой из них.
export const RECIPES = [
  { out: B.PLANK, n: 4, in: [[[B.AMBER, B.VTRUNK], 1]] },
  { out: 100, n: 4, in: [[[B.PLANK], 2]] },
  { out: B.BENCH, n: 1, in: [[[B.PLANK], 4]] },
  { out: B.WICK, n: 4, in: [[[100], 1], [[101], 1]] },
  { out: B.FORGE, n: 1, in: [[[B.RUBBLE], 8]], at: B.BENCH },
  ...[[B.PLANK], [B.RUBBLE], [109], [110]].flatMap((m, ti) => [3, 3, 1, 2].map((c, ki) =>
    ({ out: TOOL0 + ti * 4 + ki, n: 1, in: [[m, c], [[100], ki === 3 ? 1 : 2]], at: B.BENCH }))),
  { out: 109, n: 1, in: [[[102], 2], [[101], 1]], at: B.FORGE },
  { out: 110, n: 1, in: [[[103], 2], [[101], 1]], at: B.FORGE },
  { out: B.GLASS, n: 4, in: [[[B.SAND], 4], [[101], 1]], at: B.FORGE },
  { out: 107, n: 2, in: [[[106], 2], [[101], 1]], at: B.FORGE },
  { out: 111, n: 1, in: [[[105], 4], [[101], 1]], at: B.FORGE },
  { out: B.SLATE, n: 4, in: [[[B.RUBBLE], 4], [[101], 1]], at: B.FORGE },
  { out: B.BRICK, n: 4, in: [[[B.SLATE, B.RUBBLE], 4]], at: B.BENCH },
  { out: B.POLISH, n: 4, in: [[[B.SLATE], 4]], at: B.BENCH },
  { out: B.LAMP, n: 2, in: [[[B.GLASS], 2], [[104], 1]], at: B.BENCH },
  { out: B.MOSS, n: 1, in: [[[108], 4]] },
  { out: B.NEST, n: 1, in: [[[B.PLANK], 3], [[108], 3]], at: B.BENCH },
  { out: B.COPPERB, n: 1, in: [[[109], 4]], at: B.BENCH },
  { out: B.MOONB, n: 1, in: [[[110], 4]], at: B.BENCH },
  { out: B.GEMB, n: 1, in: [[[104], 4]], at: B.BENCH },
];
