// Cities3D browser adaptation. Model proportions from DrawSettlementObject,
// DrawRoadObject and DrawCityObject (Jason Fugate, GPL-2.0-or-later).
import * as T from '/three.js'
const root=document.getElementById('world'),canvas=root.querySelector('canvas')
const scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,4,-4,.01,80)
let angle=0,elevation=90,zoom=1,panX=0,panY=0,drag,drawPending=false
const layers=[],tex=new Map(),loader=new T.TextureLoader(),objects=new T.Group()
let renderer
try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})}catch{}
const ctx=renderer?null:canvas.getContext('2d')
scene.background=new T.Color(0x000000)
scene.add(objects,new T.HemisphereLight(0xfff9ef,0x7c8a99,1.95))
const sun=new T.DirectionalLight(0xffefd1,2.05)
sun.position.set(-4,10,4);scene.add(sun)
if(renderer){
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.5,far:25})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0003
}
function request(){if(!drawPending){drawPending=true;requestAnimationFrame(render)}}
function texture(file){
 if(!tex.has(file)){
  const map=loader.load('/media/'+file,request)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  tex.set(file,map)
 }
 return tex.get(file)
}
const V=(x,y,z)=>new T.Vector3(x,y,z)
function mesh(geo,color,x,y,z,map=null,rot=0){
 const mat=new T.MeshStandardMaterial({color,map,roughness:.78})
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=rot
 m.castShadow=y>0;m.receiveShadow=true;objects.add(m);return m
}
function house(x,z,color,city){
 const scale=.285,peak=city?2:1.2,wall=city?1.5:.7
 const face=new T.Shape()
 face.moveTo(-.5,0);face.lineTo(.5,0);face.lineTo(.5,wall);face.lineTo(0,peak);face.lineTo(-.5,wall);face.closePath()
 const length=city?1:1.4
 const shape=new T.ExtrudeGeometry(face,{depth:length,bevelThickness:.02,bevelSize:.025,bevelSegments:1})
 shape.translate(0,0,city?-1:-length/2);shape.scale(scale,scale,scale)
 mesh(shape,color,x,.01,z)
 if(city)mesh(new T.BoxGeometry(scale,.8*scale,scale),color,x,.4*scale,z+scale/2)
}
function label(pos,text,fn){
 const el=document.createElement(fn?'button':'span')
 el.className=fn?'spot':'mapLabel';el.textContent=fn?'':text
 if(fn){el.type='button';el.title=text;el.setAttribute('aria-label',text);el.onclick=fn}
 root.append(el);layers.push({pos,el});return el
}
let pawn
function render(){
 drawPending=false
 const w=root.clientWidth,h=root.clientHeight
 if(!w||!h)return
 const e=elevation*Math.PI/180,a=angle*Math.PI/180
 camera.position.set(16*Math.sin(a)*Math.cos(e),16*Math.sin(e),16*Math.cos(a)*Math.cos(e))
 camera.up.set(-Math.sin(a),0,-Math.cos(a));camera.lookAt(0,0,0)
 const unit=Math.min(w/11.35,h/(12.45*Math.sin(e)+.75*Math.cos(e)))*zoom
 root.style.setProperty('--dot',Math.max(12,unit*.36)+'px')
 camera.left=(-w/2-panX)/unit;camera.right=(w/2-panX)/unit
 camera.top=(h/2+panY)/unit;camera.bottom=(-h/2+panY)/unit
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 // Offset sideways in camera space so the chip stays readable at any angle.
 if(pawn){
  const {x,z,d,parts,point}=pawn
  for(const part of [...parts.map(o=>o.position),point]){
   part.x=x+d*Math.cos(a);part.z=z-d*Math.sin(a)
  }
 }
 for(const obj of objects.children)if(obj.userData.upright)obj.rotation.y=Math.PI/2+a
 if(renderer){renderer.setSize(w,h,false);renderer.render(scene,camera)}
 else software(w,h)
 for(const {pos,el,corners} of layers){
  if(corners){
   const vs=corners.map(p=>p.clone().project(camera))
   const xs=vs.map(v=>(1+v.x)*w/2),ys=vs.map(v=>(1-v.y)*h/2)
   const l=Math.min(...xs),t=Math.min(...ys)
   if(el.classList.contains('rollGlow')){
    const path=scale=>[...xs,xs[0]].map((x,i)=>
     (x-l+(1-scale)*((Math.max(...xs)+l)/2-x))+'px '+(ys[i%6]-t+(1-scale)*((Math.max(...ys)+t)/2-ys[i%6]))+'px').join(',')
    el.style.setProperty('--rim','polygon(evenodd,'+path(1)+','+path(.94)+')')
   }
   Object.assign(el.style,{left:l+'px',top:t+'px',width:Math.max(...xs)-l+'px',height:Math.max(...ys)-t+'px',clipPath:'polygon('+xs.map((x,i)=>(x-l)+'px '+(ys[i]-t)+'px').join(',')+')'})
   continue
  }
  const v=pos.clone().project(camera)
  el.style.left=(v.x+1)*50+'%';el.style.top=(1-v.y)*50+'%'
 }
}
// Project the same meshes on devices without WebGL.
function software(w,h){
 canvas.width=w*2;canvas.height=h*2;ctx.scale(2,2)
 ctx.fillStyle='#000000';ctx.fillRect(0,0,w,h)
 const faces=[]
 for(const obj of objects.children){
  obj.updateMatrixWorld()
  const geo=obj.geometry,attr=geo.attributes,index=geo.index
  const verts=Array.from({length:attr.position.count},(_,i)=>{
   const world=V().fromBufferAttribute(attr.position,i).applyMatrix4(obj.matrixWorld)
   const p=world.clone().project(camera)
   return [(1+p.x)*w/2,(1-p.y)*h/2,p.z,world,i]
  })
  for(let i=0;i<(index?.count||verts.length);i+=3){
   const [a,b,c]=[0,1,2].map(k=>verts[index?index.getX(i+k):i+k])
   if((b[0]-a[0])*(c[1]-a[1])>=(c[0]-a[0])*(b[1]-a[1]))continue
   const normal=b[3].clone().sub(a[3]).cross(c[3].clone().sub(a[3])).normalize()
   const depth=(a[2]+b[2]+c[2])/3
   faces.push({a,b,c,attr,depth:depth+(obj.userData.outline ? .5 : obj.position.y<=0?1:0),mat:obj.material,normal})
  }
 }
 faces.sort((a,b)=>b.depth-a.depth)
 for(const {a,b,c,attr,mat,normal} of faces){
  ctx.save();ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath()
  const image=mat.map?.image
  if(image&&normal.y>.9){
   const uv=[a,b,c].map(p=>[attr.uv.getX(p[4])*image.width,(1-attr.uv.getY(p[4]))*image.height])
   const [[u,v],[s,t],[q,r]]=uv,D=(s-u)*(r-v)-(q-u)*(t-v)
   if(Math.abs(D)>.0001){
    const scale=k=>[((b[k]-a[k])*(r-v)-(c[k]-a[k])*(t-v))/D,((c[k]-a[k])*(s-u)-(b[k]-a[k])*(q-u))/D]
    const [xx,xy]=scale(0),[yx,yy]=scale(1)
    ctx.clip();if(mat.color.r<.9)ctx.globalAlpha=.48;ctx.transform(xx,yx,xy,yy,a[0]-xx*u-xy*v,a[1]-yx*u-yy*v);ctx.drawImage(image,0,0)
   }
  }else{
   ctx.fillStyle=mat.color.clone().multiplyScalar(.55+.6*normal.dot(sun.position.clone().normalize())).getStyle()
   ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.6;ctx.stroke()
  }
  ctx.restore()
 }
}
function update(m,send,colors,art,names,tiles,hint,highlight,upright){
 const {g,options}=m
 for(const o of [...objects.children]){o.geometry.dispose();o.material.dispose();objects.remove(o)}
 for(const {el} of layers)el.remove()
 layers.length=0
 const points=g.points.map(([x,z])=>V(-z/2,0,x*Math.sqrt(3)/2))
 function spot(type,k,pos,name){label(pos,name+' '+(k+1),()=>send(type,{target:k,step:m.step}))}
 const lands=[],moving=m.turn===m.id&&g.phase==='robber',stealing=m.turn===m.id&&g.phase==='steal'
 pawn=null
 function ring(pos,name,fn){
  const el=label(pos,name,fn)
  el.className='robberRing'
 }

 for(const {x,z,file,rot,n,j,k} of tiles){
  const geo=new T.CylinderGeometry(1,1,.14,6,1,false,Math.PI/6)
  const tile=mesh(geo,0xffffff,x,-.07,z,texture(file))
  const {position,uv}=geo.attributes
  for(let i=0;i<uv.count;i++){
   const u=position.getX(i),v=position.getZ(i)
   uv.setXY(i,.5+(u*Math.cos(rot)+v*Math.sin(rot))/2,.5+(u*Math.sin(rot)-v*Math.cos(rot))/Math.sqrt(3))
  }
  tile.material.dispose();tile.material=new T.MeshBasicMaterial({map:texture(file)})
  const dim=(highlight&&!highlight.targets.has(j))||(moving&&(j===undefined||j===g.robber))||(stealing&&j!==g.robber)
  if(dim)tile.material.color.setHex(0x777777)
  if(j===undefined)continue
  tile.userData={k,n};lands.push(tile)
  if(highlight?.targets.has(j)){
   const overlay=label(V(x,0,z),'')
   layers.at(-1).corners=g.tiles[j].vs.map(v=>points[v])
   overlay.className=highlight.blocked===j?'rollGlow blocked':'rollGlow'
  }
  if(n){
   const chip=mesh(new T.CylinderGeometry(.28,.282,.04,40),0xffffff,x,.021,z,texture(String(n).padStart(2,'0')+'.jpg'),Math.PI/2-(j*137+25)*Math.PI/180)
   chip.userData.upright=upright
   chip.material.dispose();chip.material=new T.MeshBasicMaterial({map:texture(String(n).padStart(2,'0')+'.jpg')})
  }
  if(highlight&&!highlight.targets.has(j)&&n)objects.children.at(-1).material.color.setHex(0x777777)
  if(moving&&j!==g.robber){
   const el=label(V(x,0,z),'盗賊を移動 '+(j+1)+' '+names[k]+(n?' '+n:''),()=>send('robber',{target:j,step:m.step}))
   el.className='robberTile'
   el.onpointermove=e=>{if(!drag)hint(e,k,n)}
   el.onpointerleave=()=>hint(null,null)
   layers.at(-1).corners=g.tiles[j].vs.map(v=>points[v])
  }
  if(g.robber===j){
   const parts=[mesh(new T.CylinderGeometry(.085,.174,.42,24),0x211e20,x,.21,z),
    mesh(new T.SphereGeometry(.126,18,12),0x3a373a,x,.51,z),
    mesh(new T.CylinderGeometry(.184,.19,.055,24),0x171519,x,.03,z)]
   if(highlight)for(const part of parts)part.material.color.multiplyScalar(.22)
   const point=V(x,.28,z)
   pawn={x,z,d:n ? .55 : 0,parts,point}
   if(stealing)ring(point,'盗賊を選択して奪わない',()=>send('skipSteal',{step:m.step}))
  }
 }
 const ray=new T.Raycaster()
 canvas.onpointerleave=()=>hint(null,null)
 canvas.onpointerout=canvas.onpointerleave
 canvas.onmousemove=e=>{
  if(drag)return hint(null,null)
  const box=canvas.getBoundingClientRect()
  ray.setFromCamera({x:2*(e.clientX-box.left)/box.width-1,y:1-2*(e.clientY-box.top)/box.height},camera)
  const hit=ray.intersectObjects(lands,false)[0]?.object.userData
  hint(e,hit?.k,hit?.n)
 }
 g.edges.forEach(([u,v],k)=>{
  const a=points[u],b=points[v],mid=a.clone().lerp(b,.5)
  if(k in g.roads)mesh(new T.BoxGeometry(.158,.158,.696),colors[g.roads[k]],mid.x,.085,mid.z,null,Math.atan2(b.x-a.x,b.z-a.z))
  if(highlight&&k in g.roads)objects.children.at(-1).material.color.multiplyScalar(.22)
  if(options.road?.includes(k))spot('road',k,mid,'街道')
 })
 points.forEach((p,k)=>{
  const h=g.houses[k]
  if(h){
   const start=objects.children.length
   house(p.x,p.z,colors[h.owner],h.city)
   if(highlight)for(const piece of objects.children.slice(start)){
    if(!highlight.vertices.has(k)){piece.material.color.multiplyScalar(.22);continue}
    const outline=new T.Mesh(piece.geometry.clone(),new T.MeshBasicMaterial({color:0xffd344,side:T.BackSide}))
    outline.position.copy(piece.position)
    outline.scale.setScalar(1.18)
    outline.userData.outline=true
    objects.add(outline)
   }
  }
  if(stealing&&h&&g.tiles[g.robber].vs.includes(k)&&g.victims.includes(h.owner)){
   ring(p.clone().setY(h.city ? .27 : .16),m.players[h.owner].name+' から1枚奪う '+(k+1),()=>send('steal',{target:h.owner,step:m.step}))
  }
  if(options.home?.includes(k))spot('home',k,p,'開拓地')
  if(options.city?.includes(k))spot('city',k,p.clone().setY(.4),'都市化')
 })
 if(g.eruption)label(points[g.eruption.v].clone().setY(.42),'噴火')
 request()
}
function orient(){request()}
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x))
let startPoint
root.onpointerdown=e=>{
 if(e.target!==canvas&&!e.target.classList.contains('robberTile'))return
 e.target.setPointerCapture(e.pointerId)
 startPoint=[e.clientX,e.clientY]
 drag=[...startPoint,e.shiftKey||e.button===2]
}
root.addEventListener('click',e=>{
 if(e.detail&&e.target.classList.contains('robberTile')&&startPoint&&Math.hypot(e.clientX-startPoint[0],e.clientY-startPoint[1])>4)e.stopPropagation()
},true)
root.oncontextmenu=e=>e.preventDefault()
root.onpointermove=e=>{
 if(!drag)return
 const dx=e.clientX-drag[0],dy=e.clientY-drag[1]
 if(drag[2]){panX+=dx;panY+=dy}else{angle-=dx*.45;elevation=clamp(elevation+dy*.35,28,90)}
 drag[0]=e.clientX;drag[1]=e.clientY;orient()
}
root.onlostpointercapture=()=>drag=null
function magnify(f){zoom=clamp(zoom*f,.65,2.6);request()}
root.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001))}
document.getElementById('plus').onclick=()=>magnify(1.16)
document.getElementById('minus').onclick=()=>magnify(1/1.16)
document.getElementById('resetView').onclick=()=>{angle=panX=panY=0;zoom=1;elevation=90;orient()}
new ResizeObserver(request).observe(root)
window.board3D=update
window.dispatchEvent(new Event('boardready'))
