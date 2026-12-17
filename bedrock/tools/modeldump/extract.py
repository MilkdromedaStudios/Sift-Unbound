"""Builds ModelDump.java from the mod's client model classes: each createBodyLayer() (and the static constants it uses)
copied verbatim, so the Bedrock geometry comes from the very code the Java mod runs."""
import re, sys, os, glob
src = sys.argv[1]
methods = []
for f in sorted(glob.glob(os.path.join(src, '*Model.java'))):
    name = os.path.basename(f)[:-len('Model.java')]
    text = open(f).read()
    consts = re.findall(r'(?:private |public )?static final (?:int|float) [A-Z_]+ = [^;]+;', text)
    i = text.index('public static LayerDefinition createBodyLayer()')
    j = text.index('{', i)
    depth, k = 0, j
    while True:
        if text[k] == '{': depth += 1
        elif text[k] == '}':
            depth -= 1
            if depth == 0: break
        k += 1
    body = text[j:k + 1]
    cls = 'M' + name
    methods.append((name, cls, consts, body))
out = ['import java.util.*;', 'public class ModelDump {', '\tpublic static void main(String[] a) {', '\t\tStringBuilder sb = new StringBuilder("{");']
for n, (name, cls, consts, body) in enumerate(methods):
    out.append('\t\tsb.append("%s\\"%s\\":").append(%s.createBodyLayer().json());' % (',' if n else '', name, cls))
out += ['\t\tSystem.out.println(sb.append("}"));', '\t}', '}']
for name, cls, consts, body in methods:
    out.append('class %s {' % cls)
    out += ['\t' + c.replace('private ', '').replace('public ', '') for c in consts]
    out.append('\tstatic LayerDefinition createBodyLayer() ' + body)
    out.append('}')
open('ModelDump.java', 'w').write('\n'.join(out))
