class_name Chunk
extends RefCounted

## Данные чанка 16x32x16 и построение мешей только видимых граней.

const SIZE := 16
const HEIGHT := 32


var cx := 0
var cz := 0
var data := PackedInt32Array()


func _init(p_cx: int = 0, p_cz: int = 0) -> void:
	cx = p_cx
	cz = p_cz
	data.resize(SIZE * HEIGHT * SIZE)


static func index_of(x: int, y: int, z: int) -> int:
	return (y * SIZE + z) * SIZE + x


func get_local(x: int, y: int, z: int) -> int:
	if x < 0 or x >= SIZE or z < 0 or z >= SIZE or y < 0 or y >= HEIGHT:
		return BlockData.AIR
	return data[index_of(x, y, z)]


func set_local(x: int, y: int, z: int, id: int) -> void:
	if x < 0 or x >= SIZE or z < 0 or z >= SIZE or y < 0 or y >= HEIGHT:
		return
	data[index_of(x, y, z)] = id


## Таблица граней: направление, 4 угла (порядок — CCW снаружи) и затенение.
func _faces() -> Array:
	return [
		{ # +X
			"dir": Vector3i(1, 0, 0),
			"corners": [Vector3(1, 0, 1), Vector3(1, 1, 1), Vector3(1, 1, 0), Vector3(1, 0, 0)],
			"shade": 0.8,
		},
		{ # -X
			"dir": Vector3i(-1, 0, 0),
			"corners": [Vector3(0, 0, 0), Vector3(0, 1, 0), Vector3(0, 1, 1), Vector3(0, 0, 1)],
			"shade": 0.8,
		},
		{ # +Y (верх)
			"dir": Vector3i(0, 1, 0),
			"corners": [Vector3(0, 1, 0), Vector3(1, 1, 0), Vector3(1, 1, 1), Vector3(0, 1, 1)],
			"shade": 1.0,
		},
		{ # -Y (низ)
			"dir": Vector3i(0, -1, 0),
			"corners": [Vector3(0, 0, 0), Vector3(0, 0, 1), Vector3(1, 0, 1), Vector3(1, 0, 0)],
			"shade": 0.5,
		},
		{ # +Z
			"dir": Vector3i(0, 0, 1),
			"corners": [Vector3(0, 0, 1), Vector3(0, 1, 1), Vector3(1, 1, 1), Vector3(1, 0, 1)],
			"shade": 0.65,
		},
		{ # -Z
			"dir": Vector3i(0, 0, -1),
			"corners": [Vector3(1, 0, 0), Vector3(1, 1, 0), Vector3(0, 1, 0), Vector3(0, 0, 0)],
			"shade": 0.65,
		},
	]


func _tile_for_face(id: int, dir: Vector3i) -> int:
	if dir.y > 0:
		return BlockData.top_tile(id)
	if dir.y < 0:
		return BlockData.bottom_tile(id)
	return BlockData.side_tile(id)


## Возвращает [непрозрачный меш или null, прозрачный меш или null].
func build_meshes(world: Node) -> Array:
	var opaque := _MeshBuilder.new()
	var transparent := _MeshBuilder.new()
	var faces := _faces()

	for y in HEIGHT:
		for z in SIZE:
			for x in SIZE:
				var id := data[index_of(x, y, z)]
				if id == BlockData.AIR:
					continue
				var builder := transparent if (id == BlockData.WATER or id == BlockData.GLASS) else opaque
				var wx := cx * SIZE + x
				var wz := cz * SIZE + z
				for face in faces:
					var dir: Vector3i = face["dir"]
					var nid: int = world.get_block_raw(wx + dir.x, y + dir.y, wz + dir.z)
					if nid != BlockData.AIR and nid != id and not BlockData.is_transparent(nid):
						continue
					if nid == id and BlockData.is_transparent(id):
						continue
					if nid != BlockData.AIR and nid == id:
						continue
					# Граница между непрозрачным блоком и прозрачным соседом видна,
					# а между двумя одинаковыми прозрачными — нет.
					builder.add_face(x, y, z, face, _tile_for_face(id, dir))

	return [opaque.build(), transparent.build()]


class _MeshBuilder:
	extends RefCounted

	var verts := PackedVector3Array()
	var normals := PackedVector3Array()
	var uvs := PackedVector2Array()
	var colors := PackedColorArray()
	var indices := PackedInt32Array()

	func add_face(x: int, y: int, z: int, face: Dictionary, tile: int) -> void:
		var dir: Vector3i = face["dir"]
		var shade: float = face["shade"]
		var corners: Array = face["corners"]
		var base := verts.size()
		var col := tile % 16
		var row := tile / 16
		var uv_min := Vector2(col * 16.0, row * 16.0) / 256.0
		var uv_size := Vector2(16.0, 16.0) / 256.0
		for corner in corners:
			var c: Vector3 = corner
			verts.append(Vector3(x, y, z) + c)
			normals.append(Vector3(dir))
			var u := 0.0
			var v := 0.0
			if absf(dir.x) == 1.0:
				u = c.z
				v = 1.0 - c.y
			elif absf(dir.y) == 1.0:
				u = c.x
				v = 1.0 - c.z
			else:
				u = c.x
				v = 1.0 - c.y
			uvs.append(uv_min + Vector2(u, v) * uv_size)
			colors.append(Color(shade, shade, shade))
		indices.append_array([base, base + 2, base + 1, base, base + 3, base + 2])

	func build() -> ArrayMesh:
		if verts.is_empty():
			return null
		var arrays: Array = []
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX] = verts
		arrays[Mesh.ARRAY_NORMAL] = normals
		arrays[Mesh.ARRAY_TEX_UV] = uvs
		arrays[Mesh.ARRAY_COLOR] = colors
		arrays[Mesh.ARRAY_INDEX] = indices
		var mesh := ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
		return mesh
