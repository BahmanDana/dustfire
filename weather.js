import * as T from 'three'
import {atmosphere} from './sky.js'

export const cycleSeconds=135
const {lerp,smoothstep}=T.MathUtils
const tone=(value)=>new T.Color(value)
const peach=tone(0xff9b60),sunset=tone(0xff673a),blueHour=tone(0x9d8ec1)
function lightPalette(weather,map,dark){
 const p=atmosphere(weather,map,dark)
 for(const key of ['fog','key','sky','ground'])p[key]=tone(p[key])
 return p
}

// Evaluate the same celestial positions on every client from simulation time.
// The directional shadow light eases from sun to moon through civil twilight.
export class SolarClock{
 constructor(weather,map){
   this.sun=new T.Vector3();this.moon=new T.Vector3();this.direction=new T.Vector3()
   this.twilightColor=new T.Color()
   this.day=lightPalette(weather,map,false);this.dark=lightPalette(weather,map,true)
   this.clear=weather===0?1:weather===2?.55:.39
   this.offset=Math.sin(map*9.21)*.053
   this.seek(0)
 }
 seek(seconds){
   const t=seconds*2*Math.PI/cycleSeconds-.126
   const c=Math.cos(t),s=Math.sin(t),x=-.453*c+this.offset,y=.851*s
   this.sun.set(x,y,-Math.sqrt(Math.max(.01,1-x*x-y*y)))
   const mx=.349*c+this.offset,my=-.235*s
   this.moon.set(mx,my,-Math.sqrt(Math.max(.01,1-mx*mx-my*my)))
   this.darkness=1-smoothstep(y,-.31,.172)
   this.twilight=(1-smoothstep(Math.abs(y-.012),.029,.478))*this.clear
   this.twilightColor.copy(c>=0?peach:sunset)
   this.direction.copy(this.sun).lerp(this.moon,1-smoothstep(y,-.19,.038))
   this.direction.y=Math.max(.098,this.direction.y)
   this.direction.normalize()
   return this
 }
 apply(climate){
   const {day, dark, darkness:d, twilight:t, twilightColor:warm}=this
   const {scene,key,hemi}=climate
   const fog=scene.fog
   fog.color.lerpColors(day.fog,dark.fog,d).lerp(warm,t*.31)
   fog.density=lerp(day.density,dark.density,d)*(1+.17*t)
   key.color.lerpColors(day.key,dark.key,d).lerp(warm,t*.76*(1-d*.64))
   hemi.color.lerpColors(day.sky,dark.sky,d).lerp(blueHour,.31*t)
   hemi.groundColor.lerpColors(day.ground,dark.ground,d).lerp(warm,t*.33)
   const high=smoothstep(this.sun.y,.29,.82)
   key.intensity=climate.palette.power=lerp(day.power*(1+.12*high),dark.power,d)*(1-.32*t)
   hemi.intensity=climate.palette.fill=lerp(day.fill,dark.fill,d)
   scene.environmentIntensity=lerp(day.env,dark.env,d)*(1-.2*t)
   climate.night=d>.53
   climate.darkness=d
   climate.uniforms.night.value=d
   climate.uniforms.neon.value=(climate.map===3||climate.map===13)?d:0
   for(const {mesh} of climate.layers){
     const hue=mesh.material.uniforms.hue
     if(hue)hue.value.copy(fog.color)
   }
   scene.userData.activeSky.userData.setCycle(this)
 }
}

// All particle positions are functions of absolute time and world-space seeds.
// Repeated renders at the same time therefore agree across two chase cameras.
function grainGeometry(count,key){
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
 g.setIndex([0,1,2,2,3,0])
 const seeds=new Float32Array(count*4)
 for(let i=0;i<seeds.length;i++)seeds[i]=(key=key*16807%2147483647)/2147483647
 g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
 return g
}

const vertexHeader=`
 attribute vec4 seed;
 uniform float clock;
 uniform float motion;
 uniform float viewportHeight;
 uniform float flash;
 uniform float night;
 uniform float neon;
 varying vec2 uvV;
 varying vec4 tintV;
 varying vec2 extra;
 vec2 wrapPosition(vec2 p,float width){
   vec2 local=p-cameraPosition.xz;
   return mod(local+.5*width,width)-.5*width+cameraPosition.xz;
 }
 float pixelWidth(float depth){
   return 2.*depth/max(1.,viewportHeight*projectionMatrix[1][1]);
 }
 void hide(){
   gl_Position=vec4(0.,0.,-2.,1.);
 }
`
const fragmentHeader=`
 varying vec2 uvV;
 varying vec4 tintV;
 varying vec2 extra;
 void main(){
  float amount=0.;
`
const fragmentEnd=`
  gl_FragColor=vec4(tintV.rgb,tintV.a*amount);
  #include <colorspace_fragment>
 }`

const rainPosition=`
 uniform bool viaduct;
 uniform vec4 localLight;
 uniform vec3 localTint;
 uniform vec4 aerial;
 uniform vec3 searchPoint;
 vec3 reflectedLights(vec3 p){
   vec3 tint=vec3(0.);
   if(localLight.w>.002){
     vec3 toLamp=p-localLight.xyz;
     tint=localTint*localLight.w/(1.+dot(toLamp,toLamp)*.047);
   }
   if(aerial.w>.001){
     vec3 ray=searchPoint-aerial.xyz;
     float f=clamp(dot(p-aerial.xyz,ray)/max(.001,dot(ray,ray)),.0,1.);
     float separation=length(p-aerial.xyz-ray*f);
     tint+=vec3(.69,.85,1.)*aerial.w*(1.-smoothstep(.42,1.+3.81*f,separation));
   }
   return tint;
 }
 void main(){
   float fallRate=mix(17.,25.,seed.w);
   float phase=mod(seed.y*17.-fallRate*clock,17.);
   vec2 wind=vec2(4.5,-1.43)+vec2(.73,.25)*sin(clock*.9+9.*seed.x);
   vec2 drift=vec2(4.5,-1.43)*clock-vec2(.811,.278)*cos(clock*.9+9.*seed.x);
   vec2 wrapped=wrapPosition(seed.xz*46.+drift,46.);
   vec3 p=vec3(wrapped.x,phase,wrapped.y);
   float range=length(p.xz-cameraPosition.xz);
   float fade=1.-smoothstep(15.,22.9,range);
   if(viaduct&&p.y<11.95)fade*=smoothstep(4.8,6.6,abs(abs(p.z)-108.));
   if(fade<.005){hide();return;}
   uvV=position.xy;
`
const rainVertex=vertexHeader+rainPosition+`
   vec3 eye=(viewMatrix*vec4(p,1.)).xyz;
   float z=-eye.z;
   if(z<.75){hide();return;}
   float px=pixelWidth(z);
   // Project the wind and downward velocity to keep the slant consistent
   // through changes of camera pitch and heading.
   vec3 delta=mat3(viewMatrix)*vec3(wind.x,-fallRate,wind.y);
   vec2 dir=delta.xy+eye.xy*(delta.z+motion*.43)/z;
   vec2 across=normalize(vec2(-dir.y,dir.x)+vec2(.0001));
   float width=max(.006+seed.y*.006,px*.84);
   float stretch=(.0085+.011*seed.x)*min(1.,z*.29);
   eye.xy+=dir*uvV.y*stretch+across*width*uvV.x;
   float nearFade=smoothstep(.75,3.8,z);
   float opacity=mix(.24,.62,seed.w)*nearFade*fade;
   opacity*=smoothstep(.0,.48,phase)*(1.-smoothstep(15.,17.,phase));
   vec3 tint=mix(vec3(.77,.885,1.),vec3(.26,.51,.85),night);
   if(neon>.01)tint=mix(tint,mix(vec3(.116,.47,.77),vec3(.62,.136,.425),.5+.5*sin(p.x*.31+p.z*.14)),neon);
   vec3 local=reflectedLights(p);
   tintV=vec4(tint*(.86+.4*flash)+local*1.83,opacity);
   gl_Position=projectionMatrix*vec4(eye,1.);
 }`
const rainFragment=fragmentHeader+`
   float core=max(0.,1.-abs(uvV.x));
   amount=core*(.56+.44*uvV.y)*(1.-smoothstep(.77,1.,abs(uvV.y)));
`+fragmentEnd

// The first subset of drops generates an impact at its last crossing of y=0.
const splashVertex=vertexHeader+rainPosition+`
   float elapsed=(17.-phase)/fallRate;
   float age=elapsed/.205;
   if(age>1.||range>17.){hide();return;}
   p.xz-=wind*elapsed;
   p.y=.067;
   vec3 eye=(viewMatrix*vec4(p,1.)).xyz;
   if(eye.z>-.7){hide();return;}
   float radius=(.114+seed.y*.079)*(.29+.9*age);
   eye.x+=uvV.x*radius;
   eye.y+=(uvV.y*.73+.52)*radius;
   extra=vec2(age,seed.x);
   tintV=vec4(mix(vec3(.63,.77,.94),vec3(.124,.439,.628),night)*(.93+flash*.38)+reflectedLights(p)*1.13,.53*(1.-age)*fade);
   gl_Position=projectionMatrix*vec4(eye,1.);
 }`
const splashFragment=fragmentHeader+`
   vec2 p=uvV;
   p.y+=.706;
   float ripple=abs(length(p*vec2(1.,3.7))-.68);
   float rim=(1.-smoothstep(.03,.24,ripple))*.63;
   float droplets=abs(abs(p.x)-(.09+.79*p.y));
   float rise=1.-smoothstep(.23,.93,abs(p.y-.52));
   float crown=(1.-smoothstep(.03,.24,droplets))*rise*step(.0,p.y);
   crown*=.63+.37*sin(16.*p.x+84.*extra.y);
   amount=max(rim,crown);
`+fragmentEnd

const snowVertex=vertexHeader+`
 void main(){
   float phase=seed.x*270.+seed.z*90.;
   float h=mod(seed.y*14.-clock*(1.9+seed.w*1.95),14.);
   vec2 gust=vec2(.8,.33)*sin(clock*.81+seed.z*3.)+vec2(.48,.22)*cos(phase+clock*1.4);
   vec2 wind=vec2(3.21,-1.3)+seed.x*vec2(1.37,.17);
   vec2 wrapped=wrapPosition(seed.xz*42.+wind*clock+gust,42.);
   vec3 p=vec3(wrapped.x,h,wrapped.y);
   vec3 eye=(viewMatrix*vec4(p,1.)).xyz;
   float z=-eye.z;
   if(z<.48){hide();return;}
   float distanceToEye=length(eye);
   float fade=(1.-smoothstep(13.,20.95,distanceToEye))*smoothstep(.48,2.4,z);
   fade*=smoothstep(.0,.27,h)*(1.-smoothstep(11.,14.,h));
   if(fade<.001){hide();return;}
   float px=pixelWidth(z);
   float soft=1.-smoothstep(1.,3.6,z);
   float radius=.017+seed.w*seed.w*.044;
   radius=clamp(radius,px*1.17,px*9.);
   vec3 delta=mat3(viewMatrix)*vec3(wind.x,-2.35,wind.y);
   vec2 dir=delta.xy+eye.xy*(delta.z+motion*.21)/z;
   float rate=length(dir);
   vec2 forward=normalize(dir+vec2(.001));
   uvV=position.xy;
   eye.xy+=uvV.x*vec2(-forward.y,forward.x)*radius;
   eye.xy+=uvV.y*forward*(radius+min(.034,rate*.0025));
   extra=vec2(soft,phase+clock*(.6+seed.w));
   float flutter=.86+.14*sin(clock*3.4+phase);
   float alpha=mix(.51,.89,seed.x)*fade*flutter*(1.-.49*soft);
   tintV=vec4(mix(vec3(.937,.97,1.),vec3(.44,.576,.88),night),alpha);
   gl_Position=projectionMatrix*vec4(eye,1.);
 }`
const snowFragment=fragmentHeader+`
   float r=dot(uvV,uvV);
   float granules=.091*sin(uvV.x*11.+extra.y)*sin(uvV.y*9.);
   amount=1.-smoothstep(.06,.97,r+granules);
   amount=mix(amount,max(0.,1.-r),extra.x);
`+fragmentEnd

// A tile of coherent fractal noise, reused by all the moving fog banks.
function mistNoise(){
 const n=128,pixels=new Uint8Array(n*n),noise=new Float32Array(n*n)
 let seed=18331
 for(let i=0;i<noise.length;i++)noise[i]=(seed=seed*16807%2147483647)/2147483647
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   let f=0,amplitude=.52
   for(let scale=4;scale<=128;scale*=2){
    let u=x*scale/n,v=y*scale/n
    let i=Math.floor(u),j=Math.floor(v)
    u-=i;v-=j;u=u*u*(3-2*u);v=v*v*(3-2*v)
    let off=(scale-1)*n
    const a=off+((j&(scale-1))*n)%noise.length,b=off+(((j+1)&(scale-1))*n)%noise.length
    let k=(i+1)&(scale-1)
    f+=amplitude*((1-v)*((1-u)*noise[(a+i)%noise.length]+u*noise[(a+k)%noise.length])
                 +v*((1-u)*noise[(b+i)%noise.length]+u*noise[(b+k)%noise.length]))
    amplitude*=.48
   }
   pixels[x+y*n]=Math.min(255,f*255)
 }
 const tex=new T.DataTexture(pixels,n,n,T.RedFormat)
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true
 return tex
}

const mistVertex=vertexHeader+`
 uniform vec3 hue;
 uniform float opacity;
 uniform float breeze;
 void main(){
   vec2 wind=vec2(1.,-.28)*(1.12+seed.w)*breeze;
   vec2 wrapped=wrapPosition(seed.xz*142.+wind*clock,142.);
   vec3 p=vec3(wrapped.x,.49+seed.y*3.25,wrapped.y);
   float radius=length(p.xz-cameraPosition.xz);
   float alpha=smoothstep(7.,23.,radius)*(1.-smoothstep(44.,70.,radius));
   vec3 eye=(viewMatrix*vec4(p,1.)).xyz;
   if(alpha<.001||eye.z>=-6.){hide();return;}
   uvV=position.xy;
   vec2 scale=vec2(10.3+seed.z*16.,2.6+5.5*seed.w);
   eye.xy+=position.xy*scale;
   extra=vec2(seed.y+.0027*clock,seed.z+.0055*clock);
   tintV=vec4(hue*(.83+.24*seed.w+.22*flash),opacity*alpha);
   gl_Position=projectionMatrix*vec4(eye,1.);
 }`
const mistFragment='uniform sampler2D field;\n'+fragmentHeader+`
   float m=texture2D(field,uvV*vec2(.76,.39)+extra).r;
   float n=texture2D(field,uvV*vec2(.97,.57)-extra.yx).r;
   float edge=1.-smoothstep(.05,.97,dot(uvV,uvV));
   amount=edge*smoothstep(.18,.84,m*.72+n*.28);
`+fragmentEnd

export class Weather {
 constructor(scene, weather=0, map=0, night=false){
  this.scene=scene;this.weather=weather;this.map=map
  this.palette=atmosphere(weather,map,night);this.flash=0;this.night=night
  this.darkness=+night
  this.group=new T.Group();this.group.name='Local weather';scene.add(this.group)
  this.layers=[]
  this.uniforms={
   viaduct:{value:map===13},
   localLight:{value:new T.Vector4(0,0,0,0)},localTint:{value:new T.Color()},
   aerial:{value:new T.Vector4(0,0,0,0)},searchPoint:{value:new T.Vector3()},
   clock:{value:0},flash:{value:0},motion:{value:0},viewportHeight:{value:720},night:{value:+night},neon:{value:+(night&&(map===3||map===13))}
  }
  this.viewport=new T.Vector4()
  if(weather===1){
   this.layer('Rain',rainVertex,rainFragment,[2380,4720,6960],4141,10)
   this.layer('Rain impact',splashVertex,splashFragment,[0,2210,4130],4141,9)
  }else if(weather===3){
   this.layer('Snow flurries',snowVertex,snowFragment,[1510,2930,4260],5531,10)
  }
  if(weather!==0){
   this.field=mistNoise()
   const coverage=weather===2
   this.layer('Rolling mist',mistVertex,mistFragment,coverage?[20,48,67]:[8,25,38],149,2,{
    field:{value:this.field},hue:{value:new T.Color(this.palette.fog)},
    opacity:{value:coverage?.352:weather===1?.212:.269},breeze:{value:coverage?.71:2.55}
   })
  }
 }
 layer(name,vertexShader,fragmentShader,counts,seed,order,extra={}){
  const g=grainGeometry(counts[2],seed)
  const m=new T.ShaderMaterial({
   vertexShader,fragmentShader,transparent:true,side:T.DoubleSide,forceSinglePass:true,
   depthWrite:false,toneMapped:false,uniforms:{...this.uniforms,...extra}
  })
  const mesh=new T.Mesh(g,m)
  mesh.frustumCulled=false;mesh.renderOrder=order;mesh.name=name
  mesh.onBeforeRender=r=>{
   r.getCurrentViewport(this.viewport)
   this.uniforms.viewportHeight.value=this.viewport.w||r.domElement.height
  }
  this.group.add(mesh)
  this.layers.push({mesh,counts})
 }
 apply(scene,dirLight,hemi){
  const c=this.palette
  scene.fog=new T.FogExp2(c.fog,c.density)
  scene.environmentIntensity=c.env
  dirLight.color.set(c.key);dirLight.intensity=c.power
  hemi.color.set(c.sky);hemi.groundColor.set(c.ground);hemi.intensity=c.fill
  this.key=dirLight;this.hemi=hemi
 }
 update(dt,t,camera,speed=0,quality=1,spill=null,aerial=null){
  const q=quality===0?0:quality===2?2:1
  const uniforms=this.uniforms
  uniforms.clock.value=t
  uniforms.motion.value=T.MathUtils.clamp(speed,-24,54)
  for(const {mesh,counts} of this.layers){
   mesh.visible=counts[q]>0
   mesh.geometry.instanceCount=counts[q]
  }
  const u=this.scene.userData.activeSky?.material.uniforms
  if(u)u.time.value=t
  if(this.weather===1){
   const light=uniforms.localLight.value,spot=uniforms.aerial.value
   light.w=spot.w=0
   if(spill&&spill.intensity>2){
     light.set(spill.position.x,spill.position.y,spill.position.z,Math.min(1.34,spill.intensity/102))
     uniforms.localTint.value.copy(spill.color)
   }
   if(aerial?.intensity>0){
     spot.set(aerial.position.x,aerial.position.y,aerial.position.z,Math.min(1,aerial.intensity/1680))
     uniforms.searchPoint.value.copy(aerial.target.position)
   }
   const cycle=Math.floor((t+6.9)/12.6)
   const flashTime=t+6.9-12.6*cycle-.64*(1-Math.cos(cycle*41.7))
   const strike=age=>age<0?0:Math.exp(-age*10.4)
   const intensity=(.74*strike(flashTime)+.38*strike(flashTime-.174))*(1-this.darkness*.31)
   this.flash=uniforms.flash.value=intensity
   if(u){
    u.flash.value=intensity
    u.boltAngle.value=cycle===1?.34:Math.sin(cycle*7.9)*2.65
   }
   if(this.key)this.key.intensity=this.palette.power+intensity*.89
   if(this.hemi)this.hemi.intensity=this.palette.fill+intensity*.84
  }
 }
 dispose(){
  this.group.removeFromParent()
  this.field?.dispose()
  for(const {mesh} of this.layers){
    mesh.geometry.dispose();mesh.material.dispose()
  }
  this.layers.length=0;this.group.clear()
 }
}
