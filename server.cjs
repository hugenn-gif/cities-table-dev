const game=require('./game.cjs')
const http=require('node:http'), {randomBytes}=require('node:crypto')
const {WebSocketServer}=require('ws')
const html=require('node:fs').readFileSync(__dirname+'/index.html')
const media={...require('./media.json'),...require('./skin.json')}
const css=require('node:fs').readFileSync(__dirname+'/skin.css')
const save=require('./save.cjs')
const scripts={'/three.js':require('node:fs').readFileSync(__dirname+'/node_modules/three/build/three.module.min.js'),'/scene.js':require('node:fs').readFileSync(__dirname+'/scene.js')}
const rooms=new Map()
const server=http.createServer((req,res)=>{
 if(req.url==='/skin.css'){res.writeHead(200,{'Content-Type':'text/css; charset=utf-8'});return res.end(css)}
 if(Object.hasOwn(scripts,req.url)){
  res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache'})
  return res.end(scripts[req.url])
 }
 const key=req.url.slice(7)
 if(req.url.startsWith('/media/')&&Object.hasOwn(media,key)){
  res.writeHead(200,{'Content-Type':({jpg:'image/jpeg',png:'image/png',bmp:'image/bmp',mp3:'audio/mpeg'})[key.split('.').pop()],'Cache-Control':'public, max-age=86400'})
  return res.end(Buffer.from(media[key],'base64'))
 }
 if(req.url!=='/'){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','X-Frame-Options':'DENY'})
 res.end(html)
})
const wss=new WebSocketServer({server,path:'/room',maxPayload:26000,verifyClient:({origin,req})=>['https://','http://'].some(p=>origin===p+req.headers.host)})
function send(ws,obj){if(ws?.readyState===1)ws.send(JSON.stringify(obj))}
function settings(m){
 return {mode:['volcano','gold'].includes(m.mode)?m.mode:'base',no7:[1,2,3].includes(m.no7)?m.no7:0,
  layout:['abc','spiral'].includes(m.layout)?m.layout:'random',desert:['center','outside'].includes(m.desert)?m.desert:'random'}
}
function lobby(r){
 if(r.g)return {}
 return {layout:r.layout,desert:r.desert,viewers:Array.from(r.viewers||[],v=>v.displayName)}
}
function publicPlayers(r){
 return r.list.map(p=>({name:p.name,color:p.color,online:!!p.ws,ready:p.ready,count:p.hand?.reduce((a,b)=>a+b,0),dev:p.cards?.reduce((a,b,k)=>a+b+p.fresh[k],0)}))
}
const visibleKeys='points edges tiles types rolls houses roads phase dice scores mode no7 layout desert revealed ports robber army longest knights remaining lengths counts eruption report'.split(' ')
function theftNotice(r,i){
 if(!r.theft)return
 const {from,to,kind}=r.theft
 return i===from||i===to?{from,to,kind}:{from,to}
}
function watchState(r,ws,ack,sounds=[],automatic=false){
 const g=r.g&&Object.fromEntries(visibleKeys.map(k=>[k,r.g[k]]))
 send(ws,{...lobby(r),lines:r.lines,exchange:r.exchange,theft:theftNotice(r,-1),spectator:true,ack,sounds,automatic,g,options:{},id:-1,code:r.code,mode:r.mode||g?.mode,no7:r.no7??g?.no7,turn:r.turn,step:r.step,players:publicPlayers(r),watching:r.viewers.size})
}
function countViewers(r){
 const notice={...lobby(r),viewerCount:r.viewers.size}
 for(const x of r.list)send(x.ws,notice)
 for(const ws of r.viewers)send(ws,notice)
}
function endRoom(r){
 for(const ws of r.viewers||[])send(ws,{ended:true})
 r.viewers?.clear()
 rooms.delete(r.code)
}
// Simultaneous replies are independent until the trader selects a partner.
function currentAction(r,m,actor){
 if(m.step===r.step)return true
 const g=r.g,d=g.offer
 if(g.phase==='discard')return m.type==='discard'&&m.roundId===g.roundId
 if(!d||d.id!==m.offerId||!Number.isInteger(m.step)||m.step<d.id||m.step>r.step)return false
 if(d.selected)return m.type==='confirm'&&m.selection===d.selected.id
 return actor!==r.turn&&['counter','accept','reject','refuse'].includes(m.type)
}
function update(r,from,ack,changed=false,notice){
 const sounds=changed?game.cues(r.g):[]
 const newTurn=changed&&(r.g.sound==='EndTurn'||(r.g.phase==='roll'&&r.g.sound==='PlaceRoad'&&!r.g.played))
 // An automatic roll is a second action in the same broadcast.
 const lines=r.lines||[],draw=r.draw
 const automatic=game.autoRoll(r)
 if(automatic)lines.push(...r.lines)
 r.lines=lines
 if(automatic)sounds.push(...game.cues(r.g))
 const players=publicPlayers(r)
 for(const viewer of r.viewers||[])watchState(r,viewer,undefined,sounds,automatic)
 r.list.forEach((p,i)=>send(p.ws,{...lobby(r),lines:r.lines,exchange:r.exchange,theft:theftNotice(r,i),drawn:draw?.owner===i?draw.name:undefined,watching:r.viewers?.size||0,sounds:[
  ...(notice&&p.ws!==from?[notice]:[]),
  ...(newTurn&&i===r.turn?['YourTurn']:[]),...sounds,
  ...(changed&&r.g.phase==='won'?[i===r.turn?'WinGame':'LoseGame']:[])
 ],automatic,ack:p.ws===from?ack:undefined,undoLabel:r.g&&game.undoLabel(r,i),backup:save.seal(r,i),mode:r.mode||r.g?.mode,no7:r.no7??r.g?.no7,code:r.code,id:i,players,turn:r.turn,step:r.step,token:p.token,g:r.g,hand:p.hand,detail:p.detail,cards:p.cards,fresh:p.fresh,rates:p.hand?.map((_,k)=>game.rate(r.g,i,k)),payments:r.turn===i&&!r.g.offer?game.payments(r):{},options:r.turn===i&&!r.g.offer?game.options(r):{}}))
 delete r.exchange;delete r.theft;delete r.lines;delete r.draw
}
wss.on('connection',ws=>{
 let r,p,watching=false,count=0,last=Date.now()
 const fail=error=>send(ws,{error})
 ws.on('error',()=>ws.terminate())
 ws.on('message',data=>{
  if(Date.now()-last>1000){count=0;last=Date.now()}
  if(++count>20)return ws.close(1008)
  let m
  try{m=JSON.parse(data)}catch{return fail('形式エラー')}
  if(!m||typeof m.type!=='string')return fail('形式エラー')
  if(watching){
   if(m.type!=='leave')return fail('観戦中は操作できません')
   watching=false
   if(r.viewers.delete(ws))countViewers(r)
   send(ws,{ended:true});return ws.close()
  }
  if(!p&&m.type==='watch'){
   r=rooms.get(m.code)
   if(!r)return fail('部屋が見つかりません。招待コードを確認してください')
   ws.displayName=typeof m.name==='string'&&m.name.trim()?m.name.trim().slice(0,16):'観戦者 '+(r.viewerSerial=(r.viewerSerial||0)+1)
   watching=true
   r.viewers??=new Set()
   r.viewers.add(ws)
   watchState(r,ws,m.ack);countViewers(r);return
  }
  if(p&&p.ws!==ws)return ws.close()
  let changed=false
  if(!p){
   if(m.type==='restore'){
    const saved=save.unseal(m.backup)
    if(!saved)return fail('保存データを読み込めません。元のサイトとファイルを確認してください。')
    r=rooms.get(saved.code)
    if(!r){
     if(rooms.size>=200)return fail('満室です')
     r=saved;rooms.set(r.code,r)
    }
    const seat=r.list[saved.id]
    if(!seat||seat.token!==saved.list[saved.id].token)return fail('以前の席に復帰できません')
    p=seat;p.ws?.close(4001);p.ws=ws
   }else if(m.type==='resume'){
    r=rooms.get(m.code)
    p=r?.list.find(x=>x.token===m.token)
    if(!p)return fail('席の有効期限が切れました')
    p.ws?.close(4001)
    p.ws=ws
   }else{
    const name=typeof m.name==='string'?m.name.trim():''
    if(!name||name.length>16)return fail('名前を1〜16文字で入力してください')
    if(m.type==='create'){
     if(rooms.size>=200)return fail('満室です')
     let code
     do{code=randomBytes(4).toString('hex').toUpperCase()}while(rooms.has(code))
     r={code,list:[],turn:-1,step:0,...settings(m)}
     rooms.set(code,r)
    }else if(m.type==='join')r=rooms.get(m.code)
    else return fail('先に入室してください')
    if(!r||r.turn>=0||r.list.length>=4)return fail('部屋がないか、入室できません')
    if(r.list.some(x=>x.name===name))return fail('名前が重複しています')
    p={name,ws,ready:false,token:randomBytes(24).toString('hex')}
    p.color=[1,3,2,0,4,5,6,7].find(c=>!r.list.some(q=>q.color===c))
    r.list.push(p)
   }
  }else if(m.type==='chat'){
   if(typeof m.text!=='string'||m.text.length>180||!m.text.trim()||Date.now()-(p.said||0)<700)return
   p.said=Date.now()
   for(const viewer of r.viewers||[])send(viewer,{notify:true,chat:{from:p.name,text:m.text.trim()}})
   for(const q of r.list)send(q.ws,{notify:q!==p,chat:{from:p.name,text:m.text.trim()}})
   return
  }else if(m.type==='leave'){
   if(r.turn>=0){
    for(const x of r.list){send(x.ws,{ended:true});x.ws=null}
    endRoom(r)
   }else{
    r.list=r.list.filter(x=>x!==p)
    p.ws=null
    send(ws,{ended:true})
    if(!r.list.length)endRoom(r);else update(r,null,null,false,'PlayerLeave')
   }
   return ws.close()
  }else if(m.type==='settings'&&r.turn<0&&r.list[0]===p){
   Object.assign(r,settings(m))
   for(const q of r.list)q.ready=false
  }else if(m.type==='color'&&r.turn<0){
   if(p.ready&&p!==r.list[0])return fail('準備を取り消してから色を変更してください')
   if(!Number.isInteger(m.color)||m.color<0||m.color>7)return fail('色を選択してください')
   if(r.list.some(q=>q!==p&&q.color===m.color))return fail('その色は使用中です')
   p.color=m.color
  }else if(m.type==='ready'&&r.turn<0&&r.list[0]!==p){
   p.ready=!p.ready
  }else if(m.type==='start'&&r.turn<0&&r.list[0]===p){
   if(r.list.length<2||!r.list.slice(1).every(q=>q.ready&&q.ws))return fail('全員の準備を待っています')
   game.start(r)
   r.lines=['手番順　'+r.list.map(p=>p.name).join(' → ')]
  }else if(r.g&&currentAction(r,m,r.list.indexOf(p))&&game.act(r,m,r.list.indexOf(p))){
   changed=true
  }else return fail('現在は操作できません')
  update(r,ws,m.ack,changed,m.type==='join'?'PlayerJoin':null)
 })
 ws.on('close',()=>{
  if(watching&&r.viewers.delete(ws))countViewers(r)
  if(!p||p.ws!==ws)return
  const d=r.g?.offer,j=r.list.indexOf(p)
  if(d){
   if(j===r.turn)r.g.offer=null
   else{
    if(d.selected?.partner===j)delete d.selected
    d.replies[j]=null
   }
   r.step++
  }
  p.ws=null;p.ready=false;p.left=Date.now()
  update(r,null,null,false,'PlayerLeave')
 })
})
setInterval(()=>{
 for(const [code,r] of rooms){
  const stale=x=>!x.ws&&Date.now()-x.left>600000
  if(r.turn<0&&r.list.some(stale)){r.list=r.list.filter(x=>!stale(x));update(r)}
  if(!r.list.length||r.list.every(stale))endRoom(r)
 }
},30000).unref()
module.exports=server
if(require.main===module)server.listen(process.env.PORT||8080,process.env.PORT?'0.0.0.0':'127.0.0.1')
