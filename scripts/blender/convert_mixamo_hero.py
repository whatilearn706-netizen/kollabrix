import os
import bpy

FBX_PATH = "/Users/velith.exe/.gemini/antigravity/brain/1fc5c13d-04f0-457d-9c38-5e5025f6a131/.user_uploaded/media_1795899351375_57ddd423.fbx"
OUT_GLB = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "models", "hero-warrior.glb"))
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=FBX_PATH)

print("=== IMPORTED OBJECTS ===")
for obj in bpy.context.scene.objects:
    print(f" - {obj.name} ({obj.type}) mats={[m.name for m in getattr(obj.data, 'materials', [])] if hasattr(obj.data, 'materials') else []}")

print("=== ACTIONS ===")
for act in bpy.data.actions:
    print(f" - {act.name}: frames {act.frame_range[0]}..{act.frame_range[1]}")

# Keep real textures if present, or upgrade X-Bot / Y-Bot plastic shaders into AAA Gunmetal + Neon Emissive!
for mat in bpy.data.materials:
    if not mat.use_nodes:
        continue
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if not bsdf:
        continue
    has_image_tex = any(n.type == "TEX_IMAGE" for n in mat.node_tree.nodes)
    name_low = mat.name.lower()
    if not has_image_tex:
        if "joint" in name_low or "beta_joints" in name_low or "alpha_joints" in name_low:
            bsdf.inputs["Base Color"].default_value = (0.015, 0.02, 0.03, 1.0)
            bsdf.inputs["Metallic"].default_value = 0.85
            bsdf.inputs["Roughness"].default_value = 0.25
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = (0.0, 0.88, 1.0, 1.0)
                bsdf.inputs["Emission Strength"].default_value = 0.65
        elif "surface" in name_low or "body" in name_low or "alpha_surface" in name_low or "beta_surface" in name_low:
            bsdf.inputs["Base Color"].default_value = (0.075, 0.095, 0.135, 1.0)
            bsdf.inputs["Metallic"].default_value = 0.92
            bsdf.inputs["Roughness"].default_value = 0.22

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format="GLB",
    export_materials="EXPORT",
    export_animations=True,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
)
print(f"EXPORTED: {OUT_GLB} ({os.path.getsize(OUT_GLB)} bytes)")
