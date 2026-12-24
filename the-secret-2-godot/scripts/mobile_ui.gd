extends CanvasLayer

var speed_label: Label
var help_label: Label

func _ready() -> void:
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(root)

	speed_label = Label.new()
	speed_label.text = "0 km/h"
	speed_label.position = Vector2(24, 22)
	speed_label.add_theme_font_size_override("font_size", 28)
	speed_label.add_theme_color_override("font_color", Color.WHITE)
	root.add_child(speed_label)

	help_label = Label.new()
	help_label.text = "KERALA • FREE DRIVE"
	help_label.position = Vector2(24, 60)
	help_label.add_theme_font_size_override("font_size", 15)
	help_label.add_theme_color_override("font_color", Color(0.9, 0.95, 0.85))
	root.add_child(help_label)

	_make_hold_button(root, "◀", Vector2(28, -116), "steer_left", true)
	_make_hold_button(root, "▶", Vector2(112, -116), "steer_right", true)
	_make_hold_button(root, "BRAKE", Vector2(-218, -116), "brake", false)
	_make_hold_button(root, "ACCEL", Vector2(-112, -116), "accelerate", false)

func _make_hold_button(root: Control, caption: String, offset: Vector2, action: String, left_side: bool) -> void:
	var b := Button.new()
	b.text = caption
	b.custom_minimum_size = Vector2(78, 78) if left_side else Vector2(92, 78)
	b.anchor_left = 0.0 if left_side else 1.0
	b.anchor_right = 0.0 if left_side else 1.0
	b.anchor_top = 1.0
	b.anchor_bottom = 1.0
	b.offset_left = offset.x
	b.offset_right = offset.x + b.custom_minimum_size.x
	b.offset_top = offset.y
	b.offset_bottom = offset.y + b.custom_minimum_size.y
	b.add_theme_font_size_override("font_size", 19)
	b.modulate = Color(1, 1, 1, 0.88)
	root.add_child(b)
	b.button_down.connect(func(): Input.action_press(action))
	b.button_up.connect(func(): Input.action_release(action))

func _process(_delta: float) -> void:
	var vehicle = get_tree().current_scene.get_node_or_null("PlayerVehicle")
	if vehicle and speed_label:
		speed_label.text = str(vehicle.get_speed_kmh()) + " km/h"
