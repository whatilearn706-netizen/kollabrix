import os
import bpy
import mathutils

SRC_GLB = "/Users/velith.exe/.gemini/antigravity/brain/1fc5c13d-04f0-457d-9c38-5e5025f6a131/.user_uploaded/media_1795902891342_4735caad.glb"
OUT_GLB = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "neon-stage.glb"))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC_GLB)

# Remove empty stub Point lights / Object_* helpers to keep the runtime scene tree clean
for obj in list(bpy.data.objects):
    if obj.type == "EMPTY" and (obj.name.startswith("Point") or obj.name.startswith("Object_")):
        bpy.data.objects.remove(obj, do_unlink=True)

# Wrap remaining root objects in an explicit XYZ Stage_Root for deterministic centering
wrapper = bpy.data.objects.new("Stage_Root", None)
bpy.context.scene.collection.objects.link(wrapper)
for obj in list(bpy.context.scene.objects):
    if obj != wrapper and obj.parent is None:
        obj.parent = wrapper

# Torus ring center was at X=+0.805, Y=+5.74, Floor Z=0.0
# Shift so ring sits cleanly centered at X=0, Y=+3.54 (Three.js Z=-3.54) behind the warrior at (0,0,0)
wrapper.rotation_mode = "XYZ"
wrapper.location = (-0.805, -2.20, 0.0)
wrapper.scale = (1.0, 1.0, 1.0)
bpy.context.view_layer.update()

# Optimize embedded 2048px textures to crisp 1024px so web download is ~4x faster without losing detail
for img in bpy.data.images:
    w, h = img.size[0], img.size[1]
    if w > 1024 or h > 1024:
        img.scale(min(w, 1024), min(h, 1024))
        img.pack()

# Rename key materials cleanly so Three.js can enhance ring glow, wet floor sheen, obsidian pillars & sky dome
for mat in bpy.data.materials:
    if mat.name == "Material.003":
        mat.name = "Arena_Neon_Ring"
    elif mat.name == "Material.004":
        mat.name = "Arena_Sky_Nebula"
    elif mat.name == "Material.002":
        mat.name = "Arena_Obsidian_Pillars"
        if mat.use_nodes:
            bsdf = mat.node_tree.nodes.get("Principled BSDF")
            if bsdf:
                bsdf.inputs["Base Color"].default_value = (0.045, 0.055, 0.082, 1.0)
                bsdf.inputs["Metallic"].default_value = 0.85
                bsdf.inputs["Roughness"].default_value = 0.30
    elif mat.name == "Material":
        mat.name = "Arena_Wet_Floor"

# Verify final world positions of Ring and Floor
ring = bpy.data.objects.get("Torus_Material.003_0")
if ring:
    pts = [ring.matrix_world @ v.co for v in ring.data.vertices]
    xs = [p.x for p in pts]; ys = [p.y for p in pts]; zs = [p.z for p in pts]
    print(f"RING BBOX: x=({min(xs):.2f}..{max(xs):.2f}) y=({min(ys):.2f}..{max(ys):.2f}) z=({min(zs):.2f}..{max(zs):.2f})")

floor = bpy.data.objects.get("Plane_Material_0")
if floor:
    pts = [floor.matrix_world @ v.co for v in floor.data.vertices]
    xs = [p.x for p in pts]; ys = [p.y for p in pts]; zs = [p.z for p in pts]
    print(f"FLOOR BBOX: x=({min(xs):.2f}..{max(xs):.2f}) y=({min(ys):.2f}..{max(ys):.2f}) z=({min(zs):.2f}..{max(zs):.2f})")

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format="GLB",
    export_materials="EXPORT",
    export_image_format="AUTO",
    export_draco_mesh_compression_enable=False,
)
print(f"EXPORTED NEON STAGE: {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")
