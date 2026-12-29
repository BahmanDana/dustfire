import * as T from 'three'
import {buildArena} from './arena.js'
import {buildStudio} from './studio.js'
import {Weather,SolarClock} from './weather.js'
import {Objectives} from './objectives.js'
import {PursuitVisuals} from './pursuit-visuals.js'
import {baseModel} from './fleet.js'
import {createCar} from './cars.js'
import {cars,clamp,wrap} from './battle.js'
import {Effects} from './effects.js'
import {createSky,sunlightFor} from './sky.js'
import {RoadReflection} from './reflection.js'
import {FinishingPass} from './post.js'
import {installShadows,aimLight} from './shadows.js'
const lerp=T.MathUtils.lerp
const bike=type=>!!cars[type]?.bike
const kitFields=['rim','tire','height','engine','turbo','exhaust','mount','driver']
const truck=base=>base===1||base===5
// Spectral tint, peak intensity, lifetime and offset from the roof mount.
const flashes={
 gun:[0xff9134,23,.075,1.9],scatter:[0xff8024,86,.143,2.1],rail:[0x47dcff,116,.19,2.2],
 emp:[0xb095ff,106,.35,0],arc:[0x50eaff,83,.19,1.9],flame:[0xff6008,133,.25,3.54],
 rocket:[0xffb05f,61,.19,2.6],explode:[0xff6419,475,.48,0],boom:[0xff9439,271,.33,0],
 swarm:[0xff9532,100,.32,2.21],plasma:[0x46ffe3,113,.29,2.54],laser:[0xff1751,74,.24,2.29],
 drone:[0x2092ff,49,.24,0],airstrike:[0xff5d0c,221,.44,0],gatling:[0xff7526,51,.1,2.25],
 smart:[0xff5124,32,.21,-2],barrier:[0x29baff,93,.39,0],freeze:[0x66eeff,95,.26,2.22],
 shockwave:[0x785bff,175,.42,0],cluster:[0xffac52,72,.25,2.38],leech:[0x7eff30,64,.28,2.25]
}
function drawTexture(n,paint){
 const e=document.createElement('canvas');e.width=e.height=n
 const ctx=e.getContext('2d');paint(ctx,n)
 const tex=new T.CanvasTexture(e);tex.colorSpace=T.SRGBColorSpace;return tex
}
// A projected dipped-beam pattern gives the headlights a bright central
// reach and a broad feathered shoulder without extra per-car shadow maps.
function beamProfile(){
 const texture=drawTexture(256,(ctx,n)=>{
   const data=ctx.createImageData(n,n)
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
     const x=(i+.5)/128-1,y=(j+.5)/128-1
     const highBeam=Math.exp(-((Math.abs(x)-.19)**2*10+(y-.056)**2*18))
     const wide=Math.exp(-(x*x*1.6+y*y*6.8))
     const cutoff=.09+.91/(1+Math.exp(-(y+.114+.088*x)*24))
     const intensity=Math.min(1,(.53*wide+.58*highBeam)*cutoff+.085)
     const k=4*(j*n+i)
     data.data[k]=data.data[k+1]=data.data[k+2]=Math.round(255*intensity)
     data.data[k+3]=255
   }
   ctx.putImageData(data,0,0)
 })
 texture.colorSpace=T.NoColorSpace
 return texture
}
export const pickColors={health:'#63efa9',rocket:'#faba54',mine:'#ff693b',shield:'#6edaff',boost:'#62edff'}
const signs={health:'M-10-30H10V-10H30V10H10V30H-10V10H-30V-10H-10Z',rocket:'M0-36Q17-21 11 8L20 21V27L6 21H-6L-20 27V21L-11 8Q-17-21 0-36M-7 25L0 39L7 25M-5-7A5 5 0 1 0 5-7A5 5 0 1 0-5-7Z',mine:'M-31 13L-23-4H23L31 13V19H-31ZM-13-8V-17H13V-8ZM-3-21V-34H3V-21M17-15L26-26L31-21L22-11M-17-15L-26-26L-31-21L-22-11',shield:'M0-31L27-19V-4Q26 18 0 33Q-26 18-27-4V-19ZM0-20V20Q16 10 16-2V-13Z'}
function marker(type){
 const color=pickColors[type]
 return drawTexture(256,g=>{
  g.translate(128,126);g.scale(2.12,2.12)
  g.shadowColor='#080c11';g.shadowBlur=6;g.fillStyle='#0a1119ce'
  g.fillRect(-43,-43,86,86)
  g.shadowBlur=0;g.strokeStyle=color;g.lineWidth=2.7
  for(let i=0;i<4;i++){
   g.beginPath();g.moveTo(-44,-27);g.lineTo(-44,-44);g.lineTo(-27,-44);g.stroke()
   g.rotate(Math.PI/2)
  }
  g.shadowColor=color;g.shadowBlur=13;g.fillStyle=color;g.fill(new Path2D(signs[type]),'evenodd')
  g.fill(new Path2D('M-8 49H8L0 56Z'))
 })
}
const flat=(geo,mat)=>{let mesh=new T.Mesh(geo,mat);mesh.rotation.x=-Math.PI*.5;return mesh}
function makeSpot(type,blob){
 const group=new T.Group(),color=pickColors[type]
 if(type==='boost'){
  const map=drawTexture(512,g=>{
   g.fillStyle='#11191edc';g.fillRect(0,0,512,512)
   g.lineWidth=3;g.strokeStyle='#778087';g.strokeRect(3,3,506,506)
   for(let y=10;y<512;y+=8){
    g.fillStyle='#08101280';g.fillRect(0,y,512,3)
   }
   g.fillStyle=color
   for(let x of [18,480])for(let y=20;y<502;y+=42)g.fillRect(x,y,14,30)
   g.shadowColor='#00bbff';g.shadowBlur=19;g.lineWidth=34;g.strokeStyle='#8feaff'
   for(let y of [86,193,300]){
    g.beginPath();g.moveTo(64,y+114);g.lineTo(256,y);g.lineTo(448,y+114);g.stroke()
   }
  })
  map.anisotropy=4
  const stripe=flat(new T.PlaneGeometry(4.2,5.6),new T.MeshBasicMaterial({map,color:new T.Color(1,1.36,1.55),transparent:true,depthWrite:false}))
  stripe.position.y=.024;group.add(stripe)
  return group
 }
 const icon=new T.Sprite(new T.SpriteMaterial({map:marker(type),depthWrite:false,transparent:true}))
 icon.position.y=1.48;group.add(icon)
 const body=new T.Mesh(new T.BoxGeometry(1.34,.57,.97),new T.MeshStandardMaterial({color:0x313539,roughness:.43,metalness:.63}))
 body.position.y=.29;body.castShadow=body.receiveShadow=true;group.add(body)
 const band=new T.Mesh(new T.BoxGeometry(1.36,.063,.99),new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(1.63)}))
 band.position.y=.43;group.add(band)
 const lid=new T.Mesh(new T.BoxGeometry(1.46,.11,1.08),new T.MeshStandardMaterial({color:0x555656,roughness:.64,metalness:.65}))
 lid.position.y=.57;group.add(lid)
 const glow=flat(new T.PlaneGeometry(3.9,3.2),new T.MeshBasicMaterial({color,map:blob,transparent:true,opacity:.61,blending:T.AdditiveBlending,depthWrite:false}))
 glow.position.y=.029;group.add(glow)
 return group
}
// Retired cars can share wheel materials, grunge, decals and contact maps
// with cars still in use. Dispose only resources with no remaining owner.
function ownedResources(nodes){
 const resources=new Set()
 for(const root of nodes){
  root.traverse(o=>{
   if(o.geometry&&!o.isSprite)resources.add(o.geometry)
   if(o.isInstancedMesh||o.isLight&&o.dispose)resources.add(o)
   if(!o.material)return
   for(const mat of Array.isArray(o.material)?o.material:[o.material]){
    if(resources.has(mat))continue
    resources.add(mat)
    const textures=[...Object.values(mat),...(mat.userData.extraTextures||[])]
    if(mat.uniforms)for(const slot of Object.values(mat.uniforms))textures.push(slot.value)
    for(const tex of textures)if(tex?.isTexture&&!tex.isRenderTargetTexture)resources.add(tex)
   }
  })
 }
 return resources
}
function releaseLocation(nodes,keep=[]){
 const resources=ownedResources(nodes)
 for(const root of nodes)root.removeFromParent()
 if(keep.length)for(const r of ownedResources(keep))resources.delete(r)
 for(const r of resources)r.dispose()
}
const rig=yaw=>({yaw,shake:0,roll:0,extra:0,elev:0,push:0,slide:0,shorten:0,velocity:0,dead:0,death:0,altitude:0,lookAside:0,rush:0,horizon:0,bump:0})
function restore(v){
 if(!v.recover)return
 for(const [mesh,material,visible] of v.recover){mesh.material=material;mesh.visible=visible}
 v.recover=null
 v.fresh=true
}
export class World{
 constructor(canvas,quality=1,map=0,weather=0,track=null,night=0,mode=0){
  this.canvas=canvas
  let renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.setClearColor(0xe8c5a1)
  this.floatColor=renderer.extensions.has('EXT_color_buffer_float')
  this.initialQuality=quality
  installShadows()
  this.shafts=this.ao=this.grade=this.motion=this.reflect=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=this.scene=new T.Scene()
  this.cameras=[0,1].map(()=>new T.PerspectiveCamera(60,1,.17,650))
  this.spectators=[null,null];this.follow=[]
  this.charred=new T.MeshStandardMaterial({color:0x24201e,roughness:.89,metalness:.29,side:T.DoubleSide})
  this.cam=this.cameras[0];this.split=false
  const light=this.light=new T.DirectionalLight(0xffdeb1,3.9)
  light.castShadow=true;light.shadow.bias=-.00049;light.shadow.normalBias=.043
  Object.assign(light.shadow.camera,{left:-53,right:53,bottom:-53,top:53,near:3,far:215})
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.mapSize.set(2048,2048)
  this.hemi=new T.HemisphereLight(0xcce7ff,0xffb483,1.19)
  scene.add(this.hemi,light,light.target)
  this.fx=new Effects(scene);this.pool=new Map()
  this.blob=drawTexture(128,(g,n)=>{
    const a=g.createRadialGradient(64,64,10,64,64,64);a.addColorStop(0,'#fff');a.addColorStop(.46,'#fffffff2');a.addColorStop(.8,'#ffffff70');a.addColorStop(1,'#ffffff00')
    g.fillStyle=a;g.fillRect(0,0,n,n)
  })
  this.spots=[];this.items={};this.views=[]
  this.mode='';this.t=0;this.camStyle=0;this.rigs=[];this.flashes=[]
  this.post=new FinishingPass(this)
  this.configure(map,weather,track,night,mode)
  this.setQuality(quality)
 }
 configure(map=0,weather=0,track=null,night=0,mode=0){
   if(map===-1){weather=0;track=null;night=0;mode=0}
   const timeMode=+night===2?2:+night===1?1:0,cycle=timeMode===2
   night=timeMode===1
   if(this.map===map&&this.weather===weather&&this.track===track&&this.timeMode===timeMode&&this.rule===mode&&this.arena)return
   const {scene,renderer,light,hemi}=this
   if(this.arena){
     this.reset()
     this.climate?.dispose()
     this.sky?.userData.disposeEnv?.()
     this.indoorEnv?.dispose()
     this.reflections.dispose()
     releaseLocation(this.location)
     this.sky=this.climate=this.indoorEnv=null
   }
   this.mode='';this.map=map;this.track=track;this.weather=weather;this.timeMode=timeMode;this.rule=mode
   this.clock=cycle?new SolarClock(weather,map):null
   this.darkness=this.clock?.darkness??+night;this.night=this.darkness>.53
   this.direction=map===-1?new T.Vector3(-3.1,8,-2.86).normalize():this.clock?.direction||sunlightFor(map,night)
   this.city=map===3||map===9||map===13
   this.foundry=map===6||map===14
   this.headlight=this.rimLight=this.spill=null
   this.fx.configure(map,weather,track,night)
   scene.background=null;scene.environment=null;scene.environmentIntensity=1
   scene.fog=null
   const prev=new Set(scene.children)
   const span=map===-1?7.4:53
   Object.assign(light.shadow.camera,{left:-span,right:span,bottom:-span,top:span})
   light.shadow.camera.updateProjectionMatrix()
   light.shadow.bias=map===-1?-.00014:-.00049
   light.shadow.normalBias=map===-1?.013:.043
   this.lightAt(0,0)
   if(map===-1){
     scene.background=new T.Color(0x0b1014)
     light.color.set(0xe1ecf8);light.intensity=1.16;light.castShadow=true
     hemi.color.set(0xd6e5f4);hemi.groundColor.set(0x635f5d);hemi.intensity=.57
     this.arena=buildStudio(scene)
     if(this.floatColor)this.captureLighting(256,new T.Vector3(0,1.45,0),.83)
   }else{
     light.castShadow=true;light.color.set(0xffdeb1);light.intensity=3.9
     hemi.color.set(0xcce7ff);hemi.groundColor.set(0xffb483);hemi.intensity=1.19
     scene.fog=new T.FogExp2(0xf7ba8a,.0044)
     this.sky=createSky(renderer,scene,this.floatColor,weather,map,!(night&&this.city),night,this.quality??this.initialQuality,cycle)
     this.arena=buildArena(scene,{map,weather,track,night,mode,cycle})
   }
   this.location=scene.children.filter(o=>!prev.has(o))
   if(map!==-1){
     this.climate=new Weather(scene,weather,map,night)
     this.climate.apply(scene,light,hemi)
     this.clock?.apply(this.climate)
     if(night||cycle){
       if(this.floatColor&&night&&this.city){
         const size=(this.quality??this.initialQuality)===0?64:128
         this.captureLighting(size,new T.Vector3(0,1.42,track?10:44),1.44)
       }
       this.headlight=new T.SpotLight(0xe1f0ff,910,42,.53,.58,1.91)
       this.beam??=beamProfile()
       this.headlight.map=this.beam
       this.rimLight=new T.PointLight(this.city?0x37c8ff:0x9cc8ff,25,11,2)
       this.spill=new T.PointLight(this.city?0xff2856:this.foundry?0xff5d20:0xffae6a,10,8,2)
       const lamps=[this.headlight,this.headlight.target,this.rimLight,this.spill]
       scene.add(...lamps);this.location.push(...lamps)
     }else if((this.quality??this.initialQuality)>0||mode===7){
       this.spill=new T.PointLight(0xff9f44,0,14,2)
       scene.add(this.spill);this.location.push(this.spill)
     }
   }
   this.reflections=new RoadReflection(this)
   if(this.quality!==undefined)this.reflections.resize()
 }
 captureLighting(size,position,intensity){
   // Capture the actual service lights and city silhouettes, without the car.
   const {renderer,scene}=this,auto=renderer.shadowMap.autoUpdate
   const generator=new T.PMREMGenerator(renderer)
   try{
     renderer.shadowMap.autoUpdate=false
     this.indoorEnv=generator.fromScene(scene,.004,.12,480,{size,position})
     scene.environment=this.indoorEnv.texture;scene.environmentIntensity=intensity
   }finally{
     generator.dispose()
     renderer.shadowMap.autoUpdate=auto
   }
 }
 setQuality(q){
   if(this.quality!==undefined&&q!==this.quality){
     this.scene.traverse(obj=>{if(obj.receiveShadow&&obj.material)obj.material.needsUpdate=true})
   }
   this.quality=q;this.renderer.shadowMap.enabled=q>0
   this.renderer.shadowMap.type=q===2?T.PCFShadowMap:T.PCFSoftShadowMap
   this.fx.setQuality?.(q)
   this.canvas.classList.toggle('lite',!q)
   this.limit=q===2?2:q===0?.85:1.26
   this.scale=1
   this.resize()
 }
 resize(){
   const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
   this.sideBySide=w>=h
   this.viewWidth=this.split&&this.sideBySide?w/2:w
   this.viewHeight=this.split&&!this.sideBySide?h/2:h
   for(const cam of this.cameras){
     cam.aspect=this.viewWidth/this.viewHeight;cam.updateProjectionMatrix()
   }
   const base=Math.min(this.limit,devicePixelRatio,(this.quality===0?850:this.quality===1?1500:2160)/Math.max(w,h))
   this.renderer.setPixelRatio(base*this.scale)
   this.renderer.setSize(w,h,false)
   this.bufferWidth=Math.max(1,Math.round(this.canvas.width*this.viewWidth/w))
   this.bufferHeight=Math.max(1,Math.round(this.canvas.height*this.viewHeight/h))
   // The two nearby views usually share one stabilized shadow atlas.
   const atlas=this.quality===2?2048:this.split?1024:1536
   const shadow=this.light.shadow
   if(shadow.mapSize.x!==atlas||!this.quality){
     shadow.map?.dispose();shadow.map=null
     shadow.mapSize.set(atlas,atlas)
   }
   this.reflections.resize();this.post.resize()
 }
 spawn(type,color,hero,kit){
   const base=[type,color,hero,...kitFields.map(k=>kit?.[k]||0)].join(',')
   let key=base
   for(let i=1;this.pool.get(key)?.group.visible;i++)key=base+','+i
   if(!this.pool.has(key)){
    const car=createCar(type,color,hero,kit||{})
    const group=new T.Group(),pivot=new T.Group(),anchor=new T.Group()
    const moto=bike(type),chassis=baseModel(type),center=moto?.68:truck(chassis)?.94:.74
    // Keep skid contact and shadow on the road, and rotate the suspension
    // and body around their centre of mass during airborne tricks and wrecks.
    anchor.position.y=-center;anchor.add(car.root);pivot.add(anchor);group.add(pivot)
    const shadow=flat(new T.PlaneGeometry(moto?1.52:3.91,moto?3.77:chassis===4?5.84:6.62),new T.MeshBasicMaterial({color:0x0b0c0f,map:this.blob,transparent:true,opacity:moto?.74:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
    shadow.position.y=.065;group.add(shadow)
    if(moto)for(const sign of [-1,1]){
      const patch=shadow.clone()
      patch.position.set(0,.046,sign*(chassis===6?.82:.89));patch.scale.set(.32,.23,1)
      group.add(patch)
    }
    const tail=flat(new T.PlaneGeometry(moto?1.43:3.22,moto?1.45:2.38),new T.MeshBasicMaterial({color:0xff1608,map:this.blob,transparent:true,blending:T.AdditiveBlending,opacity:.18,depthWrite:false}))
    tail.position.set(0,.039,moto?1.49:chassis===4?2.16:2.55);tail.visible=false;group.add(tail)
    this.pool.set(key,{group,car,tail,hero,type,pivot,center,shadow,moto});this.scene.add(group)
   }
   const v=this.pool.get(key);v.group.visible=true;v.tail.visible=false;v.elapsed=0;v.fresh=true
   restore(v);v.group.scale.setScalar(1)
   v.pivot.position.y=v.center;v.pivot.rotation.set(0,0,0)
   v.shadow.material.opacity=v.moto?.74:.92;v.shadow.scale.setScalar(1)
   this.pool.delete(key);this.pool.set(key,v)
   return v
 }
 trimPool(){
   const remove=[],keep=[]
   let spares=0,spareHeroes=0
   for(const [key,v] of [...this.pool].reverse()){
     if(v.group.visible||(v.hero?spareHeroes++<2:spares++<3))keep.push(v.group)
     else{remove.push(v.group);this.pool.delete(key)}
   }
   if(remove.length)releaseLocation(remove,keep)
 }
 reset(){
   this.reflections.frame=0;this.post.reset()
   this.fx.reset();for(const v of this.pool.values()){restore(v);v.group.visible=false}
   if(this.objectives){releaseLocation([this.objectives.group]);this.objectives=null}
   if(this.pursuit){this.pursuit.dispose();releaseLocation([this.pursuit.group]);this.pursuit=null}
   this.spectators.fill(null);this.follow=[]
   for(const spot of this.spots)spot.removeFromParent()
   this.spots=[];this.views=[];this.rigs=[];this.players=[];this.hero=null;this.b=null;this.flashes.length=0
   for(const cam of this.cameras)if(cam.view?.enabled)cam.clearViewOffset()
 }
 setSplit(split){
   if(split===this.split)return
   this.split=split;this.resize()
 }
 garage(type,weapon=0,armor=0,kit={}){
  this.garageWeapon=weapon;this.garageArmor=armor
  if(this.map!==-1)this.configure(-1)
  const same=this.hero?.type===type
  this.reset();this.mode='garage';this.setSplit(false)
  this.hero=this.spawn(type,kit?.color||cars[type].color,true,kit)
  this.trimPool()
  this.hero.group.position.set(0,0,0);this.hero.group.rotation.y=0
  this.hero.car.update(.1,0,0,0,false,false,0,0,false,weapon,1,false,armor)
  if(!same){this.rotate=0;this.garageTime=0}
 }
 start(b,view=-1){
  this.reset();this.mode='game';this.wave=-1;this.b=b
  // Network peers see the same roster but only own one viewport.
  this.viewIndex=view
  this.players=view>=0?[b.players[view]]:b.players?.slice(0,2)||[b.p]
  this.follow=this.players.slice()
  this.rigs=this.players.map(p=>rig(p.yaw))
  this.setSplit(this.players.length===2)
  this.sync(b)
  this.objectives=new Objectives(this.scene,b)
  if(b.mode===7)this.pursuit=new PursuitVisuals(this)
  for(const it of b.items){
    const type=it.type
    this.items[type]??=makeSpot(type,this.blob)
    const group=this.items[type].clone()
    group.position.set(it.x,0,it.z);group.rotation.y=it.yaw||0
    this.spots.push(group);this.scene.add(group)
  }
 }
 sync(b){
   this.wave=b.wave
   for(const view of this.views){restore(view);view.group.visible=false}
   this.views=b.units.map(u=>this.spawn(u.type,u.color,this.players.some(p=>p.i===u.i),u.kit))
   this.trimPool()
 }
 event(name,u,arg){
  if(name==='wave'||name==='lap'||!u)return
  this.fx.event(name,u,arg)
  if(this.spill&&flashes[name]){
    const [color,power,duration,offset]=flashes[name],yaw=(u.yaw||0)+(u.gunYaw||0)
    if(this.flashes.length>=20)this.flashes.shift()
    this.flashes.push({color,power,duration,start:this.t,x:u.x-Math.sin(yaw)*offset,y:(u.y||0)+2.12,z:u.z-Math.cos(yaw)*offset})
  }
  for(let i=0;i<this.players.length;i++){
    const p=this.follow[i],state=this.rigs[i],local=u.i===p.i
    if(local&&name==='respawn'){
      this.rigs[i]=rig(u.yaw);this.post.reset();this.reflections.frame=0
      continue
    }
    const d=Math.hypot(u.x-p.x,u.z-p.z)
    if(name==='hit'&&local)state.shake+=.052
    if(name==='boom'||name==='explode')state.shake+=.59/(1+d*.1)
    if(name==='crash')state.shake+=Math.min(.4,(+arg||11)*.008)/(1+d*.24)
    if(name==='rocket'&&local)state.shake+=.11
    if(name==='scatter'&&local)state.shake+=.13
    if(name==='rail'&&local)state.shake+=.18
    if(name==='arc'&&local)state.shake+=.063
    if(name==='flame'&&local)state.shake+=.041
    if(name==='emp')state.shake+=.24/(1+d*.074)
    if(name==='shockwave')state.shake+=.32/(1+d*.066)
    if(local&&(name==='swarm'||name==='plasma'||name==='cluster'))state.shake+=.136
    if(local&&(name==='gatling'||name==='laser'||name==='freeze'))state.shake+=.046
    if(local&&name==='land'){state.shake+=.125;state.bump=.17}
    if(local&&(name==='spike'||name==='puncture')){state.shake+=.18;state.bump=.13}
    state.shake=Math.min(.59,state.shake)
  }
 }
 lightAt(x,z){
   aimLight(this.light,x,z,this.direction)
 }
 vehicleLights(u){
   if(!this.spill)return
   const x=u.x,z=u.z,s=Math.sin(u.yaw),c=Math.cos(u.yaw)
   const bright=.5+.5*Math.sin(.165*x+.232*z),city=this.city,factory=this.foundry
   const h=this.headlight,moto=bike(u.type),nose=moto?1.21:baseModel(u.type)===4?2.14:2.49
   const y=u.y||0,tilt=Math.sin(u.pitch||0),level=T.MathUtils.smoothstep(this.darkness,.17,.81)
   if(h){
     h.intensity=u.hp>0&&!u.crash?(moto?854:1140)*(city?.75:1)*level:0
     h.position.set(x-s*nose,y+(moto?1.01:.88)+tilt*nose,z-c*nose)
     h.target.position.set(x-s*12,y-.12+tilt*12,z-c*12)
     this.rimLight.position.set(x+3.69*c,y+3.8,z-3.69*s)
     this.rimLight.intensity=level*(city?24+bright*57:13+bright*11)
   }
   // Lend a single fill light to the most visible local flash, so explosions
   // illuminate nearby bodywork without recompiling materials mid-battle.
   let best=0,flash=null,intensity=0
   for(let i=this.flashes.length-1;i>=0;i--){
     const f=this.flashes[i],age=(this.t-f.start)/f.duration
     if(age>=1){this.flashes.splice(i,1);continue}
     const d2=(f.x-x)**2+(f.z-z)**2
     const strength=f.power*(1-age)**2,score=strength/(1+d2*.065)
     if(d2<900&&score>best){best=score;flash=f;intensity=strength}
   }
   if(flash&&best>.5){
     this.spill.position.set(flash.x,flash.y,flash.z)
     this.spill.color.setHex(flash.color);this.spill.intensity=intensity
     this.spill.distance=14
     return
   }
   if(this.b.mode===7||this.b.mode===5){
     const radius=this.pursuit?24:13
     let marked,range=radius*radius
     for(const agent of this.b.units){
       if(!agent.hp||!(agent.police||agent.boss))continue
       const d=(agent.x-x)**2+(agent.z-z)**2
       if(d<range){range=d;marked=agent}
     }
     if(marked){
       const phase=Math.sin(this.t*23+marked.i*3.1)
       this.spill.color.setHex(marked.boss?0xff8911:phase<0?0xff082d:0x1775ff)
       const left=phase<0?-.56:.56
       this.spill.distance=radius+1
       this.spill.position.set(marked.x+left*Math.cos(marked.yaw),(marked.y||0)+2.37,marked.z-left*Math.sin(marked.yaw))
       this.spill.intensity=(1-range/(radius*radius))*(17+Math.abs(phase)*(this.pursuit?146:86))
       return
     }
   }
   if(!h){this.spill.intensity=0;return}
   this.spill.color.setHex(city?0xff2856:factory?0xff5d20:0xffae6a)
   this.spill.distance=8
   this.spill.position.set(x-3.27*c,y+2.29,z+3.27*s)
   this.spill.intensity=level*(city?13+(1-bright)*32:factory?16+(1-bright)*23:3+7*bright**4)
 }
 studioCamera(dt){
    const cam=this.cam,t=this.t
    this.garageTime+=dt
    const moto=bike(this.hero.type)
    const a=(moto?-1.03:-.78)+Math.sin(this.garageTime*.31)*.245+this.rotate
    const portrait=cam.aspect<.91
    // Keep the entire orbit inside the four light banks, even on a narrow phone.
    const r=moto?5.02:8.15,framing=r*Math.max(1,(portrait?1.156:1.61)/cam.aspect)
    this.hero.car.update(dt,0,-.17,0,false,false,0,Math.sin(t*.6)*.32,false,this.garageWeapon,1,false,this.garageArmor)
    cam.position.set(Math.sin(a)*r,(moto?1.56:2.14)+.13*Math.sin(t*.6),-Math.cos(a)*r)
    cam.fov=2*T.MathUtils.radToDeg(Math.atan(Math.tan(39*Math.PI/360)*framing/r))
    cam.lookAt(0,moto?(baseModel(this.hero.type)===6?.91:1):1.04,0)
    cam.setViewOffset(innerWidth,innerHeight,portrait?0:innerWidth*.15,portrait?innerHeight*.22:0,innerWidth,innerHeight)
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
 }
 observers(dt){
   const b=this.b
   for(let i=0;i<this.players.length;i++){
     const player=b.players?.[this.viewIndex>=0?this.viewIndex:i]||this.players[i],g=this.rigs[i]
     this.players[i]=player
     let next=player
     const alive=player.hp>0
     if(!alive)g.death+=dt
     const observed=this.spectators[i]
     if(!alive&&!(player.respawn>0)&&(observed||g.death>2.42)){
       const current=observed&&b.units.find(u=>u.i===observed.i)
       if(current?.hp>0)next=current
       else{
         let best=Infinity
         for(const u of b.units){
           if(u.hp<=0||u.respawn>0)continue
           const score=(u.x-player.x)**2+(u.z-player.z)**2+
             (player.team>=0&&u.team!==player.team?1e6:0)+(b.players?.includes(u)?0:4e5)
           if(score<best){best=score;next=u}
         }
       }
     }
     if(next.i!==this.follow[i]?.i||alive&&g.death>0){
       this.rigs[i]=rig(next.yaw);this.rigs[i].altitude=next.y||0
       this.post.reset();this.reflections.frame=0
     }
     this.follow[i]=next
     this.spectators[i]=next===player?null:next
   }
 }
 chase(dt,i,rear){
    const cam=this.cameras[i],p=this.follow[i],g=this.rigs[i]
    const damp=k=>1-Math.exp(-dt*k),speed=Math.abs(p.speed),fast=Math.min(1,speed/42)
    const high=this.camStyle===1,tall=truck(baseModel(p.type)),moto=bike(p.type)
    g.dead=lerp(g.dead,p.hp<=0?1:0,damp(2.1))
    g.yaw+=wrap(p.yaw-g.yaw)*damp(11.9-fast*2.03)
    const orbit=2.84*(1-Math.exp(-g.death*.42))
    const a=g.yaw+(rear?Math.PI:0)+orbit,s=Math.sin(a),c=Math.cos(a)
    const altitude=p.hp>0?p.y||0:0
    g.altitude=lerp(g.altitude,altitude,damp(g.altitude<altitude?9.8:12.4))
    // Hold the car in frame while allowing a little lateral inertia and a
    // short forward nod on braking. Damping keeps the feel independent of FPS.
    const delta=clamp(speed-g.velocity,-6,6)
    g.velocity=lerp(g.velocity,speed,damp(7))
    g.push=lerp(g.push,clamp(delta*.085,-.37,.39),damp(7))
    g.slide=lerp(g.slide,clamp(-p.slip*.056,-.69,.69),damp(5.6))
    const bank=clamp(p.steer,-1,1)*fast
    const anticipation=rear?0:clamp(-bank*2.23+p.slip*.035,-1.82,1.82)*(1-g.dead)
    g.lookAside=lerp(g.lookAside,anticipation,damp(7.84))
    g.rush=lerp(g.rush,fast*fast*(1-g.dead),damp(4.5))
    g.extra=lerp(g.extra,fast*6.45+(p.boost?7.36:0),damp(p.boost?7.3:4.7))
    // At speed move toward the road, widening the field of view while
    // maintaining the size of the rear bumper. Keep the high camera tactical.
    const compression=high?.07:moto?.42:.54
    let r=(high?(moto?8.2:10.3):(moto?5.62:7.28))-g.rush*compression+g.push+g.dead*1.46
    const surface=fast*(p.air?0:p.puncture>0?.069:.014)
    const hum=surface*(Math.sin(this.t*33)+.45*Math.sin(this.t*57.17))
    const height=(high?(moto?5.1:6.28):(moto?2.62:3.24))+(tall?.47:0)+g.dead*2.7+g.altitude*.79
                 -compression*g.rush*.82+hum-g.bump
    g.bump*=Math.exp(-dt*8.46)
    let lift=0,shorten=0
    for(const o of this.arena.obstacles){
     if(o.broken)continue
     const dx=o.x-p.x,dz=o.z-p.z,behind=s*dx+c*dz
     if(behind<=0||behind>r+o.r+1)continue
     const side=Math.abs(dx*c-dz*s-g.slide)
     if(side>o.r+1)continue
     const k=clamp((o.r+1-side)*1.6,0,1)
     lift=Math.max(lift,Math.min(5.5,o.r+1.6)*k)
     shorten=Math.max(shorten,clamp(r-behind+o.r+.54,0,high?4.5:moto?1.96:2.6)*k)
    }
    // Ease the camera above close pursuers instead of clipping the rear bumper.
    if(!high&&p.hp>0){
     for(const u of this.b.units){
       if(!u.hp||u===p)continue
       const dx=u.x-p.x,dz=u.z-p.z,behind=s*dx+c*dz
       if(behind<1.6||behind>8.5)continue
       const side=Math.abs(c*dx-s*dz)
       const near=clamp((8.5-behind)*.32,0,1)*clamp((3.45-side)*.65,0,1)
       lift=Math.max(lift,near*(truck(baseModel(u.type))?2.16:1.55))
       shorten=Math.max(shorten,near*.52)
     }
    }
    if(!this.track&&Math.hypot(p.x+s*r,p.z+c*r)>(this.b.limit||this.arena.limit||100)-2)lift=Math.max(lift,1.7)
    for(const ramp of this.arena.ramps||[]){
      const dx=p.x+s*r-ramp.x,dz=p.z+c*r-ramp.z
      if(Math.abs(dx)+Math.abs(dz)>ramp.len+ramp.w)continue
      const sn=Math.sin(ramp.yaw),cs=Math.cos(ramp.yaw)
      const progress=.5-(dx*sn+dz*cs)/ramp.len
      if(progress>0&&progress<1.17&&Math.abs(dx*cs-dz*sn)<ramp.w*.5+1.6)
        lift=Math.max(lift,Math.min(progress,1)*ramp.h+2-height)
    }
    g.elev=lerp(g.elev,lift,damp(lift>g.elev?15:5))
    g.shorten=lerp(g.shorten,shorten,damp(shorten>g.shorten?16:6));r-=g.shorten
    const shake=()=>g.shake*(Math.random()-.5)
    cam.position.set(p.x+s*r+c*g.slide+shake(),height+g.elev+shake(),p.z+c*r-s*g.slide+shake())
    const narrow=clamp((1.37-cam.aspect)*.87,0,.92)
    cam.fov=(high?59:55)+g.extra+18*narrow-g.dead*10.4
    const focus=Math.max(.56,(moto?5.23:7.53)+fast*2.66-g.shorten*.87-g.elev*.51-Math.min(1.63,g.elev*.9))*(1-g.dead)
    // Dampen the pitch separately to keep the horizon stable on takeoff.
    g.horizon=lerp(g.horizon,clamp(p.pitch||0,-.36,.34),damp(6.26))
    const targetY=(moto?1.06:1.21)+shake()+g.push*.26+.55*g.altitude+.45*altitude+g.horizon*1.08
    cam.lookAt(p.x-s*focus+c*g.lookAside+shake(),targetY,p.z-c*focus-s*g.lookAside+shake())
    g.shake*=Math.exp(-dt*7.9)
    g.roll=lerp(g.roll,clamp(p.slip*.0031+bank*.023,-.053,.053),damp(6.6))
    cam.rotateZ(g.roll*(moto?1.44:1))
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
 }
 wreck(v,u){
   if(!v.recover){
     v.car.update(.04,0,0,0,false,false,1,0,false,u.weapon,0,false,u.armor??0,u)
     v.wreckAt=this.t;v.wreckHeight=u.y||0;v.recover=[]
     // Keep the original material references intact. The same geometry
     // can return to service immediately on a respawn or a fresh match.
     v.car.root.traverse(o=>{
       if(!o.material)return
       v.recover.push([o,o.material,o.visible])
       if(o.isSprite||o.material.transparent||o.isLine)o.visible=false
       else o.material=this.charred
     })
   }
   const age=this.t-v.wreckAt
   v.group.visible=age<3.12
   if(!v.group.visible)return
   const side=u.i%2?1:-1,flip=T.MathUtils.smoothstep(age,0,.81)
   v.group.rotation.y+=side*flip*.88
   v.pivot.rotation.set(.21*Math.sin(flip*Math.PI),0,side*(v.moto?1.54:Math.PI)*flip)
   const hop=Math.max(0,v.wreckHeight+6.46*age-8.49*age**2)
   v.pivot.position.y=v.center+hop+(v.moto?-.34:.22)*flip
   v.shadow.material.opacity=.83/(1+hop)
   v.tail.visible=false
 }
 updateCars(dt){
    const b=this.b
    if(b.wave!==this.wave||b.units.length!==this.views.length||b.units.some((u,i)=>this.views[i].type!==u.type))this.sync(b)
    for(let i=0;i<b.units.length;i++){
     const u=b.units[i],v=this.views[i],{group,car,tail}=v
     group.position.set(u.x,0,u.z);group.rotation.y=u.yaw
     if(!(u.hp>0)){this.wreck(v,u);continue}
     restore(v)
     group.visible=!(u.respawn>0)
     if(!group.visible)continue
     // Keep the transform current at all distances, but spend fewer animation
     // updates on distant racers. Split-screen uses the nearer player's distance.
     let range=0
     if(!v.hero){
       range=Infinity
       for(const p of this.follow)range=Math.min(range,(p.x-u.x)**2+(p.z-u.z)**2)
       const limit=this.quality===2?287:this.quality?215:168
       if(range>limit*limit){group.visible=false;v.fresh=true;continue}
     }
     const y=u.y||0
     v.pivot.position.y=y+v.center;v.pivot.rotation.set(u.pitch||0,0,u.roll||0)
     v.shadow.material.opacity=(v.moto?.74:.92)/(1+y*1.52)
     v.shadow.scale.setScalar(1+y*.072)
     tail.visible=y<.29&&range<6400&&(this.darkness>.06||this.weather===1||u.braking)
     tail.material.opacity=(.066+.159*this.darkness)*(u.braking?1.79:1)
     v.elapsed+=dt
     if(!v.fresh&&range>2601&&v.elapsed<(range>10000?.075:.032)&&!(u.shot>0))continue
     car.update(Math.min(.1,v.elapsed),u.speed,u.steer,u.slip,u.boost,u.speed<-1||u.braking,1-u.hp/u.max,u.gunYaw,u.shot>0,u.weapon,1-u.special/(u.specialTotal||1),u.jam>0,u.armor??0,u)
     v.elapsed=0;v.fresh=false
    }
 }
 pickups(p){
   for(let i=0;i<this.spots.length;i++){
     const g=this.spots[i],it=this.b.items[i]
     const range=Math.hypot(it.x-p.x,it.z-p.z)
     g.visible=it.cool<=0&&range<95
     if(!g.visible||it.type==='boost')continue
     const sign=g.children[0]
     sign.scale.setScalar(clamp(range*.067,.83,1.76))
     sign.position.y=.99+sign.scale.x*.48+Math.sin(this.t*2.8+i)*.035
   }
 }
 render(dt,rear1=false,rear2=false){
   this.t+=dt
   if(this.mode==='garage'){
     this.arena.update?.(this.t,0)
     this.studioCamera(dt)
     this.reflections.render(this.cam)
     this.post.render(dt,false)
     return
   }
   if(this.mode!=='game')return
   if(this.clock){
     this.clock.seek(this.b.t||0).apply(this.climate)
     this.darkness=this.clock.darkness;this.night=this.darkness>.53
     this.fx.setDarkness?.(this.darkness)
   }
   this.arena.update?.(this.t,this.darkness,this.b)
   this.observers(dt)
   this.updateCars(dt)
   this.objectives.update(this.b,this.t)
   this.fx.update(dt,this.b,this.follow[0])
   const {renderer:r,viewWidth:w,viewHeight:h}=this
   const auto=r.shadowMap.autoUpdate,[a,b]=this.follow
   const shared=this.split&&(a.x-b.x)**2+(a.z-b.z)**2<32**2
   try{
     if(this.split)r.setScissorTest(true)
     if(shared)this.lightAt((a.x+b.x)*.5,(a.z+b.z)*.5)
     for(let i=0;i<this.players.length;i++){
       const cam=this.cameras[i],p=this.follow[i],rear=i?rear2:rear1
       if(this.split){
         const x=this.sideBySide?i*w:0,y=this.sideBySide?0:(1-i)*h
         r.setScissor(x,y,w,h);r.setViewport(x,y,w,h)
       }
       this.chase(dt,i,rear);this.pickups(p)
       if(!shared)this.lightAt(p.x,p.z)
       if(shared&&i===1)r.shadowMap.autoUpdate=false
       this.vehicleLights(p);this.sky?.position.copy(cam.position)
       this.pursuit?.view(this.b,this.t,p,i,cam,dt)
       this.climate?.update(dt,this.t,cam,Math.abs(p.speed),this.quality,this.spill,this.pursuit?.spotlight)
       this.fx.view(cam,p)
       this.reflections.render(cam,i)
       this.pursuit?.mirror(p,rear)
       this.post.render(dt,rear,i)
     }
   }finally{
     r.shadowMap.autoUpdate=auto
     if(this.split){
       r.setScissorTest(false)
       r.setViewport(0,0,innerWidth,innerHeight)
     }
   }
 }
}

