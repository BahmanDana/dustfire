import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {baseModel} from './fleet.js'
import {extraEvents} from './weapons.js'

const {sin,cos,hypot,random,max,min,pow}=Math, tau=Math.PI*2
const rand=(a,b)=>a+(b-a)*random(), sat=x=>min(1,max(0,x))
const v=new T.Vector3(), obj=new T.Object3D(), tint=new T.Color()
const colors=new Map()
const barrels=[1.654,2.061,1.476,1.56,1.833,2.233,1.055,1.171]
const pivots=[.148,-.343,.148,.165,.425,-.128,-.72,-.77]
const empColor=0xba75ff,railColor=0x36e4ff,arcColor=0x5affb6,reactiveColor=0x6cabff
const wheelsCar=[-.93,.93],wheelsBike=[0]
const bikeParts=[
 {axle:.82,tread:.235,exhaustX:.235,exhaustY:.67,exhaustZ:1.008,tailY:.912,tailZ:.997},
 {axle:.89,tread:.253,exhaustX:.277,exhaustY:.734,exhaustZ:1.125,tailY:.992,tailZ:1.11}
]
const terrainDust=[0xb8aca2,0xe9b07c,0xa9a39e,0x9598a2,0xd4bb90,0x9d9794,0x957f75,0xb19873,0xe4d6aa,
 0xb9ada7,0xd9eeff,0xdcb880,0x9e865d,0x95878a,0x817470]
const bikeFor=u=>bikeParts[baseModel(u.type)-6]||(u.spec?.bike?bikeParts[0]:null)
const barrelHeight=u=>(barrels[baseModel(u.type)]||1.65)+(u.y||0)+
 ([0,-.077,.132][u.kit?.mount]||0)*(bikeFor(u)?.52:1)+([0,-.07,.095][u.kit?.height]||0)
const fxHue={swarm:0xffae44,plasma:0xc48aff,laser:0xff244d,drone:0x57eaff,airstrike:0xff492b,
 gatling:0xffd470,smart:0xff6048,barrier:0x51daf7,freeze:0x96e8ff,shockwave:0xffbb55,cluster:0xff8635,leech:0x62f5b2}
const elevation=u=>u.y||0
function rgb(hex){
 if(!colors.has(hex))colors.set(hex,new T.Color(hex))
 return colors.get(hex)
}

// Texture alpha carries smoke turbulence, flame core detail and a soft lens flare.
function mask(kind){
 const n=128, grid=new Float32Array(64*64)
 let seed=1049
 for(let i=0;i<grid.length;i++)grid[i]=(seed=seed*16807%2147483647)/2147483647
 function noise(x,y){
  let i=Math.floor(x),j=Math.floor(y),s=x-i,t=y-j
  s*=s*(3-2*s);t*=t*(3-2*t)
  let a=(i,j)=>grid[(i&63)+64*(j&63)]
  return ((1-s)*a(i,j)+s*a(i+1,j))*(1-t)+((1-s)*a(i,j+1)+s*a(i+1,j+1))*t
 }
 const bytes=new Uint8Array(n*n*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let a=x/n-.5,b=y/n-.5,r=2*hypot(a,b),i=(x+n*y)*4
  let f=noise(x*.041,y*.041)*.55+noise(x*.11,y*.11)*.27+noise(x*.22,y*.22)*.13+noise(x*.48,y*.48)*.05
  let k=r+(kind==='fire'?1.2:.74)*(f-.5)
  let alpha=kind==='dust'?sat((1-k)*1.48)*sat((1-r)*4)*(1.07-.7*f)
    :kind==='flare'?pow(sat(1-r),3.7)
    :kind==='burn'?sat((1-k)*1.75)*sat((1-r)*4)*(.95-.4*f)
    :kind==='wave'?sat(1-Math.abs(r-.87+f*.08)*10)*(.95-f)
    :sat((.87-k)*4)*sat((1-r)*4)
  if(kind==='tire'){
   const across=2*Math.abs(a)
   const ribs=1-.5*sat(1-Math.abs(across-.26)*13)-.38*sat(1-Math.abs(across-.61)*14)
   alpha=ribs*sat((1-across)*5)*(.78+.36*f)
  }
  bytes[i]=kind==='fire'?255*sat(1.11-k):255
  bytes[i+1]=bytes[i+2]=255;bytes[i+3]=255*sat(alpha)
 }
 let tex=new T.DataTexture(bytes,n,n)
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.generateMipmaps=true;tex.needsUpdate=true
 return tex
}

function batch(scene,maxCount,mode,order){
 const streak=mode==='line'||mode==='rim',g=new T.InstancedBufferGeometry()
 const ground=mode==='ground'
 const soften=mode==='fire'||mode==='dust'
 g.setAttribute('position',new T.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,.5,0],3))
 g.setIndex([0,1,2,2,3,0])
 function attr(name,size){
  const a=new T.InstancedBufferAttribute(new Float32Array(size*maxCount),size)
  a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);return a
 }
 const a=attr('anchor',4),b=attr('extra',3),c=attr('tint',4)
 let m=new T.ShaderMaterial({
  transparent:true,blending:soften||mode==='rim'?T.NormalBlending:T.AdditiveBlending,
  depthWrite:false,toneMapped:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{stamp:{value:streak||ground?null:mask(mode)}},
  vertexShader:`
    attribute vec4 anchor;
    attribute vec3 extra;
    attribute vec4 tint;
    varying vec4 colorV;
    varying vec2 uvV;
    ${ground?'varying vec3 ring;':''}
    ${soften?'varying float groundClearance;':''}
    void main(){
      colorV=tint;
      uvV=position.xy+0.5;
      vec3 eye=(viewMatrix*vec4(anchor.xyz,1.)).xyz;
      ${ground?`
       ring=extra;
       eye=(viewMatrix*vec4(anchor.xyz+vec3(position.x,0.,position.y)*anchor.w,1.)).xyz;`:streak?`
       vec3 end=(viewMatrix*vec4(extra,1.)).xyz;
       vec2 sideAxis=vec2(eye.y*end.z-end.y*eye.z,end.x*eye.z-eye.x*end.z);
       sideAxis/=max(0.00001,length(sideAxis));
       eye=mix(eye,end,uvV.x);
       colorV.a*=smoothstep(.18,1.35,-eye.z);
       eye.xy+=position.y*sideAxis*anchor.w;`:`
       float c=cos(extra.x),s=sin(extra.x);
       vec2 offset=mat2(c,s,-s,c)*position.xy*anchor.w*vec2(1.,extra.y);
       eye.xy+=offset;
       ${soften?'groundClearance=anchor.y+dot(offset,viewMatrix[1].xy);':''}
       colorV.a*=smoothstep(2.2,8.35,-eye.z);`}
      gl_Position=projectionMatrix*vec4(eye,1.);
    }`,
  fragmentShader:`
    uniform sampler2D stamp;
    varying vec4 colorV;
    varying vec2 uvV;
    ${ground?'varying vec3 ring;':''}
    ${soften?'varying float groundClearance;':''}
    void main(){
      float a=${ground?'1.':streak?'(1.-abs(uvV.y*2.-1.))*(.45+.55*uvV.x)':'texture2D(stamp,uvV).a'};
      ${ground?`
       vec2 p=uvV*2.-1.;
       float r=length(p);
       float delta=abs(r-.905);
       float angle=atan(p.y,p.x)+ring.x;
       float w=max(ring.y,fwidth(r));
       a=(1.-smoothstep(w*.27,w,delta))+.32*exp(-27.*delta);
       if(ring.z>.5){
         a*=.25+.75*smoothstep(-.4,.16,sin(angle*16.));
         a+=.64*exp(-91.*abs(r-.77))+.19*max(0.,1.-r);
         a+=.76*step(min(abs(p.x),abs(p.y)),.014)*step(r,.93);
       }
      `:''}
      ${soften?'a*=smoothstep(.028,.39,groundClearance);':''}
      gl_FragColor=vec4(colorV.rgb,colorV.a*a);
      ${mode==='fire'?`
       float heat=texture2D(stamp,uvV).r;
       vec3 core=mix(vec3(.86,.031,.002),colorV.rgb,smoothstep(.35,.76,heat));
       gl_FragColor.rgb=mix(core,vec3(1.,.945,.58),smoothstep(.66,.98,heat)*colorV.g);
      `:''}
      #include <colorspace_fragment>
    }`
 })
 const mesh=new T.Mesh(g,m)
 mesh.frustumCulled=false;mesh.renderOrder=order;mesh.visible=false;scene.add(mesh)
 let count=0
 return {
  put(x,y,z,size,j,k,l,col,alpha){
   if(count===maxCount)return
   a.setXYZW(count,x,y,z,size);b.setXYZ(count,j,k,l);c.setXYZW(count,col.r,col.g,col.b,alpha);count++
  },
  flush(){
   g.instanceCount=count;mesh.visible=count!==0
   if(count)a.needsUpdate=b.needsUpdate=c.needsUpdate=true
   count=0
  }
 }
}

function instancer(scene,geo,mat,capacity,order=0){
 const m=new T.InstancedMesh(geo,mat,capacity)
 m.frustumCulled=false;m.count=0;m.renderOrder=order;m.visible=false
 m.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(m)
 let n=0
 return {
  put(x,y,z,rx,ry,rz,sx,sy,sz,color){
   if(n>=capacity)return
   obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz,'YXZ');obj.scale.set(sx,sy,sz);obj.updateMatrix()
   m.setMatrixAt(n,obj.matrix)
   if(color!==undefined)m.setColorAt(n,color.isColor?color:rgb(color))
   n++
  },
  flush(){
   m.visible=n!==0;m.count=n
   if(n){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
   n=0
  }
 }
}

// A raised wave front rather than a transparent full-screen overlay. The
// radial wave, secondary fringe and ionized filaments share one draw call.
function pulseMesh(scene){
 const geo=new T.RingGeometry(.52,1,144,14).rotateX(-Math.PI/2)
 const mat=new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
   varying vec3 wave;
   void main(){
    float r=length(position.xz);
    float a=atan(position.z,position.x);
    float fade=instanceMatrix[1].y;
    float h=sin(14.*a+fade*11.)*.32+sin(31.*a+fade*19.)*.12;
    vec3 p=position;
    p.y=(1.03+h)*exp(-17.*abs(r-.934))+.06;
    wave=vec3(r,a,fade);
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec3 wave;
   void main(){
    float a=wave.y,fringe=.017*sin(a*22.+wave.z*12.)+.006*sin(a*58.-wave.z*11.);
    float band=wave.x+fringe;
    float rim=exp(-92.*abs(band-.939));
    float glow=exp(-13.*abs(wave.x-.91));
    float trail=exp(-170.*abs(band-.735));
    vec3 hue=mix(vec3(.35,.059,.97),vec3(.75,.875,1.),rim);
    gl_FragColor=vec4(hue,wave.z*min(1.,.98*rim+.43*glow+.42*trail));
    #include <colorspace_fragment>
   }`
 })
 return instancer(scene,geo,mat,12,6)
}

// Static metal parts for all projectiles of a type share one geometry.
function projectile(mine){
 const pieces=[]
 function part(g,x,y,z,color){
  g.translate(x,y,z)
  const arr=new Float32Array(3*g.attributes.position.count),c=rgb(color)
  for(let i=0;i<arr.length;i+=3)c.toArray(arr,i)
  g.setAttribute('color',new T.BufferAttribute(arr,3));pieces.push(g)
 }
 function tube(r,s,len,offset,col){
  const g=new T.CylinderGeometry(r,s,len,14)
  if(!mine)g.rotateX(-Math.PI/2)
  part(g,0,mine?offset:0,mine?0:offset,col)
 }
 if(mine){
  tube(.49,.59,.22,.15,0x26232d);tube(.41,.44,.10,.30,0xed3913);tube(.31,.38,.09,.39,0x393e40)
  tube(.16,.2,.08,.46,0xff1210)
  for(let i=0;i<8;i++){
   let a=tau*i/8
   part(new T.BoxGeometry(.14,.11,.26).rotateY(a),.44*sin(a),.25,.44*cos(a),0xffb120)
  }
 }else{
  tube(.136,.136,1.12,0,0xacab99);tube(.01,.14,.35,-.73,0xde330c);tube(.14,.14,.13,-.39,0x18191a)
  tube(.14,.19,.28,.61,0x292a30)
  for(let i=0;i<4;i++){
   let a=i*tau/4
   part(new T.BoxGeometry(.23,.05,.38).rotateZ(a),.19*cos(a),.19*sin(a),.4,0xc5331c)
  }
 }
 return mergeGeometries(pieces)
}
function quadcopter(){
 const parts=[]
 const block=(x,y,z,w,h,d)=>parts.push(new T.BoxGeometry(w,h,d).translate(x,y,z))
 block(0,0,0,.65,.26,.87)
 block(0,-.19,-.29,.21,.21,.37)
 for(let side of [-1,1]){
  block(0,0,.51*side,1.58,.12,.17)
  for(let end of [-1,1]){
   const x=.74*end,z=.51*side
   parts.push(new T.CylinderGeometry(.13,.1,.24,10).translate(x,.08,z))
   parts.push(new T.CylinderGeometry(.39,.39,.024,16).translate(x,.22,z))
  }
 }
 return mergeGeometries(parts)
}
function orbit(u,time){
 const t=time*2.3+u.i*4.03
 return {x:u.x+2.6*cos(t),y:3.88+elevation(u)+.24*sin(t*2),z:u.z+2.6*sin(t)}
}

function shieldMesh(scene){
 const mat=new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
  uniforms:{t:{value:0}},
  vertexShader:`
   varying vec3 local;
   varying float edge;
   void main(){
    local=position;
    vec4 p=modelViewMatrix*vec4(position,1.);
    edge=1.-abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec3 local;
   varying float edge;
   uniform float t;
   void main(){
    float rim=pow(edge,3.);
    float pulse=smoothstep(.86,1.,sin(local.y*8.-t*4.));
    float scan=step(.93,fract(local.y*22.-t*.65));
    vec2 grid=vec2(atan(local.z,local.x)*4.456338,local.y*3.85);
    vec2 spacing=vec2(1.,1.73205);
    vec2 cell=abs(mod(grid,spacing)-spacing*.5), cell2=abs(mod(grid+spacing*.5,spacing)-spacing*.5);
    cell=dot(cell,cell)<dot(cell2,cell2)?cell:cell2;
    float wire=smoothstep(.452,.497,max(cell.x,dot(cell,vec2(.5,.866025))));
    gl_FragColor=vec4(.0,.63,1.,rim*.93+(.035+rim*.27)*pulse+wire*(.047+.16*edge)+scan*.075+.024);
    #include <colorspace_fragment>
   }`
 })
 const m=new T.Mesh(new T.SphereGeometry(1,42,24),mat)
 m.visible=false;m.renderOrder=7;m.scale.set(2.07,1.93,3.04);scene.add(m)
 return m
}

// A stationary field wrapped far outside the visible radius. Only the wind
// moves the grains, so they have natural parallax as the camera accelerates.
function airborneDust(scene){
 const geo=new T.BufferGeometry(),grains=new Float32Array(1500*3)
 let seed=4149
 const next=()=> (seed=seed*16807%2147483647)/2147483647
 for(let i=0;i<grains.length;i+=3){
  grains[i]=next()*52;grains[i+1]=.24+next()**1.5*8;grains[i+2]=next()*52
 }
 geo.setAttribute('position',new T.BufferAttribute(grains,3))
 const mat=new T.ShaderMaterial({
  depthWrite:false,transparent:true,blending:T.AdditiveBlending,toneMapped:false,
  uniforms:{time:{value:0},viewHeight:{value:720},zone:{value:1},night:{value:false}},
  vertexShader:`
   uniform float time;
   uniform float viewHeight;
   uniform int zone;
   uniform bool night;
   varying vec4 grain;
   void main(){
    float phase=position.x*27.+position.y*191.;
    vec3 p=position;
    bool furnace=zone==6||zone==14;
    bool forest=zone==7;
    if(furnace) p.y=mod(p.y+time*(.8+.65*cos(phase)),8.)+.16;
    p.xz+=vec2(1.,-.28)*time*(1.15+.48*sin(phase)+.1*p.y);
    p.xz+=vec2(sin(time*1.04+phase),cos(time*.72+phase))*.38;
    p.xz=mod(p.xz-cameraPosition.xz+26.,52.)-26.+cameraPosition.xz;
    p.y+=.16*sin(time*1.5+phase)+.13*sin(time*.8+p.z*.6);
    vec3 dir=p-cameraPosition;
    float distanceToEye=max(length(dir),.001);
    float light=max(0.,dot(dir/distanceToEye,normalize(vec3(-62.,32.,-160.))));
    float twinkle=.74+.26*sin(time*(1.6+cos(phase))+phase);
    float alpha=smoothstep(1.7,5.,distanceToEye)*(1.-smoothstep(14.,25.,distanceToEye));
    float scale=.067+.032*cos(phase*3.55);
    vec3 hue=vec3(1.,.638,.218);
    float glow=.23+.46*light*light;
    if(furnace){
     hue=mix(vec3(1.,.075,.008),vec3(1.,.64,.148),twinkle*twinkle);
     glow=.89*smoothstep(.15,.83,p.y)*(1.-smoothstep(4.,8.,p.y));
     scale*=1.33;
    }else if(forest){
     hue=night?vec3(.69,1.,.17):vec3(1.,.92,.59);
     glow=night?pow(twinkle,5.):.12+.48*light*light;
     if(night)scale*=1.86;
    }else if(night){
     hue=vec3(.44,.62,.91);glow=.14;
    }else if(zone==8||zone==11)hue=vec3(1.,.9,.63);
    float px=scale*viewHeight*.5*projectionMatrix[1][1]/distanceToEye;
    grain=vec4(hue,alpha*twinkle*glow*min(1.,px*.55));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    gl_PointSize=clamp(px,1.8,8.5);
   }`,
  fragmentShader:`
   varying vec4 grain;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float f=max(0.,1.-dot(p,p));
    gl_FragColor=vec4(grain.rgb,grain.a*f*f);
    #include <colorspace_fragment>
   }`
 })
 const points=new T.Points(geo,mat)
 points.onBeforeRender=r=>{mat.uniforms.viewHeight.value=r.getRenderTarget()?.height||r.domElement.height}
 points.frustumCulled=false;points.renderOrder=5;points.visible=false
 scene.add(points)
 return points
}

export class Effects {
 constructor(scene){
  this.smoke=batch(scene,640,'dust',3)
  this.fire=batch(scene,350,'fire',4)
  this.glow=batch(scene,420,'flare',5)
  this.line=batch(scene,1792,'line',6)
  this.rings=batch(scene,120,'ground',2)
  this.drones=instancer(scene,quadcopter(),new T.MeshStandardMaterial({color:0x344452,roughness:.48,metalness:.65}),12)
  this.orbs=instancer(scene,new T.IcosahedronGeometry(.5,0),new T.MeshBasicMaterial({toneMapped:false}),384)
  this.rim=batch(scene,240,'rim',5)
  this.pulses=pulseMesh(scene)
  this.shield=shieldMesh(scene)
  this.shields=[this.shield]
  for(let i=1;i<12;i++){
   const shell=this.shield.clone()
   this.shields.push(shell);scene.add(shell)
  }
  this.speedLines=batch(scene,36,'line',6)
  this.rockets=instancer(scene,projectile(false),new T.MeshStandardMaterial({vertexColors:true}),32)
  this.mines=instancer(scene,projectile(true),new T.MeshStandardMaterial({vertexColors:true}),72)
  this.bits=instancer(scene,new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.65,metalness:.31}),256)
  this.grains=airborneDust(scene);this.setQuality(1)
  const flat=new T.PlaneGeometry().rotateX(-Math.PI/2)
  this.pools=instancer(scene,flat,new T.MeshBasicMaterial({
   map:mask('flare'),transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
  }),80,2)
  const ground=(color,map,opacity,count,order)=>instancer(scene,flat,new T.MeshBasicMaterial({
   color,map,opacity,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
  }),count,order)
  this.scars=ground(0x191310,mask('burn'),.85,36,1)
  this.waves=ground(0xffdf8f,mask('wave'),.43,10,2)
  this.tracks=ground(0x1e1614,mask('tire'),.47,550,1)
  this.buffers=[this.smoke,this.fire,this.glow,this.rim,this.line,this.rockets,this.mines,this.bits,this.scars,this.waves,this.tracks,this.pools,this.pulses,this.rings,this.drones,this.orbs]
  this.configure(0,0,null)
  this.free=[];this.live=[];this.reset()
 }
 configure(map,weather,track,night=map===3){
  this.map=map;this.weather=weather;this.track=track
  this.desert=[1,8,11].includes(map)&&weather===0
  this.earth=[1,2,4,7,8,9,10,11,12,14].includes(map)
  this.spray=weather===1||weather===3||map===10
  const uniforms=this.grains.material.uniforms
  uniforms.zone.value=map;this.setDarkness(Number(night))
  this.airborne=this.desert||map===6||map===14||(map===7&&!this.spray)
  this.grains.visible=false
  this.setQuality(this.quality)
 }
 setDarkness(v){
  this.darkness=sat(v)
  this.night=this.darkness>.5
  this.grains.material.uniforms.night.value=this.night
  this.dustColor=this.night?(this.spray?0x8597ae:0x636377):
   this.spray?(this.weather===1?0xb7c8d6:0xe9f4ff):(terrainDust[this.map]||0xb8aca2)
 }
 setQuality(q){
  this.quality=q===0?0:q===2?2:1
  const density=this.map===6?.21:this.map===14?.39:this.map===7?.44:1
  this.grains.geometry.setDrawRange(0,Math.floor([0,840,1500][this.quality]*density))
  if(!this.quality)this.grains.visible=false
 }
 reset(){
  this.free.push(...this.live)
  this.live.length=0;this.history=new WeakMap();this.t=0
  this.lastLink=null;this.lastBlast=null
  for(const s of this.shields)s.visible=false
  this.grains.visible=false;this.nextGust=.18;this.speedLines.flush()
  for(const b of this.buffers)b.flush()
 }
 add(mode,x,y,z,life,size,color,vx=0,vy=0,vz=0){
  if(this.live.length>=2600)return
  let p=this.free.pop()||{}
  p.mode=mode;p.x=x;p.y=y;p.z=z;p.life=life;p.size=size;p.color=color;p.vx=vx;p.vy=vy;p.vz=vz
  p.spin=rand(-2,2);p.angle=rand(0,tau);p.age=0
  this.live.push(p)
  return p
 }
 burst(x,y,z,n,power,color){
  if(!this.quality)n=Math.ceil(n*.6)
  for(let i=0;i<n;i++){
   let a=random()*tau,r=rand(.18,1)*power
   this.add('spark',x,y,z,rand(.19,.85),rand(.028,.093),color||(i%3?0xff9010:0xffe069),r*cos(a),rand(-.18,.66)*power,r*sin(a))
  }
 }
 embers(x,y,z,n,energy,delay=0){
  if(!this.quality)return
  const count=this.quality===2?n:Math.ceil(.68*n)
  for(let i=0;i<count;i++){
   const a=random()*tau,r=rand(.22,1)*energy
   const ember=this.add('ember',x,y,z,rand(1.24,2.88),rand(.03,.076),i%3?0xff6913:0xffaf29,
    r*cos(a),rand(.26,1.25)*energy,r*sin(a))
   if(ember)ember.age=-delay
  }
 }
 wind(player){
  if(this.t<this.nextGust)return
  this.nextGust=this.t+rand(1.56,3.8)
  // Place intermittent sand sheets along the route, never directly over the car.
  const c=cos(player.yaw),s=sin(player.yaw)
  const depth=rand(17,35)+min(22,Math.abs(player.speed)*.57),side=rand(-15,15)
  const x=player.x-s*depth+side*c-8,z=player.z-c*depth-side*s+2
  const speed=rand(4.7,7.8)
  for(let i=0;i<3+this.quality*2;i++){
   const px=x+rand(-6,6),pz=z+rand(-3.6,3.6)
   if(!this.track&&hypot(px,pz)>120)continue
   const col=this.night||this.map===8?this.dustColor:i%2?0xe5bc91:0xf8cb93
   this.add('gust',px,rand(.19,.62),pz,rand(2.36,4.35),rand(7.5,15.2),col,
    speed+rand(-.9,.9),rand(.01,.16),-speed*.28)
  }
 }
 explosion(u,big){
  const x=u.x,z=u.z,k=big?(bikeFor(u)?1.12:1.38):.88,y=big?.96:.63
  if(!big)this.lastBlast={x,z,time:this.t}
  this.add('flash',x,y,z,.33,19*k,0xffb844)
  this.add('wave',x,.04,z,.53,17*k)
  this.add('burn',x,.037,z,12,6*k)
  if(big)this.add('wreck',x,.34,z,5.6,1)
  this.burst(x,y,z,big?57:29,27*k)
  this.embers(x,y,z,big?38:17,8*k)
  for(let i=0;i<(big?25:13);i++){
   const a=random()*tau,r=rand(2,11)*k,vy=rand(3,14)*k
   this.add('debris',x,y,z,rand(1.35,2.7),rand(.055,.31)*k,i%4===0&&u.color?u.color:0x342b28,r*cos(a),vy,r*sin(a))
  }
  for(let i=0,n=this.quality?25:15;i<n;i++){
   let a=tau*i/n,r=random()*5*k
   this.add('flame',x+cos(a)*r*.18,y+rand(0,1)*k,z+sin(a)*r*.18,rand(.32,.89),rand(1.4,3.8)*k,0xff5905,r*cos(a),rand(1,6)*k,r*sin(a))
   this.add('cloud',x+cos(a)*r*.3,y,z+sin(a)*r*.3,rand(1.2,2.9),rand(2.8,5.3)*k,i%2?0x332c2c:0x54403a,r*cos(a),rand(1.4,6)*k,r*sin(a))
   if(i%2===0)this.add('dust',x,.24,z,rand(.48,1.12),3.8*k,this.dustColor,13*k*cos(a),1.3,13*k*sin(a))
  }
 }
 pool(x,z,radius,color,power,angle=0,length=radius){
  if(power<.008)return
  const daylight=this.spray?.94:.63
  tint.copy(rgb(color)).multiplyScalar(power*(daylight+(1.12-daylight)*this.darkness))
  this.pools.put(x,.085,z,0,angle,0,radius,1,length,tint)
 }
 arc(x,y,z,tx,ty,tz,width,seed,jitter,alpha){
  const count=this.quality?7:4
  let a=x,b=y,c=z
  for(let i=1;i<=count;i++){
   const f=i/count,m=jitter*sin(f*Math.PI),n=seed+i*3.59
   const dx=x+(tx-x)*f+m*cos(n*4.77)
   const dy=y+(ty-y)*f+m*(.37+sin(n*2.39))
   const dz=z+(tz-z)*f+m*sin(n*3.28)
   this.line.put(a,b,c,width,dx,dy,dz,rgb(0xe4ccff),alpha)
   if(this.quality)this.line.put(a,b,c,width*3.75,dx,dy,dz,rgb(0x8e40ff),alpha*.43)
   a=dx;b=dy;c=dz
  }
 }
 discharge(u){
  const seed=Math.floor(this.t*22)+u.i*182,s=sin(u.yaw),c=cos(u.yaw)
  const h=barrelHeight(u)||1.7,f=sat(u.jam*4),bike=bikeFor(u)
  for(let i=0;i<2;i++){
   const n=seed+17*i,side=i?1:-1,offset=sin(n*3.88)
   const rim=bike?.38:1,dist=offset*(bike?1.06:1.94),mount=bike?pivots[baseModel(u.type)]:0
   const dx=u.x+side*c*rim+s*dist,dz=u.z-side*s*rim+c*dist
   this.arc(u.x+s*mount,h,u.z+c*mount,dx,.54,dz,bike?.042:.064,n,bike?.139:.24,f)
   this.glow.put(dx,.62,dz,bike?1.04:1.46,0,1,0,rgb(empColor),f*.71)
  }
  this.pool(u.x,u.z,bike?3.5:6,empColor,f*.43,u.yaw,bike?5.4:8.5)
 }
 // Two scales of displacement make one continuous return stroke. A softer
 // green corona and irregular offshoots are drawn with the same line batch.
 lightning(p,age){
  const {x,y,z,vx,vy,vz,size,angle}=p,dx=vx-x,dz=vz-z,d=max(.01,hypot(dx,dz))
  const steps=Math.ceil(min(this.quality?33:15,max(6,d*1.04)))
  const phase=angle*11+Math.floor(p.age*25)*.37
  const power=sat((1-age)*1.6)*(.89+.11*cos(age*22))
  const width=size*(1-.5*age),lift=min(1.38,d*.087)
  let a=x,b=y,c=z
  for(let i=1;i<=steps;i++){
   const f=i/steps,t=phase+i*3.443,m=lift*sin(f*Math.PI)
   const bend=(.48*sin(f*13.+angle)+.49*cos(t*5.3)+.33*sin(t*16.2))*m
   const tx=x+dx*f+dz*bend/d,tz=z+dz*f-dx*bend/d
   const ty=y+(vy-y)*f+(.53+.45*cos(t*3.72)+.37*sin(f*14.+phase))*m
   // A narrow tinted corona keeps the arc's hue against bright salt and sky.
   this.rim.put(a,b,c,width*3.64,tx,ty,tz,rgb(0x008a72),power*(this.night?.31:.81))
   this.line.put(a,b,c,width*4.8,tx,ty,tz,rgb(0x10f6a0),power*.42)
   this.line.put(a,b,c,width*1.65,tx,ty,tz,rgb(0x48ffb9),power*.95)
   if(this.quality)this.line.put(a,b,c,width*.69,tx,ty,tz,rgb(0xdfffff),power)
   if(this.quality&&i%5===3&&age<.76){
    const side=sin(i*3.9)>0?1:-1
    let ax=tx,ay=ty,az=tz
    for(let k=0;k<4;k++){
     const q=t+k*5.42,fx=ax+(.42*dx+.64*side*dz)/d+.42*sin(q*1.47)
     const fy=max(.14,ay+sin(q*2.7)*.47-.21),fz=az+(.42*dz-.64*side*dx)/d+.4*cos(q)
     this.line.put(ax,ay,az,width*.64,fx,fy,fz,rgb(0x82ffb8),(.85-k*.17)*power)
     ax=fx;ay=fy;az=fz
    }
    this.glow.put(ax,ay,az,.81,0,1,0,rgb(0xb5ff59),power*.79)
   }
   a=tx;b=ty;c=tz
  }
  this.pool((x+vx)*.5,(z+vz)*.5,4.2,arcColor,power*.56,Math.atan2(dx,dz),d*1.36)
  this.glow.put(vx,vy,vz,5.4,0,1,0,rgb(arcColor),power*.75)
 }
 // A pressure front moves out ahead of the much slower cooling gas. Offset
 // sheets keep the outline ragged and the cooler edges semi-transparent.
 flameJet(p,age){
  const {x,y,z,vx,vy,vz,angle}=p
  const dx=vx-x,dz=vz-z,d=max(.01,hypot(dx,dz))
  const head=min(1,.17+p.age*5.5),tail=sat((p.age-.084)*1.89)
  const heat=sat((1-age)*1.48),spread=Math.tan(.42)
  const pilot=sat(1-p.age*4.75),a=Math.atan2(dx,dz)
  if(pilot>0){
   this.line.put(x,y,z,.54,x+dx*head*.66,y+.12,z+dz*head*.66,rgb(0xff7928),pilot*.95)
   this.line.put(x,y,z,.19,x+dx*.078,y,z+dz*.078,rgb(0x69beff),pilot)
   this.glow.put(x,y,z,1.86,0,1,0,rgb(0xff9951),pilot*.91)
  }
  const wings=this.quality?2:1,steps=this.quality===2?10:7
  for(let j=0;j<steps;j++){
   const t=(j+.5)/steps,f=tail+(head-tail)*t
   const extent=d*f*spread
   const phase=angle+f*10+p.age*13
   const height=y+(vy-y)*f+p.age*p.age*4.8
   for(let k=-wings;k<=wings;k++){
    const side=k/wings,edge=Math.abs(side),n=phase+3.26*k+.65*j
    const dist=f*d+.29*sin(n*2.28)
    const lateral=extent*(side*(wings===1?.59:.77)+.12*sin(n*1.84))
    const px=x+(dx*dist+dz*lateral)/d,pz=z+(dz*dist-dx*lateral)/d
    const py=height+(.27+.6*f)*sin(n*1.72)+.28*edge
    const scale=(.68+min(4.32,extent*.62))*(1+.19*sin(n*3.4))*(.86+.15*heat)
    const temp=sat(.09+age*.88+edge*.3+f*.23+.088*cos(n))
    tint.copy(rgb(0xfff99f)).lerp(rgb(0xff3809),temp)
    const body=(.72-.26*edge)*heat*(1-.39*age)*(1-.16*cos(n))
    this.fire.put(px,py,pz,scale,n*.69,1.1-.27*edge,0,tint,body)
    if(k===0)this.glow.put(px,py,pz,scale*2.2,0,1,0,rgb(0xff5704),heat*.38)
   }
  }
  const mid=(head+tail)*.5
  this.pool(x+dx*mid,z+dz*mid,4.5+head*d*.72,0xff5605,heat*.93,a,d*(head-tail+1.36))
 }
 ignite(x,y,z,tx,ty,tz){
  this.add('plume',x,y,z,.57,1,0xff5721,tx,ty,tz)
  const dx=tx-x,dz=tz-z
  for(let i=0;i<(this.quality?17:8);i++){
   const f=rand(.18,1),side=rand(-.34,.34)
   const px=x+(dx+dz*side)*f,pz=z+(dz-dx*side)*f
   const puff=this.add('haze',px,ty+rand(.22,1.8),pz,rand(.52,1.13),rand(1.95,4.72),
    i%2?0x543931:0x382f2f,dx*.14,rand(1.98,3.98),dz*.14)
   if(puff)puff.age=-f*.31
   if(i%4===0)this.embers(px,ty+.57,pz,3,6,f*.16)
  }
 }
 chain(u,x,y,z,tx,ty,tz){
  // Chained events arrive together. Each subsequent link starts exactly
  // where the previous discharge struck, independent of the victim's yaw.
  const prev=this.lastLink
  const bounce=prev&&this.t===prev.time&&hypot(prev.x-u.x,prev.z-u.z)<1.9
  if(bounce){x=prev.x;y=prev.y;z=prev.z}
  this.lastLink={time:this.t,x:tx,y:ty,z:tz}
  this.add('lightning',x,y,z,bounce?.287:.33,bounce?.137:.163,arcColor,tx,ty,tz)
  if(!bounce)this.add('flash',x,y,z,.141,3.65,arcColor)
  this.add('flash',tx,ty,tz,.192,5.21,arcColor)
  for(let j=0;j<(this.quality?10:5);j++){
   const a=tau*j*.382
   this.add('ion',tx,ty,tz,rand(.131,.46),rand(.047,.088),j%3?arcColor:0xb6ff48,
     6.7*cos(a),rand(-1,5),6.7*sin(a))
  }
 }
 ring(x,z,radius,hue,alpha,width=.04,dashed=false){
  if(radius<.06||alpha<.003)return
  this.rings.put(x,.109,z,radius*2.206,this.t*.84,width,dashed?1:0,rgb(hue),alpha)
 }
 specialFire(name,u,target){
  const hue=fxHue[name],bike=bikeFor(u),height=elevation(u)
  const dest=target||u,tx=dest.x,tz=dest.z,ty=dest.y??1
  const dx=tx-u.x,dz=tz-u.z,len=max(.15,hypot(dx,dz))
  const off=pivots[baseModel(u.type)]||0,reach=bike?.69:1.28
  const x=u.x+sin(u.yaw)*off+reach*dx/len,z=u.z+cos(u.yaw)*off+reach*dz/len,y=barrelHeight(u)
  switch(name){
   case 'swarm':
    this.add('flash',tx,y,tz,.125,3.8,hue)
    this.add('haze',x,y,z,.39,1.84,0x867a6b,-dx/len*2.9,1.63,-dz/len*2.9)
    break
   case 'plasma':
    this.add('orb',x,y,z,max(.12,len/86),1.29,hue,tx,ty,tz)
    this.add('flash',x,y,z,.17,4.55,hue)
    break
   case 'drone':
    if(!ty){
     const drone=this.add('drone',u.x,1.3,u.z,4.96,1,hue)
     if(drone)drone.slot=u.i
    }else{
     const m=orbit(u,this.t)
     this.add('ray',m.x,m.y,m.z,.137,.093,hue,tx,ty,tz)
     this.add('flash',tx,ty,tz,.089,2.4,hue)
    }
    break
   case 'airstrike':
    this.add('strike',tx,.16,tz,1.15,14,hue)
    break
   case 'gatling':
    this.add('trace',x,y,z,.075,.126,hue,tx+rand(-.42,.42),ty+rand(-.34,.34),tz+rand(-.42,.42))
    this.add('flash',x,y,z,.089,2.53,hue)
    if(this.quality)this.add('debris',x,y,z,.62,.053,0xce9349,2.91+(u.vx||0)*.81,2.67,(u.vz||0)*.81)
    break
   case 'smart':
    this.add('ripple',tx,.08,tz,.59,3.41,hue)
    this.add('flash',tx,.47,tz,.18,2.34,hue)
    break
   case 'shockwave':
    this.add('ripple',u.x,0,u.z,.76,26,hue)
    this.add('flash',u.x,1.18+height,u.z,.22,6.43,hue)
    for(let i=0,n=this.quality?29:13;i<n;i++){
     const a=tau*i/n
     this.add('dust',u.x,.39,u.z,.8,4.82,this.dustColor,cos(a)*53,2.75,sin(a)*53)
    }
    break
   case 'barrier':
    this.add('ripple',u.x,0,u.z,.32,4.8,hue)
    for(let i=0;i<12;i++){
     const a=i*tau/12
     this.add('ion',u.x+cos(a),.12,u.z+sin(a),.32,.08,hue,cos(a)*1.8,rand(6,9),sin(a)*1.8)
    }
    break
   case 'freeze':
   case 'laser':
    this.add('ray',x,y,z,name==='freeze'?.26:.182,name==='freeze'?.247:.127,hue,tx,ty,tz)
    this.add('flash',x,y,z,.118,4.56,hue)
    this.add('flash',tx,ty,tz,.224,4.82,hue)
    if(name==='freeze'){
     for(let i=0;i<14;i++){
      const a=i*2.401
      this.add('shard',tx,ty,tz,rand(.24,.57),rand(.12,.32),i%2?0xa9d9ff:0xefffff,
       cos(a)*rand(1,6),rand(1,4.2),sin(a)*rand(1,6))
     }
    }
    break
   case 'cluster':
    this.add('grenade',x,y,z,max(.33,ty),.42,hue,tx,.34,tz)
    break
   case 'leech':{
    const stream=this.add('drain',tx,ty,tz,.62,.081,hue,x,y,z)
    if(stream)stream.slot=u.i
    this.add('flash',tx,ty,tz,.19,4.9,hue)
    break
   }
  }
 }
 renderSpecial(p,age,units){
  const {x,y,z,vx,vy,vz,size,color,mode}=p,fade=1-age
  const dx=vx-x,dz=vz-z,dy=vy-y
  switch(mode){
   case 'orb':
   case 'grenade':{
    const plasma=mode==='orb',power=plasma?1:.6
    const px=x+dx*age,pz=z+dz*age
    const py=y+dy*age+(plasma?.35:5.7)*4*age*fade
    const d=size*(1+.11*sin(this.t*22))
    this.orbs.put(px,py,pz,this.t*11,this.t*6,age*6,d,d,d,plasma?0xffe6ff:0xf8a126)
    this.glow.put(px,py,pz,plasma?5.84:2.17,0,1,0,rgb(color),power)
    const back=max(0,age-.12),ax=x+dx*back,ay=y+dy*back+(plasma?.35:5.7)*4*back*(1-back)
    this.line.put(ax,ay,z+dz*back,size*.79,px,py,pz,rgb(color),power*.68)
    if(plasma){
     this.pool(px,pz,6,color,.93)
     for(let i=0;i<3;i++){
      const phi=this.t*14+i*tau/3,r=.77
      this.glow.put(px+cos(phi)*r,py+sin(phi*2)*r,pz+sin(phi)*r,1.88,0,1,0,rgb(0xb345ff),.91)
     }
    }else this.ring(vx,vz,.92+fade*1.6,color,.63,.089)
    break
   }
   case 'drone':{
    const owner=units[p.slot]
    if(!owner?.hp||owner.finished){p.age=p.life;break}
    const m=orbit(owner,this.t)
    m.y-=2.22*(1-sat(p.age*3.35))
    const d=sat(min(age*28,fade*14))
    this.drones.put(m.x,m.y,m.z,.1,this.t*1.36,.1*sin(this.t*8),d,d,d)
    this.glow.put(m.x,m.y-.21,m.z,1.47,0,1,0,rgb(color),.83*d)
    this.pool(m.x,m.z,3.5,color,.23*d)
    break
   }
   case 'strike':{
    const intensity=.69+.18*sin(age*34)
    this.ring(x,z,size,color,intensity,.023,true)
    this.ring(x,z,size*fade,color,.89,.042)
    this.line.put(x,y,z,.192,x,8.5,z,rgb(color),.65*fade)
    this.pool(x,z,size*2.14,color,.35)
    if(age>.57){
     const ay=.4+fade*83
     this.rockets.put(x+ay*.3,ay,z,-Math.PI/2,0,-.291,1.42,1.42,1.42)
     this.glow.put(x+ay*.3,ay,z,6.7,0,1,0,rgb(0xff7926),.86)
     this.line.put(x+ay*.3+2.7,ay+9,z,1.12,x+ay*.3,ay,z,rgb(0xffcd6b),.91)
    }
    break
   }
   case 'ray':{
    this.rim.put(x,y,z,size*2.32,vx,vy,vz,rgb(color),fade*.77)
    this.line.put(x,y,z,size*4.4,vx,vy,vz,rgb(color),fade*.58)
    this.line.put(x,y,z,size,vx,vy,vz,rgb(0xfff3ef),sat(fade*1.42))
    this.pool((x+vx)*.5,(z+vz)*.5,2.7,color,fade*.9,Math.atan2(dx,dz),hypot(dx,dz)*1.64)
    break
   }
   case 'ripple':{
    const radius=size*(1-fade*fade)
    this.ring(x,z,radius,color,sat(fade*2.8),.049)
    this.ring(x,z,radius*.79,color,fade,.032)
    if(size>20)for(let j=0;j<20;j++){
     const a=j*tau/20,k=radius*.94
     this.glow.put(x+k*sin(a),.39,z+k*cos(a),3.7,0,1,0,rgb(color),fade*.76)
    }
    break
   }
   case 'drain':{
    const owner=units[p.slot]
    if(!owner?.hp)break
    const ax=owner.x-x,az=owner.z-z,len=max(.15,hypot(ax,az))
    let cx=x,cy=y,cz=z
    const t=this.t*19
    for(let i=1;i<=17;i++){
     const u=i/17,r=sin(u*Math.PI),a=t-u*13
     const tx=x+ax*u+az/len*sin(a)*r,ty=y+(elevation(owner)+.9-y)*u+r*(1.04+cos(a)*.89)
     const tz=z+az*u-ax/len*sin(a)*r
     this.line.put(cx,cy,cz,.27,tx,ty,tz,rgb(color),fade*.56)
     this.line.put(cx,cy,cz,size,tx,ty,tz,rgb(0xbeff95),sat(fade*1.77))
     if((age*4-u*2+2)%1<.27)this.glow.put(tx,ty,tz,2.64,0,1,0,rgb(color),fade)
     cx=tx;cy=ty;cz=tz
    }
    this.ring(owner.x,owner.z,3.8*fade,color,sat(age*5),.084)
    break
   }
  }
 }
 shot(name,u,target){
  if(!target||!Number.isFinite(target.x+target.z))return
  const a=u.yaw+(u.gunYaw||0),s=sin(a),c=cos(a),off=pivots[baseModel(u.type)]||0
  const bike=bikeFor(u),reach=bike?.69:1.28
  const x=u.x+sin(u.yaw)*off-reach*s,z=u.z+cos(u.yaw)*off-reach*c,y=barrelHeight(u)||1.65
  const tx=target.x,ty=target.y??1,tz=target.z
  if(name==='arc')return this.chain(u,x,y,z,tx,ty,tz)
  if(name==='flame')return this.ignite(x,y,z,tx,ty,tz)
  if(name==='rail'){
   this.add('beam',x,y,z,.32,.115,railColor,tx,ty,tz)
   this.add('flash',x,y,z,.2,5.9,railColor)
   this.add('flash',tx,ty,tz,.21,4.2,railColor)
   const d=hypot(tx-x,tz-z)
   for(let j=0;j<(this.quality?25:10);j++){
    const f=random()**1.5*min(1,63/max(1,d))
    this.add('ion',x+(tx-x)*f,y+(ty-y)*f,z+(tz-z)*f,rand(.19,.62),rand(.035,.081),railColor,
     rand(-1.32,1.32),rand(-.4,1.8),rand(-1.32,1.32))
   }
  }else if(name==='scatter'){
   // Stratified pellet paths keep the full cone legible, with a tighter central group.
   const base=Math.atan2(tx-x,tz-z),reach=hypot(tx-x,tz-z),n=this.quality?17:11
   this.add('flash',x,y,z,.168,4.95,0xff790e)
   this.burst(x,y,z,7,10)
   for(let i=0;i<n;i++){
    const t=2*(i+random())/n-1,w=base+.34*t*Math.abs(t),d=reach*rand(.66,1)
    const px=x+d*sin(w),pz=z+d*cos(w),py=ty+rand(-1.4,1.19)
    this.add('pellet',x,y,z,rand(.10,.18),rand(.042,.083),i%3?0xffad48:0xffebad,px,max(.04,py),pz)
    if(py<.26)this.add('dust',px,.097,pz,.47,.94,this.dustColor,.3,1.4,0)
    if(i<5)this.add('flame',x,y,z,rand(.055,.108),rand(.42,.78),0xff6103,13*sin(w),rand(-3,3),13*cos(w))
   }
  }else{
   this.add('trace',x,y,z,.081,.099,u.human?0xffe876:0xff6e1d,tx,ty,tz)
   this.add('flash',x,y,z,.068,1.46,0xffa130)
  }
  if(this.quality&&name!=='rail'){
   const scatter=name==='scatter'
   if(scatter||u.human){
    const port=bike?.46:.91
    this.add('debris',x+s*port,y,z+c*port,.72,scatter?.072:.045,scatter?0xac2e16:0xb8893a,
      c*3.68+(u.vx||0)*.81,rand(1.7,3.8),-s*3.68+(u.vz||0)*.81)
   }
   this.add('haze',x,y,z,scatter?.47:.19,scatter?1.46:.71,this.night?0x727384:0xc2bdb2,
     -s*3.4,1.18,-c*3.4)
  }
 }
 armorPulse(u,a){
  const bike=bikeFor(u),radius=bike?.72:1.35
  const x=u.x+sin(a)*radius,z=u.z+cos(a)*radius
  const plate=this.add('deflect',x,.88,z,.295,radius,reactiveColor)
  if(plate){plate.angle=a;plate.slot=u.i}
  this.add('flash',x,.91,z,.16,3.8,reactiveColor)
  for(let i=0;i<8;i++){
   const dir=a+rand(-1.6,1.6)
   this.add('ion',x,.88,z,rand(.17,.43),.068,i%2?reactiveColor:0xb8edff,
     7.6*sin(dir),rand(-2,6),7.6*cos(dir))
  }
 }
 // The reactive patch follows the struck panel for the short deflection.
 deflection(p,age,owner){
  const s=sin(p.angle),c=cos(p.angle),radius=p.size
  const x=owner?owner.x+s*radius:p.x,z=owner?owner.z+c*radius:p.z
  const r=radius*(.21+Math.sqrt(age)*.93),segments=this.quality?16:9
  const light=(1-age*age)*.92
  let px=x+c*r,py=p.y,pz=z-s*r
  for(let j=1;j<=segments;j++){
   const a=tau*j/segments
   const tx=x+c*r*cos(a)+s*.05,ty=p.y+.62*r*sin(a),tz=z-s*r*cos(a)+c*.05
   this.line.put(px,py,pz,.085,tx,ty,tz,rgb(0xbdeeff),light)
   if(this.quality)this.line.put(px,py,pz,.34,tx,ty,tz,rgb(p.color),light*.49)
   px=tx;py=ty;pz=tz
  }
  this.pool(x,z,radius*5,p.color,light*.67)
 }
 hit(u,source){
  const blast=this.lastBlast
  const explosive=blast&&this.t-blast.time<.022&&hypot(blast.x-u.x,blast.z-u.z)<10.3
  if(explosive)source=blast
  const a=Math.atan2(source.x-u.x,source.z-u.z)
  const bike=bikeFor(u)
  const radius=bike?.59:1.24,x=u.x+radius*sin(a),z=u.z+radius*cos(a),y=bike?.76:1
  const count=source.i?5:9
  if(u.armor===3&&explosive){
   this.armorPulse(u,a)
  }else if(u.armor===2){
   this.burst(x,y,z,count+2,11,0xfad794)
   if(this.quality){
    const side=random()<.5?-1:1
    this.add('debris',x,y,z,rand(.3,.55),.073,0x423e3e,side*cos(a)*6,3,-side*sin(a)*6)
   }
  }else if(u.armor===1){
   this.burst(x,y,z,count-2,8,0xdae4eb)
  }else this.burst(x,y,z,count,9)
 }
 event(name,u,arg){
  if(extraEvents.includes(name))return this.specialFire(name,u,arg)
  if(name==='break'){
   const span=min(3,u.r||1)
   for(let j=0;j<(this.quality?18:9);j++){
    const a=rand(0,tau),speed=rand(2,13)
    this.add('debris',u.x+cos(a)*span,.63,u.z+sin(a)*span,rand(.87,2.1),rand(.12,.48),j%3?0x5c4235:0xb69267,
      speed*cos(a),rand(2,9),speed*sin(a))
    if(j%3===0)this.add('dust',u.x,.48,u.z,.96,2.46,this.dustColor,cos(a)*7,2.23,sin(a)*7)
   }
   this.burst(u.x,.86,u.z,11,8)
  }
  if(name==='land'||name==='roll'){
   this.history.delete(u)
   for(let i=0;i<11;i++){
    const a=tau*i/11
    this.add('dust',u.x+cos(a),.21,u.z+sin(a),.52,1.92,this.dustColor,cos(a)*8,1.15,sin(a)*8)
   }
   if(name==='roll')this.burst(u.x,.83,u.z,18,14)
  }
  if(name==='capture'||name==='flag'||name==='goal'){
   const hue=name==='goal'?0xfbce47:u.team===0?0x23dbff:0xf14335
   this.add('ripple',u.x,.16,u.z,.51,5.63,hue)
  }
  if(name==='respawn'){
   this.history.delete(u)
   this.add('wave',u.x,.052,u.z,.32,5.6)
  }
  else if(name==='pickup'){
   const col=({health:0x55ffb4,mine:0xff784e,boost:0x75edff,shield:0x67caff,rocket:0xffc246})[u.type]||0xe6fbff
   this.add('flash',u.x,.67,u.z,.26,3.8,col)
   for(let j=0;j<10;j++){
    const a=tau*j/10
    this.add('spark',u.x+cos(a),.33,u.z+sin(a),rand(.18,.48),.052,col,cos(a)*2,rand(3,8),sin(a)*2)
   }
  }
  else if(name==='explode'||name==='boom')this.explosion(u,name==='explode')
  else if(name==='gun'||name==='scatter'||name==='rail'||name==='arc'||name==='flame')this.shot(name,u,arg)
  else if(name==='emp'){
   this.add('pulse',u.x,.068,u.z,.76,24,empColor)
   this.add('flash',u.x,1.8,u.z,.25,7.3,empColor)
   for(let j=0;j<20;j++){
    const a=tau*j/20
    this.add('ion',u.x,1.45,u.z,rand(.2,.52),.085,empColor,cos(a)*13,rand(0,6),sin(a)*13)
   }
  }
  else if(name==='hit'&&arg)this.hit(u,arg)
  else if(name==='crash')this.burst(u.x,.59,u.z,Math.min(31,Math.ceil(arg)),16)
 }
 burning(u,h,bike,s,c,dt){
  const strength=sat(u.burn*2.7),scale=bike?.72:1
  const phase=this.t*16+u.i*3.4
  // Keep the flame base fixed to the chassis. Smoke and embers are released
  // into world space so they lag behind acceleration and hard turns.
  for(let i=0;i<3;i++){
   const side=(i-1)*(bike?.34:.86),along=i===1?(bike?-.42:-1.35):(bike?.15:.31)
   const flicker=sin(phase+i*1.63)
   const x=u.x+side*c+along*s,z=u.z-side*s+along*c,y=(bike?.59:.88)+.124*flicker
   const width=scale*(.95+.19*flicker)
   this.fire.put(x,y,z,width,.29*flicker,1.47,0,rgb(0xff9421),strength*.91)
   this.glow.put(x,y,z,width*2.34,0,1,0,rgb(0xff5507),strength*.63)
  }
  this.pool(u.x,u.z,5.6*scale,0xff5609,strength*.76,u.yaw,7.8*scale)
  h.nextEmber-=dt
  if(h.nextEmber>0)return
  h.nextEmber=this.quality?rand(.067,.115):.146
  const side=(random()>.5?1:-1)*(bike?.31:.84),x=u.x+side*c,z=u.z-side*s,y=bike?.68:1
  this.add('flame',x,y,z,.29,scale*.86,0xfe4804,u.vx*.6,2.38,u.vz*.6)
  this.add('haze',x,y+.32,z,rand(.54,.91),1.85*scale,0x342d2e,u.vx*.24,2.44,u.vz*.24)
  if(this.quality)this.embers(x,y,z,1,4.4)
 }
 bikeWake(u,h,parts,s,c){
  if(u.boost||this.night){
   const x=u.x+s*parts.tailZ,z=u.z+c*parts.tailZ
   this.glow.put(x,parts.tailY,z,.95,0,1,0,rgb(0xff2208),.54)
  }
  if(!u.boost){h.thrust=false;return}
  const step=parts.exhaustZ+.52,x=u.x+s*step,z=u.z+c*step
  const radius=parts.exhaustX,y=parts.exhaustY
  const join=h.thrust&&hypot(x-h.jetX,z-h.jetZ)<6
  for(let side=-1;side<=1;side+=2){
   const dx=x+c*side*radius,dz=z-s*side*radius
   const wobble=.07*sin(this.t*51+side*7)
   this.glow.put(dx,y,dz,1.38+wobble,0,1,0,rgb(0x20bbff),.84)
   if(join&&this.quality){
    this.add('wake',h.jetX+h.jetC*radius*side,y+wobble,h.jetZ-h.jetS*radius*side,
     .148,.094,0x35b9ff,dx,y,dz)
   }
  }
  h.jetX=x;h.jetZ=z;h.jetS=s;h.jetC=c;h.thrust=true
 }
 wheels(u,dt){
  let h=this.history.get(u)
  if(!h){
   h={age:0,sinceSmoke:0,x:u.x,z:u.z,yaw:u.yaw,active:false,nextEmber:0,jam:0}
   this.history.set(u,h)
  }
  h.sinceSmoke-=dt;h.age+=dt
  const c=cos(u.yaw),s=sin(u.yaw),bike=bikeFor(u)
  const ground=elevation(u)
  if(u.freeze>0){
   const f=sat(u.freeze*3)
   for(let i=0;i<8;i++){
    const a=i*tau/8+this.t*.82,rad=bike?.89:1.55
    this.orbs.put(u.x+cos(a)*rad,.58+ground+.29*sin(this.t*4+i),u.z+sin(a)*rad*1.25,
      .34,a,.36,.19*f,.68*f,.24*f,0xbcecff)
   }
   this.ring(u.x,u.z,bike?1.39:2.44,fxHue.freeze,f*.7,.056)
   this.pool(u.x,u.z,6,fxHue.freeze,f*.61)
  }
  if(u.armor===8&&h.hp<u.hp&&u.hp<u.max&&u.hp-h.hp<2&&this.quality){
   if(!(h.repaired>this.t)){
    this.add('ion',u.x+rand(-.77,.77),.46+ground,u.z+rand(-1,1),.59,.07,0x71ff86,u.vx||0,1.86,u.vz||0)
    h.repaired=this.t+.14
   }
  }
  h.hp=u.hp
  const axle=bike?bike.axle:1.47
  const speed=Math.abs(u.speed),slip=Math.abs(u.slip),skidding=slip>(bike?3.4:5.3)||u.boost
  const dirt=this.earth&&(this.track?Math.abs(u.offset)>this.track.width*.5:
   Math.abs(u.x)>7.2&&Math.abs(u.z)>7.2&&Math.abs(hypot(u.x,u.z)-62)>7.2)
  if(u.jam>0){
   if(u.armor===3&&u.jam>h.jam+.18)this.armorPulse(u,u.yaw)
   this.discharge(u)
  }
  h.jam=u.jam||0
  if(u.burn>0)this.burning(u,h,bike,s,c,dt)
  if(bike)this.bikeWake(u,h,bike,s,c)
  if(u.boost){
   const center=bike?bike.exhaustZ+1.02:3.25
   this.pool(u.x+s*center,u.z+c*center,bike?2.45:4,0x24b8ff,.76,u.yaw,bike?4.1:6.6)
  }
  if(this.night||this.weather===1){
   if(!this.night||!u.human)this.pool(u.x-s*4.7,u.z-c*4.7,bike?3.6:5.6,0xffdfaf,.19,u.yaw,10)
   const center=bike?bike.tailZ+.44:2.86
   this.pool(u.x+s*center,u.z+c*center,bike?1.8:3.2,0xfb3014,.27,u.yaw,bike?2.73:4.1)
  }
  if(h.sinceSmoke<=0&&u.hp/u.max<.48){
   h.sinceSmoke=rand(.062,.12)
   const mount=bike?.23:1.4,ox=u.x-s*mount,oz=u.z-c*mount,oy=bike?.62:1.08
   this.add('cloud',ox,oy,oz,rand(.85,1.47),rand(1.1,1.6)*(bike?.63:1),0x403936,1.35,1.95,.32)
   if(u.hp/u.max<.22)this.add('flame',ox,oy,oz,.29,bike?.42:.62,0xff5605,u.vx*.6,2.4,u.vz*.6)
  }
  if(ground>.14||u.air||u.crash>0){
   h.active=false;h.x=u.x;h.z=u.z;h.yaw=u.yaw;h.thrust=false
   if(u.crash>0&&ground<.16&&h.age>.073){this.burst(u.x,.31,u.z,4,8);h.age=0}
   return
  }
  if(h.age<(this.quality?.029:.045))return
  const hc=cos(h.yaw),hs=sin(h.yaw)
  const imprint=skidding||bike&&speed>5.3&&(dirt||this.spray)
  if(speed>3.4||slip>4.5)for(let side of (bike?wheelsBike:wheelsCar)){
   const x=u.x+s*axle+c*side,z=u.z+c*axle-s*side
   if((dirt||skidding||this.spray&&speed>7)&&random()<(u.human?1:.58)){
    const spray=this.spray
    const scale=(bike?.73:1)*(dirt?1.32:1)
    this.add('dust',x,.13,z,spray?rand(.24,.54):rand(.43,1.02),rand(1,2.24)*scale,
      dirt||spray||this.night?this.dustColor:0xccc8c2,
      u.vx*.1+rand(-.8,.8)+c*side,rand(.54,1.8),u.vz*.1+rand(-.8,.8)-s*side)
    if(bike&&spray&&this.quality&&speed>9){
     const throwSpeed=min(10,speed*.18),spread=rand(-1.3,1.3)
     this.add('spritz',x,.14,z,rand(.21,.41),rand(.026,.044),this.dustColor,
      s*throwSpeed+c*spread,rand(1.2,3.68),c*throwSpeed-s*spread)
    }
    if(this.quality&&dirt&&!spray&&speed+slip>6){
     // Rearward gravel spray widens as traction breaks loose.
     const intensity=sat((speed+slip)/36),kick=u.speed<0?-1:1
     const count=u.human?this.quality+(skidding?1:0):1
     for(let j=0;j<count;j++){
      const backwards=kick*rand(.8,2.4+intensity*4.6),outwards=(bike?rand(-1.36,1.36):side*rand(.6,2.9))-u.slip*.16
      this.add('debris',x,.124,z,rand(.26,.64),rand(.022,.069),j%2?0xa16438:0x5c3c28,
       s*backwards+c*outwards,rand(.92,2.5+intensity*2.7),c*backwards-s*outwards)
     }
     if(u.human&&random()<intensity*.75){
      this.add('dust',x,.1,z,rand(.31,.6),rand(.44,.94),this.dustColor,
       s*3.4*kick+c*side*1.65,rand(.4,1.9),c*3.4*kick-s*side*1.65)
     }
    }
   }
   if(imprint&&h.active){
    let x0=h.x+hs*axle+hc*side,z0=h.z+hc*axle-hs*side
    let length=hypot(x0-x,z0-z)
    const life=skidding?(u.human?6.5:3.5):(this.spray?.55:1.75)
    if(length>.06&&length<6)this.add('track',(x+x0)/2,.028,(z+z0)/2,life,
     length+.022,null,Math.atan2(x-x0,z-z0),bike?bike.tread*(skidding?.88:.65):.32)
   }
  }
  h.active=imprint;h.age=0;h.x=u.x;h.z=u.z;h.yaw=u.yaw
 }
 weapon(m){
  if(m.type==='mine'){
   this.mines.put(m.x,0,m.z,0,0,0,1,1,1)
   const f=.5+.5*sin(14*this.t)
   this.glow.put(m.x,.58,m.z,.94+.78*f,0,1,0,rgb(0xff2e0a),.6+f*.4)
   if(this.night)this.pool(m.x,m.z,3,0xfc2813,.32+f*.32)
   if(m.t)this.ring(m.x,m.z,1.3+f*.42,0xff592a,.81,.091,true)
  }else{
   const s=sin(m.a),c=cos(m.a),x=m.x+s*.77,z=m.z+c*.77
   this.rockets.put(m.x,1.16,m.z,0,m.a,0,1,1,1)
   this.line.put(x+s*2,1.16,z+c*2,.58,x,1.16,z,rgb(0xff9827),.97)
   this.line.put(x+s*1.2,1.16,z+c*1.2,.22,x,1.16,z,rgb(0xfff9bd),1)
   this.glow.put(x,1.16,z,3.8,0,1,0,rgb(0xff7c1d),1)
   this.pool(x,z,4.8,0xff791c,.54,m.a,7.5)
   let h=this.history.get(m)
   if(!h){h={x,z};this.history.set(m,h)}
   let d=hypot(x-h.x,z-h.z),n=min(10,Math.floor(d/.41))
   for(let j=0;j<n;j++){
    this.add('cloud',h.x+(x-h.x)*j/n,1.16+rand(-.12,.12),h.z+(z-h.z)*j/n,
     rand(.26,.64),rand(.63,.91),0xd6c6b6,rand(.2,.8),rand(.22,.62),rand(-.2,.2))
   }
   if(n){h.x=x;h.z=z}
  }
 }
 streaks(camera,speed){
  const k=Math.tan(camera.fov*Math.PI/360)
  const a=sat((speed-16)/20)
  for(let i=0;i<32;i++){
   const f=(i*.382+this.t*(1.5+.11*(i%7)))%1,depth=7.6-4*f
   const x=(i%2?1:-1)*k*camera.aspect*(5.1+sin(54*i)*.96),y=sin(i*1.82)*k*5
   v.set(x,y,-depth).applyQuaternion(camera.quaternion).add(camera.position)
   const p=v.x,q=v.y,r=v.z
   v.set(x,y,-depth+.92).applyQuaternion(camera.quaternion).add(camera.position)
   this.speedLines.put(p,q,r,.021,v.x,v.y,v.z,rgb(0xc2ecff),sin(Math.PI*f)*.42*a)
  }
 }
 view(camera,player){
  if(player.hp>0&&player.boost)this.streaks(camera,player.speed)
  this.speedLines.flush()
 }
 update(dt,battle,driver=battle.p){
  dt=min(.1,dt);this.t+=dt
  for(const u of battle.units)if(u.hp>0)this.wheels(u,dt)
  for(const m of battle.ammo)this.weapon(m)
  if(this.quality&&this.airborne){
   this.grains.visible=true
   this.grains.material.uniforms.time.value=this.t
   if(this.desert&&driver)this.wind(driver)
  }
  for(let i=0;i<this.shields.length;i++){
   const player=battle.units[i],shield=this.shields[i]
   shield.visible=!!(player&&player.hp>0&&player.shield>0)
   if(shield.visible){
    const bike=bikeFor(player)
    if(bike)shield.scale.set(1.13,1.43,bike.axle+1.04)
    else shield.scale.set(2.07,1.93,3.04)
    shield.position.set(player.x,elevation(player)+(bike?.93:.75),player.z)
    shield.rotation.y=player.yaw
    shield.material.uniforms.t.value=this.t
   }
  }

  for(let i=this.live.length-1;i>=0;i--){
   let p=this.live[i],age=p.age/p.life
   if(age>=1){
    this.live[i]=this.live[this.live.length-1];this.live.pop();this.free.push(p)
    continue
   }
   let {x,y,z,mode,size,color,vx,vy,vz}=p,fade=1-age
   p.age+=dt
   if(age<0)continue
   if(mode==='orb'||mode==='grenade'||mode==='drone'||mode==='strike'||mode==='ray'||mode==='ripple'||mode==='drain'){
    this.renderSpecial(p,age,battle.units);continue
   }
   if(mode==='shard'){
    this.orbs.put(x,y,z,p.angle,p.age*11,p.age*4,size*fade,size*fade*2.7,size*fade,color)
    p.vy-=19.6*dt;p.x+=vx*dt;p.y+=vy*dt;p.z+=vz*dt;continue
   }
   if(mode==='track'){
    this.tracks.put(x,y,z,0,vx,0,vy*sat(fade*4),1,size)
    continue
   }
   if(mode==='lightning'){this.lightning(p,age);continue}
   if(mode==='plume'){this.flameJet(p,age);continue}
   if(mode==='deflect'){this.deflection(p,age,battle.units[p.slot]);continue}
   if(mode==='spritz'){
    this.line.put(x,y,z,size,x+vx*.031,y+vy*.031,z+vz*.031,rgb(color),fade*.68)
    p.vy-=19.6*dt
    p.x+=vx*dt;p.y+=vy*dt;p.z+=vz*dt
    if(p.y<.02)p.age=p.life
    continue
   }
   if(mode==='wake'){
    this.line.put(x,y,z,size*fade*3,vx,vy,vz,rgb(0x197cff),fade*.24)
    this.line.put(x,y,z,size*fade,vx,vy,vz,rgb(color),fade*.62)
    continue
   }
   if(mode==='burn'||mode==='wave'){
    const scale=mode==='burn'?size*sat(fade*4):size*Math.sqrt(age)
    const b=mode==='burn'?this.scars:this.waves
    b.put(x,y,z,0,p.angle,0,scale,1,scale)
    continue
   }
   if(mode==='wreck'){
    if(Math.floor(p.age*20)!==Math.floor((p.age-dt)*20)){
     let tx=x+rand(-.84,.84),tz=z+rand(-.84,.84)
     this.add('flame',tx,y+.25,tz,rand(.48,.82),rand(1.4,2.32)*fade,0xff4705,.7,2.5,0)
     this.add('cloud',tx,y+1,tz,rand(1.52,2.48),rand(2,3.85),0x3a3333,1.5,rand(1.75,3.35),.5)
     if(random()<.36)this.burst(tx,y+.22,tz,2,7)
     if(random()<.32)this.embers(tx,y+.32,tz,2,3.8)
    }
    continue
   }
   if(mode==='beam'){
    const power=fade*fade
    const ox=x+.23*age,oy=y+.48*age,oz=z-.06*age
    this.line.put(ox,oy,oz,size*6.5,vx,vy,vz,rgb(0x107fff),.31*power)
    this.line.put(ox,oy,oz,size*2.7,vx,vy,vz,rgb(color),.81*power)
    this.line.put(ox,oy,oz,size,vx,vy,vz,rgb(0xe4ffff),sat(fade*1.41))
    const angle=Math.atan2(vx-x,vz-z),d=hypot(vx-x,vz-z)
    this.pool(x+(vx-x)*.5,z+(vz-z)*.5,4.2,color,power*.94,angle,d*1.7)
    continue
   }
   if(mode==='pulse'){
    const radius=1+(size-1)*(1-fade*fade)
    this.pulses.put(x,y,z,0,0,0,radius,sat(fade*2.9),radius)
    const seed=Math.floor(this.t*22)
    if(age<.82)for(let j=0;j<(this.quality?7:4);j++){
     let a=tau*j/7+p.angle,w=radius*.9
     const px=x+w*cos(a),pz=z+w*sin(a)
     this.arc(px,.14,pz,x+w*cos(a+.22),1.32,z+w*sin(a+.22),.091,seed+j,.55,fade)
     this.glow.put(px,.47,pz,2.4,0,1,0,rgb(color),fade*.77)
    }
    continue
   }
   if(mode==='ion'){
    this.glow.put(x,y,z,size*8,0,1,0,rgb(color),fade)
    this.line.put(x,y,z,size,x+vx*.084,y+vy*.084,z+vz*.084,rgb(color),fade)
    p.x+=vx*dt;p.y+=vy*dt;p.z+=vz*dt
    continue
   }
   if(mode==='trace'||mode==='pellet'){
    const a=age*.92,b=min(1,a+(mode==='pellet'?.41:.59))
    const dx=vx-x,dy=vy-y,dz=vz-z
    for(let k=1;k<=2;k++)
     this.line.put(x+dx*a,y+dy*a,z+dz*a,size*(k===1?1:3.2),x+dx*b,y+dy*b,z+dz*b,rgb(color),k===1?.99:.29)
    continue
   }
   if(mode==='flash'){
    this.glow.put(x,y,z,size*(.85+.35*age),0,1,0,rgb(color),fade)
    const cool=color===railColor||color===empColor||color===arcColor||color===reactiveColor
    this.glow.put(x,y,z,size*.68,0,1,0,rgb(cool?0xcffaff:0xfffbdc),fade*fade)
    this.pool(x,z,size*1.32,color,.86*fade*fade)
    continue
   }
   if(mode==='gust'){
    const density=sin(age*Math.PI)
    const lift=.12*sin(p.angle+p.age*2.1)
    this.smoke.put(x,y+lift,z,size*(.7+age*.74),.033*sin(p.angle+p.age),.124+age*.07,0,rgb(color),density*.165)
    p.x+=vx*dt;p.y+=vy*dt;p.z+=vz*dt
    continue
   }
   if(mode==='ember'){
    const flicker=.8+.2*sin(p.angle+p.age*(19+p.spin*3))
    const heat=sat(fade*1.7)*flicker
    this.glow.put(x,y,z,size*6,0,1,0,rgb(color),heat*.93)
    this.line.put(x-vx*.042,y-vy*.042,z-vz*.042,size,x,y,z,rgb(color),heat)
    const curl=p.angle+p.age*(2.5+p.spin)
    p.vx+=(1.46+cos(curl)*1.3-vx)*dt*1.9
    p.vy+=(1.8+sin(curl*.74)-vy)*dt*1.62
    p.vz+=(-.45+sin(curl)*1.2-vz)*dt*1.9
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
    continue
   }
   if(mode==='debris'||mode==='spark'){
    if(mode==='debris'){
     let side=size*sat(fade*4)
     this.bits.put(x,y,z,p.spin*p.age*5,p.angle+p.age*8,p.age*4,side,side*.44,side*1.44,color)
    }else{
     const trail=.038*fade
     this.line.put(x-vx*trail,max(.04,y-vy*trail),z-vz*trail,size,x,y,z,rgb(color),Math.sqrt(fade))
     if(size>.07)this.glow.put(x,y,z,size*6,0,1,0,rgb(0xff8a0d),fade)
    }
    p.vy-=22*dt
    if(p.y<.09&&p.vy<0){
     p.y=.09;p.vy*=-.39;p.vx*=.67;p.vz*=.67
    }
   }else{
    if(mode==='flame'){
     const d=size*(.66+.48*sin(age*Math.PI))
     tint.copy(rgb(0xfff064)).lerp(rgb(color),sat(age*.97))
     this.fire.put(x,y,z,d,p.angle,1.1,0,tint,sat(fade*1.6))
     this.glow.put(x,y,z,d*2,0,1,0,rgb(0xff5d0b),fade*.22)
    }else{
     const dust=mode==='dust'
     this.smoke.put(x,y,z,size*(.38+.96*age),p.angle,1,0,rgb(color),fade*(mode==='haze'?.4:dust?(this.spray?.32:.57):.94))
     p.vy+=(dust?-.27:.33)*dt
    }
    const drag=max(0,1-dt*1.46),wind=mode==='flame'?.35:1.55
    p.vx=p.vx*drag+wind*(1-drag);p.vz=p.vz*drag-wind*.28*(1-drag);p.angle+=p.spin*dt
   }
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
  }
  for(const b of this.buffers)b.flush()
 }
}


