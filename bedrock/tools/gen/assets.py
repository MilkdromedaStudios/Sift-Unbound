"""Textures, flipbooks, language files, sounds and the title-screen assets."""
import glob
import json
import os
import shutil
from PIL import Image
from common import BP, RP, NS, JAVA_ASSETS, REPO, write_json, read_json, copy, java_lang

JAVA_TEX = os.path.join(JAVA_ASSETS, 'textures')
WATER_TINT = (0x5f, 0xd3, 0xc8)


def tint(src, dst, rgb):
    im = Image.open(src).convert('RGBA')
    r, g, b, a = im.split()
    r = r.point(lambda v: v * rgb[0] // 255)
    g = g.point(lambda v: v * rgb[1] // 255)
    b = b.point(lambda v: v * rgb[2] // 255)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    Image.merge('RGBA', (r, g, b, a)).save(dst)


def textures(block_tex, item_icons):
    dst_blocks = os.path.join(RP, 'textures', 'blocks', NS)
    for png in glob.glob(os.path.join(JAVA_TEX, 'block', '*.png')):
        name = os.path.basename(png)
        if name.startswith('soul_water'):
            tint(png, os.path.join(dst_blocks, name), WATER_TINT)
        else:
            copy(png, os.path.join(dst_blocks, name))
    for png in glob.glob(os.path.join(JAVA_TEX, 'item', '*.png')):
        copy(png, os.path.join(RP, 'textures', 'items', NS, os.path.basename(png)))
    for png in glob.glob(os.path.join(JAVA_TEX, 'mob_effect', '*.png')):
        copy(png, os.path.join(RP, 'textures', 'ui', NS, os.path.basename(png)))
    for layer, suffix in (('humanoid', '1'), ('humanoid_leggings', '2')):
        for png in glob.glob(os.path.join(JAVA_TEX, 'entity', 'equipment', layer, '*.png')):
            mat = os.path.basename(png)[:-4]
            copy(png, os.path.join(RP, 'textures', 'models', 'armor', NS, f'{mat}_{suffix}.png'))

    write_json(os.path.join(RP, 'textures', 'terrain_texture.json'), {
        'resource_pack_name': NS, 'texture_name': 'atlas.terrain', 'padding': 8, 'num_mip_levels': 4,
        'texture_data': {k: {'textures': v} for k, v in sorted(block_tex.items())}})
    write_json(os.path.join(RP, 'textures', 'item_texture.json'), {
        'resource_pack_name': NS, 'texture_name': 'atlas.items',
        'texture_data': {k: {'textures': v} for k, v in sorted(item_icons.items())}})
    flip = []
    for name in ('sift_portal', 'soul_water_still'):
        meta = read_json(os.path.join(JAVA_TEX, 'block', f'{name}.png.mcmeta'))['animation']
        flip.append({'flipbook_texture': f'textures/blocks/{NS}/{name}', 'atlas_tile': f'{NS}_{name}',
                     'ticks_per_frame': meta.get('frametime', 1), 'blend_frames': bool(meta.get('interpolate', False))})
    write_json(os.path.join(RP, 'textures', 'flipbook_textures.json'), flip)


def blocks_json(sounds):
    data = {'format_version': [1, 1, 0]}
    for bid, sound in sorted(sounds.items()):
        data[f'{NS}:{bid}'] = {'sound': sound}
    write_json(os.path.join(RP, 'blocks.json'), data)


# ------------------------------------------------------------------ language
def lang(entity_ids, extra):
    src = java_lang()
    out = {}
    for key, value in src.items():
        parts = key.split('.')
        if key.startswith(f'block.{NS}.') and len(parts) == 3:
            out[f'tile.{NS}:{parts[2]}.name'] = value
        elif key.startswith(f'item.{NS}.') and len(parts) == 3:
            name = parts[2]
            if name.endswith('_spawn_egg'):
                out[f'item.spawn_egg.entity.{NS}:{name[:-10]}.name'] = value
            out[f'item.{NS}:{name}.name'] = value
        elif key.startswith(f'entity.{NS}.') and len(parts) == 3:
            out[f'entity.{NS}:{parts[2]}.name'] = value
        else:
            out[key] = value
    # door and plants are placed by items that keep the block's name
    out.update(extra)
    lines = [f'{k}={v.replace(chr(10), " ")}' for k, v in out.items()]
    for d in (os.path.join(RP, 'texts'), os.path.join(BP, 'texts')):
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, 'en_US.lang'), 'w', encoding='utf-8') as f:
            f.write('\n'.join(lines) + '\n')
        write_json(os.path.join(d, 'languages.json'), ['en_US'])
    return out


# ------------------------------------------------------------------ sounds
CATEGORY = {'ambient': 'ambient', 'music': 'music', 'block': 'block'}
HOSTILE = {'sculk_prowler', 'seedling', 'nester', 'pollinator', 'sentinel', 'sprout', 'harmonizer', 'scavenger', 'monarch', 'sifter'}


def sound_name(java_event):
    return f'{NS}.{java_event}'


def sounds():
    src = read_json(os.path.join(JAVA_ASSETS, 'sounds.json'))
    defs = {}
    for event, spec in src.items():
        head = event.split('.')[0]
        if head == 'entity':
            cat = 'hostile' if event.split('.')[1] in HOSTILE else 'neutral'
        else:
            cat = CATEGORY.get(head, 'neutral')
        entries = []
        for s in spec['sounds']:
            s = {'name': s} if isinstance(s, str) else dict(s)
            path = s['name'].split(':', 1)[1]
            e = {'name': f'sounds/{NS}/{path}'}
            if 'volume' in s:
                e['volume'] = s['volume']
            if 'pitch' in s:
                e['pitch'] = s['pitch']
            if s.get('stream') or head == 'music':
                e['stream'] = True
            if 'weight' in s:
                e['weight'] = s['weight']
            entries.append(e)
        d = {'category': cat, 'sounds': entries}
        if head == 'music':
            d['min_distance'] = 0
        defs[sound_name(event)] = d
    write_json(os.path.join(RP, 'sounds', 'sound_definitions.json'), {'format_version': '1.20.20', 'sound_definitions': defs})
    for ogg in glob.glob(os.path.join(JAVA_ASSETS, 'sounds', '**', '*.ogg'), recursive=True):
        rel = os.path.relpath(ogg, os.path.join(JAVA_ASSETS, 'sounds'))
        copy(ogg, os.path.join(RP, 'sounds', NS, rel))
    return defs


# ------------------------------------------------------------------ title screen
def title_screen():
    pano = os.path.join(REPO, 'src', 'main', 'resources', 'assets', 'minecraft', 'textures', 'gui', 'title', 'background')
    for i in range(6):
        src = os.path.join(pano, f'panorama_{i}.png')
        if os.path.exists(src):
            copy(src, os.path.join(RP, 'textures', 'ui', f'panorama_{i}.png'))
    splash_src = os.path.join(REPO, 'src', 'main', 'resources', 'assets', 'minecraft', 'texts', 'splashes.txt')
    if os.path.exists(splash_src):
        with open(splash_src, encoding='utf-8') as f:
            lines = [l.strip() for l in f if l.strip()]
        write_json(os.path.join(RP, 'splashes.json'), {'splashes': lines})
