const crypto=require('node:crypto'),fs=require('node:fs')
function key(){
 if(process.env.CITIES_SAVE_KEY)return crypto.createHash('sha256').update(process.env.CITIES_SAVE_KEY).digest()
 if(process.env.RENDER)return null
 const path=__dirname+'/.local-save-key'
 if(!fs.existsSync(path))fs.writeFileSync(path,crypto.randomBytes(32),{flag:'wx',mode:0o600})
 return fs.readFileSync(path)
}
const secret=key()
function seal(r,id){
 if(!secret||!r.g)return
 const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',secret,iv)
 const {code,g,step,turn,deck,list}=r
 const data=JSON.stringify({version:1,id,code,g,step,turn,deck,undo:r.undo,list:list.map(({name,color,hand,cards,fresh,token,detail})=>({name,color,hand,cards,fresh,token,detail}))})
 return Buffer.concat([iv,cipher.update(data),cipher.final(),cipher.getAuthTag()]).toString('base64url')
}
function unseal(text){
 if(!secret||typeof text!=='string'||text.length>24000)return
 try{
  const buf=Buffer.from(text,'base64url'),dec=crypto.createDecipheriv('aes-256-gcm',secret,buf.subarray(0,12))
  dec.setAuthTag(buf.subarray(-16))
  const r=JSON.parse(Buffer.concat([dec.update(buf.subarray(12,-16)),dec.final()]))
  if(r.version!==1)return
  for(const p of r.list){p.left=Date.now();p.ready=false}
  r.g.offer=null;r.g.sound=null
  return r
 }catch{return}
}
module.exports={seal,unseal}
