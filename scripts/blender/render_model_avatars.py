import bpy
import math
import os
from mathutils import Vector

OUT_DIR = "/Users/velith.exe/Downloads/TEAMFORGE/public/models/avatars"
os.makedirs(OUT_DIR, exist_ok=True)

MODELS = [
    ("walker", "/Users/velith.exe/Downloads/TEAMFORGE/public/models/hero-warrior.glb", (0.18, 0.72, 1.0), 10),
    ("ronin", "/Users/velith.exe/Downloads/TEAMFORGE/public/models/hero-dancer.glb", (0.85, 0.25, 0.95), 35),
    ("sentinel", "/Users/velith.exe/Downloads/TEAMFORGE/public/models/hero-entry.glb", (1.0, 0.22, 0.45), 25),
    ("coder", "/Users/velith.exe/Downloads/TEAMFORGE/public/models/hero-drunk.glb", (0.15, 0.95, 0.65), 40),
    ("architect", "/Users/velith.exe/Downloads/TEAMFORGE/public/models/hero-crawl.glb", (0.22, 0.85, 1.0), 15),
]

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def setup_world_and_render():
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 256
    scene.render.resolution_y = 256
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.film_transparent = False

    world = bpy.data.worlds.new("ArenaPortraitWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.035, 0.022, 0.075, 1.0)
        bg.inputs[1].default_value = 1.0

def add_light(name, light_type, loc, energy, color):
    ldata = bpy.data.lights.new(name=name, type=light_type)
    ldata.energy = energy
    ldata.color = color
    lobj = bpy.data.objects.new(name=name, object_data=ldata)
    lobj.location = loc
    bpy.context.collection.objects.link(lobj)
    return lobj

def aim_at(obj, target):
    direction = Vector(target) - obj.location
    rot_quat = direction.to_track_quat('-Z', 'Y')
    obj.rotation_euler = rot_quat.to_euler()

for avatar_id, glb_path, rim_color, frame_idx in MODELS:
    clear_scene()
    setup_world_and_render()

    bpy.ops.import_scene.gltf(filepath=glb_path)
    bpy.context.scene.frame_set(frame_idx)
    bpy.context.view_layer.update()

    # Match Y-BOT CYBER stage shader (obsidian armor + cyan glowing joints)
    if avatar_id == "walker":
        for obj in bpy.context.scene.objects:
            if obj.type == 'MESH':
                for slot in obj.material_slots:
                    mat = slot.material
                    if mat and mat.use_nodes:
                        bsdf = mat.node_tree.nodes.get("Principled BSDF")
                        if bsdf:
                            if "Joint" in obj.name:
                                bsdf.inputs["Base Color"].default_value = (0.08, 0.78, 0.95, 1.0)
                                bsdf.inputs["Emission Color"].default_value = (0.08, 0.78, 0.95, 1.0)
                                bsdf.inputs["Emission Strength"].default_value = 1.6
                            else:
                                bsdf.inputs["Base Color"].default_value = (0.035, 0.05, 0.095, 1.0)
                                bsdf.inputs["Metallic"].default_value = 0.85
                                bsdf.inputs["Roughness"].default_value = 0.22

    # Match DRUNK STALKER upgraded stage shader (Obsidian-Chrome Cyber Synth + Emerald glow)
    if avatar_id == "coder":
        for obj in bpy.context.scene.objects:
            if obj.type == 'MESH':
                mat = bpy.data.materials.new(name="EmeraldCyberSynth")
                mat.use_nodes = True
                bsdf = mat.node_tree.nodes.get("Principled BSDF")
                if bsdf:
                    bsdf.inputs["Base Color"].default_value = (0.025, 0.055, 0.05, 1.0)
                    bsdf.inputs["Metallic"].default_value = 0.88
                    bsdf.inputs["Roughness"].default_value = 0.18
                    bsdf.inputs["Emission Color"].default_value = (0.06, 0.75, 0.48, 1.0)
                    bsdf.inputs["Emission Strength"].default_value = 0.04
                obj.data.materials.clear()
                obj.data.materials.append(mat)

    # Compute world-space bounding box of all meshes at this frame
    depsgraph = bpy.context.evaluated_depsgraph_get()
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for obj in bpy.context.scene.objects:
        if obj.type == 'MESH':
            eval_obj = obj.evaluated_get(depsgraph)
            for corner in eval_obj.bound_box:
                wc = eval_obj.matrix_world @ Vector(corner)
                min_v.x = min(min_v.x, wc.x)
                min_v.y = min(min_v.y, wc.y)
                min_v.z = min(min_v.z, wc.z)
                max_v.x = max(max_v.x, wc.x)
                max_v.y = max(max_v.y, wc.y)
                max_v.z = max(max_v.z, wc.z)

    center = (min_v + max_v) * 0.5
    size = max_v - min_v
    height = max(0.3, size.z)

    # Frame tight head-and-shoulders bust (or tight crawl for architect)
    if avatar_id == "architect":
        target = Vector((center.x, center.y, min_v.z + height * 0.52))
        cam_dist = max(size.x, size.y, size.z) * 0.95
        cam_loc = target + Vector((cam_dist * 0.28, -cam_dist * 0.95, cam_dist * 0.30))
    else:
        target = Vector((center.x, center.y, min_v.z + height * 0.85))
        cam_dist = height * 0.48
        cam_loc = target + Vector((cam_dist * 0.20, -cam_dist * 0.96, cam_dist * 0.06))

    cam_data = bpy.data.cameras.new("PortraitCam")
    cam_data.lens = 50
    cam_obj = bpy.data.objects.new("PortraitCam", cam_data)
    cam_obj.location = cam_loc
    bpy.context.collection.objects.link(cam_obj)
    aim_at(cam_obj, target)
    bpy.context.scene.camera = cam_obj

    # Studio 3-point neon lighting
    key = add_light("Key", 'AREA', target + Vector((-1.6, -2.0, 1.4)), 140, (1.0, 0.98, 1.0))
    aim_at(key, target)
    fill = add_light("Fill", 'AREA', target + Vector((1.8, -1.6, 0.6)), 65, (0.55, 0.72, 1.0))
    aim_at(fill, target)
    rim = add_light("Rim", 'AREA', target + Vector((0.4, 2.0, 1.2)), 180, rim_color)
    aim_at(rim, target)

    out_path = os.path.join(OUT_DIR, f"{avatar_id}.png")
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"RENDERED: {out_path}")
