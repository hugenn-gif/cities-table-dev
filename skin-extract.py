import sys,zipfile,struct,json,base64
from pathlib import Path
z=zipfile.ZipFile(sys.argv[1])
out={}
for group in ['skins/Standard/uibuttons','skins/Standard/uiicons','tex/Standard/uisplash','tex/Standard/uibuild','tex/Standard/uipoints','tex/Standard/uipointsdev','tex/Standard/uiicons','tex/Standard/uidevcard','tex/Standard/uirescard']:
 b=z.read('Cities Online/'+group+'.tex');i=5
 while i+4<=len(b):
  n=struct.unpack_from('<I',b,i)[0];i+=4
  if not n:break
  name=b[i:i+n].decode();i+=n
  size=struct.unpack_from('<I',b,i)[0];i+=4
  data=b[i:i+size];i+=size
  if 'uirescard' in group and name!='resback.bmp':continue
  out[name]=base64.b64encode(data).decode()

print(list(out))
Path('skin.json').write_text(json.dumps(out))
