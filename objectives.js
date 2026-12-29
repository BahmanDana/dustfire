import * as T from 'three'
import {baseModel} from './fleet.js'

const colors=[0x31dbff,0xff3d35]
const rgba=(color,strength=1)=>new T.Color(color).multiplyScalar(strength)
const placed=(parent,geometry,material,x=0,y=0,z=0)=>{
 const mesh=new T.Mesh(geometry,material)
 mesh.position.set(x,y,z);parent.add(mesh)
 return mesh
}
const smoke={transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,blending:T.AdditiveBlending}

// The boundary is a real cylinder in world space. Colour follows the viewer,
// so the two halves of a split-screen match can show different warnings.
function perimeter(parent,clock){
 const material=new T.ShaderMaterial({
  ...smoke,uniforms:{clock,radius:{value:1}},
  vertexShader:`
   varying vec2 coord;
   varying vec3 world;
   void main(){
     coord=uv;
     world=(modelMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   uniform float clock,radius;
   varying vec3 world;
   varying vec2 coord;
   void main(){
     float outside=smoothstep(radius-.62,radius+.91,length(cameraPosition.xz));
     vec3 tint=mix(vec3(.051,.52,1.53),vec3(1.71,.123,.021),outside);
     float h=coord.y;
     float distanceToEye=length(cameraPosition-world);
     float falloff=1.-smoothstep(.0,.93,h);
     float x=coord.x*max(8.,floor(radius*1.4));
     float strip=step(.51,fract(x+h*4.5));
     float filament=.24+pow(.5+.5*cos(x*6.283),7.);
     float wave=pow(.5+.5*sin(h*21.-clock*4.),26.);
     float fence=filament*(.057+.055*wave)+.035+wave*.086;
     float edges=exp(-h*111.)+.42*exp(-abs(h-.039)*177.)*(.28+.72*strip);
     float alpha=(fence*falloff+edges)*(1.-smoothstep(54.,177.,distanceToEye));
     gl_FragColor=vec4(tint,alpha*smoothstep(.15,1.7,distanceToEye));
     #include <colorspace_fragment>
   }`
 })
 const barrier=placed(parent,new T.CylinderGeometry(1,1,1,192,1,true),material,0,9,0)
 barrier.renderOrder=3
 const ring=placed(parent,new T.RingGeometry(.98,1,192).rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({...smoke,color:rgba(0xff930e,1.76),opacity:.79}),0,.051,0)
 return r=>{
   const radius=Math.max(1,r)
   material.uniforms.radius.value=radius
   barrier.scale.set(radius,18,radius)
   ring.scale.setScalar(radius)
 }
}

function beacon(parent,color,clock,radius=4.75,goal=false){
 const group=new T.Group();parent.add(group)
 const tube=new T.ShaderMaterial({
   ...smoke,uniforms:{clock,tint:{value:rgba(color,1.37)},goal:{value:goal}},
   vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`
     uniform float clock;uniform vec3 tint;uniform bool goal;varying vec2 coord;
     void main(){
       float h=coord.y;
       float pulse=pow(.5+.5*cos(h*18.+clock*5.),9.);
       float hash=step(.52,fract(coord.x*24.+h*2.7));
       float light=(.066+.052*pulse)*(1.-smoothstep(.0,1.,h));
       light+=(.38+hash*.43)*(1.-smoothstep(.03,.089,h));
       light+=.72*(1.-smoothstep(.0,.014,abs(h-.12)));
       if(goal){
         float notch=abs(fract(coord.x*9.)-.5)*.177;
         float mark=min(abs(h-.34-notch),abs(h-.49-notch));
         light+=.64*(1.-smoothstep(.021,.026,mark))*(.4+.6*pulse);
       }
       gl_FragColor=vec4(tint,light);
       #include <colorspace_fragment>
     }`
 })
 const height=goal?7.1:2.55
 placed(group,new T.CylinderGeometry(radius,radius,height,64,1,true),tube,0,height*.5,0)
 const lines=new T.MeshBasicMaterial({...smoke,color:rgba(color,1.36),opacity:.8})
 placed(group,new T.RingGeometry(radius-.245,radius,80).rotateX(-Math.PI/2),lines,0,.043,0)
 placed(group,new T.RingGeometry(radius-.61,radius-.56,80).rotateX(-Math.PI/2),lines,0,.041,0)
 if(goal){
   const signal=new T.ShaderMaterial({
    ...smoke,uniforms:{tint:{value:rgba(color,1.81)}},
    vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 tint;varying vec2 coord;void main(){
      gl_FragColor=vec4(tint,.34*pow(1.-coord.y,2.));
      #include <colorspace_fragment>
    }`
   })
   placed(group,new T.CylinderGeometry(.13,.49,34,16,1,true),signal,0,17,0)
 }
 return group
}

function flag(parent,team,clock){
 const mast=new T.Group();parent.add(mast)
 const fabric=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{clock,tint:{value:rgba(colors[team],1.28)}},
  vertexShader:`
   uniform float clock;varying vec2 coord;varying float fold;
   void main(){
    vec3 p=position;
    float u=uv.x;
    float phase=u*8.6-clock*6.6;
    p.z+=u*(.235*sin(phase)+.084*cos(phase*1.89+uv.y*1.5));
    p.y+=u*(.082*cos(phase*.84)-.109*u);
    fold=.83+.17*cos(phase+uv.y*.64);
    coord=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   uniform vec3 tint;varying vec2 coord;varying float fold;
   void main(){
    vec2 p=abs((coord-.5)*vec2(1.53,1.));
    float d=p.x+p.y;
    vec3 c=tint*(.85+.08*cos(coord.y*93.));
    if(coord.x<.067||p.y>.46)c*=.17;
    if(d<.337)c=vec3(.026,.037,.045);
    if(d<.252)c=vec3(1.);
    if(d<.134)c=tint;
    gl_FragColor=vec4(c*fold,1.);
    #include <colorspace_fragment>
   }`
 })
 const pole=new T.MeshStandardMaterial({color:0x7d8c99,metalness:.65,roughness:.38})
 placed(mast,new T.CylinderGeometry(.051,.074,3.8,12),pole,0,1.9,0)
 placed(mast,new T.SphereGeometry(.114,12,8),new T.MeshBasicMaterial({color:rgba(colors[team],2)}),0,3.83,0)
 const banner=placed(mast,new T.PlaneGeometry(2.15,1.34,26,6).translate(1.09,0,0),fabric,0,2.97,0)
 banner.frustumCulled=false
 return mast
}

// Team strips and emergency lights share a single draw call for every car.
function lightBars(parent){
 const model=new T.Object3D(),tint=new T.Color()
 const bars=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),72)
 bars.instanceMatrix.setUsage(T.DynamicDrawUsage);bars.frustumCulled=false;bars.count=0
 parent.add(bars)
 const pool=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.ShaderMaterial({
  ...smoke,vertexShader:`varying vec3 tint;varying vec2 coord;
   void main(){
     tint=instanceColor;coord=uv;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
   fragmentShader:`varying vec3 tint;varying vec2 coord;
    void main(){
      vec2 p=coord*2.-1.;
      vec2 d=max(abs(p)-vec2(.45,.41),vec2(0.));
      float glow=1.-smoothstep(.0,.56,length(d));
      gl_FragColor=vec4(tint,glow*glow*.58);
      #include <colorspace_fragment>
    }`
 }),48)
 pool.instanceMatrix.setUsage(T.DynamicDrawUsage);pool.frustumCulled=false;pool.count=0
 parent.add(pool)
 let n=0,m=0
 function strip(u,x,y,z,w,h,d,c,lum){
   if(n>=72)return
   const s=Math.sin(u.yaw),co=Math.cos(u.yaw)
   model.position.set(u.x+s*z+co*x,(u.y||0)+y,u.z+co*z-s*x)
   model.rotation.set(0,u.yaw,0)
   model.scale.set(w,h,d);model.updateMatrix()
   bars.setMatrixAt(n,model.matrix);bars.setColorAt(n++,tint.setHex(c).multiplyScalar(lum))
 }
 function reflection(u,x,z,w,d,c,lum){
   if(m>=48||u.y>.48)return
   const s=Math.sin(u.yaw),co=Math.cos(u.yaw)
   model.position.set(u.x+s*z+co*x,.052,u.z+co*z-s*x)
   model.rotation.set(0,u.yaw,0)
   model.scale.set(w,1,d);model.updateMatrix()
   pool.setMatrixAt(m,model.matrix)
   pool.setColorAt(m++,tint.setHex(c).multiplyScalar(lum))
 }
 return (units,t)=>{
   n=m=0
   for(const u of units){
     if(!(u.hp>0)||Math.abs(u.roll||0)>.16||Math.abs(u.pitch||0)>.23)continue
     const chassis=baseModel(u.type),moto=!!u.spec?.bike
     if(u.boss||u.police){
       const h=[1.49,1.86,1.32,1.4,1.66,2.06,1.28,1.34][chassis]||1.61
       const front=moto?-.66:chassis===5?-.15:.28
       const s=Math.sin(t*23+u.i*3.1)
       if(!moto)strip(u,0,h-.065,front,1.46,.085,.23,0x151515,1)
       for(const side of [-1,1]){
         const color=u.boss?0xff8911:side<0?0xff082d:0x1775ff
         strip(u,side*(moto?.19:.51),h,front,moto?.16:.36,.143,.199,
          color,s*side>.031?6.6:.24)
         reflection(u,side*.94,0,4.14,6.1,color,Math.max(0,s*side)*.93)
       }
     }
     if(u.team===0||u.team===1){
       const color=colors[u.team],r=chassis===4?2.16:2.46
       reflection(u,0,0,moto?2.33:4.83,moto?4.38:7.46,color,.84)
       if(!moto)strip(u,0,(chassis===1||chassis===5)?.511:.369,r-.085,1.38,.043,.09,color,2.1)
     }
   }
   for(const node of [bars,pool]){
     node.count=node===bars?n:m;node.visible=node.count>0
     if(node.visible){node.instanceMatrix.needsUpdate=true;node.instanceColor.needsUpdate=true}
   }
 }
}

// All hideouts share a projected annulus and a large, camera-facing garage symbol.
// The open chevrons leave the lane visible through the effect.
function sanctuary(parent,b,clock){
 const geo=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
 const mat=new T.ShaderMaterial({
  ...smoke,uniforms:{clock},
  vertexShader:`
   varying vec2 coord;
   void main(){
    coord=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform float clock;varying vec2 coord;
   void main(){
    float r=length(coord), a=atan(coord.y,coord.x);
    float line=smoothstep(.935,.954,r)*(1.-smoothstep(.971,.988,r));
    float dashes=step(.16,fract(a*3.82+clock*.18))*smoothstep(.864,.875,r)*(1.-smoothstep(.91,.922,r));
    float glow=exp(-abs(r-.925)*12.)*.32;
    float wave=pow(.5+.5*cos(r*10.+clock*3.),8.)*.11;
    float alpha=line+dashes*.68+glow+(.075+wave)*(1.-smoothstep(.78,1.,r));
    gl_FragColor=vec4(.036,1.31,.74,alpha);
    #include <colorspace_fragment>
   }`
 })
 const circles=new T.InstancedMesh(geo,mat,b.hideouts.length)
 parent.add(circles)
 const img=document.createElement('canvas');img.width=img.height=192
 const ctx=img.getContext('2d')
 ctx.fillStyle='#06322d';ctx.strokeStyle='#48ffbb';ctx.lineJoin='round';ctx.lineWidth=7
 ctx.beginPath();ctx.moveTo(96,8);ctx.lineTo(170,38);ctx.lineTo(170,98);ctx.lineTo(139,145);ctx.lineTo(96,176);ctx.lineTo(53,145);ctx.lineTo(22,98);ctx.lineTo(22,38);ctx.closePath()
 ctx.fill();ctx.stroke()
 ctx.strokeStyle='#f0fff8';ctx.lineWidth=9
 ctx.beginPath();ctx.moveTo(52,113);ctx.lineTo(52,76);ctx.lineTo(96,49);ctx.lineTo(140,76);ctx.lineTo(140,113)
 for(let y=83;y<=113;y+=15){ctx.moveTo(68,y);ctx.lineTo(124,y)}
 ctx.stroke()
 const tex=new T.CanvasTexture(img);tex.colorSpace=T.SRGBColorSpace
 const icon=new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,alphaTest:.1,toneMapped:false})
 const symbols=b.hideouts.map((h,i)=>{
  const m=new T.Matrix4().makeScale(h.r,1,h.r);m.setPosition(h.x,.09,h.z);circles.setMatrixAt(i,m)
  const sprite=new T.Sprite(icon);sprite.position.set(h.x,5,h.z);parent.add(sprite)
  return sprite
 })
 return (b,t)=>{
  const ready=b.bounty>=b.targetScore
  for(let i=0;i<symbols.length;i++){
   const sprite=symbols[i]
   sprite.position.y=5.1+.25*Math.sin(t*2.7+i)
   sprite.scale.setScalar(ready?5.8:4.15)
  }
  icon.opacity=ready?1:.74
 }
}

// Folding spike rail with two staggered rows of steel teeth, hazard-stripe gates
// and flashing blue/red lamps. Three total draw calls independent of trap count.
function spikeMats(parent){
 const dummy=new T.Object3D(),tint=new T.Color()
 const batch=(geo,mat,count)=>{
  const mesh=new T.InstancedMesh(geo,mat,count)
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0
  parent.add(mesh);return mesh
 }
 const panels=batch(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.65}),141)
 const teeth=batch(new T.ConeGeometry(.115,.36,5),new T.MeshStandardMaterial({color:0xc2c9d0,metalness:.63,roughness:.32}),210)
 const lights=batch(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),80)
 function part(m,o,x,y,z,w,h,d,c,lum=1,tilt=0){
  const s=Math.sin(o.yaw),co=Math.cos(o.yaw)
  dummy.position.set(o.x+co*x+s*z,y,o.z+co*z-s*x)
  dummy.rotation.set(0,o.yaw,tilt,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix()
  m.setMatrixAt(m.count,dummy.matrix)
  if(c!==undefined)m.setColorAt(m.count,tint.setHex(c).multiplyScalar(lum))
  m.count++
 }
 return (b,t)=>{
  panels.count=teeth.count=lights.count=0
  for(const o of b.blocks){
   part(panels,o,0,.074,0,o.w,.15,1.04,0x15191f)
   const n=Math.min(34,Math.floor(o.w/.25))
   for(let i=0;i<n;i++)for(const side of [-1,1]){
    part(teeth,o,((i+.5+side*.13)/n-.5)*o.w,.31,.25*side,1,1,1)
   }
   for(const side of [-1,1]){
    const x=side*o.w*.5,blink=Math.sin(t*18)*side>0
    part(panels,o,x,.11,0,1.08,.22,1.42,0x21242a)
    part(panels,o,x,.73,0,.18,1.3,.22,0x5d6570)
    part(panels,o,x,.94,0,1.18,.54,.31,0xecdece)
    for(let k=-1;k<=1;k++)for(const z of [-.16,.16])part(panels,o,x+k*.36,.94,z,.21,.56,.035,0xd01812,1,-.38)
    part(lights,o,x,1.48,0,.48,.35,.32,side>0?0xff170e:0x168dff,blink?6:.38)
    part(lights,o,0,.148,.49*side,o.w,.042,.062,0xff3f0b,blink?4:1.6)
    for(let j=0;j<4;j++)part(lights,o,side*(1.07+j*.1),.067,1.66+j,1.58,.034,.18,0xff5020,
     1.65+1.35*Math.cos(j+t*8),0)
   }
  }
  for(const mesh of [panels,teeth,lights]){
   mesh.visible=mesh.count>0;mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
  }
 }
}

export class Objectives{
 constructor(scene,b){
   const parent=this.group=new T.Group()
   parent.name='Match objectives';scene.add(parent)
   const clock=this.clock={value:0}
   if(b.mode===3)this.zone=perimeter(parent,clock)
   if(b.mode===8){
     this.poles=colors.map((_,team)=>flag(parent,team,clock))
     this.bases=colors.map(tint=>beacon(parent,tint,clock))
   }
   if(b.mode===6)this.goal=beacon(parent,0xffc745,clock,4.27,true)
   if(b.mode===7){
    this.cover=sanctuary(parent,b,clock)
    this.traps=spikeMats(parent)
   }
   if([4,5,7,8].includes(b.mode))this.lights=lightBars(parent)
 }
 update(b,t){
   this.clock.value=t
   this.cover?.(b,t)
   this.traps?.(b,t)
   if(this.zone)this.zone(b.zone??100)
   if(this.goal){
     this.goal.visible=!!b.goal
     if(b.goal)this.goal.position.set(b.goal.x,0,b.goal.z)
   }
   if(this.poles)for(const team of [0,1]){
     const f=b.flags?.[team],mast=this.poles[team],base=this.bases[team]
     mast.visible=base.visible=!!f
     if(!f)continue
     base.position.set(f.homeX,0,f.homeZ)
     const carrier=typeof f.carrier==='number'?b.units[f.carrier]:f.carrier
     if(carrier){
       const a=carrier.yaw,c=Math.cos(a),s=Math.sin(a),moto=carrier.spec?.bike
       const rear=moto?.97:1.75,side=moto?.29:.71
       mast.position.set(carrier.x+rear*s+side*c,(carrier.y||0)+.64,carrier.z+rear*c-side*s)
       mast.rotation.y=a-.58;mast.scale.setScalar(.68)
     }else{
       mast.position.set(f.x,0,f.z)
       mast.rotation.y=-.55+.18*Math.sin(t*.81)
       mast.scale.setScalar(1)
     }
   }
   this.lights?.(b.units,t)
 }
}
