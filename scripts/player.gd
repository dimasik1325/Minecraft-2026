class_name Player
extends Node3D

## Игрок от первого лица: WASD, прыжки, плавание, полёт, столкновение с вокселями.

const HALF_WIDTH := 0.3
const HEIGHT := 1.8
const EYE := 1.62
const WALK_SPEED := 5.6
const SPRINT_SPEED := 8.6
const FLY_SPEED := 11.0
const GRAVITY := 28.0
const JUMP_VELOCITY := 9.0

var world: VoxelWorld
var camera: Camera3D
var velocity := Vector3.ZERO
var on_ground := false
var flying := false
var active := false
var yaw := 0.0
var pitch := 0.0


func _ready() -> void:
	camera = Camera3D.new()
	camera.position = Vector3(0.0, EYE, 0.0)
	camera.fov = 75.0
	camera.near = 0.1
	camera.far = 300.0
	add_child(camera)


func setup(p_world: VoxelWorld) -> void:
	world = p_world


func _unhandled_input(event: InputEvent) -> void:
	if not active or Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
		return
	if event is InputEventMouseMotion:
		var motion := event as InputEventMouseMotion
		yaw -= motion.relative.x * 0.0032
		pitch = clampf(pitch - motion.relative.y * 0.0032, -1.55, 1.55)
	elif event is InputEventKey and not event.echo:
		var key_event := event as InputEventKey
		if key_event.pressed and key_event.keycode == KEY_F:
			flying = not flying
			if flying:
				velocity = Vector3.ZERO


func _physics_process(delta: float) -> void:
	if not active or world == null:
		return
	rotation.y = yaw
	camera.rotation.x = pitch

	var forward := Vector3(-sin(yaw), 0.0, -cos(yaw))
	var right := Vector3(cos(yaw), 0.0, -sin(yaw))
	var input_dir := Vector3.ZERO
	if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP):
		input_dir += forward
	if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN):
		input_dir -= forward
	if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT):
		input_dir += right
	if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT):
		input_dir -= right
	if input_dir.length() > 0.01:
		input_dir = input_dir.normalized()

	var in_water := _in_water()
	if flying:
		var up := 0.0
		if Input.is_physical_key_pressed(KEY_SPACE):
			up += 1.0
		if Input.is_physical_key_pressed(KEY_C):
			up -= 1.0
		var desired := input_dir * FLY_SPEED + Vector3.UP * up * FLY_SPEED
		velocity = velocity.lerp(desired, clampf(delta * 12.0, 0.0, 1.0))
	else:
		var speed := SPRINT_SPEED if Input.is_physical_key_pressed(KEY_SHIFT) else WALK_SPEED
		if in_water:
			speed *= 0.6
			velocity.y -= GRAVITY * 0.25 * delta
			velocity.y = maxf(velocity.y, -3.0)
			if Input.is_physical_key_pressed(KEY_SPACE):
				velocity.y = 3.6
		else:
			velocity.y -= GRAVITY * delta
			velocity.y = maxf(velocity.y, -55.0)
			if on_ground and Input.is_physical_key_pressed(KEY_SPACE):
				velocity.y = JUMP_VELOCITY
		var horizontal := Vector3(velocity.x, 0.0, velocity.z)
		var target := input_dir * speed
		var accel := 12.0 if on_ground else 3.0
		horizontal = horizontal.lerp(target, clampf(delta * accel, 0.0, 1.0))
		velocity.x = horizontal.x
		velocity.z = horizontal.z

	_move_axis(Vector3(velocity.x * delta, 0.0, 0.0))
	_move_axis(Vector3(0.0, velocity.y * delta, 0.0))
	_move_axis(Vector3(0.0, 0.0, velocity.z * delta))


func _in_water() -> bool:
	if world == null:
		return false
	var feet := Vector3i(int(floor(position.x)), int(floor(position.y + 0.4)), int(floor(position.z)))
	var head := Vector3i(int(floor(position.x)), int(floor(position.y + 1.4)), int(floor(position.z)))
	return world.get_block(feet.x, feet.y, feet.z) == BlockData.WATER \
			or world.get_block(head.x, head.y, head.z) == BlockData.WATER


func _box_collides(pos: Vector3) -> bool:
	if world == null:
		return false
	var min_b := Vector3(pos.x - HALF_WIDTH, pos.y, pos.z - HALF_WIDTH)
	var max_b := Vector3(pos.x + HALF_WIDTH, pos.y + HEIGHT, pos.z + HALF_WIDTH)
	for x in range(int(floor(min_b.x)), int(floor(max_b.x)) + 1):
		for y in range(int(floor(min_b.y)), int(floor(max_b.y)) + 1):
			for z in range(int(floor(min_b.z)), int(floor(max_b.z)) + 1):
				if world.is_solid(x, y, z):
					return true
	return false


func _move_axis(delta_pos: Vector3) -> void:
	if delta_pos == Vector3.ZERO:
		return
	var new_pos := position + delta_pos
	if _box_collides(new_pos):
		if delta_pos.y < 0.0:
			on_ground = true
		elif delta_pos.y > 0.0:
			velocity.y = minf(velocity.y, 0.0)
		elif delta_pos.x != 0.0:
			velocity.x = 0.0
		elif delta_pos.z != 0.0:
			velocity.z = 0.0
	else:
		position = new_pos
		if delta_pos.y < 0.0:
			on_ground = false
