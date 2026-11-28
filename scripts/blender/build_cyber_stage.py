import math
import os
import bpy
import mathutils

SRC_GLB = "/Users/velith.exe/.gemini/antigravity/brain/1fc5c13d-04f0-457d-9c38-5e5025f6a131/.user_uploaded/media_1795901452198_c7d2ed26.glb"
OUT_GLB = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "cyber-stage.glb"))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC_GLB)

# Create an explicit XYZ parent wrapper so quaternion nodes don't ignore rotation
wrapper = bpy.data.objects.new("Stage_Root", None)
bpy.context.scene.collection.objects.link(wrapper)
for obj in list(bpy.context.scene.objects):
    if obj != wrapper and obj.parent is None:
        obj.parent = wrapper

# Rotate so the center wall monitor normal (+0.67, +0.60) points straight at -Y (which maps to +Z camera in glTF/Three.js)
wrapper.rotation_mode = "XYZ"
wrapper.rotation_euler = (0.0, 0.0, math.radians(-131.8))
wrapper.scale = (3.6, 3.6, 3.6)

bpy.context.view_layer.update()

# Upgrade materials into matte Valorant Gunmetal Obsidian + intense Neon Cyan/Orange trims
for mat in bpy.data.materials:
    if not mat.use_nodes:
        continue
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if not bsdf:
        continue
    n = mat.name
    if n == "mat16":
        # Structural plates -> deep matte gunmetal
        bsdf.inputs["Base Color"].default_value = (0.055, 0.068, 0.098, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.85
        bsdf.inputs["Roughness"].default_value = 0.34
    elif n == "mat17":
        # Outer dark frame -> deep obsidian
        bsdf.inputs["Base Color"].default_value = (0.022, 0.028, 0.042, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.90
        bsdf.inputs["Roughness"].default_value = 0.28
    elif n == "mat15":
        bsdf.inputs["Base Color"].default_value = (0.03, 0.08, 0.14, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.88
        bsdf.inputs["Roughness"].default_value = 0.25
    elif n == "mat23":
        # The 3 giant wall monitors -> rename cleanly so Three.js can bind live scrolling code texture!
        mat.name = "Arena_Monitors"
        bsdf.inputs["Base Color"].default_value = (0.04, 0.16, 0.24, 1.0)
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (0.0, 0.88, 1.0, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 2.4
    elif n in ("mat3", "mat4"):
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (0.0, 0.94, 1.0, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 3.6
    elif n == "mat14":
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (1.0, 0.28, 0.33, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 3.2

# Generate clean box-projected UVs on Arena_Monitors (Object_11) so CanvasTexture code maps cleanly!
mon = bpy.data.objects.get("Object_11")
if mon and mon.type == "MESH":
    bpy.context.view_layer.objects.active = mon
    mon.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode="OBJECT")

# Compute exact overall bounds and raycast the raised deck floor height at center (0, 0)
deps = bpy.context.evaluated_depsgraph_get()
min_z = 999.0
for obj in bpy.context.scene.objects:
    if obj.type == "MESH":
        for c in obj.bound_box:
            wz = (obj.matrix_world @ mathutils.Vector(c)).z
            if wz < min_z:
                min_z = wz

# Shift wrapper so bottom rests cleanly on Z=0
wrapper.location.z -= min_z
bpy.context.view_layer.update()

if mon and mon.type == "MESH":
    p = mon.data.polygons[0]
    mc = mon.matrix_world @ p.center
    mn = (mon.matrix_world.to_3x3() @ p.normal).normalized()
    print(f"FINAL MONITOR: center=({mc.x:.2f},{mc.y:.2f},{mc.z:.2f}) normal=({mn.x:.2f},{mn.y:.2f},{mn.z:.2f})")

# Now raycast down around origin to locate the exact standing platform height for our Hero Fighter
for ry in [-0.6, 0.0, 0.6]:
    hit, loc, norm, idx, obj, mat = bpy.context.scene.ray_cast(deps, (0.0, ry, 5.0), (0, 0, -1))
    print(f"STAGE RAY (0, {ry:+.1f}): hit={hit} z={loc.z:.3f} obj={obj.name if obj else None}")

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format="GLB",
    export_materials="EXPORT",
    export_draco_mesh_compression_enable=False,
)
print(f"EXPORTED STAGE: {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")
