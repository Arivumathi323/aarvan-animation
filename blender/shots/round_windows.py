"""Blender hero shots for stories/round-windows.json. One function per scene name; each gets ctx (see render_shot.py)."""
import math, random
import bmesh, bpy
from mathutils import Vector
import lib

CUT_X = -1.4
R = 0.5
PROFILE = [(-6.05, 0.06), (-5.85, 0.16), (-5.5, 0.27), (-5.0, 0.38), (-4.5, 0.46), (-4.0, 0.495), (-3.5, R),
           (3.2, R), (3.55, 0.49), (3.85, 0.46), (4.12, 0.41), (4.36, 0.34), (4.56, 0.25), (4.72, 0.15), (4.82, 0.06), (4.85, 0.0)]


def r_at(x):
    for (x0, r0), (x1, r1) in zip(PROFILE, PROFILE[1:]):
        if x <= x1:
            return r0 + (x - x0) / (x1 - x0) * (r1 - r0)
    return 0.0


def hull(name, x0, x1, mats, seg=72):
    """lathe-turned fuselage between x0..x1; faces get paint (top), navy cheatline, bare metal (belly)"""
    xs = [x0] + [x for x, _ in PROFILE if x0 < x < x1] + [x1]
    xs = sorted(set(xs + [x0 + (x1 - x0) * k / 24 for k in range(25)]))
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    rings = []
    for x in xs:
        r = max(r_at(x), 0.001)
        rings.append([bm.verts.new((x, math.cos(a) * r, math.sin(a) * r)) for a in (2 * math.pi * k / seg for k in range(seg))])
    for ra, rb in zip(rings, rings[1:]):
        for k in range(seg):
            f = bm.faces.new((ra[k], ra[(k + 1) % seg], rb[(k + 1) % seg], rb[k]))
            z = (ra[k].co.z + rb[k].co.z) / 2 / max(r_at((ra[k].co.x + rb[k].co.x) / 2), 0.01)
            f.material_index = 0 if z > -0.02 else (1 if z > -0.32 else 2)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for m in mats: o.data.materials.append(m)
    lib.smooth(o)
    sub = o.modifiers.new("solid", "SOLIDIFY"); sub.thickness = 0.02
    return o


def slab(name, outline, thick, mat, z=0.0):
    """flat extruded shape (wing/fin) from an XY outline, beveled"""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    vs = [bm.verts.new((x, y, z)) for x, y in outline]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, thick))
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(mat); lib.smooth(o, bevel=0.02)
    return o


def windows(parent, x0, x1, glass):
    x = x0
    while x < x1:
        for s in (1, -1):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x, s * 0.485, 0.13))
            w = bpy.context.object; w.scale = (0.14, 0.03, 0.16); w.data.materials.append(glass); lib.smooth(w, 0.01)
            w.parent = parent
        x += 0.36


def comet(paint, navy, alu, glass):
    """returns (front_empty, rear_empty) with all parts parented"""
    sc = bpy.context.scene
    front = bpy.data.objects.new("front", None); rear = bpy.data.objects.new("rear", None)
    sc.collection.objects.link(front); sc.collection.objects.link(rear)
    hull("front_hull", CUT_X, 4.85, [paint, navy, alu]).parent = front
    hull("rear_hull", -6.05, CUT_X, [paint, navy, alu]).parent = rear
    windows(front, CUT_X + 0.3, 3.1, glass); windows(rear, -3.6, CUT_X - 0.25, glass)
    # windscreen
    bpy.ops.mesh.primitive_cube_add(size=1, location=(4.05, 0, 0.3)); ws = bpy.context.object
    ws.scale = (0.28, 0.55, 0.05); ws.rotation_euler = (0, 0.55, 0); ws.data.materials.append(glass); lib.smooth(ws, 0.03); ws.parent = front
    # swept wings (20°), engines buried in the roots
    for s in (1, -1):
        w = slab(f"wing{s}", [(1.0, s * 0.42), (-1.0, s * 0.42), (-2.55, s * 4.9), (-1.95, s * 4.9)] if s > 0 else
                 [(1.0, s * 0.42), (-1.95, s * 4.9), (-2.55, s * 4.9), (-1.0, s * 0.42)], 0.07, alu, z=-0.33)
        w.parent = front
        for y in (0.68, 1.2):
            bpy.ops.mesh.primitive_cylinder_add(radius=0.15, depth=0.12, location=(1.03, s * y, -0.27), rotation=(0, math.pi / 2, 0))
            e = bpy.context.object; e.scale = (1, 1, 0.6); e.data.materials.append(lib.material("intake", (0.02, 0.02, 0.025), 0.3, 0.6)); e.parent = front
    fin = slab("fin", [(-4.0, 0.25), (-5.35, 0.25), (-5.9, 1.95), (-5.45, 1.95)], 0.05, paint)
    fin.rotation_euler = (math.pi / 2, 0, 0); fin.location.y = 0.025; fin.parent = rear
    for s in (1, -1):
        st = slab(f"stab{s}", [(-4.7, s * 0.18), (-5.45, s * 0.18), (-5.9, s * 1.75), (-5.55, s * 1.75)] if s > 0 else
                  [(-4.7, s * 0.18), (-5.55, s * 1.75), (-5.9, s * 1.75), (-5.45, s * 0.18)], 0.04, alu, z=0.02)
        st.parent = rear
    return front, rear


def skyBreakup(ctx):
    """'The jet was cruising high above the sea, when suddenly... it tore apart in midair.'"""
    sc = bpy.context.scene
    random.seed(7)
    lib.hdri("kloofendal_48d_partly_cloudy_puresky_4k.hdr", 1.0, rot_z=2.2)
    lib.sun(4.0, rot=(45, 15, 120), angle=2.5)
    lib.ocean(z=-420)  # far below: the plane's shadow blurs away like it would at altitude
    paint = lib.material("paint", (0.86, 0.86, 0.84), 0.0, 0.3, 0.6)
    alu = lib.material("alu", (0.8, 0.82, 0.85), 1.0, 0.24)
    navy = lib.material("navy", (0.015, 0.05, 0.16), 0.1, 0.3, 0.8)
    glass = lib.material("glass", (0.01, 0.015, 0.02), 0.0, 0.04, 1.0)
    front, rear = comet(paint, navy, alu, glass)

    F = ctx.frames
    hit = ctx.cue("tore")
    settle = min(F, hit + 75)
    for o in (front, rear):  # gentle cruise bob before the break
        for f in (1, hit):
            lib.key(o, f, location=Vector((0, 0, 0.06 * math.sin(f / 20))), rotation_euler=(0.03, 0.02, 0))
    lib.key(front, settle, location=Vector((1.8, 0.3, -1.4)), rotation_euler=(0.35, 0.6, 0.1))
    lib.key(rear, settle, location=Vector((-2.6, -0.6, -2.6)), rotation_euler=(-0.7, -1.2, 0.35))

    # break: smoke + fire + debris born at the cut
    cut = Vector((CUT_X, 0, 0))
    # a plume of irregular smoke clouds trailing back from the cut, plus a short fireball
    plume = []
    for j, (off, size, seed) in enumerate([((0, 0, 0), 2.2, 0.0), ((-1.6, 0.4, 0.5), 2.6, 1.3), ((-3.2, -0.2, 1.1), 3.0, 2.1),
                                            ((-0.8, -0.9, -0.4), 1.8, 3.7), ((-4.6, 0.5, 1.6), 3.4, 5.2)]):
        o, n = lib.volume_cloud(f"smoke{j}", cut, 1.0, (0.07, 0.065, 0.06), 5.0, noise_scale=1.4, seed=seed)
        born = hit + 4 * j
        lib.key(o, 1, scale=(0.001,) * 3, location=cut); lib.key(o, born, scale=(0.001,) * 3, location=cut)
        lib.key(o, min(F, born + 45), scale=(size * 0.8,) * 3, location=cut + Vector(off) * 0.6)
        lib.key(o, F, scale=(size,) * 3, location=cut + Vector(off) + Vector((-1.0, 0, 0.5)))
        plume.append(n)
    fire, fn = lib.volume_cloud("fire", cut, 1.0, (1.0, 0.5, 0.2), 6.0, emit=60.0, noise_scale=2.2, seed=9)
    lib.key(fire, 1, scale=(0.001,) * 3); lib.key(fire, hit, scale=(0.001,) * 3)
    lib.key(fire, hit + 10, scale=(1.6,) * 3); lib.key(fire, min(F, hit + 34), scale=(0.001,) * 3)
    for n in plume + [fn]:  # billowing
        n.inputs["W"].default_value = 0; n.inputs["W"].keyframe_insert("default_value", frame=1)
        n.inputs["W"].default_value = 2.5; n.inputs["W"].keyframe_insert("default_value", frame=F)
    for k in range(70):
        bpy.ops.mesh.primitive_plane_add(size=1, location=cut)
        d = bpy.context.object; s = random.uniform(0.05, 0.22); d.scale = (s, s * 0.7, 1)
        d.data.materials.append(alu if k % 2 else paint)
        v = Vector((random.uniform(-3.5, 1.5), random.uniform(-3, 3), random.uniform(-1.2, 2.2)))
        lib.key(d, 1, scale=(0.0001,) * 3); lib.key(d, hit, scale=(0.0001,) * 3, location=cut)
        lib.key(d, hit + 1, scale=(s, s * 0.7, 1))
        for step, tt in ((1, 0.6), (2, 1.4), (3, 2.4)):
            f = min(F, hit + round(tt * 30))
            lib.key(d, f, location=cut + v * tt + Vector((0, 0, -1.6 * tt * tt)),
                    rotation_euler=(random.random() * 9 * tt, random.random() * 9 * tt, random.random() * 9 * tt))

    # camera: slow push-in, shake on the hit
    cam = lib.camera((15, 13, 5.5), (-0.4, 0, -0.6), lens=40, fstop=4)
    target = Vector((-0.4, 0, -0.6))
    lib.key(cam, 1, location=Vector((15, 13, 5.5)))
    lib.key(cam, F, location=Vector((10.5, 9.4, 3.4)))
    rng = random.Random(3)
    for f in range(hit, min(F, hit + 45), 2):
        k = 0.35 * math.exp(-(f - hit) / 18)
        cam.location = cam.location  # placeholder for keyed position at f
        sc.frame_set(f)
        base = cam.location.copy()
        lib.key(cam, f, location=base + Vector((rng.uniform(-k, k), rng.uniform(-k, k), rng.uniform(-k, k) * 0.5)))
    con = cam.constraints.new("TRACK_TO"); tgt = bpy.data.objects.new("cam_target", None)
    sc.collection.objects.link(tgt); tgt.location = target; con.target = tgt
    con.track_axis = "TRACK_NEGATIVE_Z"; con.up_axis = "UP_Y"
    lib.key(tgt, 1, location=target); lib.key(tgt, settle, location=target + Vector((0, 0, -1.2)))
    cam.data.dof.focus_object = tgt
    lib.ease_all()

    try:  # finer volumes in Eevee (the default looked blocky in the speed test)
        sc.eevee.volumetric_tile_size = "2"; sc.eevee.volumetric_samples = 96; sc.eevee.volumetric_end = 150
    except Exception:
        pass
