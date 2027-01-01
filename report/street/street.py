# The street on the report: one front door per finding, rendered with Blender (pip install bpy).
#   python street.py open|shut out.png [width] [samples]
# A door stands open as wide as its finding is severe. Also writes doors.json, where each door is in the picture.
import json, math, random, sys
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

state, out = sys.argv[1], sys.argv[2]
width = int(sys.argv[3]) if len(sys.argv) > 3 else 1440
samples = int(sys.argv[4]) if len(sys.argv) > 4 else 32
# Ratings of the 17 findings, worst first (report/findings.mjs). Degrees each door is open.
RATINGS = ['Critical'] * 2 + ['High'] * 4 + ['Medium'] * 9 + ['Low'] * 2
ANGLE = {'Critical': 88, 'High': 58, 'Medium': 31, 'Low': 13}
PAINT = ['#7a1f24', '#1f4d3f', '#22406b', '#b5812a', '#5b2a4e', '#2b6a70', '#8a3b1c', '#33475a']
ROOM = ['#d8b98a', '#c9a58c', '#b9c0a0', '#dcc39a', '#c8b2a6', '#d1b27c']
COLS, BAY, FLOOR = 9, 2.15, 2.95
rnd = random.Random(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c) + (1,)


def mat(name, color, rough=.6, metal=0., emit=0., coat=0.):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Coat Weight'].default_value = coat
    if emit:
        b.inputs['Emission Color'].default_value = lin(color)
        b.inputs['Emission Strength'].default_value = emit
    return m


def noise_bump(m, scale, strength):
    t = m.node_tree
    n, b = t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeBump')
    n.inputs['Scale'].default_value, b.inputs['Strength'].default_value = scale, strength
    b.inputs['Distance'].default_value = .01
    t.links.new(n.outputs['Fac'], b.inputs['Height'])
    t.links.new(b.outputs['Normal'], t.nodes['Principled BSDF'].inputs['Normal'])
    return m


def box(x0, x1, y0, y1, z0, z1, m, bevel=0., parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.object
    o.scale = (x1 - x0, y1 - y0, z1 - z0)
    bpy.ops.object.transform_apply(location=False, scale=True)
    o.data.materials.append(m)
    if bevel:
        k = o.modifiers.new('b', 'BEVEL'); k.width, k.segments = bevel, 2
    if parent:
        o.parent = parent
    return o


def cyl(x, y, z, r, h, m, axis='Z', parent=None):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=(x, y, z), vertices=24, rotation={'Z': (0, 0, 0), 'X': (0, math.pi / 2, 0), 'Y': (math.pi / 2, 0, 0)}[axis])
    o = bpy.context.object
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    if parent:
        o.parent = parent
    return o


def light(x, y, z, energy, color, size):
    d = bpy.data.lights.new('l', 'AREA'); d.energy, d.color, d.size = energy, lin(color)[:3], size
    o = bpy.data.objects.new('l', d); o.location = (x, y, z)
    S.collection.objects.link(o)
    return o


# Brick, in world metres.
brick = mat('brick', '#6a3a2c', .88)
t = brick.node_tree
geo, mp, br, nz, mix, bump = (t.nodes.new(n) for n in ('ShaderNodeNewGeometry', 'ShaderNodeMapping', 'ShaderNodeTexBrick', 'ShaderNodeTexNoise', 'ShaderNodeMixRGB', 'ShaderNodeBump'))
mp.inputs['Rotation'].default_value = (math.pi / 2, 0, 0)
br.inputs['Color1'].default_value, br.inputs['Color2'].default_value, br.inputs['Mortar'].default_value = lin('#9a5540'), lin('#6e392c'), lin('#6b6058')
br.inputs['Scale'].default_value = 1
br.inputs['Brick Width'].default_value, br.inputs['Row Height'].default_value, br.inputs['Mortar Size'].default_value = .225, .075, .008
nz.inputs['Scale'].default_value = 1.3
mix.blend_type = 'MULTIPLY'; mix.inputs['Fac'].default_value = .55
bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = .5, .006
bump.invert = True
L = t.links.new
L(geo.outputs['Position'], mp.inputs['Vector']); L(mp.outputs['Vector'], br.inputs['Vector']); L(geo.outputs['Position'], nz.inputs['Vector'])
L(br.outputs['Color'], mix.inputs['Color1']); L(nz.outputs['Fac'], mix.inputs['Color2'])
L(mix.outputs['Color'], t.nodes['Principled BSDF'].inputs['Base Color'])
L(br.outputs['Fac'], bump.inputs['Height']); L(bump.outputs['Normal'], t.nodes['Principled BSDF'].inputs['Normal'])

stone = noise_bump(mat('stone', '#8f877b', .8), 60, .25)
slab = noise_bump(mat('slab', '#625d57', .62), 14, .35)
frame = mat('frame', '#d9d2c2', .45)
iron = mat('iron', '#15161a', .4, .7)
brass = mat('brass', '#d9ad55', .42, .6)
glass_dark = mat('glass', '#0d1319', .08, 0, 0, 1)
fan_lit = mat('fanlit', '#ffb45c', .5, 0, 1.25)
pad = mat('pad', '#3a3e44', .35, .6)
mat_red, mat_ok = mat('red', '#ff5a3c', .5, 0, 9), mat('ok', '#7bdca0', .5, 0, 9)
coir = noise_bump(mat('coir', '#6e4f2f', 1), 180, .8)
leaf = noise_bump(mat('leaf', '#2e5a34', .7), 30, .6)
terra = mat('terra', '#a2573a', .8)
skirt = mat('skirt', '#efe8d8', .5)
carpet = noise_bump(mat('carpet', '#7a4a3a', .95), 90, .4)
paints = [mat(f'p{i}', c, .22, 0, 0, .6) for i, c in enumerate(PAINT)]
rooms = [noise_bump(mat(f'r{i}', c, .85), 40, .1) for i, c in enumerate(ROOM)]
W, H, DEEP = .94, 2.08, .16
doors = []


def flat(n):
    col, row = n % COLS, n // COLS
    cx, z = (col - (COLS - 1) / 2) * BAY, (1 - row) * FLOOR
    x0, x1 = cx - W / 2 - .28, cx + W / 2 - .28
    top, fan = z + H, z + H + .36
    b0, b1 = cx - BAY / 2, cx + BAY / 2
    is_open = state == 'open'
    # Wall around the opening.
    box(b0, x0 - .07, 0, .3, z, z + FLOOR - .2, brick)
    box(x1 + .07, b1, 0, .3, z, z + FLOOR - .2, brick)
    box(x0 - .07, x1 + .07, 0, .3, fan + .07, z + FLOOR - .2, brick)
    box(x0 - .16, x1 + .16, -.025, .05, fan + .07, fan + .22, stone, .006)
    # Frame, transom, fanlight, step.
    for a, b in ((x0 - .07, x0), (x1, x1 + .07)):
        box(a, b, .02, .2, z, fan + .07, frame, .006)
    box(x0, x1, .02, .2, fan, fan + .07, frame, .006)
    box(x0, x1, .02, .2, top, top + .06, frame, .006)
    box(x0, x1, .1, .115, top + .06, fan, fan_lit if is_open else glass_dark)
    box(x0 - .1, x1 + .1, -.1, .2, z - .01, z + .035, stone, .008)
    # Hallway behind the door.
    wall, y1 = rooms[n % len(rooms)], 3.0
    hx0, hx1 = x0 - .1, x1 + .5
    box(hx0 - .05, hx0, .3, y1, z, z + 2.6, wall); box(hx1, hx1 + .05, .3, y1, z, z + 2.6, wall)
    box(hx0, hx1, y1, y1 + .05, z, z + 2.6, wall); box(hx0, hx1, .3, y1, z + 2.6, z + 2.65, skirt)
    box(hx0, hx1, .2, y1, z - .05, z, carpet)
    box(hx0, hx0 + .02, .3, y1, z, z + .14, skirt); box(hx0, hx1, y1 - .02, y1, z, z + .14, skirt)
    # A table with a lamp, or a coat rail, and a picture on the end wall.
    if n % 3 != 1:
        tx = x0 + .36
        box(tx - .24, tx + .24, y1 - .4, y1 - .05, z + .72, z + .76, paints[6], .004)
        for lx in (tx - .21, tx + .21):
            box(lx - .02, lx + .02, y1 - .38, y1 - .34, z, z + .72, paints[6])
        cyl(tx, y1 - .2, z + .88, .03, .24, brass)
        cyl(tx, y1 - .2, z + 1.06, .12, .18, mat(f'shade{n}', '#ffdca6', .7, 0, 5))
    else:
        box(x0 + .05, x0 + .75, y1 - .05, y1, z + 1.55, z + 1.63, paints[6])
        for i, c in enumerate((2, 0, 4)):
            box(x0 + .1 + i * .22, x0 + .27 + i * .22, y1 - .16, y1 - .05, z + .75, z + 1.55, paints[c], .05)
    box(x0 + .5, x0 + .86, y1 - .03, y1 - .005, z + 1.35, z + 1.8, frame, .004)
    box(x0 + .54, x0 + .82, y1 - .035, y1 - .03, z + 1.39, z + 1.76, paints[(n + 3) % 8])
    if is_open:
        light(cx - .2, 1.7, z + 2.5, 78, '#ffb765', .5)
    # The leaf, hinged on the left, opening inward.
    hinge = bpy.data.objects.new('h', None); hinge.location = (x0, .1, z); S.collection.objects.link(hinge)
    p = paints[(n * 5 + n // COLS * 3) % 8]
    def part(a, b, y0, y2, c, d, m, bv=.004):
        return box(a, b, y0, y2, c, d, m, bv, hinge)
    part(.004, W - .004, 0, .044, .04, H - .004, p)
    style = n % 4
    lows, highs = ((.16, .42), (.52, .78)), (1.02, 1.86)
    if style == 0:
        for a, b in lows: part(a, b, -.014, .004, .2, .86, p, .012); part(a, b, -.014, .004, *highs, p, .012)
    elif style == 1:
        part(.16, W - .16, -.014, .004, .2, .86, p, .012); part(.2, W - .2, -.012, .004, 1.08, 1.84, fan_lit if is_open else glass_dark)
        part(.16, W - .16, -.016, .002, 1.84, 1.88, p); part(.16, W - .16, -.016, .002, 1.04, 1.08, p)
    elif style == 2:
        for i in range(5): part(.12 + i * .145, .25 + i * .145, -.01, .004, .16, 1.92, p, .006)
    else:
        for a, b in lows: part(a, b, -.014, .004, .2, 1.3, p, .012); part(a, b, -.014, .004, 1.4, 1.86, p, .012)
    part(.33, .61, -.02, 0, .93, .985, brass, .006)
    cyl(W - .08, -.04, 1.03, .026, .05, brass, 'Y', hinge)
    hinge.rotation_euler[2] = math.radians(ANGLE[RATINGS[n]]) if is_open else 0
    # Keypad, number plate, mat, and somebody's pot or umbrella.
    kx = x1 + .22
    box(kx - .055, kx + .055, -.03, 0, z + 1.18, z + 1.38, pad, .006)
    for i in range(12):
        box(kx - .036 + (i % 3) * .028, kx - .018 + (i % 3) * .028, -.036, -.03, z + 1.205 + (i // 3) * .03, z + 1.225 + (i // 3) * .03, frame, .002)
    box(kx - .012, kx + .012, -.036, -.03, z + 1.34, z + 1.352, mat_red if is_open else mat_ok)
    bpy.ops.object.text_add(location=(kx, -.02, z + 1.62), rotation=(math.pi / 2, 0, 0))
    tx = bpy.context.object
    tx.data.body, tx.data.size, tx.data.extrude, tx.data.align_x = str(n + 1), .32, .012, 'CENTER'
    if FONT: tx.data.font = FONT
    tx.data.materials.append(brass)
    box(x0 + .12, x1 - .12, -.62, -.2, z, z + .02, coir, .006)
    k = rnd.randrange(4)
    px = x1 + .62
    if k < 2:
        bpy.ops.mesh.primitive_cone_add(radius1=.1, radius2=.14, depth=.26, location=(px, -.2, z + .13), vertices=32)
        bpy.context.object.data.materials.append(terra); bpy.ops.object.shade_smooth()
        for i in range(9):
            bpy.ops.mesh.primitive_ico_sphere_add(radius=rnd.uniform(.06, .11), subdivisions=2, location=(px + rnd.uniform(-.11, .11), -.2 + rnd.uniform(-.09, .09), z + rnd.uniform(.3, .58)))
            bpy.context.object.data.materials.append(leaf)
    elif k == 2:
        # A folded umbrella against the wall.
        u = bpy.data.objects.new('u', None); u.location = (px, -.2, z); u.rotation_euler = (-.2, .05, 0); S.collection.objects.link(u)
        bpy.ops.mesh.primitive_cone_add(radius1=.012, radius2=.05, depth=.6, location=(0, 0, .36), vertices=10)
        bpy.context.object.data.materials.append(paints[(n + 1) % 8]); bpy.context.object.parent = u
        cyl(0, 0, .42, .008, .84, iron, 'Z', u)
        bpy.ops.mesh.primitive_torus_add(major_radius=.035, minor_radius=.011, location=(.035, 0, .84), rotation=(math.pi / 2, 0, 0))
        bpy.context.object.data.materials.append(paints[3]); bpy.context.object.parent = u
    doors.append(((x0 - .07, 0, z), (x1 + .07, 0, fan + .07)))


try:
    FONT = bpy.data.fonts.load(sys.argv[5]) if len(sys.argv) > 5 else None
except RuntimeError:
    FONT = None
for n in range(len(RATINGS)):
    flat(n)
# The last bay has no flat: a bank of letter boxes, a lamp and a bench against the wall.
cx = (COLS - 1) / 2 * BAY
box(cx - BAY / 2, cx + BAY / 2, 0, .3, 0, FLOOR - .2, brick)
box(cx - .68, cx + .62, -.14, 0, 1.0, 1.92, iron, .012)
for i in range(17):
    a, b = cx - .65 + (i % 6) * .208, 1.64 - (i // 6) * .3
    box(a, a + .196, -.155, -.13, b, b + .25, pad, .006); box(a + .04, a + .156, -.16, -.15, b + .17, b + .19, iron)
    cyl(a + .098, -.16, b + .07, .012, .02, brass, 'Y')
for lx in (cx - .6, cx + .48):
    box(lx, lx + .05, -.5, -.12, 0, .42, iron)
for i in range(3):
    box(cx - .7, cx + .64, -.52 + i * .14, -.4 + i * .14, .42, .46, paints[6], .006)
box(cx - .09, cx + .05, -.2, 0, 2.3, 2.42, iron, .01); cyl(cx - .02, -.16, 2.25, .05, .1, mat('lamp', '#ffdca6', .5, 0, 7))
light(cx - .02, -.3, 2.15, 9, '#ffc27d', .12)
X = COLS * BAY / 2
for s in (-1, 1):
    box(min(s * X, s * (X + 3)), max(s * X, s * (X + 3)), 0, .3, 0, 2 * FLOOR, brick)
box(-X - 3, X + 3, 0, .3, 2 * FLOOR - .2, 2 * FLOOR + .9, brick)
box(-X - 3, X + 3, -1.25, .3, FLOOR - .2, FLOOR, slab, .01)
box(-X - 3, X + 3, -6, .3, -.2, 0, slab)
box(-X - 3, X + 3, -.9, .3, 2 * FLOOR - .2, 2 * FLOOR - .02, slab, .01)
# Railing: a rail, a foot rail and thin posts.
for z in (1.02, .12):
    cyl(0, -1.2, FLOOR + z, .018 if z > 1 else .01, 2 * X + 6, iron, 'X')
for i in range(-10, 11):
    box(i * BAY / 2 - .012, i * BAY / 2 + .012, -1.212, -1.188, FLOOR, FLOOR + 1.02, iron)
cyl(X - .02 - BAY * 0, -.06, FLOOR, .045, 2 * FLOOR, iron)

# Dusk: cool sky, and a weak high lamp from the left.
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = lin('#5b7ba6')
w.node_tree.nodes['Background'].inputs['Strength'].default_value = .62
key = light(-14, -16, 10, 5200, '#a9c2ea', 5)
key.rotation_euler = (Vector((0, 0, 2.5)) - key.location).to_track_quat('-Z', 'Y').to_euler()

cam = bpy.data.cameras.new('c'); c = bpy.data.objects.new('c', cam); S.collection.objects.link(c); S.camera = c
c.location = (0, -46, 4.2); cam.lens = 80
c.rotation_euler = (Vector((0, 0, 2.78)) - c.location).to_track_quat('-Z', 'Y').to_euler()
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = width, round(width / 3), 100
S.render.engine = 'CYCLES'
S.cycles.samples, S.cycles.use_denoising, S.cycles.max_bounces = samples, True, 7
S.cycles.sample_clamp_indirect = 4
S.view_settings.view_transform = 'AgX'
S.view_settings.look = 'AgX - Medium High Contrast'
S.view_settings.exposure = .35
S.render.filepath = out
bpy.context.view_layer.update()
spots = []
for lo, hi in doors:
    a, b = world_to_camera_view(S, c, Vector(lo)), world_to_camera_view(S, c, Vector(hi))
    spots.append([round(v * 100, 2) for v in (a.x, 1 - b.y, b.x, 1 - a.y)])
json.dump(spots, open(out.rsplit('/', 1)[0] + '/doors.json', 'w'))
bpy.ops.render.render(write_still=True)
