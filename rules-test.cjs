const assert=require('node:assert/strict'),game=require('./game.cjs')
function setup(n=2){
 const r={list:Array.from({length:n},()=>({ws:true})),step:0}
 game.start(r)
 assert.equal(r.deck.length,25)
 assert.equal(new Set(r.g.ports.flatMap(p=>p.vs)).size,18)
 for(let j=0;j<2*n;j++){
  assert.equal(r.turn,j<n?j:2*n-1-j)
  for(const type of ['home','road'])assert.ok(game.act(r,{type,target:game.options(r)[type][0]}))
 }
 assert.ok(r.list.every(p=>p.hand.some(Boolean)))
 return r
}
for(const n of [2,3,4]){
 const r=setup(n),g=r.g
 game.produce(r,[1,1])
 r.list[0].hand.fill(10)
 for(const type of ['city','city'])assert.ok(game.act(r,{type,target:game.options(r)[type][0]}))
 assert.equal(g.scores[0],4)
 r.list[0].cards[4]=5
 game.score(r);assert.equal(g.phase,'build')
 r.deck=[4];assert.ok(game.act(r,{type:'buy'}))
 assert.equal(g.phase,'won');assert.equal(g.scores[0],10)
 assert.equal(game.act(r,{type:'pass'}),false)
 console.log(n,'players OK')
}
const r=setup(),[p,q]=r.list,g=r.g
const move=(type,extra={},actor=0)=>game.act(r,{type,offerId:g.offer?.id,...extra},actor)
p.hand=[8,0,0,0,0];q.hand=[0,9,0,0,0]
game.produce(r,[3,4])
assert.equal(g.phase,'discard')
assert.ok(!move('discard',{give:[3,0,0,0,0]}))
assert.ok(move('discard',{give:[4,0,0,0,0]}))
assert.ok(move('discard',{give:[0,4,0,0,0]},1))
assert.ok(!move('robber',{target:g.robber}))
const tile=g.tiles.findIndex((t,j)=>j!==g.robber&&t.vs.some(v=>g.houses[v]?.owner===1))
assert.ok(move('robber',{target:tile}))
assert.ok(move('steal',{target:1}));assert.ok(!move('undo'))
assert.equal(q.hand[1],4)
assert.ok(move('offer',{target:1,give:[1,0,0,0,0],want:[0,1,0,0,0]}))
assert.ok(!move('accept'))
assert.ok(move('counter',{give:[0,2,0,0,0],want:[2,0,0,0,0]},1))
assert.ok(move('choose',{target:1}))
assert.ok(move('confirm',{},1))
assert.deepEqual(p.hand,[4,1,0,0,0])
assert.ok(move('confirm'));assert.ok(!move('undo'));assert.deepEqual(game.cues(g),['TradeExecute','TradeToBank']);assert.deepEqual(p.hand,[2,3,0,0,0])
p.hand=[2,2,2,2,2];r.deck=[0]
assert.ok(move('buy'));assert.ok(!move('undo'));assert.ok(!move('play',{target:0}))
assert.ok(move('pass'));game.produce(r,[1,1]);assert.ok(move('pass',{},1))
g.knights[0]=2
assert.ok(move('play',{target:0}));assert.equal(g.army,0)
assert.ok(move('robber',{target:g.types.indexOf(5)}))
if(g.phase==='steal')assert.ok(move('steal',{target:1}));assert.ok(!move('undo'))
assert.equal(g.phase,'roll')
p.cards=[0,1,1,1,0];assert.ok(!move('play',{target:1}))
g.played=false;assert.ok(move('play',{target:1}))
assert.equal(g.phase,'roll')
game.produce(r,[1,1])
const beforeFree=p.hand.slice()
for(let j=0;j<2;j++)assert.ok(move('road',{target:game.options(r).road[0]}))
assert.equal(g.phase,'build')
assert.deepEqual(p.hand,beforeFree)
g.played=false;assert.ok(move('play',{target:2,want:[0,0,0,0,2]}))
g.played=false;assert.ok(move('play',{target:3,kind:1}));assert.equal(q.hand[1],0)
const test=setup();test.g.houses={};test.g.roads={0:0,1:0,2:0,3:0,4:0}
game.score(test);assert.equal(test.g.longest,0)
test.g.houses[test.g.edges[2][0]]={owner:1};game.score(test);assert.equal(test.g.longest,-1)
console.log('Robber, trades, cards and awards OK')
for(const mode of ['volcano','gold']){
 const r={mode,no7:2,step:0,list:[{name:'A',token:'a'},{name:'B',token:'b'}]}
 game.start(r)
 const g=r.g,j=g.types.indexOf(mode==='volcano'?6:7),v=g.tiles[j].vs[4]
 assert.ok([2,3,4,5,9,10,11,12].includes(g.rolls[j]))
 if(mode==='volcano')assert.ok(!game.options(r).home.includes(v))
 g.houses[v]={city:true,owner:0}
 const n=g.rolls[j]
 game.produce(r,[Math.floor(n/2),Math.ceil(n/2)])
 assert.equal(g.phase,'gold')
 assert.equal(g.gold[0],2)
 assert.ok(!game.act(r,{type:'gold',target:1},1))
 for(let i=0;i<2;i++)assert.ok(game.act(r,{type:'gold',target:1}))
 assert.equal(g.phase,'build')
 if(mode==='volcano'){
  g.houses[v]={city:true,owner:0}
  game.erupt(r,j,0);assert.equal(g.houses[v].city,false)
  game.erupt(r,j,0);assert.equal(g.houses[v],undefined)
 }
 for(let i=0;i<50;i++){
  g.phase='roll';game.act(r,{type:'roll'});assert.notEqual(g.dice[0]+g.dice[1],7)
 }
 console.log(mode,'OK')
}

for(let card=0;card<5;card++){
 const t=setup(),seat=t.list[0]
 seat.cards[card]=1
 assert.equal(game.autoRoll(t),false)
 assert.equal(t.g.phase,'roll')
 t.g.played=true
 assert.equal(game.autoRoll(t),card!==4)
 assert.equal(game.autoRoll(t),false)
}
const pending=setup()
pending.list[0].ws=null
assert.equal(game.autoRoll(pending),false)
pending.list[0].ws=true
assert.ok(game.autoRoll(pending))
assert.equal(game.autoRoll(pending),false)
for(const s of ['TradeAccept','TradeToBank','RollDice'])assert.ok(require('./media.json')[s+'.mp3'])
console.log('Automatic rolls and trade cues OK')
{
 const room=setup(),board=room.g
 board.phase='steal';board.victims=[1];board.dice=[4,3]
 const hands=room.list.map(p=>p.hand.slice())
 assert.equal(game.act(room,{type:'skipSteal'},1),false)
 assert.ok(game.act(room,{type:'skipSteal'},0))
 assert.equal(board.phase,'build')
 assert.deepEqual(room.list.map(p=>p.hand),hands)
 assert.deepEqual(game.cues(board),['NoSteal'])
 assert.equal(game.act(room,{type:'skipSteal'},0),false)
 assert.deepEqual(game.cues({sound:'PlaceRoad',award:'LongestRoad'}),['PlaceRoad','LongestRoad'])
 const fresh={list:[{ws:true},{ws:true}],step:0}
 game.start(fresh)
 const target=fresh.g.ports[0].vs[0]
 assert.ok(game.act(fresh,{type:'home',target}))
 assert.deepEqual(game.cues(fresh.g),['PlaceSettlementOnPort'])
 console.log('Port, awards and optional theft OK')
}
for(const rate of [2,3,4]){
 const room=setup(),g=room.g,p=room.list[0]
 g.phase='build'
 const v=+Object.keys(g.houses).find(v=>g.houses[v].owner===0)
 g.ports=rate===4?[]:[{vs:[v],kind:rate===2?0:5}]
 p.hand=[rate+1,0,0,0,0]
 const target=game.options(room).road[0]
 assert.deepEqual(game.payments(room).road,[{give:[rate,0,0,0,0],need:[0,1,0,0,0]}])
 assert.ok(game.act(room,{type:'road',target}))
 assert.deepEqual(p.hand,[0,0,0,0,0])
 assert.deepEqual(room.exchange,{actor:0,give:[rate,0,0,0,0],want:[0,1,0,0,0],build:'road'})
 assert.equal(g.report[0].loss.trade,rate)
 assert.equal(g.report[0].gain.trade,1)
 assert.equal(g.report[0].bought.road,1)
 assert.equal(game.cues(g)[0],'TradeToBank')
}
{
 const room=setup(),g=room.g,p=room.list[0]
 g.phase='build';g.ports=[]
 p.hand=[4,4,1,1,0]
 assert.equal(game.payments(room).buy.length,2)
 assert.equal(game.act(room,{type:'buy'}),false)
 assert.equal(game.act(room,{type:'buy',give:[1,0,0,0,0]}),false)
 assert.deepEqual(p.hand,[4,4,1,1,0])
 room.list[1].hand=[0,0,0,0,19]
 assert.equal(game.payments(room).buy.length,0)
 room.list[1].hand[4]=0
 assert.ok(game.act(room,{type:'buy',give:[4,0,0,0,0]}))
 assert.deepEqual(p.hand,[0,4,0,0,0])
 p.hand=[8,0,0,2,1]
 assert.ok(game.act(room,{type:'city',target:game.options(room).city[0]}))
 assert.deepEqual(p.hand,[0,0,0,0,0])
 assert.equal(g.report[0].gain.trade,3)
 assert.equal(g.report[0].loss.buy,8)
 assert.deepEqual(p.detail.loss,[12,0,1,3,4])
}
console.log('Auto trade and stats OK')
{
 const room=setup(),g=room.g,p=room.list[0]
 g.phase='build';g.ports=[];g.dice=[3,3]
 p.hand=[5,0,0,0,0]
 const before=structuredClone({report:g.report,detail:p.detail,roads:g.roads})
 const road=game.options(room).road[0]
 assert.ok(game.act(room,{type:'road',target:road}))
 assert.ok(g.autoTrade)
 const save=require('./save.cjs'),file=save.seal(room,0)
 if(file){
  const restored=save.unseal(file)
  assert.ok(game.act(restored,{type:'undo'}))
  assert.deepEqual(restored.list[0].hand,[5,0,0,0,0])
 }
 assert.ok(game.act(room,{type:'undo'}))
 assert.deepEqual(g.roads,before.roads)
 assert.deepEqual(g.report,before.report)
 assert.deepEqual(p.detail,before.detail)
 assert.deepEqual(p.hand,[5,0,0,0,0])
 assert.ok(game.act(room,{type:'trade',from:0,target:1}))
 assert.ok(game.act(room,{type:'road',target:road}))
 assert.ok(game.act(room,{type:'undo'}))
 assert.deepEqual(p.hand,[1,1,0,0,0])
 assert.ok(!game.act(room,{type:'undo'}))
 p.hand=[0,0,0,2,3]
 const home=game.options(room).city[0]
 assert.ok(game.act(room,{type:'city',target:home}))
 assert.ok(game.act(room,{type:'undo'}))
 assert.equal(g.houses[home].city,false)
 assert.deepEqual(p.hand,[0,0,0,2,3])
 p.hand=[4,0,0,0,0]
 assert.ok(game.act(room,{type:'trade',from:0,target:1}))
 assert.ok(game.act(room,{type:'undo'}))
 assert.deepEqual(p.hand,[4,0,0,0,0])
 g.houses={};g.roads={0:0,1:0,2:0,3:0};game.score(room)
 p.hand=[1,1,0,0,0]
 assert.ok(game.act(room,{type:'road',target:4}))
 assert.equal(g.longest,0)
 assert.ok(!game.act(room,{type:'undo'}))
}
console.log('Undo boundaries, state and statistics OK')
{
 const room=setup(3),g=room.g,[self,victim,other]=room.list
 g.phase='roll';self.cards[0]=1
 assert.ok(game.act(room,{type:'play',target:0}))
 assert.equal(g.phase,'robber')
 const j=g.tiles.findIndex((t,j)=>j!==g.robber&&g.rolls[j]>0)
 const [a,b,c]=g.tiles[j].vs
 g.houses={[a]:{owner:1,city:true},[b]:{owner:2},[c]:{owner:0}}
 victim.hand=[0,0,1,0,0];other.hand=[0,0,0,0,0];self.hand=[0,0,0,0,0]
 assert.ok(!game.act(room,{type:'robber',target:g.robber}))
 assert.ok(game.act(room,{type:'robber',target:j}))
 assert.deepEqual(g.victims,[1])
 assert.ok(!game.act(room,{type:'steal',target:2}))
 assert.ok(game.act(room,{type:'steal',target:1}))
 assert.deepEqual(room.theft,{from:1,to:0,kind:2})
 assert.equal(g.phase,'roll')
 assert.equal(self.hand[2],1)
 assert.equal(victim.hand[2],0)
 const n=g.rolls[j]
 game.produce(room,[Math.floor(n/2),Math.ceil(n/2)])
 assert.equal(victim.hand.reduce((a,b)=>a+b),0)
 assert.equal(g.report[1].blocked,2)
}
console.log('Robber, knight, eligible victims and blocked city OK')
{
 const room=setup(4),player=room.list[0],board=room.g
 assert.deepEqual(player.cards.map((_,k)=>room.deck.filter(c=>c===k).length),[14,2,2,2,5])
 board.phase='build';player.hand.fill(3);room.deck=[4]
 assert.ok(game.act(room,{type:'buy'}))
 assert.ok(game.act(room,{type:'play',target:4}))
 assert.equal(board.scores[0],3);assert.equal(board.played,false)
 player.cards[3]=1
 room.list.forEach((p,i)=>p.hand[1]=i)
 assert.ok(game.act(room,{type:'play',target:3,kind:1}))
 assert.deepEqual(room.list.map(p=>p.hand[1]),[6,0,0,0])
 player.cards[4]=1
 assert.ok(game.act(room,{type:'play',target:4}))
 assert.equal(board.report[0].played[4],2);assert.equal(board.scores[0],4)
 assert.equal(board.played,true)
}
{
 const room=setup(),[a,b]=room.list
 a.cards[2]=1;a.hand.fill(0);b.hand=[19,19,19,19,18]
 assert.ok(!game.act(room,{type:'play',target:2,want:[0,0,0,0,2]}))
 assert.ok(game.act(room,{type:'play',target:2,want:[0,0,0,0,1]}))
 assert.equal(a.hand[4],1)
}
{
 const room=setup()
 room.list[0].cards[1]=1
 assert.ok(game.act(room,{type:'play',target:1}))
 game.produce(room,[1,1])
 assert.ok(game.act(room,{type:'road',target:game.options(room).road[0]}))
 assert.ok(game.act(room,{type:'undo'}))
 assert.equal(room.g.left,2)
 assert.ok(game.act(room,{type:'pass'}));assert.equal(room.g.left,0)
 for(let j=0;j<19;j++)for(let c=0;c<6;c++)for(const d of [-1,1]){
  const rolls=game.spiral(Array.from({length:19},(_,i)=>i===j?5:0),c,d)
  assert.equal(rolls[j],0)
  const red=room.g.tiles.filter((_,i)=>[6,8].includes(rolls[i]))
  assert.equal(red.length,4);assert.equal(new Set(red.flatMap(t=>t.vs)).size,24)
 }
}

{
 const room=setup(4),g=room.g
 g.phase='build'
 const give=[1,0,0,0,0],want=[0,1,0,0,0]
 room.list.forEach(p=>p.hand=[3,3,0,0,0])
 const go=(actor,type,extra={})=>game.act(room,{type,offerId:g.offer?.id,...extra},actor)
 assert.ok(go(0,'offer',{give,want}))
 const offerId=g.offer.id
 assert.ok(go(1,'accept'));assert.ok(go(2,'reject'))
 assert.ok(go(3,'counter',{give:[0,2,0,0,0],want:give}))
 assert.ok(!go(0,'choose',{target:2}))
 assert.ok(go(0,'offer',{give,want:[0,3,0,0,0]}))
 assert.deepEqual(g.offer.replies.map(x=>x?.status),[undefined,'counter',undefined,'counter'])
 assert.ok(!go(1,'accept',{offerId}))
 assert.ok(go(2,'refuse'));assert.ok(!go(2,'accept'))
 assert.ok(go(0,'choose',{target:1}));assert.ok(go(0,'confirm'))
 assert.ok(!go(0,'confirm'));assert.ok(!go(3,'confirm'));assert.ok(go(1,'back'))
 assert.ok(go(0,'choose',{target:3}));assert.ok(go(3,'confirm'));assert.ok(go(0,'confirm'))
 assert.deepEqual(room.list.map(p=>p.hand.slice(0,2)),[[2,5],[3,3],[3,3],[4,1]])
 assert.equal(g.report[0].gain.deal,2);assert.equal(g.report[3].loss.deal,2)
 assert.ok(!go(0,'undo'));assert.ok(go(0,'pass'));assert.deepEqual(g.refused,[])
}
{
 const room=setup(4),g=room.g
 room.list.forEach((p,i)=>{p.hand.fill(0);p.hand[i]=7+i})
 game.produce(room,[4,3]);g.sound='RollDice'
 assert.deepEqual(game.cues(g),['RollDice','LoseCardsOn7'])
 assert.deepEqual(g.discards,[0,4,4,5])
 for(const j of [2,3,1]){
  const give=[0,0,0,0,0];give[j]=g.discards[j]
  assert.ok(game.act(room,{type:'discard',give},j))
  assert.deepEqual(game.cues(g),[])
  assert.ok(room.lines[0].includes('破棄（'+'木土羊麦鉱'[j]+'×'+give[j]+'）'))
 }
 assert.equal(g.phase,'robber')
}
for(const rate of [2,3,4]){
 const room=setup(),g=room.g
 g.phase='build';room.list[0].hand=[4,0,0,0,0]
 const v=+Object.keys(g.houses).find(v=>g.houses[v].owner===0)
 g.ports=rate===4?[]:[{vs:[v],kind:rate===2?0:5}]
 assert.ok(game.act(room,{type:'trade',from:0,target:1}))
 assert.deepEqual(room.exchange,{actor:0,give:[rate,0,0,0,0],want:[0,1,0,0,0],port:rate<4})
 assert.ok(game.act(room,{type:'undo'}));assert.equal(room.exchange,undefined)
}
console.log('Group offers, two confirmations, seven and exchange details OK')

for(const qty of [0,2]){
 const room=setup(3),g=room.g
 room.list.forEach((p,i)=>{p.name='ABC'[i];p.hand=[0,0,0,i*qty,0]})
 room.list[0].cards[3]=1
 assert.ok(game.act(room,{type:'play',target:3,kind:3}))
 assert.match(room.lines[0],/A が独占を使用/)
 assert.ok(room.lines[1].includes(qty?'麦を独占（Bから2枚、Cから4枚）':'麦を独占（獲得なし）'))
 assert.equal(room.list[0].hand[3],3*qty)
}
{
 const room=setup(),p=room.list[0]
 p.cards[2]=1
 assert.ok(game.act(room,{type:'play',target:2,want:[0,1,1,0,0]}))
 assert.match(room.lines[1],/発見で土×1、羊×1/)
}
console.log('Discard, Monopoly and Year of Plenty logs OK')
