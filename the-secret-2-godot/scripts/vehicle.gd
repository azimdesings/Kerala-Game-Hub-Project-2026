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
	floor_snap_length = 1.2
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

	# Temporary prototype: one solid rectangular body and four chunky wheels.
	_add_box(visual, Vector3(1.9, 0.8, 3.5), Vector3(0, 0.88, 0), Color(0.16, 0.36, 0.62))
	_add_box(visual, Vector3(1.72, 0.10, 3.25), Vector3(0, 1.33, 0), Color(0.20, 0.42, 0.68))

	for side in [-1.0, 1.0]:
		for z in [-1.18, 1.18]:
			var wheel := MeshInstance3D.new()
			var wm := CylinderMesh.new()
			wm.top_radius = 0.43
			wm.bottom_radius = 0.43
			wm.height = 0.32
			wheel.mesh = wm
			wheel.material_override = _mat(Color(0.035, 0.035, 0.04))
			wheel.position = Vector3(side * 1.0, 0.48, z)
			wheel.rotation_degrees.z = 90
			visual.add_child(wheel)

			var hub := MeshInstance3D.new()
			var hm := CylinderMesh.new()
			hm.top_radius = 0.19
			hm.bottom_radius = 0.19
			hm.height = 0.34
			hub.mesh = hm
			hub.material_override = _mat(Color(0.58, 0.60, 0.63), 0.35)
			hub.position = wheel.position
			hub.rotation_degrees.z = 90
			visual.add_child(hub)

	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(1.9, 0.9, 3.5)
	collision.shape = shape
	collision.position = Vector3(0, 0.88, 0)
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

	# Do not clamp the vehicle to y=0: the ghat road has sections below sea-level origin.
	# Gravity and floor collision keep it on the sloped road while descending.

	if camera:
		var target := global_position + global_transform.basis * Vector3(0, 4.0, 8.2)
		camera.global_position = camera.global_position.lerp(target, 4.0 * delta)
		camera.look_at(global_position + Vector3(0, 1.0, 0), Vector3.UP)

func get_speed_kmh() -> int:
	return int(abs(speed) * 3.6)
