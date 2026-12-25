extends CharacterBody3D

const MAX_SPEED := 25.0
const REVERSE_SPEED := 8.0
const ACCELERATION := 13.0
const BRAKING := 22.0
const DRAG := 4.5
const STEER_RATE := 1.55
const FRONT_WHEEL_STEER := 0.42
const WHEEL_RADIUS := 0.43

var speed := 0.0
var camera: Camera3D
var visual: Node3D
var wheel_pivots: Array[Node3D] = []
var wheel_meshes: Array[MeshInstance3D] = []
var front_wheels: Array[Node3D] = []
var steer_input := 0.0
var gear := "D"
var camera_orbit_enabled := false
var camera_yaw := 0.0
var camera_pitch := 0.24
var camera_distance := 11.0

func set_steering_input(value: float) -> void:
	steer_input = clampf(value, -1.0, 1.0)

func set_gear(value: String) -> void:
	gear = "R" if value == "R" else "D"

func set_camera_orbit_enabled(enabled: bool) -> void:
	camera_orbit_enabled = enabled

func rotate_camera_drag(delta_pixels: Vector2) -> void:
	camera_yaw -= delta_pixels.x * 0.008
	camera_pitch = clampf(camera_pitch + delta_pixels.y * 0.004, -0.20, 0.92)

func _ready() -> void:
	floor_snap_length = 1.5
	floor_max_angle = deg_to_rad(50.0)
	safe_margin = 0.02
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

	# Temporary prototype: a solid block body with four functional wheels.
	_add_box(visual, Vector3(1.9, 0.8, 3.5), Vector3(0, 0.88, 0), Color(0.16, 0.36, 0.62))
	_add_box(visual, Vector3(1.72, 0.10, 3.25), Vector3(0, 1.33, 0), Color(0.20, 0.42, 0.68))

	for side in [-1.0, 1.0]:
		for z in [-1.18, 1.18]:
			var pivot := Node3D.new()
			pivot.position = Vector3(side * 1.0, 0.48, z)
			visual.add_child(pivot)
			wheel_pivots.append(pivot)
			if z < 0.0:
				front_wheels.append(pivot)

			var wheel := MeshInstance3D.new()
			var wm := CylinderMesh.new()
			wm.top_radius = WHEEL_RADIUS
			wm.bottom_radius = WHEEL_RADIUS
			wm.height = 0.32
			wheel.mesh = wm
			wheel.material_override = _mat(Color(0.035, 0.035, 0.04))
			wheel.rotation_degrees.z = 90
			pivot.add_child(wheel)
			wheel_meshes.append(wheel)

			var hub := MeshInstance3D.new()
			var hm := CylinderMesh.new()
			hm.top_radius = 0.19
			hm.bottom_radius = 0.19
			hm.height = 0.34
			hub.mesh = hm
			hub.material_override = _mat(Color(0.58, 0.60, 0.63), 0.35)
			hub.rotation_degrees.z = 90
			pivot.add_child(hub)

	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(1.9, 0.9, 3.5)
	collision.shape = shape
	# Keep the collision floor close to the wheel contact level so the car settles correctly.
	collision.position = Vector3(0, 0.58, 0)
	add_child(collision)

func _build_camera() -> void:
	# Keep the gameplay camera on the scene root, not under the physics body.
	# This avoids inheriting vehicle transforms during Android startup.
	camera = Camera3D.new()
	camera.name = "GameplayCamera"
	camera.fov = 72
	camera.near = 0.05
	camera.far = 6000.0
	get_tree().current_scene.add_child(camera)
	camera.global_position = global_position + Vector3(0, 5.0, 11.0)
	camera.look_at(global_position + Vector3(0, 1.0, -6.0), Vector3.UP)
	camera.make_current()

func _physics_process(delta: float) -> void:
	var throttle := Input.get_action_strength("accelerate")
	var brake := Input.get_action_strength("brake")
	if throttle > 0.0:
		var target_speed := MAX_SPEED if gear == "D" else -REVERSE_SPEED
		speed = move_toward(speed, target_speed, ACCELERATION * throttle * delta)
	elif brake > 0.0:
		speed = move_toward(speed, 0.0, BRAKING * brake * delta)
	else:
		speed = move_toward(speed, 0.0, DRAG * delta)

	var steer_factor: float = clampf(abs(speed) / 7.0, 0.12, 1.0)
	rotation.y -= steer_input * STEER_RATE * steer_factor * delta * sign(speed if abs(speed) > 0.1 else 1.0)
	velocity.x = -sin(rotation.y) * speed
	velocity.z = -cos(rotation.y) * speed
	velocity.y -= 22.0 * delta
	move_and_slide()

	# Front wheels visibly steer; all four wheels roll with vehicle movement.
	for wheel in front_wheels:
		wheel.rotation.y = -steer_input * FRONT_WHEEL_STEER
	for i in range(wheel_meshes.size()):
		wheel_meshes[i].rotation.x -= speed * delta / WHEEL_RADIUS

	# Do not clamp vehicle height: gravity and floor collision follow the ghat road.
	if camera and is_instance_valid(camera):
		var target: Vector3
		var look_target := global_position + Vector3(0, 1.15, 0)
		if camera_orbit_enabled:
			var horizontal := cos(camera_pitch) * camera_distance
			var offset := Vector3(sin(camera_yaw) * horizontal, sin(camera_pitch) * camera_distance + 1.8, cos(camera_yaw) * horizontal)
			target = global_position + offset
		else:
			target = global_position + global_transform.basis * Vector3(0, 5.0, 11.0)
			look_target = global_position + global_transform.basis * Vector3(0, 1.0, -8.0)
		camera.global_position = camera.global_position.lerp(target, 5.0 * delta)
		camera.look_at(look_target, Vector3.UP)

func get_speed_kmh() -> int:
	return int(abs(speed) * 3.6)
