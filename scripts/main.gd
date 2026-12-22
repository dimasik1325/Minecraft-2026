extends Node3D

## Главный узел: сцена, день/ночь, облака, взаимодействие с блоками,
## частицы, звук, сохранение.

const SAVE_PATH := "user://minecraft2026_save.json"
# ID блоков хотбара: трава, земля, камень, доски, дерево, листва, песок, стекло, ТНТ.
const HOTBAR_IDS := [1, 2, 3, 8, 6, 7, 5, 9, 18]
const DAY_LENGTH := 600.0
const REACH := 6.0

var world: VoxelWorld
var player: Player
var hud: HUD

var env: Environment
var sky_mat: ProceduralSkyMaterial
var sun: DirectionalLight3D

var clouds: Array = []
var highlight: MeshInstance3D
var highlighted_cell := Vector3i(0, -999, 0)

var playing := false
var paused := false
var current_seed := 2026
var time_of_day := 0.35 # 0.0 — рассвет, 0.25 — полдень, 0.5 — закат
var shake := 0.0
var capture_grace := 0.0

var breaking := false
var placing := false
var break_timer := 0.0
var place_timer := 0.0
var info_timer := 0.0
var autosave_timer := 0.0

var particles: Array = [] # {node, vel, life, max_life}
var sound_players: Array = []
var sound_idx := 0
var sounds := {}


func _ready() -> void:
	_setup_environment()
	world = VoxelWorld.new()
	add_child(world)
	player = Player.new()
	add_child(player)
	player.setup(world)
	hud = HUD.new()
	add_child(hud)
	hud.set_hotbar(world.atlas_image, HOTBAR_IDS)
	hud.play_requested.connect(_on_play_requested)
	hud.load_requested.connect(_on_load_requested)
	hud.resume_requested.connect(_on_resume_requested)
	hud.save_requested.connect(_on_save_requested)
	hud.quit_requested.connect(_on_quit_requested)
	hud.set_load_available(FileAccess.file_exists(SAVE_PATH))
	_build_highlight()
	_build_clouds()
	_build_audio()
	start_world(2026, {})
	hud.show_main_menu()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _setup_environment() -> void:
	var world_env := WorldEnvironment.new()
	env = Environment.new()
	var sky := Sky.new()
	sky_mat = ProceduralSkyMaterial.new()
	sky.sky_material = sky_mat
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(1, 1, 1)
	env.ambient_light_energy = 1.0
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_EXPONENTIAL
	env.fog_density = 0.004
	env.fog_light_color = Color(0.7, 0.85, 1.0)
	world_env.environment = env
	add_child(world_env)

	sun = DirectionalLight3D.new()
	sun.light_energy = 1.2
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 120.0
	add_child(sun)


func start_world(p_seed: int, edits: Dictionary) -> void:
	current_seed = p_seed
	world.setup(p_seed, edits)
	_clear_mobs()
	player.active = false
	player.flying = false
	player.velocity = Vector3.ZERO
	var h := world.height_at(8, 8)
	player.position = Vector3(8.5, h + 2.0, 8.5)
	player.yaw = 0.6
	player.pitch = -0.1
	_spawn_mobs()
	highlighted_cell = Vector3i(0, -999, 0)
	if highlight:
		highlight.visible = false
	hud.set_load_available(FileAccess.file_exists(SAVE_PATH))


func _build_highlight() -> void:
	highlight = MeshInstance3D.new()
	highlight.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(1.0, 0.9, 0.2)
	mat.no_depth_test = false
	highlight.material_override = mat
	highlight.visible = false
	add_child(highlight)


func _update_highlight() -> void:
	var hit := _raycast()
	if hit.is_empty():
		highlight.visible = false
		highlighted_cell = Vector3i(0, -999, 0)
		return
	var cell: Vector3i = hit["pos"]
	if cell != highlighted_cell:
		highlighted_cell = cell
		var mesh := ImmediateMesh.new()
		mesh.surface_begin(Mesh.PRIMITIVE_LINES)
		var p := Vector3(cell)
		var corners := [
			p, p + Vector3(1, 0, 0), p + Vector3(1, 1, 0), p + Vector3(0, 1, 0),
			p + Vector3(0, 0, 1), p + Vector3(1, 0, 1), p + Vector3(1, 1, 1), p + Vector3(0, 1, 1),
		]
		var edges := [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4],
				[0, 4], [1, 5], [2, 6], [3, 7]]
		for e in edges:
			mesh.surface_add_vertex(corners[e[0]])
			mesh.surface_add_vertex(corners[e[1]])
		mesh.surface_end()
		highlight.mesh = mesh
	highlight.visible = true


func _build_clouds() -> void:
	var mat := StandardMaterial3D.new()
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color = Color(1, 1, 1, 0.45)
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	var rng := RandomNumberGenerator.new()
	rng.seed = 42
	for i in 14:
		var mi := MeshInstance3D.new()
		var box := BoxMesh.new()
		box.size = Vector3(rng.randf_range(8.0, 20.0), 0.6, rng.randf_range(8.0, 20.0))
		box.material = mat
		mi.mesh = box
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.position = Vector3(rng.randf_range(-140.0, 140.0), 38.0, rng.randf_range(-140.0, 140.0))
		add_child(mi)
		clouds.append(mi)


func _build_audio() -> void:
	sounds["break"] = _make_noise_sound(0.12, 0.5)
	sounds["place"] = _make_tone_sound(130.0, 0.09, 0.5)
	sounds["explode"] = _make_noise_sound(0.6, 0.8)
	sounds["click"] = _make_tone_sound(600.0, 0.05, 0.3)
	for i in 3:
		var ap := AudioStreamPlayer.new()
		add_child(ap)
		sound_players.append(ap)


func _make_wav(samples: PackedByteArray, rate: int = 22050) -> AudioStreamWAV:
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_8_BITS
	stream.mix_rate = rate
	stream.data = samples
	return stream


func _make_noise_sound(duration: float, volume: float) -> AudioStreamWAV:
	var rate := 22050
	var count := int(duration * rate)
	var samples := PackedByteArray()
	samples.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 7
	for i in count:
		var decay := pow(1.0 - float(i) / float(count), 1.5)
		# FORMAT_8_BITS — со знаком: -127..127, храним байтом через & 0xFF.
		samples[i] = int(clampf(rng.randf_range(-1.0, 1.0) * decay * volume, -1.0, 1.0) * 127.0) & 0xFF
	return _make_wav(samples, rate)


func _make_tone_sound(freq: float, duration: float, volume: float) -> AudioStreamWAV:
	var rate := 22050
	var count := int(duration * rate)
	var samples := PackedByteArray()
	samples.resize(count)
	for i in count:
		var t := float(i) / float(rate)
		var decay := 1.0 - float(i) / float(count)
		samples[i] = int(clampf(sin(TAU * freq * t) * decay * volume, -1.0, 1.0) * 127.0) & 0xFF
	return _make_wav(samples, rate)


func _play_sound(name: String) -> void:
	if sound_players.is_empty():
		return
	var ap: AudioStreamPlayer = sound_players[sound_idx]
	sound_idx = (sound_idx + 1) % sound_players.size()
	ap.stream = sounds.get(name)
	if ap.stream:
		ap.play()


# ---------- Управление миром ----------

func _on_play_requested(seed_text: String) -> void:
	var new_seed := seed_text.strip_edges().to_int()
	if new_seed != current_seed:
		start_world(new_seed, {})
	_begin_play()
	_play_sound("click")


func _on_load_requested() -> void:
	if world.load_game(SAVE_PATH):
		current_seed = world.seed_value
		_clear_mobs()
		player.active = false
		var h := world.height_at(8, 8)
		player.position = Vector3(8.5, h + 2.0, 8.5)
		player.velocity = Vector3.ZERO
		_spawn_mobs()
		hud.show_toast("Сохранение загружено!")
		_begin_play()
	else:
		hud.show_toast("Сохранение не найдено")


func _on_resume_requested() -> void:
	paused = false
	player.active = true
	hud.hide_menus()
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	capture_grace = 0.25
	_play_sound("click")


func _on_save_requested() -> void:
	world.save_game(SAVE_PATH)
	hud.show_toast("Мир сохранён!")
	_play_sound("click")


func _on_quit_requested() -> void:
	playing = false
	paused = false
	player.active = false
	breaking = false
	placing = false
	hud.show_main_menu()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	_play_sound("click")


func _begin_play() -> void:
	playing = true
	paused = false
	player.active = true
	hud.hide_menus()
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	capture_grace = 0.25


func _pause() -> void:
	if not playing:
		return
	paused = true
	player.active = false
	breaking = false
	placing = false
	hud.show_pause()
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and not event.echo:
		var key_event := event as InputEventKey
		if key_event.pressed and key_event.keycode == KEY_ESCAPE and playing:
			if paused:
				_on_resume_requested()
			else:
				_pause()
			return
		if key_event.pressed and key_event.keycode == KEY_S \
				and key_event.ctrl_pressed and playing:
			_on_save_requested()
			return
		if key_event.pressed and playing and not paused and key_event.keycode >= KEY_1 \
				and key_event.keycode <= KEY_9:
			hud.select_slot(key_event.keycode - KEY_1)
			return
	if not playing or paused or Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
		return
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_WHEEL_UP and mb.pressed:
			hud.select_slot(hud.selected_index - 1)
		elif mb.button_index == MOUSE_BUTTON_WHEEL_DOWN and mb.pressed:
			hud.select_slot(hud.selected_index + 1)
		elif mb.button_index == MOUSE_BUTTON_LEFT:
			breaking = mb.pressed
			break_timer = 0.0
			if mb.pressed and capture_grace <= 0.0:
				_break_targeted()
		elif mb.button_index == MOUSE_BUTTON_RIGHT:
			placing = mb.pressed
			place_timer = 0.0
			if mb.pressed and capture_grace <= 0.0:
				_place_targeted()


func _process(delta: float) -> void:
	if player:
		world.focus_position = player.position
	if capture_grace > 0.0:
		capture_grace -= delta
	_update_sun(delta)
	_update_clouds(delta)
	_update_particles(delta)
	if playing and not paused:
		_update_highlight()
		if breaking:
			break_timer -= delta
			if break_timer <= 0.0:
				break_timer = 0.22
				_break_targeted()
		if placing:
			place_timer -= delta
			if place_timer <= 0.0:
				place_timer = 0.22
				_place_targeted()
		if shake > 0.0:
			shake = maxf(shake - delta * 2.5, 0.0)
			var s := shake * 0.12
			player.camera.position = Vector3(randf_range(-s, s), Player.EYE + randf_range(-s, s),
					randf_range(-s, s))
		elif player.camera.position != Vector3(0, Player.EYE, 0):
			player.camera.position = Vector3(0, Player.EYE, 0)
		info_timer -= delta
		if info_timer <= 0.0:
			info_timer = 0.25
			var p := player.position
			var flying_text := " • Полёт" if player.flying else ""
			hud.update_info("FPS: %d   XYZ: %d / %d / %d   Чанк: %d, %d%s" % [
				Engine.get_frames_per_second(), int(p.x), int(p.y), int(p.z),
				int(floor(p.x / 16.0)), int(floor(p.z / 16.0)), flying_text])
		autosave_timer -= delta
		if autosave_timer <= 0.0:
			autosave_timer = 90.0
			if not world.edits_by_chunk.is_empty():
				world.save_game(SAVE_PATH)
				hud.show_toast("Мир автосохранён")


# ---------- День / ночь ----------

func _update_sun(delta: float) -> void:
	time_of_day = fmod(time_of_day + delta / DAY_LENGTH, 1.0)
	var elevation := sin(TAU * time_of_day) # -1..1, 1 = полдень
	var elevation_deg := 90.0 * elevation
	sun.rotation = Vector3(deg_to_rad(-elevation_deg), deg_to_rad(-30.0), 0.0)
	sun.light_energy = 0.08 + maxf(elevation, 0.0) * 1.15
	env.ambient_light_energy = 0.25 + maxf(elevation, 0.0) * 0.75
	var day_factor := clampf(elevation * 1.6 + 0.35, 0.0, 1.0)
	env.ambient_light_color = Color(0.15, 0.2, 0.35).lerp(Color(1, 1, 1), day_factor)
	sky_mat.sky_top_color = Color(0.02, 0.03, 0.1).lerp(Color(0.3, 0.55, 0.95), day_factor)
	sky_mat.sky_horizon_color = Color(0.1, 0.12, 0.22).lerp(Color(0.7, 0.85, 1.0), day_factor)
	sky_mat.ground_bottom_color = Color(0.02, 0.02, 0.04).lerp(Color(0.35, 0.45, 0.5), day_factor)
	sky_mat.ground_horizon_color = sky_mat.sky_horizon_color
	env.fog_light_color = sky_mat.sky_horizon_color


func _update_clouds(delta: float) -> void:
	if player == null:
		return
	for mi in clouds:
		var cloud := mi as MeshInstance3D
		cloud.position.x += delta * 2.0
		var dx := cloud.position.x - player.position.x
		var dz := cloud.position.z - player.position.z
		if dx > 150.0:
			cloud.position.x -= 300.0
		elif dx < -150.0:
			cloud.position.x += 300.0
		if dz > 150.0:
			cloud.position.z -= 300.0
		elif dz < -150.0:
			cloud.position.z += 300.0


# ---------- Воксельный рейкаст (DDA) ----------

func _raycast() -> Dictionary:
	if player == null or world == null:
		return {}
	var origin := player.camera.global_position
	var dir := -player.camera.global_transform.basis.z.normalized()
	var cell := Vector3i(int(floor(origin.x)), int(floor(origin.y)), int(floor(origin.z)))
	var step := Vector3i(1 if dir.x > 0.0 else -1, 1 if dir.y > 0.0 else -1,
			1 if dir.z > 0.0 else -1)
	var t_delta := Vector3(1.0 / maxf(absf(dir.x), 0.00001),
			1.0 / maxf(absf(dir.y), 0.00001), 1.0 / maxf(absf(dir.z), 0.00001))
	var t_max := Vector3(
			(float(cell.x + 1) - origin.x if dir.x > 0.0 else origin.x - float(cell.x)) * t_delta.x,
			(float(cell.y + 1) - origin.y if dir.y > 0.0 else origin.y - float(cell.y)) * t_delta.y,
			(float(cell.z + 1) - origin.z if dir.z > 0.0 else origin.z - float(cell.z)) * t_delta.z)
	var normal := Vector3i.ZERO
	var t := 0.0
	for _i in 64:
		var id := world.get_block(cell.x, cell.y, cell.z)
		if id != BlockData.AIR and id != BlockData.WATER:
			return {"pos": cell, "normal": normal, "block": id}
		if t_max.x < t_max.y and t_max.x < t_max.z:
			t = t_max.x
			t_max.x += t_delta.x
			cell.x += step.x
			normal = Vector3i(-step.x, 0, 0)
		elif t_max.y < t_max.z:
			t = t_max.y
			t_max.y += t_delta.y
			cell.y += step.y
			normal = Vector3i(0, -step.y, 0)
		else:
			t = t_max.z
			t_max.z += t_delta.z
			cell.z += step.z
			normal = Vector3i(0, 0, -step.z)
		if t > REACH:
			break
	return {}


func _break_targeted() -> void:
	var hit := _raycast()
	if hit.is_empty():
		return
	var cell: Vector3i = hit["pos"]
	var id: int = hit["block"]
	if not BlockData.is_breakable(id):
		return
	world.set_block(cell.x, cell.y, cell.z, BlockData.AIR)
	_spawn_particles(Vector3(cell) + Vector3(0.5, 0.5, 0.5), id, 12)
	if id == BlockData.TNT:
		_explode(cell)
	else:
		_play_sound("break")


func _place_targeted() -> void:
	var hit := _raycast()
	if hit.is_empty():
		return
	var cell: Vector3i = hit["pos"]
	var normal: Vector3i = hit["normal"]
	var target := cell + normal
	if target.y < 0 or target.y >= VoxelWorld.WORLD_HEIGHT:
		return
	var existing := world.get_block(target.x, target.y, target.z)
	if existing != BlockData.AIR and existing != BlockData.WATER:
		return
	# Не ставим блок внутрь игрока.
	var p := player.position
	if target.x + 1 > p.x - 0.3 and target.x < p.x + 0.3 \
			and target.z + 1 > p.z - 0.3 and target.z < p.z + 0.3 \
			and target.y + 1 > p.y and target.y < p.y + Player.HEIGHT:
		return
	var id: int = HOTBAR_IDS[hud.selected_index]
	world.set_block(target.x, target.y, target.z, id)
	_play_sound("place")


func _explode(center: Vector3i) -> void:
	_play_sound("explode")
	shake = 1.0
	for dx in range(-3, 4):
		for dy in range(-3, 4):
			for dz in range(-3, 4):
				if Vector3(dx, dy, dz).length() <= 3.2:
					var pos := center + Vector3i(dx, dy, dz)
					var id := world.get_block(pos.x, pos.y, pos.z)
					if BlockData.is_breakable(id):
						world.set_block(pos.x, pos.y, pos.z, BlockData.AIR)
	_spawn_particles(Vector3(center) + Vector3(0.5, 0.5, 0.5), BlockData.TNT, 30)
	hud.show_toast("💥 Взрыв!")


# ---------- Частицы ----------

func _spawn_particles(pos: Vector3, block_id: int, count: int) -> void:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = BlockData.base_color(block_id)
	mat.roughness = 1.0
	for i in count:
		var mi := MeshInstance3D.new()
		var box := BoxMesh.new()
		box.size = Vector3.ONE * 0.09
		box.material = mat
		mi.mesh = box
		mi.position = pos + Vector3(randf_range(-0.3, 0.3), randf_range(-0.3, 0.3),
				randf_range(-0.3, 0.3))
		add_child(mi)
		particles.append({
			"node": mi,
			"vel": Vector3(randf_range(-3.0, 3.0), randf_range(2.0, 6.0), randf_range(-3.0, 3.0)),
			"life": 0.55,
		})


func _update_particles(delta: float) -> void:
	for i in range(particles.size() - 1, -1, -1):
		var p: Dictionary = particles[i]
		p["life"] = float(p["life"]) - delta
		if float(p["life"]) <= 0.0:
			(p["node"] as Node).queue_free()
			particles.remove_at(i)
			continue
		var vel: Vector3 = p["vel"]
		vel.y -= 18.0 * delta
		p["vel"] = vel
		(p["node"] as Node3D).position += vel * delta
		(p["node"] as Node3D).rotation += Vector3(delta * 6.0, delta * 4.0, 0.0)


# ---------- Мобы ----------

func _clear_mobs() -> void:
	for child in get_children():
		if child is Mob:
			child.queue_free()


func _spawn_mobs() -> void:
	for i in 6:
		var angle := randf() * TAU
		var dist := randf_range(12.0, 30.0)
		var wx := int(player.position.x + cos(angle) * dist)
		var wz := int(player.position.z + sin(angle) * dist)
		var h := world.height_at(wx, wz)
		if h < VoxelWorld.SEA_LEVEL:
			continue
		var mob := Mob.new()
		add_child(mob)
		mob.setup(world, "pig" if i % 2 == 0 else "sheep",
				Vector3(wx + 0.5, h + 1.0, wz + 0.5))
