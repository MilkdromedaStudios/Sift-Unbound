"""Shared paths and helpers for the Bedrock pack generator."""
import json, os, shutil, uuid

HERE = os.path.dirname(os.path.abspath(__file__))
BEDROCK = os.path.abspath(os.path.join(HERE, '..', '..'))
REPO = os.path.abspath(os.path.join(BEDROCK, '..'))
JAVA_ASSETS = os.path.join(REPO, 'src', 'main', 'resources', 'assets', 'sift_unbound')
JAVA_DATA = os.path.join(REPO, 'src', 'main', 'resources', 'data', 'sift_unbound')
BP = os.path.join(BEDROCK, 'packs', 'SiftUnbound_BP')
RP = os.path.join(BEDROCK, 'packs', 'SiftUnbound_RP')
NS = 'sift_unbound'
VERSION = [1, 0, 0]
FORMAT = '1.26.0'  # block, item and entity file format (Bedrock 26.0 and later)
MIN_ENGINE = [1, 26, 30]  # scripted custom dimensions are stable from 26.30

# fixed pack UUIDs, so updates replace the installed packs instead of adding new ones
UUIDS = {
    'bp_header': 'b6f1c2d0-5a1e-4c55-9b0e-51f7a1d00001',
    'bp_data': 'b6f1c2d0-5a1e-4c55-9b0e-51f7a1d00002',
    'bp_script': 'b6f1c2d0-5a1e-4c55-9b0e-51f7a1d00003',
    'rp_header': 'b6f1c2d0-5a1e-4c55-9b0e-51f7a1d00004',
    'rp_resources': 'b6f1c2d0-5a1e-4c55-9b0e-51f7a1d00005',
}


def nid(name):
    return name if ':' in name else f'{NS}:{name}'


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent='\t', ensure_ascii=False)
        f.write('\n')


def read_json(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def copy(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(src, dst)


def java_lang():
    return read_json(os.path.join(JAVA_ASSETS, 'lang', 'en_us.json'))
