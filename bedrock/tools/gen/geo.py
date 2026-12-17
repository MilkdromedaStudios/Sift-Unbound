"""Block geometry helpers.

Cubes are written in Java model space (0..16, +x east, +z south) and converted to Bedrock geometry
space, where x is mirrored (+x is west) and the block is centred on x/z. Side faces keep Java's
automatic UVs; up/down faces are flipped on both axes, matching Bedrock's own fence sample.
"""

FACES = ('north', 'south', 'east', 'west', 'up', 'down')


def auto_uv(frm, to, face):
    x1, y1, z1 = frm
    x2, y2, z2 = to
    if face == 'north':
        return [16 - x2, 16 - y2], [x2 - x1, y2 - y1]
    if face == 'south':
        return [x1, 16 - y2], [x2 - x1, y2 - y1]
    if face == 'west':
        return [z1, 16 - y2], [z2 - z1, y2 - y1]
    if face == 'east':
        return [16 - z2, 16 - y2], [z2 - z1, y2 - y1]
    if face == 'up':
        return [x2, z2], [-(x2 - x1), -(z2 - z1)]
    # down
    return [x2, 16 - z1], [-(x2 - x1), -(z2 - z1)]


def cube(frm, to, faces=FACES, material=None, uv_override=None):
    """A Bedrock cube from Java coordinates; `uv_override` maps face -> (uv, size)."""
    x1, y1, z1 = frm
    x2, y2, z2 = to
    uv = {}
    for f in faces:
        u, s = (uv_override or {}).get(f) or auto_uv(frm, to, f)
        entry = {'uv': u, 'uv_size': s}
        if material:
            entry['material_instance'] = material
        uv[f] = entry
    return {'origin': [8 - x2, y1, z1 - 8], 'size': [x2 - x1, y2 - y1, z2 - z1], 'uv': uv}


def bone(name, cubes, parent=None):
    b = {'name': name, 'pivot': [0, 0, 0], 'cubes': cubes}
    if parent:
        b['parent'] = parent
    return b


def geometry(identifier, bones, tw=16, th=16):
    return {
        'format_version': '1.21.0',
        'minecraft:geometry': [{
            'description': {
                'identifier': identifier,
                'texture_width': tw,
                'texture_height': th,
                'visible_bounds_width': 2,
                'visible_bounds_height': 2.5,
                'visible_bounds_offset': [0, 0.75, 0],
            },
            'bones': bones,
        }],
    }


# ------------------------------------------------------------------ rotations of Java boxes about the block's vertical axis
DIRS = ['north', 'east', 'south', 'west']  # clockwise seen from above


def rot_box(frm, to, quarter_turns):
    """Rotate a Java-space box clockwise (seen from above) by 90 degrees per turn."""
    (x1, y1, z1), (x2, y2, z2) = frm, to
    for _ in range(quarter_turns % 4):
        # clockwise from above: north -> east, i.e. (x, z) -> (16 - z, x)
        x1, z1, x2, z2 = 16 - z2, x1, 16 - z1, x2
    return [x1, y1, z1], [x2, y2, z2]


def turns_from_north(direction):
    return DIRS.index(direction)


def collision(frm, to):
    """A collision/selection box in world space: x east, z south, 0..16."""
    return {'min': list(frm), 'max': list(to)}


def selection(frm, to):
    (x1, y1, z1), (x2, y2, z2) = frm, to
    return {'origin': [x1 - 8, y1, z1 - 8], 'size': [x2 - x1, y2 - y1, z2 - z1]}
