"""Generates every Sift block: behaviour definitions, block geometry, loot tables and terrain textures."""
import os
from common import BP, RP, NS, nid, write_json
from geo import cube, bone, geometry, rot_box, turns_from_north, collision, selection, DIRS

BLOCK_FORMAT = '1.26.70'

MAP = {
    'pink': '#f27fa5', 'terracotta_pink': '#a04d4e', 'red': '#993333', 'black': '#191919', 'sand': '#f7e9a3',
    'cyan': '#4c7f99', 'warped_stem': '#3a8e8c', 'diamond': '#5cdbd5', 'light_blue': '#6699d8', 'snow': '#ffffff',
}

# texture short names registered in terrain_texture.json
TEX = {}


def tex(name):
    key = f'{NS}_{name}'
    TEX[key] = f'textures/blocks/{NS}/{name}'
    return key


BLOCKS = {}     # id -> block json
GEOS = {}       # geometry identifier -> geometry json
LOOT = {}       # relative loot path -> table
SOUNDS = {}     # id -> blocks.json sound
ORDER = []      # creative order


# ------------------------------------------------------------------ loot helpers
def pool(item, count=None, conditions=None, decay=True, weight=None):
    entry = {'type': 'item', 'name': nid(item), 'weight': 1}
    funcs = []
    if count is not None:
        funcs.append({'function': 'set_count', 'count': count})
    if decay:
        funcs.append({'function': 'explosion_decay'})
    if funcs:
        entry['functions'] = funcs
    p = {'rolls': 1, 'entries': [entry]}
    if conditions:
        p['conditions'] = conditions
    return p


PICKAXE = {'condition': 'match_tool', 'item_tags_any': ['minecraft:is_pickaxe']}
SHEARS = {'condition': 'match_tool', 'item': 'minecraft:shears'}


def loot(name, pools):
    path = f'loot_tables/{NS}/blocks/{name}.json'
    LOOT[path] = {'pools': pools}
    return path


EMPTY_LOOT = None


def empty_loot():
    global EMPTY_LOOT
    if EMPTY_LOOT is None:
        EMPTY_LOOT = loot('empty', [])
    return EMPTY_LOOT


# ------------------------------------------------------------------ block builder
def block(bid, components, *, category='construction', group=None, hidden=False, states=None, traits=None,
          permutations=None, sound='stone'):
    desc = {'identifier': nid(bid)}
    mc = {'category': 'none' if hidden else category}
    if group and not hidden:
        mc['group'] = group
    if hidden:
        mc['is_hidden_in_commands'] = False
    desc['menu_category'] = mc
    if states:
        desc['states'] = states
    if traits:
        desc['traits'] = traits
    comps = {'minecraft:display_name': f'tile.{NS}:{bid}.name'}
    comps.update(components)
    data = {'format_version': BLOCK_FORMAT, 'minecraft:block': {'description': desc, 'components': comps}}
    if permutations:
        data['minecraft:block']['permutations'] = permutations
    BLOCKS[bid] = data
    SOUNDS[bid] = sound
    if not hidden:
        ORDER.append(bid)
    return data


def base(hardness, blast=None, light=0, color=None, tags=(), flammable=None, loot_path=None):
    c = {
        'minecraft:destructible_by_mining': {'base_time_to_destroy': hardness} if hardness >= 0 else False,
        'minecraft:destructible_by_explosion': {'explosion_resistance': blast if blast is not None else hardness} if hardness >= 0 else False,
    }
    if light:
        c['minecraft:light_emission'] = light
    if color:
        c['minecraft:map_color'] = MAP[color]
    if tags:
        c['minecraft:tags'] = list(tags)
    if flammable:
        c['minecraft:flammable'] = {'catch_chance_modifier': flammable[0], 'destroy_chance_modifier': flammable[1]}
    if loot_path:
        c['minecraft:loot'] = loot_path
    return c


def mat(texture, render='opaque', **kw):
    m = {'texture': texture, 'render_method': render}
    m.update(kw)
    return m


STONE_TAGS = ('minecraft:is_pickaxe_item_destructible', 'minecraft:stone', f'{NS}:soulshale')
WOOD_TAGS = ('minecraft:is_axe_item_destructible', 'wood')


def stone_loot(bid, item=None):
    return loot(bid, [pool(item or bid, conditions=[PICKAXE])])


# ------------------------------------------------------------------ cubes
def full_cube(bid, texture, *, hardness, blast=None, light=0, color=None, tags=(), sound='stone', category='construction',
              group=None, loot_path=None, extra=None, flammable=None):
    c = base(hardness, blast, light, color, tags, flammable, loot_path)
    c['minecraft:geometry'] = 'minecraft:geometry.full_block'
    c['minecraft:material_instances'] = texture if isinstance(texture, dict) else {'*': mat(texture)}
    if extra:
        c.update(extra)
    return block(bid, c, category=category, group=group, sound=sound)


def pillar(bid, side, end, *, hardness, color, tags, sound, group=None, extra=None, loot_path=None, flammable=None):
    """A log-like block: `minecraft:block_face` picks the axis."""
    c = base(hardness, None, 0, color, tags, flammable, loot_path)
    c['minecraft:geometry'] = 'minecraft:geometry.full_block'
    c['minecraft:material_instances'] = {'*': mat(side), 'up': mat(end), 'down': mat(end)}
    if extra:
        c.update(extra)
    perms = [
        {'condition': "q.block_state('minecraft:block_face') == 'east' || q.block_state('minecraft:block_face') == 'west'",
         'components': {'minecraft:transformation': {'rotation': [0, 0, 90]}}},
        {'condition': "q.block_state('minecraft:block_face') == 'north' || q.block_state('minecraft:block_face') == 'south'",
         'components': {'minecraft:transformation': {'rotation': [90, 0, 0]}}},
    ]
    return block(bid, c, category='nature' if 'log' in bid or 'wood' in bid else 'construction', group=group, sound=sound,
                 traits={'minecraft:placement_position': {'enabled_states': ['minecraft:block_face']}}, permutations=perms)


# ------------------------------------------------------------------ stairs
def stairs_geometry():
    """One geometry, eight quarter bones (four per half) plus two half slabs: permutations hide what isn't used."""
    if 'geometry.sift_unbound.stairs' in GEOS:
        return
    bones = [bone('bottom', [cube([0, 0, 0], [16, 8, 16])]), bone('top', [cube([0, 8, 0], [16, 16, 16])])]
    for q, (x, z) in QUADS.items():
        bones.append(bone(f'{q}_hi', [cube([x, 8, z], [x + 8, 16, z + 8])]))
        bones.append(bone(f'{q}_lo', [cube([x, 0, z], [x + 8, 8, z + 8])]))
    GEOS['geometry.sift_unbound.stairs'] = geometry('geometry.sift_unbound.stairs', bones)


QUADS = {'nw': (0, 0), 'ne': (8, 0), 'sw': (0, 8), 'se': (8, 8)}
# quadrants clockwise from north-west, used to rotate quadrant sets
QUAD_RING = ['nw', 'ne', 'se', 'sw']


def rot_quad(q, turns):
    return QUAD_RING[(QUAD_RING.index(q) + turns) % 4]


def stair_quads(direction, corner):
    """Quadrants of the step part (the half away from the slab) for a stair whose high side faces `direction`."""
    # facing north: the step is the north half; "left" is west (counter-clockwise), "right" east
    shapes = {
        'none': ['nw', 'ne'],
        'inner_left': ['nw', 'ne', 'sw'],
        'inner_right': ['nw', 'ne', 'se'],
        'outer_left': ['nw'],
        'outer_right': ['ne'],
    }
    t = turns_from_north(direction)
    return [rot_quad(q, t) for q in shapes[corner]]


def stairs(bid, texture, *, hardness, blast, color, tags, sound, flammable=None, loot_path=None):
    stairs_geometry()
    c = base(hardness, blast, 0, color, tags, flammable, loot_path)
    c['minecraft:geometry'] = 'geometry.sift_unbound.stairs'
    c['minecraft:material_instances'] = {'*': mat(texture)}
    c['minecraft:support'] = {'shape': 'stair'}
    perms = []
    for d in DIRS:
        for corner in ('none', 'inner_left', 'inner_right', 'outer_left', 'outer_right'):
            for half in ('bottom', 'top'):
                quads = stair_quads(d, corner)
                hi = half == 'bottom'
                vis = {'bottom': hi, 'top': not hi}
                boxes = [collision([0, 0, 0], [16, 8, 16])] if hi else [collision([0, 8, 0], [16, 16, 16])]
                for q, (x, z) in QUADS.items():
                    on = q in quads
                    vis[f'{q}_hi'] = on and hi
                    vis[f'{q}_lo'] = on and not hi
                    if on:
                        y0, y1 = (8, 16) if hi else (0, 8)
                        boxes.append(collision([x, y0, z], [x + 8, y1, z + 8]))
                perms.append({
                    'condition': f"q.block_state('minecraft:cardinal_direction') == '{d}' && "
                                 f"q.block_state('minecraft:corner') == '{corner}' && "
                                 f"q.block_state('minecraft:vertical_half') == '{half}'",
                    'components': {
                        'minecraft:geometry': {'identifier': 'geometry.sift_unbound.stairs', 'bone_visibility': vis},
                        'minecraft:collision_box': boxes,
                    }})
    stair_ids = [nid(s) for s in STAIR_IDS]
    return block(bid, c, group='minecraft:itemGroup.name.stairs', sound=sound, traits={
        'minecraft:placement_direction': {'enabled_states': ['minecraft:corner_and_cardinal_direction'],
                                          'blocks_to_corner_with': stair_ids},
        'minecraft:placement_position': {'enabled_states': ['minecraft:vertical_half']},
    }, permutations=perms)


STAIR_IDS = ['cobbled_soulshale_stairs', 'polished_soulshale_stairs', 'soulshale_brick_stairs', 'pallid_stairs']


# ------------------------------------------------------------------ slabs
def slab_geometry():
    if 'geometry.sift_unbound.slab' in GEOS:
        return
    GEOS['geometry.sift_unbound.slab'] = geometry('geometry.sift_unbound.slab', [
        bone('bottom', [cube([0, 0, 0], [16, 8, 16])]),
        bone('top', [cube([0, 8, 0], [16, 16, 16])]),
    ])


def slab(bid, texture, *, hardness, blast, color, tags, sound, pickaxe=True, flammable=None):
    slab_geometry()
    single = loot(bid, [pool(bid, conditions=[PICKAXE] if pickaxe else None)])
    double = loot(bid + '_double', [pool(bid, count=2, conditions=[PICKAXE] if pickaxe else None)])
    c = base(hardness, blast, 0, color, tags, flammable, single)
    c['minecraft:geometry'] = {'identifier': 'geometry.sift_unbound.slab', 'bone_visibility': {
        'bottom': "q.block_state('minecraft:vertical_half') == 'bottom' || q.block_state('sift_unbound:double')",
        'top': "q.block_state('minecraft:vertical_half') == 'top' || q.block_state('sift_unbound:double')"}}
    c['minecraft:material_instances'] = {'*': mat(texture)}
    c['minecraft:collision_box'] = [collision([0, 0, 0], [16, 8, 16])]
    c['minecraft:selection_box'] = selection([0, 0, 0], [16, 8, 16])
    c[f'{NS}:slab'] = {}
    perms = [
        {'condition': "q.block_state('minecraft:vertical_half') == 'top' && !q.block_state('sift_unbound:double')",
         'components': {'minecraft:collision_box': [collision([0, 8, 0], [16, 16, 16])],
                        'minecraft:selection_box': selection([0, 8, 0], [16, 16, 16])}},
        {'condition': "q.block_state('sift_unbound:double')",
         'components': {'minecraft:collision_box': True, 'minecraft:selection_box': True, 'minecraft:loot': double}},
    ]
    return block(bid, c, group='minecraft:itemGroup.name.slab', sound=sound,
                 states={f'{NS}:double': [False, True]},
                 traits={'minecraft:placement_position': {'enabled_states': ['minecraft:vertical_half']}},
                 permutations=perms)


# ------------------------------------------------------------------ walls and fences (connection trait)
SIDES = {'north': ([0, 0, 0], [16, 16, 8]), 'south': ([0, 0, 8], [16, 16, 16]),
         'west': ([0, 0, 0], [8, 16, 16]), 'east': ([8, 0, 0], [16, 16, 16])}


def _arm(direction, lo, hi, y0, y1):
    """A rail running from the centre post to the `direction` edge, `lo..hi` wide across it."""
    if direction == 'north':
        return [lo, y0, 0], [hi, y1, 8]
    if direction == 'south':
        return [lo, y0, 8], [hi, y1, 16]
    if direction == 'west':
        return [0, y0, lo], [8, y1, hi]
    return [8, y0, lo], [16, y1, hi]


def connection_perms(post_box, arm_boxes, post_always=True, height=24):
    perms = []
    for mask in range(16):
        on = [d for i, d in enumerate(DIRS) if mask & (1 << i)]
        boxes = []
        straight = set(on) in ({'north', 'south'}, {'east', 'west'})
        if post_always or not straight:
            boxes.append(collision(*post_box))
        for d in on:
            for b in arm_boxes(d):
                boxes.append(collision(*b))
        cond = ' && '.join(("" if d in on else "!") + f"q.block_state('minecraft:connection_{d}')" for d in DIRS)
        perms.append({'condition': cond, 'components': {'minecraft:collision_box': boxes}})
    return perms


def wall(bid, texture, *, hardness, blast, color, tags, sound):
    gid = 'geometry.sift_unbound.wall'
    if gid not in GEOS:
        bones = [bone('post', [cube([4, 0, 4], [12, 16, 12])])]
        for d in DIRS:
            frm, to = _arm(d, 5, 11, 0, 14)
            bones.append(bone(d, [cube(frm, to)]))
        GEOS[gid] = geometry(gid, bones)
    c = base(hardness, blast, 0, color, tags + ('minecraft:wall',), None, stone_loot(bid))
    straight_ns = "(q.block_state('minecraft:connection_north') && q.block_state('minecraft:connection_south') && " \
                  "!q.block_state('minecraft:connection_east') && !q.block_state('minecraft:connection_west'))"
    straight_ew = "(q.block_state('minecraft:connection_east') && q.block_state('minecraft:connection_west') && " \
                  "!q.block_state('minecraft:connection_north') && !q.block_state('minecraft:connection_south'))"
    vis = {'post': f'!{straight_ns} && !{straight_ew}'}
    for d in DIRS:
        vis[d] = f"q.block_state('minecraft:connection_{d}')"
    c['minecraft:geometry'] = {'identifier': gid, 'bone_visibility': vis}
    c['minecraft:material_instances'] = {'*': mat(texture)}
    c['minecraft:connection_rule'] = {'accepts_connections_from': 'all'}
    c['minecraft:selection_box'] = selection([4, 0, 4], [12, 16, 12])
    c['minecraft:precipitation_interactions'] = {'precipitation_behavior': 'obstruct_rain'}
    perms = connection_perms(([4, 0, 4], [12, 24, 12]), lambda d: [_arm(d, 5, 11, 0, 24)], post_always=False)
    return block(bid, c, group='minecraft:itemGroup.name.walls', sound=sound,
                 traits={'minecraft:connection': {'enabled_states': ['minecraft:cardinal_connections']}}, permutations=perms)


def fence(bid, texture, *, hardness, blast, color, tags, sound):
    gid = 'geometry.sift_unbound.fence'
    if gid not in GEOS:
        bones = [bone('post', [cube([6, 0, 6], [10, 16, 10])])]
        for d in DIRS:
            a = _arm(d, 7, 9, 12, 15)
            b = _arm(d, 7, 9, 6, 9)
            bones.append(bone(d, [cube(*a), cube(*b)]))
        GEOS[gid] = geometry(gid, bones)
    c = base(hardness, blast, 0, color, tags + ('minecraft:fence',), (5, 20), None)
    vis = {'post': True}
    for d in DIRS:
        vis[d] = f"q.block_state('minecraft:connection_{d}')"
    c['minecraft:geometry'] = {'identifier': gid, 'bone_visibility': vis}
    c['minecraft:material_instances'] = {'*': mat(texture)}
    c['minecraft:connection_rule'] = {'accepts_connections_from': 'only_fences'}
    c['minecraft:support'] = {'shape': 'fence'}
    c['minecraft:leashable'] = {'offset': [0, 12, 0]}
    c['minecraft:selection_box'] = selection([6, 0, 6], [10, 16, 10])
    c['minecraft:precipitation_interactions'] = {'precipitation_behavior': 'obstruct_rain'}
    perms = connection_perms(([6, 0, 6], [10, 24, 10]), lambda d: [_arm(d, 7, 9, 0, 24)])
    return block(bid, c, group='minecraft:itemGroup.name.fence', sound=sound,
                 traits={'minecraft:connection': {'enabled_states': ['minecraft:cardinal_connections']}}, permutations=perms)


# ------------------------------------------------------------------ rotation helpers for directional blocks
YROT = {'north': 0, 'west': 90, 'south': 180, 'east': -90}


def dir_perm(direction, extra_cond, components, state='minecraft:cardinal_direction'):
    cond = f"q.block_state('{state}') == '{direction}'"
    if extra_cond:
        cond += ' && ' + extra_cond
    return {'condition': cond, 'components': components}


def boxes_for(direction, java_boxes):
    t = turns_from_north(direction)
    return [collision(*rot_box(f, to, t)) for f, to in java_boxes]


def sel_for(direction, frm, to):
    f, t2 = rot_box(frm, to, turns_from_north(direction))
    return selection(f, t2)


# ------------------------------------------------------------------ fence gate
def fence_gate(bid, texture, *, hardness, blast, color, tags, sound):
    gid = 'geometry.sift_unbound.fence_gate'
    if gid not in GEOS:
        # modelled facing north (bars along x); open bars swing to the north (away from a player looking north)
        posts = [cube([0, 5, 7], [2, 16, 9]), cube([14, 5, 7], [16, 16, 9])]
        closed = [cube([6, 6, 7], [8, 15, 9]), cube([8, 6, 7], [10, 15, 9]),
                  cube([2, 6, 7], [6, 9, 9]), cube([2, 12, 7], [6, 15, 9]),
                  cube([10, 6, 7], [14, 9, 9]), cube([10, 12, 7], [14, 15, 9])]
        opened = [cube([0, 6, 1], [2, 15, 3]), cube([14, 6, 1], [16, 15, 3]),
                  cube([0, 6, 3], [2, 9, 7]), cube([0, 12, 3], [2, 15, 7]),
                  cube([14, 6, 3], [16, 9, 7]), cube([14, 12, 3], [16, 15, 7])]
        GEOS[gid] = geometry(gid, [bone('posts', posts), bone('closed', closed), bone('open', opened)])
    c = base(hardness, blast, 0, color, tags + ('fence_gate',), (5, 20), None)
    c['minecraft:geometry'] = {'identifier': gid, 'bone_visibility': {
        'posts': True, 'closed': f"!q.block_state('{NS}:open')", 'open': f"q.block_state('{NS}:open')"}}
    c['minecraft:material_instances'] = {'*': mat(texture)}
    c[f'{NS}:fence_gate'] = {}
    c['minecraft:redstone_consumer'] = {'min_power': 0}
    c['minecraft:connection_rule'] = {'accepts_connections_from': 'only_fences'}
    perms = []
    for d in DIRS:
        perms.append(dir_perm(d, f"!q.block_state('{NS}:open')", {
            'minecraft:transformation': {'rotation': [0, YROT[d], 0]},
            'minecraft:collision_box': boxes_for(d, [([0, 0, 6], [16, 24, 10])]),
            'minecraft:selection_box': sel_for(d, [0, 0, 6], [16, 16, 10])}))
        perms.append(dir_perm(d, f"q.block_state('{NS}:open')", {
            'minecraft:transformation': {'rotation': [0, YROT[d], 0]},
            'minecraft:collision_box': False,
            'minecraft:selection_box': sel_for(d, [0, 0, 6], [16, 16, 10])}))
    return block(bid, c, group='minecraft:itemGroup.name.fenceGate', sound=sound,
                 states={f'{NS}:open': [False, True]},
                 traits={'minecraft:placement_direction': {'enabled_states': ['minecraft:cardinal_direction']}},
                 permutations=perms)


# ------------------------------------------------------------------ door (two-part multi-block)
def door(bid, bottom, top, *, hardness, color, tags, sound):
    gid = 'geometry.sift_unbound.door'
    if gid not in GEOS:
        # modelled facing north: the panel lies on the south edge (the side the player stood on)
        GEOS[gid] = geometry(gid, [bone('panel', [cube([0, 0, 13], [16, 16, 16])])])
        GEOS[gid + '_flipped'] = geometry(gid + '_flipped', [bone('panel', [cube([0, 0, 13], [16, 16, 16], uv_override={
            'north': ([16, 0], [-16, 16]), 'south': ([16, 0], [-16, 16])})])])
    lower_loot = loot(bid, [pool(bid)])
    c = base(hardness, hardness, 0, color, tags + ('door',), None, lower_loot)
    c['minecraft:geometry'] = gid
    c['minecraft:material_instances'] = {'*': mat(bottom, 'alpha_test')}
    c['minecraft:movable'] = {'movement_type': 'popped'}
    c[f'{NS}:door'] = {}
    c['minecraft:redstone_consumer'] = {'min_power': 0}
    perms = [{'condition': "q.block_state('minecraft:multi_block_part') == 1",
              'components': {'minecraft:material_instances': {'*': mat(top, 'alpha_test')},
                             'minecraft:loot': empty_loot()}}]
    # an open door turns a quarter towards its hinge: clockwise for a left hinge, counter-clockwise for a right one
    for d in DIRS:
        for opened in (False, True):
            for right in (False, True):
                vis_dir = d
                if opened:
                    vis_dir = DIRS[(DIRS.index(d) + (3 if right else 1)) % 4]
                comp = {
                    'minecraft:transformation': {'rotation': [0, YROT[vis_dir], 0]},
                    'minecraft:collision_box': boxes_for(vis_dir, [([0, 0, 13], [16, 16, 16])]),
                    'minecraft:selection_box': sel_for(vis_dir, [0, 0, 13], [16, 16, 16]),
                }
                if right != opened:
                    comp['minecraft:geometry'] = gid + '_flipped'
                perms.append(dir_perm(d, f"q.block_state('{NS}:open') == {str(opened).lower()} && "
                                         f"q.block_state('{NS}:hinge_right') == {str(right).lower()}", comp))
    return block(bid, c, group='minecraft:itemGroup.name.door', sound=sound, hidden=True,
                 states={f'{NS}:open': [False, True], f'{NS}:hinge_right': [False, True]},
                 traits={'minecraft:multi_block': {'enabled_states': ['minecraft:multi_block_part'], 'direction': 'up', 'parts': 2},
                         'minecraft:placement_direction': {'enabled_states': ['minecraft:cardinal_direction']}},
                 permutations=perms)


def trapdoor(bid, texture, *, hardness, color, tags, sound):
    gid = 'geometry.sift_unbound.trapdoor'
    if gid not in GEOS:
        GEOS[gid] = geometry(gid, [
            bone('bottom', [cube([0, 0, 0], [16, 3, 16])]),
            bone('top', [cube([0, 13, 0], [16, 16, 16])]),
            # open, modelled for a player who looked north: the panel stands against the north edge
            bone('open', [cube([0, 0, 0], [16, 16, 3])]),
        ])
    c = base(hardness, hardness, 0, color, tags + ('trapdoor',), None, None)
    c['minecraft:geometry'] = {'identifier': gid, 'bone_visibility': {
        'bottom': f"!q.block_state('{NS}:open') && q.block_state('minecraft:vertical_half') == 'bottom'",
        'top': f"!q.block_state('{NS}:open') && q.block_state('minecraft:vertical_half') == 'top'",
        'open': f"q.block_state('{NS}:open')"}}
    c['minecraft:material_instances'] = {'*': mat(texture, 'alpha_test')}
    c[f'{NS}:trapdoor'] = {}
    c['minecraft:redstone_consumer'] = {'min_power': 0}
    perms = []
    for d in DIRS:
        perms.append(dir_perm(d, f"q.block_state('{NS}:open')", {
            'minecraft:transformation': {'rotation': [0, YROT[d], 0]},
            'minecraft:collision_box': boxes_for(d, [([0, 0, 0], [16, 16, 3])]),
            'minecraft:selection_box': sel_for(d, [0, 0, 0], [16, 16, 3])}))
    for half, (y0, y1) in (('bottom', (0, 3)), ('top', (13, 16))):
        perms.append({'condition': f"!q.block_state('{NS}:open') && q.block_state('minecraft:vertical_half') == '{half}'",
                      'components': {'minecraft:collision_box': [collision([0, y0, 0], [16, y1, 16])],
                                     'minecraft:selection_box': selection([0, y0, 0], [16, y1, 16])}})
    return block(bid, c, group='minecraft:itemGroup.name.trapdoor', sound=sound,
                 states={f'{NS}:open': [False, True]},
                 traits={'minecraft:placement_direction': {'enabled_states': ['minecraft:cardinal_direction']},
                         'minecraft:placement_position': {'enabled_states': ['minecraft:vertical_half']}},
                 permutations=perms)


# ------------------------------------------------------------------ button and pressure plate
BUTTON_FACES = ['up', 'down', 'north', 'south', 'east', 'west']


def button(bid, texture, *, sound):
    gid = 'geometry.sift_unbound.button'
    if gid not in GEOS:
        # attached to the block below (floor button)
        GEOS[gid] = geometry(gid, [bone('button', [cube([5, 0, 6], [11, 2, 10])]),
                                   bone('pressed', [cube([5, 0, 6], [11, 1, 10])])])
    c = base(0.5, 0.5, 0, None, ('wood', 'button'), None, None)
    c['minecraft:geometry'] = {'identifier': gid, 'bone_visibility': {
        'button': f"!q.block_state('{NS}:pressed')", 'pressed': f"q.block_state('{NS}:pressed')"}}
    c['minecraft:material_instances'] = {'*': mat(texture)}
    c['minecraft:collision_box'] = False
    c[f'{NS}:button'] = {}
    c['minecraft:redstone_producer'] = {'power': 0}
    c['minecraft:movable'] = {'movement_type': 'popped'}
    # the button needs a block behind it
    c['minecraft:placement_filter'] = {'conditions': [{'allowed_faces': BUTTON_FACES}]}
    # rotation of the floor model for each attachment face
    rots = {'up': [0, 0, 0], 'down': [180, 0, 0], 'north': [-90, 0, 0], 'south': [90, 0, 0],
            'east': [0, 0, -90], 'west': [0, 0, 90]}
    attached = {'up': 'down', 'down': 'up', 'north': 'south', 'south': 'north', 'east': 'west', 'west': 'east'}
    perms = []
    for face in BUTTON_FACES:
        sel = {'up': ([5, 0, 6], [11, 2, 10]), 'down': ([5, 14, 6], [11, 16, 10]),
               'north': ([5, 6, 14], [11, 10, 16]), 'south': ([5, 6, 0], [11, 10, 2]),
               'east': ([0, 6, 5], [2, 10, 11]), 'west': ([14, 6, 5], [16, 10, 11])}[face]
        perms.append({'condition': f"q.block_state('minecraft:block_face') == '{face}'",
                      'components': {'minecraft:transformation': {'rotation': rots[face]},
                                     'minecraft:selection_box': selection(*sel)}})
        perms.append({'condition': f"q.block_state('minecraft:block_face') == '{face}' && q.block_state('{NS}:pressed')",
                      'components': {'minecraft:redstone_producer': {'power': 15, 'strongly_powered_face': attached[face]}}})
    return block(bid, c, group='minecraft:itemGroup.name.buttons', sound=sound,
                 states={f'{NS}:pressed': [False, True]},
                 traits={'minecraft:placement_position': {'enabled_states': ['minecraft:block_face']}},
                 permutations=perms)


def pressure_plate(bid, texture, *, sound, color):
    gid = 'geometry.sift_unbound.pressure_plate'
    if gid not in GEOS:
        GEOS[gid] = geometry(gid, [bone('up', [cube([1, 0, 1], [15, 1, 15])]),
                                   bone('down', [cube([1, 0, 1], [15, 0.5, 15])])])
    c = base(0.5, 0.5, 0, color, ('wood', 'pressure_plate'), None, None)
    c['minecraft:geometry'] = {'identifier': gid, 'bone_visibility': {
        'up': f"!q.block_state('{NS}:pressed')", 'down': f"q.block_state('{NS}:pressed')"}}
    c['minecraft:material_instances'] = {'*': mat(texture)}
    c['minecraft:collision_box'] = False
    c['minecraft:selection_box'] = selection([1, 0, 1], [15, 1, 15])
    c['minecraft:tick'] = {'interval_range': [10, 10], 'looping': True}
    c[f'{NS}:pressure_plate'] = {}
    c['minecraft:redstone_producer'] = {'power': 0}
    c['minecraft:movable'] = {'movement_type': 'popped'}
    c['minecraft:placement_filter'] = {'conditions': [{'allowed_faces': ['up']}]}
    perms = [{'condition': f"q.block_state('{NS}:pressed')",
              'components': {'minecraft:redstone_producer': {'power': 15, 'strongly_powered_face': 'down'}}}]
    return block(bid, c, group='minecraft:itemGroup.name.pressurePlate', sound=sound,
                 states={f'{NS}:pressed': [False, True]}, permutations=perms)


# ------------------------------------------------------------------ plants
GROUND = ['sift_grass_block', 'sift_soil', 'sift_sculk', 'dark_sift_sculk', 'sift_sand']
VANILLA_GROUND = ['minecraft:grass_block', 'minecraft:dirt', 'minecraft:coarse_dirt', 'minecraft:podzol', 'minecraft:moss_block',
                  'minecraft:dirt_with_roots', 'minecraft:mycelium', 'minecraft:farmland', 'minecraft:mud', 'minecraft:muddy_mangrove_roots']


def plant_filter(extra=()):
    blocks = [nid(g) for g in GROUND] + VANILLA_GROUND + list(extra)
    return {'conditions': [{'allowed_faces': ['up'], 'block_filter': blocks}]}


def cross_plant(bid, texture, *, light=0, color, loot_path, replaceable=True, pottable=False, extra=None, group=None):
    c = base(0, 0, light, color, ('plant',), (60, 100), loot_path)
    c['minecraft:geometry'] = 'minecraft:geometry.cross'
    c['minecraft:material_instances'] = {'*': mat(texture, 'alpha_test', ambient_occlusion=0, face_dimming=False)}
    c['minecraft:collision_box'] = False
    c['minecraft:selection_box'] = selection([2, 0, 2], [14, 13, 14])
    c['minecraft:placement_filter'] = plant_filter()
    c['minecraft:movable'] = {'movement_type': 'popped'}
    if replaceable:
        c['minecraft:replaceable'] = {}
    if pottable:
        c['minecraft:flower_pottable'] = {}
        c['minecraft:embedded_visual'] = {'geometry': 'minecraft:geometry.cross',
                                          'material_instances': {'*': mat(texture, 'alpha_test')}}
    if extra:
        c.update(extra)
    return block(bid, c, category='nature', group=group, sound='grass')


def tall_plant(bid, bottom, top, *, color, loot_path):
    c = base(0, 0, 0, color, ('plant',), (60, 100), loot_path)
    c['minecraft:geometry'] = 'minecraft:geometry.cross'
    c['minecraft:material_instances'] = {'*': mat(bottom, 'alpha_test', ambient_occlusion=0, face_dimming=False)}
    c['minecraft:collision_box'] = False
    c['minecraft:selection_box'] = True
    c['minecraft:placement_filter'] = plant_filter()
    c['minecraft:movable'] = {'movement_type': 'popped'}
    c['minecraft:replaceable'] = {}
    perms = [{'condition': "q.block_state('minecraft:multi_block_part') == 1",
              'components': {'minecraft:material_instances': {'*': mat(top, 'alpha_test', ambient_occlusion=0, face_dimming=False)},
                             'minecraft:loot': empty_loot()}}]
    return block(bid, c, category='nature', sound='grass', hidden=True,
                 traits={'minecraft:multi_block': {'enabled_states': ['minecraft:multi_block_part'], 'direction': 'up', 'parts': 2}},
                 permutations=perms)


# ------------------------------------------------------------------ the whole list
def build():
    t = tex
    # terrain
    full_cube('sift_grass_block', {'*': mat(t('sift_grass_block_side')), 'up': mat(t('sift_grass_block_top')),
                                   'down': mat(t('sift_soil'))},
              hardness=0.6, color='pink', sound='grass', category='nature',
              tags=('minecraft:is_shovel_item_destructible', 'grass', 'dirt', f'{NS}:sift_ground'),
              loot_path=loot('sift_grass_block', [pool('sift_soil')]),
              extra={f'{NS}:grass': {}})
    full_cube('sift_soil', t('sift_soil'), hardness=0.5, color='terracotta_pink', sound='gravel', category='nature',
              tags=('minecraft:is_shovel_item_destructible', 'dirt', f'{NS}:sift_ground'))
    full_cube('sift_sculk', t('sift_sculk'), hardness=0.6, light=1, color='red', sound='sculk', category='nature',
              tags=('minecraft:is_hoe_item_destructible', f'{NS}:sift_ground'))
    full_cube('dark_sift_sculk', t('dark_sift_sculk'), hardness=0.6, light=2, color='black', sound='sculk', category='nature',
              tags=('minecraft:is_hoe_item_destructible', f'{NS}:sift_ground'))
    full_cube('sift_sand', t('sift_sand'), hardness=0.5, color='sand', sound='sand', category='nature',
              tags=('minecraft:is_shovel_item_destructible', 'sand', f'{NS}:sift_ground'),
              extra={f'{NS}:falling': {}})
    pillar('husk_shell', t('husk_shell'), t('husk_shell_top'), hardness=2.0, color='sand', sound='bone_block',
           tags=('minecraft:is_pickaxe_item_destructible',), loot_path=stone_loot('husk_shell'))

    # soulshale family
    stone = dict(color='cyan', sound='deepslate', tags=STONE_TAGS)
    full_cube('soulshale', t('soulshale'), hardness=3.0, blast=6, loot_path=stone_loot('soulshale', 'cobbled_soulshale'),
              group='minecraft:itemGroup.name.stone', **stone)
    for name, texname in (('cobbled_soulshale', 'cobbled_soulshale'), ('polished_soulshale', 'polished_soulshale'),
                          ('soulshale_bricks', 'soulshale_bricks')):
        full_cube(name, t(texname), hardness=3.5, blast=6, loot_path=stone_loot(name), group='minecraft:itemGroup.name.stone', **stone)
        prefix = 'soulshale_brick' if name == 'soulshale_bricks' else name
        stairs(prefix + '_stairs', t(texname), hardness=3.5, blast=6, loot_path=stone_loot(prefix + '_stairs'), **stone)
        slab(prefix + '_slab', t(texname), hardness=3.5, blast=6, **stone)
        wall(prefix + '_wall', t(texname), hardness=3.5, blast=6, **stone)
    full_cube('chiseled_soulshale', t('chiseled_soulshale'), hardness=2.0, blast=6, light=3, color='warped_stem', sound='deepslate',
              tags=STONE_TAGS, loot_path=stone_loot('chiseled_soulshale'))
    full_cube('soul_shard_ore', t('soul_shard_ore'), hardness=4.0, blast=6, light=4, color='cyan', sound='deepslate',
              tags=STONE_TAGS + ('ore',), group='minecraft:itemGroup.name.ore',
              loot_path=empty_loot(),  # rolled by the script: silk touch, fortune and experience
              extra={f'{NS}:ore': {}})
    full_cube('soul_shard_block', t('soul_shard_block'), hardness=3.0, blast=6, light=10, color='diamond', sound='amethyst_block',
              tags=('minecraft:is_pickaxe_item_destructible',), loot_path=stone_loot('soul_shard_block'))

    # plants
    cross_plant('short_sift_grass', t('short_sift_grass'), color='pink',
                loot_path=loot('short_sift_grass', [pool('short_sift_grass', conditions=[SHEARS], decay=False)]),
                extra={f'{NS}:plant': {'grows_tall': True}})
    tall_plant('tall_sift_grass', t('tall_sift_grass_bottom'), t('tall_sift_grass_top'), color='pink',
               loot_path=loot('tall_sift_grass', [pool('short_sift_grass', count=2, conditions=[SHEARS], decay=False)]))
    cross_plant('teal_sprouts', t('teal_sprouts'), color='cyan',
                loot_path=loot('teal_sprouts', [pool('teal_sprouts', conditions=[SHEARS], decay=False)]))
    cross_plant('lullaby_bloom', t('lullaby_bloom'), light=6, color='light_blue', replaceable=False, pottable=True,
                loot_path=loot('lullaby_bloom', [pool('lullaby_bloom')]), group='minecraft:itemGroup.name.flower')

    # pallid wood
    wood = dict(sound='cherry_wood', tags=WOOD_TAGS)
    strip = lambda target: {f'{NS}:strippable': {'into': nid(target)}}
    pillar('pallid_log', t('pallid_log'), t('pallid_log_top'), hardness=2.0, color='light_blue', group='minecraft:itemGroup.name.log',
           extra=strip('stripped_pallid_log'), flammable=(5, 5), **wood)
    pillar('pallid_wood', t('pallid_log'), t('pallid_log'), hardness=2.0, color='light_blue', group='minecraft:itemGroup.name.wood',
           extra=strip('stripped_pallid_wood'), flammable=(5, 5), **wood)
    pillar('stripped_pallid_log', t('stripped_pallid_log'), t('stripped_pallid_log_top'), hardness=2.0, color='snow',
           group='minecraft:itemGroup.name.log', flammable=(5, 5), **wood)
    pillar('stripped_pallid_wood', t('stripped_pallid_log'), t('stripped_pallid_log'), hardness=2.0, color='snow',
           group='minecraft:itemGroup.name.wood', flammable=(5, 5), **wood)
    full_cube('pallid_planks', t('pallid_planks'), hardness=2.0, blast=3, color='snow', sound='cherry_wood', tags=WOOD_TAGS,
              group='minecraft:itemGroup.name.planks', flammable=(5, 20))
    # leaves: drops are rolled by the script (shears, fortune, saplings and sticks)
    c = base(0.2, 0.2, 0, 'light_blue', ('minecraft:is_hoe_item_destructible', 'leaves'), (30, 60), empty_loot())
    c['minecraft:geometry'] = 'minecraft:geometry.full_block'
    c['minecraft:material_instances'] = {'*': mat(t('pallid_leaves'), 'alpha_test')}
    c['minecraft:light_dampening'] = 1
    c[f'{NS}:leaves'] = {}
    block('pallid_leaves', c, category='nature', group='minecraft:itemGroup.name.leaves', sound='cherry_leaves',
          states={f'{NS}:persistent': [False, True]})
    cross_plant('pallid_sapling', t('pallid_sapling'), color='light_blue', replaceable=False, pottable=True,
                loot_path=loot('pallid_sapling', [pool('pallid_sapling')]), group='minecraft:itemGroup.name.sapling',
                extra={f'{NS}:sapling': {}})
    wood_kw = dict(hardness=2.0, blast=3, color='snow', tags=WOOD_TAGS, sound='cherry_wood')
    stairs('pallid_stairs', t('pallid_planks'), flammable=(5, 20), **wood_kw)
    slab('pallid_slab', t('pallid_planks'), pickaxe=False, flammable=(5, 20), **wood_kw)
    fence('pallid_fence', t('pallid_planks'), **wood_kw)
    fence_gate('pallid_fence_gate', t('pallid_planks'), **wood_kw)
    door('pallid_door', t('pallid_door_bottom'), t('pallid_door_top'), hardness=3.0, color='snow', tags=WOOD_TAGS, sound='cherry_wood')
    trapdoor('pallid_trapdoor', t('pallid_trapdoor'), hardness=3.0, color='snow', tags=WOOD_TAGS, sound='cherry_wood')
    button('pallid_button', t('pallid_planks'), sound='cherry_wood')
    pressure_plate('pallid_pressure_plate', t('pallid_planks'), sound='cherry_wood', color='snow')

    # ichor (soul water): a scripted liquid. level 0 is a source, 1..7 flowing, `falling` is a full column
    gid = 'geometry.sift_unbound.ichor'
    bones = []
    for level in range(8):
        h = 14 if level == 0 else max(2, round((8 - level) / 9 * 16))
        bones.append(bone(f'l{level}', [cube([0, 0, 0], [16, h, 16], faces=('north', 'south', 'east', 'west', 'up'))]))
    bones.append(bone('full', [cube([0, 0, 0], [16, 16, 16], faces=('north', 'south', 'east', 'west'))]))
    GEOS[gid] = geometry(gid, bones)
    vis = {f'l{level}': f"!q.block_state('{NS}:falling') && q.block_state('{NS}:level') == {level}" for level in range(8)}
    vis['full'] = f"q.block_state('{NS}:falling')"
    c = {
        'minecraft:destructible_by_mining': False,
        'minecraft:destructible_by_explosion': False,
        'minecraft:light_emission': 5,
        'minecraft:light_dampening': 2,
        'minecraft:map_color': MAP['cyan'],
        'minecraft:geometry': {'identifier': gid, 'bone_visibility': vis},
        'minecraft:material_instances': {'*': mat(t('soul_water_still'), 'blend', ambient_occlusion=0)},
        'minecraft:collision_box': False,
        'minecraft:selection_box': False,
        'minecraft:replaceable': {},
        'minecraft:movable': {'movement_type': 'popped'},
        'minecraft:loot': empty_loot(),
        'minecraft:tags': ['sift_unbound:ichor', 'fluid'],
        'minecraft:precipitation_interactions': {'precipitation_behavior': 'none'},
    }
    block('soul_water', c, hidden=True, sound='glass',
          states={f'{NS}:level': {'values': {'min': 0, 'max': 7}}, f'{NS}:falling': [False, True]})

    # the Sift portal
    gid = 'geometry.sift_unbound.portal'
    GEOS[gid] = geometry(gid, [bone('pane', [cube([0, 0, 6], [16, 16, 10], faces=('north', 'south'),
                                                  uv_override={'north': ([0, 0], [16, 16]), 'south': ([0, 0], [16, 16])})])])
    c = {
        'minecraft:destructible_by_mining': False,
        'minecraft:destructible_by_explosion': False,
        'minecraft:light_emission': 12,
        'minecraft:light_dampening': 0,
        'minecraft:geometry': gid,
        'minecraft:material_instances': {'*': mat(t('sift_portal'), 'blend', ambient_occlusion=0, face_dimming=False)},
        'minecraft:collision_box': False,
        'minecraft:selection_box': selection([0, 0, 6], [16, 16, 10]),
        'minecraft:movable': {'movement_type': 'immovable'},
        'minecraft:loot': empty_loot(),
        'minecraft:tick': {'interval_range': [20, 20], 'looping': True},
        f'{NS}:portal': {},
    }
    perms = [{'condition': f"q.block_state('{NS}:axis') == 'z'",
              'components': {'minecraft:transformation': {'rotation': [0, 90, 0]},
                             'minecraft:selection_box': selection([6, 0, 0], [10, 16, 16])}}]
    block('sift_portal', c, hidden=True, sound='glass', states={f'{NS}:axis': ['x', 'z']}, permutations=perms)


def write():
    build()
    for bid, data in BLOCKS.items():
        write_json(os.path.join(BP, 'blocks', f'{bid}.json'), data)
    for gid, data in GEOS.items():
        write_json(os.path.join(RP, 'models', 'blocks', gid.split('.')[-1] + '.geo.json'), data)
    for path, data in LOOT.items():
        write_json(os.path.join(BP, path), data)
    return BLOCKS, ORDER, TEX, SOUNDS
