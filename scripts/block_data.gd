class_name BlockData
extends RefCounted

## Справочник блоков: имена, тайлы текстурного атласа, свойства.

const AIR := 0
const GRASS := 1
const DIRT := 2
const STONE := 3
const COBBLESTONE := 4
const SAND := 5
const LOG := 6
const LEAVES := 7
const PLANKS := 8
const GLASS := 9
const WATER := 10
const BRICK := 11
const SNOW := 12
const BEDROCK := 13
const COAL_ORE := 14
const IRON_ORE := 15
const GOLD_ORE := 16
const DIAMOND_ORE := 17
const TNT := 18
const SANDSTONE := 19
const STONE_BRICKS := 20

# Индексы тайлов в атласе 16x16 (см. TextureAtlas).
const NAMES := {
	1: "Блок травы",
	2: "Земля",
	3: "Камень",
	4: "Булыжник",
	5: "Песок",
	6: "Дерево",
	7: "Листва",
	8: "Доски",
	9: "Стекло",
	10: "Вода",
	11: "Кирпич",
	12: "Снег",
	13: "Коренная порода",
	14: "Угольная руда",
	15: "Железная руда",
	16: "Золотая руда",
	17: "Алмазная руда",
	18: "ТНТ",
	19: "Песчаник",
	20: "Каменные кирпичи",
}

# [верх, бок, низ]
const TILES := {
	1: [0, 1, 2], # GRASS
	2: [2, 2, 2], # DIRT
	3: [3, 3, 3], # STONE
	4: [4, 4, 4], # COBBLESTONE
	5: [5, 5, 5], # SAND
	6: [7, 6, 7], # LOG
	7: [8, 8, 8], # LEAVES
	8: [9, 9, 9], # PLANKS
	9: [10, 10, 10], # GLASS
	10: [11, 11, 11], # WATER
	11: [12, 12, 12], # BRICK
	12: [13, 14, 2], # SNOW
	13: [15, 15, 15], # BEDROCK
	14: [16, 16, 16], # COAL_ORE
	15: [17, 17, 17], # IRON_ORE
	16: [18, 18, 18], # GOLD_ORE
	17: [19, 19, 19], # DIAMOND_ORE
	18: [21, 20, 21], # TNT
	19: [22, 22, 22], # SANDSTONE
	20: [23, 23, 23], # STONE_BRICKS
}


static func block_name(id: int) -> String:
	return NAMES.get(id, "Пусто")


static func tiles_for(id: int) -> Array:
	return TILES.get(id, [3, 3, 3])


static func top_tile(id: int) -> int:
	return int(tiles_for(id)[0])


static func side_tile(id: int) -> int:
	return int(tiles_for(id)[1])


static func bottom_tile(id: int) -> int:
	return int(tiles_for(id)[2])


static func is_solid(id: int) -> bool:
	return id != AIR and id != WATER


static func is_transparent(id: int) -> bool:
	return id == AIR or id == WATER or id == GLASS


static func is_breakable(id: int) -> bool:
	return id != AIR and id != BEDROCK


## Основной цвет блока — для частиц при разрушении.
static func base_color(id: int) -> Color:
	match id:
		GRASS:
			return Color(0.42, 0.7, 0.24)
		DIRT:
			return Color(0.52, 0.38, 0.26)
		STONE, COBBLESTONE, STONE_BRICKS:
			return Color(0.54, 0.54, 0.54)
		SAND, SANDSTONE:
			return Color(0.86, 0.81, 0.64)
		LOG:
			return Color(0.41, 0.32, 0.2)
		LEAVES:
			return Color(0.17, 0.44, 0.12)
		PLANKS:
			return Color(0.66, 0.53, 0.31)
		GLASS:
			return Color(0.85, 0.93, 0.97)
		WATER:
			return Color(0.2, 0.37, 0.86)
		BRICK:
			return Color(0.59, 0.29, 0.21)
		SNOW:
			return Color(0.94, 0.97, 1.0)
		BEDROCK:
			return Color(0.2, 0.2, 0.2)
		COAL_ORE:
			return Color(0.3, 0.3, 0.3)
		IRON_ORE:
			return Color(0.7, 0.55, 0.45)
		GOLD_ORE:
			return Color(0.95, 0.8, 0.25)
		DIAMOND_ORE:
			return Color(0.4, 0.9, 0.9)
		TNT:
			return Color(0.79, 0.24, 0.12)
		_:
			return Color(0.6, 0.6, 0.6)
