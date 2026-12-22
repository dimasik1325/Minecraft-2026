// Описание всех блоков, предметов и рецептов «Искроземья».
export const CX = 16, H = 128, SEA = 46;
export const cidx = (x, y, z) => x + z * 16 + y * 256;

export const BLOCKS = [null];
export const B = {}; // ключ -> числовой id
const CUBE = 1, CROSS = 2, BOXES = 3, LIQUID = 4;
export const KIND = { CUBE, CROSS, BOXES, LIQUID };

// t: [верх, бок, низ] | одна строка. hard — секунды рукой. tool — нужный инструмент, tier — минимальный уровень.
function def(key, name, t, o = {}) {
  const tiles = Array.isArray(t) ? (t.length === 2 ? [t[0], t[1], t[0]] : t) : [t, t, t];
  const b = {
    id: BLOCKS.length, key, name, tiles, kind: CUBE, solid: true, occ: true, att: 15, light: 0, hard: 1,
    tool: null, tier: 0, drop: key, snd: 'stone', sway: 0, boxes: null, ...o,
  };
  BLOCKS.push(b); B[key] = b.id; return b;
}
const cross = (o = {}) => ({ kind: CROSS, solid: false, occ: false, att: 0, hard: 0.05, snd: 'grass', plant: true, ...o });
const boxes = (bx, o = {}) => ({ kind: BOXES, boxes: bx, occ: false, att: 0, ...o });

def('turf', 'Бирюзовый дёрн', ['turf_top', 'turf_side', 'soil'], { hard: 0.8, tool: 'shovel', drop: 'soil', snd: 'grass' });
def('soil', 'Земля', 'soil', { hard: 0.7, tool: 'shovel', snd: 'grass' });
def('slate', 'Сланец', 'slate', { hard: 4, tool: 'pick', tier: 1, drop: 'rubble' });
def('rubble', 'Битый сланец', 'rubble', { hard: 4.5, tool: 'pick', tier: 1 });
def('sand', 'Розовый песок', 'sand', { hard: 0.6, tool: 'shovel', snd: 'sand', falls: true });
def('sandstone', 'Песчаник', ['sandstone_top', 'sandstone'], { hard: 3, tool: 'pick', tier: 1 });
def('snowturf', 'Заснеженный дёрн', ['snow', 'snow_side', 'soil'], { hard: 0.8, tool: 'shovel', drop: 'soil', snd: 'snow' });
def('snow', 'Снег', 'snow', { hard: 0.5, tool: 'shovel', snd: 'snow' });
def('ice', 'Лёд', 'ice', { hard: 1, tool: 'pick', occ: false, att: 1, self: true, snd: 'glass' });
def('clay', 'Глина', 'clay', { hard: 0.9, tool: 'shovel', snd: 'grass' });
def('amberlog', 'Ствол янтарника', ['amberlog_top', 'amberlog'], { hard: 2.4, tool: 'axe', snd: 'wood' });
def('amberleaf', 'Листва янтарника', 'amberleaf', { hard: 0.3, att: 2, sway: 1, snd: 'grass', drop: null, leaf: 'ambersprout' });
def('pinelog', 'Ствол синехвоя', ['pinelog_top', 'pinelog'], { hard: 2.4, tool: 'axe', snd: 'wood' });
def('pineleaf', 'Синяя хвоя', 'pineleaf', { hard: 0.3, att: 2, sway: 1, snd: 'grass', drop: null, leaf: 'pinesprout' });
def('amberplank', 'Янтарные доски', 'amberplank', { hard: 2, tool: 'axe', snd: 'wood' });
def('pineplank', 'Синие доски', 'pineplank', { hard: 2, tool: 'axe', snd: 'wood' });
def('mycel', 'Грибница', ['mycel_top', 'mycel_side', 'soil'], { hard: 0.8, tool: 'shovel', drop: 'soil', snd: 'grass' });
def('stem', 'Ножка светогриба', 'stem', { hard: 1.2, tool: 'axe', snd: 'wood' });
def('cap', 'Шляпка светогриба', 'cap', { hard: 0.8, tool: 'axe', light: 9, snd: 'grass' });
def('ore_coal', 'Углит', 'ore_coal', { hard: 5, tool: 'pick', tier: 1, drop: 'coal' });
def('ore_copper', 'Медная жила', 'ore_copper', { hard: 5.5, tool: 'pick', tier: 2, drop: 'rawcopper' });
def('ore_iron', 'Железная жила', 'ore_iron', { hard: 6.5, tool: 'pick', tier: 3, drop: 'rawiron' });
def('ore_lunite', 'Лунитовая жила', 'ore_lunite', { hard: 8, tool: 'pick', tier: 4, drop: 'rawlunite', light: 2 });
def('ore_iskrit', 'Искритовая друза', 'ore_iskrit', { hard: 10, tool: 'pick', tier: 5, drop: 'iskrit', light: 6 });
def('rootstone', 'Корень мира', 'rootstone', { hard: Infinity, drop: null });
def('magma', 'Жар', 'magma', { kind: LIQUID, solid: false, occ: false, att: 0, light: 14, hard: Infinity, drop: null, level: 0 });
def('water', 'Вода', 'water', { kind: LIQUID, solid: false, occ: false, att: 1, hard: Infinity, drop: null, level: 0, water: true });
for (let i = 1; i <= 6; i++) def('water' + i, 'Вода', 'water', { kind: LIQUID, solid: false, occ: false, att: 1, hard: Infinity, drop: null, level: i, water: true, hidden: true });
def('blades', 'Высокая трава', 'blades', cross({ sway: 1, drop: null }));
def('emberbell', 'Огнецвет', 'emberbell', cross({ sway: 1 }));
def('duskbell', 'Сумеречник', 'duskbell', cross({ sway: 1 }));
def('glowcap', 'Светогриб', 'glowcap', cross({ light: 6 }));
def('crystal_cyan', 'Лазурный кристалл', 'crystal_cyan', cross({ light: 12, hard: 0.8, snd: 'glass', plant: false }));
def('crystal_amber', 'Янтарный кристалл', 'crystal_amber', cross({ light: 12, hard: 0.8, snd: 'glass', plant: false }));
def('bush', 'Куст с ягодами', 'bush', cross({ sway: 1, drop: 'berry', dropN: [2, 4] }));
def('bush0', 'Ягодный росток', 'bush0', cross({ sway: 1, drop: 'berry', hidden: true }));
def('ambersprout', 'Росток янтарника', 'ambersprout', cross({ sway: 1 }));
def('pinesprout', 'Росток синехвоя', 'pinesprout', cross({ sway: 1 }));
def('coralstem', 'Коралловник', ['coralstem_top', 'coralstem'], boxes([[.15, 0, .15, .85, 1, .85]], { hard: 0.8, hurts: 5, snd: 'wood' }));
def('workbench', 'Мастерская', ['workbench_top', 'workbench', 'amberplank'], { hard: 2.2, tool: 'axe', snd: 'wood', use: 'workbench' });
def('furnace', 'Плавильня', ['furnace_top', 'furnace', 'furnace_top'], { hard: 4, tool: 'pick', tier: 1, use: 'furnace', light: 7 });
def('chest', 'Сундук', ['chest_top', 'chest'], boxes([[.06, 0, .06, .94, .86, .94]], { hard: 2.2, tool: 'axe', snd: 'wood', use: 'chest' }));
def('torch', 'Светоч', ['torch_top', 'torch', 'torch_top'], boxes([[.42, 0, .42, .58, .66, .58]], { solid: false, light: 14, hard: 0.05, snd: 'wood', torch: true }));
def('glass', 'Стекло', 'glass', { hard: 0.5, occ: false, att: 0, self: true, snd: 'glass' });
def('brick', 'Кирпич', 'brick', { hard: 5, tool: 'pick', tier: 1 });
def('slatebrick', 'Сланцевая кладка', 'slatebrick', { hard: 5, tool: 'pick', tier: 1 });
def('plankslab', 'Дощатая плита', 'amberplank', boxes([[0, 0, 0, 1, .5, 1]], { hard: 1.5, tool: 'axe', snd: 'wood' }));
def('slateslab', 'Сланцевая плита', 'slatebrick', boxes([[0, 0, 0, 1, .5, 1]], { hard: 3, tool: 'pick', tier: 1 }));
def('door', 'Дверь', 'door', boxes([[0, 0, 0, 1, 1, .16]], { hard: 2, tool: 'axe', snd: 'wood', use: 'door' }));
def('doorx', 'Дверь', 'door', boxes([[0, 0, 0, .16, 1, 1]], { hard: 2, tool: 'axe', snd: 'wood', use: 'door', drop: 'door', hidden: true }));
def('bedroll', 'Спальник', ['bedroll_top', 'bedroll'], boxes([[0, 0, 0, 1, .3, 1]], { hard: 0.5, snd: 'grass', use: 'bed' }));
def('lantern', 'Искровой фонарь', 'lantern', { hard: 0.8, light: 15, snd: 'glass' });
def('copperblock', 'Медный блок', 'copperblock', { hard: 6, tool: 'pick', tier: 2 });
def('ironblock', 'Железный блок', 'ironblock', { hard: 7, tool: 'pick', tier: 3 });
def('luniteblock', 'Лунитовый блок', 'luniteblock', { hard: 8, tool: 'pick', tier: 4 });
def('iskritblock', 'Искритовый блок', 'iskritblock', { hard: 9, tool: 'pick', tier: 5, light: 11 });
def('beacon', 'Маяк Искр', ['beacon_top', 'beacon', 'runestone'], { hard: 6, tool: 'pick', tier: 1, light: 15, use: 'beacon' });
def('runestone', 'Древний камень', 'runestone', { hard: 6, tool: 'pick', tier: 2 });
def('runeglyph', 'Рунный камень', ['runestone', 'runeglyph'], { hard: 6, tool: 'pick', tier: 2, light: 5 });
def('ladder', 'Лестница', 'ladder', boxes([[0, 0, .42, 1, 1, .58]], { solid: false, climb: true, hard: 0.6, tool: 'axe', snd: 'wood' }));
def('fluffwhite', 'Белый войлок', 'fluffwhite', { hard: 0.8, snd: 'grass' });
def('fluffember', 'Рыжий войлок', 'fluffember', { hard: 0.8, snd: 'grass' });
def('fluffteal', 'Бирюзовый войлок', 'fluffteal', { hard: 0.8, snd: 'grass' });
def('fluffdusk', 'Лиловый войлок', 'fluffdusk', { hard: 0.8, snd: 'grass' });

export const TILE_NAMES = ['_solid', ...new Set(BLOCKS.slice(1).flatMap(b => b.tiles))];
const n = 256;
export const T_KIND = new Uint8Array(n), T_OCC = new Uint8Array(n), T_ATT = new Uint8Array(n), T_LIGHT = new Uint8Array(n),
  T_SOLID = new Uint8Array(n), T_SELF = new Uint8Array(n), T_SWAY = new Uint8Array(n), T_TILE = new Uint8Array(n * 3), T_WATER = new Uint8Array(n);
for (const b of BLOCKS) if (b) {
  const i = b.id;
  T_KIND[i] = b.kind; T_OCC[i] = +b.occ; T_ATT[i] = b.att; T_LIGHT[i] = b.light; T_SOLID[i] = +b.solid;
  T_SELF[i] = +!!b.self; T_SWAY[i] = b.sway; T_WATER[i] = +!!b.water;
  b.tiles.forEach((t, k) => { T_TILE[i * 3 + k] = TILE_NAMES.indexOf(t); });
}
export const liquidHeight = lvl => 0.88 - lvl * 0.12;

// ---------- Предметы ----------
export const ITEMS = {};
for (const b of BLOCKS) if (b && !b.hidden && !['water', 'magma'].includes(b.key)) ITEMS[b.key] = { key: b.key, name: b.name, block: b.id, max: 64 };
const item = (key, name, o = {}) => { ITEMS[key] = { key, name, max: 64, ...o }; };
item('stick', 'Палка');
item('coal', 'Углит');
item('rawcopper', 'Медная руда');
item('rawiron', 'Железная руда');
item('rawlunite', 'Лунитовая руда');
item('copper', 'Медный слиток');
item('iron', 'Железный слиток');
item('lunite', 'Слиток лунита');
item('iskrit', 'Искрит', { desc: 'Застывшая искра. Основа лучших вещей.' });
item('spark', 'Искровой заряд', { desc: 'Боеприпас для искромёта.' });
item('fluff', 'Пух');
item('slime', 'Улиточья смола');
item('mist', 'Сгусток мглы', { desc: 'Остаётся от ночных духов.' });
item('shell', 'Осколок панциря');
item('berry', 'Ягоды', { food: 12, plant: 'bush0', desc: 'Можно съесть или посадить на дёрн.' });
item('meat', 'Сырое мясо', { food: 14 });
item('roast', 'Жаркое', { food: 42 });
item('soup', 'Грибная похлёбка', { food: 34, heal: 10, max: 16 });
item('pie', 'Ягодный пирог', { food: 60, heal: 20, max: 16 });
item('bucket', 'Ведро', { max: 1 });
item('waterbucket', 'Ведро воды', { max: 1 });
item('sparkbow', 'Искромёт', { max: 1, dur: 320, desc: 'ЛКМ — выстрел. Тратит искровые заряды.' });
item('vest_copper', 'Медный нагрудник', { max: 1, dur: 160, armor: .22, tint: '#e08a4e' });
item('vest_iron', 'Железный нагрудник', { max: 1, dur: 280, armor: .38, tint: '#c9d2dc' });
item('vest_lunite', 'Лунитовый нагрудник', { max: 1, dur: 460, armor: .52, tint: '#9fb6ff' });
item('vest_iskrit', 'Искритовый нагрудник', { max: 1, dur: 800, armor: .66, tint: '#ffb84a' });

export const TIERS = [
  ['wood', 'Деревянн', 1, 2.2, 60, '#d9a066', 'amberplank'],
  ['stone', 'Сланцев', 2, 3.6, 130, '#8d83b5', 'rubble'],
  ['copper', 'Медн', 3, 5, 220, '#e08a4e', 'copper'],
  ['iron', 'Железн', 4, 7, 400, '#c9d2dc', 'iron'],
  ['lunite', 'Лунитов', 5, 10, 700, '#9fb6ff', 'lunite'],
  ['iskrit', 'Искритов', 6, 14, 1500, '#ffb84a', 'iskrit'],
];
const KINDS = [['pick', 'кирка', 'ая', 3, 2], ['axe', 'топор', 'ый', 3, 2], ['shovel', 'лопата', 'ая', 1, 2], ['blade', 'клинок', 'ый', 2, 1]];
export const RECIPES = [];
const rec = (out, n, ins, station = null, tab = 'block') => RECIPES.push({ out, n, ins, station, tab });

rec('amberplank', 4, { amberlog: 1 }); rec('pineplank', 4, { pinelog: 1 });
rec('stick', 4, { '#plank': 2 }, null, 'misc');
rec('workbench', 1, { '#plank': 4 });
rec('torch', 4, { stick: 1, coal: 1 });
rec('torch', 3, { stick: 1, slime: 1 });
rec('furnace', 1, { rubble: 8 }, 'workbench');
rec('chest', 1, { '#plank': 8 }, 'workbench');
rec('door', 2, { '#plank': 6 }, 'workbench');
rec('ladder', 4, { stick: 7 }, 'workbench');
rec('bedroll', 1, { fluff: 4, '#plank': 3 }, 'workbench');
rec('plankslab', 4, { '#plank': 2 }, 'workbench');
rec('slateslab', 4, { slatebrick: 2 }, 'workbench');
rec('slatebrick', 4, { slate: 4 }, 'workbench');
rec('fluffwhite', 1, { fluff: 4 });
rec('fluffember', 4, { fluffwhite: 4, emberbell: 1 });
rec('fluffdusk', 4, { fluffwhite: 4, duskbell: 1 });
rec('fluffteal', 4, { fluffwhite: 4, crystal_cyan: 1 });
rec('lantern', 2, { iskrit: 1, glass: 2 }, 'workbench');
rec('lantern', 1, { crystal_amber: 2, glass: 1, copper: 1 }, 'workbench');
rec('copperblock', 1, { copper: 9 }, 'workbench'); rec('ironblock', 1, { iron: 9 }, 'workbench');
rec('luniteblock', 1, { lunite: 9 }, 'workbench'); rec('iskritblock', 1, { iskrit: 9 }, 'workbench');
rec('copper', 9, { copperblock: 1 }, null, 'misc'); rec('iron', 9, { ironblock: 1 }, null, 'misc');
rec('lunite', 9, { luniteblock: 1 }, null, 'misc'); rec('iskrit', 9, { iskritblock: 1 }, null, 'misc');
rec('beacon', 1, { iskritblock: 1, luniteblock: 1, runestone: 6, mist: 5 }, 'workbench', 'misc');
// плавка: топливо входит в рецепт
rec('copper', 2, { rawcopper: 2, '#fuel': 1 }, 'furnace', 'misc');
rec('iron', 2, { rawiron: 2, '#fuel': 1 }, 'furnace', 'misc');
rec('lunite', 2, { rawlunite: 2, '#fuel': 1 }, 'furnace', 'misc');
rec('glass', 4, { sand: 4, '#fuel': 1 }, 'furnace');
rec('slate', 4, { rubble: 4, '#fuel': 1 }, 'furnace');
rec('brick', 4, { clay: 4, '#fuel': 1 }, 'furnace');
rec('sandstone', 4, { sand: 8, '#fuel': 1 }, 'furnace');
rec('coal', 2, { '#log': 3 }, 'furnace', 'misc');
rec('roast', 2, { meat: 2, '#fuel': 1 }, 'furnace', 'food');
rec('soup', 1, { glowcap: 3 }, null, 'food');
rec('pie', 1, { berry: 6, '#fuel': 1 }, 'furnace', 'food');

for (const [tk, adj, tier, speed, dur, tint, mat] of TIERS)
  for (const [kk, nm, end, cost, sticks] of KINDS) {
    const key = `${kk}_${tk}`;
    ITEMS[key] = {
      key, name: `${adj}${end} ${nm}`, max: 1, dur, tool: kk, tier, speed, tint,
      dmg: kk === 'blade' ? 14 + tier * 6 : kk === 'axe' ? 10 + tier * 4 : 7 + tier * 2,
    };
    rec(key, 1, { [tk === 'wood' ? '#plank' : mat]: cost, stick: sticks }, 'workbench', 'tool');
  }
for (const m of ['copper', 'iron', 'lunite', 'iskrit']) rec('vest_' + m, 1, { [m]: 7, fluff: 2 }, 'workbench', 'tool');
rec('sparkbow', 1, { copper: 4, stick: 3, crystal_cyan: 2 }, 'workbench', 'tool');
rec('spark', 8, { crystal_cyan: 1, coal: 1 }, null, 'tool');
rec('spark', 8, { crystal_amber: 1, coal: 1 }, null, 'tool');
rec('spark', 24, { iskrit: 1 }, null, 'tool');
rec('bucket', 1, { iron: 3 }, 'workbench', 'tool');

export const GROUPS = {
  '#plank': { name: 'Любые доски', items: ['amberplank', 'pineplank'] },
  '#log': { name: 'Любой ствол', items: ['amberlog', 'pinelog'] },
  '#fuel': { name: 'Топливо (углит или ствол)', items: ['coal', 'amberlog', 'pinelog'] },
};

export const QUESTS = [
  ['log', 'Добудьте древесину: удерживайте ЛКМ на стволе', ['get:amberlog', 'get:pinelog']],
  ['bench', 'Нажмите E и соберите Мастерскую', ['craft:workbench']],
  ['pick', 'Поставьте Мастерскую (ПКМ) и сделайте кирку', ['craft:pick_wood']],
  ['torch', 'Найдите углит и сделайте Светоч', ['craft:torch']],
  ['furnace', 'Постройте Плавильню из битого сланца', ['craft:furnace']],
  ['bed', 'Соберите пух и переночуйте в Спальнике', ['sleep']],
  ['copper', 'Выплавьте медь', ['craft:copper']],
  ['ruin', 'Откройте сундук в древних руинах', ['ruin']],
  ['mglik', 'Развейте Мглика — ночного духа', ['kill:mglik']],
  ['iron', 'Выплавьте железо', ['craft:iron']],
  ['lunite', 'Выплавьте лунит (глубины ниже 32)', ['craft:lunite']],
  ['iskrit', 'Добудьте искрит у самых корней мира', ['get:iskrit']],
  ['beacon', 'Соберите Маяк Искр', ['craft:beacon']],
  ['boss', 'Зажгите Маяк и победите Владыку Мглы', ['kill:boss']],
];
