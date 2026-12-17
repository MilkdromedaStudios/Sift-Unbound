"""Converts the Java mod's recipes (shaped, shapeless, stonecutting, smelting) to Bedrock recipes."""
import glob
import json
import os
from common import BP, NS, JAVA_DATA, read_json, write_json

UNLOCK = {'context': 'AlwaysUnlocked'}
# Java ids that differ on Bedrock
RENAME = {'minecraft:note_block': 'minecraft:noteblock'}


def tag_members(tag):
    ns, name = tag.split(':')
    path = os.path.join(JAVA_DATA, 'tags', 'item', f'{name}.json') if ns == NS else None
    if path and os.path.exists(path):
        return read_json(path)['values']
    raise ValueError(f'unknown item tag {tag}')


def expand(ingredient):
    """All concrete item ids an ingredient may be (tags expand to one recipe per member)."""
    if isinstance(ingredient, list):
        out = []
        for i in ingredient:
            out += expand(i)
        return out
    if isinstance(ingredient, dict):
        ingredient = ingredient.get('item') or ('#' + ingredient['tag'])
    if ingredient.startswith('#'):
        return tag_members(ingredient[1:])
    return [RENAME.get(ingredient, ingredient)]


def write():
    count = 0
    for path in sorted(glob.glob(os.path.join(JAVA_DATA, 'recipe', '*.json'))):
        name = os.path.basename(path)[:-5]
        r = read_json(path)
        kind = r['type']
        result = r['result']
        res = {'item': result['id'], 'count': result.get('count', 1)}
        variants = []
        if kind == 'minecraft:crafting_shaped':
            keys = {k: expand(v) for k, v in r['key'].items()}
            multi = [k for k, v in keys.items() if len(v) > 1]
            options = keys[multi[0]] if multi else [None]
            for opt in options:
                key = {k: {'item': (opt if k == (multi[0] if multi else None) else v[0])} for k, v in keys.items()}
                variants.append({'minecraft:recipe_shaped': {
                    'tags': ['crafting_table'], 'pattern': r['pattern'], 'key': key, 'result': res, 'unlock': UNLOCK}})
        elif kind == 'minecraft:crafting_shapeless':
            ings = [expand(i) for i in r['ingredients']]
            multi = [i for i, v in enumerate(ings) if len(v) > 1]
            options = ings[multi[0]] if multi else [None]
            for opt in options:
                lst = [{'item': (opt if multi and i == multi[0] else v[0])} for i, v in enumerate(ings)]
                variants.append({'minecraft:recipe_shapeless': {
                    'tags': ['crafting_table'], 'ingredients': lst, 'result': res, 'unlock': UNLOCK}})
        elif kind == 'minecraft:stonecutting':
            for ing in expand(r['ingredient']):
                variants.append({'minecraft:recipe_shapeless': {
                    'tags': ['stonecutter'], 'ingredients': [{'item': ing}], 'result': res, 'unlock': UNLOCK}})
        elif kind in ('minecraft:smelting', 'minecraft:blasting'):
            for ing in expand(r['ingredient']):
                variants.append({'minecraft:recipe_furnace': {
                    'tags': ['furnace'], 'input': {'item': ing}, 'output': res, 'unlock': UNLOCK}})
        else:
            raise ValueError(f'{name}: unsupported recipe type {kind}')
        for i, v in enumerate(variants):
            ident = f'{NS}:{name}' + (f'_{i}' if len(variants) > 1 else '')
            body = next(iter(v.values()))
            body = {'description': {'identifier': ident}, **body}
            write_json(os.path.join(BP, 'recipes', ident.split(':')[1] + '.json'),
                       {'format_version': '1.20.10', next(iter(v)): body})
            count += 1
    return count
