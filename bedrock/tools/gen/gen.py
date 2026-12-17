"""Builds the Sift Unbound Bedrock add-on (behaviour pack + resource pack) from the Java mod's sources.

Usage:  python3 bedrock/tools/gen/gen.py
The scripts are bundled separately by `npm run build` (esbuild) into the behaviour pack.
"""
import os
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from common import BP, RP, NS, VERSION, MIN_ENGINE, UUIDS, BEDROCK, write_json, read_json, copy  # noqa: E402
import blocks  # noqa: E402
import items  # noqa: E402
import assets  # noqa: E402
import recipes  # noqa: E402
import entities  # noqa: E402
import client_fx  # noqa: E402

SCRIPT_DEPS = {'@minecraft/server': '2.9.0', '@minecraft/server-ui': '2.2.0'}
DESCRIPTION = 'The Sift Unbound: a new dimension behind the Warden Portal. Bedrock edition by MilkdromedaStudios.'


def clean():
    for pack in (BP, RP):
        if os.path.isdir(pack):
            for entry in os.listdir(pack):
                if entry == 'scripts':
                    continue  # bundled by esbuild
                p = os.path.join(pack, entry)
                shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)


def manifests():
    header = lambda uuid: {'name': 'pack.name', 'description': 'pack.description', 'uuid': uuid, 'version': VERSION,
                           'min_engine_version': MIN_ENGINE}
    write_json(os.path.join(BP, 'manifest.json'), {
        'format_version': 2,
        'header': header(UUIDS['bp_header']),
        'modules': [
            {'type': 'data', 'uuid': UUIDS['bp_data'], 'version': VERSION},
            {'type': 'script', 'language': 'javascript', 'uuid': UUIDS['bp_script'], 'version': VERSION, 'entry': 'scripts/main.js'},
        ],
        'dependencies': [{'uuid': UUIDS['rp_header'], 'version': VERSION}] +
                        [{'module_name': m, 'version': v} for m, v in SCRIPT_DEPS.items()],
        'metadata': {'authors': ['MilkdromedaStudios'], 'license': 'See LICENSE', 'product_type': 'addon'},
    })
    write_json(os.path.join(RP, 'manifest.json'), {
        'format_version': 2,
        'header': header(UUIDS['rp_header']),
        'modules': [{'type': 'resources', 'uuid': UUIDS['rp_resources'], 'version': VERSION}],
        'dependencies': [{'uuid': UUIDS['bp_header'], 'version': VERSION}],
        'metadata': {'authors': ['MilkdromedaStudios'], 'product_type': 'addon'},
    })
    icon = os.path.join(BEDROCK, '..', 'src', 'main', 'resources', 'assets', NS, 'icon.png')
    if os.path.exists(icon):
        copy(icon, os.path.join(BP, 'pack_icon.png'))
        copy(icon, os.path.join(RP, 'pack_icon.png'))


def ancient_city_loot():
    """Vanilla 1.26.70 ancient city chest table plus the mod's two extra pools."""
    src = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'vanilla', 'ancient_city.json')
    table = read_json(src)
    table['pools'].append({'rolls': 1, 'conditions': [{'condition': 'random_chance', 'chance': 0.12}],
                           'entries': [{'type': 'item', 'name': f'{NS}:echo_tuner', 'weight': 1}]})
    table['pools'].append({'rolls': 1, 'conditions': [{'condition': 'random_chance', 'chance': 0.23}],
                           'entries': [{'type': 'item', 'name': f'{NS}:chiseled_soulshale', 'weight': 1}]})
    write_json(os.path.join(BP, 'loot_tables', 'chests', 'ancient_city.json'), table)


def main():
    clean()
    manifests()
    block_defs, block_order, block_tex, block_sounds = blocks.write()
    item_defs, item_order, item_icons = items.write()
    entity_info = entities.write(item_icons)
    assets.textures(block_tex, item_icons)
    assets.blocks_json(block_sounds)
    extra_lang = {
        'pack.name': 'The Sift Unbound',
        'pack.description': DESCRIPTION,
    }
    extra_lang.update(entity_info.get('lang', {}))
    extra_lang.update(client_fx.write())
    assets.lang(entity_info['ids'], extra_lang)
    assets.sounds()
    assets.title_screen()
    n = recipes.write()
    ancient_city_loot()
    print(f'blocks: {len(block_defs)}  items: {len(item_defs)}  entities: {len(entity_info["ids"])}  recipes: {n}')


if __name__ == '__main__':
    main()
