import re,struct,zipfile,json,sys
with zipfile.ZipFile(sys.argv[1]) as z:
 b=z.read('trunk/Cities3D/distribute/data/maps.db')
 assert b[4:30]==b'Standard Settlers (III/IV)'
 sides=[struct.unpack_from('<6i',b,m.end()) for m in re.finditer(rb'Sides\x06\x00\x00\x00',b)][:37]
 assert len(sides)==37 and all(sides[j][(d+3)%6]==i for i,row in enumerate(sides) for d,j in enumerate(row) if j>=0)
 open('map.json','w').write(json.dumps(sides))
