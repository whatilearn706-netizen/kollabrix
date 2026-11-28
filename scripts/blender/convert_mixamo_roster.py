import os
import bpy

JOBS = [
    ("Hip Hop Dancing.fbx", "hero-dancer.glb"),
    ("Drunk Walk.fbx", "hero-drunk.glb"),
    ("Entry.fbx", "hero-entry.glb"),
    ("Crawling.fbx", "hero-crawl.glb"),
]

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


def lock_hips_in_place():
    """Zero out horizontal X/Z travel on Mixamo Hips location fcurves so walk/crawl animations stay centered in-place."""
    for act in bpy.data.actions:
        # Blender 5.0+ layered actions vs legacy fcurves
        fcurves = getattr(act, "fcurves", None)
        if fcurves is None and hasattr(act, "layers"):
            fcurves = []
            for layer in act.layers:
                for strip in getattr(layer, "strips", []):
                    for bag in getattr(strip, "channelbags", []):
                        fcurves.extend(getattr(bag, "fcurves", []))
        if not fcurves:
            continue
        for fc in fcurves:
            dp = fc.data_path or ""
            if "Hips" in dp and dp.endswith("location") and fc.array_index in (0, 2):
                if len(fc.keyframe_points) > 0:
                    base_val = fc.keyframe_points[0].co[1]
                    for kp in fc.keyframe_points:
                        kp.co[1] = base_val
                        kp.handle_left[1] = base_val
                        kp.handle_right[1] = base_val


for src_name, dst_name in JOBS:
    src_path = os.path.expanduser(f"~/Downloads/{src_name}")
    dst_path = os.path.join(OUT_DIR, dst_name)
    if not os.path.exists(src_path):
        print(f"SKIP missing: {src_path}")
        continue

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=src_path, use_anim=True)

    lock_hips_in_place()

    # Downscale huge 4K embedded Mixamo textures to crisp 512px so each .glb is ~1.5-3 MB for fast web load
    for img in bpy.data.images:
        w, h = img.size[0], img.size[1]
        if w > 512 or h > 512:
            img.scale(min(w, 512), min(h, 512))
            img.pack()

    bpy.ops.export_scene.gltf(
        filepath=dst_path,
        export_format="GLB",
        export_animations=True,
        export_skins=True,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_image_quality=82,
        export_draco_mesh_compression_enable=False,
    )
    print(f"EXPORTED {dst_name}: {os.path.getsize(dst_path)} bytes")
