extends CanvasLayer

class SteeringWheel extends Control:
	signal steering_changed(value: float)
	var wheel_degrees := 0.0

	func _draw() -> void:
		var c := size * 0.5
		var r := minf(size.x, size.y) * 0.43
		draw_circle(c, r + 11.0, Color(0.015, 0.025, 0.032, 0.96))
		draw_arc(c, r, 0.0, TAU, 96, Color(0.68, 0.72, 0.74), 15.0, true)
		draw_arc(c, r - 10.0, 0.0, TAU, 96, Color(0.13, 0.17, 0.19), 5.0, true)
		var a := deg_to_rad(wheel_degrees)
		for i in range(3):
			var angle := a + float(i) * TAU / 3.0 - PI / 2.0
			var end := c + Vector2(cos(angle), sin(angle)) * (r - 13.0)
			draw_line(c, end, Color(0.66, 0.70, 0.72), 12.0, true)
		draw_circle(c, r * 0.27, Color(0.10, 0.14, 0.17))
		draw_arc(c, r * 0.27, 0.0, TAU, 48, Color(0.50, 0.55, 0.58), 2.0, true)
		draw_string(ThemeDB.fallback_font, c + Vector2(-18, r + 30), "STEER", HORIZONTAL_ALIGNMENT_CENTER, -1, 13, Color.WHITE)

	func set_wheel_angle_degrees(value: float) -> void:
		wheel_degrees = clampf(value, -540.0, 540.0)
		queue_redraw()

var speed_label: Label
var gear_label: Label
var vehicle_ref: Node
var wheel: SteeringWheel
var wheel_degrees := 0.0
var active_touches: Dictionary = {}
var last_wheel_angle: Dictionary = {}
var mouse_zone := ""
var mouse_last_angle := 0.0
const MAX_WHEEL_DEGREES := 540.0
const AUTO_CENTER_RATE := 145.0

func _ready() -> void:
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)

	speed_label = Label.new()
	speed_label.position = Vector2(24, 18)
	speed_label.add_theme_font_size_override("font_size", 26)
	speed_label.add_theme_color_override("font_color", Color.WHITE)
	speed_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(speed_label)
	gear_label = Label.new()
	gear_label.position = Vector2(24, 53)
	gear_label.add_theme_font_size_override("font_size", 19)
	gear_label.add_theme_color_override("font_color", Color(1.0, 0.86, 0.42))
	gear_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(gear_label)

	wheel = SteeringWheel.new()
	wheel.name = "SteeringWheel"
	wheel.custom_minimum_size = Vector2(210, 210)
	wheel.size = Vector2(210, 210)
	wheel.position = Vector2(24, _screen_size().y - 234.0)
	wheel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(wheel)

	_make_pedal_visual(root, "ACCELERATOR", Vector2(_screen_size().x - 260.0, _screen_size().y - 160.0), Vector2(82, 142), Color(0.08, 0.34, 0.18, 0.94))
	_make_pedal_visual(root, "BRAKE", Vector2(_screen_size().x - 178.0, _screen_size().y - 160.0), Vector2(82, 142), Color(0.42, 0.10, 0.08, 0.94))
	_make_gear_visual(root, "D", Vector2(_screen_size().x - 178.0, _screen_size().y - 224.0))
	_make_gear_visual(root, "R", Vector2(_screen_size().x - 96.0, _screen_size().y - 224.0))

	vehicle_ref = get_tree().current_scene.get_node_or_null("PlayerVehicle")
	_update_gear_label()

func _screen_size() -> Vector2:
	return get_viewport().get_visible_rect().size

func _make_pedal_visual(root: Control, caption: String, pos: Vector2, button_size: Vector2, color: Color) -> void:
	var panel := Panel.new()
	panel.position = pos
	panel.size = button_size
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var style := StyleBoxFlat.new()
	style.bg_color = color
	style.border_color = Color(0.82, 0.88, 0.88, 0.95)
	style.set_border_width_all(3)
	style.set_corner_radius_all(18)
	panel.add_theme_stylebox_override("panel", style)
	root.add_child(panel)
	var label := Label.new()
	label.text = caption
	label.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.add_theme_font_size_override("font_size", 15)
	label.add_theme_color_override("font_color", Color.WHITE)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	panel.add_child(label)

func _make_gear_visual(root: Control, caption: String, pos: Vector2) -> void:
	var panel := Panel.new()
	panel.position = pos
	panel.size = Vector2(74, 52)
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.05, 0.10, 0.14, 0.94)
	style.border_color = Color(0.86, 0.88, 0.84, 0.9)
	style.set_border_width_all(2)
	style.set_corner_radius_all(12)
	panel.add_theme_stylebox_override("panel", style)
	root.add_child(panel)
	var label := Label.new()
	label.text = caption
	label.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.add_theme_font_size_override("font_size", 22)
	label.add_theme_color_override("font_color", Color.WHITE)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	panel.add_child(label)

func _zone_at(point: Vector2) -> String:
	var s := _screen_size()
	var wheel_rect := Rect2(Vector2(24, s.y - 234.0), Vector2(210, 210))
	if wheel_rect.has_point(point):
		return "wheel"
	if Rect2(Vector2(s.x - 178.0, s.y - 160.0), Vector2(82, 142)).has_point(point):
		return "brake"
	if Rect2(Vector2(s.x - 260.0, s.y - 160.0), Vector2(82, 142)).has_point(point):
		return "accelerate"
	if Rect2(Vector2(s.x - 178.0, s.y - 224.0), Vector2(74, 52)).has_point(point):
		return "gear_d"
	if Rect2(Vector2(s.x - 96.0, s.y - 224.0), Vector2(74, 52)).has_point(point):
		return "gear_r"
	return ""

func _wheel_angle(point: Vector2) -> float:
	var center := Vector2(24 + 105, _screen_size().y - 234.0 + 105)
	return atan2(point.y - center.y, point.x - center.x)

func _apply_wheel_delta(delta_angle: float) -> void:
	var delta_degrees := rad_to_deg(wrapf(delta_angle, -PI, PI))
	wheel_degrees = clampf(wheel_degrees + delta_degrees, -MAX_WHEEL_DEGREES, MAX_WHEEL_DEGREES)
	if is_instance_valid(wheel):
		wheel.set_wheel_angle_degrees(wheel_degrees)
	if is_instance_valid(vehicle_ref):
		vehicle_ref.set_steering_input(wheel_degrees / MAX_WHEEL_DEGREES)

func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed:
			var zone := _zone_at(event.position)
			active_touches[event.index] = zone
			if zone == "wheel":
				last_wheel_angle[event.index] = _wheel_angle(event.position)
			elif zone == "accelerate" or zone == "brake":
				Input.action_press(zone)
			elif zone == "gear_d" or zone == "gear_r":
				if is_instance_valid(vehicle_ref):
					vehicle_ref.set_gear("D" if zone == "gear_d" else "R")
				_update_gear_label()
				active_touches[event.index] = "gear"
		else:
			var old_zone: String = active_touches.get(event.index, "")
			if old_zone == "accelerate" or old_zone == "brake":
				Input.action_release(old_zone)
			active_touches.erase(event.index)
			last_wheel_angle.erase(event.index)
	elif event is InputEventScreenDrag:
		var zone: String = active_touches.get(event.index, "")
		if zone == "wheel":
			var angle := _wheel_angle(event.position)
			var previous: float = last_wheel_angle.get(event.index, angle)
			_apply_wheel_delta(angle - previous)
			last_wheel_angle[event.index] = angle
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			mouse_zone = _zone_at(event.position)
			if mouse_zone == "wheel":
				mouse_last_angle = _wheel_angle(event.position)
			elif mouse_zone == "accelerate" or mouse_zone == "brake":
				Input.action_press(mouse_zone)
			elif mouse_zone == "gear_d" or mouse_zone == "gear_r":
				if is_instance_valid(vehicle_ref):
					vehicle_ref.set_gear("D" if mouse_zone == "gear_d" else "R")
				_update_gear_label()
		else:
			if mouse_zone == "accelerate" or mouse_zone == "brake":
				Input.action_release(mouse_zone)
			mouse_zone = ""
	elif event is InputEventMouseMotion and mouse_zone == "wheel":
		var angle := _wheel_angle(event.position)
		_apply_wheel_delta(angle - mouse_last_angle)
		mouse_last_angle = angle

func _update_gear_label() -> void:
	if is_instance_valid(gear_label) and is_instance_valid(vehicle_ref):
		gear_label.text = "GEAR  " + vehicle_ref.gear

func _process(delta: float) -> void:
	if not is_instance_valid(vehicle_ref):
		vehicle_ref = get_tree().current_scene.get_node_or_null("PlayerVehicle")
	var wheel_in_use := false
	for zone in active_touches.values():
		if zone == "wheel":
			wheel_in_use = true
	if mouse_zone == "wheel":
		wheel_in_use = true
	if not wheel_in_use and absf(wheel_degrees) > 0.1:
		wheel_degrees = move_toward(wheel_degrees, 0.0, AUTO_CENTER_RATE * delta)
		if is_instance_valid(wheel):
			wheel.set_wheel_angle_degrees(wheel_degrees)
		if is_instance_valid(vehicle_ref):
			vehicle_ref.set_steering_input(wheel_degrees / MAX_WHEEL_DEGREES)
	if is_instance_valid(vehicle_ref):
		speed_label.text = str(vehicle_ref.get_speed_kmh()) + " km/h"
		_update_gear_label()
