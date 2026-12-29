import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {baseModel} from './fleet.js'

const {lerp,clamp,smoothstep}=T.MathUtils
const V=T.Vector3,tau=2*Math.PI
const transparent={transparent:true,depthWrite:false,blending:T.AdditiveBlending,forceSinglePass:true}
const up=new V(0,1,0)
const sapphire=0x1870ff,scarlet=0xff1536
const roofs=[1.49,1.86,1.32,1.40,1.66,2.06,1.28,1.34]
const chins=[2.45,2.44,2.42,2.30,2.17,2.46,1.05,1.15]

// One opaque draw for the airframe. Only the two rotors turn independently.
function aircraft(){
 const root=new T.Group(),parts=[]
 const white=0xe0e7e8,blue=0x183050,shadow=0x0d1523,glass=0x234052,red=0xe43224
 function add(g,color){
   const mesh=g.index?g.toNonIndexed():g
   mesh.deleteAttribute('uv')
   const n=mesh.getAttribute('position').count,col=new T.Color(color)
   const data=new T.BufferAttribute(new Float32Array(n*3),3)
   for(let i=0;i<n;i++)data.setXYZ(i,col.r,col.g,col.b)
   mesh.setAttribute('color',data)
   parts.push(mesh)
 }
 function beam(a,b,r,c,tip=r){
   const start=new V(...a),end=new V(...b)
   const axis=end.clone().sub(start),q=new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize())
   const middle=start.lerp(end,.5)
   const shape=new T.CylinderGeometry(tip,r,axis.length(),9,1).applyQuaternion(q)
   add(shape.translate(middle.x,middle.y,middle.z),c)
 }
 function box(x,y,z,w,h,d,color,angle=0){
   add(new T.BoxGeometry(w,h,d).rotateX(angle).translate(x,y,z),color)
 }
 function ellipsoid(x,y,z,w,h,d,color){
   add(new T.SphereGeometry(1,18,12).scale(w,h,d).translate(x,y,z),color)
 }
 function bake(parent,mat){
   const mesh=new T.Mesh(mergeGeometries(parts),mat)
   parent.add(mesh)
   for(const g of parts)g.dispose()
   parts.length=0
   return mesh
 }
 // Turbine nacelles, swept tail boom, stabilizer and two landing skids.
 ellipsoid(0,0,-.2,1.39,1.27,3.43,white)
 ellipsoid(0,.27,-1.23,1.363,1.07,2.48,glass)
 ellipsoid(0,-.48,-.46,1.31,.92,3.13,blue)
 ellipsoid(0,1.04,.71,.83,.49,1.83,shadow)
 ellipsoid(0,-1.14,-2.05,.34,.3,.36,shadow)
 beam([0,.27,1.3],[0,1.12,8.5],.67,white,.16)
 beam([0,.78,3.8],[0,1.28,7.9],.09,blue,.05)
 box(0,1.73,8.21,.17,2.57,1.05,blue,.38)
 box(0,2.84,8.65,.21,.23,1.09,red,.38)
 box(0,1.03,6.45,3.8,.113,.61,white)
 for(const side of [-1,1]){
   beam([side*.51,1.07,.22],[side*.61,1.03,2.51],.39,blue,.273)
   beam([side*.61,1.03,2.42],[side*.61,1.02,2.68],.25,shadow)
   box(side*1.318,.16,.22,.21,1.69,1.65,white)
   box(side*1.431,.49,.21,.041,.72,1.4,glass)
   box(side*1.432,-.432,.21,.052,.28,1.67,blue)
   box(side*1.432,-.223,.21,.055,.086,1.67,red)
   beam([side*1.33,-.29,-.73],[side*.883,1.06,-.73],.053,white)
   beam([side*1.31,-.27,-1.88],[side*.87,1.04,-1.78],.046,white)
   beam([side*1.21,-.37,-2.11],[side*.42,-.45,-3.65],.063,blue)
   for(const z of [-1.23,1.17])beam([side*.72,-.83,z],[side*1.35,-1.91,z],.086,shadow)
   beam([side*1.35,-1.92,-2.23],[side*1.35,-1.92,2.49],.096,shadow)
   beam([side*1.35,-1.92,-2.23],[side*1.35,-1.71,-2.71],.087,shadow)
   beam([0,.75,-2.92],[side*.28,1.17,-1.92],.036,white)
 }
 beam([0,-.45,-3.69],[0,.77,-3.35],.044,white)
 beam([0,.77,-3.35],[0,1.17,-2.06],.043,white)
 beam([0,1.21,.22],[0,2.22,.22],.14,shadow)
 box(0,2.18,.22,.61,.16,.61,shadow)
 const standard=new T.MeshStandardMaterial({roughness:.43,metalness:.21,vertexColors:true})
 const shell=bake(root,standard)
 shell.name='Air patrol'
 for(let j=0;j<4;j++){
   const a=j*tau/4
   add(new T.BoxGeometry(.278,.05,5.83).translate(0,0,3.13).rotateY(a),shadow)
   add(new T.BoxGeometry(.28,.055,.35).translate(0,0,6.06).rotateY(a),0xf3b823)
 }
 const blades=bake(root,standard)
 blades.position.set(0,2.28,.22)
 for(let j=0;j<3;j++)add(new T.BoxGeometry(.076,.94,.18).translate(0,.51,0).rotateX(j*tau/3),white)
 const tail=bake(root,standard)
 tail.position.set(.21,1.44,8.41)
 // Faint rotor disc gives the blades angular blur without extra geometry.
 const disk=new T.Mesh(new T.RingGeometry(.73,6.21,44).rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({transparent:true,opacity:.105,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,color:0x142032}))
 disk.position.copy(blades.position);root.add(disk)
 return {root,blades,tail}
}

// Each projected aperture is depth tested in the scene, including the wet
// road reflection. Glare never shines through the back of a building.
function lightSprites(group){
 const geo=new T.PlaneGeometry(1,1)
 const material=new T.ShaderMaterial({
  ...transparent,
  vertexShader:`
   varying vec2 offset;
   varying vec3 tint;
   void main(){
    vec4 center=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
    vec2 scale=vec2(instanceMatrix[0][0],instanceMatrix[1][1]);
    vec2 halo=position.xy*scale;
    center.xy+=halo;
    center.z+=.072;
    offset=position.xy*2.;
    tint=instanceColor*smoothstep(1.3,4.6,-center.z);
    gl_Position=projectionMatrix*center;
   }`,
  fragmentShader:`
   varying vec2 offset;
   varying vec3 tint;
   void main(){
    vec2 q=offset*vec2(1.98,1.);
    float r=length(q);
    float aura=exp(-r*4.85)*(1.-smoothstep(.48,.98,r));
    float streak=exp(-abs(q.y)*43.)*exp(-abs(q.x)*1.6)*(1.-smoothstep(.7,1.,abs(offset.x)));
    float light=.49*aura+.24*streak;
    vec3 shine=tint*light;
    float core=1.-smoothstep(.016,.143,r);
    shine+=tint*core*.86+dot(tint,vec3(.39))*core*.34;
    gl_FragColor=vec4(shine,1.);
    #include <colorspace_fragment>
   }`
 })
 const sprite=new T.InstancedMesh(geo,material,72)
 sprite.frustumCulled=false;sprite.renderOrder=8
 sprite.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const tint=new T.Color(),matrix=new T.Matrix4()
 sprite.count=0;group.add(sprite)
 function emit(x,y,z,w,c,amount){
   if(sprite.count>=72||amount<.012)return
   matrix.makeScale(w,w*.5,1).setPosition(x,y,z)
   sprite.setMatrixAt(sprite.count,matrix)
   sprite.setColorAt(sprite.count++,tint.setHex(c).multiplyScalar(amount))
 }
 return {
   emit,
   reset(){sprite.count=0},
   flush(){
     sprite.visible=!!sprite.count
     if(sprite.visible){sprite.instanceMatrix.needsUpdate=true;sprite.instanceColor.needsUpdate=true}
   }
 }
}

// Connect the moving lamp and its projected footprint. The elliptical lower
// section stays flush with the road even at very shallow incidence angles.
function searchBeam(parent){
 const slots={lamp:{value:new V()},foot:{value:new V()},ellipse:{value:new V()},
   brightness:{value:0},mist:{value:0},seconds:{value:0}}
 const cone=new T.Mesh(new T.CylinderGeometry(1,1,1,40,1,true),new T.ShaderMaterial({
  ...transparent,side:T.DoubleSide,uniforms:slots,
  vertexShader:`
   uniform vec3 lamp,foot,ellipse;
   varying vec3 pos;
   varying vec3 n;
   varying float progress;
   void main(){
    progress=.5-position.y;
    vec2 dir=normalize(foot.xz-lamp.xz);
    vec2 crossway=vec2(-dir.y,dir.x);
    vec3 p=vec3(dir.x,0.,dir.y)*ellipse.x*position.x+vec3(crossway.x,0.,crossway.y)*ellipse.y*position.z;
    pos=mix(lamp+p*.018,foot+p,progress);
    n=normalize(p-normalize(lamp-foot)*dot(normalize(lamp-foot),p));
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
   }`,
  fragmentShader:`
   uniform float brightness,seconds,mist;
   varying vec3 pos;
   varying vec3 n;
   varying float progress;
   void main(){
    vec3 v=cameraPosition-pos;
    float face=abs(dot(normalize(n),normalize(v)));
    float aperture=.18+.82*pow(clamp(face+.012,0.,1.),.88);
    float turbulence=1.+.06*sin(dot(pos,vec3(.58,.47,.29))+seconds*1.2);
    float strength=aperture*turbulence*(.137+mist*.069)/(.38+progress);
    strength*=smoothstep(1.4,9.,length(v))*smoothstep(0.,2.7,pos.y);
    gl_FragColor=vec4(.8,.887,1.,strength*brightness);
    #include <colorspace_fragment>
   }`
 }))
 cone.frustumCulled=false;cone.renderOrder=6;parent.add(cone)
 const pool=new T.Mesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.ShaderMaterial({
  ...transparent,uniforms:slots,side:T.DoubleSide,
  vertexShader:`varying vec2 coord;
   void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 coord;uniform float brightness;
   void main(){
    float r=length(coord);
    float falloff=(1.-smoothstep(.56,.99,r))*(.44+.56*exp(-3.9*r*r));
    gl_FragColor=vec4(.76,.88,1.,.38*falloff*brightness);
    #include <colorspace_fragment>
   }`
 }))
 parent.add(pool)
 return (lamp,foot,t,brightness,mist)=>{
   slots.lamp.value.copy(lamp);slots.foot.value.copy(foot)
   const slant=lamp.distanceTo(foot),r=slant*.073
   const major=r*clamp(slant/lamp.y,1,3.26)
   slots.ellipse.value.set(major,r,0)
   slots.brightness.value=brightness;slots.seconds.value=t;slots.mist.value=mist
   pool.position.copy(foot);pool.position.y=.069
   pool.scale.set(major,1,r)
   pool.rotation.y=Math.atan2(lamp.z-foot.z,foot.x-lamp.x)
   cone.visible=pool.visible=brightness>.012
 }
}

// Each display has an independent flight path for a split-screen chase.
// The search is visual only, sightlines and arrests belong to the simulation.
const patrol=()=>({body:new V(),target:new V(),yaw:0,dim:0,started:false})
const temp=new V(),lamp=new V(),desired=new V(),focus=new V()
function snapStreet(x,z){
 const laneX=Math.round(x/54)*54,laneZ=Math.round(z/54)*54
 if(Math.abs(x-laneX)<Math.abs(z-laneZ))return [laneX+clamp(x-laneX,-3,3),z]
 return [x,laneZ+clamp(z-laneZ,-3,3)]
}
export class PursuitVisuals{
 constructor(world){
   this.world=world
   this.group=new T.Group();this.group.name='Police pursuit'
   world.scene.add(this.group)
   this.rigs=[patrol(),patrol()]
   this.heli=aircraft()
   this.group.add(this.heli.root)
   this.sprites=lightSprites(this.group)
   this.beam=searchBeam(this.group)
   this.edge=new T.Vector4()
   this.monitor=new T.Vector4()
   this.rear=new T.PerspectiveCamera(26,4,.21,162)
   this.lastMirror=-100
   // Keep the spotlight in the light list with zero intensity between
   // flybys to avoid compiling a new PBR program when heat reaches four.
   if(world.quality>0){
     const spot=this.spotlight=new T.SpotLight(0xddedff,0,104,.092,.52,1.98)
     this.group.add(spot,spot.target)
   }
 }
 // Restrict the extra rear-facing render to large desktop displays.
 // On automatic quality alternate it with the planar road pass.
 mirror(driver,back){
   const w=this.world,{scene,renderer,quality,reflections}=w
   this.monitor.set(0,0,0,0)
   if(back||driver.hp<=0||w.split||!quality||w.scale<.83||innerWidth<1160||innerHeight<620||
      document.body.classList.contains('touch')||matchMedia('(pointer:coarse)').matches)return
   const aspect=2.4*innerWidth/innerHeight
   if(!this.feed){
     const width=quality===2?512:352
     this.feed=new T.WebGLRenderTarget(width,Math.round(width/aspect),{
       type:w.floatColor?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true,
       colorSpace:T.LinearSRGBColorSpace
     })
     this.feed.texture.name='Patrol mirror'
   }
   this.monitor.set(.79,.92,.09,.0375)
   if(w.t-this.lastMirror<(quality===2?.036:.069))return
   if(quality===1&&reflections.frame%2&&w.t-this.lastMirror<.103)return
   this.lastMirror=w.t
   const cam=this.rear,s=Math.sin(driver.yaw),c=Math.cos(driver.yaw)
   const height=(driver.y||0)+(driver.spec.bike?1.31:1.55)
   cam.position.set(driver.x+2.55*s,height,driver.z+2.55*c)
   cam.lookAt(driver.x+19*s,height-.65,driver.z+19*c)
   cam.aspect=aspect;cam.updateProjectionMatrix();cam.updateMatrixWorld()
   const target=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate
   const saved=reflections.strength.value
   const hero=w.views[driver.i]?.group,visible=hero?.visible
   try{
     renderer.shadowMap.autoUpdate=false
     reflections.strength.value=0
     if(hero)hero.visible=false
     renderer.setRenderTarget(this.feed);renderer.render(scene,cam)
   }finally{
     if(hero)hero.visible=visible
     reflections.strength.value=saved
     renderer.shadowMap.autoUpdate=shadows
     renderer.setRenderTarget(target)
   }
 }
 dispose(){this.feed?.dispose()}
 search(b,t,driver,index,dt){
   const {world,heli,spotlight}=this
   const active=(b.heat??b.wave)>=4&&b.chase!=='escaped'&&b.chase!=='busted'
   const rig=this.rigs[index]
   heli.root.visible=active
   if(!active){
     rig.started=false;rig.dim=0
     if(spotlight)spotlight.intensity=0
     this.beam(up,temp.set(2,0,2),t,0,0)
     return
   }
   const damp=rate=>rig.started?1-Math.exp(-dt*rate):1
   const searching=b.chase==='search'||b.chase==='cooldown'
   const tracked=driver.spotted&&!driver.hidden?driver:b.players.find(u=>u.spotted&&!u.hidden&&u.hp>0)
   const target=tracked||(searching?b.lastSeen:null)||driver
   const angle=tracked?.yaw??driver.yaw
   const s=Math.sin(angle),c=Math.cos(angle)
   const sweep=searching||driver.hidden?18:2.45
   // Illuminate the road just ahead of the visible player. When the crew
   // loses contact the search stays near the last sighting.
   const ahead=searching?0:4.7+Math.abs(target.speed||0)*.23
   focus.set(target.x-s*ahead+Math.sin(.83*t)*sweep,.065,target.z-c*ahead+Math.cos(1.11*t)*sweep)
   const lead=46+4.9*Math.cos(t*.32)
   const side=Math.sin(t*.365)*16.2+Math.cos(t*.14)*9
   const altitude=16.48+1.26*Math.sin(t*.83)
   desired.set(target.x-s*lead+c*side,altitude,target.z-c*lead-s*side)
   if(world.map===13){
     const [x,z]=snapStreet(desired.x,desired.z)
     desired.x=x;desired.z=z
     const [fx,fz]=snapStreet(focus.x,focus.z)
     focus.x=fx;focus.z=fz
   }
   const pos=rig.body
   if(pos.distanceToSquared(desired)>140**2)rig.started=false
   pos.lerp(desired,damp(1.38));rig.target.lerp(focus,damp(4.53))
   if(world.map===13){
     // Keep the rotors clear of office towers while changing city blocks.
     const [x,z]=snapStreet(pos.x,pos.z)
     pos.x=x;pos.z=z
   }
   // The observer's swivelling lamp tracks the car independently of the
   // pilot's banking manoeuvre, so the airframe can traverse the street.
   const yaw=Math.atan2(pos.x-rig.target.x,pos.z-rig.target.z)+1.08*Math.cos(t*.39)
   const turn=Math.atan2(Math.sin(yaw-rig.yaw),Math.cos(yaw-rig.yaw))
   rig.yaw+=turn*damp(2.85)
   pos.y=Math.max(14.5,pos.y)
   heli.root.position.copy(pos)
   const bank=rig.started?clamp(turn*.1,-.17,.17):0
   heli.root.rotation.set(-.073+Math.sin(.93*t)*.042,rig.yaw,.131*Math.sin(.63*t)+bank,'YXZ')
   heli.blades.rotation.y=t*31;heli.tail.rotation.x=t*67
   lamp.set(0,-1.34,-2.16).applyQuaternion(heli.root.quaternion).add(pos)
   const aim=rig.target
   let blocked=false
   if(world.map===13){
     // A short line of samples avoids projecting through towers or bridges.
     for(let k=1;k<16;k++){
       temp.lerpVectors(lamp,aim,k/16)
       const dx=temp.x-Math.round(temp.x/54)*54,dz=temp.z-Math.round(temp.z/54)*54
       if(Math.min(Math.abs(dx),Math.abs(dz))>10||Math.abs(Math.abs(temp.z)-108)<5.9&&temp.y<13.2){blocked=true;break}
     }
   }
   const distance=lamp.distanceTo(aim)
   const level=blocked?0:(1-smoothstep(distance,73,102))*(searching?.7:1)
   rig.dim=lerp(rig.dim,level,damp(blocked?12:5))
   rig.started=true
   if(spotlight){
     spotlight.intensity=world.quality?rig.dim*distance**2*1.72:0
     spotlight.position.copy(lamp);spotlight.target.position.copy(aim)
   }
   this.beam(lamp,aim,t,rig.dim*(1-.18*world.darkness),world.weather===2?1:world.weather?.61:.18)
   const emitter=this.sprites.emit
   emitter(lamp.x,lamp.y,lamp.z,8.9,0xc0eaff,rig.dim*2.75)
   temp.set(.22,2.88,8.68).applyQuaternion(heli.root.quaternion).add(pos)
   emitter(temp.x,temp.y,temp.z,5.1,scarlet,Math.sin(t*7.9)>.31?2:.12)
   for(const side of [-1,1]){
     temp.set(side*1.47,.36,.33).applyQuaternion(heli.root.quaternion).add(pos)
     emitter(temp.x,temp.y,temp.z,4.22,side<0?sapphire:scarlet,.89+.65*side*Math.sin(t*12.2))
   }
 }
 view(b,t,driver,index,cam,dt){
   const {sprites,edge,world}=this
   sprites.reset()
   this.search(b,t,driver,index,dt)
   let best=0
   edge.set(0,0,0,0)
   for(const u of b.units){
     if(!u.police||!(u.hp>0)||u.respawn>0||Math.abs(u.roll||0)>.19)continue
     const d2=(u.x-driver.x)**2+(u.z-driver.z)**2
     if(d2>130*130)continue
     const chassis=baseModel(u.type),moto=!!u.spec?.bike
     const s=Math.sin(u.yaw),c=Math.cos(u.yaw),h=roofs[chassis]+(u.y||0)
     const z=moto?-.66:chassis===5?-.15:.28
     const phase=Math.sin(t*23+u.i*3.1)
     const strength=1-smoothstep(d2,26,53*53)
     if(strength>best){
       const x=cam.matrixWorld.elements
       const dx=u.x-driver.x,dz=u.z-driver.z
       const side=clamp((dx*x[0]+dz*x[2])/Math.max(3,Math.sqrt(d2)),-1,1)
       const rear=clamp((dx*x[8]+dz*x[10])/Math.max(3,Math.sqrt(d2)),0,1)
       best=strength
       const amount=(.18+.82*phase*phase)*best*(.54+.46*rear)
       edge.set(side,phase<0?amount:0,phase>0?amount:0,rear)
     }
     if(Math.abs(u.pitch||0)>.23)continue
     for(const side of [-1,1]){
       const x=side*(moto?.19:.51),tint=side<0?scarlet:sapphire
       const pulse=smoothstep(side*phase,-.09,.65),power=(.063+1.57*pulse)*(1+world.darkness*.33)
       sprites.emit(u.x+s*z+c*x,h+.075,u.z+c*z-s*x,4.25,tint,power)
       if(moto)continue
       const nose=chins[chassis]
       sprites.emit(u.x-s*nose+side*c*.387,(u.y||0)+.78,u.z-c*nose-side*s*.387,2.03,tint,power*.85)
       sprites.emit(u.x+s*nose+side*c*.378,(u.y||0)+.67,u.z+c*nose-side*s*.378,1.87,tint,power*.65)
     }
   }
   sprites.flush()
 }
}
