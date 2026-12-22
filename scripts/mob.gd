class_name Mob
extends Node3D

## Простой мирный моб: свинья или овца. Гуляет, падает под гравитацией,
## запрыгивает на блоки высотой 1.

var world: VoxelWorld
var kind := "pig"
var velocity_y := 0.0
var state_time := 0.0
var move_dir := Vector3.ZERO
var speed := 1.2

var body: MeshInstance3D
var head: MeshInstance3D
var legs: Array = []


func setup(p_world: VoxelWorld, p_kind: String, pos: Vector3) -> void:
	world = p_world
	kind = p_kind
	position = pos
	var body_color := Color(0.95, 0.55, 0.6) if kind == "pig" else Color(0.95, 0.95, 0.95)
	var dark_color := Color(0.8, 0.45, 0.5) if kind == "pig" else Color(0.55, 0.55, 0.55)
	var body_mat := StandardMaterial3D.new()
	body_mat.albedo_color = body_color
	body_mat.roughness = 0.9
	var dark_mat := StandardMaterial3D.new()
	dark_mat.albedo_color = dark_color
	dark_mat.roughness = 0.9

	body = _box(Vector3(0.9, 0.7, 1.4), body_mat, Vector3(0.0, 0.75, 0.0))
	head = _box(Vector3(0.6, 0.55, 0.6), body_mat, Vector3(0.0, 1.1, 0.95))
	add_child(body)
	add_child(head)
	for offset in [Vector3(-0.3, 0.25, 0.5), Vector3(0.3, 0.25, 0.5),
			Vector3(-0.3, 0.25, -0.5), Vector3(0.3, 0.25, -0.5)]:
		var leg := _box(Vector3(0.22, 0.5, 0.22), dark_mat, offset)
		add_child(leg)
		legs.append(leg)


func _box(size: Vector3, mat: Material, pos: Vector3) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh.material = mat
	mi.mesh = mesh
	mi.position = pos
	return mi


func _process(delta: float) -> void:
	if world == null:
		return
	state_time -= delta
	if state_time <= 0.0:
		state_time = randf_range(2.0, 5.0)
		if randf() < 0.6:
			var d := Vector3(randf_range(-1.0, 1.0), 0.0, randf_range(-1.0, 1.0))
			move_dir = d.normalized() if d.length() > 0.1 else Vector3.ZERO
		else:
			move_dir = Vector3.ZERO

	var grounded := _grounded()
	if not grounded:
		velocity_y -= 22.0 * delta
		position.y += velocity_y * delta
	else:
		velocity_y = 0.0

	if move_dir != Vector3.ZERO and grounded:
		var ahead := Vector3i(int(floor(position.x + move_dir.x * 0.9)),
				int(floor(position.y + 0.4)), int(floor(position.z + move_dir.z * 0.9)))
		if world.is_solid(ahead.x, ahead.y, ahead.z):
			# Пытаемся запрыгнуть на блок.
			var above := Vector3i(ahead.x, ahead.y + 1, ahead.z)
			if not world.is_solid(above.x, above.y, above.z):
				position.y += 1.0
				position += move_dir * speed * delta
			else:
				move_dir = Vector3.ZERO
		else:
			position += move_dir * speed * delta
			rotation.y = atan2(move_dir.x, move_dir.z)

	var swing := 0.0
	if move_dir != Vector3.ZERO and grounded:
		swing = sin(Time.get_ticks_msec() / 1000.0 * 8.0) * 0.5
	for i in legs.size():
		(legs[i] as MeshInstance3D).rotation.x = swing if i % 2 == 0 else -swing


func _grounded() -> bool:
	if world == null:
		return false
	return world.is_solid(int(floor(position.x)), int(floor(position.y - 0.1)),
			int(floor(position.z)))
