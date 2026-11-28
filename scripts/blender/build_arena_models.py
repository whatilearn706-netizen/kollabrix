import math
import os
import bpy

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_mat(name, base_color, metallic=0.85, roughness=0.28, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if emission is not None:
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_bevel(obj, width=0.015, segments=2):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_materials="EXPORT",
        export_apply=True,
    )
    print(f"Exported {path} ({os.path.getsize(path)} bytes)")


def build_pedestal():
    clear_scene()
    gunmetal = make_pbr_mat("Gunmetal", (0.04, 0.05, 0.075), metallic=0.9, roughness=0.26)
    titanium = make_pbr_mat("Titanium", (0.14, 0.16, 0.21), metallic=0.92, roughness=0.2)
    cyan_glow = make_pbr_mat("CyanGlow", (0.0, 0.94, 1.0), metallic=0.1, roughness=0.15, emission=(0.0, 0.94, 1.0), emission_strength=4.5)
    crimson_glow = make_pbr_mat("CrimsonGlow", (1.0, 0.27, 0.33), metallic=0.1, roughness=0.15, emission=(1.0, 0.27, 0.33), emission_strength=3.8)

    # Outer octagonal base
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=1.45, depth=0.14, location=(0, 0, 0.07))
    base = bpy.context.active_object
    base.name = "Pedestal_Base"
    base.data.materials.append(gunmetal)
    add_bevel(base, 0.02, 2)

    # Upper stepped tier
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=1.12, depth=0.1, location=(0, 0, 0.18))
    tier = bpy.context.active_object
    tier.name = "Pedestal_Tier"
    tier.data.materials.append(titanium)
    add_bevel(tier, 0.015, 2)

    # Glowing trim torus
    bpy.ops.mesh.primitive_torus_add(major_radius=1.16, minor_radius=0.022, major_segments=48, minor_segments=12, location=(0, 0, 0.15))
    trim = bpy.context.active_object
    trim.name = "Pedestal_GlowRing"
    trim.data.materials.append(cyan_glow)

    # 4 Tactical Corner Pylons
    for i in range(4):
        ang = math.radians(45 + i * 90)
        x = math.cos(ang) * 1.28
        y = math.sin(ang) * 1.28
        bpy.ops.mesh.primitive_cube_add(size=0.16, location=(x, y, 0.22))
        pylon = bpy.context.active_object
        pylon.scale = (0.7, 1.2, 1.8)
        pylon.rotation_euler = (0, 0, ang)
        pylon.name = f"Pylon_{i+1}"
        pylon.data.materials.append(titanium)
        add_bevel(pylon, 0.01, 2)

        bpy.ops.mesh.primitive_cube_add(size=0.08, location=(x * 0.92, y * 0.92, 0.34))
        led = bpy.context.active_object
        led.scale = (0.3, 0.9, 0.3)
        led.rotation_euler = (0, 0, ang)
        led.name = f"Pylon_LED_{i+1}"
        led.data.materials.append(crimson_glow)

    export_glb("ka-trophy-pedestal.glb")


def build_breach_vault():
    clear_scene()
    obsidian = make_pbr_mat("Obsidian", (0.03, 0.035, 0.055), metallic=0.92, roughness=0.22)
    steel = make_pbr_mat("Steel", (0.18, 0.21, 0.27), metallic=0.95, roughness=0.18)
    core_cyan = make_pbr_mat("CoreCyan", (0.0, 0.95, 1.0), metallic=0.0, roughness=0.1, emission=(0.0, 0.95, 1.0), emission_strength=6.0)
    laser_red = make_pbr_mat("LaserRed", (1.0, 0.27, 0.33), metallic=0.0, roughness=0.1, emission=(1.0, 0.27, 0.33), emission_strength=5.0)
    gold_trim = make_pbr_mat("GoldTrim", (0.96, 0.65, 0.14), metallic=0.95, roughness=0.22)

    # Central Spike Core (octahedron-like crystal)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.34, location=(0, 0, 1.15))
    core = bpy.context.active_object
    core.scale = (0.85, 0.85, 1.45)
    core.name = "Spike_Core"
    core.data.materials.append(core_cyan)

    # Core Cage Frame
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.52, depth=0.12, location=(0, 0, 0.45))
    vault_base = bpy.context.active_object
    vault_base.name = "Vault_Base"
    vault_base.data.materials.append(obsidian)
    add_bevel(vault_base, 0.015, 2)

    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.45, depth=0.08, location=(0, 0, 1.85))
    vault_cap = bpy.context.active_object
    vault_cap.name = "Vault_Cap"
    vault_cap.data.materials.append(steel)
    add_bevel(vault_cap, 0.01, 2)

    # 3 Gimballed Firewall Rings
    radii = [0.68, 0.86, 1.04]
    tilts = [(0.35, 0.0, 0.0), (-0.4, 0.55, 0.0), (0.15, -0.5, 0.3)]
    for idx, (r, tilt) in enumerate(zip(radii, tilts), start=1):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=r, minor_radius=0.028, major_segments=48, minor_segments=12, location=(0, 0, 1.15)
        )
        ring = bpy.context.active_object
        ring.rotation_euler = tilt
        ring.name = f"Firewall_Ring_{idx}"
        ring.data.materials.append(laser_red if idx < 3 else gold_trim)

    export_glb("ka-breach-vault.glb")


def build_deadzone_beacon():
    clear_scene()
    dark_plate = make_pbr_mat("DarkPlate", (0.04, 0.045, 0.06), metallic=0.88, roughness=0.3)
    chrome = make_pbr_mat("Chrome", (0.28, 0.32, 0.38), metallic=0.95, roughness=0.16)
    zone_emerald = make_pbr_mat("ZoneEmerald", (0.06, 0.92, 0.55), metallic=0.0, roughness=0.15, emission=(0.06, 0.92, 0.55), emission_strength=4.8)
    storm_crimson = make_pbr_mat("StormCrimson", (1.0, 0.25, 0.32), metallic=0.0, roughness=0.15, emission=(1.0, 0.25, 0.32), emission_strength=4.5)

    # Armored Extractor Base
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.65, depth=0.22, location=(0, 0, 0.11))
    base = bpy.context.active_object
    base.name = "Beacon_Base"
    base.data.materials.append(dark_plate)
    add_bevel(base, 0.02, 2)

    # Central Telemetry Spire
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.16, depth=1.6, location=(0, 0, 0.95))
    spire = bpy.context.active_object
    spire.name = "Beacon_Spire"
    spire.data.materials.append(chrome)

    # Safe Zone Emitter Ring
    bpy.ops.mesh.primitive_torus_add(major_radius=1.1, minor_radius=0.024, major_segments=56, minor_segments=10, location=(0, 0, 0.08))
    safe_ring = bpy.context.active_object
    safe_ring.name = "Zone_Ring"
    safe_ring.data.materials.append(zone_emerald)

    # Rotating Top Radar Array
    bpy.ops.mesh.primitive_cube_add(size=0.45, location=(0, 0, 1.85))
    dish = bpy.context.active_object
    dish.scale = (1.5, 0.22, 0.65)
    dish.name = "Radar_Dish"
    dish.data.materials.append(dark_plate)
    add_bevel(dish, 0.015, 2)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.11, location=(0, 0, 2.08))
    tip = bpy.context.active_object
    tip.name = "Beacon_Pulse"
    tip.data.materials.append(storm_crimson)

    export_glb("ka-deadzone-beacon.glb")


def build_titan_mech():
    clear_scene()
    armor_dark = make_pbr_mat("ArmorDark", (0.04, 0.048, 0.07), metallic=0.92, roughness=0.25)
    armor_plate = make_pbr_mat("ArmorPlate", (0.15, 0.18, 0.24), metallic=0.94, roughness=0.18)
    reactor_cyan = make_pbr_mat("ReactorCyan", (0.0, 0.94, 1.0), metallic=0.0, roughness=0.1, emission=(0.0, 0.94, 1.0), emission_strength=6.8)
    visor_red = make_pbr_mat("VisorRed", (1.0, 0.27, 0.33), metallic=0.0, roughness=0.1, emission=(1.0, 0.27, 0.33), emission_strength=6.0)
    gold_accent = make_pbr_mat("GoldAccent", (0.96, 0.68, 0.16), metallic=0.95, roughness=0.2)

    # Legs, Knee Guards & Boots (wider athletic combat stance)
    for side, sx, yaw in [("Left", -0.28, 0.12), ("Right", 0.28, -0.12)]:
        bpy.ops.mesh.primitive_cube_add(size=0.24, location=(sx, 0.02, 0.52))
        leg = bpy.context.active_object
        leg.scale = (0.82, 0.92, 3.4)
        leg.rotation_euler = (0, math.radians(-4 if sx < 0 else 4), yaw)
        leg.name = f"Leg_{side}"
        leg.data.materials.append(armor_dark)
        add_bevel(leg, 0.015, 2)

        bpy.ops.mesh.primitive_cube_add(size=0.18, location=(sx, -0.13, 0.56))
        knee = bpy.context.active_object
        knee.scale = (0.9, 0.45, 0.95)
        knee.name = f"Knee_{side}"
        knee.data.materials.append(armor_plate)
        add_bevel(knee, 0.012, 2)

        bpy.ops.mesh.primitive_cube_add(size=0.32, location=(sx * 1.04, -0.06, 0.09))
        boot = bpy.context.active_object
        boot.scale = (0.88, 1.45, 0.52)
        boot.rotation_euler = (0, 0, yaw)
        boot.name = f"Boot_{side}"
        boot.data.materials.append(armor_plate)
        add_bevel(boot, 0.018, 2)

    # Waist / Tactical Belt
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.34, depth=0.18, location=(0, 0, 0.95))
    waist = bpy.context.active_object
    waist.scale = (1.15, 0.78, 1.0)
    waist.name = "Mech_Waist"
    waist.data.materials.append(armor_dark)
    add_bevel(waist, 0.015, 2)

    # Angled V-Taper Chest Chassis
    bpy.ops.mesh.primitive_cube_add(size=0.68, location=(0, 0, 1.32))
    torso = bpy.context.active_object
    torso.scale = (1.22, 0.76, 1.18)
    torso.name = "Mech_Torso"
    torso.data.materials.append(armor_dark)
    add_bevel(torso, 0.032, 2)

    # Chest Armor Collar & Vents
    bpy.ops.mesh.primitive_cube_add(size=0.48, location=(0, -0.14, 1.46))
    chest_plate = bpy.context.active_object
    chest_plate.scale = (1.42, 0.45, 0.55)
    chest_plate.rotation_euler = (math.radians(-12), 0, 0)
    chest_plate.name = "Chest_Plate"
    chest_plate.data.materials.append(armor_plate)
    add_bevel(chest_plate, 0.02, 2)

    # Glowing Hex Reactor Core
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.16, depth=0.09, location=(0, -0.28, 1.34), rotation=(math.radians(90), 0, 0))
    core = bpy.context.active_object
    core.name = "Reactor_Core"
    core.data.materials.append(reactor_cyan)

    # Sleek Tactical Helmet + Angular V-Visor
    bpy.ops.mesh.primitive_cube_add(size=0.30, location=(0, -0.02, 1.90))
    head = bpy.context.active_object
    head.scale = (0.94, 1.05, 1.02)
    head.name = "Mech_Head"
    head.data.materials.append(armor_plate)
    add_bevel(head, 0.024, 2)

    bpy.ops.mesh.primitive_cube_add(size=0.24, location=(0, -0.17, 1.91))
    visor = bpy.context.active_object
    visor.scale = (1.06, 0.25, 0.28)
    visor.name = "Mech_Visor"
    visor.data.materials.append(visor_red)

    # Rear Jet Thruster Wings (Valorant / Gundam tactical silhouette)
    for side, sx, ang in [("Left", -0.38, 22), ("Right", 0.38, -22)]:
        bpy.ops.mesh.primitive_cube_add(size=0.55, location=(sx, 0.30, 1.56))
        wing = bpy.context.active_object
        wing.scale = (0.14, 0.65, 1.65)
        wing.rotation_euler = (math.radians(14), math.radians(ang), 0)
        wing.name = f"Wing_{side}"
        wing.data.materials.append(armor_dark)
        add_bevel(wing, 0.012, 2)

        bpy.ops.mesh.primitive_cube_add(size=0.50, location=(sx * 1.05, 0.34, 1.58))
        wing_led = bpy.context.active_object
        wing_led.scale = (0.05, 0.14, 1.55)
        wing_led.rotation_euler = (math.radians(14), math.radians(ang), 0)
        wing_led.name = f"Wing_LED_{side}"
        wing_led.data.materials.append(reactor_cyan)

    # Modular Pauldrons, Combat Arms & Dual Shoulder Cannons
    for side, sx in [("Left", -0.62), ("Right", 0.62)]:
        bpy.ops.mesh.primitive_cube_add(size=0.36, location=(sx, 0, 1.58))
        pauldron = bpy.context.active_object
        pauldron.scale = (1.05, 1.05, 0.78)
        pauldron.rotation_euler = (0, math.radians(-22 if sx < 0 else 22), 0)
        pauldron.name = f"Armor_{side}"
        pauldron.data.materials.append(armor_plate)
        add_bevel(pauldron, 0.022, 2)

        bpy.ops.mesh.primitive_cube_add(size=0.22, location=(sx * 1.05, -0.04, 1.08))
        arm = bpy.context.active_object
        arm.scale = (0.78, 0.88, 2.25)
        arm.rotation_euler = (math.radians(8), 0, math.radians(5 if sx < 0 else -5))
        arm.name = f"Arm_{side}"
        arm.data.materials.append(armor_dark)
        add_bevel(arm, 0.014, 2)

        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.075, depth=0.66, location=(sx * 0.74, -0.14, 1.82), rotation=(math.radians(90), 0, 0))
        cannon = bpy.context.active_object
        cannon.name = f"Cannon_{side}"
        cannon.data.materials.append(gold_accent)

    export_glb("ka-titan-mech.glb")


if __name__ == "__main__":
    build_pedestal()
    build_breach_vault()
    build_deadzone_beacon()
    build_titan_mech()
