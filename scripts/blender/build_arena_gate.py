"""Build the 1:1 Photorealistic Hinged Gothic Gate + Real 3D Vaulted Stone Passageway in Blender.

Zero rectangular backplates:
  - Gate_Frame_Mesh: Outer Gothic arch, fluted Corinthian columns, glowing white arch, mist & floor reflection
  - Door_Left_Pivot -> Door_Left_Mesh: 11cm-thick 3D-relieved Gothic left door (textured front + carved back + iron rim)
  - Door_Right_Pivot -> Door_Right_Mesh: 11cm-thick 3D-relieved Gothic right door (textured front + carved back + iron rim)
  - Tunnel_Vault_Mesh: 3.6m-deep pointed-arch stone vaulted corridor with stone ribs & floor strictly inside the arch opening
  - Portal_Horizon_Arch: Pointed-arch atmospheric light cap at the far end of the vaulted corridor (y = +3.55m), zero corners!
"""

import json
import math
import os
import bpy
import bmesh

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
TEX_PATH = os.path.join(ROOT_DIR, "public", "images", "kollabrix-royal-gate-plate.png")
PROFILE_PATH = "/Users/velith.exe/.gemini/antigravity/brain/1fc5c13d-04f0-457d-9c38-5e5025f6a131/scratch/gate_arch_profile.json"
OUT_PATH = os.path.join(ROOT_DIR, "public", "models", "kollabrix-arena-gate.glb")

STAGE_H = 4.0
STAGE_W = STAGE_H * (1200.0 / 896.0)


def world_x(u: float) -> float:
    return (u - 0.5) * STAGE_W


def world_z(vf: float) -> float:
    return (1.0 - vf) * STAGE_H


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def create_empty(name, location=(0.0, 0.0, 0.0)):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = "PLAIN_AXES"
    empty.location = location
    bpy.context.collection.objects.link(empty)
    bpy.context.view_layer.update()
    return empty


def make_textured_mat(name, img_path, use_alpha=False):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(img_path, check_existing=True)

    bsdf.inputs["Roughness"].default_value = 0.55
    bsdf.inputs["Metallic"].default_value = 0.25
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if use_alpha:
        links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        mat.blend_method = "BLEND"
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_solid_mat(name, rgb, metallic=0.45, roughness=0.48, emission=None, strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if emission is not None:
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def load_clean_profile():
    with open(PROFILE_PATH, "r") as f:
        data = json.load(f)
    raw = data["profile"]
    prof = [{"vf": 0.101, "lu": 0.5000, "ru": 0.5000}]
    cur_lu = 0.5000
    for row in raw:
        vf = row["vf"]
        if vf < 0.44:
            cur_lu = min(cur_lu, row["lu"])
        else:
            cur_lu = 0.3421
        prof.append({"vf": vf, "lu": round(cur_lu, 5), "ru": round(1.0 - cur_lu, 5)})
    return prof


def build_gate_frame_with_cutout(prof, frame_mat, jamb_mat, parent):
    mesh = bpy.data.meshes.new("Gate_Frame_Mesh")
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    vf_top = prof[0]["vf"]
    vf_bot = prof[-1]["vf"]

    def set_face_uvs(face, uvs, mat_idx=0):
        face.material_index = mat_idx
        for loop, uv in zip(face.loops, uvs):
            loop[uv_layer].uv = uv

    t_l = bm.verts.new((world_x(0.0), 0.0, world_z(0.0)))
    t_m = bm.verts.new((world_x(0.5), 0.0, world_z(0.0)))
    t_r = bm.verts.new((world_x(1.0), 0.0, world_z(0.0)))

    prev_l_out = bm.verts.new((world_x(0.0), 0.0, world_z(vf_top)))
    prev_l_in = bm.verts.new((world_x(prof[0]["lu"]), 0.0, world_z(vf_top)))
    prev_r_in = prev_l_in
    prev_r_out = bm.verts.new((world_x(1.0), 0.0, world_z(vf_top)))

    f_top_l = bm.faces.new((t_l, prev_l_out, prev_l_in, t_m))
    set_face_uvs(f_top_l, [(0.0, 1.0), (0.0, 1.0 - vf_top), (0.5, 1.0 - vf_top), (0.5, 1.0)])

    f_top_r = bm.faces.new((t_m, prev_r_in, prev_r_out, t_r))
    set_face_uvs(f_top_r, [(0.5, 1.0), (0.5, 1.0 - vf_top), (1.0, 1.0 - vf_top), (1.0, 1.0)])

    prev_vf = vf_top
    prev_lu = prof[0]["lu"]
    prev_ru = prof[0]["ru"]

    jamb_back_l = [bm.verts.new((world_x(prev_lu), 0.26, world_z(vf_top)))]
    jamb_back_r = [jamb_back_l[0]]

    for row in prof[1:]:
        vf = row["vf"]
        lu = row["lu"]
        ru = row["ru"]

        cur_l_out = bm.verts.new((world_x(0.0), 0.0, world_z(vf)))
        cur_l_in = bm.verts.new((world_x(lu), 0.0, world_z(vf)))
        cur_r_in = bm.verts.new((world_x(ru), 0.0, world_z(vf)))
        cur_r_out = bm.verts.new((world_x(1.0), 0.0, world_z(vf)))

        fl = bm.faces.new((prev_l_out, cur_l_out, cur_l_in, prev_l_in))
        set_face_uvs(fl, [(0.0, 1.0 - prev_vf), (0.0, 1.0 - vf), (lu, 1.0 - vf), (prev_lu, 1.0 - prev_vf)])

        fr = bm.faces.new((prev_r_in, cur_r_in, cur_r_out, prev_r_out))
        set_face_uvs(fr, [(prev_ru, 1.0 - prev_vf), (ru, 1.0 - vf), (1.0, 1.0 - vf), (1.0, 1.0 - prev_vf)])

        c_bl = bm.verts.new((world_x(lu), 0.26, world_z(vf)))
        c_br = bm.verts.new((world_x(ru), 0.26, world_z(vf)))
        fj_l = bm.faces.new((prev_l_in, cur_l_in, c_bl, jamb_back_l[-1]))
        fj_l.material_index = 1
        fj_r = bm.faces.new((jamb_back_r[-1], c_br, cur_r_in, prev_r_in))
        fj_r.material_index = 1

        jamb_back_l.append(c_bl)
        jamb_back_r.append(c_br)
        prev_l_out, prev_l_in = cur_l_out, cur_l_in
        prev_r_in, prev_r_out = cur_r_in, cur_r_out
        prev_vf, prev_lu, prev_ru = vf, lu, ru

    b_l = bm.verts.new((world_x(0.0), 0.0, world_z(1.0)))
    b_li = bm.verts.new((world_x(prev_lu), 0.0, world_z(1.0)))
    b_ri = bm.verts.new((world_x(prev_ru), 0.0, world_z(1.0)))
    b_r = bm.verts.new((world_x(1.0), 0.0, world_z(1.0)))

    fb_l = bm.faces.new((prev_l_out, b_l, b_li, prev_l_in))
    set_face_uvs(fb_l, [(0.0, 1.0 - vf_bot), (0.0, 0.0), (prev_lu, 0.0), (prev_lu, 1.0 - vf_bot)])

    fb_m = bm.faces.new((prev_l_in, b_li, b_ri, prev_r_in))
    set_face_uvs(fb_m, [(prev_lu, 1.0 - vf_bot), (prev_lu, 0.0), (prev_ru, 0.0), (prev_ru, 1.0 - vf_bot)])

    fb_r = bm.faces.new((prev_r_in, b_ri, b_r, prev_r_out))
    set_face_uvs(fb_r, [(prev_ru, 1.0 - vf_bot), (prev_ru, 0.0), (1.0, 0.0), (1.0, 1.0 - vf_bot)])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("Gate_Frame_Mesh", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(frame_mat)
    obj.data.materials.append(jamb_mat)
    obj.parent = parent
    return obj


def build_vaulted_corridor(prof, stone_wall_mat, rib_mat, floor_mat, horizon_mat, parent):
    """Build a realistic 3.6m-deep Gothic vaulted stone hall strictly inside the pointed arch opening."""
    mesh = bpy.data.meshes.new("Tunnel_Vault_Mesh")
    bm = bmesh.new()

    # Build arch ring perimeter points (left threshold -> up left arch -> apex -> down right arch -> right threshold)
    ring_xz = []
    # Left bottom up to apex (reversed prof[1:] + apex)
    for row in reversed(prof[1:]):
        ring_xz.append((world_x(row["lu"] - 0.004), world_z(row["vf"])))
    ring_xz.append((world_x(0.5), world_z(prof[0]["vf"] + 0.002)))
    for row in prof[1:]:
        ring_xz.append((world_x(row["ru"] + 0.004), world_z(row["vf"])))

    depths = [0.16, 0.75, 1.45, 2.25, 3.05, 3.65]
    rings_verts = []
    for d in depths:
        rings_verts.append([bm.verts.new((rx, d, rz)) for (rx, rz) in ring_xz])

    bm.verts.ensure_lookup_table()
    n_pts = len(ring_xz)

    # Vaulted ceiling & side walls facing INWARD toward the corridor center
    for d_idx in range(len(depths) - 1):
        r0 = rings_verts[d_idx]
        r1 = rings_verts[d_idx + 1]
        for i in range(n_pts - 1):
            f = bm.faces.new((r0[i], r0[i + 1], r1[i + 1], r1[i]))
            f.material_index = 0
        # Vaulted floor slab connecting left threshold (0) to right threshold (-1)
        fl = bm.faces.new((r0[-1], r1[-1], r1[0], r0[0]))
        fl.material_index = 2

    # Sculpted stone arch ribs protruding subtly inward at y = 0.75, 1.45, 2.25, 3.05
    for d_y in [0.75, 1.45, 2.25, 3.05]:
        rib_w = 0.06
        rib_in = 0.055
        rf0, rf1, rb0, rb1 = [], [], [], []
        for rx, rz in ring_xz:
            # Inward vector toward center (0, z_mid)
            dx = -rx
            dz = world_z(0.50) - rz
            ln = max(1e-4, math.hypot(dx, dz))
            ix = rx + (dx / ln) * rib_in
            iz = rz + (dz / ln) * rib_in
            rf0.append(bm.verts.new((rx, d_y - rib_w, rz)))
            rf1.append(bm.verts.new((ix, d_y - rib_w * 0.7, iz)))
            rb1.append(bm.verts.new((ix, d_y + rib_w * 0.7, iz)))
            rb0.append(bm.verts.new((rx, d_y + rib_w, rz)))
        for i in range(n_pts - 1):
            for quad in [
                (rf0[i], rf0[i + 1], rf1[i + 1], rf1[i]),
                (rf1[i], rf1[i + 1], rb1[i + 1], rb1[i]),
                (rb1[i], rb1[i + 1], rb0[i + 1], rb0[i]),
            ]:
                qf = bm.faces.new(quad)
                qf.material_index = 1

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    vault_obj = bpy.data.objects.new("Tunnel_Vault_Mesh", mesh)
    bpy.context.collection.objects.link(vault_obj)
    vault_obj.data.materials.append(stone_wall_mat)
    vault_obj.data.materials.append(rib_mat)
    vault_obj.data.materials.append(floor_mat)
    vault_obj.parent = parent

    # Pointed-arch atmospheric light horizon cap at y = +3.62m (ZERO rectangular corners!)
    h_mesh = bpy.data.meshes.new("Portal_Horizon_Arch")
    h_bm = bmesh.new()
    h_verts = [h_bm.verts.new((rx * 0.98, 3.62, rz)) for (rx, rz) in ring_xz]
    h_bm.verts.ensure_lookup_table()
    h_bm.faces.new(h_verts)
    bmesh.ops.recalc_face_normals(h_bm, faces=h_bm.faces)
    h_bm.to_mesh(h_mesh)
    h_bm.free()

    horizon_obj = bpy.data.objects.new("Portal_Horizon_Arch", h_mesh)
    bpy.context.collection.objects.link(horizon_obj)
    horizon_obj.data.materials.append(horizon_mat)
    horizon_obj.parent = parent
    return vault_obj, horizon_obj


def build_hinged_3d_door(name, side, prof, hinge_u, door_mat, edge_mat, pivot, img_pixels, img_w, img_h):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    hinge_wx = world_x(hinge_u)
    cols = 14
    thickness = 0.11

    front_grid = []
    back_grid = []
    uv_grid = []

    n_rows = len(prof)
    for r_idx, row in enumerate(prof):
        vf = row["vf"]
        u_outer = row["lu"] if side == -1 else row["ru"]
        u_start = u_outer if side == -1 else 0.5000
        u_end = 0.5000 if side == -1 else u_outer

        f_row, b_row, u_row = [], [], []
        for c_idx in range(cols + 1):
            frac = c_idx / cols
            u = u_start + (u_end - u_start) * frac
            lx = world_x(u) - hinge_wx
            lz = world_z(vf)

            is_border = (r_idx == 0) or (r_idx == n_rows - 1) or (c_idx == 0) or (c_idx == cols)
            if is_border or abs(u_end - u_start) < 0.005:
                y_front = 0.0
                y_back = thickness
            else:
                px_x = min(img_w - 1, max(0, int(u * img_w)))
                px_y = min(img_h - 1, max(0, int(vf * img_h)))
                lum = img_pixels[px_x, px_y] / 255.0
                edge_taper = math.sin(math.pi * frac) * math.sin(math.pi * (r_idx / (n_rows - 1)))
                relief = 0.042 * edge_taper * (0.35 + 0.65 * lum)
                y_front = -relief
                y_back = thickness + relief * 0.6

            f_row.append(bm.verts.new((lx, y_front, lz)))
            b_row.append(bm.verts.new((lx, y_back, lz)))
            u_row.append((u, 1.0 - vf))

        front_grid.append(f_row)
        back_grid.append(b_row)
        uv_grid.append(u_row)

    bm.verts.ensure_lookup_table()

    # Textured front AND textured carved back so swinging past 90 deg looks like a real double-sided carved door!
    for r in range(n_rows - 1):
        for c in range(cols):
            v00, v10, v11, v01 = front_grid[r][c], front_grid[r + 1][c], front_grid[r + 1][c + 1], front_grid[r][c + 1]
            if (v00.co - v01.co).length < 1e-5:
                continue
            ff = bm.faces.new((v00, v10, v11, v01))
            ff.material_index = 0
            for loop, uv in zip(ff.loops, (uv_grid[r][c], uv_grid[r + 1][c], uv_grid[r + 1][c + 1], uv_grid[r][c + 1])):
                loop[uv_layer].uv = uv

            b00, b10, b11, b01 = back_grid[r][c], back_grid[r + 1][c], back_grid[r + 1][c + 1], back_grid[r][c + 1]
            fb = bm.faces.new((b00, b01, b11, b10))
            fb.material_index = 0
            for loop, uv in zip(fb.loops, (uv_grid[r][c], uv_grid[r][c + 1], uv_grid[r + 1][c + 1], uv_grid[r + 1][c])):
                loop[uv_layer].uv = uv

    apex_f = front_grid[0][0]
    apex_uv = uv_grid[0][0]
    apex_b = back_grid[0][0]
    for c in range(cols):
        v10, v11 = front_grid[1][c], front_grid[1][c + 1]
        if (v10.co - v11.co).length > 1e-5:
            tf = bm.faces.new((apex_f, v10, v11))
            tf.material_index = 0
            for loop, uv in zip(tf.loops, (apex_uv, uv_grid[1][c], uv_grid[1][c + 1])):
                loop[uv_layer].uv = uv
            tb = bm.faces.new((apex_b, back_grid[1][c + 1], back_grid[1][c]))
            tb.material_index = 0
            for loop, uv in zip(tb.loops, (apex_uv, uv_grid[1][c + 1], uv_grid[1][c])):
                loop[uv_layer].uv = uv

    # 11cm iron-bound door thickness rim along center seam, arch curve & bottom edge
    for r in range(1, n_rows - 1):
        el = bm.faces.new((back_grid[r][0], back_grid[r + 1][0], front_grid[r + 1][0], front_grid[r][0]))
        el.material_index = 1
        er = bm.faces.new((front_grid[r][cols], front_grid[r + 1][cols], back_grid[r + 1][cols], back_grid[r][cols]))
        er.material_index = 1

    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(door_mat)
    obj.data.materials.append(edge_mat)
    obj.parent = pivot
    return obj


def build_arena_gate():
    clear_scene()
    prof = load_clean_profile()

    b_img = bpy.data.images.load(TEX_PATH, check_existing=True)
    iw, ih = b_img.size
    raw_px = list(b_img.pixels)

    class ImgSampler:
        def __getitem__(self, xy):
            x, y_top = xy
            by = max(0, min(ih - 1, ih - 1 - y_top))
            bx = max(0, min(iw - 1, x))
            idx = (by * iw + bx) * 4
            return (raw_px[idx] * 0.299 + raw_px[idx + 1] * 0.587 + raw_px[idx + 2] * 0.114) * 255.0

    sampler = ImgSampler()

    frame_mat = make_textured_mat("GatePlateFrameMat", TEX_PATH, use_alpha=True)
    door_mat = make_textured_mat("GatePlateDoorMat", TEX_PATH, use_alpha=False)
    obsidian_edge = make_solid_mat("ObsidianDoorEdge", (0.045, 0.048, 0.056), metallic=0.72, roughness=0.35)
    vault_stone = make_solid_mat("VaultStoneMat", (0.042, 0.045, 0.054), metallic=0.25, roughness=0.62)
    vault_rib = make_solid_mat("VaultRibMat", (0.075, 0.080, 0.094), metallic=0.55, roughness=0.40)
    vault_floor = make_solid_mat("VaultFloorMat", (0.032, 0.035, 0.042), metallic=0.35, roughness=0.22)
    horizon_glow = make_solid_mat(
        "PortalHorizonMat",
        (0.86, 0.90, 0.96),
        metallic=0.0,
        roughness=0.15,
        emission=(0.86, 0.90, 0.96),
        strength=2.2,
    )

    frame_root = create_empty("Gate_Frame", (0.0, 0.0, 0.0))
    left_pivot = create_empty("Door_Left_Pivot", (world_x(0.3421), 0.0, 0.0))
    right_pivot = create_empty("Door_Right_Pivot", (world_x(0.6579), 0.0, 0.0))

    build_gate_frame_with_cutout(prof, frame_mat, obsidian_edge, frame_root)
    build_vaulted_corridor(prof, vault_stone, vault_rib, vault_floor, horizon_glow, frame_root)
    build_hinged_3d_door("Door_Left_Mesh", -1, prof, 0.3421, door_mat, obsidian_edge, left_pivot, sampler, iw, ih)
    build_hinged_3d_door("Door_Right_Mesh", +1, prof, 0.6579, door_mat, obsidian_edge, right_pivot, sampler, iw, ih)

    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format="GLB",
        export_materials="EXPORT",
        export_apply=True,
    )
    print(f"Exported Vaulted Lifelike 3D Gate GLB -> {OUT_PATH} ({os.path.getsize(OUT_PATH)} bytes)")


if __name__ == "__main__":
    build_arena_gate()
