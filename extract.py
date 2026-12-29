import struct,zipfile,base64,json,sys
z=zipfile.ZipFile(sys.argv[1])
files={}
for section in ['glseaports','gltilestandard','uicardsdev','uidice','uirescard','glchips','gltilevolcano','gltilegold','glroad','glcity','glsettlement']:
 b=z.read('Cities Online/tex/Standard/'+section+'.tex')
 assert b.startswith(b'Tex3D')
 i=5
 while i+4<=len(b):
  n=struct.unpack_from('<I',b,i)[0];i+=4
  if not n:break
  name=b[i:i+n].decode();i+=n
  size=struct.unpack_from('<I',b,i)[0];i+=4
  data=b[i:i+size];i+=size
  if section=='glseaports':
   if name!='randomport.jpg':files['harbor-'+name]=data
  elif name!='randomport.jpg' and name not in ['side.jpg','resback.bmp','any.bmp']:
   files[name]=data
for name in 'PlayVPCard UndoAction PlayerJoin PlayerLeave ChatMessageReceived YourTurn NoSteal PlaceSettlementOnPort WinGame LoseGame BuyDevelopmentCard EndTurn PlaceCity PlaceRoad PlaceRobber PlaceSettlement PlayMonopolyCard PlayRoadBuildingCard PlaySoldierCard PlayYearOfPlentyCard RollDice StealACard TradeExecute TradeReject TradeSelect TradeAccept TradeOffer TradeCounter TradeRefuse TradeToBank LoseCardsOn7 LargestArmy LongestRoad VolcanicEruption VolcanicDestruction'.split():
 files[name+'.mp3']=z.read('Cities Online/sounds/Standard/'+name+'.mp3')
print([(n,len(d),d[:2]) for n,d in files.items()][:15])
print(len(files),sum(map(len,files.values())))
json.dump({k:base64.b64encode(v).decode() for k,v in files.items()},open('media.json','w'))
