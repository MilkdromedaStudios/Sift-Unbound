"""Zips the two packs into dist/SiftUnbound.mcaddon (open it to import into Minecraft Bedrock)."""
import os
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACKS = os.path.join(ROOT, 'packs')
OUT = os.path.join(ROOT, 'dist', 'SiftUnbound.mcaddon')

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
    for pack in ('SiftUnbound_BP', 'SiftUnbound_RP'):
        base = os.path.join(PACKS, pack)
        for dirpath, _, files in os.walk(base):
            for f in sorted(files):
                full = os.path.join(dirpath, f)
                z.write(full, os.path.join(pack, os.path.relpath(full, base)))
print(f'wrote {os.path.relpath(OUT, ROOT)} ({os.path.getsize(OUT) // 1024} KiB)')
