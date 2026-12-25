extends CanvasLayer

class SteeringWheel extends Control:
	signal steering_changed(value: float)
	var value := 0.0
	var dragging := false
	var last_x := 0.0
	func _draw() -> void:
		var center := size * 0.5
		draw_circle(center, 78.0, Color(0.025, 0.035, 0.045, 0.82))
		draw_arc(center, 69.0, 0.0, TAU, 64, Color(0.78, 0.83, 0.86), 11.0, true)
		draw_arc(center, 55.0, 0.0, TAU, 64, Color(0.24, 0.29, 0.32), 5.0, true)
		var angle := value * 0.72
		for spoke in range(3):
			var a := angle + float(spoke) * TAU / 3.0 - PI / 2.0
			var end := center + Vector2(cos(a), sin(a)) * 57.0
			draw_line(center, end, Color(0.72, 0.77, 0.80), 8.0, true)
		draw_circle(center, 19.0, Color(0.16, 0.20, 0.23))
		draw_circle(center, 7.0, Color(0.68, 0.73, 0.76))
	func _gui_input(event: InputEvent) -> void:
		if event is InputEventScreenTouch:
			dragging = event.pressed
			last_x = event.position.x
			if not dragging:
				value = 0.0
				steering_changed.emit(value)
				queue_redraw()
		elif event is InputEventScreenDrag and dragging:
			value = clampf(value + (event.position.x - last_x) / 145.0, -1.0, 1.0)
			last_x = event.position.x
			steering_changed.emit(value)
			queue_redraw()
		elif event is InputEventMouseButton:
			dragging = event.pressed
			last_x = event.position.x
			if not dragging:
				value = 0.0
				steering_changed.emit(value)
				queue_redraw()
		elif event is InputEventMouseMotion and dragging:
			value = clampf(value + (event.position.x - last_x) / 145.0, -1.0, 1.0)
			last_x = event.position.x
			steering_changed.emit(value)
			queue_redraw()

var speed_label: Label
var gear_label: Label
var vehicle_ref: Node

func _ready() -> void:
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(root)
	speed_label = Label.new()
	speed_label.position = Vector2(24, 20)
	speed_label.add_theme_font_size_override("font_size", 26)
	speed_label.add_theme_color_override("font_color", Color.WHITE)
	root.add_child(speed_label)
	gear_label = Label.new()
	gear_label.position = Vector2(24, 54)
	gear_label.add_theme_font_size_override("font_size", 19)
	gear_label.add_theme_color_override("font_color", Color(1.0, 0.86, 0.42))
	root.add_child(gear_label)

	var wheel := SteeringWheel.new()
	wheel.custom_minimum_size = Vector2(178, 178)
	wheel.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	wheel.position = Vector2(22, -198)
	root.add_child(wheel)
	wheel.steering_changed.connect(_on_steering_changed)

	_make_pedal(root, "ACCELERATOR", Vector2(-205, -116), "accelerate", Vector2(94, 100))
	_make_pedal(root, "BRAKE", Vector2(-98, -116), "brake", Vector2(82, 100))
	_make_gear_button(root, "D", Vector2(-205, -222))
	_make_gear_button(root, "R", Vector2(-110, -222))
	vehicle_ref = get_tree().current_scene.get_node_or_null("PlayerVehicle")
	_update_gear_label()

func _make_pedal(root: Control, caption: String, offset: Vector2, action: String, button_size: Vector2) -> void:
	var b := Button.new()
	b.text = caption
	b.custom_minimum_size = button_size
	b.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	b.position = offset
	b.add_theme_font_size_override("font_size", 13)
	b.add_theme_color_override("font_color", Color.WHITE)
	b.focus_mode = Control.FOCUS_NONE
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.07, 0.12, 0.16, 0.88)
	style.border_color = Color(0.72, 0.80, 0.83, 0.85)
	style.set_border_width_all(2)
	style.set_corner_radius_all(16)
	b.add_theme_stylebox_override("normal", style)
	var pressed := style.duplicate()
	pressed.bg_color = Color(0.16, 0.34, 0.23, 0.96)
	b.add_theme_stylebox_override("pressed", pressed)
	root.add_child(b)
	b.button_down.connect(func(): Input.action_press(action))
	b.button_up.connect(func(): Input.action_release(action))

func _make_gear_button(root: Control, caption: String, offset: Vector2) -> void:
	var b := Button.new()
	b.text = caption
	b.custom_minimum_size = Vector2(82, 54)
	b.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	b.position = offset
	b.add_theme_font_size_override("font_size", 22)
	b.focus_mode = Control.FOCUS_NONE
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.05, 0.10, 0.14, 0.90)
	style.border_color = Color(0.86, 0.88, 0.84, 0.85)
	style.set_border_width_all(2)
	style.set_corner_radius_all(13)
	b.add_theme_stylebox_override("normal", style)
	root.add_child(b)
	b.pressed.connect(func():
		if is_instance_valid(vehicle_ref):
			vehicle_ref.set_gear(caption)
		_update_gear_label()
	)

func _on_steering_changed(value: float) -> void:
	if is_instance_valid(vehicle_ref):
		vehicle_ref.set_steering_input(value)

func _update_gear_label() -> void:
	if is_instance_valid(gear_label) and is_instance_valid(vehicle_ref):
		gear_label.text = "GEAR  " + vehicle_ref.gear

func _process(_delta: float) -> void:
	if not is_instance_valid(vehicle_ref):
		vehicle_ref = get_tree().current_scene.get_node_or_null("PlayerVehicle")
	if is_instance_valid(vehicle_ref):
		speed_label.text = str(vehicle_ref.get_speed_kmh()) + " km/h"
		_update_gear_label()
