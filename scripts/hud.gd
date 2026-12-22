class_name HUD
extends CanvasLayer

## Интерфейс: главное меню, пауза, хотбар, прицел, информация и подсказки.

signal play_requested(seed_text: String)
signal load_requested
signal resume_requested
signal save_requested
signal quit_requested

var main_menu: Control
var pause_menu: Control
var seed_edit: LineEdit
var load_button: Button
var hotbar: HBoxContainer
var slots: Array = [] # PanelContainer
var slot_styles: Array = [] # StyleBoxFlat (обычный)
var slot_selected_styles: Array = [] # StyleBoxFlat (выбранный)
var info_label: Label
var toast_label: Label
var selected_name_label: Label
var help_label: Label
var toast_timer := 0.0
var selected_index := 0
var block_ids: Array = []


func _ready() -> void:
	layer = 10
	_build_hud()
	_build_menus()


func _make_style(col: Color, border_col: Color, border_w: int, radius: int = 6) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = col
	sb.border_color = border_col
	sb.set_border_width_all(border_w)
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = 6
	sb.content_margin_right = 6
	sb.content_margin_top = 6
	sb.content_margin_bottom = 6
	return sb


func _make_button(text: String) -> Button:
	var btn := Button.new()
	btn.text = text
	btn.custom_minimum_size = Vector2(280, 44)
	btn.add_theme_font_size_override("font_size", 20)
	btn.add_theme_stylebox_override("normal", _make_style(Color(0.18, 0.2, 0.24, 0.95),
			Color(0.6, 0.65, 0.75), 2))
	btn.add_theme_stylebox_override("hover", _make_style(Color(0.3, 0.42, 0.55, 0.98),
			Color(0.95, 0.8, 0.3), 2))
	btn.add_theme_stylebox_override("pressed", _make_style(Color(0.2, 0.3, 0.4, 0.98),
			Color(1.0, 0.85, 0.3), 3))
	return btn


func _make_title(text: String, size: int) -> Label:
	var label := Label.new()
	label.text = text
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.add_theme_font_size_override("font_size", size)
	label.add_theme_color_override("font_color", Color(1, 1, 1))
	label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
	label.add_theme_constant_override("shadow_offset_x", 2)
	label.add_theme_constant_override("shadow_offset_y", 2)
	return label


func _build_hud() -> void:
	# Прицел.
	var cross := Label.new()
	cross.text = "+"
	cross.set_anchors_preset(Control.PRESET_CENTER)
	cross.offset_left = -16
	cross.offset_top = -20
	cross.offset_right = 16
	cross.offset_bottom = 20
	cross.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	cross.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	cross.add_theme_font_size_override("font_size", 36)
	cross.add_theme_color_override("font_color", Color(1, 1, 1, 0.9))
	cross.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
	cross.add_theme_constant_override("shadow_offset_x", 1)
	cross.add_theme_constant_override("shadow_offset_y", 1)
	add_child(cross)

	# Информация сверху слева.
	info_label = Label.new()
	info_label.set_anchors_preset(Control.PRESET_TOP_LEFT)
	info_label.offset_left = 12
	info_label.offset_top = 10
	info_label.add_theme_font_size_override("font_size", 16)
	info_label.add_theme_color_override("font_color", Color(1, 1, 1, 0.95))
	info_label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.85))
	info_label.add_theme_constant_override("shadow_offset_x", 1)
	info_label.add_theme_constant_override("shadow_offset_y", 1)
	add_child(info_label)

	# Подсказка снизу слева.
	help_label = Label.new()
	help_label.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	help_label.offset_left = 12
	help_label.offset_top = -78
	help_label.offset_right = 620
	help_label.offset_bottom = -10
	help_label.add_theme_font_size_override("font_size", 14)
	help_label.add_theme_color_override("font_color", Color(1, 1, 1, 0.75))
	help_label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.85))
	help_label.add_theme_constant_override("shadow_offset_x", 1)
	help_label.add_theme_constant_override("shadow_offset_y", 1)
	help_label.text = "WASD — движение  •  Пробел — прыжок / плыть  •  Shift — бег\n" \
			+ "ЛКМ — разрушить  •  ПКМ — поставить  •  F — полёт  •  1-9 / колесо — выбор блока\n" \
			+ "Esc — пауза  •  Ctrl+S — сохранить"
	add_child(help_label)

	# Имя выбранного блока над хотбаром.
	selected_name_label = Label.new()
	selected_name_label.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	selected_name_label.offset_left = -160
	selected_name_label.offset_top = -96
	selected_name_label.offset_right = 160
	selected_name_label.offset_bottom = -70
	selected_name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	selected_name_label.add_theme_font_size_override("font_size", 18)
	selected_name_label.add_theme_color_override("font_color", Color(1, 1, 1, 0.95))
	selected_name_label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.85))
	selected_name_label.add_theme_constant_override("shadow_offset_x", 1)
	selected_name_label.add_theme_constant_override("shadow_offset_y", 1)
	add_child(selected_name_label)

	# Хотбар.
	hotbar = HBoxContainer.new()
	hotbar.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	hotbar.offset_left = -200
	hotbar.offset_top = -64
	hotbar.offset_right = 200
	hotbar.offset_bottom = -12
	hotbar.add_theme_constant_override("separation", 6)
	hotbar.alignment = BoxContainer.ALIGNMENT_CENTER
	add_child(hotbar)

	# Всплывающее сообщение.
	toast_label = Label.new()
	toast_label.set_anchors_preset(Control.PRESET_CENTER)
	toast_label.offset_left = -260
	toast_label.offset_top = 60
	toast_label.offset_right = 260
	toast_label.offset_bottom = 100
	toast_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast_label.add_theme_font_size_override("font_size", 20)
	toast_label.add_theme_color_override("font_color", Color(1, 0.9, 0.4))
	toast_label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.9))
	toast_label.add_theme_constant_override("shadow_offset_x", 1)
	toast_label.add_theme_constant_override("shadow_offset_y", 1)
	toast_label.visible = false
	add_child(toast_label)


func set_hotbar(atlas_image: Image, p_block_ids: Array) -> void:
	block_ids = p_block_ids
	for child in hotbar.get_children():
		child.queue_free()
	slots.clear()
	slot_styles.clear()
	slot_selected_styles.clear()
	for i in block_ids.size():
		var id: int = block_ids[i]
		var panel := PanelContainer.new()
		panel.custom_minimum_size = Vector2(44, 44)
		var normal := _make_style(Color(0.12, 0.12, 0.14, 0.7), Color(0.75, 0.75, 0.75, 0.8), 2)
		var selected := _make_style(Color(0.2, 0.2, 0.24, 0.85), Color(1.0, 0.85, 0.3, 1.0), 3)
		slot_styles.append(normal)
		slot_selected_styles.append(selected)
		panel.add_theme_stylebox_override("panel", normal)
		var icon := TextureRect.new()
		icon.custom_minimum_size = Vector2(32, 32)
		icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		icon.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		var tile := BlockData.side_tile(id)
		var rect := Rect2i((tile % 16) * 16, (tile / 16) * 16, 16, 16)
		icon.texture = ImageTexture.create_from_image(atlas_image.get_region(rect))
		icon.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		icon.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		var num := Label.new()
		num.text = str(i + 1)
		num.add_theme_font_size_override("font_size", 12)
		num.add_theme_color_override("font_color", Color(1, 1, 1, 0.9))
		num.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.9))
		num.add_theme_constant_override("shadow_offset_x", 1)
		num.add_theme_constant_override("shadow_offset_y", 1)
		num.set_anchors_preset(Control.PRESET_TOP_LEFT)
		num.offset_left = 3
		num.offset_top = 1
		panel.add_child(icon)
		panel.add_child(num)
		hotbar.add_child(panel)
		slots.append(panel)
	select_slot(0)


func select_slot(i: int) -> void:
	if block_ids.is_empty():
		return
	selected_index = clampi(i, 0, block_ids.size() - 1)
	for j in slots.size():
		(slots[j] as PanelContainer).add_theme_stylebox_override(
				"panel", slot_selected_styles[j] if j == selected_index else slot_styles[j])
	selected_name_label.text = BlockData.block_name(int(block_ids[selected_index]))


func update_info(text: String) -> void:
	info_label.text = text


func show_toast(text: String) -> void:
	toast_label.text = text
	toast_label.visible = true
	toast_timer = 2.5


func _process(delta: float) -> void:
	if toast_timer > 0.0:
		toast_timer -= delta
		if toast_timer <= 0.0:
			toast_label.visible = false


func _build_menus() -> void:
	main_menu = _make_menu()
	var vbox := main_menu.get_meta("vbox") as VBoxContainer
	vbox.add_child(_make_title("⛏ MINECRAFT 2026", 56))
	var sub := _make_title("Воксельный мир на Godot 4 • добывай, строй, исследуй!", 18)
	sub.add_theme_color_override("font_color", Color(0.85, 0.9, 1.0, 0.95))
	vbox.add_child(sub)
	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(1, 18)
	vbox.add_child(spacer)
	var seed_row := HBoxContainer.new()
	seed_row.alignment = BoxContainer.ALIGNMENT_CENTER
	seed_row.add_theme_constant_override("separation", 10)
	var seed_label := Label.new()
	seed_label.text = "Сид мира:"
	seed_label.add_theme_font_size_override("font_size", 18)
	seed_label.add_theme_color_override("font_color", Color(1, 1, 1))
	seed_row.add_child(seed_label)
	seed_edit = LineEdit.new()
	seed_edit.text = "2026"
	seed_edit.custom_minimum_size = Vector2(160, 36)
	seed_edit.add_theme_font_size_override("font_size", 18)
	seed_row.add_child(seed_edit)
	vbox.add_child(seed_row)
	var spacer2 := Control.new()
	spacer2.custom_minimum_size = Vector2(1, 14)
	vbox.add_child(spacer2)
	var play_btn := _make_button("▶  Играть")
	play_btn.pressed.connect(func() -> void: play_requested.emit(seed_edit.text))
	vbox.add_child(play_btn)
	load_button = _make_button("📂  Загрузить сохранённый мир")
	load_button.pressed.connect(func() -> void: load_requested.emit())
	vbox.add_child(load_button)
	var hint := _make_title("Разрушай блоки ЛКМ, ставь ПКМ. Разрушение ТНТ — взрыв!", 15)
	hint.add_theme_color_override("font_color", Color(1, 1, 1, 0.7))
	vbox.add_child(hint)
	add_child(main_menu)

	pause_menu = _make_menu()
	var pvbox := pause_menu.get_meta("vbox") as VBoxContainer
	pvbox.add_child(_make_title("⏸ Пауза", 48))
	var resume_btn := _make_button("▶  Продолжить")
	resume_btn.pressed.connect(func() -> void: resume_requested.emit())
	pvbox.add_child(resume_btn)
	var save_btn := _make_button("💾  Сохранить мир")
	save_btn.pressed.connect(func() -> void: save_requested.emit())
	pvbox.add_child(save_btn)
	var quit_btn := _make_button("🏠  В главное меню")
	quit_btn.pressed.connect(func() -> void: quit_requested.emit())
	pvbox.add_child(quit_btn)
	add_child(pause_menu)
	pause_menu.visible = false


func _make_menu() -> Control:
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	var bg := ColorRect.new()
	bg.color = Color(0.05, 0.08, 0.12, 0.72)
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(bg)
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(center)
	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 12)
	center.add_child(vbox)
	root.set_meta("vbox", vbox)
	return root


func show_main_menu() -> void:
	main_menu.visible = true
	pause_menu.visible = false


func show_pause() -> void:
	main_menu.visible = false
	pause_menu.visible = true


func hide_menus() -> void:
	main_menu.visible = false
	pause_menu.visible = false


func set_load_available(available: bool) -> void:
	load_button.disabled = not available
