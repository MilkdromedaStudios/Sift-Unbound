import json,sys,collections
from PIL import Image
d=json.load(open(sys.argv[1])); n=d['n']
C=[(240,110,140),(200,120,60),(150,220,245),(220,200,140),(200,40,60),(60,200,190)]
img=Image.new('RGB',(n,n)); hs=[]
for k,(b,h) in enumerate(d['out']):
  hs.append(h); f=0.45+0.55*max(0,min(1,(h-40)/60))
  col=C[b] if h>=52 else (30,90,100)
  img.putpixel((k%n,k//n),tuple(int(v*f) for v in col))
img.resize((n*int(sys.argv[3]),n*int(sys.argv[3])),Image.NEAREST).save(sys.argv[2])
cnt=collections.Counter(b for b,h in d['out'])
print({['meadows','canyons','grove','husk','hills','wet'][k]:round(v/len(hs)*100,1) for k,v in sorted(cnt.items())}, 'h min/max/mean',min(hs),max(hs),round(sum(hs)/len(hs),1), 'below sea %', round(sum(h<52 for h in hs)/len(hs)*100,1))
