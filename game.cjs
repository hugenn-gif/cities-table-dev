// Cities3D, Copyright (C) 2001-2009 Jason Fugate. GPL-2.0-or-later.
// Browser adaptation of StandardRules initial placement and resource handling.
const sides=require('./map.json'),{randomInt}=require('node:crypto')
const centers=[[0,0]],points=[],edges=[],tiles=[]
const dirs=[[2,0],[1,3],[-1,3],[-2,0],[-1,-3],[1,-3]]
for(let i=0;i<19;i++){
 const [x,y]=centers[i]
 sides[i].forEach((n,d)=>centers[n]=[x+dirs[d][0],y+dirs[d][1]])
 const vs=[[1,-1],[1,1],[0,2],[-1,1],[-1,-1],[0,-2]].map(([a,b])=>{
  let v=points.findIndex(p=>p[0]===x+a&&p[1]===y+b)
  return v<0?points.push([x+a,y+b])-1:v
 })
 vs.forEach((a,k)=>{let b=vs[(k+1)%6];if(!edges.some(e=>e.includes(a)&&e.includes(b)))edges.push([a,b])})
 tiles.push({x,y,vs})
}
function shuffle(a){
 for(let i=a.length-1;i;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]]}
 return a
}
// RuleGenerateChips::s34Chips, outer ring then inner ring then center.
const abc=[5,2,6,3,8,10,9,12,11,4,8,10,9,4,5,6,3,11]
function spiral(types,corner,direction){
 const order=[]
 for(let i=0;i<12;i++)order.push(7+(1+2*corner+i*direction+12)%12)
 for(let i=0;i<6;i++)order.push(1+(corner+i*direction+6)%6)
 order.push(0)
 const rolls=types.map(()=>0)
 let index=0
 for(const j of order)if(types[j]!==5)rolls[j]=abc[index++]
 return rolls
}
function start(r,randomize=shuffle){
 // Keep the socket, color and resume token together. Restores bypass start.
 randomize(r.list)
 const types=shuffle([0,0,0,0,1,1,1,2,2,2,2,3,3,3,3,4,4,4,5])
 const desert=types.indexOf(5)
 if(r.desert==='center'){[types[0],types[desert]]=[types[desert],types[0]]}
 if(r.desert==='outside'&&desert===0){
  const k=randomInt(1,19);[types[0],types[k]]=[types[k],types[0]]
 }
 let rolls
 if(r.layout==='abc'||r.layout==='spiral')rolls=spiral(types,randomInt(6),r.layout==='abc'?-1:randomInt(2)?1:-1)
 else do{
  const bag=shuffle([2,3,3,4,4,5,5,6,6,8,8,9,9,10,10,11,11,12])
  rolls=types.map(t=>t===5?0:bag.pop())
 }while(rolls.some((n,i)=>[6,8].includes(n)&&sides[i].some(j=>[6,8].includes(rolls[j]))))
 r.turn=0
 r.g={points,edges,tiles,types,rolls,houses:{},roads:{},round:0,phase:'home',dice:[],scores:r.list.map(()=>0)}
 r.list.forEach(p=>p.hand=[0,0,0,0,0])
 const g=r.g
 g.desert=r.desert||'random';g.layout=r.layout||'random';g.revealed=r.list.map(()=>0)
 g.mode=r.mode||'base';g.no7=r.no7||0;g.turnNo=0
 if(g.mode!=='base'){
  const j=types.indexOf(5)
  types[j]=g.mode==='volcano'?6:7
  rolls[j]=[2,3,4,5,9,10,11,12][randomInt(8)]
 }
 init(r);reports(r)
}
function free(g,v){return !g.houses[v]&&!edges.some(e=>e.includes(v)&&e.some(u=>g.houses[u]))}
const costs={road:[1,1,0,0,0],home:[1,1,1,1,0],city:[0,0,0,2,3]}
const prices={...costs,buy:[0,0,1,1,1]}
function plans(r,type){
 if(type==="road"&&r.g.left>0)return [{give:zero(),need:zero()}]
 const g=r.g,h=r.list[r.turn].hand,c=prices[type],b=bank(r)
 const need=c.map((n,k)=>Math.max(0,n-h[k])),give=zero(),choices=[]
 if(need.some((n,k)=>n>0&&n>b[k]))return choices
 function choose(k,left){
  if(!left){choices.push({give:give.slice(),need});return}
  if(k===5)return
  const price=rate(g,r.turn,k)
  for(let n=0;n<=left&&n*price<=Math.max(0,h[k]-c[k]);n++){
   give[k]=n*price;choose(k+1,left-n)
  }
  give[k]=0
 }
 choose(0,sum(need))
 return choices
}
function payments(r){
 if(r.g.phase!=='build')return {}
 return Object.fromEntries(Object.keys(prices).map(t=>[t,plans(r,t)]))
}
function detail(p){return p.detail??={gain:zero(),loss:zero(),blocked:zero()}}
function reports(r){
 return r.g.report??=r.list.map(()=>({gain:{},loss:{},blocked:0,empty:0,bought:{},played:[0,0,0,0,0],actions:0}))
}
function count(obj,key,n){obj[key]=(obj[key]||0)+n}
function options(r){
 const g=r.g,i=r.turn,h=r.list[i].hand
 const result={}
 for(const kind of Object.keys(costs)){
  const own=Object.values(g.houses).filter(x=>x.owner===i)
  if(kind==='road'&&Object.values(g.roads).filter(x=>x===i).length>=15)continue
  if(kind==='home'&&own.filter(x=>!x.city).length>=5)continue
  if(kind==='city'&&own.filter(x=>x.city).length>=4)continue
  if(!(kind==='road'&&g.phase==='roads')&&g.phase!==kind&&(g.phase!=='build'||!plans(r,kind).length))continue
  const owns=v=>g.houses[v]?.owner===i
  const linked=v=>edges.some((e,k)=>e.includes(v)&&g.roads[k]===i)
  result[kind]=(kind==='road'?edges:points).map((_,k)=>k).filter(k=>{
   if(kind==='city')return owns(k)&&!g.houses[k].city
   if(kind==='home')return free(g,k)&&(g.phase==='home'?!tiles.some((t,j)=>g.types[j]===6&&t.vs.includes(k)):linked(k))
   return g.roads[k]===undefined&&edges[k].some(v=>g.phase==='road'?g.last===v:owns(v)||(!g.houses[v]&&linked(v)))
  })
 }
 return result
}
const zero=()=>[0,0,0,0,0],sum=a=>a.reduce((x,y)=>x+y,0)
const resource=x=>Number.isInteger(x)&&x>=0&&x<5
const vector=a=>Array.isArray(a)&&a.length===5&&a.every(x=>Number.isInteger(x)&&x>=0&&x<=19)
const can=(h,a)=>a.every((x,j)=>h[j]>=x)
const change=(h,a,s=1)=>a.forEach((x,j)=>h[j]+=s*x)
function bank(r){const b=zero().fill(19);for(const p of r.list)change(b,p.hand,-1);return b}
const coast=edges.filter(e=>tiles.filter(t=>e.every(v=>t.vs.includes(v))).length===1)
coast.sort((a,b)=>{
 const angle=([a,b])=>Math.atan2(points[a][1]+points[b][1],points[a][0]+points[b][0])
 return angle(a)-angle(b)
})
function init(r){
 const ports=shuffle([0,1,2,3,4,5,5,5,5]).map((kind,i)=>({kind,vs:coast[[29,2,6,9,12,16,20,23,26][i]]}))
 r.deck=shuffle([...Array(14).fill(0),1,1,2,2,3,3,4,4,4,4,4])
 Object.assign(r.g,{ports,robber:r.g.types.indexOf(5),played:false,army:-1,longest:-1,knights:r.list.map(()=>0),remaining:25,bank:bank(r)})
 r.list.forEach(p=>{p.cards=zero();p.fresh=zero()})
}
function rate(g,i,k){
 let v=4
 for(const p of g.ports)if(p.vs.some(x=>g.houses[x]?.owner===i))v=Math.min(v,p.kind===k?2:p.kind===5?3:4)
 return v
}
function lengthOf(g,i){
 const links=new Map()
 edges.forEach(([a,b],k)=>{
  if(g.roads[k]!==i)return
  for(const v of [a,b]){
   if(!links.has(v))links.set(v,[])
   links.get(v).push([k,v===a?b:a])
  }
 })
 const used=new Set()
 function visit(v){
  if(used.size&&g.houses[v]&&g.houses[v].owner!==i)return 0
  let best=0
  for(const [k,w] of links.get(v))if(!used.has(k)){
   used.add(k);best=Math.max(best,1+visit(w));used.delete(k)
  }
  return best
 }
 return Math.max(0,...Array.from(links.keys(),visit))
}
function score(r){
 const g=r.g
 g.lengths=r.list.map((_,i)=>lengthOf(g,i))
 for(const [key,counts,min] of [['longest',g.lengths,5],['army',g.knights,3]]){
  const best=Math.max(...counts)
  if(best<min)g[key]=-1
  else if(counts[g[key]]!==best)g[key]=counts.indexOf(best)===counts.lastIndexOf(best)?counts.indexOf(best):-1
 }
 g.scores=r.list.map((_,i)=>(g.revealed?.[i]||0)+2*(Number(g.longest===i)+Number(g.army===i)))
 for(const a of Object.values(g.houses))g.scores[a.owner]+=a.city?2:1
 if(g.scores[r.turn]+r.list[r.turn].cards[4]>=10){
  g.phase='won';g.revealed??=r.list.map(()=>0)
  r.list.forEach((p,i)=>{
   g.scores[i]+=p.cards[4];g.revealed[i]+=p.cards[4]
   reports(r)[i].played[4]=g.revealed[i];p.cards[4]=0
  })
 }
}
function erupt(r,j,side=randomInt(6)){
 const g=r.g,v=tiles[j].vs[(side+4)%6],a=g.houses[v]
 g.eruption={v,side:side+1,result:'被害なし'}
 if(!a)return
 const name=r.list[a.owner].name
 if(a.city&&Object.values(g.houses).filter(x=>x.owner===a.owner&&!x.city).length<5){
  a.city=false;g.eruption.result=name+' の都市が開拓地に縮小'
 }else{
  delete g.houses[v];g.eruption.result=name+' の'+(a.city?'都市':'開拓地')+'が消滅'
 }
}
function nextGold(r){
 const g=r.g
 for(let d=0;d<r.list.length;d++){
  const j=(r.turn+d)%r.list.length
  if(g.gold[j]&&sum(bank(r))){g.phase='gold';g.chooser=j;return}
 }
 g.phase='build';g.chooser=-1
}
function produce(r,dice){
 const g=r.g
 g.eruption=null;g.gold=r.list.map(()=>0)
 g.dice=dice
 if(sum(dice)===7){
  g.roundId=r.step;g.discards=r.list.map(p=>sum(p.hand)>7?Math.floor(sum(p.hand)/2):0)
  g.phase=g.discards.some(Boolean)?'discard':'robber'
  return
 }
 const due=r.list.map(zero),b=bank(r)
 tiles.forEach(({vs},j)=>{
  if(g.rolls[j]!==sum(dice))return
  for(const v of vs){
   const a=g.houses[v]
   if(j===g.robber){if(a){
    reports(r)[a.owner].blocked+=a.city?2:1
    if(g.types[j]<5)detail(r.list[a.owner]).blocked[g.types[j]]+=a.city?2:1
   }continue}
   if(a&&g.types[j]>=6)g.gold[a.owner]+=a.city?2:1
   else if(a)due[a.owner][g.types[j]]+=a.city?2:1
  }
 })
 b.forEach((n,k)=>{
  const receivers=due.filter(d=>d[k])
  const enough=receivers.length===1||sum(due.map(d=>d[k]))<=n
  due.forEach((d,i)=>{
   const got=enough?Math.min(n,d[k]):0
   r.list[i].hand[k]+=got
   reports(r)[i].empty+=d[k]-got;detail(r.list[i]).blocked[k]+=d[k]-got
  })
 })
 const volcano=g.types.indexOf(6)
 if(volcano>=0&&g.rolls[volcano]===sum(dice))erupt(r,volcano)
 nextGold(r)
}
const sounds={roll:'RollDice',pass:'EndTurn',road:'PlaceRoad',home:'PlaceSettlement',city:'PlaceCity',buy:'BuyDevelopmentCard',robber:'PlaceRobber',steal:'StealACard',offer:'TradeOffer',counter:'TradeCounter',accept:'TradeAccept',reject:'TradeReject',refuse:'TradeRefuse',choose:'TradeSelect',trade:'TradeToBank'}
// Keep one reversible command outside the public board. The step only increases.
function undoLabel(r,actor){
 const u=r.undo
 if(!u||u.step!==r.step||actor!==r.turn||u.actor!==actor||r.g.offer||r.g.phase==='won')return
 return u.label
}
const resourceNames=['木','土','羊','麦','鉱']
const cardsJP=['騎士','街道建設','発見','独占','勝利点']
function amounts(v){return v.map((n,k)=>n?resourceNames[k]+'×'+n:'').filter(Boolean).join('、')}
function act(r,m,actor=r.turn){
 r.lines=[]
 delete r.draw
 const g=r.g,p=r.list[actor],previousLongest=g.longest
 if(!p)return false
 delete r.exchange
 if(m.type==='undo'){
  if(!undoLabel(r,actor))return false
  const u=r.undo
  r.lines.push(p.name+' が'+u.label+'を取り消しました')
  delete g.last;delete g.left;delete g.lengths
  Object.assign(g,u.board,{sound:'UndoAction',award:null,autoTrade:false})
  g.report[actor]=u.record
  p.hand=u.hand;p.detail=u.detail
  delete r.undo
  r.step++
  return true
 }
 const reversible=actor===r.turn&&!g.offer&&(
  (g.phase==='home'&&m.type==='home')||
  (g.phase==='roads'&&m.type==='road')||
  (g.phase==='build'&&['road','home','city','trade'].includes(m.type)))
 let pending
 if(reversible){
  const {phase,last,left,houses,roads,lengths,scores,bank}=g
  const label={home:'開拓地の建設',city:'都市への増築',road:'街道の建設',trade:'銀行・港との交換'}[m.type]
  pending=structuredClone({actor,label,board:{phase,last,left,houses,roads,lengths,scores,bank},record:reports(r)[actor],hand:p.hand,detail:p.detail})
 }
 if(!applyAction(r,m,actor))return false
 delete r.undo
 // Initial roads, hidden information, changes of award holder and wins are final.
 if(pending&&r.turn===actor&&!g.award&&g.phase!=='won'&&g.phase!=='roll'&&g.longest===previousLongest){
  pending.step=r.step
  if(g.autoTrade)pending.label+='（自動交換を含む）'
  r.undo=pending
 }
 return true
}
// Offers and all replies are stored from the current player's perspective.
function negotiate(r,m,actor){
 const {g,list,turn:i}=r,d=g.offer,me=list[actor],type=m.type
 if(type==='offer'){
  if(actor!==i||!validOffer(me,m)||d?.selected)return false
  const replies=list.map((p,j)=>{
   const prev=d?.replies[j]
   if(!prev?.give)return null
   return {...prev,status:matches(prev,m)?'accept':'counter'}
  })
  g.offer={id:r.step+1,from:i,give:m.give,want:m.want,replies}
  return true
 }
 if(!d||m.offerId!==d.id)return false
 if(actor===i&&type==='cancelOffer'){g.offer=null;return true}
 if(d.selected){
  const {partner,confirmed}=d.selected
  if(actor!==i&&actor!==partner)return false
  if(type==='back'){
   if(actor===partner)d.replies[actor]={status:'reject'}
   delete d.selected
   return true
  }
  if(type!=='confirm'||confirmed.includes(actor)||!list[partner].ws||!list[i].ws)return false
  const {give,want}=d.replies[partner],a=list[i].hand,b=list[partner].hand
  if(!can(a,give)||!can(b,want))return false
  confirmed.push(actor)
  if(confirmed.length===2){
   change(a,give,-1);change(a,want);change(b,want,-1);change(b,give)
   r.exchange={actor:i,partner,give,want}
   g.offer=null
  }
  return true
 }
 if(actor===i){
  const k=m.target,reply=d.replies[k]
  if(type!=='choose'||!Number.isInteger(k)||!reply?.give||!list[k].ws||
     !can(list[i].hand,reply.give)||!can(list[k].hand,reply.want))return false
  d.selected={id:r.step+1,partner:k,confirmed:[]}
  return true
 }
 if(g.refused?.includes(actor))return false
 if(type==='refuse'){
  g.refused??=[];g.refused.push(actor);d.replies[actor]=null
 }else if(type==='reject')d.replies[actor]={status:type}
 else if(type==='accept'&&can(me.hand,d.want)){
  d.replies[actor]={status:type,give:d.give,want:d.want}
 }else if(type==='counter'&&validOffer(me,m)){
  const reply={give:m.want,want:m.give}
  d.replies[actor]={...reply,status:matches(reply,d)?'accept':'counter'}
 }else return false
 return true
}
function matches(a,b){
 return a.give.every((n,k)=>n===b.give[k]&&a.want[k]===b.want[k])
}
function applyAction(r,m,actor){
 const {g,list}=r,i=r.turn,p=list[i],h=p.hand,k=m.target,t=m.type,b=bank(r),a=list[actor]
 if(!a||g.phase==='won'||typeof t!=='string')return false
 const before=list.map(q=>q.hand.slice()),phase=g.phase
 let sound=sounds[t],payment
 const freeRoad=t==='road'&&phase==='build'&&g.left>0
 if(phase==='build'&&!freeRoad&&Object.hasOwn(prices,t)){
  const choices=plans(r,t)
  payment=m.give===undefined&&choices.length===1?choices[0]:choices.find(x=>vector(m.give)&&x.give.every((v,j)=>v===m.give[j]))
  if(!payment)return false
 }
 function pay(){
  change(h,payment.give,-1);change(h,payment.need);change(h,prices[t],-1)
 }

 const resume=()=>g.phase=g.dice.length?'build':'roll'
 if(g.phase==='gold'){
  if(actor!==g.chooser||t!=='gold'||!resource(k)||!b[k])return false
  a.hand[k]++;g.gold[actor]--;nextGold(r)
 }else if(g.phase==='discard'){
  if(t!=='discard'||!g.discards[actor]||!vector(m.give)||sum(m.give)!==g.discards[actor]||!can(a.hand,m.give))return false
  change(a.hand,m.give,-1);g.discards[actor]=0
  if(!g.discards.some(Boolean))g.phase='robber'
 }else if(g.offer||t==='offer'){
  if(phase!=='build'||!negotiate(r,m,actor))return false
  if(r.exchange)sound='TradeExecute'
 }else if(actor!==i)return false
 else if(t==='roll'&&g.phase==='roll'){
  let dice
  do{dice=[randomInt(1,7),randomInt(1,7)]}while(sum(dice)===7&&g.turnNo<g.no7*list.length)
  g.counts??=Array(11).fill(0)
  g.counts[sum(dice)-2]++
  produce(r,dice)
  if(g.eruption)sound=g.eruption.result==='被害なし'?'VolcanicEruption':'VolcanicDestruction'
 }
 else if(t==='robber'&&g.phase==='robber'&&Number.isInteger(k)&&tiles[k]&&g.robber!==k){
  g.robber=k
  g.victims=list.flatMap((q,j)=>j!==i&&sum(q.hand)&&tiles[k].vs.some(v=>g.houses[v]?.owner===j)?[j]:[])
  if(g.victims.length)g.phase='steal';else resume()
 }else if(t==='skipSteal'&&g.phase==='steal'){
  sound='NoSteal';g.victims=[];resume()
 }else if(t==='steal'&&g.phase==='steal'&&g.victims.includes(k)){
  const other=list[k].hand
  let n=randomInt(sum(other))
  const x=other.findIndex(v=>(n-=v)<0)
  r.theft={from:k,to:i,kind:x}
  other[x]--;h[x]++;g.victims=[];resume()
 }else if(t==='pass'&&g.phase==='build'){
  change(p.cards,p.fresh);p.fresh=zero()
  g.refused=[];g.left=0;g.turnNo++;g.eruption=null;r.turn=(i+1)%list.length;g.phase='roll';g.dice=[];g.played=false
 }else if(t==='trade'&&g.phase==='build'&&resource(m.from)&&resource(k)&&m.from!==k&&b[k]>0&&h[m.from]>=rate(g,i,m.from)){
  const give=zero(),want=zero()
  give[m.from]=rate(g,i,m.from);want[k]=1
  r.exchange={actor:i,give,want,port:give[m.from]<4}
  h[m.from]-=give[m.from];h[k]++
 }else if(t==='buy'&&g.phase==='build'&&r.deck.length){
  pay()
  const card=r.deck.pop();r.draw={owner:i,name:cardsJP[card]};(card===4?p.cards:p.fresh)[card]++;g.remaining=r.deck.length
 }else if(t==='play'&&['roll','build'].includes(g.phase)&&(!g.played||k===4)&&resource(k)&&p.cards[k]){
  if(k===0){g.knights[i]++;g.phase='robber'}
  if(k===1){
   const prev=g.phase;g.phase='roads'
   const legal=options(r).road?.length
   g.phase=prev
   if(!legal)return false
   g.left=2
  }
  if(k===2){
   if(!vector(m.want)||sum(m.want)!==Math.min(2,sum(b))||!sum(m.want)||!can(b,m.want))return false
   change(h,m.want)
  }
  if(k===3){
   if(!resource(m.kind))return false
   list.forEach((q,j)=>{if(i!==j){h[m.kind]+=q.hand[m.kind];q.hand[m.kind]=0}})
  }
  if(k===4){g.revealed??=list.map(()=>0);g.revealed[i]++}
  sound=['PlaySoldierCard','PlayRoadBuildingCard','PlayYearOfPlentyCard','PlayMonopolyCard','PlayVPCard'][k]
  p.cards[k]--;if(k!==4)g.played=true
 }else if(Object.hasOwn(costs,t)&&options(r)[t]?.includes(k)){
  if(freeRoad)g.left--
  else if(g.phase==='build')pay()
  if(t==='road'){
   g.roads[k]=i
   if(g.phase==='roads'&&(--g.left===0||!options(r).road?.length)){g.left=0;resume()}
   if(g.phase==='road'){
    const n=list.length
    ++g.round
    r.turn=g.round<n?g.round:Math.max(0,2*n-1-g.round)
    g.phase=g.round===2*n?'roll':'home'
   }
  }else{
   if(t==='home'&&g.ports.some(port=>port.vs.includes(k)))sound='PlaceSettlementOnPort'
   g.houses[k]={owner:i,city:t==='city'}
   if(g.phase==='home'){
    if(g.round>=list.length)tiles.forEach(({vs},j)=>{if(vs.includes(k)&&g.types[j]<5)h[g.types[j]]++})
    g.last=k;g.phase='road'
   }
  }
 }else return false
 const say=text=>r.lines.push(a.name+' が'+text)
 if(t==='discard')say('資源を'+sum(m.give)+'枚破棄（'+amounts(m.give)+'）')
 if(t==='gold')say('金鉱で'+resourceNames[k]+'×1を選択')
 if(t==='pass')say('手番を終了しました')
 if(t==='play'){
  say(cardsJP[k]+(k===4?'カードを公開しました':'を使用しました'))
  if(k===2)say('発見で'+amounts(m.want)+'を獲得')
  if(k===3){
   const taken=before.flatMap((v,j)=>j!==i&&v[m.kind]?[list[j].name+'から'+v[m.kind]+'枚']:[])
   say(resourceNames[m.kind]+'を独占（'+(taken.join('、')||'獲得なし')+'）')
  }
 }
 if(!payment||!sum(payment.need)){
  const action={home:'開拓地を建設',road:'街道を建設',city:'都市に増築',buy:'発展カードを購入'}
  if(Object.hasOwn(action,t))say(action[t])
 }
 const records=reports(r)
 records[actor].actions++
 if(t==='play')count(records[i].played,k,1)
 g.autoTrade=!!payment&&sum(payment.need)>0
 if(g.autoTrade)r.exchange={actor:i,give:payment.give,want:payment.need,build:t}
 if(payment){
  const rec=records[i]
  change(detail(p).gain,payment.need)
  change(detail(p).loss,payment.give)
  change(detail(p).loss,prices[t])
  count(rec.bought,t,1)
  count(rec.loss,'buy',sum(prices[t]))
  count(rec.gain,'trade',sum(payment.need))
  count(rec.loss,'trade',sum(payment.give))
 }else{
  const source=({home:'board',roll:'board',gold:'board',confirm:'deal',discard:'seven',steal:'robber',trade:'trade',play:'dev'})[t]
  if(source)list.forEach((q,j)=>q.hand.forEach((n,l)=>{
   const delta=n-before[j][l]
   if(delta)detail(q)[delta>0?'gain':'loss'][l]+=Math.abs(delta)
   if(delta)count(delta>0?records[j].gain:records[j].loss,source,Math.abs(delta))
  }))
 }
 const {army,longest}=g
 score(r);g.bank=bank(r);g.sound=sound;g.award=g.army!==army&&g.army>=0?'LargestArmy':g.longest!==longest&&g.longest>=0?'LongestRoad':null
 for(const [prev,next,title] of [[army,g.army,'最大騎士力'],[longest,g.longest,'最長交易路']]){
  if(prev===next)continue
  if(prev>=0)r.lines.push(list[prev].name+' が'+title+'を失いました')
  if(next>=0)r.lines.push(list[next].name+' が'+title+'を獲得しました')
 }
 if(g.phase==='won')r.lines.push(list[r.turn].name+' が勝利しました')
 r.step++;return true
}
function validOffer(p,m){
 return vector(m.give)&&vector(m.want)&&sum(m.give)>0&&sum(m.want)>0&&can(p.hand,m.give)&&!m.give.some((x,k)=>x&&m.want[k])
}
// StandardRules: LogicHasPreRollCardDevCards and RuleRestartPreRoll.
// A face-down victory point also keeps the pre-roll choice open.
function autoRoll(r){
 if(r.g?.phase!=='roll')return false
 const p=r.list[r.turn]
 if(!p.ws||p.cards[4]>0||(!r.g.played&&p.cards.some(Boolean)))return false
 return act(r,{type:'roll'})
}
function cues(g){
 if(g.sound==='TradeExecute')return ['TradeExecute','TradeToBank']
 if(g.sound==='RollDice'&&g.phase==='discard')return ['RollDice','LoseCardsOn7']
 if(['VolcanicEruption','VolcanicDestruction'].includes(g.sound))return ['RollDice',g.sound]
 return [g.autoTrade?'TradeToBank':null,g.sound,g.award].filter(Boolean)
}
module.exports={spiral,undoLabel,payments,start,act,options,produce,score,rate,erupt,autoRoll,cues}

