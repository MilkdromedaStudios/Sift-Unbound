"""Items: tools, food, buckets, armour (with attachables), block placers and projectile items."""
import os
from common import BP, RP, NS, nid, write_json

ITEM_FORMAT = '1.26.70'
ITEMS = {}
ICONS = {}      # item_texture.json short name -> path
ORDER = []
ATTACHABLES = {}


def icon(name, path=None):
    key = f'{NS}_{name}'
    ICONS[key] = path or f'textures/items/{NS}/{name}'
    return key


def item(iid, components, *, category='items', group=None, hidden=False, icon_name=None, icon_path=None):
    desc = {'identifier': nid(iid), 'menu_category': {'category': 'none' if hidden else category}}
    if group and not hidden:
        desc['menu_category']['group'] = group
    comps = {
        'minecraft:icon': {'textures': {'default': icon(icon_name or iid, icon_path)}},
        'minecraft:display_name': {'value': f'item.{NS}:{iid}.name'},
    }
    comps.update(components)
    ITEMS[iid] = {'format_version': ITEM_FORMAT, 'minecraft:item': {'description': desc, 'components': comps}}
    if not hidden:
        ORDER.append(iid)


ARMOR = {
    # material: (base durability, {slot: protection}, enchantability, repair item)
    'sifter': (16, {'helmet': 2, 'chestplate': 5, 'leggings': 4, 'boots': 1}, 18, 'teal_sprouts'),
    'humbler': (24, {'helmet': 3, 'chestplate': 6, 'leggings': 5, 'boots': 2}, 12, 'husk_shell'),
    'monarch': (33, {'helmet': 3, 'chestplate': 8, 'leggings': 6, 'boots': 3}, 15, 'monarch_feather'),
}
ARMOR_PIECES = {
    'sifter': {'helmet': 'sifter_hood', 'chestplate': 'sifter_robe', 'leggings': 'sifter_leggings', 'boots': 'sifter_boots'},
    'humbler': {'helmet': 'humbler_antenna', 'chestplate': 'humbler_carapace', 'leggings': 'humbler_greaves', 'boots': 'humbler_tarsi'},
    'monarch': {'helmet': 'monarch_crown', 'chestplate': 'monarch_mantle', 'leggings': 'monarch_sash', 'boots': 'monarch_talons'},
}
DURABILITY_MUL = {'helmet': 11, 'chestplate': 16, 'leggings': 15, 'boots': 13}
SLOT = {'helmet': 'slot.armor.head', 'chestplate': 'slot.armor.chest', 'leggings': 'slot.armor.legs', 'boots': 'slot.armor.feet'}
ENCH_SLOT = {'helmet': 'armor_head', 'chestplate': 'armor_torso', 'leggings': 'armor_legs', 'boots': 'armor_feet'}
LAYER_VAR = {'helmet': 'helmet', 'chestplate': 'chest', 'leggings': 'leg', 'boots': 'boot'}
GROUP = {'helmet': 'minecraft:itemGroup.name.helmet', 'chestplate': 'minecraft:itemGroup.name.chestplate',
         'leggings': 'minecraft:itemGroup.name.leggings', 'boots': 'minecraft:itemGroup.name.boots'}


def armor():
    for material, (base, prot, ench, repair) in ARMOR.items():
        for slot, iid in ARMOR_PIECES[material].items():
            item(iid, {
                'minecraft:max_stack_size': 1,
                'minecraft:wearable': {'slot': SLOT[slot], 'protection': prot[slot]},
                'minecraft:durability': {'max_durability': base * DURABILITY_MUL[slot]},
                'minecraft:enchantable': {'slot': ENCH_SLOT[slot], 'value': ench},
                'minecraft:repairable': {'repair_items': [
                    {'items': [nid(repair)], 'repair_amount': 'context.other->q.remaining_durability + 0.05 * context.other->q.max_durability'},
                    {'items': [nid(iid)], 'repair_amount': 'context.other->q.remaining_durability + 0.12 * context.other->q.max_durability'}]},
                'minecraft:tags': {'tags': ['minecraft:is_armor', f'{NS}:{material}_armor']},
            }, category='equipment', group=GROUP[slot])
            layer = 'humanoid_leggings' if slot == 'leggings' else 'humanoid'
            texture = f'textures/models/armor/{NS}/{material}_{"2" if slot == "leggings" else "1"}'
            for player in (False, True):
                ident = nid(iid) + ('.player' if player else '')
                desc = {
                    'identifier': ident,
                    'materials': {'default': 'armor', 'enchanted': 'armor_enchanted'},
                    'textures': {'default': texture, 'enchanted': 'textures/misc/enchanted_actor_glint'},
                    'geometry': {'default': f'geometry.{"player" if player else "humanoid"}.armor.{slot}'},
                    'scripts': {'parent_setup': f'variable.{LAYER_VAR[slot]}_layer_visible = 0.0;'},
                    'render_controllers': ['controller.render.armor'],
                }
                if player:
                    desc['item'] = {nid(iid): "query.owner_identifier == 'minecraft:player'"}
                    desc['scripts']['animate'] = ['offset']
                    desc['animations'] = {'offset': f'animation.armor.{slot}.offset'}
                else:
                    desc['item'] = {nid(iid): "query.owner_identifier != 'minecraft:player'"}
                ATTACHABLES[ident] = {'format_version': '1.10.0', 'minecraft:attachable': {'description': desc}}


def build():
    item('echo_tuner', {
        'minecraft:max_stack_size': 1,
        'minecraft:durability': {'max_durability': 16},
        'minecraft:rarity': 'rare',
        'minecraft:hand_equipped': True,
        'minecraft:use_modifiers': {'use_duration': 0.05, 'movement_modifier': 1.0},
        f'{NS}:echo_tuner': {},
    }, category='equipment', group='minecraft:itemGroup.name.tools')
    item('soul_shard', {'minecraft:max_stack_size': 64})
    item('blub_jelly', {
        'minecraft:max_stack_size': 64,
        'minecraft:food': {'nutrition': 3, 'saturation_modifier': 0.4, 'can_always_eat': True},
        'minecraft:use_animation': 'eat',
        'minecraft:use_modifiers': {'use_duration': 1.6, 'movement_modifier': 0.35},
        f'{NS}:glow_food': {'duration': 200},
    }, group='minecraft:itemGroup.name.miscFood')
    item('soul_water_bucket', {
        'minecraft:max_stack_size': 1,
        'minecraft:liquid_clipped': True,
        'minecraft:use_modifiers': {'use_duration': 0.05, 'movement_modifier': 1.0},
        f'{NS}:ichor_bucket': {},
    }, group='minecraft:itemGroup.name.bucket')
    item('blub_bucket', {
        'minecraft:max_stack_size': 1,
        'minecraft:liquid_clipped': True,
        'minecraft:use_modifiers': {'use_duration': 0.05, 'movement_modifier': 1.0},
        f'{NS}:blub_bucket': {},
    }, group='minecraft:itemGroup.name.bucket')
    item('pollen_glob', {
        'minecraft:max_stack_size': 16,
        'minecraft:throwable': {'do_swing_animation': True, 'launch_power_scale': 1.0, 'max_launch_power': 1.0},
        'minecraft:projectile': {'projectile_entity': nid('pollen_glob')},
        'minecraft:cooldown': {'category': 'sift_unbound:pollen_glob', 'duration': 1.0, 'type': 'use'},
    })
    item('sentinel_quill', {'minecraft:max_stack_size': 64})
    item('monarch_feather', {'minecraft:max_stack_size': 64, 'minecraft:rarity': 'uncommon'})
    armor()
    # only the look of a Scavenger's soul bolt in flight
    item('soul_bolt', {'minecraft:max_stack_size': 64}, hidden=True)

    # block placers: plants and the door show a flat icon instead of a 3D block
    for bid, tex in (('short_sift_grass', 'short_sift_grass'), ('tall_sift_grass', 'tall_sift_grass_top'),
                     ('teal_sprouts', 'teal_sprouts'), ('lullaby_bloom', 'lullaby_bloom'), ('pallid_sapling', 'pallid_sapling')):
        item(bid, {
            'minecraft:block_placer': {'block': nid(bid), 'replace_block_item': True},
            'minecraft:max_stack_size': 64,
            'minecraft:display_name': {'value': f'tile.{NS}:{bid}.name'},
            'minecraft:tags': {'tags': ['plant', f'{NS}:{bid}']},
        }, category='nature', icon_name=bid, icon_path=f'textures/blocks/{NS}/{tex}')
    item('pallid_door', {
        'minecraft:block_placer': {'block': nid('pallid_door'), 'replace_block_item': True},
        'minecraft:max_stack_size': 64,
        'minecraft:display_name': {'value': f'tile.{NS}:pallid_door.name'},
        'minecraft:fuel': {'duration': 10},
    }, category='construction', group='minecraft:itemGroup.name.door')


def write():
    build()
    for iid, data in ITEMS.items():
        write_json(os.path.join(BP, 'items', f'{iid}.json'), data)
    for ident, data in ATTACHABLES.items():
        write_json(os.path.join(RP, 'attachables', ident.split(':')[1] + '.json'), data)
    return ITEMS, ORDER, ICONS
