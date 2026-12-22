class_name VoxelWorld
extends Node3D

## Менеджер воксельного мира: генерация ландшафта, чанки, правки, сохранение.

const CHUNK_SIZE := 16
const WORLD_HEIGHT := 32
const SEA_LEVEL := 11
const RENDER_DISTANCE := 5
const CHUNKS_PER_FRAME := 2

const BIOME_PLAINS := 0
const BIOME_FOREST := 1
const BIOME_DESERT := 2
const BIOME_SNOW := 3

var seed_value := 2026
var chunks := {} # "cx,cz" -> {chunk, node, opaque, transparent}
var edits_by_chunk := {} # "cx,cz" -> Array[[wx, wy, wz, id]]
var queue: Array = [] # [cx, cz, distance]
var focus_position := Vector3.ZERO
var player_chunk := Vector2i(9999, 9999)

var atlas_image: Image
var opaque_material: StandardMaterial3D
var transparent_material: StandardMaterial3D

var continent_noise := FastNoiseLite.new()
var detail_noise := FastNoiseLite.new()
var temp_noise := FastNoiseLite.new()
var moist_noise := FastNoiseLite.new()


func _ready() -> void:
	var atlas := TextureAtlas.generate()
	atlas_image = atlas["image"]
	opaque_material = _make_material(false)
	opaque_material.albedo_texture = atlas["texture"]
	transparent_material = _make_material(true)
	transparent_material.albedo_texture = atlas["texture"]


func _make_material(transparent: bool) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	mat.roughness = 1.0
	if transparent:
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	return mat


static func key_of(cx: int, cz: int) -> String:
	return str(cx) + "," + str(cz)


static func hash01(x: int, y: int, z: int, seed: int, salt: int) -> float:
	var h := seed * 374761393 + x * 668265263 + y * 2246822519 + z * 3266489917 + salt * 6683
	h = (h ^ (h >> 13)) * 1274126177
	h = h ^ (h >> 16)
	return float(absi(h % 100000)) / 100000.0


func setup(p_seed: int, p_edits_by_chunk: Dictionary = {}) -> void:
	seed_value = p_seed
	edits_by_chunk = p_edits_by_chunk
	continent_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	continent_noise.seed = seed_value
	continent_noise.frequency = 0.008
	detail_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	detail_noise.seed = seed_value + 101
	detail_noise.frequency = 0.035
	temp_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	temp_noise.seed = seed_value + 202
	temp_noise.frequency = 0.004
	moist_noise.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	moist_noise.seed = seed_value + 303
	moist_noise.frequency = 0.005
	_clear_chunks()


func _clear_chunks() -> void:
	for entry in chunks.values():
		(entry["node"] as Node).queue_free()
	chunks.clear()
	queue.clear()
	player_chunk = Vector2i(9999, 9999)


func height_at(wx: int, wz: int) -> int:
	var base := continent_noise.get_noise_2d(wx, wz) * 7.0
	var detail := detail_noise.get_noise_2d(wx, wz) * 4.0
	return clampi(int(round(12.0 + base + detail)), 3, 27)


func biome_at(wx: int, wz: int, h: int) -> int:
	var temp := temp_noise.get_noise_2d(wx, wz)
	if temp > 0.38:
		return BIOME_DESERT
	if h >= 23 or temp < -0.45:
		return BIOME_SNOW
	if moist_noise.get_noise_2d(wx, wz) > 0.05:
		return BIOME_FOREST
	return BIOME_PLAINS


func get_block(wx: int, wy: int, wz: int) -> int:
	return get_block_raw(wx, wy, wz)


## Безопасный доступ: за пределами высоты или незагруженного чанка — воздух.
func get_block_raw(wx: int, wy: int, wz: int) -> int:
	if wy < 0 or wy >= WORLD_HEIGHT:
		return BlockData.AIR
	var cx := int(floor(float(wx) / CHUNK_SIZE))
	var cz := int(floor(float(wz) / CHUNK_SIZE))
	var entry: Dictionary = chunks.get(key_of(cx, cz), {})
	if entry.is_empty():
		return BlockData.AIR
	var chunk: Chunk = entry["chunk"]
	return chunk.get_local(wx - cx * CHUNK_SIZE, wy, wz - cz * CHUNK_SIZE)


func is_solid(wx: int, wy: int, wz: int) -> bool:
	if wy < 0:
		return true
	if wy >= WORLD_HEIGHT:
		return false
	return BlockData.is_solid(get_block_raw(wx, wy, wz))


func set_block(wx: int, wy: int, wz: int, id: int, record: bool = true) -> void:
	if wy < 0 or wy >= WORLD_HEIGHT:
		return
	var cx := int(floor(float(wx) / CHUNK_SIZE))
	var cz := int(floor(float(wz) / CHUNK_SIZE))
	var key := key_of(cx, cz)
	var entry: Dictionary = chunks.get(key, {})
	if entry.is_empty():
		return
	var chunk: Chunk = entry["chunk"]
	var lx := wx - cx * CHUNK_SIZE
	var lz := wz - cz * CHUNK_SIZE
	chunk.set_local(lx, wy, lz, id)
	if record:
		_record_edit(key, wx, wy, wz, id)
	_rebuild_meshes(cx, cz)
	if lx == 0:
		_rebuild_meshes(cx - 1, cz)
	if lx == CHUNK_SIZE - 1:
		_rebuild_meshes(cx + 1, cz)
	if lz == 0:
		_rebuild_meshes(cx, cz - 1)
	if lz == CHUNK_SIZE - 1:
		_rebuild_meshes(cx, cz + 1)


func _record_edit(key: String, wx: int, wy: int, wz: int, id: int) -> void:
	var list: Array = edits_by_chunk.get(key, [])
	for i in list.size():
		var e: Array = list[i]
		if e[0] == wx and e[1] == wy and e[2] == wz:
			e[3] = id
			list[i] = e
			edits_by_chunk[key] = list
			return
	list.append([wx, wy, wz, id])
	edits_by_chunk[key] = list


func _process(_delta: float) -> void:
	var pc := Vector2i(int(floor(focus_position.x / CHUNK_SIZE)),
			int(floor(focus_position.z / CHUNK_SIZE)))
	if pc != player_chunk:
		player_chunk = pc
		_rebuild_queue()
	var budget := CHUNKS_PER_FRAME
	while budget > 0 and not queue.is_empty():
		var item: Array = queue.pop_front()
		_generate_chunk(int(item[0]), int(item[1]))
		budget -= 1


func _rebuild_queue() -> void:
	queue.clear()
	var pc := player_chunk
	var fresh := []
	for dx in range(-RENDER_DISTANCE, RENDER_DISTANCE + 1):
		for dz in range(-RENDER_DISTANCE, RENDER_DISTANCE + 1):
			var cx := pc.x + dx
			var cz := pc.y + dz
			if not chunks.has(key_of(cx, cz)):
				fresh.append([cx, cz, float(dx * dx + dz * dz)])
	fresh.sort_custom(func(a: Array, b: Array) -> bool: return float(a[2]) < float(b[2]))
	queue = fresh
	# Выгрузка далёких чанков.
	var to_remove := []
	for key in chunks.keys():
		var parts: PackedStringArray = String(key).split(",")
		var dist := maxi(absi(int(parts[0]) - pc.x), absi(int(parts[1]) - pc.y))
		if dist > RENDER_DISTANCE + 2:
			to_remove.append(key)
	for key in to_remove:
		(chunks[key]["node"] as Node).queue_free()
		chunks.erase(key)


func _generate_chunk(cx: int, cz: int) -> void:
	var key := key_of(cx, cz)
	if chunks.has(key):
		return
	var chunk := Chunk.new(cx, cz)
	chunk.data = _generate_chunk_data(cx, cz)
	var node := Node3D.new()
	node.position = Vector3(cx * CHUNK_SIZE, 0.0, cz * CHUNK_SIZE)
	add_child(node)
	var opaque_mi := MeshInstance3D.new()
	opaque_mi.material_override = opaque_material
	var transparent_mi := MeshInstance3D.new()
	transparent_mi.material_override = transparent_material
	transparent_mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.add_child(opaque_mi)
	node.add_child(transparent_mi)
	chunks[key] = {"chunk": chunk, "node": node, "opaque": opaque_mi, "transparent": transparent_mi}
	_rebuild_meshes(cx, cz)
	for n in [[1, 0], [-1, 0], [0, 1], [0, -1]]:
		_rebuild_meshes(cx + n[0], cz + n[1])


func _rebuild_meshes(cx: int, cz: int) -> void:
	var entry: Dictionary = chunks.get(key_of(cx, cz), {})
	if entry.is_empty():
		return
	var meshes: Array = (entry["chunk"] as Chunk).build_meshes(self)
	(entry["opaque"] as MeshInstance3D).mesh = meshes[0]
	(entry["transparent"] as MeshInstance3D).mesh = meshes[1]


func _generate_chunk_data(cx: int, cz: int) -> PackedInt32Array:
	var data := PackedInt32Array()
	data.resize(Chunk.SIZE * Chunk.HEIGHT * Chunk.SIZE)
	for lx in Chunk.SIZE:
		for lz in Chunk.SIZE:
			var wx := cx * CHUNK_SIZE + lx
			var wz := cz * CHUNK_SIZE + lz
			var h := height_at(wx, wz)
			var biome := biome_at(wx, wz, h)
			for y in range(0, h + 1):
				var id := BlockData.STONE
				if y == 0 or (y == 1 and hash01(wx, y, wz, seed_value, 1) < 0.5):
					id = BlockData.BEDROCK
				elif y == h:
					if biome == BIOME_DESERT:
						id = BlockData.SAND
					elif biome == BIOME_SNOW:
						id = BlockData.SNOW
					elif h < SEA_LEVEL - 1:
						id = BlockData.DIRT
					elif h <= SEA_LEVEL:
						id = BlockData.SAND
					else:
						id = BlockData.GRASS
				elif y >= h - 2 and biome == BIOME_DESERT:
					id = BlockData.SANDSTONE
				elif y >= h - 3:
					id = BlockData.DIRT
				else:
					var r := hash01(wx, y, wz, seed_value, 2)
					if y < 12 and r < 0.0012:
						id = BlockData.DIAMOND_ORE
					elif y < 18 and r < 0.0024:
						id = BlockData.GOLD_ORE
					elif y < 22 and r < 0.0042:
						id = BlockData.IRON_ORE
					elif r < 0.009:
						id = BlockData.COAL_ORE
				data[Chunk.index_of(lx, y, lz)] = id
			if h < SEA_LEVEL:
				for y in range(h + 1, SEA_LEVEL + 1):
					data[Chunk.index_of(lx, y, lz)] = BlockData.WATER
	# Деревья — только вдали от краёв чанка, чтобы не вылезать в соседние.
	if biome_at(cx * CHUNK_SIZE + 8, cz * CHUNK_SIZE + 8, 20) != BIOME_DESERT:
		for lx in range(2, Chunk.SIZE - 2):
			for lz in range(2, Chunk.SIZE - 2):
				var wx := cx * CHUNK_SIZE + lx
				var wz := cz * CHUNK_SIZE + lz
				var h := height_at(wx, wz)
				if data[Chunk.index_of(lx, h, lz)] != BlockData.GRASS:
					continue
				if hash01(wx, h, wz, seed_value, 7) > 0.014:
					continue
				_place_tree(data, lx, lz, h, wx, wz)
	# Применяем сохранённые правки игрока.
	var edits: Array = edits_by_chunk.get(key_of(cx, cz), [])
	for e in edits:
		var lx := int(e[0]) - cx * CHUNK_SIZE
		var lz := int(e[2]) - cz * CHUNK_SIZE
		if lx >= 0 and lx < Chunk.SIZE and lz >= 0 and lz < Chunk.SIZE:
			data[Chunk.index_of(lx, int(e[1]), lz)] = int(e[3])
	return data


func _place_tree(data: PackedInt32Array, lx: int, lz: int, ground: int,
		wx: int, wz: int) -> void:
	var trunk := 4 + int(hash01(wx, ground, wz, seed_value, 8) * 2.0)
	for dy in range(1, trunk + 1):
		data[Chunk.index_of(lx, ground + dy, lz)] = BlockData.LOG
	for dy in range(trunk - 2, trunk + 2):
		var radius := 2 if dy < trunk else 1
		for dx in range(-radius, radius + 1):
			for dz in range(-radius, radius + 1):
				if dx == 0 and dz == 0 and dy < trunk:
					continue
				if abs(dx) == radius and abs(dz) == radius and hash01(wx + dx, ground + dy, wz + dz, seed_value, 9) < 0.5:
					continue
				var idx := Chunk.index_of(lx + dx, ground + dy, lz + dz)
				if data[idx] == BlockData.AIR:
					data[idx] = BlockData.LEAVES
	data[Chunk.index_of(lx, ground + trunk + 1, lz)] = BlockData.LEAVES


func save_game(path: String) -> void:
	var flat := {}
	for key in edits_by_chunk.keys():
		for e in edits_by_chunk[key]:
			flat[str(e[0]) + "," + str(e[1]) + "," + str(e[2])] = int(e[3])
	var payload := {"seed": seed_value, "edits": flat}
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(payload))
		f.close()


## Возвращает true, если сохранения нашлось и загрузилось.
func load_game(path: String) -> bool:
	if not FileAccess.file_exists(path):
		return false
	var f := FileAccess.open(path, FileAccess.READ)
	if not f:
		return false
	var parsed = JSON.parse_string(f.get_as_text())
	f.close()
	if typeof(parsed) != TYPE_DICTIONARY:
		return false
	seed_value = int(parsed.get("seed", 2026))
	edits_by_chunk.clear()
	var flat: Dictionary = parsed.get("edits", {})
	for k in flat.keys():
		var parts := str(k).split(",")
		var wx := int(parts[0])
		var wy := int(parts[1])
		var wz := int(parts[2])
		var ck := key_of(int(floor(float(wx) / CHUNK_SIZE)), int(floor(float(wz) / CHUNK_SIZE)))
		var list: Array = edits_by_chunk.get(ck, [])
		list.append([wx, wy, wz, int(flat[k])])
		edits_by_chunk[ck] = list
	setup(seed_value, edits_by_chunk)
	return true
