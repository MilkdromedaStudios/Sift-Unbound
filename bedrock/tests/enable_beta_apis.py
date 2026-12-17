# Sets the Beta APIs experiment in a Bedrock level.dat (8-byte header + little-endian NBT): python3 enable_beta_apis.py <world>/level.dat
import struct, sys
path = sys.argv[1]
raw = open(path, 'rb').read()
ver = struct.unpack('<i', raw[:4])[0]
data = raw[8:]
pos = 0
def rd(fmt):
    global pos
    v = struct.unpack_from('<' + fmt, data, pos); pos += struct.calcsize('<' + fmt); return v[0]
def rstr():
    global pos
    n = rd('H'); s = data[pos:pos + n].decode('utf8'); pos += n; return s
def payload(t):
    global pos
    if t == 1: return rd('b')
    if t == 2: return rd('h')
    if t == 3: return rd('i')
    if t == 4: return rd('q')
    if t == 5: return rd('f')
    if t == 6: return rd('d')
    if t == 7: n = rd('i'); v = data[pos:pos + n]; pos += n; return v
    if t == 8: return rstr()
    if t == 9:
        et = rd('b'); n = rd('i'); return (et, [payload(et) for _ in range(n)])
    if t == 10:
        out = []
        while True:
            tt = rd('b')
            if tt == 0: return out
            name = rstr(); out.append([tt, name, payload(tt)])
    if t == 11: n = rd('i'); return [rd('i') for _ in range(n)]
    if t == 12: n = rd('i'); return [rd('q') for _ in range(n)]
    raise ValueError(t)
rt = rd('b'); rname = rstr(); root = payload(rt)
def w(t, v):
    if t == 1: return struct.pack('<b', v)
    if t == 2: return struct.pack('<h', v)
    if t == 3: return struct.pack('<i', v)
    if t == 4: return struct.pack('<q', v)
    if t == 5: return struct.pack('<f', v)
    if t == 6: return struct.pack('<d', v)
    if t == 7: return struct.pack('<i', len(v)) + v
    if t == 8: b = v.encode(); return struct.pack('<H', len(b)) + b
    if t == 9: et, l = v; return struct.pack('<bi', et, len(l)) + b''.join(w(et, x) for x in l)
    if t == 10: return b''.join(struct.pack('<b', tt) + w(8, n) + w(tt, x) for tt, n, x in v) + b'\0'
    if t == 11: return struct.pack('<i', len(v)) + b''.join(struct.pack('<i', x) for x in v)
    if t == 12: return struct.pack('<i', len(v)) + b''.join(struct.pack('<q', x) for x in v)
def setk(comp, t, name, val):
    for e in comp:
        if e[1] == name: e[0] = t; e[2] = val; return
    comp.append([t, name, val])
exp = next((e for e in root if e[1] == 'experiments'), None)
if not exp: exp = [10, 'experiments', []]; root.append(exp)
setk(exp[2], 1, 'gametest', 1)
setk(exp[2], 1, 'experiments_ever_used', 1)
setk(exp[2], 1, 'saved_with_toggled_experiments', 1)
body = struct.pack('<b', rt) + w(8, rname) + w(rt, root)
open(path, 'wb').write(struct.pack('<ii', ver, len(body)) + body)
print('experiments:', [(e[1], e[2]) for e in exp[2]])
