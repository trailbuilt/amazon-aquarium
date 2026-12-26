# contact sheet: sheet.py out.png cols width img...
import sys
from PIL import Image
o,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); im=[Image.open(f).convert('RGB') for f in sys.argv[4:]]
h=max(int(i.height*w/i.width) for i in im); r=-(-len(im)//c); s=Image.new('RGB',(c*w,r*h))
for k,i in enumerate(im): s.paste(i.resize((w,int(i.height*w/i.width))),((k%c)*w,(k//c)*h))
s.save(o)
