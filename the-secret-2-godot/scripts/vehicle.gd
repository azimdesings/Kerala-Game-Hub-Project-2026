extends CharacterBody3D

const MAX_SPEED := 25.0
const REVERSE_SPEED := 8.0
const ACCELERATION := 13.0
const BRAKING := 22.0
const DRAG := 4.5
const STEER_RATE := 1.55

var speed := 0.0
var camera: Camera3D
var visual: Node3D

func _ready() -> void:
	floor_snap_length = 0.5
	_build_vehicle_mesh()
	_build_camera()

func _mat(c: Color, rough: float = 0.7) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	return m

func _add_box(parent: Node3D, size: Vector3, pos: Vector3, color: Color) -> void:
	var mi := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.material_override = _mat(color)
	mi.position = pos
	parent.add_child(mi)

func _build_vehicle_mesh() -> void:
	visual = Node3D.new()
	add_child(visual)
	_add_box(visual, Vector3(2.0, 0.72, 4.0), Vector3(0, 0.85, 0), Color(0.12, 0.32, 0.55))
	_add_box(visual, Vector3(1.82, 0.85, 2.1), Vector3(0, 1.55, 0.25), Color(0.13, 0.36, 0.57))
	_add_box(visual, Vector3(1.55, 0.55, 0.08), Vector3(0, 1.6, -0.84), Color(0.12, 0.23, 0.28))
	_add_box(visual, Vector3(1.55, 0.48, 0.08), Vector3(0, 1.6, 1.34), Color(0.12, 0.23, 0.28))
	# Side glazing, mirrors, bumpers and front/rear lighting.
	for side in [-1.0, 1.0]:
		_add_box(visual, Vector3(0.07, 0.52, 1.22), Vector3(side * 0.93, 1.58, 0.20), Color(0.055, 0.13, 0.17))
		_add_box(visual, Vector3(0.22, 0.16, 0.30), Vector3(side * 1.08, 1.43, -0.78), Color(0.10, 0.13, 0.15))
		_add_box(visual, Vector3(0.10, 0.12, 3.0), Vector3(side * 0.99, 1.15, 0.0), Color(0.72, 0.76, 0.78))
	_add_box(visual, Vector3(1.65, 0.20, 0.22), Vector3(0, 0.52, -2.02), Color(0.10, 0.12, 0.13))
	_add_box(visual, Vector3(1.65, 0.20, 0.22), Vector3(0, 0.52, 2.02), Color(0.10, 0.12, 0.13))
	for x in [-0.68, 0.68]:
		_add_box(visual, Vector3(0.42, 0.22, 0.10), Vector3(x, 1.02, -2.03), Color(0.94, 0.91, 0.72))
		_add_box(visual, Vector3(0.38, 0.20, 0.10), Vector3(x, 1.02, 2.03), Color(0.78, 0.08, 0.055))
	_add_box(visual, Vector3(0.82, 0.32, 0.10), Vector3(0, 0.88, -2.04), Color(0.08, 0.10, 0.11))
	# Roof rails give the SUV a more finished silhouette.
	for x in [-0.72, 0.72]:
		_add_box(visual, Vector3(0.08, 0.08, 2.55), Vector3(x, 2.02, 0.18), Color(0.20, 0.22, 0.24))
	for x in [-1.03, 1.03]:
		for z in [-1.25, 1.25]:
			var wheel := MeshInstance3D.new()
			var wm := CylinderMesh.new()
			wm.top_radius = 0.42
			wm.bottom_radius = 0.42
			wm.height = 0.25
			wheel.mesh = wm
			wheel.material_override = _mat(Color(0.045, 0.045, 0.05))
			wheel.position = Vector3(x, 0.43, z)
			wheel.rotation_degrees.z = 90
			visual.add_child(wheel)
	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(2.0, 1.8, 4.0)
	collision.shape = shape
	collision.position = Vector3(0, 0.9, 0)
	add_child(collision)

func _build_camera() -> void:
	camera = Camera3D.new()
	camera.current = true
	camera.fov = 72
	camera.position = Vector3(0, 4.4, 8.5)
	add_child(camera)
	camera.look_at(global_position + Vector3(0, 1.2, -5.0), Vector3.UP)

func _physics_process(delta: float) -> void:
	var throttle := Input.get_action_strength("accelerate")
	var brake := Input.get_action_strength("brake")
	var steer := Input.get_action_strength("steer_right") - Input.get_action_strength("steer_left")
	if throttle > 0.0:
		speed = move_toward(speed, MAX_SPEED, ACCELERATION * throttle * delta)
	elif brake > 0.0:
		if speed > 0.5:
			speed = move_toward(speed, 0.0, BRAKING * brake * delta)
		else:
			speed = move_toward(speed, -REVERSE_SPEED, ACCELERATION * brake * delta)
	else:
		speed = move_toward(speed, 0.0, DRAG * delta)

	var steer_factor: float = clampf(abs(speed) / 7.0, 0.12, 1.0)
	rotation.y -= steer * STEER_RATE * steer_factor * delta * sign(speed if abs(speed) > 0.1 else 1.0)
	velocity.x = -sin(rotation.y) * speed
	velocity.z = -cos(rotation.y) * speed
	velocity.y -= 22.0 * delta
	move_and_slide()
	global_position.y = max(global_position.y, 0.06)

	if camera:
		var target := global_position + global_transform.basis * Vector3(0, 4.0, 8.2)
		camera.global_position = camera.global_position.lerp(target, 4.0 * delta)
		camera.look_at(global_position + Vector3(0, 1.0, 0), Vector3.UP)

func get_speed_kmh() -> int:
	return int(abs(speed) * 3.6)
