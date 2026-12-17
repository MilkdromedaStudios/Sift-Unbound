"""Mobs and projectiles: behaviour definitions, client entities, geometry, animations, render controllers,
merged emissive textures, loot tables, spawn rules and entity sounds.

Geometry comes from tools/modeldump/models.json, an exact dump of each Java model's createBodyLayer().
Java -> Bedrock: bone pivot = [x, 24 - y, z] (absolute, unrotated); rotations keep their sign (radians -> degrees).
Animations are the Java setupAnim() code rewritten in Molang (trig in degrees, so radian arguments are scaled).
"""
import json
import os
from PIL import Image
from common import BP, RP, NS, BEDROCK, JAVA_ASSETS, JAVA_DATA, nid, write_json, read_json

DEG = 57.29578
MODELS = read_json(os.path.join(BEDROCK, 'tools', 'modeldump', 'models.json'))
ENTITY_FORMAT = '1.26.0'
JAVA_ENTITY_TEX = os.path.join(JAVA_ASSETS, 'textures', 'entity')


# ------------------------------------------------------------------ geometry
def convert_geometry(model, ident, renames=None):
    m = MODELS[model]
    renames = renames or {}
    bones = []
    absolute = {}
    names = {}
    seen = {}
    for idx, p in enumerate(m['parts']):
        name = p['name']
        parent = p['parent']
        if name == 'root' and parent is None:
            absolute[idx] = (0.0, 0.0, 0.0)
            names[idx] = 'root'
            seen['root'] = idx
            bones.append({'name': 'root', 'pivot': [0, 24, 0]})
            continue
        # parts are dumped parent-first; find the parent's index (the latest with that name)
        pidx = seen[parent]
        px, py, pz = absolute[pidx]
        x, y, z, xr, yr, zr = p['pose']
        ax, ay, az = px + x, py + y, pz + z
        absolute[idx] = (ax, ay, az)
        bname = renames.get((parent, name)) or name
        if bname in names.values():
            bname = f'{names[pidx]}_{name}'
        names[idx] = bname
        seen[name] = idx
        b = {'name': bname, 'parent': names[pidx], 'pivot': [r(ax), r(24 - ay), r(az)]}
        if xr or yr or zr:
            b['rotation'] = [r(xr * DEG), r(yr * DEG), r(zr * DEG)]
        cubes = []
        for c in p['cubes']:
            fx, fy, fz = c['from']
            sx, sy, sz = c['size']
            cube = {'origin': [r(ax + fx), r(24 - (ay + fy + sy)), r(az + fz)], 'size': [r(sx), r(sy), r(sz)], 'uv': c['uv']}
            if c['mirror']:
                cube['mirror'] = True
            cubes.append(cube)
        if cubes:
            b['cubes'] = cubes
        bones.append(b)
    return {
        'format_version': '1.12.0',
        'minecraft:geometry': [{
            'description': {'identifier': ident, 'texture_width': m['tw'], 'texture_height': m['th'],
                            'visible_bounds_width': 4, 'visible_bounds_height': 4, 'visible_bounds_offset': [0, 1.5, 0]},
            'bones': bones,
        }],
    }, {names[i]: m['parts'][i]['pose'] for i in names}


def r(v):
    v = round(v, 4)
    return int(v) if v == int(v) else v


# ------------------------------------------------------------------ Molang helpers (Java radians in, degrees out)
def S(x):
    return f'math.sin(({x})*{DEG})'


def C(x):
    return f'math.cos(({x})*{DEG})'


W = 'v.walk'
SPD = 'v.speed'
T = 'v.t'
HY = '(q.target_y_rotation/57.29578)'   # head yaw in radians, like Java's yRot * DEG_TO_RAD
HX = '(q.target_x_rotation/57.29578)'
PRE = [
    'v.walk = q.modified_distance_moved;',
    'v.speed = math.min(q.modified_move_speed, 1.0);',
    'v.t = q.life_time * 20.0;',
    "v.attack = q.property('sift_unbound:attack');",
    "v.special = q.property('sift_unbound:special');",
    "v.extra = q.property('sift_unbound:extra');",
    "v.sing = q.property('sift_unbound:sing');",
    "v.progress = q.property('sift_unbound:progress');",
    "v.flag = q.property('sift_unbound:flag');",
]


def rot(poses, bone, x=None, y=None, z=None):
    """Absolute Java rotations (radian expressions) -> Bedrock additive rotation (degrees)."""
    base = poses[bone]
    out = []
    for expr, b in ((x, base[3]), (y, base[4]), (z, base[5])):
        if expr is None:
            out.append(0)
        else:
            out.append(f'({expr})*{DEG}' + (f' - {r(b * DEG)}' if b else ''))
    return out


def pos(poses, bone, x=None, y=None, z=None):
    """Absolute Java offsets -> Bedrock position deltas (y flipped)."""
    base = poses[bone]
    out = []
    for i, (expr, b) in enumerate(((x, base[0]), (y, base[1]), (z, base[2]))):
        if expr is None:
            out.append(0)
        else:
            d = f'({expr}) - {r(b)}'
            out.append(f'-(({d}))' if i == 1 else d)
    return out


def anim(bones):
    return {k: v for k, v in bones.items() if v}


# ------------------------------------------------------------------ per-mob animations (straight from the Java setupAnim code)
def anim_blub(p):
    hop = f'(math.abs({S(W + "*0.55")})*v.speed2)'
    jig = f'(1.0 + {S(T + "*0.25")}*0.025 + {hop}*0.06)'
    b = {
        'body': {'position': pos(p, 'body', y=f'22.0 - {hop}*2.0'), 'scale': [jig, f'2.0 - {jig}', jig],
                 'rotation': [0, f'q.target_y_rotation*0.3', 0]},
        'left_ear': {'rotation': rot(p, 'left_ear', x=f'-{hop}*0.4', z=f'-0.12 - {S(T + "*0.2")}*0.08 - {hop}*0.3')},
        'right_ear': {'rotation': rot(p, 'right_ear', x=f'-{hop}*0.4', z=f'0.12 + {S(T + "*0.2 + 1.0")}*0.08 + {hop}*0.3')},
        'antenna': {'rotation': rot(p, 'antenna', x='-0.35', z=f'{S(T + "*0.15")}*0.12')},
    }
    for i in range(4):
        phase = '' if i % 2 == 0 else ' + 3.14159'
        b[f'leg{i}'] = {'rotation': rot(p, f'leg{i}', x=f'{C(W + "*1.2" + phase)}*1.1*v.speed2'),
                        'position': pos(p, f'leg{i}', y=f'22.0 - {hop}*1.5')}
    return b, ['v.speed2 = math.min(1.0, q.modified_move_speed*1.8);']


def anim_soul_wisp(p):
    bob = f'({S(T + "*0.12")}*1.2)'
    pulse = f'(1.0 + {S(T + "*0.3")}*0.08)'
    return {
        'core': {'position': pos(p, 'core', y=f'20.0 + {bob}'), 'rotation': rot(p, 'core', y=f'{T}*0.05')},
        'halo': {'position': pos(p, 'halo', y=f'20.0 + {bob}'),
                 'rotation': rot(p, 'halo', x=f'{S(T + "*0.04")}*0.4', y=f'-{T}*0.03'), 'scale': [pulse, pulse, pulse]},
    }, []


def anim_prowler(p):
    a = f'{C(W + "*0.6662")}*1.4*{SPD}'
    b2 = f'{C(W + "*0.6662 + 3.14159")}*1.4*{SPD}'
    tw = f'{S(T + "*0.9")}*0.15'
    return {
        'head': {'rotation': rot(p, 'head', x=HX, y=HY)},
        'leg0': {'rotation': rot(p, 'leg0', x=a)}, 'leg3': {'rotation': rot(p, 'leg3', x=a)},
        'leg1': {'rotation': rot(p, 'leg1', x=b2)}, 'leg2': {'rotation': rot(p, 'leg2', x=b2)},
        'left_tendril': {'rotation': rot(p, 'left_tendril', z=f'-0.35 + {tw}')},
        'right_tendril': {'rotation': rot(p, 'right_tendril', z=f'0.35 - {tw}')},
    }, []


def anim_nuzzle(p):
    g = 'v.progress'
    nod = f'(v.progress > 0.5 ? {S(T + "*0.9")}*0.08 : 0.0)'
    flop = f'({S(W + "*0.6662")}*0.2*{SPD})'
    b = {
        'head': {'rotation': rot(p, 'head', x=f'{HX}*(1 - {g}) + {g}*0.9 + {nod}', y=f'{HY}*(1 - {g})'),
                 'position': pos(p, 'head', y=f'10.0 + {g}*5.0')},
        'left_ear': {'rotation': rot(p, 'left_ear', z=f'0.55 + {flop}')},
        'right_ear': {'rotation': rot(p, 'right_ear', z=f'-0.55 - {flop}')},
    }
    for i in range(4):
        phase = ' + 3.14159' if i in (1, 2) else ''
        b[f'leg{i}'] = {'rotation': rot(p, f'leg{i}', x=f'{C(W + "*0.6662" + phase)}*1.2*{SPD}')}
    return b, []


def anim_slabber(p):
    asleep = 'v.flag'
    b = {
        'shell': {'position': pos(p, 'shell', y=f'{asleep} ? 24.0 : 21.0 + {S(W + "*0.5")}*0.3*{SPD}')},
        'head': {'position': pos(p, 'head', y=f'{asleep} ? 22.5 : 19.5', z=f'{asleep} ? -2.5 : -6.0'),
                 'rotation': rot(p, 'head', x=f'{asleep} ? 0.0 : {HX}', y=f'{asleep} ? 0.0 : {HY}')},
    }
    for i in range(4):
        phase = '' if i % 3 == 0 else ' + 3.14159'
        b[f'leg{i}'] = {'rotation': rot(p, f'leg{i}', z=f'{C(W + "*0.9" + phase)}*0.4*{SPD}')}
    return b, []


def anim_echo_golem(p):
    squish = f'(1.0 + {S(T + "*0.18")}*0.03 + math.abs({S(W + "*0.6")})*0.05*{SPD})'
    swing = f'({C(W + "*0.6662")}*{SPD})'
    return {
        'body': {'scale': [squish, f'2.0 - {squish}', squish]},
        'head': {'position': pos(p, 'head', y=f'8.0 + (1.0 - (2.0 - {squish}))*10.0'),
                 'rotation': rot(p, 'head', x=f'{HX} - v.sing*0.3', y=HY)},
        'left_arm': {'rotation': rot(p, 'left_arm', x=f'{swing} - v.sing*2.6', z='0.08 + v.sing*0.3')},
        'right_arm': {'rotation': rot(p, 'right_arm', x=f'-{swing} - v.sing*2.6', z='-0.08 - v.sing*0.3')},
        'left_leg': {'rotation': rot(p, 'left_leg', x=f'-{swing}*1.2')},
        'right_leg': {'rotation': rot(p, 'right_leg', x=f'{swing}*1.2')},
    }, []


def anim_singer(p):
    sway = f'({S(T + "*0.08")}*0.05)'
    swing = f'({C(W + "*0.5")}*0.8*{SPD})'
    return {
        'head': {'rotation': rot(p, 'head', x=f'{HX} - v.sing*0.45', y=HY)},
        'left_horn': {'rotation': rot(p, 'left_horn', z=f'-0.6 + {sway} - v.sing*0.15')},
        'right_horn': {'rotation': rot(p, 'right_horn', z=f'0.6 - {sway} + v.sing*0.15')},
        'left_arm': {'rotation': rot(p, 'left_arm', x=f'{swing} - v.sing*0.9', z=f'0.05 + {sway} + v.sing*1.1')},
        'right_arm': {'rotation': rot(p, 'right_arm', x=f'-{swing} - v.sing*0.9', z=f'-0.05 - {sway} - v.sing*1.1')},
        'left_leg': {'rotation': rot(p, 'left_leg', x=f'-{swing}')},
        'right_leg': {'rotation': rot(p, 'right_leg', x=swing)},
    }, []


def anim_monarch(p):
    stride = f'({C(W + "*0.45")}*{SPD})'
    sway = f'({S(T + "*0.06")}*0.06)'
    return {
        'left_leg': {'rotation': rot(p, 'left_leg', x=f'{stride}*0.9')},
        'right_leg': {'rotation': rot(p, 'right_leg', x=f'-{stride}*0.9')},
        'left_arm': {'rotation': rot(p, 'left_arm', x=f'-{stride}*0.5 + {sway} - v.special*2.4', z='0.08 + v.special*0.6')},
        'right_arm': {'rotation': rot(p, 'right_arm', x=f'{stride}*0.5 - {sway} - v.special*2.4 - v.attack*1.8',
                                      z='-0.08 - v.special*0.6')},
        'body': {'rotation': rot(p, 'body', x='0.08 + v.attack*0.35', y='v.extra*6.28318')},
        'head': {'rotation': rot(p, 'head', x=f'{HX} - v.special*0.5', y=HY)},
        'mantle': {'rotation': rot(p, 'mantle', x=f'0.12 + {SPD}*0.3 + v.attack*0.5 + {S(T + "*0.1")}*0.03')},
    }, []


def anim_seedling(p):
    chatter = f'(math.abs({S(T + "*0.5")})*0.08 + math.abs({S(W + "*0.9")})*0.25*{SPD})'
    b = {
        'jaw': {'rotation': rot(p, 'jaw', x=f'{chatter} + v.attack*0.95')},
        'body': {'rotation': rot(p, 'body', x='-v.attack*0.25')},
        'left_leaf': {'rotation': rot(p, 'left_leaf', z=f'-0.45 - {S(T + "*0.12")}*0.12 - {SPD}*0.3')},
        'right_leaf': {'rotation': rot(p, 'right_leaf', z=f'0.45 + {S(T + "*0.12 + 1.0")}*0.12 + {SPD}*0.3')},
    }
    for i in range(4):
        phase = '' if i in (0, 3) else ' + 3.14159'
        b[f'leg{i}'] = {'rotation': rot(p, f'leg{i}', x=f'{C(W + "*1.4" + phase)}*1.3*{SPD}')}
    return b, []


def anim_nester(p):
    b = {
        'body': {'rotation': rot(p, 'body', x=f'{S(W + "*0.75")}*0.08*{SPD}')},
        'neck': {'rotation': rot(p, 'neck', x=f'-0.3 + {S(W + "*0.75")}*0.12*{SPD} + v.attack*0.7', y=f'{HY}*0.6')},
        'head': {'rotation': rot(p, 'head', x=f'0.3 + {HX}*0.5')},
        'jaw': {'rotation': rot(p, 'jaw', x='0.05 + v.attack*0.8')},
    }
    for i in range(4):
        phase = (0.0 if i < 2 else 3.14159) + (i % 2) * 0.35
        b[f'leg{i}'] = {'rotation': rot(p, f'leg{i}', x=f'{C(W + f"*0.75 + {phase}")}*1.1*{SPD}')}
    return b, []


def anim_pollinator(p):
    hop = f'(math.max(0.0, {S(W + "*0.8")})*{SPD})'
    puff = f'(1.0 + v.special*0.9 + {S(T + "*0.15")}*0.04)'
    return {
        'body': {'position': pos(p, 'body', y=f'22.0 - {hop}*3.0')},
        'head': {'position': pos(p, 'head', y=f'18.5 - {hop}*3.0'),
                 'rotation': rot(p, 'head', x=f'{HX}*0.4 - v.special*0.25', y=f'{HY}*0.4')},
        'left_hind_leg': {'rotation': rot(p, 'left_hind_leg', x=f'-{hop}*1.2')},
        'right_hind_leg': {'rotation': rot(p, 'right_hind_leg', x=f'-{hop}*1.2')},
        'left_front_leg': {'rotation': rot(p, 'left_front_leg', x=f'{hop}*0.8')},
        'right_front_leg': {'rotation': rot(p, 'right_front_leg', x=f'{hop}*0.8')},
        'throat': {'scale': [puff, puff, puff]},
        'tongue': {'scale': [1, 1, f'{S("v.attack*3.14159")}*1.0 + 0.01']},
    }, []


def anim_sentinel(p):
    swing = f'({C(W + "*0.6662")}*{SPD})'
    shake = f'(v.special > 0.0 ? {S(T + "*2.2")}*0.55*v.special : 0.0)'
    return {
        'left_leg': {'rotation': rot(p, 'left_leg', x=f'{swing}*1.1')},
        'right_leg': {'rotation': rot(p, 'right_leg', x=f'-{swing}*1.1')},
        'left_arm': {'rotation': rot(p, 'left_arm', x=f'-{swing}*0.8 - v.special*1.4', z='0.05')},
        'right_arm': {'rotation': rot(p, 'right_arm', x=f'{swing}*0.8 - v.special*1.4', z='-0.05')},
        'head': {'rotation': rot(p, 'head', x=HX, y=f'{HY} + {shake}')},
        'crest': {'scale': [1, '1.0 + v.special*0.3', '1.0 + v.special*0.35']},
    }, []


def anim_sprout(p):
    pulse = f'(1.0 + v.special*0.12*{S(T + "*0.8")})'
    b = {'mantle': {'position': pos(p, 'mantle', y=f'4.0 + {S(T + "*0.09")}*1.0'),
                    'rotation': rot(p, 'mantle', y=f'v.extra*{T}*0.35'), 'scale': [pulse, 1, pulse]}}
    for i in range(6):
        a = i * 6.28318 / 6
        wave = f'{S(T + f"*0.15 + {i * 1.1}")}'
        spread = f'(0.12 + {SPD}*0.25 + v.extra*0.9)'
        ux = f'{round(__import__("math").sin(a), 5)}*{spread} + {wave}*0.12'
        uz = f'-{round(__import__("math").cos(a), 5)}*{spread} + {C(T + f"*0.13 + {i}")}*0.1'
        lx = f'{wave}*0.25'
        if i == 0:
            ux += ' - v.attack*2.2'
            lx += ' - v.attack*0.6'
        retract = '(1.0 - v.special*0.4)'
        b[f'tendril{i}'] = {'rotation': rot(p, f'tendril{i}', x=ux, z=uz), 'scale': [1, retract, 1]}
        b[f'tendril{i}_tip'] = {'rotation': rot(p, f'tendril{i}_tip', x=lx), 'scale': [1, retract, 1]}
    return b, []


def anim_scavenger(p):
    swing = f'({C(W + "*0.6662")}*{SPD})'
    sway = f'({S(T + "*0.08")}*0.05)'
    return {
        'left_leg': {'rotation': rot(p, 'left_leg', x=swing)},
        'right_leg': {'rotation': rot(p, 'right_leg', x=f'-{swing}')},
        'left_arm': {'rotation': rot(p, 'left_arm', x=f'-{swing}*0.6 + {sway} - v.attack*1.5', z='0.1 + v.attack*0.25')},
        'right_arm': {'rotation': rot(p, 'right_arm', x=f'{swing}*0.6 - {sway} - v.attack*1.5', z='-0.1 - v.attack*0.25')},
        'cage': {'rotation': rot(p, 'cage', x='0.22 - v.special*0.35')},
        'head': {'rotation': rot(p, 'head', x=f'{HX} - v.special*0.3', y=HY)},
    }, []


# ------------------------------------------------------------------ textures: merge glow layers into emissive-alpha textures
def used_uv_mask(model):
    """Texels covered by any cube face (box UV), so transparency outside them can be ignored."""
    m = MODELS[model]
    mask = set()
    for p in m['parts']:
        for c in p['cubes']:
            u, v = c['uv']
            sx, sy, sz = [int(round(s)) for s in c['size']]
            rects = [(u + sz, v, sx, sz), (u + sz + sx, v, sx, sz),  # top, bottom
                     (u, v + sz, sz, sy), (u + sz, v + sz, sx, sy), (u + sz + sx, v + sz, sz, sy), (u + 2 * sz + sx, v + sz, sx, sy)]
            for x0, y0, w, h in rects:
                for x in range(x0, x0 + w):
                    for y in range(y0, y0 + h):
                        mask.add((x, y))
    return mask


GLOW_ALPHA = 64  # entity_emissive_alpha: alpha 0 is cut out, partial alpha glows (less alpha, more glow), 255 is plain


def merge_emissive(base, glow, dst, model, full=False):
    """Emissive-alpha texture: glowing texels get a low alpha, cut-outs stay fully transparent, the rest opaque."""
    im = Image.open(base).convert('RGBA')
    px = im.load()
    w, h = im.size
    if glow:
        g = Image.open(glow).convert('RGBA').load()
    for x in range(w):
        for y in range(h):
            rr, gg, bb, aa = px[x, y]
            if full:
                px[x, y] = (rr, gg, bb, GLOW_ALPHA if aa > 0 else 0)
                continue
            if glow:
                gr, ggg, gb, ga = g[x, y]
                if ga > 0:
                    # Java draws the eyes layer additively over the base
                    px[x, y] = (max(rr, gr), max(gg, ggg), max(bb, gb), GLOW_ALPHA)
                    continue
            px[x, y] = (rr, gg, bb, 255 if aa > 0 else 0)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    im.save(dst)
    return 0


def plain_copy(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    Image.open(src).convert('RGBA').save(dst)


# ------------------------------------------------------------------ mob table
MOBS = {
    'blub': dict(model='Blub', anim=anim_blub, w=0.55, h=0.55, hp=6, speed=0.22, family=['blub', 'sift', 'animal'],
                 kind='creature', breed='blub_food', bucket=True, invulnerable=True, shadow=0.3, egg=('#5fd3c8', '#2f7fa0')),
    'soul_wisp': dict(model='SoulWisp', anim=anim_soul_wisp, w=0.4, h=0.4, hp=4, speed=0.4, family=['soul_wisp', 'sift', 'ambient'],
                      kind='ambient', flying=True, shadow=0.0, fire_immune=True),
    'sculk_prowler': dict(model='SculkProwler', anim=anim_prowler, w=0.9, h=0.9, hp=30, damage=5, speed=0.28, armor=2,
                          follow=24, family=['sculk_prowler', 'sculker', 'sift', 'monster', 'mob'], kind='monster', shadow=0.6,
                          hunts_sifters=True),
    'nuzzle': dict(model='Nuzzle', anim=anim_nuzzle, w=0.9, h=1.2, hp=10, speed=0.23, family=['nuzzle', 'sift', 'animal'],
                   kind='creature', breed='nuzzle_food', shadow=0.6),
    'slabber': dict(model='Slabber', anim=anim_slabber, w=1.0, h=0.6, hp=20, speed=0.14, armor=6, kb=0.6,
                    family=['slabber', 'sift', 'animal'], kind='creature', breed='slabber_food', shadow=0.7),
    'echo_golem': dict(model='EchoGolem', anim=anim_echo_golem, w=0.9, h=1.5, hp=40, speed=0.22, kb=0.4,
                       family=['echo_golem', 'sift', 'golem'], kind='creature', shadow=0.6),
    'singer': dict(model='Singer', anim=anim_singer, w=1.0, h=2.8, hp=200, speed=0.18, kb=1.0, family=['singer', 'sift'],
                   kind='misc', invulnerable=True, shadow=0.9, fire_immune=True, persistent=True),
    'seedling': dict(model='Seedling', anim=anim_seedling, w=0.5, h=0.8, hp=12, damage=3, speed=0.33, follow=20,
                     family=['seedling', 'sifter', 'sift', 'monster', 'mob'], kind='monster', sifter=True, leap=0.35, shadow=0.35),
    'nester': dict(model='Nester', anim=anim_nester, w=0.8, h=2.3, hp=26, damage=6, speed=0.3, follow=24, step=1.0,
                   family=['nester', 'sifter', 'sift', 'monster', 'mob'], kind='monster', sifter=True, leap=0.45, melee_speed=1.35,
                   shadow=0.6),
    'pollinator': dict(model='Pollinator', anim=anim_pollinator, w=0.9, h=0.9, hp=18, damage=3, speed=0.24, follow=24,
                       family=['pollinator', 'sifter', 'sift', 'monster', 'mob'], kind='monster', sifter=True,
                       ranged=('pollen_glob', 50, 70, 13.0), shadow=0.55),
    'sentinel': dict(model='Sentinel', anim=anim_sentinel, w=0.7, h=1.9, hp=18, damage=2, speed=0.25, follow=28,
                     family=['sentinel', 'sifter', 'sift', 'monster', 'mob'], kind='monster', sifter=True,
                     ranged=('sentinel_quill', 70, 90, 16.0), shadow=0.5),
    'sprout': dict(model='Sprout', anim=anim_sprout, w=0.8, h=1.8, hp=16, damage=3, speed=0.24, follow=24,
                   family=['sprout', 'sifter', 'sift', 'monster', 'mob'], kind='monster', sifter=True, shadow=0.45),
    'harmonizer': dict(model='Sprout', anim=anim_sprout, geo='sprout', w=1.8, h=3.6, hp=150, damage=8, speed=0.22, armor=6, kb=1.0,
                       follow=32, family=['harmonizer', 'sifter', 'sift', 'monster', 'mob', 'boss'], kind='monster', sifter=True,
                       melee_speed=0.9, scale=2.0, shadow=1.2, boss=('purple', 'sift_unbound.boss.harmonizer'), persistent=True),
    'scavenger': dict(model='Scavenger', anim=anim_scavenger, w=0.9, h=2.2, hp=24, damage=3, speed=0.27, armor=2, follow=28,
                      family=['scavenger', 'sculker', 'sift', 'monster', 'mob'], kind='monster', hunts_sifters=True,
                      ranged=('soul_bolt', 60, 80, 14.0), shadow=0.6),
    'monarch': dict(model='Monarch', anim=anim_monarch, w=1.4, h=3.6, hp=300, damage=9, speed=0.23, armor=10, kb=1.0, follow=40,
                    step=1.5, family=['monarch', 'sculker', 'sift', 'monster', 'mob', 'boss'], kind='monster', scale=1.15,
                    shadow=1.0, fire_immune=True, boss=('yellow', None), persistent=True, hunts_sifters=True),
    'monarch_echo': dict(model='Monarch', anim=anim_monarch, geo='monarch', w=1.4, h=3.6, hp=60, damage=9, speed=0.26, armor=4,
                         kb=1.0, follow=40, family=['monarch_echo', 'sculker', 'sift', 'monster', 'mob'], kind='monster',
                         scale=1.15, shadow=0.0, fire_immune=True, hunts_sifters=True, no_egg=True),
}
SPROUT_RENAMES = {(f'tendril{i}', 'tip'): f'tendril{i}_tip' for i in range(6)}
MONARCH_RENAMES = {(arm, f'claw{i}'): f'{arm}_claw{i}' for arm in ('left_arm', 'right_arm') for i in range(3)}

# java ids of the item tags used as food
FOOD = {
    'blub_food': ['sift_unbound:lullaby_bloom', 'sift_unbound:teal_sprouts'],
    'nuzzle_food': ['sift_unbound:short_sift_grass', 'sift_unbound:tall_sift_grass'],
    'slabber_food': ['sift_unbound:teal_sprouts'],
}
SIFT_IMMUNE = ['blub', 'soul_wisp', 'sculk_prowler', 'nuzzle', 'slabber', 'echo_golem', 'singer', 'seedling', 'nester',
               'pollinator', 'sentinel', 'sprout', 'harmonizer', 'scavenger', 'monarch', 'monarch_echo']

PROPS = {
    'sift_unbound:attack': {'type': 'float', 'range': [0.0, 1.0], 'default': 0.0, 'client_sync': True},
    'sift_unbound:special': {'type': 'float', 'range': [0.0, 1.0], 'default': 0.0, 'client_sync': True},
    'sift_unbound:extra': {'type': 'float', 'range': [0.0, 1.0], 'default': 0.0, 'client_sync': True},
    'sift_unbound:sing': {'type': 'float', 'range': [0.0, 1.0], 'default': 0.0, 'client_sync': True},
    'sift_unbound:progress': {'type': 'float', 'range': [0.0, 1.0], 'default': 0.0, 'client_sync': True},
    'sift_unbound:flag': {'type': 'bool', 'default': False, 'client_sync': True},
    'sift_unbound:enraged': {'type': 'bool', 'default': False, 'client_sync': True},
    'sift_unbound:variant': {'type': 'int', 'range': [0, 2], 'default': 0, 'client_sync': True},
}


# ------------------------------------------------------------------ behaviour pack entity
def behaviour(mid, m):
    comps = {
        'minecraft:type_family': {'family': m['family']},
        'minecraft:health': {'value': m['hp'], 'max': m['hp']},
        'minecraft:collision_box': {'width': m['w'], 'height': m['h']},
        'minecraft:physics': {},
        'minecraft:pushable': {'is_pushable': mid not in ('singer',), 'is_pushable_by_piston': True},
        'minecraft:nameable': {},
        'minecraft:jump.static': {},
        'minecraft:can_climb': {} if False else None,
        'minecraft:breathable': {'total_supply': 15, 'suffocate_time': 0},
        'minecraft:loot': {'table': f'loot_tables/{NS}/entities/{mid}.json'},
        'minecraft:conditional_bandwidth_optimization': {},
        'minecraft:damage_sensor': {'triggers': [{'cause': 'fall', 'deals_damage': 'no'}]} if m.get('flying') else None,
    }
    comps = {k: v for k, v in comps.items() if v is not None}
    if m.get('scale'):
        comps['minecraft:scale'] = {'value': m['scale']}
    if m.get('armor'):
        # Bedrock has no armour attribute for mobs: damage is reduced by the script (same formula as Java)
        pass
    if m.get('kb'):
        comps['minecraft:knockback_resistance'] = {'value': m['kb']}
    if m.get('step'):
        comps['minecraft:variable_max_auto_step'] = {'base_value': m['step'] + 0.0625, 'jump_prevented_value': m['step'] + 0.0625}
    if m.get('fire_immune'):
        comps['minecraft:fire_immune'] = {}
    if m.get('invulnerable'):
        # only the void and /kill can hurt it
        comps['minecraft:damage_sensor'] = {'triggers': [{'cause': 'void', 'deals_damage': 'yes'}, {'cause': 'override', 'deals_damage': 'yes'},
                                                         {'cause': 'all', 'deals_damage': 'no'}]}
    if m.get('boss'):
        color, name = m['boss']
        comps['minecraft:boss'] = {'should_darken_sky': False, 'hud_range': 64, 'name': name or ''}
        if not name:
            del comps['minecraft:boss']['name']
    if m.get('persistent'):
        comps['minecraft:persistent'] = {}

    goals = {'minecraft:behavior.float': {'priority': 0}}
    if m.get('flying'):
        comps['minecraft:movement'] = {'value': m['speed']}
        comps['minecraft:flying_speed'] = {'value': m['speed']}
        comps['minecraft:navigation.hover'] = {'can_path_over_water': True, 'can_sink': False, 'can_pass_doors': False,
                                               'can_path_from_air': True, 'avoid_water': True, 'avoid_damage_blocks': True}
        comps['minecraft:movement.hover'] = {}
        comps['minecraft:can_fly'] = {}
        comps['minecraft:physics'] = {'has_gravity': False}
        goals['minecraft:behavior.random_hover'] = {'priority': 6, 'xz_dist': 8, 'y_dist': 4, 'y_offset': -1, 'interval': 1,
                                                    'hover_height': [1, 4]}
        del goals['minecraft:behavior.float']
    else:
        comps['minecraft:movement'] = {'value': m['speed']}
        comps['minecraft:movement.basic'] = {}
        comps['minecraft:navigation.walk'] = {'can_path_over_water': True, 'avoid_water': True, 'avoid_damage_blocks': True,
                                              'can_open_doors': False, 'can_pass_doors': True}
        goals['minecraft:behavior.random_stroll'] = {'priority': 6, 'speed_multiplier': 0.8}
        goals['minecraft:behavior.look_at_player'] = {'priority': 7, 'look_distance': 8.0, 'probability': 0.02}
        goals['minecraft:behavior.random_look_around'] = {'priority': 8}

    if m['kind'] == 'creature':
        goals['minecraft:behavior.panic'] = {'priority': 1, 'speed_multiplier': 1.4}
    if m.get('breed'):
        food = FOOD[m['breed']]
        comps['minecraft:healable'] = {'items': [{'item': f, 'heal_amount': 2} for f in food]}
        goals['minecraft:behavior.breed'] = {'priority': 2, 'speed_multiplier': 1.0}
        goals['minecraft:behavior.tempt'] = {'priority': 3, 'speed_multiplier': 1.1, 'items': food}
        goals['minecraft:behavior.follow_parent'] = {'priority': 4, 'speed_multiplier': 1.1}
    if m['kind'] == 'monster' or m.get('damage'):
        comps['minecraft:attack'] = {'damage': m.get('damage', 2)}
        comps['minecraft:follow_range'] = {'value': m.get('follow', 16), 'max': m.get('follow', 16)}
        goals['minecraft:behavior.hurt_by_target'] = {'priority': 1, 'alert_same_type': bool(m.get('sifter'))}
        targets = [{'filters': {'test': 'is_family', 'subject': 'other', 'value': 'player'}, 'max_dist': m.get('follow', 16)}]
        if m.get('sifter'):
            # alertBand / enrageAround: the script tags the culprit and the whole band hunts it without needing to see it
            targets.insert(0, {'filters': {'all_of': [{'test': 'is_family', 'subject': 'other', 'value': 'player'},
                                                      {'test': 'has_tag', 'subject': 'other', 'value': f'{NS}:provoked'}]},
                               'max_dist': m.get('follow', 16), 'must_see': False})
        if m.get('hunts_sifters'):
            targets.append({'filters': {'test': 'is_family', 'subject': 'other', 'value': 'sifter'}, 'max_dist': m.get('follow', 16)})
        goals['minecraft:behavior.nearest_attackable_target'] = {'priority': 2, 'must_see': True, 'reselect_targets': True,
                                                                 'entity_types': targets}
        if m.get('ranged'):
            proj, lo, hi, dist = m['ranged']
            comps['minecraft:shooter'] = {'def': nid(proj)}
            goals['minecraft:behavior.ranged_attack'] = {'priority': 3, 'speed_multiplier': 1.0,
                                                         'attack_interval_min': lo / 20, 'attack_interval_max': hi / 20,
                                                         'attack_radius': dist}
        else:
            goals['minecraft:behavior.melee_attack'] = {'priority': 3, 'speed_multiplier': m.get('melee_speed', 1.2),
                                                        'track_target': True}
        if m.get('leap'):
            goals['minecraft:behavior.leap_at_target'] = {'priority': 2, 'yd': m['leap'], 'must_be_on_ground': True}
        if m['kind'] == 'monster' and not m.get('persistent'):
            comps['minecraft:despawn'] = {'despawn_from_distance': {}}
        comps['minecraft:experience_reward'] = {'on_death': 'q.last_hit_by_player ? 5 : 0'}
    elif m['kind'] in ('creature',):
        comps['minecraft:experience_reward'] = {'on_bred': 'math.random_integer(1, 7)', 'on_death': 'q.last_hit_by_player ? math.random_integer(1, 3) : 0'}
    if mid == 'singer':
        comps['minecraft:home'] = {'restriction_radius': 8, 'restriction_type': 'random_movement'}
        goals['minecraft:behavior.move_towards_home_restriction'] = {'priority': 2, 'speed_multiplier': 0.7}
        goals['minecraft:behavior.look_at_player']['look_distance'] = 12.0
        goals['minecraft:behavior.random_stroll']['speed_multiplier'] = 0.5
    if mid == 'echo_golem':
        goals['minecraft:behavior.look_at_entity'] = {'priority': 7, 'look_distance': 6.0, 'filters': {'test': 'is_family', 'subject': 'other', 'value': 'blub'}}
    if mid == 'monarch':
        goals['minecraft:behavior.look_at_player']['look_distance'] = 16.0

    comps.update(goals)

    # right-click interactions the script handles (Bedrock only lets a player interact when the entity offers one)
    INTERACT = {
        'echo_golem': ('minecraft:echo_shard', 'action.interact.sift_unbound.hum'),
        'singer': (None, 'action.interact.sift_unbound.listen'),
        'nuzzle': ('minecraft:shears', 'action.interact.shear'),
        'blub': (nid('soul_water_bucket'), 'action.interact.sift_unbound.bucket'),
    }
    if mid in INTERACT:
        item, text = INTERACT[mid]
        flt = [{'test': 'is_family', 'subject': 'other', 'value': 'player'}]
        if item:
            flt.append({'test': 'has_equipment', 'domain': 'hand', 'subject': 'other', 'value': item})
        comps['minecraft:interact'] = {'interactions': [{'on_interact': {'filters': {'all_of': flt}}, 'interact_text': text, 'swing': True}]}

    groups = {}
    events = {}
    if m.get('breed'):
        groups[f'{NS}:baby'] = {'minecraft:is_baby': {}, 'minecraft:scale': {'value': 0.55 if mid == 'blub' else 0.5},
                                'minecraft:ageable': {'duration': 1200, 'feed_items': FOOD[m['breed']],
                                                      'grow_up': {'event': f'{NS}:grow_up', 'target': 'self'}}}
        groups[f'{NS}:adult'] = {'minecraft:breedable': {
            'require_tame': False, 'breed_items': [{'item': f} for f in FOOD[m['breed']]],
            'breeds_with': {nid(mid): {'event': 'minecraft:entity_born', 'target': 'baby'}}}}
        events['minecraft:entity_born'] = {'add': {'component_groups': [f'{NS}:baby']}}
        events['minecraft:entity_spawned'] = {'randomize': [
            {'weight': 95, 'add': {'component_groups': [f'{NS}:adult']}},
            {'weight': 5, 'add': {'component_groups': [f'{NS}:baby']}}]}
        events[f'{NS}:grow_up'] = {'remove': {'component_groups': [f'{NS}:baby']}, 'add': {'component_groups': [f'{NS}:adult']}}
        # a blub let out of its bucket keeps its age
        events[f'{NS}:make_baby'] = {'remove': {'component_groups': [f'{NS}:adult']}, 'add': {'component_groups': [f'{NS}:baby']}}
    if m.get('sifter'):
        # enraged for good: faster, stronger and tougher (the script sets the property, heals and plays the effects)
        groups[f'{NS}:enraged'] = {
            'minecraft:movement': {'value': round(m['speed'] * 1.3, 4)},
            'minecraft:attack': {'damage': round(m.get('damage', 2) * 1.5, 2)},
            'minecraft:health': {'value': m['hp'] * 1.5, 'max': m['hp'] * 1.5},
        }
        events[f'{NS}:enrage'] = {'add': {'component_groups': [f'{NS}:enraged']},
                                  'set_property': {f'{NS}:enraged': True}}
    if mid == 'nuzzle':
        groups[f'{NS}:sheared'] = {}
        events[f'{NS}:shear'] = {'set_property': {f'{NS}:flag': True}}
        events[f'{NS}:regrow'] = {'set_property': {f'{NS}:flag': False}}
    if mid == 'blub':
        events['minecraft:entity_spawned'] = {'sequence': [
            {'randomize': [{'weight': 95, 'add': {'component_groups': [f'{NS}:adult']}},
                           {'weight': 5, 'add': {'component_groups': [f'{NS}:baby']}}]}]}
    # BathingGoal / RechargeGoal: walk to an ichor pool (the script counts the soak and the charge)
    seek = lambda prio, rng, chance: {'priority': prio, 'search_range': rng, 'search_height': 4, 'tick_interval': 20,
                                      'start_chance': chance, 'goal_radius': 0.8, 'speed_multiplier': 0.9, 'stay_duration': 12.0,
                                      'target_selection_method': 'nearest', 'target_blocks': [nid('soul_water')]}
    if mid == 'blub':
        groups[f'{NS}:adult']['minecraft:behavior.move_to_block'] = seek(5, 10, 0.25)
    if mid == 'echo_golem':
        groups[f'{NS}:recharging'] = {'minecraft:behavior.move_to_block': seek(2, 16, 1.0)}
        events[f'{NS}:seek_ichor'] = {'add': {'component_groups': [f'{NS}:recharging']}}
        events[f'{NS}:charged'] = {'remove': {'component_groups': [f'{NS}:recharging']}}
    # the script asks for these to switch AI on and off (Slabber's sleep during the Endure tide, golem recharge)
    if mid in ('slabber', 'echo_golem'):
        groups[f'{NS}:still'] = {'minecraft:movement': {'value': 0.0}}
        events[f'{NS}:stop'] = {'add': {'component_groups': [f'{NS}:still']}}
        events[f'{NS}:go'] = {'remove': {'component_groups': [f'{NS}:still']}}

    desc = {'identifier': nid(mid), 'is_spawnable': not m.get('no_egg'), 'is_summonable': True,
            'properties': PROPS}
    ent = {'format_version': ENTITY_FORMAT, 'minecraft:entity': {'description': desc, 'components': comps}}
    if groups:
        ent['minecraft:entity']['component_groups'] = groups
    if events:
        ent['minecraft:entity']['events'] = events
    return ent


# ------------------------------------------------------------------ projectiles
PROJECTILES = {
    # id: (size, gravity, power, item texture, damage, uncertainty)
    'soul_bolt': (0.4, 0.0, 0.8, 'soul_bolt', 3, 0),
    'sentinel_quill': (0.25, 0.0, 1.4, 'sentinel_quill', 3, 2),
    'pollen_glob': (0.35, 0.05, 1.0, 'pollen_glob', 2, 4),
    'monarch_feather': (0.3, 0.0, 1.2, 'monarch_feather', 4, 0),
}


def projectile(pid, spec):
    size, gravity, power, _, damage, unc = spec
    comps = {
        'minecraft:collision_box': {'width': size, 'height': size},
        'minecraft:projectile': {
            'on_hit': {'impact_damage': {'damage': damage, 'knockback': True, 'destroy_on_hit': pid != 'pollen_glob'},
                       'stick_in_ground': {} if pid == 'pollen_glob' else None,
                       'remove_on_hit': {} if pid != 'pollen_glob' else None},
            'power': power, 'gravity': gravity, 'uncertainty_base': unc, 'uncertainty_multiplier': 0,
            'anchor': 1, 'offset': [0, -0.1, 0], 'inertia': 1.0, 'liquid_inertia': 1.0, 'reflect_on_hurt': False,
        },
        'minecraft:physics': {},
        'minecraft:pushable': {'is_pushable': False, 'is_pushable_by_piston': True},
        'minecraft:conditional_bandwidth_optimization': {'default_values': {'max_optimized_distance': 80.0, 'max_dropped_ticks': 7,
                                                                            'use_motion_prediction_hints': True}},
    }
    hit = comps['minecraft:projectile']['on_hit']
    comps['minecraft:projectile']['on_hit'] = {k: v for k, v in hit.items() if v is not None}
    return {'format_version': ENTITY_FORMAT, 'minecraft:entity': {
        'description': {'identifier': nid(pid), 'is_spawnable': False, 'is_summonable': True},
        'components': comps}}


def projectile_client(pid, spec):
    return {'format_version': '1.10.0', 'minecraft:client_entity': {'description': {
        'identifier': nid(pid),
        'materials': {'default': 'entity_emissive_alpha' if pid in ('soul_bolt', 'monarch_feather') else 'entity_alphatest'},
        'textures': {'default': f'textures/items/{NS}/{spec[3]}'},
        'geometry': {'default': 'geometry.item_sprite'},
        'render_controllers': ['controller.render.item_sprite'],
        'animations': {'flying': 'animation.actor.billboard'},
        'scripts': {'animate': ['flying']},
    }}}


# ------------------------------------------------------------------ loot conversion
def convert_loot(java):
    pools = []
    for jp in java.get('pools', []):
        rolls = jp.get('rolls', 1)
        if isinstance(rolls, dict):
            rolls = {'min': rolls['min'], 'max': rolls['max']}
        pool = {'rolls': rolls, 'entries': []}
        conds = []
        jconds = jp.get('conditions') or ([jp['condition']] if 'condition' in jp else [])
        for c in jconds:
            conds += convert_condition(c)
        for e in jp['entries']:
            name = e['name']
            entry = {'type': 'item', 'name': name, 'weight': e.get('weight', 1)}
            funcs = []
            mods = e.get('modifier') or e.get('functions') or []
            if isinstance(mods, dict):
                mods = [mods]
            for f in mods:
                t = f.get('type', f.get('function', '')).split(':')[-1]
                if t == 'set_count':
                    cnt = f['count']
                    funcs.append({'function': 'set_count', 'count': {'min': cnt['min'], 'max': cnt['max']} if isinstance(cnt, dict) else cnt})
                elif t in ('enchanted_count_increase', 'looting_enchant'):
                    cnt = f['count']
                    funcs.append({'function': 'looting_enchant', 'count': {'min': cnt['min'], 'max': cnt['max']}})
            if funcs:
                entry['functions'] = funcs
            pool['entries'].append(entry)
        if conds:
            pool['conditions'] = conds
        pools.append(pool)
    return {'pools': pools}


def convert_condition(c):
    t = c.get('type', c.get('condition', '')).split(':')[-1]
    if t == 'random_chance':
        return [{'condition': 'random_chance', 'chance': c['chance']}]
    if t == 'killed_by_player':
        return [{'condition': 'killed_by_player'}]
    if t == 'all_of':
        out = []
        for term in c['terms']:
            out += convert_condition(term)
        return out
    raise ValueError(f'unsupported loot condition {c}')


# ------------------------------------------------------------------ client side
def textures_for(mid, m):
    """Returns (texture dict, render-controller texture expression, material)."""
    base = os.path.join(JAVA_ENTITY_TEX, f'{mid}.png')
    out = os.path.join(RP, 'textures', 'entity', NS)
    model = m['model']
    tex = {}

    def mk(name, glow=None, full=False, src=base):
        holes = merge_emissive(src, glow, os.path.join(out, f'{name}.png'), model, full)
        if holes:
            print(f'  note: {name} has {holes} transparent texels on faces (rendered emissive)')
        tex[name] = f'textures/entity/{NS}/{name}'

    g = lambda n: os.path.join(JAVA_ENTITY_TEX, f'{n}.png')
    if mid == 'blub':
        for v, n in ((0, 'blub'), (1, 'blub_meadows'), (2, 'blub_carapace')):
            mk(n, os.path.join(JAVA_ENTITY_TEX, 'blub', f'{n}_glow.png'), src=os.path.join(JAVA_ENTITY_TEX, 'blub', f'{n}.png'))
        return tex, ['Array.skins[q.property(\'sift_unbound:variant\')]', ['Texture.blub', 'Texture.blub_meadows', 'Texture.blub_carapace']], 'entity_emissive_alpha'
    if mid == 'soul_wisp':
        mk('soul_wisp', full=True)
        return tex, None, 'entity_emissive_alpha'
    if mid == 'monarch_echo':
        plain_copy(g('monarch_echo'), os.path.join(out, 'monarch_echo.png'))
        tex['monarch_echo'] = f'textures/entity/{NS}/monarch_echo'
        return tex, None, 'entity_alphablend'
    if mid == 'nuzzle':
        mk('nuzzle')
        mk('nuzzle_sheared', src=g('nuzzle_sheared'))
        return tex, ["q.property('sift_unbound:flag') ? Texture.nuzzle_sheared : Texture.nuzzle"], 'entity_emissive_alpha'
    glow = {'sculk_prowler': 'sculk_prowler_glow', 'echo_golem': 'echo_golem_glow', 'singer': 'singer_glow',
            'scavenger': 'scavenger_glow', 'monarch': 'monarch_glow', 'harmonizer': 'harmonizer_glow'}.get(mid)
    rage = {'seedling', 'nester', 'pollinator', 'sentinel', 'sprout', 'harmonizer'}
    mk(mid, g(glow) if glow else None)
    if mid == 'sprout':
        mk('sprout_glow', g('sprout_glow'), src=base)
    if mid in rage:
        mk(f'{mid}_rage', g(f'{mid}_rage'), src=base)
        if mid == 'sprout':
            return tex, ["q.property('sift_unbound:enraged') ? Texture.sprout_rage : "
                         "((q.property('sift_unbound:special') > 0 || q.property('sift_unbound:flag')) ? Texture.sprout_glow : Texture.sprout)"], \
                'entity_emissive_alpha'
        return tex, [f"q.property('sift_unbound:enraged') ? Texture.{mid}_rage : Texture.{mid}"], 'entity_emissive_alpha'
    return tex, None, 'entity_emissive_alpha'


VISIBILITY = {
    'blub': [{'antenna': "q.property('sift_unbound:variant') == 1"}, {'bulb': "q.property('sift_unbound:variant') == 1"}],
    'pollinator': [{'tongue': "q.property('sift_unbound:attack') > 0"}],
    'slabber': [{'leg*': "!q.property('sift_unbound:flag')"}],
}


def client(mid, m, tex, tex_expr, material, geo_id, anim_id):
    scale = m.get('scale', 1.0)
    baby = 0.55 if mid == 'blub' else 0.5
    desc = {
        'identifier': nid(mid),
        'materials': {'default': material},
        'textures': tex,
        'geometry': {'default': geo_id},
        'animations': {'main': anim_id},
        'scripts': {'pre_animation': PRE + ANIM_PRE[mid], 'animate': ['main'],
                    'scale': f'{scale} * (q.is_baby ? {baby} : 1.0)' if (scale != 1.0 or m.get('breed')) else '1.0'},
        'render_controllers': [f'controller.render.{NS}.{mid}'],
    }
    if not m.get('no_egg'):
        desc['spawn_egg'] = {'texture': f'{NS}_{mid}_spawn_egg', 'texture_index': 0}
    return {'format_version': '1.10.0', 'minecraft:client_entity': {'description': desc}}


def render_controller(mid, tex, tex_expr):
    rc = {'geometry': 'Geometry.default', 'materials': [{'*': 'Material.default'}]}
    if tex_expr is None:
        rc['textures'] = [f'Texture.{next(iter(tex))}']
    elif isinstance(tex_expr[0], str) and tex_expr[0].startswith('Array.'):
        rc['arrays'] = {'textures': {'Array.skins': tex_expr[1]}}
        rc['textures'] = [tex_expr[0]]
    else:
        rc['textures'] = [tex_expr[0]]
    if mid in VISIBILITY:
        rc['part_visibility'] = VISIBILITY[mid]
    return {f'controller.render.{NS}.{mid}': rc}


ANIM_PRE = {}

# ------------------------------------------------------------------ spawn rules: the script spawns Sift mobs itself
# (custom dimensions have no biome-driven natural spawning); the eggs and /summon still work everywhere.

SOUNDS = {
    'blub': ('entity.blub', 'neutral'), 'soul_wisp': ('entity.soul_wisp', 'neutral'), 'sculk_prowler': ('entity.sculk_prowler', 'hostile'),
    'nuzzle': ('entity.nuzzle', 'neutral'), 'slabber': ('entity.slabber', 'neutral'), 'echo_golem': ('entity.echo_golem', 'neutral'),
    'singer': ('entity.singer', 'neutral'), 'seedling': ('entity.seedling', 'hostile'), 'nester': ('entity.nester', 'hostile'),
    'pollinator': ('entity.pollinator', 'hostile'), 'sentinel': ('entity.sentinel', 'hostile'), 'sprout': ('entity.sprout', 'hostile'),
    'harmonizer': ('entity.harmonizer', 'hostile'), 'scavenger': ('entity.scavenger', 'hostile'), 'monarch': ('entity.monarch', 'hostile'),
    'monarch_echo': ('entity.monarch', 'hostile'),
}


def entity_sounds():
    java = read_json(os.path.join(JAVA_ASSETS, 'sounds.json'))
    ents = {}
    for mid, (prefix, _) in SOUNDS.items():
        events = {}
        for ev in ('ambient', 'hurt', 'death'):
            if f'{prefix}.{ev}' in java:
                events[ev] = f'{NS}.{prefix}.{ev}'
        if mid == 'blub':
            events['jump'] = f'{NS}.entity.blub.jump'
        ents[nid(mid)] = {'volume': 1.0, 'pitch': [0.9, 1.1] if mid not in ('monarch', 'monarch_echo') else
                          ([0.6, 0.7] if mid == 'monarch_echo' else [0.95, 1.05]), 'events': events}
    data = {'entity_sounds': {'entities': ents},
            'block_sounds': {},
            'individual_event_sounds': {'events': {}}}
    write_json(os.path.join(RP, 'sounds.json'), data)


def write(item_icons):
    ids = []
    rcs = {}
    for mid, m in MOBS.items():
        geo_name = m.get('geo', mid)
        geo_id = f'geometry.{NS}.{geo_name}'
        renames = SPROUT_RENAMES if m['model'] == 'Sprout' else MONARCH_RENAMES if m['model'] == 'Monarch' else None
        geo, poses = convert_geometry(m['model'], geo_id, renames)
        if 'geo' not in m:
            write_json(os.path.join(RP, 'models', 'entity', f'{geo_name}.geo.json'), geo)
        bones, pre = m['anim'](poses)
        ANIM_PRE[mid] = pre
        anim_id = f'animation.{NS}.{geo_name}.main'
        if 'geo' not in m:
            write_json(os.path.join(RP, 'animations', f'{geo_name}.animation.json'), {
                'format_version': '1.8.0', 'animations': {anim_id: {'loop': True, 'bones': anim(bones)}}})
        tex, expr, material = textures_for(mid, m)
        write_json(os.path.join(RP, 'entity', f'{mid}.entity.json'), client(mid, m, tex, expr, material, geo_id, anim_id))
        rcs.update(render_controller(mid, tex, expr))
        write_json(os.path.join(BP, 'entities', f'{mid}.json'), behaviour(mid, m))
        jl = os.path.join(JAVA_DATA, 'loot_table', 'entities', f'{mid}.json')
        write_json(os.path.join(BP, 'loot_tables', NS, 'entities', f'{mid}.json'), convert_loot(read_json(jl)) if os.path.exists(jl) else {'pools': []})
        ids.append(mid)
    write_json(os.path.join(RP, 'render_controllers', f'{NS}.render_controllers.json'),
               {'format_version': '1.10.0', 'render_controllers': rcs})
    for pid, spec in PROJECTILES.items():
        write_json(os.path.join(BP, 'entities', f'{pid}.json'), projectile(pid, spec))
        write_json(os.path.join(RP, 'entity', f'{pid}.entity.json'), projectile_client(pid, spec))
        ids.append(pid)
    # chests and shearing
    for sub in ('chests', 'shearing'):
        d = os.path.join(JAVA_DATA, 'loot_table', sub)
        for f in os.listdir(d):
            write_json(os.path.join(BP, 'loot_tables', NS, sub, f), convert_loot(read_json(os.path.join(d, f))))
    # spawn-egg icons
    for mid in MOBS:
        if not MOBS[mid].get('no_egg'):
            item_icons[f'{NS}_{mid}_spawn_egg'] = f'textures/items/{NS}/{mid}_spawn_egg'
    entity_sounds()
    return {'ids': ids, 'lang': {}}
