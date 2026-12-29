import * as T from 'three'
import {sun} from './sky.js'

const vertex=`varying vec2 tex;
 void main(){tex=uv; gl_Position=vec4(position.xy,0.,1.);}`

const shared=`
 varying vec2 tex;
 uniform sampler2D sceneDepth;
 uniform sampler2D sceneColor;
 uniform mat4 invProjection;
 uniform mat4 camWorld;
 uniform vec2 pixel;
 uniform float detail;
 vec3 viewPoint(vec2 at) {
    vec4 h=invProjection*vec4(at*2.-1.,texture2D(sceneDepth,at).x*2.-1.,1.);
    return h.xyz/h.w;
 }
 float randomAt(vec2 xy){return fract(52.982*.999*fract(dot(xy,vec2(.06711056,.00583715))));}
`
// Half-resolution depth obscurance, shadowed single scattering and highlight extraction.
const lighting=shared+`
 #include <packing>
 uniform sampler2D sunShadow;
 uniform mat4 worldToShadow;
 uniform vec3 lightDir;
 uniform bool aoOn;
 uniform bool shafts;
 uniform vec3 dustTint;
 uniform float time;
 vec3 safeDerivative(vec3 p,vec2 offset){
   vec3 a=viewPoint(tex+offset)-p,b=p-viewPoint(tex-offset);
   return abs(a.z)<abs(b.z)?a:b;
 }
 float occlusion(vec3 position,float seed){
    if(-position.z>82.||!aoOn)return 1.;
    vec3 n=normalize(cross(safeDerivative(position,vec2(pixel.x,0.)),safeDerivative(position,vec2(0.,pixel.y))));
    float radius=clamp(-position.z*.064,.63,2.1);
    float pixels=clamp(radius/(-2.*position.z*pixel.y*invProjection[1].y),4.,95.);
    vec2 dir=vec2(cos(seed*6.28),sin(seed*6.28));
    float result=0.,steps=mix(8.,14.,detail);
    for(int i=0;i<14;i++){
       if(float(i)>=steps)break;
       float f=(float(i)+.72)/steps;
       vec2 at=clamp(tex+dir*pixel*max(2.,pixels*f*f),pixel,1.-pixel);
       vec3 delta=viewPoint(at)-position;
       float d=length(delta);
       float open=max(0.,(dot(n,delta)-.014)/max(.002,d)-.065);
       result+=open*(1.-smoothstep(.06,radius,d));
       dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    }
    return 1.-min(.59,result*(3.25/steps))*(1.-smoothstep(42.,82.,-position.z));
 }
 vec3 scattering(vec3 p,float seed){
    vec3 ray=mat3(camWorld)*p;float len=min(113.,length(ray));
    ray=normalize(ray);
    float mu=clamp(dot(lightDir,ray),0.,1.);
    float phase=.17+.27*pow(mu,4.)+1.84*pow(mu,29.);
    float count=mix(10.,17.,detail);
    float stride=len/count;
    vec3 dir=ray*stride;
    vec3 origin=camWorld[3].xyz;
    vec3 start=(worldToShadow*vec4(origin,1.)).xyz;
    vec3 stepInShadow=mat3(worldToShadow)*dir;
    float sum=0.;
    for(int i=0;i<17;i++){
       if(float(i)>=count)break;
       float s=float(i)+seed;
       vec3 shadowPt=start+s*stepInShadow;
       vec3 world=origin+s*dir;
       float visibility=.68;
       if(all(greaterThan(shadowPt.xy,vec2(.003)))&&all(lessThan(shadowPt.xy,vec2(.997)))){
         float z=unpackRGBAToDepth(texture2D(sunShadow,shadowPt.xy));
         visibility=.04+.96*step(shadowPt.z-.0004,z);
       }
       float density=exp(-max(world.y,0.)*.095-s*stride*.009);
       density*=.91+.09*sin(world.x*.19+world.z*.075-time*.35);
       sum+=visibility*density;
    }
    return dustTint*(.0023*sum*stride*phase);
 }
 vec3 highlights(vec2 p){
   vec3 c=texture2D(sceneColor,p).rgb;
   float peak=max(c.x,max(c.y,c.z));
   return min(c,vec3(7.5))*smoothstep(.85,1.86,peak);
 }
 void main(){
   vec3 eye=viewPoint(tex);float seed=randomAt(gl_FragCoord.xy);
   float vis=occlusion(eye,seed);
   vec3 fog=shafts?scattering(eye,seed):vec3(0.);
   vec2 stepSize=pixel*2.7;
   vec3 glow=highlights(tex)+highlights(tex-stepSize)+highlights(tex+stepSize)
             +highlights(tex+stepSize*vec2(-1.,1.))+highlights(tex+stepSize*vec2(1.,-1.));
   gl_FragColor=vec4(fog+glow*.017,vis);
 }`

const compose=shared+`
 uniform sampler2D atmosphere;
 uniform mat4 previousVP;
 uniform float shutter;
 uniform bool doGrade;
 uniform float warmth;
 uniform bool studio;
 uniform float night;
 uniform float death;
 uniform vec4 chaseGlow;
 uniform vec4 monitor;
 uniform sampler2D rearFeed;
 uniform float rush;
 uniform float time;
 uniform bool rain;
 uniform vec4 carsNow[12];
 uniform vec4 carsLast[12];
 uniform vec4 vehicleBounds[12];
 uniform int count;
 // Reproject moving vehicles separately from the static landscape. The oriented
 // car bounds keep the chase car still while the ground moves through the frame.
 vec2 velocity(vec3 p){
   vec3 w=(camWorld*vec4(p,1.)).xyz;
   bool movingBody=false;
   if(w.y>.07&&w.y<24.){
     for(int i=0;i<12;i++){
       if(i>=count)break;
       vec4 pose=carsNow[i];vec2 offset=w.xz-pose.xy;
       if(dot(offset,offset)>9.7)continue;
       vec4 bounds=vehicleBounds[i];
       if(w.y<bounds.x-.32||w.y>bounds.x+2.86)continue;
       vec2 local=mat2(pose.w,pose.z,-pose.z,pose.w)*offset;
       if(abs(local.x)<bounds.z&&abs(local.y)<bounds.w){
          vec4 last=carsLast[i];
          w.y+=bounds.y-bounds.x;
          w.xz=last.xy+mat2(last.w,-last.z,last.z,last.w)*local;
          movingBody=true;break;
       }
     }
   }
   vec4 previous=previousVP*vec4(w,1.);
   if(previous.w<=.1)return vec2(0.);
   vec2 motion=(tex-previous.xy/previous.w*.5-.5)*shutter;
   if(!movingBody&&rush>.01){
     vec2 radial=tex-vec2(.5,.57);
     float amount=smoothstep(.115,.258,dot(radial,radial));
     motion+=radial*(.023*amount*rush);
   }
   float extent=length(motion/pixel);
   return motion*min(1.,min(34.,.019/pixel.x)/max(.001,extent));
 }
 const vec3 lumaWeights=vec3(.2126,.7152,.0722);
 float brightness(vec3 rgb){return sqrt(max(0.,dot(min(rgb,vec3(1.)),lumaWeights)));}
 // Smooth residual subpixel edges in the specular pass. Derive a tangent
 // from luminance gradients and reject taps crossing the local intensity range.
 vec3 edgeResolve(vec3 center){
   float a=brightness(texture2D(sceneColor,tex+pixel*vec2(-1.,1.)).rgb);
   float b=brightness(texture2D(sceneColor,tex+pixel).rgb);
   float c=brightness(texture2D(sceneColor,tex-pixel).rgb);
   float d=brightness(texture2D(sceneColor,tex+pixel*vec2(1.,-1.)).rgb);
   float l=brightness(center);
   float hi=max(l,max(max(a,b),max(c,d))),lo=min(l,min(min(a,b),min(c,d)));
   if(hi-lo<max(.044,hi*.145))return center;
   vec2 axis=vec2(c+d-a-b,a+c-b-d);
   axis=clamp(axis/(min(abs(axis.x),abs(axis.y))+.048*(a+b+c+d)+.008),vec2(-5.),vec2(5.))*pixel;
   vec3 mid=.5*(texture2D(sceneColor,tex+.158*axis).rgb+texture2D(sceneColor,tex-.158*axis).rgb);
   vec3 outer=.5*mid+.25*(texture2D(sceneColor,tex+.5*axis).rgb+texture2D(sceneColor,tex-.5*axis).rgb);
   float value=brightness(outer);
   return mix(center,value<lo||value>hi?mid:outer,.66);
 }
 vec3 sampleMotion(vec3 eye){
   vec3 color=texture2D(sceneColor,tex).rgb;
   if(studio&&-eye.z>11.4){
     vec2 radius=pixel*min(3.,(-eye.z-11.4)*.36);
     vec2 d=radius*vec2(.707,.707);
     color=color*.2+.2*(texture2D(sceneColor,tex+d).rgb+texture2D(sceneColor,tex-d).rgb+
      texture2D(sceneColor,tex+vec2(-d.x,d.y)).rgb+texture2D(sceneColor,tex+vec2(d.x,-d.y)).rgb);
   }else if(detail>.5||studio)color=edgeResolve(color);
   if(shutter>0.){
     vec2 offset=velocity(eye);
     if(length(offset/pixel)>=.8){
       float weight=1.;
       float jitter=randomAt(gl_FragCoord.xy)-.5;
       float taps=mix(4.,8.,detail);
       for(int i=0;i<8;i++){
         if(float(i)>=taps)break;
         float f=(float(i)+.5+jitter*.8)/taps-.5;
         vec2 at=tex+offset*f;
         float dz=abs(viewPoint(at).z-eye.z);
         float k=1.-smoothstep(.28,max(.38,-eye.z*.12),dz);
         color+=texture2D(sceneColor,at).rgb*k;
         weight+=k;
       }
       color/=weight;
     }
   }
   return color;
 }
 vec3 film(vec3 c){
   c=max(c,vec3(0.));
   float luma=dot(c,lumaWeights);
   if(doGrade){
      float shade=1.-smoothstep(.005,.36,luma);
      vec3 balance=mix(vec3(1.034,1.,.971),vec3(.892,1.011,1.109),shade);
      balance=mix(mix(vec3(.997,1.,1.008),vec3(.951,1.006,1.045),shade),balance,warmth);
      c*=balance;
      c=mix(vec3(luma),c,mix(1.003+.037*warmth,1.045,night));
      c=max(c,vec3(.0));
      c=pow(c,vec3(mix(1.058,1.016,night)))*1.119+vec3(.0011,.0016,.0026)*shade;
      c+=vec3(.0026,.0032,.0052)*shade*night;
      if(!studio){
        float mids=smoothstep(.026,.31,luma)*(1.-smoothstep(.42,1.58,luma));
        c*=mix(vec3(1.),vec3(1.043,1.022,.994),mids);
        c*=mix(vec3(.891,.971,1.024),vec3(1.),1.-shade);
        c+=vec3(.0007,.0015,.0029)*shade;
        c*=1.+.055*smoothstep(.15,.43,luma);
      }
      vec2 lens=tex-.5;
      c*=1.-(studio?.22:.175+.109*rush)*smoothstep(.06,.48,dot(lens,lens));
   }
   // A gentle shoulder keeps daylight highlights visible on white cars.
   vec3 shoulder=max(c-.475,vec3(0.));
   return min(c,vec3(.475))+shoulder/(1.+shoulder*1.94);
 }
 // Sparse refracting droplets stay around the lens perimeter. The centre
 // remains clear for weapon targeting and spotting the road ahead.
 vec3 refraction(vec3 color){
   vec2 radial=tex-vec2(.5,.48);
   float edge=smoothstep(.116,.263,dot(radial,radial));
   if(edge<=.001)return color;
   float aspect=pixel.y/pixel.x;
   vec2 grid=vec2(tex.x*aspect,tex.y)*19.;
   float lane=randomAt(vec2(floor(grid.x),6.2));
   grid.y+=time*(.8+lane*1.9+rush*2.7);
   vec2 index=floor(grid);
   float id=randomAt(index);
   if(id<.68)return color;
   vec2 q=fract(grid)-.5;
   q.x+=.23*sin(index.y+lane*71.);
   q.y*=.82-rush*.26;
   float r=length(q);
   float radius=.108+.123*lane;
   if(r>radius)return color;
   vec2 normal=q/radius;
   vec3 through=texture2D(sceneColor,tex+normal*.011).rgb;
   float light=max(0.,dot(normal,vec2(.64,-.77)));
   float border=smoothstep(.39,1.,r/radius);
   vec3 wet=through*(1.-border*.36)+vec3(.41,.57,.79)*light*border;
   return mix(color,wet,.58*edge*(1.-smoothstep(.84,1.,r/radius)));
 }
 vec3 mirrorGlass(vec3 surround){
   vec2 d=(tex-monitor.xy)/pixel;
   vec2 halfSize=monitor.zw/pixel;
   if(any(greaterThan(abs(d),halfSize+vec2(4.))))return surround;
   float taper=(halfSize.y-d.y)*.091;
   float radius=halfSize.y*.31;
   vec2 edge=abs(d)-halfSize+radius+vec2(taper,0.);
   float dist=length(max(edge,0.))+min(max(edge.x,edge.y),.0)-radius;
   vec2 coord=d/halfSize;
   vec2 lookup=.5+vec2(-.49,.49)*coord*(.962+.027*dot(coord,coord));
   vec3 view=texture2D(rearFeed,lookup).rgb*vec3(.899,.982,1.036);
   view*=1.-.19*smoothstep(.36,1.54,dot(coord,coord));
   vec3 trim=vec3(.009,.013,.018)+vec3(.126,.171,.2)*smoothstep(.69,.995,coord.y);
   vec3 framed=mix(view,trim,smoothstep(-2.2,-1.,dist));
   return mix(framed,surround,smoothstep(-.4,.8,dist));
 }
 void main(){
   vec3 p=viewPoint(tex);
   vec3 c=sampleMotion(p);
   vec2 d=pixel*2.16;
   vec4 m=texture2D(atmosphere,tex);
   vec4 q=(texture2D(atmosphere,tex+d)+texture2D(atmosphere,tex-d)+
           texture2D(atmosphere,tex+d*vec2(-1.,1.))+texture2D(atmosphere,tex+d*vec2(1.,-1.)))*.25;
   vec3 wide=textureLod(atmosphere,tex,2.4).rgb*.66+textureLod(atmosphere,tex,4.35).rgb*.34;
   vec3 scatter=mix(mix(m.rgb,q.rgb,.6),wide,.47)*(studio?1.36:mix(1.05,1.85,night));
   float obscurance=mix(m.a,q.a,.43);
   c=c*obscurance+scatter;
   if(!studio){
     if(rain)c=refraction(c);
     if(detail>.5&&night>.12){
       vec2 smear=vec2(pixel.x*14.,0.);
       vec3 horizontal=textureLod(atmosphere,tex-smear,1.6).rgb+textureLod(atmosphere,tex+smear,1.6).rgb;
       c+=max(vec3(0.),horizontal*.5-wide)*(.39*night);
     }
     if(chaseGlow.y+chaseGlow.z>.001){
       vec2 edge=tex-.5;
       float halo=smoothstep(.117,.336,dot(edge,edge));
       halo*=.61+.56*chaseGlow.x*(tex.x*2.-1.)-.31*chaseGlow.w*edge.y;
       c+=halo*(vec3(.117,.003,.008)*chaseGlow.y+vec3(.002,.026,.153)*chaseGlow.z);
     }
     if(monitor.z>0.)c=mirrorGlass(c);
   }
   if(death>.01){
     float edge=smoothstep(.15,.72,length((tex-.5)*vec2(.94,1.07)));
     vec3 silver=vec3(.91,.974,1.04)*dot(c,lumaWeights);
     float preserve=smoothstep(.3,1.5,c.r-c.g);
     c=mix(c,silver,death*.67*(1.-preserve))*(1.-edge*.47*death);
   }
   gl_FragColor=vec4(film(c),1.);
   #include <colorspace_fragment>
   gl_FragColor.rgb+=(randomAt(gl_FragCoord.xy)-.5)/256.;
 }`

const pose=(u,dst)=>dst.set(u.x,u.z,Math.sin(u.yaw),Math.cos(u.yaw))
function poses(){return Array.from({length:12},()=>new T.Vector4())}
export class FinishingPass {
 constructor(world){
   this.world=world
   this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
   this.mesh=new T.Mesh(new T.PlaneGeometry(2,2))
   this.mesh.frustumCulled=false
   this.hdr=null;this.lastQ=-1
   // Reuse render targets between views. Temporal data belongs to each camera.
   this.history=[0,1].map(()=>({ready:false,vp:new T.Matrix4(),cars:poses(),bounds:poses()}))
   this.atmo=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:world.floatColor?T.HalfFloatType:T.UnsignedByteType,
     generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
   this.atmo.texture.name='AO, illuminated dust & glow'
   const u=this.uniforms={}
   const add=(name,value)=>u[name]={value}
   add('invProjection',world.cam.projectionMatrixInverse);add('camWorld',world.cam.matrixWorld)
   add('sceneDepth',null);add('sceneColor',null);add('atmosphere',this.atmo.texture)
   add('sunShadow',null);add('lightDir',sun);add('worldToShadow',world.light.shadow.matrix)
   add('pixel',new T.Vector2());add('detail',0);add('aoOn',true);add('shafts',true)
   add('previousVP',new T.Matrix4());add('shutter',0);add('doGrade',true);add('time',0);add('warmth',1)
   add('carsNow',poses());add('carsLast',poses());add('count',0)
   add('night',0);add('studio',false);add('dustTint',new T.Color())
   add('vehicleBounds',poses());add('death',0)
   add('chaseGlow',new T.Vector4());add('rush',0);add('rain',false)
   add('monitor',new T.Vector4());add('rearFeed',null)
   const shader=fragmentShader=>new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader,depthTest:false,depthWrite:false})
   this.lighting=shader(lighting);this.compose=shader(compose)
 }
 resize(){
   const w=this.world,q=w.quality
   this.reset()
   if(q===0){
     this.hdr?.dispose();this.hdr=null;this.lastQ=q;this.atmo.setSize(1,1);return
   }
   const width=w.bufferWidth||1,height=w.bufferHeight||1
   if(!this.hdr||this.lastQ!==q){
     this.hdr?.dispose()
     const type=w.floatColor?T.HalfFloatType:T.UnsignedByteType
     const samples=q===2?4:2
     this.hdr=new T.WebGLRenderTarget(width,height,{type,depthBuffer:true,
       depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType),
       colorSpace:T.LinearSRGBColorSpace,samples:Math.min(w.renderer.capabilities.maxSamples,samples)})
     this.hdr.texture.name='Linear scene color'
     this.lastQ=q
   }
   this.hdr.setSize(width,height)
   const f=q===2?.5:.43
   this.atmo.setSize(Math.ceil(width*f),Math.ceil(height*f))
   const u=this.uniforms
   u.sceneDepth.value=this.hdr.depthTexture;u.sceneColor.value=this.hdr.texture
   u.pixel.value.set(1/width,1/height);u.detail.value=q===2?1:0
 }
 reset(){for(const h of this.history)h.ready=false}
 render(dt,rear,index=0){
   const w=this.world,{renderer:r,scene}=w,cam=w.cameras[index]
   const h=this.history[index],u=this.uniforms
   if(w.quality===0||w.split&&w.quality===1&&w.scale<.73){
     h.ready=false;r.setRenderTarget(null);r.render(scene,cam);return
   }
   u.invProjection.value=cam.projectionMatrixInverse;u.camWorld.value=cam.matrixWorld
   u.previousVP.value=h.vp;u.carsLast.value=h.cars;u.vehicleBounds.value=h.bounds
   try{
    r.setRenderTarget(this.hdr);r.render(scene,cam)
    u.sunShadow.value=w.light.shadow.map?.texture||null
    u.time.value=w.t
    const game=w.mode==='game'
    const viewer=game?w.follow[index]:null
    u.night.value=w.darkness;u.studio.value=!game
    u.death.value=game?(w.rigs[index]?.dead||0):0
    u.rush.value=game?Math.min(1,(w.rigs[index]?.rush||0)+(viewer.boost?.29:0)):0
    u.rain.value=game&&w.weather===1
    if(w.pursuit){
      u.chaseGlow.value.copy(w.pursuit.edge)
      u.monitor.value.copy(w.pursuit.monitor)
    }else{
      u.chaseGlow.value.setScalar(0)
      u.monitor.value.setScalar(0)
    }
    u.rearFeed.value=w.pursuit?.feed?.texture||null
    u.warmth.value=game&&!w.weather?([.48,.9,.13,.21,.13,.83,.62,.18,.51,.28,.05,.79,.22,.21,.92][w.map]??.36)*(1-w.darkness):0
    u.dustTint.value.copy(w.light.color).multiplyScalar((1-w.darkness)*(w.map===7?1.48:1))
    u.lightDir.value=w.direction||sun
    u.aoOn.value=!!w.ao;u.shafts.value=!!(game&&!w.weather&&w.darkness<.95&&w.shafts&&u.sunShadow.value);u.doGrade.value=!!w.grade
    const valid=h.ready&&h.lastRear===rear&&w.camStyle===h.lastView&&dt>0&&dt<.085
    u.shutter.value=(game&&valid&&w.motion)?Math.min(1.13,.009/dt)*(viewer.boost?1.38:1):0
    const units=game?w.b.units:[]
    u.count.value=Math.min(units.length,12)
    for(let i=0;i<u.count.value;i++){
      const v=units[i]
      if(v.hp)pose(v,u.carsNow.value[i])
      else u.carsNow.value[i].set(1e4,1e4,0,1)
      const bounds=h.bounds[i],altitude=v.y||0
      const reset=!valid||w.b.wave!==h.wave||Math.hypot(u.carsLast.value[i].x-v.x,u.carsLast.value[i].y-v.z)>10
      bounds.set(altitude,reset?altitude:bounds.x,v.spec?.bike?.76:1.31,v.spec?.bike?1.58:2.69)
      if(reset)u.carsLast.value[i].copy(u.carsNow.value[i])
    }
    this.mesh.material=this.lighting;r.setRenderTarget(this.atmo);r.render(this.mesh,this.camera)
    this.mesh.material=this.compose;r.setRenderTarget(null);r.render(this.mesh,this.camera)
    u.previousVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    for(let i=0;i<u.count.value;i++)u.carsLast.value[i].copy(u.carsNow.value[i])
    h.ready=true;h.lastRear=rear;h.lastView=w.camStyle;h.wave=w.b?.wave
   }finally{r.setRenderTarget(null)}
 }
}
