extends CanvasLayer

class SteeringWheel extends Control:
	signal steering_changed(value: float)
	var wheel_degrees := 0.0
	var active_touch := -1
	var last_x := 0.0
	var mouse_dragging := false
	const MAX_DEGREES := 540.0
	const DEGREES_PER_PIXEL := 1.65

	func _draw() -> void:
		var center := size * 0.5
		var radius := minf(size.x, size.y) * 0.43
		draw_circle(center, radius + 10.0, Color(0.015, 0.025, 0.035, 0.88))
		draw_arc(center, radius, 0.0, TAU, 72, Color(0.78, 0.83, 0.86), 13.0, true)
		draw_arc(center, radius - 13.0, 0.0, TAU, 72, Color(0.20, 0.25, 0.29), 5.0, true)
		var angle := deg_to_rad(wheel_degrees)
		for spoke in range(3):
			var a := angle + float(spoke) * TAU / 3.0 - PI / 2.0
			var end := center + Vector2(cos(a), sin(a)) * (radius - 17.0)
			draw_line(center, end, Color(0.76, 0.81, 0.84), 10.0, true)
		draw_circle(center, radius * 0.25, Color(0.13, 0.18, 0.22))
		draw_circle(center, radius * 0.10, Color(0.66, 0.72, 0.76))
		draw_string(ThemeDB.fallback_font, center + Vector2(-18, radius + 30), str(int(round(wheel_degrees))) + "°", HORIZONTAL_ALIGNMENT_CENTER, -1, 16, Color.WHITE)

	func _apply_drag(delta_x: float) -> void:
		wheel_degrees = clampf(wheel_degrees + delta_x * DEGREES_PER_PIXEL, -MAX_DEGREES, MAX_DEGREES)
		steering_changed.emit(wheel_degrees / MAX_DEGREES)
		queue_redraw()

	func _gui_input(event: InputEvent) -> void:
		if event is InputEventScreenTouch:
			if event.pressed and active_touch == -1:
				active_touch = event.index
				last_x = event.position.x
			elif not event.pressed and event.index == active_touch:
				active_touch = -1
		elif event is InputEventScreenDrag and event.index == active_touch:
			_apply_drag(event.position.x - last_x)
			last_x = event.position.x
		elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
			mouse_dragging = event.pressed
			last_x = event.position.x
		elif event is InputEventMouseMotion and mouse_dragging:
			_apply_drag(event.position.x - last_x)
			last_x = event.position.x

var speed_label: Label
var gear_label: Label
var vehicle_ref: Node

func _ready() -> void:
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_PASS
	add_child(root)

	speed_label = Label.new()
	speed_label.position = Vector2(26, 20)
	speed_label.add_theme_font_size_override("font_size", 28)
	speed_label.add_theme_color_override("font_color", Color.WHITE)
	root.add_child(speed_label)
	gear_label = Label.new()
	gear_label.position = Vector2(26, 57)
	gear_label.add_theme_font_size_override("font_size", 21)
	gear_label.add_theme_color_override("font_color", Color(1.0, 0.86, 0.42))
	root.add_child(gear_label)

	var wheel := SteeringWheel.new()
	wheel.name = "SteeringWheel"
	wheel.custom_minimum_size = Vector2(220, 220)
	wheel.size = Vector2(220, 220)
	wheel.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	wheel.position = Vector2(24, -238)
	wheel.mouse_filter = Control.MOUSE_FILTER_STOP
	root.add_child(wheel)
	wheel.steering_changed.connect(_on_steering_changed)

	_make_pedal(root, "ACCELERATOR", Vector2(-250, -150), "accelerate", Vector2(132, 142))
	_make_pedal(root, "BRAKE", Vector2(-106, -150), "brake", Vector2(118, 142))
	_make_gear_button(root, "D", Vector2(-250, -218))
	_make_gear_button(root, "R", Vector2(-160, -218))
	vehicle_ref = get_tree().current_scene.get_node_or_null("PlayerVehicle")
	_update_gear_label()

func _make_pedal(root: Control, caption: String, offset: Vector2, action: String, button_size: Vector2) -> void:
	var b := Button.new()
	b.text = caption
	b.custom_minimum_size = button_size
	b.size = button_size
	b.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	b.position = offset
	b.add_theme_font_size_override("font_size", 17)
	b.add_theme_color_override("font_color", Color.WHITE)
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_filter = Control.MOUSE_FILTER_STOP
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.045, 0.085, 0.12, 0.94)
	style.border_color = Color(0.78, 0.86, 0.89, 0.95)
	style.set_border_width_all(3)
	style.set_corner_radius_all(20)
	b.add_theme_stylebox_override("normal", style)
	var pressed := style.duplicate()
	pressed.bg_color = Color(0.13, 0.39, 0.23, 0.98)
	b.add_theme_stylebox_override("pressed", pressed)
	root.add_child(b)
	b.button_down.connect(func(): Input.action_press(action))
	b.button_up.connect(func(): Input.action_release(action))
	b.tree_exiting.connect(func(): Input.action_release(action))

func _make_gear_button(root: Control, caption: String, offset: Vector2) -> void:
	var b := Button.new()
	b.text = caption
	b.custom_minimum_size = Vector2(76, 58)
	b.size = Vector2(76, 58)
	b.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	b.position = offset
	b.add_theme_font_size_override("font_size", 23)
	b.focus_mode = Control.FOCUS_NONE
	b.mouse_filter = Control.MOUSE_FILTER_STOP
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.05, 0.10, 0.14, 0.94)
	style.border_color = Color(0.86, 0.88, 0.84, 0.9)
	style.set_border_width_all(2)
	style.set_corner_radius_all(14)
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
