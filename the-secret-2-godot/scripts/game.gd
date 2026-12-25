extends Node3D

const VehicleScript = preload("res://scripts/vehicle.gd")
const UiScript = preload("res://scripts/mobile_ui.gd")

var vehicle: CharacterBody3D
var world_root: Node3D
var loading_label: Label
var loading_screen: CanvasLayer

func _ready() -> void:
	_show_loading_screen()
	await get_tree().process_frame
	_set_loading_status("PREPARING KERALA WORLD...")
	await _build_environment()
	_set_loading_status("STARTING BUS...")
	await get_tree().process_frame
	_build_vehicle()
	_set_loading_status("SETTING UP LIGHTING...")
	await get_tree().process_frame
	_build_lighting()
	var ui = CanvasLayer.new()
	ui.name = "MobileControls"
	ui.set_script(UiScript)
	add_child(ui)
	_set_loading_status("READY")
	await get_tree().create_timer(0.35).timeout
	loading_screen.queue_free()

func _show_loading_screen() -> void:
	loading_screen = CanvasLayer.new()
	loading_screen.name = "StartupLoadingScreen"
	loading_screen.layer = 100
	add_child(loading_screen)
	var background := ColorRect.new()
	background.color = Color.BLACK
	background.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	loading_screen.add_child(background)
	var center := CenterContainer.new()
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	loading_screen.add_child(center)
	var panel := VBoxContainer.new()
	panel.custom_minimum_size = Vector2(300, 110)
	panel.alignment = BoxContainer.ALIGNMENT_CENTER
	panel.add_theme_constant_override("separation", 18)
	center.add_child(panel)
	var title := Label.new()
	title.text = "THE SECRET 2"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size",  30)
	title.add_theme_color_override("font_color", Color.WHITE)
	panel.add_child(title)
	loading_label = Label.new()
	loading_label.text = "INITIALIZING..."
	loading_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	loading_label.add_theme_font_size_override("font_size", 16)
	loading_label.add_theme_color_override("font_color", Color(0.72, 0.72, 0.72))
	panel.add_child(loading_label)

func _set_loading_status(message: String) -> void:
	if is_instance_valid(loading_label):
		loading_label.text = message

func _build_lighting() -> void:
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48.0, -28.0, 0.0)
	sun.light_energy = 1.15
	sun.shadow_enabled = false
	add_child(sun)
	var env := WorldEnvironment.new()
	var e := Environment.new()
	e.background_mode = Environment.BG_SKY
	e.sky = Sky.new()
	e.sky.sky_material = ProceduralSkyMaterial.new()
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	e.ambient_light_color = Color(0.68, 0.76, 0.82)
	e.ambient_light_energy = 0.8
	e.tonemap_exposure = 1.08
	e.fog_enabled = true
	e.fog_light_color = Color(0.66, 0.77, 0.78)
	e.fog_density = 0.0012
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.environment = e
	add_child(env)

func _mat(color: Color, roughness: float = 0.9) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color
	m.roughness = roughness
	return m

func _box(parent: Node3D, size: Vector3, pos: Vector3, material: Material, collision: bool = false) -> Node3D:
	var holder: Node3D
	if collision:
		var body := StaticBody3D.new()
		var shape := CollisionShape3D.new()
		var box_shape := BoxShape3D.new()
		box_shape.size = size
		shape.shape = box_shape
		body.add_child(shape)
		holder = body
	else:
		holder = Node3D.new()
	var mesh := MeshInstance3D.new()
	var box_mesh := BoxMesh.new()
	box_mesh.size = size
	mesh.mesh = box_mesh
	mesh.material_override = material
	holder.add_child(mesh)
	holder.position = pos
	parent.add_child(holder)
	return holder

func _cylinder(parent: Node3D, radius: float, height: float, pos: Vector3, material: Material) -> MeshInstance3D:
	var mesh := MeshInstance3D.new()
	var shape := CylinderMesh.new()
	shape.top_radius = radius
	shape.bottom_radius = radius
	shape.height = height
	mesh.mesh = shape
	mesh.material_override = material
	mesh.position = pos
	parent.add_child(mesh)
	return mesh

func _build_environment() -> void:
	world_root = Node3D.new()
	world_root.name = "KeralaWorld"
	add_child(world_root)

	var grass := _mat(Color(0.22, 0.39, 0.20))
	var grass_light := _mat(Color(0.31, 0.48, 0.24))
	var asphalt := _mat(Color(0.105, 0.12, 0.13))
	var line_mat := _mat(Color(0.92, 0.88, 0.69))
	var concrete := _mat(Color(0.48, 0.48, 0.43))
	var wall_a := _mat(Color(0.79, 0.67, 0.48))
	var wall_b := _mat(Color(0.78, 0.75, 0.62))
	var roof := _mat(Color(0.34, 0.17, 0.12))
	var roof_blue := _mat(Color(0.20, 0.27, 0.31))
	var trunk := _mat(Color(0.34, 0.22, 0.13))
	var leaf := _mat(Color(0.12, 0.32, 0.14))
	var leaf2 := _mat(Color(0.20, 0.40, 0.17))
	var window_mat := _mat(Color(0.12, 0.24, 0.29), 0.35)
	var reflector_white := _mat(Color(0.88, 0.88, 0.78), 0.55)
	var reflector_red := _mat(Color(0.72, 0.12, 0.08), 0.55)

	# Continuous 5 km sculpted terrain with procedural grass and instanced vegetation.
	_build_terrain()
	_build_grass_multimesh(grass_light)
	_build_forest_multimesh(trunk, leaf, leaf2)

	# One combined road mesh + one collision shape instead of thousands of tiny physics objects.
	_build_road_mesh(asphalt, line_mat, concrete, reflector_white, reflector_red)
	_build_connected_village_roads(asphalt, concrete)

	# Side lanes and junction widening.
	_box(world_root, Vector3(28, 0.15, 18), Vector3(1, 0.0, -42), asphalt, true)
	for z in [-112.0, 70.0]:
		_box(world_root, Vector3(22, 0.14, 16), Vector3(0, 0.0, z), asphalt, true)

	# Paddy fields and village plots.
	for side in [-1, 1]:
		for i in range(14):
			var z := 3500.0 - float(i) * 500.0
			var x := _road_center_x(z) + float(side) * randf_range(38.0, 88.0)
			_box(world_root, Vector3(randf_range(12, 22), 0.12, randf_range(18, 28)), Vector3(x, _terrain_height(x, z) - 0.18, z), grass_light)

	# Kerala-style houses, shops and a small market cluster.
	_set_loading_status("ADDING KERALA VILLAGE...")
	for i in range(24):
		var side := -1.0 if i % 2 == 0 else 1.0
		var z := 3600.0 - float(i) * 300.0
		var x := _road_center_x(z) + side * randf_range(17.0, 25.0)
		_make_house(Vector3(x, _terrain_height(x, z), z), wall_a if i % 2 == 0 else wall_b, roof if i % 3 else roof_blue, window_mat, concrete, i % 4 == 0)
		if i % 4 == 3:
			await get_tree().process_frame

	# Coconut palms along the roadside and field edges.
	_set_loading_status("SPAWNING COCONUT TREES...")
	for i in range(64):
		var side := -1.0 if i % 2 == 0 else 1.0
		var z := randf_range(-3900.0, 3900.0)
		var x := _road_center_x(z) + side * randf_range(14.0, 105.0)
		_make_palm(Vector3(x, _terrain_height(x, z), z), trunk, leaf, leaf2)
		if i % 4 == 3:
			await get_tree().process_frame

	# Banana plant clusters.
	_set_loading_status("ADDING GREENERY...")
	for i in range(24):
		var z := randf_range(-3900.0, 3900.0)
		var x := _road_center_x(z) + randf_range(-115.0, 115.0)
		_make_banana(Vector3(x, _terrain_height(x, z), z), trunk, leaf2)
		if i % 4 == 3:
			await get_tree().process_frame

	# Kerala hill-country backdrop, roadside rocks and dense low greenery.
	_make_ghat_backdrop(grass, grass_light, concrete, trunk, leaf, leaf2)
	_make_village_sign(Vector3(_road_center_x(2300.0) + 11.0, _road_height(2300.0), 2300.0), concrete, roof_blue)

	# Bus stand parking yard, shelter and muddy access lane.
	_build_bus_stand(concrete, roof_blue)

	# Bus stop shelter and market canopy.
	_make_bus_stop(Vector3(_road_center_x(2150.0) + 11.0, _road_height(2150.0), 2150.0), concrete, roof_blue)
	_make_market(Vector3(_road_center_x(1700.0) - 12.0, _road_height(1700.0), 1700.0), wall_b, roof)



func _add_surface_quad(surface: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3, uv_scale: float = 1.0) -> void:
	surface.set_uv(Vector2(0, 0)); surface.add_vertex(a)
	surface.set_uv(Vector2(uv_scale, 0)); surface.add_vertex(b)
	surface.set_uv(Vector2(uv_scale, uv_scale)); surface.add_vertex(c)
	surface.set_uv(Vector2(0, 0)); surface.add_vertex(a)
	surface.set_uv(Vector2(uv_scale, uv_scale)); surface.add_vertex(c)
	surface.set_uv(Vector2(0, uv_scale)); surface.add_vertex(d)

func _build_road_mesh(asphalt: Material, line_mat: Material, concrete: Material, reflector_white: Material, reflector_red: Material) -> void:
	var road_surface := SurfaceTool.new()
	road_surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var markings := SurfaceTool.new()
	markings.begin(Mesh.PRIMITIVE_TRIANGLES)
	var shoulders := SurfaceTool.new()
	shoulders.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(2500):
		var z0 := 2500.0 - float(i) * 2.0
		var z1 := z0 - 2.0
		var p0 := Vector3(_road_center_x(z0), _road_height(z0) + 0.08, z0)
		var p1 := Vector3(_road_center_x(z1), _road_height(z1) + 0.08, z1)
		var forward := (p1 - p0).normalized()
		var right := forward.cross(Vector3.UP).normalized()
		var l0 := p0 - right * 5.25
		var r0 := p0 + right * 5.25
		var l1 := p1 - right * 5.25
		var r1 := p1 + right * 5.25
		_add_surface_quad(road_surface, l0, r0, r1, l1, 1.0)
		var c0 := p0 + Vector3.UP * 0.025
		var c1 := p1 + Vector3.UP * 0.025
		_add_surface_quad(markings, c0 - right * 0.065, c0 + right * 0.065, c1 + right * 0.065, c1 - right * 0.065, 1.0)
		for side in [-1.0, 1.0]:
			var e0: Vector3 = p0 + right * side * 4.35 + Vector3.UP * 0.025
			var e1: Vector3 = p1 + right * side * 4.35 + Vector3.UP * 0.025
			_add_surface_quad(markings, e0 - right * 0.05, e0 + right * 0.05, e1 + right * 0.05, e1 - right * 0.05, 1.0)
			var s0: Vector3 = p0 + right * side * 5.0 - Vector3.UP * 0.02
			var s1: Vector3 = p1 + right * side * 5.0 - Vector3.UP * 0.02
			_add_surface_quad(shoulders, s0 - right * 0.12, s0 + right * 0.12, s1 + right * 0.12, s1 - right * 0.12, 1.0)
		if i % 10 == 0:
			var marker := Node3D.new()
			marker.position = p0
			world_root.add_child(marker)
			_make_road_reflector(marker, Vector3(-5.35, 0.50, 0), reflector_white, reflector_red)
			_make_road_reflector(marker, Vector3(5.35, 0.50, 0), reflector_white, reflector_red)
		if i % 30 == 0:
			_make_streetlight(Vector3(p0.x + 6.4, p0.y - 0.08, p0.z), concrete)
	road_surface.generate_normals()
	markings.generate_normals()
	shoulders.generate_normals()
	var road_mesh := road_surface.commit()
	var road_body := StaticBody3D.new()
	road_body.name = "CombinedRoadCollision"
	var road_shape := CollisionShape3D.new()
	road_shape.shape = road_mesh.create_trimesh_shape()
	road_body.add_child(road_shape)
	world_root.add_child(road_body)
	var road_visual := MeshInstance3D.new()
	road_visual.mesh = road_mesh
	road_visual.material_override = asphalt
	world_root.add_child(road_visual)
	var marking_visual := MeshInstance3D.new()
	marking_visual.mesh = markings.commit()
	marking_visual.material_override = line_mat
	world_root.add_child(marking_visual)
	var shoulder_visual := MeshInstance3D.new()
	shoulder_visual.mesh = shoulders.commit()
	shoulder_visual.material_override = concrete
	world_root.add_child(shoulder_visual)

func _build_connected_village_roads(asphalt: Material, shoulder_mat: Material) -> void:
	# Each branch starts on the main ghat road, so every side destination remains
	# connected back to the central bus stand through the main road and access ramp.
	var routes := [
		[ -420.0, -1.0, 145.0, -520.0 ],
		[ -820.0, 1.0, 155.0, -900.0 ],
		[ -1280.0, -1.0, 165.0, -1380.0 ],
		[ -1740.0, 1.0, 150.0, -1835.0 ],
		[ 380.0, 1.0, 150.0, 470.0 ],
		[ 850.0, -1.0, 160.0, 940.0 ],
		[ 1320.0, 1.0, 155.0, 1415.0 ],
		[ 1780.0, -1.0, 165.0, 1875.0 ]
	]
	for route in routes:
		var start_z: float = route[0]
		var side: float = route[1]
		var reach: float = route[2]
		var end_z: float = route[3]
		var p0 := Vector3(_road_center_x(start_z), _road_height(start_z) + 0.12, start_z)
		var p3 := Vector3(_road_center_x(end_z) + side * reach, _terrain_height(_road_center_x(end_z) + side * reach, end_z) + 0.16, end_z)
		var p1 := p0 + Vector3(side * reach * 0.28, 0.0, (end_z - start_z) * 0.18)
		var p2 := p3 - Vector3(side * reach * 0.30, 0.0, (end_z - start_z) * 0.18)
		var surface := SurfaceTool.new()
		surface.begin(Mesh.PRIMITIVE_TRIANGLES)
		var segments := 72
		for i in range(segments):
			var t0 := float(i) / float(segments)
			var t1 := float(i + 1) / float(segments)
			var q0 := _cubic_bezier(p0, p1, p2, p3, t0)
			var q1 := _cubic_bezier(p0, p1, p2, p3, t1)
			var forward := (q1 - q0).normalized()
			var right := forward.cross(Vector3.UP).normalized()
			var a := q0 - right * 4.0
			var b := q0 + right * 4.0
			var c := q1 + right * 4.0
			var d := q1 - right * 4.0
			_add_surface_quad(surface, a, b, c, d, 1.0)
		surface.generate_normals()
		var road_mesh := surface.commit()
		var road_visual := MeshInstance3D.new()
		road_visual.name = "ConnectedVillageBranchRoad"
		road_visual.mesh = road_mesh
		road_visual.material_override = asphalt
		world_root.add_child(road_visual)
		var road_body := StaticBody3D.new()
		road_body.name = "VillageBranchRoadCollision"
		var road_collision := CollisionShape3D.new()
		road_collision.shape = road_mesh.create_trimesh_shape()
		road_body.add_child(road_collision)
		world_root.add_child(road_body)

func _cubic_bezier(a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: float) -> Vector3:
	var u := 1.0 - t
	return a * (u * u * u) + b * (3.0 * u * u * t) + c * (3.0 * u * t * t) + d * (t * t * t)

func _terrain_height(x: float, z: float) -> float:
	var center := _road_center_x(z)
	var distance: float = absf(x - center)
	var blend: float = smoothstep(7.5, 260.0, distance)
	var base := _road_height(z) - 0.02
	if absf(z) < 42.0 and x >= -50.0 and x <= 85.0:
		return -0.08
	var rolling := sin(x * 0.0032 + z * 0.0014) * 24.0 + cos(z * 0.0025 - x * 0.0018) * 17.0
	var ridge := pow(abs(sin(x * 0.0019 + z * 0.0011)), 2.0) * 52.0
	var valley := sin((x + z * 0.22) * 0.006) * 7.0
	return base + (rolling + ridge + valley) * blend

func _build_terrain() -> void:
	var terrain_surface := SurfaceTool.new()
	terrain_surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var nx := 601
	var nz := 501
	var x_min := -6000.0
	var x_step := 12000.0 / float(nx - 1)
	for iz in range(nz):
		var z := 5000.0 - float(iz) * 20.0
		for ix in range(nx):
			var x := x_min + float(ix) * x_step
			terrain_surface.set_uv(Vector2(float(ix) * 0.45, float(iz) * 0.45))
			terrain_surface.add_vertex(Vector3(x, _terrain_height(x, z), z))
	for iz in range(nz - 1):
		for ix in range(nx - 1):
			var a := iz * nx + ix
			var b := a + 1
			var c := a + nx + 1
			var d := a + nx
			terrain_surface.add_index(a); terrain_surface.add_index(b); terrain_surface.add_index(c)
			terrain_surface.add_index(a); terrain_surface.add_index(c); terrain_surface.add_index(d)
	terrain_surface.generate_normals()
	var terrain_mesh := terrain_surface.commit()
	var terrain_mat := ShaderMaterial.new()
	var grass_shader := Shader.new()
	grass_shader.code = "shader_type spatial;\nrender_mode cull_back;\nvoid fragment(){ vec2 p=UV*3.0; float n=sin(p.x*17.0+sin(p.y*11.0))*cos(p.y*13.0); float fleck=fract(sin(dot(floor(UV*95.0),vec2(12.9898,78.233)))*43758.5453); vec3 a=vec3(0.055,0.16,0.045); vec3 b=vec3(0.13,0.29,0.075); vec3 c=vec3(0.27,0.39,0.12); vec3 soil=vec3(0.20,0.16,0.09); float patch=sin(UV.x*2.1+sin(UV.y*1.7))*cos(UV.y*2.4); float variation=clamp(0.48+n*0.13+fleck*0.12+patch*0.12,0.0,1.0); ALBEDO=mix(a,b,variation); ALBEDO=mix(ALBEDO,c,step(0.92,fleck)*0.30); ALBEDO=mix(ALBEDO,soil,step(0.985,fleck)*0.24); ROUGHNESS=1.0; }"
	terrain_mat.shader = grass_shader
	var terrain_visual := MeshInstance3D.new()
	terrain_visual.name = "SculptedKeralaTerrain"
	terrain_visual.mesh = terrain_mesh
	terrain_visual.material_override = terrain_mat
	world_root.add_child(terrain_visual)
	var terrain_body := StaticBody3D.new()
	terrain_body.name = "TerrainCollision"
	var terrain_collision := CollisionShape3D.new()
	terrain_collision.shape = terrain_mesh.create_trimesh_shape()
	terrain_body.add_child(terrain_collision)
	world_root.add_child(terrain_body)

func _build_grass_multimesh(grass_material: Material) -> void:
	var blade := BoxMesh.new()
	blade.size = Vector3(0.07, 0.48, 0.07)
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.mesh = blade
	mm.instance_count = 9000
	var rng := RandomNumberGenerator.new()
	rng.randomize()
	var placed := 0
	var attempts := 0
	while placed < mm.instance_count and attempts < 5000:
		attempts += 1
		var z := rng.randf_range(-3900.0, 3900.0)
		var x := rng.randf_range(-1950.0, 1950.0)
		if abs(x - _road_center_x(z)) < 10.0:
			continue
		var p := Vector3(x, _terrain_height(x, z) + 0.22, z)
		var basis := Basis().rotated(Vector3.UP, rng.randf_range(0.0, TAU)).scaled(Vector3(rng.randf_range(0.8, 1.5), rng.randf_range(0.7, 1.4), 1.0))
		mm.set_instance_transform(placed, Transform3D(basis, p))
		placed += 1
	var grass_instances := MultiMeshInstance3D.new()
	grass_instances.name = "InstancedGrass"
	grass_instances.multimesh = mm
	grass_instances.material_override = grass_material
	world_root.add_child(grass_instances)

func _make_ghat_backdrop(grass: Material, grass_light: Material, stone: Material, trunk: Material, leaf: Material, leaf2: Material) -> void:
	# Layered distant hills make the road feel enclosed by Kerala's green high ranges.
	for i in range(9):
		var ridge := MeshInstance3D.new()
		var mound := SphereMesh.new()
		mound.radius = randf_range(22.0, 34.0)
		mound.height = randf_range(24.0, 38.0)
		ridge.mesh = mound
		ridge.material_override = grass if i % 2 == 0 else grass_light
		ridge.position = Vector3(-190.0 + float(i) * 47.0, 5.0, -205.0 - randf_range(0.0, 35.0))
		ridge.scale = Vector3(1.8, 1.0, 0.75)
		world_root.add_child(ridge)

	for i in range(34):
		var side := -1.0 if i % 2 == 0 else 1.0
		var z := randf_range(-135.0, 135.0)
		var x := side * randf_range(10.5, 17.0)
		var rock := MeshInstance3D.new()
		var rock_mesh := SphereMesh.new()
		rock_mesh.radius = randf_range(0.7, 1.8)
		rock_mesh.height = rock_mesh.radius * 1.15
		rock.mesh = rock_mesh
		rock.material_override = stone
		rock.position = Vector3(x, 0.15, z)
		rock.scale = Vector3(1.5, 0.8, 1.1)
		world_root.add_child(rock)

	for i in range(52):
		var x := randf_range(-105.0, 105.0)
		var z := randf_range(-150.0, 150.0)
		var shrub := MeshInstance3D.new()
		var bush := SphereMesh.new()
		bush.radius = randf_range(0.45, 1.0)
		bush.height = bush.radius * 1.3
		shrub.mesh = bush
		shrub.material_override = leaf if i % 2 == 0 else leaf2
		shrub.position = Vector3(x, _road_height(z) + 0.35, z)
		shrub.scale = Vector3(1.5, 0.8, 1.2)
		world_root.add_child(shrub)

func _build_forest_multimesh(trunk_mat: Material, leaf_mat: Material, leaf2_mat: Material) -> void:
	# MultiMesh forest clusters: dense distant Kerala greenery without thousands of scene nodes.
	var rng := RandomNumberGenerator.new()
	rng.randomize()
	var trunk_mesh := CylinderMesh.new()
	trunk_mesh.top_radius = 0.12
	trunk_mesh.bottom_radius = 0.24
	trunk_mesh.height = 4.8
	var canopy_mesh := SphereMesh.new()
	canopy_mesh.radius = 1.75
	canopy_mesh.height = 3.8
	var trunks := MultiMesh.new()
	trunks.transform_format = MultiMesh.TRANSFORM_3D
	trunks.mesh = trunk_mesh
	trunks.instance_count = 520
	var canopies := MultiMesh.new()
	canopies.transform_format = MultiMesh.TRANSFORM_3D
	canopies.mesh = canopy_mesh
	canopies.instance_count = 520
	var placed := 0
	var attempts := 0
	while placed < 520 and attempts < 9000:
		attempts += 1
		var z := rng.randf_range(-3900.0, 3900.0)
		var side := -1.0 if rng.randf() < 0.5 else 1.0
		var x := rng.randf_range(-1900.0, 1900.0)
		var p := Vector3(x, _terrain_height(x, z), z)
		var h := rng.randf_range(0.72, 1.5)
		var rot := rng.randf_range(0.0, TAU)
		var basis := Basis().rotated(Vector3.UP, rot).scaled(Vector3(h, h, h))
		trunks.set_instance_transform(placed, Transform3D(basis, p + Vector3(0, 2.4 * h, 0)))
		canopies.set_instance_transform(placed, Transform3D(basis, p + Vector3(0, 5.0 * h, 0)))
		placed += 1
	var trunk_instance := MultiMeshInstance3D.new()
	trunk_instance.name = "InstancedForestTrunks"
	trunk_instance.multimesh = trunks
	trunk_instance.material_override = trunk_mat
	world_root.add_child(trunk_instance)
	var canopy_instance := MultiMeshInstance3D.new()
	canopy_instance.name = "InstancedForestCanopies"
	canopy_instance.multimesh = canopies
	canopy_instance.material_override = leaf_mat
	world_root.add_child(canopy_instance)

func _make_terminal_block(center: Vector3, wall: Material, roof: Material, glass: Material) -> void:
	# Three-storey bus terminal wings with repeated windows and open passenger balconies.
	var width := 34.0
	var depth := 17.0
	_box(world_root, Vector3(width, 0.5, depth), center + Vector3(0, 0.25, 0), wall, true)
	for floor_i in range(3):
		var y := 2.0 + float(floor_i) * 3.4
		_box(world_root, Vector3(width, 0.22, depth + 0.5), center + Vector3(0, y + 1.55, 0), roof)
		for bay in range(7):
			var x := -14.0 + float(bay) * 4.65
			_box(world_root, Vector3(2.65, 1.55, 0.12), center + Vector3(x, y, -depth * 0.5 - 0.08), glass)
			_box(world_root, Vector3(2.9, 0.16, 0.34), center + Vector3(x, y - 0.9, -depth * 0.5 - 0.18), roof)
		_box(world_root, Vector3(width + 1.0, 0.28, depth + 1.0), center + Vector3(0, 11.0, 0), roof)
	# Ground-floor ticket and shop frontage.
	for bay in range(5):
		var x := -13.0 + float(bay) * 6.5
		_box(world_root, Vector3(3.6, 2.0, 0.14), center + Vector3(x, 1.4, -depth * 0.5 - 0.1), glass)
	_box(world_root, Vector3(12.0, 0.7, 0.28), center + Vector3(0, 4.1, -depth * 0.5 - 0.25), _mat(Color(0.10, 0.27, 0.20)))

func _build_bus_stand(concrete: Material, roof_mat: Material) -> void:
	var mud := _mat(Color(0.28, 0.20, 0.12))
	var stand := Node3D.new()
	stand.name = "KeralaBusStand"
	world_root.add_child(stand)
	_make_terminal_block(Vector3(-15.0, -0.08, 0.0), concrete, roof_mat, _mat(Color(0.10, 0.20, 0.25), 0.28))
	_make_terminal_block(Vector3(50.0, -0.08, 0.0), concrete, roof_mat, _mat(Color(0.10, 0.20, 0.25), 0.28))
	_box(stand, Vector3(30.0, 0.18, 34.0), Vector3(17.0, -0.08, 0.0), mud, true)
	# One continuous curved mud access ramp. No separate slabs or stepped collision edges.
	var lane_surface := SurfaceTool.new()
	lane_surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var lane_segments := 96
	for lane_i in range(lane_segments):
		var t0 := float(lane_i) / float(lane_segments)
		var t1 := float(lane_i + 1) / float(lane_segments)
		var s0 := t0 * t0 * (3.0 - 2.0 * t0)
		var s1 := t1 * t1 * (3.0 - 2.0 * t1)
		var z0 := lerpf(-12.0, -110.0, t0)
		var z1 := lerpf(-12.0, -110.0, t1)
		var x0 := lerpf(17.0, _road_center_x(-110.0), s0) + sin(t0 * PI) * 2.2
		var x1 := lerpf(17.0, _road_center_x(-110.0), s1) + sin(t1 * PI) * 2.2
		var y0 := lerpf(0.01, _road_height(-110.0) + 0.09, s0)
		var y1 := lerpf(0.01, _road_height(-110.0) + 0.09, s1)
		var left0 := Vector3(x0 - 6.0, y0, z0)
		var right0 := Vector3(x0 + 6.0, y0, z0)
		var left1 := Vector3(x1 - 6.0, y1, z1)
		var right1 := Vector3(x1 + 6.0, y1, z1)
		_add_surface_quad(lane_surface, left0, right0, right1, left1, 1.0)
	lane_surface.generate_normals()
	var lane_mesh := lane_surface.commit()
	var lane_visual := MeshInstance3D.new()
	lane_visual.name = "ContinuousCurvedMudAccessRoad"
	lane_visual.mesh = lane_mesh
	lane_visual.material_override = mud
	stand.add_child(lane_visual)
	var lane_body := StaticBody3D.new()
	lane_body.name = "ContinuousMudRampCollision"
	var lane_collision := CollisionShape3D.new()
	lane_collision.shape = lane_mesh.create_trimesh_shape()
	lane_body.add_child(lane_collision)
	stand.add_child(lane_body)
	_box(stand, Vector3(12.0, 0.35, 7.0), Vector3(18.0, 3.7, 7.0), roof_mat)
	for x in [13.0, 23.0]:
		for z in [4.0, 10.0]:
			_box(stand, Vector3(0.32, 3.5, 0.32), Vector3(x, 1.75, z), concrete)
	_box(stand, Vector3(5.0, 0.55, 0.8), Vector3(18.0, 0.9, 5.0), concrete)
	_box(stand, Vector3(8.0, 1.2, 0.22), Vector3(18.0, 5.0, 3.2), _mat(Color(0.08, 0.30, 0.19)))
	_box(stand, Vector3(7.0, 0.07, 0.06), Vector3(18.0, 5.0, 3.05), _mat(Color(0.95, 0.88, 0.65)))
	var bay_line := _mat(Color(0.82, 0.78, 0.62))
	_box(stand, Vector3(0.16, 0.03, 25.0), Vector3(4.0, 0.11, 0.0), bay_line)
	_box(stand, Vector3(0.16, 0.03, 25.0), Vector3(30.0, 0.11, 0.0), bay_line)

func _make_village_sign(pos: Vector3, pole_mat: Material, board_mat: Material) -> void:
	_cylinder(world_root, 0.10, 3.4, pos + Vector3(-1.6, 1.7, 0), pole_mat)
	_cylinder(world_root, 0.10, 3.4, pos + Vector3(1.6, 1.7, 0), pole_mat)
	_box(world_root, Vector3(4.2, 1.1, 0.18), pos + Vector3(0, 3.25, 0), board_mat)
	_box(world_root, Vector3(3.7, 0.06, 0.04), pos + Vector3(0, 3.25, -0.12), _mat(Color(0.92, 0.84, 0.60)))
	# Simple sign lettering is represented by raised contrasting bars for now.


func _road_center_x(z: float) -> float:
	# Continuous, broad-radius bends; no 20 m stepped curve samples.
	var distance := 2500.0 - z
	return sin(distance * 0.00055) * 28.0 + sin(distance * 0.00022) * 10.0

func _road_height(z: float) -> float:
	# A continuous ghat climb with gentle long undulations, never stair-step ramps.
	var distance := sqrt(z * z + 25.0) - 5.0
	return distance * 0.032 + sin(distance * 0.0012) * 1.2 + sin(distance * 0.00045) * 2.0

func _road_grade(z: float) -> float:
	var distance := sqrt(z * z + 25.0) - 5.0
	var direction := z / sqrt(z * z + 25.0)
	return (0.032 + 0.00144 * cos(distance * 0.0012) + 0.0009 * cos(distance * 0.00045)) * direction

func _make_house(pos: Vector3, wall: Material, roof: Material, glass: Material, concrete: Material, shop: bool) -> void:
	var size := Vector3(7.0, 3.5, 6.0) if not shop else Vector3(8.0, 4.0, 6.0)
	_box(world_root, size, pos + Vector3(0, 1.75, 0), wall, true)
	var roof_left := _box(world_root, Vector3(size.x * 0.62, 0.28, size.z + 1.0), pos + Vector3(-size.x * 0.24, 3.95, 0), roof)
	roof_left.rotation.z = deg_to_rad(-24.0)
	var roof_right := _box(world_root, Vector3(size.x * 0.62, 0.28, size.z + 1.0), pos + Vector3(size.x * 0.24, 3.95, 0), roof)
	roof_right.rotation.z = deg_to_rad(24.0)
	_box(world_root, Vector3(1.5, 1.2, 0.12), pos + Vector3(-1.7, 1.8, -3.06), glass)
	_box(world_root, Vector3(1.5, 1.2, 0.12), pos + Vector3(1.7, 1.8, -3.06), glass)
	_box(world_root, Vector3(1.1, 2.1, 0.16), pos + Vector3(0, 1.05, -3.1), _mat(Color(0.25, 0.16, 0.10)))
	_box(world_root, Vector3(2.8, 0.16, 1.2), pos + Vector3(0, 0.08, -3.55), concrete)
	_box(world_root, Vector3(0.16, 2.4, 0.16), pos + Vector3(-3.0, 1.2, -3.35), concrete)
	_box(world_root, Vector3(0.16, 2.4, 0.16), pos + Vector3(3.0, 1.2, -3.35), concrete)
	if shop:
		_box(world_root, Vector3(7.4, 0.22, 1.1), pos + Vector3(0, 3.0, -3.65), _mat(Color(0.72, 0.15, 0.10)))
		_box(world_root, Vector3(0.7, 0.45, 0.08), pos + Vector3(0, 3.28, -3.73), _mat(Color(0.95, 0.86, 0.58)))

func _make_road_reflector(parent: Node3D, pos: Vector3, white_mat: Material, red_mat: Material) -> void:
	_box(parent, Vector3(0.16, 1.1, 0.16), pos, white_mat)
	_box(parent, Vector3(0.18, 0.28, 0.18), pos + Vector3(0, 0.35, 0), red_mat)

func _make_streetlight(pos: Vector3, pole_mat: Material) -> void:
	_cylinder(world_root, 0.09, 5.8, pos + Vector3(0, 2.9, 0), pole_mat)
	var arm := _box(world_root, Vector3(1.5, 0.09, 0.09), pos + Vector3(-0.62, 5.65, 0), pole_mat)
	arm.rotation.z = deg_to_rad(-8.0)
	_box(world_root, Vector3(0.42, 0.16, 0.34), pos + Vector3(-1.25, 5.52, 0), _mat(Color(0.96, 0.82, 0.52), 0.35))

func _make_palm(pos: Vector3, trunk: Material, leaf: Material, leaf2: Material) -> void:
	var stem := _cylinder(world_root, 0.22, 7.0, pos + Vector3(0, 3.5, 0), trunk)
	stem.rotation_degrees.z = randf_range(-7.0, 7.0)
	for j in range(7):
		var frond := MeshInstance3D.new()
		var b := BoxMesh.new()
		b.size = Vector3(0.34, 0.12, randf_range(3.8, 5.2))
		frond.mesh = b
		frond.material_override = leaf if j % 2 == 0 else leaf2
		frond.position = pos + Vector3(0, 6.8, 0)
		frond.rotation_degrees = Vector3(-25.0, float(j) * 51.4, randf_range(-12, 12))
		world_root.add_child(frond)

func _make_banana(pos: Vector3, trunk: Material, leaf: Material) -> void:
	_cylinder(world_root, 0.16, 2.5, pos + Vector3(0, 1.25, 0), trunk)
	for j in range(5):
		var l := MeshInstance3D.new()
		var m := BoxMesh.new()
		m.size = Vector3(0.22, 0.08, 2.8)
		l.mesh = m
		l.material_override = leaf
		l.position = pos + Vector3(0, 2.3, 0)
		l.rotation_degrees = Vector3(-25, float(j) * 72, randf_range(-18, 18))
		world_root.add_child(l)

func _make_bus_stop(pos: Vector3, concrete: Material, roof: Material) -> void:
	_box(world_root, Vector3(5.0, 0.2, 2.5), pos + Vector3(0, 0.1, 0), concrete, true)
	for x in [-2.0, 2.0]:
		_box(world_root, Vector3(0.18, 2.5, 0.18), pos + Vector3(x, 1.35, 0), concrete, true)
	_box(world_root, Vector3(5.5, 0.25, 3.0), pos + Vector3(0, 2.7, 0), roof, true)
	_box(world_root, Vector3(0.12, 1.1, 0.12), pos + Vector3(0, 1.3, -1.5), concrete)

func _make_market(pos: Vector3, wall: Material, roof: Material) -> void:
	_box(world_root, Vector3(12, 3.8, 7), pos + Vector3(0, 1.9, 0), wall, true)
	_box(world_root, Vector3(12.8, 0.35, 7.8), pos + Vector3(0, 3.95, 0), roof)
	for i in range(3):
		_box(world_root, Vector3(2.4, 1.3, 0.14), pos + Vector3(-3.5 + float(i) * 3.5, 2.0, -3.58), _mat(Color(0.13, 0.25, 0.28)))

func _build_vehicle() -> void:
	vehicle = CharacterBody3D.new()
	vehicle.name = "PlayerVehicle"
	vehicle.set_script(VehicleScript)
	vehicle.position = Vector3(17.0, -0.06, 0.0)
	# Start pointed along the diagonal exit lane toward the paved road.
	vehicle.rotation.y = atan2(_road_center_x(-110.0) - 17.0, -110.0 - (-12.0))
	add_child(vehicle)
