const server=require('./server.cjs'),assert=require('node:assert/strict'),WS=require('ws'),{once}=require('node:events')
server.listen(0,'127.0.0.1',async()=>{
 const host='127.0.0.1:'+server.address().port
 const sockets=[]
 async function client(){
  const ws=new WS('ws://'+host+'/room',{origin:'http://'+host})
  sockets.push(ws)
  await once(ws,'open')
  let ack=0
  return async(type,extra={})=>{
   return new Promise(resolve=>{
    function onMessage(data){
     const m=JSON.parse(data)
     if(m.ended||m.error||m.ack===ack){ws.off('message',onMessage);resolve(m)}
    }
    ws.on('message',onMessage)
    ws.send(JSON.stringify({type,...extra,ack:++ack}))
   })
  }
 }
 try{
  const a=await client(),b=await client()
  const {code,token}=await a('create',{name:'甲'})
  assert.equal((await b('join',{code,name:'乙'})).players.length,2)
  const observer=await client()
  const lobby=await observer('watch',{code})
  assert.equal(lobby.players.length,2)
  assert.equal(lobby.spectator,true)
  assert.ok((await observer('ready')).error)
  assert.ok((await b('settings',{layout:'abc'})).error)
  assert.ok((await a('start')).error)
  assert.ok((await observer('color',{color:5})).error)
  assert.ok((await b('color',{color:8})).error)
  assert.equal((await a('color',{color:5})).players[0].color,5)
  assert.ok((await b('color',{color:5})).error)
  assert.equal((await b('color',{color:7})).players[1].color,7)
  await b('ready')
  assert.ok((await b('color',{color:6})).error)
  await b('ready')
  assert.equal((await b('color',{color:6})).players[1].color,6)
  await b('ready')
  const configured=await a('settings',{layout:'abc',desert:'center'})
  assert.equal(configured.players[1].ready,false)
  await b('ready')
  let m=await a('start')
  assert.deepEqual(m.players.map(p=>p.color),[5,6])
  assert.ok((await a('color',{color:0})).error)
  assert.equal(m.g.types[0],5)
  assert.equal(m.g.layout,'abc')
  assert.ok((await b('pass',{step:0})).error)

  assert.equal(m.g.points.length,54)
  assert.equal(m.g.edges.length,72)
  assert.ok((await a('home',{step:0,target:-1})).error)
  const c=await client()
  assert.ok((await c('resume',{code,token:'wrong'})).error)
  m=await c('resume',{code,token})
  const initial=m
  m=await c('home',{step:m.step,target:m.options.home[0]})
  assert.ok(m.undoLabel)
  assert.ok((await b('undo',{step:m.step})).error)
  assert.ok((await observer('undo',{step:m.step})).error)
  assert.ok((await c('undo',{step:initial.step})).error)
  m=await c('undo',{step:m.step})
  assert.deepEqual(m.sounds,['UndoAction'])
  assert.equal(m.step,initial.step+2)
  assert.deepEqual(m.g.houses,initial.g.houses)
  assert.deepEqual(m.g.report,initial.g.report)
  assert.ok(!m.undoLabel)
  assert.ok((await c('undo',{step:m.step})).error)
  let who=c
  for(const i of [0,1,1,0]){
   assert.equal(m.turn,i)
   who=i?b:c
   for(const type of ['home','road']){
    const opts=require('./game.cjs').options({g:m.g,turn:i,list:[{hand:[]},{hand:[]}]})
    m=await who(type,{step:m.step,target:opts[type][0]})
    assert.ok(m.g);assert.equal(!!m.undoLabel,type==='home')
   }
  }
  assert.deepEqual(m.g.scores,[2,2])
  assert.ok(m.automatic)
  assert.deepEqual(m.sounds,['YourTurn','PlaceRoad','RollDice'])
  assert.equal(m.g.counts.reduce((x,y)=>x+y),1)
  assert.ok((await c('roll',{step:m.step})).error)
  assert.equal(m.g.dice.length,2)
  assert.ok(!m.g.deck&&!m.players.some(p=>p.hand||p.cards))
  if(m.g.phase==='robber'){
   m=await c('robber',{step:m.step,target:(m.g.robber+1)%19})
   if(m.g.phase==='steal')m=await c('steal',{step:m.step,target:m.g.victims[0]})
  }
  const late=await client(),view=await late('watch',{code})
  assert.equal(view.watching,2)
  assert.deepEqual(view.g.houses,m.g.houses)
  for(const key of ['token','hand','cards','fresh','detail','backup','rates','payments','deck','offer','bank']){
   assert.ok(!(key in view)&&!(key in view.g))
   assert.ok(!view.players.some(p=>key in p))
  }
  for(const type of ['chat','pass','trade','ready','join','resume','restore','create']){
   assert.ok((await late(type,{code,step:m.step,text:'test'})).error)
  }
  assert.ok((await observer('leave')).ended)
  const next=await c('pass',{step:m.step})
  assert.equal(next.turn,1);assert.equal(next.watching,1)
  assert.ok(next.automatic)
  assert.deepEqual(next.sounds,['EndTurn','RollDice'])
  assert.equal(next.g.counts.reduce((x,y)=>x+y),2)
  const backup=m.backup
  assert.ok((await b('leave')).ended)
  const d=await client()
  assert.ok((await d('resume',{code,token})).error)
  if(backup){
   assert.ok((await d('restore',{backup:'AAAA'+backup.slice(4)})).error)
   const restored=await d('restore',{backup})
   assert.deepEqual(restored.hand,m.hand)
   assert.deepEqual(restored.players.map(p=>p.color),[5,6])
   assert.equal(restored.step,m.step)
   assert.equal(restored.code,code)
   assert.deepEqual(restored.g.houses,m.g.houses)
  }
  console.log('OK')
 }finally{sockets.forEach(s=>s.terminate());server.close()}
})

