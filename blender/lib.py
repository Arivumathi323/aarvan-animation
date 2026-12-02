"""Helpers for Blender hero-shot scripts (run inside Blender via render_shot.py)."""
import math
import bpy
from mathutils import Vector

ROOT = None  # set by render_shot.py (repo root as a pathlib.Path)


def reset(width=1080, height=1920, fps=30):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = width, height, 100
    s.render.fps = fps
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    return s


def hdri(name, strength=1.0, rot_z=0.0):
    """Poly Haven HDRI from public/ph as world light + background."""
    s = bpy.context.scene
    w = bpy.data.worlds.new("world"); s.world = w; w.use_nodes = True
    nt = w.node_tree
    env = nt.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(str(ROOT / "public" / "ph" / name))
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value[2] = rot_z
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
    bg = nt.nodes["Background"]; bg.inputs["Strength"].default_value = strength
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])


def sun(energy=4.0, rot=(40, 20, 30), angle=1.5):
    bpy.ops.object.light_add(type="SUN")
    o = bpy.context.object
    o.data.energy = energy; o.data.angle = math.radians(angle)
    o.rotation_euler = tuple(math.radians(a) for a in rot)
    return o


def material(name, color, metal=0.0, rough=0.4, coat=0.0, emit=None, emit_strength=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1); b.inputs["Emission Strength"].default_value = emit_strength
    return m


def smooth(obj, bevel=0.0, segments=3):
    for p in obj.data.polygons:
        p.use_smooth = True
    if bevel:
        m = obj.modifiers.new("bevel", "BEVEL"); m.width = bevel; m.segments = segments
    return obj


def camera(loc, target, lens=40, fstop=None):
    bpy.ops.object.camera_add(location=loc)
    cam = bpy.context.object; bpy.context.scene.camera = cam
    look(cam, target)
    cam.data.lens = lens
    if fstop:
        cam.data.dof.use_dof = True; cam.data.dof.aperture_fstop = fstop
        cam.data.dof.focus_distance = (Vector(target) - Vector(loc)).length
    return cam


def look(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def key(obj, frame, **props):
    """key location/rotation_euler/scale (or any attribute) at a frame"""
    for k, v in props.items():
        setattr(obj, k, v)
        obj.keyframe_insert(data_path=k, frame=frame)


def ease_all(kind="BEZIER"):
    for a in bpy.data.actions:
        for fc in getattr(a, "fcurves", []):
            for kp in fc.keyframe_points:
                kp.interpolation = kind


def volume_cloud(name, loc, radius, color, density, emit=0.0, noise_scale=2.5, seed=0.0):
    """soft volumetric smoke/fire ball whose density falls off toward the edge (no hard sphere edge)"""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=radius, location=loc)
    o = bpy.context.object
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial"); vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise"); noise.noise_dimensions = "4D"  # set first: the W socket only exists in 4D
    noise.inputs["Scale"].default_value = noise_scale; noise.inputs["Detail"].default_value = 10
    noise.inputs["W"].default_value = seed
    # radial falloff: 1 at the centre -> 0 at the surface
    length = nt.nodes.new("ShaderNodeVectorMath"); length.operation = "LENGTH"
    fall = nt.nodes.new("ShaderNodeMapRange"); fall.inputs["From Min"].default_value = 1.0; fall.inputs["From Max"].default_value = 0.2
    nt.links.new(tc.outputs["Object"], length.inputs[0]); nt.links.new(length.outputs["Value"], fall.inputs["Value"])
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    nt.links.new(noise.outputs["Fac"], mul.inputs[0]); nt.links.new(fall.outputs["Result"], mul.inputs[1])
    pw = nt.nodes.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 2.0
    nt.links.new(mul.outputs[0], pw.inputs[0])
    dens = nt.nodes.new("ShaderNodeMath"); dens.operation = "MULTIPLY"; dens.inputs[1].default_value = density
    nt.links.new(pw.outputs[0], dens.inputs[0]); nt.links.new(dens.outputs[0], vol.inputs["Density"])
    vol.inputs["Color"].default_value = (*color, 1)
    if emit:
        vol.inputs["Emission Color"].default_value = (1.0, 0.42, 0.08, 1)
        em = nt.nodes.new("ShaderNodeMath"); em.operation = "MULTIPLY"; em.inputs[1].default_value = emit
        nt.links.new(pw.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], vol.inputs["Emission Strength"])
    nt.links.new(vol.outputs[0], out.inputs["Volume"])
    o.data.materials.append(m)
    return o, noise


def ocean(z=-70, size=4000, color=(0.01, 0.06, 0.1)):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, z))
    o = bpy.context.object
    m = material("sea", color, 0.0, 0.06); nt = m.node_tree
    bump = nt.nodes.new("ShaderNodeBump"); wav = nt.nodes.new("ShaderNodeTexWave")
    wav.inputs["Scale"].default_value = 400; wav.inputs["Distortion"].default_value = 6
    nt.links.new(wav.outputs["Fac"], bump.inputs["Height"]); bump.inputs["Strength"].default_value = 0.25
    nt.links.new(bump.outputs["Normal"], nt.nodes["Principled BSDF"].inputs["Normal"])
    o.data.materials.append(m)
    return o
