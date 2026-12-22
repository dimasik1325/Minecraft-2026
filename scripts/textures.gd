class_name TextureAtlas
extends RefCounted

## Программно рисует пиксельный атлас текстур 16x16 тайлов (256x256).
## Никаких внешних файлов не нужно — текстуры генерируются при запуске.

const TILE_SIZE := 16
const COLS := 16
const ROWS := 16

const T_GRASS_TOP := 0
const T_GRASS_SIDE := 1
const T_DIRT := 2
const T_STONE := 3
const T_COBBLE := 4
const T_SAND := 5
const T_LOG_SIDE := 6
const T_LOG_TOP := 7
const T_LEAVES := 8
const T_PLANKS := 9
const T_GLASS := 10
const T_WATER := 11
const T_BRICK := 12
const T_SNOW_TOP := 13
const T_SNOW_SIDE := 14
const T_BEDROCK := 15
const T_COAL := 16
const T_IRON := 17
const T_GOLD := 18
const T_DIAMOND := 19
const T_TNT_SIDE := 20
const T_TNT_TOP := 21
const T_SANDSTONE := 22
const T_STONE_BRICK := 23


static func _c8(r: int, g: int, b: int, a: int = 255) -> Color:
	return Color(r / 255.0, g / 255.0, b / 255.0, a / 255.0)


static func _rng_for(tile: int) -> RandomNumberGenerator:
	var rng := RandomNumberGenerator.new()
	rng.seed = 20260 + tile * 7919
	return rng


static func _set(img: Image, tile: int, x: int, y: int, col: Color) -> void:
	img.set_pixel((tile % COLS) * TILE_SIZE + x, (tile / COLS) * TILE_SIZE + y, col)


static func _shade(col: Color, factor: float) -> Color:
	return Color(clampf(col.r * factor, 0.0, 1.0), clampf(col.g * factor, 0.0, 1.0),
			clampf(col.b * factor, 0.0, 1.0), col.a)


static func _noise_fill(img: Image, tile: int, base: Color, amount: float,
		rng: RandomNumberGenerator) -> void:
	for y in TILE_SIZE:
		for x in TILE_SIZE:
			_set(img, tile, x, y, _shade(base, 1.0 + rng.randf_range(-amount, amount)))


static func _paint_grass_top(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_noise_fill(img, tile, _c8(111, 176, 60), 0.12, rng)
	for _i in 28:
		_set(img, tile, rng.randi_range(0, 15), rng.randi_range(0, 15), _c8(94, 152, 48))


static func _paint_dirt(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_noise_fill(img, tile, _c8(134, 96, 67), 0.14, rng)
	for _i in 22:
		_set(img, tile, rng.randi_range(0, 15), rng.randi_range(0, 15), _c8(102, 72, 50))
	for _i in 10:
		_set(img, tile, rng.randi_range(0, 15), rng.randi_range(0, 15), _c8(160, 120, 88))


static func _paint_stone(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_noise_fill(img, tile, _c8(136, 136, 136), 0.07, rng)
	for _i in 8:
		var y := rng.randi_range(0, 15)
		var x0 := rng.randi_range(0, 12)
		for x in range(x0, mini(x0 + rng.randi_range(2, 4), 16)):
			_set(img, tile, x, y, _c8(112, 112, 112))


static func _paint_sand(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_noise_fill(img, tile, _c8(219, 207, 163), 0.08, rng)
	for _i in 14:
		_set(img, tile, rng.randi_range(0, 15), rng.randi_range(0, 15), _c8(200, 186, 140))


static func _paint_grass_side(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_paint_dirt(img, tile, rng)
	for x in TILE_SIZE:
		var depth := 3 + rng.randi_range(0, 2)
		for y in depth:
			var green := _shade(_c8(111, 176, 60), 1.0 + rng.randf_range(-0.1, 0.1))
			if y == depth - 1 and rng.randf() < 0.4:
				green = _shade(green, 0.88)
			_set(img, tile, x, y, green)


static func _paint_log_side(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_noise_fill(img, tile, _c8(104, 82, 50), 0.1, rng)
	for y in TILE_SIZE:
		for x in TILE_SIZE:
			if x % 4 == 0:
				_set(img, tile, x, y, _shade(_c8(77, 60, 36), 1.0 + rng.randf_range(-0.08, 0.08)))
			elif rng.randf() < 0.04:
				_set(img, tile, x, y, _c8(88, 68, 42))


static func _paint_log_top(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	for y in TILE_SIZE:
		for x in TILE_SIZE:
			if x == 0 or x == 15 or y == 0 or y == 15:
				_set(img, tile, x, y, _shade(_c8(104, 82, 50), 1.0 + rng.randf_range(-0.08, 0.08)))
			else:
				var d := maxi(maxi(abs(x - 7), abs(y - 7)), 0)
				if d % 2 == 0:
					_set(img, tile, x, y, _shade(_c8(177, 144, 90), 1.0 + rng.randf_range(-0.06, 0.06)))
				else:
					_set(img, tile, x, y, _shade(_c8(140, 110, 68), 1.0 + rng.randf_range(-0.06, 0.06)))


static func _paint_leaves(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_noise_fill(img, tile, _c8(43, 111, 30), 0.18, rng)
	for _i in 45:
		_set(img, tile, rng.randi_range(0, 15), rng.randi_range(0, 15), _c8(30, 82, 22))
	for _i in 14:
		_set(img, tile, rng.randi_range(0, 15), rng.randi_range(0, 15), _c8(70, 150, 45))


static func _paint_planks(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_noise_fill(img, tile, _c8(168, 136, 78), 0.07, rng)
	for y in TILE_SIZE:
		for x in TILE_SIZE:
			if y % 4 == 3:
				_set(img, tile, x, y, _c8(120, 96, 55))
			elif x == ((y / 4) * 5 + 3) % 16:
				_set(img, tile, x, y, _c8(140, 112, 66))
			elif x == 1 and (y % 4 == 1):
				_set(img, tile, x, y, _c8(95, 76, 45))


static func _paint_glass(img: Image, tile: int, _rng: RandomNumberGenerator) -> void:
	for y in TILE_SIZE:
		for x in TILE_SIZE:
			var col := Color(0.85, 0.93, 0.97, 0.0)
			if x == 0 or x == 15 or y == 0 or y == 15:
				col = _c8(230, 240, 245, 255)
			elif abs(x - y) <= 0 and x >= 3 and x <= 11:
				col = _c8(255, 255, 255, 130)
			elif abs(x - y - 4) <= 0 and x >= 6 and x <= 12:
				col = _c8(255, 255, 255, 90)
			_set(img, tile, x, y, col)


static func _paint_water(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	for y in TILE_SIZE:
		for x in TILE_SIZE:
			var a := 175
			var base := _c8(52, 95, 220, a)
			if y % 4 == 1:
				base = _c8(90, 140, 240, 190)
			_set(img, tile, x, y, _shade(base, 1.0 + rng.randf_range(-0.09, 0.09)))


static func _paint_brick(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	for y in TILE_SIZE:
		for x in TILE_SIZE:
			if y % 4 == 3 or (x + (y / 4) * 2) % 8 == 7:
				_set(img, tile, x, y, _shade(_c8(188, 175, 169), 1.0 + rng.randf_range(-0.05, 0.05)))
			else:
				_set(img, tile, x, y, _shade(_c8(150, 75, 55), 1.0 + rng.randf_range(-0.1, 0.1)))


static func _paint_snow_top(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_noise_fill(img, tile, _c8(240, 248, 252), 0.03, rng)
	for _i in 12:
		_set(img, tile, rng.randi_range(0, 15), rng.randi_range(0, 15), _c8(224, 234, 242))


static func _paint_snow_side(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_paint_dirt(img, tile, rng)
	for x in TILE_SIZE:
		var depth := 4 + rng.randi_range(0, 1)
		for y in depth:
			_set(img, tile, x, y, _shade(_c8(240, 248, 252), 1.0 + rng.randf_range(-0.03, 0.03)))


static func _paint_bedrock(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	var palette := [_c8(45, 45, 45), _c8(85, 85, 85), _c8(122, 122, 122)]
	for cy in 4:
		for cx in 4:
			var base: Color = palette[rng.randi_range(0, 2)]
			for y in range(cy * 4, cy * 4 + 4):
				for x in range(cx * 4, cx * 4 + 4):
					_set(img, tile, x, y, _shade(base, 1.0 + rng.randf_range(-0.12, 0.12)))


static func _paint_ore(img: Image, tile: int, speck: Color,
		rng: RandomNumberGenerator) -> void:
	_paint_stone(img, tile, rng)
	for _blob in 5:
		var bx := rng.randi_range(1, 13)
		var by := rng.randi_range(1, 13)
		for dy in 2:
			for dx in 2:
				_set(img, tile, bx + dx, by + dy, _shade(speck, 1.0 + rng.randf_range(-0.1, 0.1)))


static func _paint_tnt_side(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_noise_fill(img, tile, _c8(200, 60, 30), 0.1, rng)
	for y in range(6, 10):
		for x in TILE_SIZE:
			_set(img, tile, x, y, _shade(_c8(35, 35, 35), 1.0 + rng.randf_range(-0.08, 0.08)))
	for pos in [[4, 7], [7, 7], [11, 7]]:
		for dy in 2:
			for dx in 2:
				_set(img, tile, pos[0] + dx, pos[1] + dy, _c8(240, 220, 60))


static func _paint_tnt_top(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_noise_fill(img, tile, _c8(200, 60, 30), 0.1, rng)
	for y in range(5, 11):
		for x in range(5, 11):
			_set(img, tile, x, y, _c8(35, 35, 35))
	for y in range(7, 9):
		for x in range(7, 9):
			_set(img, tile, x, y, _c8(240, 220, 60))


static func _paint_sandstone(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	_noise_fill(img, tile, _c8(219, 207, 163), 0.07, rng)
	for y in [4, 11]:
		for x in TILE_SIZE:
			_set(img, tile, x, y, _shade(_c8(190, 175, 130), 1.0 + rng.randf_range(-0.05, 0.05)))


static func _paint_stone_brick(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	for y in TILE_SIZE:
		for x in TILE_SIZE:
			if y % 4 == 3 or (x + (y / 4) * 2) % 8 == 7:
				_set(img, tile, x, y, _shade(_c8(115, 115, 115), 1.0 + rng.randf_range(-0.05, 0.05)))
			else:
				_set(img, tile, x, y, _shade(_c8(148, 148, 148), 1.0 + rng.randf_range(-0.08, 0.08)))


static func _paint_cobble(img: Image, tile: int, rng: RandomNumberGenerator) -> void:
	for cy in 4:
		for cx in 4:
			var base := _shade(_c8(128, 128, 128), 1.0 + rng.randf_range(-0.12, 0.12))
			for y in range(cy * 4, cy * 4 + 4):
				for x in range(cx * 4, cx * 4 + 4):
					if x == cx * 4 or y == cy * 4 or x == cx * 4 + 3 or y == cy * 4 + 3:
						_set(img, tile, x, y, _c8(85, 85, 85))
					else:
						_set(img, tile, x, y, _shade(base, 1.0 + rng.randf_range(-0.06, 0.06)))


static func generate() -> Dictionary:
	var img := Image.create(COLS * TILE_SIZE, ROWS * TILE_SIZE, false, Image.FORMAT_RGBA8)
	for y in ROWS * TILE_SIZE:
		for x in COLS * TILE_SIZE:
			img.set_pixel(x, y, Color(0, 0, 0, 0))

	_paint_grass_top(img, T_GRASS_TOP, _rng_for(T_GRASS_TOP))
	_paint_grass_side(img, T_GRASS_SIDE, _rng_for(T_GRASS_SIDE))
	_paint_dirt(img, T_DIRT, _rng_for(T_DIRT))
	_paint_stone(img, T_STONE, _rng_for(T_STONE))
	_paint_cobble(img, T_COBBLE, _rng_for(T_COBBLE))
	_paint_sand(img, T_SAND, _rng_for(T_SAND))
	_paint_log_side(img, T_LOG_SIDE, _rng_for(T_LOG_SIDE))
	_paint_log_top(img, T_LOG_TOP, _rng_for(T_LOG_TOP))
	_paint_leaves(img, T_LEAVES, _rng_for(T_LEAVES))
	_paint_planks(img, T_PLANKS, _rng_for(T_PLANKS))
	_paint_glass(img, T_GLASS, _rng_for(T_GLASS))
	_paint_water(img, T_WATER, _rng_for(T_WATER))
	_paint_brick(img, T_BRICK, _rng_for(T_BRICK))
	_paint_snow_top(img, T_SNOW_TOP, _rng_for(T_SNOW_TOP))
	_paint_snow_side(img, T_SNOW_SIDE, _rng_for(T_SNOW_SIDE))
	_paint_bedrock(img, T_BEDROCK, _rng_for(T_BEDROCK))
	_paint_ore(img, T_COAL, _c8(28, 28, 28), _rng_for(T_COAL))
	_paint_ore(img, T_IRON, _c8(216, 175, 147), _rng_for(T_IRON))
	_paint_ore(img, T_GOLD, _c8(252, 220, 90), _rng_for(T_GOLD))
	_paint_ore(img, T_DIAMOND, _c8(110, 240, 235), _rng_for(T_DIAMOND))
	_paint_tnt_side(img, T_TNT_SIDE, _rng_for(T_TNT_SIDE))
	_paint_tnt_top(img, T_TNT_TOP, _rng_for(T_TNT_TOP))
	_paint_sandstone(img, T_SANDSTONE, _rng_for(T_SANDSTONE))
	_paint_stone_brick(img, T_STONE_BRICK, _rng_for(T_STONE_BRICK))

	return {"image": img, "texture": ImageTexture.create_from_image(img)}
