import * as T from 'three'
import {skyPhoto} from './sceneryTextures.js'

export const sun = new T.Vector3(-62,32,-160).normalize()
const directions=[sun,[-103,57,-160],[78,80,-172],[-78,88,-156],[-113,87,-103],[37,24,-166],
 [-86,45,-160],[85,114,-142],[-38,52,-168],
 [63,43,-156],[-96,74,-172],[47,34,-149],[-82,83,-154],[54,89,-162],[-57,35,-173]]
 .map(d=>d.isVector3?d:new T.Vector3(...d).normalize())
const moons=[-.17,.35,-.32,.08,.23,-.27,.15,-.13,.29,.21,-.18,.24,-.32,.12,-.14]
 .map((x,i)=>new T.Vector3(x,.193+.029*(i%3),-1).normalize())
export const sunlightFor=(map,night=false)=>night?(moons[map]||moons[0]):(directions[map]||sun)

// Fog, the visible horizon, and the light seen in reflective materials share a palette.
export function atmosphere(weather=0,map=0,night=false){
 const clear=[
  [0xe8c5a9,.00308,0xffddb8,4.03,0xb7d6fa,0xb8a797,1.05,.94],
  [0xe5bd99,.00367,0xffe2bf,4.13,0xc2d9fc,0xd9a076,1.02,.92],
  [0xdadce0,.00347,0xfff0da,3.94,0xaccff5,0xc5cfe3,1.14,.91],
  [0xbdccdc,.00383,0xffe6bd,4.27,0xd7e9ff,0xb7afbe,1.26,.94],
  [0xb2d9e3,.00265,0xfff2d5,4.46,0xc9eafa,0xb6b29a,1.09,.94],
  [0xd79268,.00337,0xffbe87,3.38,0xc6ceff,0xa79196,1.12,1.02],
  [0xd5a282,.00436,0xffca8b,4.11,0xc1dbfa,0xb29c8c,1.13,.92],
  [0xc1d2c4,.00492,0xffedae,4.34,0xcfe8ff,0x96968b,1.32,.92],
  [0xe8c69e,.00256,0xffe4bd,4.21,0xcfe5fd,0xe6d4bb,1.21,.98],
  [0xd2b7ce,.00321,0xffd9c0,3.8,0xc7d6ff,0xa28790,1.27,.95],
  [0xb8d6ed,.00274,0xfffaff,3.15,0xcce5ff,0xdbe5fa,1.14,.86],
  [0xe1ad78,.00402,0xffd69a,4.28,0xc6d8ff,0xf5bd82,1.12,1],
  [0xa7dce3,.00303,0xffefd0,4.23,0xb6edff,0xa7bd96,1.17,.98],
  [0xbecddc,.00254,0xffe0b3,4.26,0xbddafd,0xbcaa97,1.23,1.02],
  [0xbd6b53,.00565,0xffb079,3.14,0xdbb8b8,0xc17769,1.21,1.14]
 ]
 const twilight=[0x354563,0x3e4766,0x3b526e,0x273652,0x26485a,0x434864,0x594455,0x28464e,0x384766,
   0x484063,0x304c6c,0x474355,0x26475b,0x2d3b59,0x703642]
 const palette=night?[
  [twilight[map]??0x34476b,map===13?.0031:map===14?.0058:.00386,0x9ac4ff,1.48,0x95bafa,map===14?0xcb593b:0x836378,.95,1.49],
  [map===13?0x293c63:0x293d5a,.0067,0x99beff,1.09,0x9abff4,0x835b79,.94,1.42],
  [0x475a71,.0137,0xabc7ef,.86,0xabc8f1,0x846689,.99,1.26],
  [0x3c4963,.009,0xa8c6ff,1.13,0xa3bde4,0x8789a5,.84,1.26]
 ]:[
  clear[map]||clear[0],
  [0x788b9e,.0078,0xc0d9fa,1.26,0xcfe7ff,0x8996a9,1.51,.85],
  [0xbac2be,.0162,0xf5ebce,.99,0xe5edf5,0xa9a59b,1.71,.72],
  [0xc1cfde,.011,0xe2ecff,1.64,0xd2e5ff,0xc1cee4,1.57,.79]
 ]
 const [fog,density,key,power,sky,ground,fill,env]=palette[weather]||clear[0]
 return {fog,density,key,power,sky,ground,fill,env}
}

// Cloud density, incident light and the ground hemisphere are evaluated once
// into an HDR equirectangular field shared by the sky and prefiltered probe.
const panorama=`
 uniform vec3 sunlight;
 uniform vec3 horizon;
 uniform sampler2D randomField;
 uniform sampler2D cloudPhoto;
 uniform bool usePhoto;
 uniform bool night;
 uniform bool cycling;
 uniform int climate;
 uniform int region;
 varying vec2 coord;
 float valueNoise(vec2 p){
   vec2 i=floor(p),f=fract(p);
   return textureLod(randomField,(i+.5+f*f*(3.-2.*f))*.00390625,0.).r;
 }
 float cloudNoise(vec2 p){
   float f=0.,amp=.526;
   for(int j=0;j<6;j++){
     f+=amp*valueNoise(p);amp*=.485;
     p=mat2(1.63,1.27,-1.27,1.63)*p+vec2(19.2,46.6);
   }
   return f;
 }
 float relief(vec2 p){
   return .55*valueNoise(p)+.27*valueNoise(p*2.08)+.18*valueNoise(p*4.29);
 }
 vec3 ground(vec3 ray){
   vec2 angle=ray.xz;
   vec2 p=angle/max(.1,-ray.y)*7.;
   float n=relief(p);
   vec3 base=region==1?vec3(.39,.177,.068):region==2?vec3(.23,.268,.286):vec3(.139,.134,.138);
   if(region==3)base=vec3(.109,.13,.166);
   if(region==4)base=mix(vec3(.026,.15,.19),vec3(.153,.137,.109),smoothstep(.0,.45,-ray.y));
   if(region==5)base=vec3(.205,.111,.075);
   if(region==6)base=vec3(.18,.12,.099);
   if(region==7)base=vec3(.071,.098,.064);
   if(region==8)base=vec3(.299,.235,.176);
   if(region==9)base=vec3(.15,.128,.16);
   if(region==10)base=vec3(.46,.606,.679);
   if(region==11)base=vec3(.42,.224,.103);
   if(region==12)base=vec3(.067,.171,.128);
   if(region==14)base=vec3(.208,.066,.049);
   if(climate==1)base*=vec3(.46,.51,.61);
   if(climate==3)base=mix(base,vec3(.69,.75,.84),.68);
   if(night)base*=vec3(.102,.176,.288);
   vec3 floorLight=base*(.7+n*.74);
   // Broken silhouettes are especially visible in polished bodywork.
   float ridge=relief(angle*12.)*.165-.103;
   if(region==0||region==6||region==3||region==13){
    float block=valueNoise(floor(angle*16.));
    ridge=block*.11-.065;
    float windows=step(.73,fract(ray.y*84.))*step(.48,fract((ray.x+ray.z)*96.));
    floorLight+=vec3(.52,.36,.19)*windows*step(.61,block)*(night?.93:.44);
   }
   return mix(floorLight*.43,floorLight,smoothstep(ridge-.18,ridge,-ray.y));
 }
 void main(){
   vec2 angle=(coord-.5)*vec2(6.28318530718,3.14159265359);
   vec3 ray=vec3(cos(angle.x)*cos(angle.y),sin(angle.y),sin(angle.x)*cos(angle.y));
   float h=ray.y;
   if(h<-.02){gl_FragColor=vec4(ground(ray),1.);return;}
   float mu=cycling?0.:max(0.,dot(ray,sunlight));
   float sunGap=cycling?2.:length(ray-sunlight);
   h=max(h,0.);
   bool clearDay=climate==0;
   bool storm=climate==1;
   bool haze=climate==2;
   vec3 sky;
   vec3 darkCloud;
   vec3 brightCloud;
   // Perspective projection onto separate high and middle cloud decks.
   vec2 p=ray.xz/(h+.063)*vec2(1.38,1.94)+vec2(36.8,-13.6);
   if(region==1)p+=vec2(-4.2,2.1);
   if(region==2)p+=vec2(7.7,-8.5);
   if(region>=6)p+=vec2(12.,3.4)*float(region-4);
   vec2 shift=vec2(relief(p*.7),relief(p.yx*.9+13.));
   p+=shift*.83;
   float mass=cloudNoise(p);
   float erosion=cloudNoise(p*3.1+mass*1.6);
   float density=mass*.76+erosion*.24;
   vec2 upwind=normalize(sunlight.xz);
   float shadow=relief(p+upwind*.28);
   float edgeLight=clamp(.51+(mass-shadow)*2.5+(erosion-.5)*1.1,0.,1.);

   if(clearDay){
     sky=mix(vec3(.104,.411,.734),vec3(.011,.082,.237),smoothstep(.085,.83,h));
     if(region==4)sky=mix(vec3(.086,.524,.762),vec3(.012,.106,.315),smoothstep(.042,.85,h));
     if(region==5)sky=mix(vec3(.61,.183,.081),vec3(.064,.063,.149),smoothstep(.02,.71,h));
     if(region==6)sky=mix(vec3(.712,.33,.173),vec3(.087,.12,.201),smoothstep(.03,.61,h));
     if(region==7)sky=mix(vec3(.265,.536,.77),vec3(.05,.178,.316),smoothstep(.05,.79,h));
     if(region==8)sky=mix(vec3(.113,.536,.795),vec3(.017,.095,.228),smoothstep(.022,.73,h));
     if(region==9)sky=mix(vec3(.69,.396,.527),vec3(.124,.15,.336),smoothstep(.023,.66,h));
     if(region==10)sky=mix(vec3(.372,.673,.852),vec3(.024,.135,.269),smoothstep(.03,.81,h));
     if(region==11)sky=mix(vec3(.823,.358,.119),vec3(.095,.224,.426),smoothstep(.02,.47,h));
     if(region==12)sky=mix(vec3(.123,.613,.792),vec3(.019,.192,.301),smoothstep(.03,.76,h));
     if(region==14)sky=mix(vec3(.514,.124,.066),vec3(.065,.059,.085),smoothstep(.066,.61,h));
     sky+=vec3(.162,.185,.163)*exp(-h*7.);
     sky+=(vec3(.47,.278,.153)*pow(mu,14.)+vec3(1.16,.55,.187)*pow(mu,103.))*(region==4?.31:.81);
     // Delicate, high wind-sheared ice cloud above the larger banks.
     vec2 streak=ray.xz/(h+.08)*vec2(1.65,7.4)+shift*.63;
     float vein=smoothstep(.55,.78,cloudNoise(streak));
     sky+=vec3(.38,.34,.31)*vein*smoothstep(.14,.46,h);
     darkCloud=region==5?vec3(.134,.078,.152):vec3(.21,.247,.317);
     brightCloud=region==5?vec3(1.32,.56,.241):vec3(1.08,1.012,.979);
   }else if(storm){
     sky=mix(vec3(.265,.356,.442),vec3(.044,.109,.195),smoothstep(.025,.80,h));
     darkCloud=vec3(.026,.043,.073);
     brightCloud=vec3(.297,.382,.482);
   }else if(haze){
     sky=mix(vec3(.64,.638,.556),vec3(.245,.336,.389),smoothstep(.035,.76,h));
     darkCloud=vec3(.30,.345,.35);
     brightCloud=vec3(.76,.741,.674);
   }else{
     sky=mix(vec3(.75,.816,.87),vec3(.218,.336,.5),smoothstep(.035,.82,h));
     darkCloud=vec3(.219,.265,.359);
     brightCloud=vec3(.781,.861,.946);
   }
   float threshold=clearDay?(region==14?.393:.513):storm?.326:.403;
   float coverage=smoothstep(threshold-.045,threshold+.097,density);
   float rim=1.-smoothstep(threshold-.035,threshold+.099,density);
   float lit=clamp(edgeLight*.64+rim*.59+.07-(density-.52)*.95,0.,1.);
   vec3 cloud=mix(darkCloud,brightCloud,lit);
   if(clearDay){
     cloud+=vec3(1.89,.94,.33)*pow(mu,5.)*(.31+rim*.89);
     cloud+=vec3(.274,.166,.081)*smoothstep(.52,.82,erosion)*edgeLight;
     coverage*=smoothstep(.025,.14,h)*(1.-.91*exp(-sunGap*6.));
   }else{
     cloud+=vec3(.12,.116,.106)*pow(mu,8.)*(.5+rim);
   }
   sky=mix(sky,cloud,coverage);
   if(usePhoto){
     // Keep the horizon anchored, rotating the equirectangular cloud bank
     // into the key-light azimuth. Reconstruct the camera response in linear RGB.
     float photoX=fract(coord.x+.1001-atan(sunlight.z,sunlight.x)*.15915494309);
     float photoY=.5+max(0.,coord.y-.5);
     vec3 mapped=textureLod(cloudPhoto,vec2(photoX,photoY),0.).rgb;
     vec3 source=mapped/max(vec3(.085),1.-mapped);
     source=min(source,vec3(2.4));
     float white=dot(mapped,vec3(.2126,.7152,.0722));
     float clouds=smoothstep(.22,.58,white+mapped.r*.17-mapped.b*.17);
     float litEdge=smoothstep(.46,.79,white);
     vec3 photograph=source;
     if(clearDay){
       float dusk=region==14?1.:region==11?.55:region==5?1.:region==6?.664:region==0?.33:region==1?.2:0.;
       if(cycling)dusk*=.3;
       vec3 skyColor=mix(vec3(.39,.634,.93),vec3(.53,.27,.39),dusk);
       if(region==4)skyColor=vec3(.36,.85,1.04);
       if(region==8)skyColor=vec3(.45,.727,1.035);
       if(region==9)skyColor=vec3(.59,.51,.937);
       if(region==10)skyColor=vec3(.474,.75,1.12);
       if(region==12)skyColor=vec3(.298,.873,1.07);
       if(region==14)skyColor=vec3(.42,.238,.215);
       vec3 cloudColor=mix(vec3(1.,.987,.948),vec3(1.17,.48,.225),dusk);
       if(region==9)cloudColor=vec3(1.11,.79,1.032);
       if(region==14)cloudColor=vec3(.711,.339,.251);
       photograph*=mix(skyColor,cloudColor,clouds);
       photograph=photograph*(.62+.31*clouds)+vec3(.013,.029,.064);
       photograph+=vec3(.41,.226,.103)*pow(mu,15.)*(.54+.7*litEdge);
       photograph+=vec3(.7,.44,.187)*pow(mu,110.);
       sky=mix(sky,photograph,mix(.92,.74,dusk));
       coverage=mix(coverage,clouds,.81);
     }else{
       photograph=mix(darkCloud,brightCloud,smoothstep(.18,.67,white));
       sky=mix(sky,photograph,storm?.48:.35);
     }
   }
   if(night){
     float depth=exp(-h*4.),local=smoothstep(.28,.66,relief(ray.xz*4.));
     vec3 glow=mix(vec3(.038,.081,.133),vec3(.086,.055,.11),local);
     if(region==3)glow=mix(vec3(.014,.135,.252),vec3(.29,.025,.104),local);
     if(region==6)glow=mix(vec3(.193,.048,.019),vec3(.082,.047,.061),local);
     if(region==4||region==7)glow=mix(vec3(.006,.078,.112),vec3(.026,.069,.095),local);
     if(region==9)glow=mix(vec3(.115,.029,.153),vec3(.022,.09,.148),local);
     if(region==13)glow=mix(vec3(.055,.107,.194),vec3(.265,.091,.044),local);
     if(region==14)glow=mix(vec3(.354,.045,.009),vec3(.136,.032,.054),local);
     sky=mix(vec3(.0018,.0056,.019),horizon*.54,depth);
     sky+=glow*depth*(.21+.83*coverage)*(.34+lit*.78);
     sky+=vec3(.047,.088,.161)*pow(mu,16.)*(1.-coverage*.73);
     sky+=vec3(.027,.045,.086)*lit*coverage*(.29+.48*mu);
     if(region==13||region==3){
       // Reflected urban light reaches the lower cloud banks in patches.
       float district=.5+.5*sin(dot(ray.xz,vec2(17.,8.3))+.74*relief(ray.xz*6.));
       vec3 cityGlow=mix(vec3(.021,.161,.287),vec3(.225,.038,.112),district);
       sky+=cityGlow*exp(-h*4.44)*(.3+.81*coverage)*(.46+.54*lit);
     }
     if(clearDay){
       // Sparse star fields and a dust lane remain fixed in celestial space.
       float galaxy=exp(-8.*abs(dot(ray,normalize(vec3(.61,.69,.43)))));
       float stars=textureLod(randomField,coord*vec2(8.,4.)+.00034,0.).r;
       float clear=(1.-coverage)*smoothstep(.092,.34,h);
       sky+=vec3(.68,.81,1.)*smoothstep(.957-.036*galaxy,.996,stars)*clear;
       sky+=vec3(.017,.021,.047)*galaxy*relief(ray.xy*46.)*clear;
       // Geometric limb and surface albedo evoke a moon with a shadowed edge.
       float terrain=relief(ray.xz*426.);
       float disc=1.-smoothstep(.021,.0245,sunGap);
       float limb=sqrt(max(0.,1.-pow(sunGap/.024,2.)));
       float illumination=clamp(.19+.86*limb+(sunlight.x-ray.x)*9.,.1,1.);
       float moon=disc*illumination*(.72+terrain*1.24);
       sky+=vec3(.776,.887,1.)*(moon+.42*exp(-sunGap*37.))*(1.-coverage*.83);
     }
     if(ray.y<0.)sky=mix(ground(ray),horizon,smoothstep(-.02,0.,ray.y));
     else sky=mix(horizon,sky,smoothstep(0.,haze?.45:.125,h));
     gl_FragColor=vec4(sky,1.);
     return;
   }
   float fade=clearDay?.159:storm?.212:haze?.5:.355;
   sky=mix(horizon,sky,smoothstep(.0,fade,h));
   if(clearDay){
     float disc=1.-smoothstep(.009,.013,sunGap);
     sky+=(vec3(4.05,1.69,.294)*exp(-sunGap*27.)+vec3(54.,35.,12.)*disc)*(1.-coverage*.73);
     sky+=vec3(.218,.123,.039)*pow(mu,6.)*exp(-h*10.);
   }else{
     sky+=vec3(.97,.933,.854)*exp(-sunGap*(haze?10.:6.))*(storm?.083:haze?.325:.216);
   }
   if(ray.y<0.) sky=mix(ground(ray),horizon,smoothstep(-.02,0.,ray.y));
   gl_FragColor=vec4(sky,1.);
 }`

const skyView=`
 varying vec3 vRay;
 uniform sampler2D radiance;
 uniform sampler2D nightRadiance;
 uniform bool cycling;
 uniform vec3 moonlight;
 uniform vec3 horizon;
 uniform vec3 twilightTint;
 uniform float darkness;
 uniform float twilight;
 uniform float time;
 uniform float flash;
 uniform float boltAngle;
 uniform vec3 sunlight;
 uniform int climate;
 uniform bool night;
 float hash(float f){return fract(sin(f)*4628.283);}
 float kink(float x){
   return mix(hash(floor(x)),hash(floor(x)+1.),fract(x))-.5;
 }
 void main(){
   vec3 d=normalize(vRay);
   // Small cloud drift, pinned around the sun and the horizon.
   float mask=smoothstep(.024,.45,d.y)*smoothstep(.07,.38,length(d-sunlight));
   float drift=night?0.:time*.0012*(climate==1?2.45:1.);
   vec3 q=normalize(d+vec3(-1.,0.,.28)*sin(drift)*.15*mask);
   vec2 uv=vec2(atan(q.z,q.x)*.15915494309+.5,asin(clamp(q.y,.0015,1.))*.31830988618+.5);
   vec3 light=textureLod(radiance,uv,0.).rgb;
   if(cycling){
     vec2 stars=vec2(atan(d.z,d.x)*.15915494309+.5,asin(clamp(d.y,.0015,1.))*.31830988618+.5);
     vec3 afterDark=textureLod(nightRadiance,stars,0.).rgb;
     float sunDot=max(0.,dot(d,sunlight));
     float sunGap=length(d-sunlight);
     float moonGap=length(d-moonlight);
     float h=max(.0,d.y);
     float horizonFalloff=exp(-h*2.9);
     float dust=twilight*(.13+.87*horizonFalloff);
     float transmission=climate==0?1.:climate==2?.235:.077;
     float openCloud=1.-.44*smoothstep(.57,1.3,light.r);
     vec3 core=mix(vec3(1.,.876,.675),twilightTint,twilight);
     // Indirect light shifts through rose, warm orange and royal blue as
     // the key passes below the horizon. Day and night clouds are separate.
     light*=mix(vec3(1.),twilightTint*vec3(1.05,.853,.81),dust);
     light=mix(light,afterDark,darkness);
     light+=twilightTint*dust*(.13+.82*pow(sunDot,10.))*(.36+.64*transmission);
     light+=core*pow(sunDot,26.)*(.44+1.24*pow(sunDot,86.))*openCloud*transmission;
     light+=core*exp(-sunGap*24.)*2.36*transmission;
     light=mix(horizon,light,smoothstep(.002,climate==2?.38:.139,h));
     float solarDisk=1.-smoothstep(.012,.016,sunGap);
     float lunarDisk=1.-smoothstep(.019,.024,moonGap);
     float above=smoothstep(.002,.055,h);
     if(climate==0)light+=core*(36.*solarDisk*openCloud)*above;
     vec3 polar=vec3(.69,.831,1.);
     light+=polar*exp(-moonGap*12.)*.132*transmission*darkness;
     if(climate==0){
       float limb=sqrt(max(0.,1.-moonGap*moonGap*1820.));
       float maria=.83+.17*hash(floor(d.x*310.)*97.+floor(d.y*310.));
       light+=polar*(lunarDisk*(.57+limb*.82)*maria+.38*exp(-moonGap*42.))*above;
     }
   }
   if(flash>.001){
     vec2 axis=vec2(sin(boltAngle),-cos(boltAngle));
     float align=max(0.,dot(d.xz,axis));
     float h=d.y;
     float x=dot(d.xz,vec2(-axis.y,axis.x));
     float halo=pow(align,6.)*exp(-abs(h-.26)*2.);
     float spark=0.;
     if(align>.82&&h<.38&&h>.02){
       float n=boltAngle*71.;
       float path=x+.128*h+.065*kink(n+h*19.)+.019*kink(n+h*92.)+.006*kink(n+h*281.);
       spark=(exp(-abs(path)*620.)+.21*exp(-abs(path)*90.))*smoothstep(.02,.08,h)*(1.-smoothstep(.216,.38,h));
     }
     light+=vec3(.62,.764,1.)*flash*(halo*.32+spark*1.32);
   }
   gl_FragColor=vec4(light,1.);
   #include <colorspace_fragment>
 }`

function noiseTexture(){
 let state=1631
 const a=new Uint8Array(256*256)
 for(let i=0;i<a.length;i++)a[i]=(state=state*16807%2147483647)/2147483647*256
 const tex=new T.DataTexture(a,256,256,T.RedFormat)
 tex.magFilter=tex.minFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.needsUpdate=true
 return tex
}

function bakeSky(renderer,floatColor,weather,map,probe,night,quality,cycling){
 const direction=sunlightFor(map,night)
 const n=floatColor&&quality!==0&&!(cycling&&night)?2048:1024
 const rt=new T.WebGLRenderTarget(n,n/2,{
   type:floatColor?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false,
   minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true,
   wrapS:T.RepeatWrapping,colorSpace:T.LinearSRGBColorSpace
 })
 rt.texture.name='Sky radiance'
 const noise=noiseTexture()
 const photo=skyPhoto()
 const image=photo&&!night?new T.CanvasTexture(photo):null
 if(image){
   image.colorSpace=T.SRGBColorSpace;image.wrapS=T.RepeatWrapping
   image.generateMipmaps=false;image.minFilter=T.LinearFilter
 }
 const params=atmosphere(weather,map,night)
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms:{sunlight:{value:direction},horizon:{value:new T.Color(params.fog)},
    randomField:{value:noise},cloudPhoto:{value:image},usePhoto:{value:!!image},climate:{value:weather},region:{value:map},night:{value:night},cycling:{value:cycling}},
   vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:panorama,depthWrite:false,depthTest:false
 }))
 mesh.frustumCulled=false
 const previous=renderer.getRenderTarget()
 const previousScissor=renderer.getScissorTest()
 renderer.setScissorTest(false)
 renderer.setRenderTarget(rt)
 renderer.render(mesh,new T.OrthographicCamera(-1,1,1,-1,0,1))
 renderer.setRenderTarget(previous)
 mesh.geometry.dispose();mesh.material.dispose();noise.dispose();image?.dispose()
 rt.texture.mapping=T.EquirectangularReflectionMapping
 let prefilter=null
 if(floatColor&&probe){
   // The smaller prefilter source keeps the cube UV atlas affordable.
   const pmrem=new T.PMREMGenerator(renderer)
   const side=cycling?512:n/2
   const reduced=new T.WebGLRenderTarget(side,side/2,{type:T.HalfFloatType,depthBuffer:false})
   const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:rt.texture,depthTest:false}))
   renderer.setRenderTarget(reduced)
   renderer.render(quad,new T.OrthographicCamera(-1,1,1,-1,-1,1))
   renderer.setRenderTarget(previous)
   reduced.texture.mapping=T.EquirectangularReflectionMapping
   prefilter=pmrem.fromEquirectangular(reduced.texture)
   reduced.dispose();quad.geometry.dispose();quad.material.dispose();pmrem.dispose()
 }
 renderer.setScissorTest(previousScissor)
 return {rt,prefilter,params}
}

// Convolution is linear. Precompute both hemispheres once and interpolate the
// matching roughness levels every few frames instead of recapturing a cubemap.
function skyProbe(renderer,a,b){
 const buffer=a.clone()
 buffer.texture.mapping=T.CubeUVReflectionMapping
 buffer.texture.name='Interpolated atmospheric lighting'
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={day:{value:a.texture},night:{value:b.texture},
   level:{value:0},tint:{value:new T.Color()}}
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   uniforms,depthTest:false,depthWrite:false,
   vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`varying vec2 coord;uniform sampler2D day,night;
     uniform float level;uniform vec3 tint;
     void main(){gl_FragColor=vec4(mix(texture2D(day,coord).rgb*tint,texture2D(night,coord).rgb,level),1.);}`
 }))
 quad.frustumCulled=false
 let last=-1,previousTint=-1
 return {
   texture:buffer.texture,
   update(state){
     const {darkness,twilight,twilightColor}=state
     if(Math.abs(darkness-last)<.012&&Math.abs(twilight-previousTint)<.023)return
     last=darkness;previousTint=twilight
     uniforms.level.value=darkness
     uniforms.tint.value.setScalar(1).lerp(twilightColor,.69*twilight)
     const target=renderer.getRenderTarget()
     try{renderer.setRenderTarget(buffer);renderer.render(quad,camera)}
     finally{renderer.setRenderTarget(target)}
   },
   dispose(){buffer.dispose();quad.geometry.dispose();quad.material.dispose()}
 }
}

export function createSky(renderer,scene,floatColor,weather=0,map=0,probe=true,night=false,quality=1,cycling=false){
 const direction=sunlightFor(map,night)
 const {rt,prefilter,params}=bakeSky(renderer,floatColor,weather,map,probe,night,quality,cycling)
 const dark=cycling?bakeSky(renderer,floatColor,weather,map,probe,true,quality,true):null
 const blend=dark?.prefilter&&prefilter?skyProbe(renderer,prefilter,dark.prefilter):null
 const env=blend?.texture||prefilter?.texture||null
 scene.environment=env
 scene.environmentIntensity=params.env
 const dome=new T.Mesh(new T.SphereGeometry(425,40,28),new T.ShaderMaterial({
   uniforms:{radiance:{value:rt.texture},time:{value:0},flash:{value:0},boltAngle:{value:0},sunlight:{value:direction},climate:{value:weather},night:{value:night},
     nightRadiance:{value:dark?.rt.texture||rt.texture},cycling:{value:cycling},moonlight:{value:moons[0]},
     horizon:{value:new T.Color(params.fog)},twilightTint:{value:new T.Color()},darkness:{value:0},twilight:{value:0}},
   vertexShader:'varying vec3 vRay;void main(){vRay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}',
   fragmentShader:skyView,
   side:T.BackSide,depthWrite:false
 }))
 dome.name='Atmospheric sky'
 // Shade only untouched depth pixels, before transparent smoke and weather.
 dome.renderOrder=500;dome.frustumCulled=false;scene.add(dome)
 scene.userData.activeSky=dome
 if(cycling)dome.userData.setCycle=state=>{
   const u=dome.material.uniforms
   u.sunlight.value=state.sun;u.moonlight.value=state.moon
   u.twilightTint.value=state.twilightColor;u.horizon.value=scene.fog.color
   u.darkness.value=state.darkness;u.twilight.value=state.twilight
   blend?.update(state)
 }
 let disposed=false
 dome.userData.disposeEnv=()=>{
   if(disposed)return
   disposed=true
   if(scene.environment===env)scene.environment=null
   if(scene.userData.activeSky===dome)delete scene.userData.activeSky
   blend?.dispose();dark?.prefilter?.dispose();dark?.rt.dispose()
   prefilter?.dispose();rt.dispose()
 }
 return dome
}
