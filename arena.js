import * as T from 'three';
import {bakeRoad,buildVenue,weathered} from './venues.js';
import {lightingGrid,canyonNight} from './frontiers.js';
import {dynamicStage} from './stage.js';
import {streetSurface} from './metro.js';
import {roadBase,roadNormal,roadRough,rockBase} from './sceneryTextures.js';

// Cinder Pass. Local random stream keeps the collision layout stable between races.
export function buildArena(scene,{map=0,weather=0,track=null,night:nightMode=0,mode=0,cycle=nightMode===2}={}) {
  const night=cycle||!!nightMode;
  const limit=map===13&&!track?300:100;
  const ramps=[],breakables=[],time={value:0};
  let state = 55127;
  const rand = () => (state = Math.imul(1664525,state)+1013904223 >>> 0) / 4294967296;
  const {sin,cos,PI,abs,hypot,floor,max,min} = Math, tau=PI*2;
  const between=(a,b)=>a+rand()*(b-a);
  const pick=a=>a[floor(rand()*a.length)];
  const obstacles=[], animations=[];
  function obstacle(x,z,r) { obstacles.push({x,z,r}); }
  const road=track?bakeRoad(track):null;
  const lights=lightingGrid(road,night,limit,cycle);
  const groundSize=road?Math.max(920,Math.ceil(road.limit*2+120)):920;

  // Packed sand, fractal discoloration and tar repairs. Sampling at several
  // world scales breaks up tile repetition and preserves fine detail near tires.
  const n=512, rgba=new Uint8Array(n*n*4), noise=new Float32Array(n*n);
  for(let i=0;i<noise.length;i++) noise[i]=rand();
  function layer(x,y,s){
    const ix=floor(x/s)*s, iy=floor(y/s)*s, dx=(x-ix)/s, dy=(y-iy)/s;
    const x2=(ix+s)%n, y2=(iy+s)%n;
    return (noise[ix+iy*n]*(1-dx)+noise[x2+iy*n]*dx)*(1-dy)+
           (noise[ix+y2*n]*(1-dx)+noise[x2+y2*n]*dx)*dy;
  }
  for(let i=0;i<noise.length;i++){
    const x=i%n, y=floor(i/n), p=i*4;
    rgba[p]=255*(layer(x,y,128)*.32+layer(x,y,64)*.23+layer(x,y,32)*.18+
      layer(x,y,16)*.12+layer(x,y,8)*.08+layer(x,y,4)*.045+noise[i]*.025);
    rgba[p+1]=255*(noise[i]*.6+layer(x,y,2)*.24+layer(x,y,8)*.16);
    rgba[p+2]=255*rand();rgba[p+3]=255;
  }
  // Bake a periodic aggregate height field. All samples, including the
  // finite differences and cavity horizons at tile edges, wrap in both axes.
  // This uses only the existing noise stream, preserving the scenery seed.
  const relief=new Float32Array(n*n),normals=new Uint8Array(n*n*4),surface=new Uint8Array(n*n*4);
  for(let i=0;i<noise.length;i++){
    const p=i*4,grain=rgba[p+1]/255,stone=rgba[p+2]/255,body=rgba[p]/255;
    const chip=max(0,(grain*.68+stone*.32-.6)*2.5);
    relief[i]=body*.4+grain*.29+stone*.09+chip*.19;
  }
  const mask=n-1;
  function tap(x,y){return relief[(x&mask)+n*(y&mask)]}
  function cavity(x,y,h,r){
    return max(0,(tap(x+r,y)+tap(x-r,y)+tap(x,y+r)+tap(x,y-r))*.25-h);
  }
  for(let i=0;i<noise.length;i++){
    const x=i%n,y=floor(i/n),p=i*4,h=relief[i];
    const dx=(tap(x-1,y)-tap(x+1,y))*1.21+(tap(x-3,y)-tap(x+3,y))*.42;
    const dy=(tap(x,y-1)-tap(x,y+1))*1.21+(tap(x,y-3)-tap(x,y+3))*.42;
    const inv=1/Math.sqrt(1+dx*dx+dy*dy);
    normals[p]=127.5*(1+dx*inv);normals[p+1]=127.5*(1+dy*inv);
    normals[p+2]=127.5*(1+inv);normals[p+3]=255;
    const shade=cavity(x,y,h,1)*1.6+cavity(x,y,h,3)*.95+cavity(x,y,h,8)*.7;
    surface[p]=255*max(.4,1-shade);
    surface[p+1]=255*min(.99,.88-h*.41+noise[i]*.091+shade*.23);
    surface[p+2]=255*h;surface[p+3]=255;
  }
  function tile(data,name,worldSize=0){
    const map=new T.DataTexture(data,n,n);map.name=name;
    map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
    map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
    // Plane UVs point towards -Z. Match the albedo's XZ coordinates.
    if(worldSize){map.repeat.set(groundSize/worldSize,-groundSize/worldSize);map.offset.copy(map.repeat).multiplyScalar(-.5)}
    map.anisotropy=4;map.needsUpdate=true;return map;
  }
  const tex=tile(rgba,'Cinder Pass • fractal noise');
  function photograph(image,albedo=false){
    if(!image)return null;
    const m=new T.Texture(image);m.wrapS=m.wrapT=T.RepeatWrapping;
    m.anisotropy=6;
    if(albedo)m.colorSpace=T.SRGBColorSpace;
    m.repeat.set(groundSize/3,-groundSize/3);m.offset.copy(m.repeat).multiplyScalar(-.5);
    m.needsUpdate=true;return m;
  }
  const asphaltPhoto=photograph(roadBase,true),cliffPhoto=photograph(rockBase,true);
  const normalMap=photograph(roadNormal)||tile(normals,'Cinder Pass • aggregate normal',1/.14);
  const packed=tile(surface,'Cinder Pass • cavity, roughness, height',1/.14);
  const earth=new T.MeshStandardMaterial({
    normalMap,normalScale:new T.Vector2(.89,.89),roughnessMap:photograph(roadRough)||packed,
    aoMap:packed,aoMapIntensity:.92,roughness:1,envMapIntensity:map===3?.61:.3
  });
  const urban=map===13&&!track?streetSurface():null;
  earth.userData.extraTextures=[tex,road?.tex,urban,asphaltPhoto,cliffPhoto,lights.texture].filter(Boolean);
  earth.onBeforeCompile=shader=>{
    shader.uniforms.uNoise={value:tex};
    shader.uniforms.uNightScene=lights.darkness;
    shader.uniforms.uLampSpan={value:lights.span};
    shader.uniforms.uStageTime=time;
    shader.uniforms.uGroundLamps={value:lights.texture};
    shader.uniforms.uLightOrigin={value:lights.origin};
    shader.uniforms.uAsphalt={value:asphaltPhoto||tex};
    shader.uniforms.uSurvey={value:asphaltPhoto?1:0};
    shader.uniforms.uLocation={value:map};
    shader.uniforms.uClimate={value:weather};
    shader.uniforms.uRoadField={value:road?.tex||urban||tex};
    shader.uniforms.uTrackBounds={value:road?.bounds||new T.Vector4()};
    shader.uniforms.uTrackSpec={value:new T.Vector2(track?.width/2||0,track?.length||0)};
    shader.vertexShader='varying vec2 worldXZ;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nworldXZ=(modelMatrix*vec4(position,1.)).xz;');
    shader.fragmentShader='varying vec2 worldXZ; uniform sampler2D uNoise, uRoadField, uAsphalt,uGroundLamps; uniform float uLocation, uClimate, uSurvey,uNightScene,uLampSpan,uStageTime; uniform vec4 uTrackBounds; uniform vec2 uTrackSpec,uLightOrigin;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
      vec2 p=worldXZ;
      vec3 fine=texture2D(uNoise,p*.140).rgb;
      vec3 st=texture2D(uNoise,p*.0315).rgb;
      vec3 coarse=texture2D(uNoise,p*.0065).rgb;
      vec2 warp=vec2(st.r,coarse.r)-.5;
      vec3 drift=texture2D(uNoise,p*vec2(.031,.107)+warp*.054).rgb;
      float gravel=(fine.g-.5)*.77+(st.g-.5)*.50+(coarse.g-.5)*.22;
      float dust=st.r*.46+coarse.r*.54;
      vec3 dirt=mix(vec3(.32,.11,.047),vec3(.75,.445,.225),smoothstep(.2,.8,dust));
      dirt*=.67+fine.r*.34+drift.r*.32+gravel+smoothstep(.78,.93,st.b)*.58;
      dirt=mix(dirt,vec3(.55,.305,.126),smoothstep(.66,.93,drift.r)*.30);
      float iceCut=0.;
      float molten=0.;
      if(uLocation<.5||uLocation==3.||uLocation==5.||uLocation==6.||uLocation==13.){
        // Jointed concrete aprons, oil-darkened expansion seams, yard grit.
        vec2 joints=abs(fract((p+warp*.032)/vec2(5.4,8.2))-.5)*vec2(5.4,8.2);
        float score=1.-smoothstep(.008,.045,min(joints.x,joints.y));
        float concreteTone=texture2D(uNoise,floor(p/vec2(5.4,8.2))/512.).b;
        dirt=vec3(.201,.203,.196)*(.44+.68*dust+.24*fine.r+.2*concreteTone+gravel-.34*score);
        dirt*=1.-.41*smoothstep(.61,.78,st.r+.21*gravel);
        if(uLocation==3.)dirt*=mix(vec3(.63,.68,.73),vec3(.29,.32,.38),uNightScene);
        if(uLocation==13.){
          vec2 slab=abs(fract(p*.59)-.5);
          dirt*=.85+.22*concreteTone-.31*smoothstep(.457,.5,max(slab.x,slab.y));
        }
        if(uLocation==6.){
          float ash=smoothstep(.35,.76,drift.r+fine.g*.29);
          dirt*=mix(vec3(.49,.46,.42),vec3(.91,.594,.36),ash);
          dirt+=vec3(.18,.044,.009)*smoothstep(.76,.98,fine.b)*smoothstep(.41,.6,st.r);
        }
        if(uLocation==5.){
          float guide=abs(mod(p.x+16.,32.)-16.);
          float taxi=1.-smoothstep(.078,.135,abs(guide-14.9));
          dirt=mix(dirt,vec3(.72,.42,.033)*(.62+fine.r*.6),taxi*.8);
          dirt*=.93+.26*warp.x;
        }
      }else if(uLocation==4.){
        float landEdge=uTrackSpec.x>0.?p.x+14.+warp.x*1.76:103.8-length(p);
        if(landEdge<0.)discard;
        if(uTrackSpec.x>0.&&p.y>-82.&&p.y<59.&&p.x>11.4&&p.x<45.)discard;
        dirt=mix(dirt,vec3(.093,.131,.044),smoothstep(.25,.68,dust+gravel*.28))*(.71+.38*drift.r);
      }else if(uLocation==7.||uLocation==9.||uLocation==12.){
        float moss=smoothstep(.36,.64,dust+gravel*.34);
        dirt=mix(vec3(.104,.047,.021),vec3(.068,.102,.026),moss)*(.74+drift.r*.4+gravel*.52);
        float needle=texture2D(uNoise,p*vec2(.12,.49)+warp*.51).g;
        dirt+=vec3(.154,.085,.023)*smoothstep(.59,.87,needle)*smoothstep(.32,.54,fine.r);
        if(uLocation==9.)dirt=mix(dirt,vec3(.58,.235,.331),smoothstep(.65,.87,fine.g)*smoothstep(.28,.61,st.r));
        if(uLocation==12.){
          float coast=length(p-uLightOrigin);
          if(coast>(uTrackSpec.x>0.?254.:104.)+warp.y*3.)discard;
          if(uTrackSpec.x>0.&&(p.x< -52.|| (p.x< -18.&&p.y> -63.&&p.y<45.)))discard;
          dirt=mix(dirt,vec3(.43,.285,.119),smoothstep(.32,.69,dust+gravel*.24));
        }
      }else if(uLocation==10.){
        // A sparse network of primary cracks with finer internal breaks.
        vec2 lake=p*.099+warp*.13+(fine.r-.5)*.021;
        float nearest=3.,second=3.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          vec2 offset=vec2(float(i),float(j));
          vec2 seed=texture2D(uNoise,(floor(lake)+offset+.5)/512.).bg;
          vec2 delta=offset+.12+seed*.76-fract(lake);
          float radius2=dot(delta,delta);
          second=min(second,max(nearest,radius2));nearest=min(nearest,radius2);
        }
        float ridge=second-nearest;
        iceCut=(1.-smoothstep(.0008,.01,ridge))*.72+(1.-smoothstep(.01,.048,ridge))*.22;
        float veins=1.-smoothstep(.001,.013,abs(st.r+fine.r*.097-.56));
        dirt=mix(vec3(.041,.153,.239),vec3(.325,.584,.672),smoothstep(.17,.8,dust));
        dirt*=.86+fine.r*.25+gravel*.11;
        dirt+=vec3(.32,.4,.44)*(iceCut+veins*.29);
        dirt=mix(dirt,vec3(.69,.77,.81),smoothstep(.55,.79,drift.r+gravel*.33)*.73);
      }else if(uLocation==11.){
        vec2 dunes=p+14.*warp;
        float comb=cos(dunes.x*9.1+dunes.y*1.72+3.1*drift.r);
        dirt=mix(vec3(.43,.156,.036),vec3(.79,.479,.173),smoothstep(.22,.72,dust));
        dirt*=.88+.23*fine.r+.08*comb+gravel*.21;
      }else if(uLocation==14.){
        float channel=abs(st.r+.041*(fine.r-.5)+.2*(coarse.r-.5)-.50);
        float stream=smoothstep(.34,.63,coarse.r);
        float vein=(1.-smoothstep(.001,.018,channel))*stream;
        float inner=(1.-smoothstep(.001,.005,channel))*stream;
        molten=vein*(.73+.27*sin(uStageTime*1.76+fine.r*12.+p.y*.19));
        dirt=vec3(.054,.044,.043)*(.82+.6*drift.r+.62*gravel);
        dirt*=1.-.56*smoothstep(.5,.71,st.r);
        dirt+=vec3(.36,.044,.002)*molten;
        molten+=inner*.49;
      }else if(uLocation==8.){
        // Salt contracts into irregular polygon plates with darker capillary seams.
        vec2 mineral=p*.29+warp*.37+vec2(fine.r-.5,drift.r-.5)*.069;
        vec2 cell=vec2(1.,1.73205);
        vec2 q0=abs(mod(mineral,cell)-.5*cell);
        vec2 q1=abs(mod(mineral+.5*cell,cell)-.5*cell);
        vec2 q=dot(q0,q0)<dot(q1,q1)?q0:q1;
        float crystal=max(q.x,dot(q,vec2(.5,.866025)));
        float seam=smoothstep(.46,.51,crystal);
        dirt=mix(vec3(.42,.36,.28),vec3(.75,.729,.653),smoothstep(.21,.76,dust));
        dirt*=.93+gravel*.29+st.g*.12-seam*(.12+fine.r*.13);
      }else if(uLocation>1.5){
        dirt=mix(vec3(.053,.081,.036),vec3(.149,.128,.077),smoothstep(.36,.58,dust+gravel*.5))*(.55+drift.r+.76*gravel);
        dirt+=vec3(.19,.168,.135)*smoothstep(.68,.92,st.g);
      }else dirt*=vec3(.75,.89,.97);
      vec2 d=abs(p);
      float ring=abs(length(p)-62.);
      float roadD=min(min(d.x,d.y),ring);
      float along=d.x<d.y ? p.y : p.x;
      if(ring<min(d.x,d.y)) along=atan(p.y,p.x)*62.;
      float other=max(min(d.x,d.y),min(max(d.x,d.y),ring));
      float lane=smoothstep(6.6,7.6,other);
      float halfRoad=uTrackSpec.x;
      if(uLocation==13.&&halfRoad<.1){
        vec2 cityGrid=abs(mod(p+27.,54.)-27.);
        roadD=min(cityGrid.x,cityGrid.y)*.86;
        other=max(cityGrid.x,cityGrid.y);
        along=cityGrid.x<cityGrid.y?p.y:p.x;
        lane=smoothstep(8.15,9.3,other);
      }
      float crossLane=0.;
      if(halfRoad>0.){
        vec2 routeUV=(p-uTrackBounds.xy)*uTrackBounds.zw;
        vec4 field=texture2D(uRoadField,routeUV);
        roadD=dot(field.rg,vec2(256.,1.))*(16./257.);
        roadD=mix(abs(field.g*2.-1.),roadD,smoothstep(.27,.44,roadD));
        // All circuits share a northbound straight through (0,0).
        crossLane=p.x<0.?-roadD:roadD;
        along=dot(field.ba,vec2(256.,1.))*(uTrackSpec.y/257.)-uTrackSpec.y*.5;
        lane=1.;
      }
      float edge=roadD+(st.r-.5)*1.5+(coarse.r-.5)*1.9+(fine.r-.5)*.9+gravel*.5;
      float wear=texture2D(uNoise,vec2(roadD*.067,along*.009)).r;
      vec3 asphalt=vec3(.088,.09,.093)*(.34+dust+gravel*.90+fine.r*.30+wear*.15);
      if(uSurvey>.5){
        // Match the physical scale of the scanned aggregate to the normal map.
        // A second rotated sample only modulates tone, preserving sharp grain.
        vec3 chips=texture2D(uAsphalt,p/3.).rgb;
        vec3 broad=texture2D(uAsphalt,mat2(.8,-.6,.6,.8)*p/18.3+warp*.18).rgb;
        float grit=dot(chips,vec3(.23,.66,.11));
        float oxidized=clamp(.65+dot(broad,vec3(.8,1.3,.51)),.7,1.28);
        vec3 survey=mix(vec3(grit),chips,.47)*oxidized;
        asphalt=asphalt*.42+clamp(survey,vec3(.007),vec3(.31))*.56;
        dirt*=.79+min(.52,1.51*grit);
      }
      float tar=1.-smoothstep(.019,.069,abs(fract(along*.026+drift.r*.004)-.5)*38.);
      asphalt*=1.-tar*.28;
      float lines=abs(abs(roadD-3.20)-.86);
      float tireTrack=(1.-smoothstep(.09,.64,lines))*lane;
      asphalt*=1.-.24*tireTrack;
      float crack=abs(st.r+fine.r*.127+fine.b*.011+drift.r*.06-.566);
      float fissure=(1.-smoothstep(.001,.008,crack))*smoothstep(.35,.55,coarse.r);
      asphalt*=1.-.54*fissure;
      vec2 track=p-vec2(4.,15.);
      float skids=abs(abs(length(track)-12.3)-.87);
      asphalt*=1.-.58*(1.-smoothstep(.08,.19,skids))*smoothstep(.15,.43,st.r);
      float scuff=smoothstep(.23,.52,fine.r+.48*gravel+.15*(st.b-.5));
      float aa=max(.012,fwidth(roadD)*.65);
      float yellow=(1.-smoothstep(.085-aa,.085+aa,abs(roadD-.21)))*lane;
      float white=(1.-smoothstep(.097-aa,.097+aa,abs(roadD-5.8)))*lane;
      white=max(white,(1.-smoothstep(.07-aa,.07+aa,abs(roadD-3.1)))*lane*step(4.,mod(along,7.)));
      float rumble=0.,drain=0.;
      if(uLocation==13.&&halfRoad<.1){
        vec3 detail=texture2D(uRoadField,p/54.+.5).rgb;
        float side=roadD/.86;
        float gutter=smoothstep(7.11,7.21,side);
        float bead=smoothstep(7.49,7.58,side)-smoothstep(7.64,7.71,side);
        float seam=abs(mod(along,1.8)-.9);
        float slab=1.-smoothstep(.013,.041,seam);
        float rut=abs(abs(mod(side-.14,3.43)-1.715)-.82);
        tireTrack=(1.-smoothstep(.09,.51,rut))*lane;
        float scar=1.-smoothstep(.028,.079,abs(side-3.04+.069*warp.x));
        float repairs=smoothstep(.71,.74,coarse.r+.25*st.r);
        float darkPatches=.98-.087*tireTrack-.21*scar-.19*repairs;
        asphalt=asphalt*darkPatches*vec3(.69,.73,.77);
        asphalt=mix(asphalt,vec3(.081,.087,.089)*(.61+fine.r*.78+gravel-.42*slab+.54*bead),gutter);
        drain=detail.b;
        asphalt=mix(asphalt,vec3(.014,.019,.023)*(.52+gravel+fine.r),drain);
        dirt*=.89-.22*(1.-smoothstep(7.87,8.39,side));
        scuff=(.26+.73*scuff)*(.77+.22*st.r-.27*tireTrack);
        white=detail.r;yellow=detail.g;
      }
      if(uLocation==5.&&halfRoad<.1&&abs(p.x)<11.6){
        float dash=step(3.,mod(p.y,11.));
        yellow=0.;white=max(dash*(1.-smoothstep(.23,.31,abs(p.x))),1.-smoothstep(.14,.21,abs(abs(p.x)-10.88)));
        float finger=step(73.,abs(p.y))*step(abs(p.y),87.)*step(.89,abs(p.x))*step(abs(p.x),9.2);
        white=max(white,finger*step(.5,mod(abs(p.x),1.42)));
      }
      if(halfRoad>0.){
        // A thin runoff strip separates the painted road edge from the kerb.
        float inset=halfRoad-roadD;
        rumble=smoothstep(.06-aa,.06+aa,inset)*(1.-smoothstep(.83-aa,.83+aa,inset));
        yellow=(1.-smoothstep(.052-aa,.052+aa,abs(inset-1.42)))*.85;
        white=1.-smoothstep(.13-aa,.13+aa,abs(inset-1.17));
        white=max(white,(1.-smoothstep(.068-aa,.068+aa,roadD))*step(4.4,mod(along,8.7)));
        float grid=(1.-smoothstep(.77-fwidth(along),.77+fwidth(along),abs(along)))*step(length(p),13.);
        float tile=mod(floor(crossLane/.51)+floor((along+.765)/.51),2.);
        float boxX=abs(roadD-2.41);
        float boxZ=mod(-along-2.15+1.35*step(0.,crossLane),6.);
        float gridBox=max(step(boxX,1.51)*step(boxZ,.16),step(abs(boxX-1.43),.078)*step(boxZ,1.32));
        white=max(white,max(grid*tile,gridBox*step(-32.,along)*step(along,-1.8)*step(length(p),36.))*(1.-rumble));
        asphalt*=1.-grid*(1.-tile)*.72;
        asphalt*=1.-.28*smoothstep(.34,.62,wear)*tireTrack;
      }
      if(uLocation==10.){
        asphalt=mix(dirt,vec3(.097,.213,.274),.24)*(1.-tireTrack*.18);
        white*=.78;yellow*=.79;
      }
      if(uLocation==11.||uLocation==12.){
        vec3 path=uLocation==11.?vec3(.594,.303,.098):vec3(.291,.121,.046);
        asphalt=mix(dirt,path*(.91+.31*gravel+.13*fine.r),.79)*(1.-tireTrack*.32);
        yellow*=.36;white*=.44;rumble*=.64;
      }
      asphalt=mix(asphalt,vec3(.98,.55,.045)*(.91+gravel*.7),yellow*scuff);
      asphalt=mix(asphalt,vec3(.75,.71,.575)*(.87+gravel*.56),white*scuff);
      vec3 curb=mix(vec3(.56,.07,.028),vec3(.71,.708,.65),step(1.72,mod(along,3.44)));
      asphalt=mix(asphalt,curb*(.82+gravel*.53),rumble*(.43+.56*scuff));
      float sandBlow=smoothstep(3.35,7.2,edge)*smoothstep(.23,.78,dust+gravel*.23);
      float sandCover=max(smoothstep(6.3,7.43,edge),sandBlow*.86);
      if(uLocation==5.&&halfRoad<.1)sandCover*=smoothstep(11.13,11.69,abs(p.x));
      if(uLocation==13.&&halfRoad<.1)sandCover=smoothstep(6.49,6.78,roadD);
      if(halfRoad>0.){
        sandCover=smoothstep(halfRoad-.06,halfRoad+.42,mix(roadD,edge,.24));
        dirt=mix(vec3(.196,.164,.124)*(.65+.74*gravel+st.r),dirt,smoothstep(halfRoad+.1,halfRoad+3.,edge));
      }
      if(uClimate>2.5){
        float snowSide=smoothstep(halfRoad>0.?halfRoad-2.3:4.7,halfRoad>0.?halfRoad+.3:7.1,edge+warp.y*3.+drift.r*.7);
        float slush=.19*(1.-tireTrack)*smoothstep(.24,.62,drift.r+gravel*.27);
        vec3 ice=vec3(.73,.79,.85)*(.83+fine.r*.26+gravel*.22);
        dirt=mix(dirt,ice,.87+warp.y*.18);
        asphalt=mix(asphalt,ice,max(slush,snowSide*.84));
      }
      float paintCover=max(yellow,white)*scuff*(1.-sandCover);

      // The road dips at the station and in wheel ruts. A warped contour
      // delineates standing water and a wider, partially dry tide mark.
      vec2 basinPos=p+warp*vec2(2.04,2.31);
      float basin=min(length((basinPos-vec2(.72,35.61))/vec2(2.73,2.74)),
                      length((basinPos-vec2(-1.35,33.55))/vec2(2.04,1.08)));
      basin=min(basin,length((basinPos-vec2(-.31,44.82))/vec2(3.34,1.95)));
      basin=min(basin,length((basinPos-vec2(2.93,41.78))/vec2(1.21,3.64)));
      basin=min(basin,length((basinPos-vec2(-3.71,21.32))/vec2(1.79,4.7)));
      float trough=texture2D(uNoise,vec2(roadD*.096,along*.022)+.173).r;
      float puddle=max(1.-basin,(trough-.705)*2.57+tireTrack*.231-.16);
      float depth=puddle+(drift.r-.5)*1.42+(fine.r-.5)*.56+(st.r-.5)*.63
        +(wear-.5)*.69
        +gravel*.157+fissure*.072-paintCover*.12;
      float damp=smoothstep(-.30,.12,depth)*(1.-sandCover);
      float roadWet=smoothstep(-.004,.244,depth)*(1.-sandCover);
      if(uClimate==1.){
        damp=.91+.09*damp;
        roadWet=max(roadWet,(.27+.66*smoothstep(-.94,-.35,depth))*(1.-.58*sandCover));
      }else if(uClimate>2.5){
        roadWet*=.22;damp*=.28;
      }else if(uLocation<.5){
        roadWet=max(roadWet,.33*smoothstep(-.76,-.22,depth)*(1.-sandCover));
      }
      if(uLocation==3.){
        float neonRain=uClimate==3.?.42:mix(.41,1.,uNightScene);
        roadWet=max(roadWet,neonRain*(.46+.47*smoothstep(-1.11,-.13,depth))*(1.-.31*sandCover));
        damp=max(damp,.84*neonRain);
        // A pool of scattered light below the illuminated side rails.
        float stripeGlow=smoothstep(.01,.95,roadD/7.9)*(.23+.36*wear);
        float lightWash=.31+.69*pow(.5+.5*cos(along*.43),3.);
        vec3 led=mix(vec3(.016,.44,.74),vec3(.84,.018,.091),smoothstep(-2.,2.,p.x));
        totalEmissiveRadiance+=led*stripeGlow*lightWash*(.53+.47*roadWet)*(.94-.83*sandCover)*(.13+.87*uNightScene);
      }
      if(uLocation==13.){
        float slick=uClimate==3.?.17:mix(.27,.89,uNightScene);
        float wetEdge=smoothstep(5.97,6.52,roadD)*(1.-sandCover);
        roadWet=max(roadWet,slick*(.19+.57*smoothstep(-.98,-.19,depth)+.22*wetEdge)*(1.-.66*sandCover));
        damp=max(damp,slick*(.47+.41*wetEdge));
      }
      if((uLocation==8.||uLocation==11.||uLocation==14.)&&uClimate==0.){roadWet*=.09;damp*=.19;}
      if(uLocation==10.){
        roadWet=max(roadWet,(.48+.38*drift.r)*(1.-iceCut*.59));
        damp*=.12;
      }
      if(uLocation==14.)totalEmissiveRadiance+=vec3(2.44,.26,.014)*molten*sandCover;
      if(uLocation==7.){
        float sunlight=smoothstep(.28,.65,drift.r*.41+st.r*.47+fine.r*.12);
        float canopy=.57+.43*sunlight;
        asphalt*=canopy;dirt*=canopy;
        asphalt+=vec3(.074,.042,.016)*smoothstep(.66,.93,st.g)*smoothstep(3.,7.,roadD);
      }
      asphalt*=mix(vec3(1.),vec3(.52,.56,.61),damp*(1.-.4*paintCover));
      diffuseColor.rgb=mix(asphalt,dirt,sandCover);
      vec3 localIrradiance=texture2D(uGroundLamps,(p-uLightOrigin)/uLampSpan+.5).rgb;
      localIrradiance*=mix(uLocation==6.?.53:.025,1.,uNightScene);
      totalEmissiveRadiance+=localIrradiance*(diffuseColor.rgb*1.72+.025+roadWet*.104)
                           *(.79+fine.r*.39)*(1.+paintCover*.31);
      `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.162*sandCover-.116*paintCover
                              -.05*tireTrack-.154*damp,.33,1.);
      roughnessFactor=mix(roughnessFactor,.122+.055*drift.r,max(roadWet,drain*.63));
      `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Smooth the flooded aggregate below a shallow, nearly flat film.
      float reliefScale=(1.-roadWet*.934)*(1.-.34*paintCover);
      normal=normalize(mix(nonPerturbedNormal,normal,reliefScale));
      `);
  };
  const ground=new T.Mesh(new T.PlaneGeometry(groundSize,groundSize),earth);
  ground.rotation.x=-PI/2;ground.position.y=-.018;ground.receiveShadow=true;scene.add(ground);

  // Compile scenery into vertex-colored batches, including the faceted
  // sculptures and hand-cut sandstone strata.
  const cached=new Map(), tint=new T.Color(), mat=new T.Matrix4(), q=new T.Quaternion();
  const pos=new T.Vector3(),vec=new T.Vector3(),scale=new T.Vector3(),axis=new T.Vector3(0,1,0),euler=new T.Euler();
  const painted=new T.MeshStandardMaterial({vertexColors:true,roughness:.88,envMapIntensity:.21});
  const landscape=new T.MeshLambertMaterial({vertexColors:true});
  weathered(painted,tex,weather,lights);
  // Approximate thin subsurface transmission. Blade thickness tapers to the
  // tip, and the succulent stems carry their actual diameter in metres.
  const botanical=painted.clone(),plantThickness=[],stemUV=[];
  let measuringStems=false;
  botanical.name='Cinder Pass • translucent vegetation';
  botanical.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float plantThickness; attribute vec2 stemUV; varying vec4 vPlant;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvPlant=vec4(plantThickness,position.y,stemUV);');
    shader.fragmentShader='varying vec4 vPlant;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      vec3 keyDir=normalize(mat3(viewMatrix)*vec3(-62.,32.,-160.));
      vec3 eyeDir=normalize(vViewPosition);
      float nl=dot(normal,keyDir);
      float wrap=max(0.,(nl+.36)/1.36)-max(0.,nl);
      float rear=max(0.,-nl);
      float incidence=max(0.,dot(-keyDir,eyeDir));
      float forward=.22+.78*pow(incidence,4.);
      float rootAttenuation=smoothstep(-.03,.22,vPlant.y);
      // Short optical paths at stem silhouettes scatter more light. In
      // blades the path length increases when the sun is nearly grazing.
      float stem=smoothstep(.02,.047,vPlant.x);
      float facing=abs(dot(normal,eyeDir));
      float chord=mix(1./max(.28,abs(nl)),.048+.74*facing*facing,stem);
      // Vertical ribs thin the woody skin at their crests. Fade the detail
      // before it becomes subpixel, keeping distant silhouettes stable.
      vec2 detail=vPlant.zw*vec2(13.,8.5);
      float visibility=stem*(1.-smoothstep(.21,.56,fwidth(detail.x)));
      float rib=cos(6.283185*detail.x)*visibility;
      float tuft=1.-smoothstep(.087,.245,length(fract(detail+.5)-.5));
      float spines=tuft*visibility*(1.-smoothstep(.19,.62,fwidth(detail.y)));
      chord*=1.-rib*.17;
      vec3 through=exp(-vec3(12.8,9.3,25.4)*(chord*vPlant.x));
      vec3 tint=sqrt(max(diffuseColor.rgb,vec3(0.)))*vec3(1.,.823,.381);
      outgoingLight*=1.+.26*rib;
      outgoingLight+=spines*vec3(.11,.078,.031);
      outgoingLight+=rootAttenuation*tint*(.48*wrap
        +through*forward*(.53*rear+.26*wrap+.31*stem*(1.-facing)));
      #include <opaque_fragment>
      `);
  };
  const strata=landscape.clone();
  strata.onBeforeCompile=shader=>{
    shader.uniforms.uNoise={value:tex};
    shader.uniforms.uCrag={value:cliffPhoto||tex};
    shader.uniforms.uRockScan={value:cliffPhoto?1:0};
    shader.uniforms.uRockSnow={value:weather===3?1:0};
    shader.vertexShader='varying vec3 ledge; varying float upward;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nledge=position;upward=normal.y;');
    shader.fragmentShader='varying vec3 ledge; varying float upward; uniform float uRockSnow,uRockScan; uniform sampler2D uNoise,uCrag;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
      vec2 uvL=vec2(ledge.x+ledge.z,ledge.y);
      float stone=texture2D(uNoise,uvL*.028).r;
      float stain=texture2D(uNoise,vec2(uvL.x*.044,uvL.y*.008)).r;
      float bands=texture2D(uNoise,vec2(uvL.x*.003,(uvL.y+stone*.51)*.12)).r;
      float fleck=texture2D(uNoise,uvL*.037).g;
      float grooves=smoothstep(.31,.61,stain+stone*.09);
      float deposits=texture2D(uNoise,vec2(uvL.x*.004,ledge.y*.044)).r;
      float fractures=smoothstep(.37,.43,abs(stain-.54)+abs(bands-.47));
      diffuseColor.rgb*=vec3(.72,.86,1.01)*(.21+bands*.46+grooves*.29+stone*.24+fleck*.17+deposits*.22);
      diffuseColor.rgb*=1.-.33*fractures;
      if(uRockScan>.5){
        vec3 scan=texture2D(uCrag,vec2(uvL.x*.08+ledge.z*.013,ledge.y*.09)).rgb;
        diffuseColor.rgb*=.49+min(vec3(1.47),scan*2.71);
      }
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.145,.095),.39*(1.-smoothstep(1.,11.,ledge.y)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.65,.74),uRockSnow*smoothstep(.29,.84,upward+stone*.31-.16));
      `);
  };
  let xyz=[],rgb=[],ox=0,oz=0,ang=0;
  function shade(c,s=1){
    if(typeof c==='number'){
      if(!cached.has(c))cached.set(c,new T.Color(c));
      c=cached.get(c);
    }
    return tint.copy(c).multiplyScalar(s);
  }
  function begin(x=0,z=0,a=0){ox=x;oz=z;ang=a}
  function X(x,z){return ox+cos(ang)*x+sin(ang)*z}
  function Z(x,z){return oz-sin(ang)*x+cos(ang)*z}
  function batch(material=painted,shadow=true,parent=scene){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    xyz=[];rgb=[];g.computeVertexNormals();
    const mesh=new T.Mesh(g,material);mesh.castShadow=shadow;mesh.receiveShadow=shadow;
    parent.add(mesh);return mesh;
  }
  function plantBatch(casts){
    const mesh=batch(botanical,casts);mesh.receiveShadow=true;
    mesh.geometry.setAttribute('plantThickness',new T.Float32BufferAttribute(plantThickness,1));
    const coords=stemUV.length?new T.Float32BufferAttribute(stemUV,2):
      new T.BufferAttribute(new Float32Array(plantThickness.length*2),2);
    mesh.geometry.setAttribute('stemUV',coords);
    plantThickness.length=0;stemUV.length=0;
  }
  function triangle(a,b,c,base,shadeA=1,shadeB=1,shadeC=1){
    xyz.push(...a,...b,...c);
    const t=shade(base);
    rgb.push(t.r*shadeA,t.g*shadeA,t.b*shadeA,t.r*shadeB,t.g*shadeB,t.b*shadeB,t.r*shadeC,t.g*shadeC,t.b*shadeC);
  }
  const cube=new T.BoxGeometry().toNonIndexed(),rock=new T.DodecahedronGeometry(1,1),drums={};
  // Deform the actual stone silhouettes. Identical source positions on
  // adjacent faces receive identical displacements, so no cracks open up.
  const stones=rock.attributes.position;
  for(let i=0;i<stones.count;i++){
    const x=stones.getX(i),y=stones.getY(i),z=stones.getZ(i);
    const k=1+.088*sin(x*8.15+y*6.92)*cos(z*7.32-x*4.22)+.081*sin(z*5.48+x*3.86);
    stones.setXYZ(i,x*k+.13*y,y*k*(y>.48?.87:1),z*k-.11*y);
  }
  function geometry(shape,x,y,z,w,h,d,c,rot,level){
    const p=shape.attributes.position;
    mat.compose(pos.set(X(x,z),y,Z(x,z)),rot,scale.set(w,h,d));
    const t=shade(c,level);
    for(let i=0;i<p.count;i++){
      vec.fromBufferAttribute(p,i).applyMatrix4(mat);
      xyz.push(vec.x,vec.y,vec.z);rgb.push(t.r,t.g,t.b);
    }
  }
  function box(x,y,z,w,h,d,c,a=0,rz=0){
    geometry(cube,x,y,z,w,h,d,c,q.setFromEuler(euler.set(0,ang+a,rz,'YXZ')),1);
  }
  function rod(x,y,z,xx,yy,zz,r,c,sides=7,top=1){
    const key=sides+'_'+top;
    if(!drums[key])drums[key]=new T.CylinderGeometry(top,1,1,sides).toNonIndexed();
    vec.set(X(xx,zz)-X(x,z),yy-y,Z(xx,zz)-Z(x,z));
    const len=vec.length();
    geometry(drums[key],(x+xx)/2,(y+yy)/2,(z+zz)/2,r,len,r,c,q.setFromUnitVectors(axis,vec.normalize()),1);
    if(measuringStems){
      const points=drums[key].attributes.position;
      for(let i=0;i<points.count;i++){
        const height=points.getY(i)+.5;
        plantThickness.push(2*r*(1+(top-1)*height));
        stemUV.push(drums[key].attributes.uv.getX(i),height*len);
      }
    }
  }
  function boulder(x,y,z,w,h,d,c){
    geometry(rock,x,y,z,w,h,d,c,q.setFromEuler(euler.set(rand()*.44,rand()*tau,rand()*.36)),between(.72,1.14));
  }
  const aoPos=[],aoCol=[];
  function occlusion(x,z,r,w=r,alpha=.54){
    for(let i=0;i<12;i++){
      const a=i*tau/12,b=(i+1)*tau/12;
      aoPos.push(X(x,z),0,Z(x,z),X(x+r*sin(a),z+w*cos(a)),0,Z(x+r*sin(a),z+w*cos(a)),X(x+r*sin(b),z+w*cos(b)),0,Z(x+r*sin(b),z+w*cos(b)));
      aoCol.push(.065,.022,.005,alpha,.065,.022,.005,0,.065,.022,.005,0);
    }
  }
  const sandstone=[0xac4c2b,0xc56537,0xb85a35,0x96402b,0xd58455,0xd3784a];
  function mesa(x,z,rx,rz,h,far=false){
    const count=far?10:17, column=[];
    const levels=far?[[0,1.4],[.4,1],[.89,.92],[1,.74]]:
      [[-.06,1.59],[.24,1.13],[.28,1],[.33,.98],[.365,.92],[.61,.91],[.63,.93],[.66,.86],[.84,.85],[.89,.77],[.92,.8],[.972,.79],[1,.73]];
    const colors=[0xb05734,0xd78854,0xc1643e,0x963c28,0xb1502e,0x853724,0xdb8350,0xc15e39,0xd17c49,0x8e3724,0xb95531,0xe08c5b];
    for(let i=0;i<count;i++){
      const a=tau*(i+rand()*.32)/count,f=between(.79,1.16),
        rise=between(.953,1.036)+.063*sin(a*3+z)+.022*cos(i*13.85);
      column.push(levels.map(([y,w])=>[x+sin(a)*rx*(f*w+between(-.041,.041)),
        h*y*rise,z+cos(a)*rz*(f*w+between(-.041,.041))]));
    }
    for(let i=0;i<count;i++){
      const a=column[i],b=column[(i+1)%count],light=between(.81,1.09);
      for(let j=0;j<a.length-1;j++){
        const c=far?0x923929:colors[j],l=light*between(.95,1.05),m=l*(j===0?.97:.81);
        triangle(a[j],b[j],b[j+1],c,m,m,l);triangle(a[j],b[j+1],a[j+1],c,m,l,l);
      }
      triangle([x,h,z],a[a.length-1],b[b.length-1],0xe9a46c);
    }
  }
  if(map===1&&!track){
  for(let i=0;i<39;i++){
    const a=i*tau/39,d=between(240,320);
    mesa(sin(a)*d,cos(a)*d,between(29,57),between(25,54),between(22,70),true);
  }
  for(let i=0;i<22;i++){
    const a=i*tau/22+.14,d=between(155,215),x=sin(a)*d,z=cos(a)*d,w=between(13,33);
    const h=between(16,54)*(abs(sin(a))<.17?.48:1);
    mesa(x,z,w,w*.82,h);
    mesa(x+cos(a)*w*.97,z-sin(a)*w*.97,w*.63,w*.55,h*between(.34,.85));
    if(i%3)mesa(x*.88-cos(a)*w,z*.88+sin(a)*w,w*.28,w*.38,h*.74);
  }
  for(let i=0;i<132;i++){
    const a=i*tau/132,d=between(122,146),w=between(4,17);
    boulder(d*sin(a),-1,d*cos(a),w,between(4.5,12),w,pick(sandstone));
  }
  batch(strata,false);

  const rust=0x9b4427,steel=0x53463c,iron=0x332e2b,bone=0xf7dfae,
    red=0xd43b24,teal=0x318e89,gold=0xffb52c,wood=0x794736;
  function signTexture(kind) {
    const canvas=document.createElement('canvas');
    canvas.width=1024;canvas.height=kind==='pass'?448:352;
    const g=canvas.getContext('2d'), w=canvas.width, h=canvas.height;
    const outline='#302d31', cream='#ffedb9', flame='#ea5027';
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
    const polygon=(points,c)=>{
      g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.closePath();g.fillStyle=c;g.fill();
    };
    const text=(str,x,y,size,color,stroke=0,maxWidth=970)=>{
      g.fillStyle=color;g.font='900 '+size+'px Impact, Haettenschweiler, Arial Black, Arial';
      g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
      if(stroke){g.strokeStyle=outline;g.lineWidth=stroke;g.strokeText(str,x,y,maxWidth)}
      g.fillText(str,x,y,maxWidth);
    };
    function star(x,y,r,c) {
      polygon(Array.from({length:10},(_,i)=>[x+sin(i*PI/5)*r*(i%2?.43:1),y-cos(i*PI/5)*r*(i%2?.43:1)]),c);
    }
    if(kind==='pass'){
      const gradient=g.createLinearGradient(0,0,0,h);
      gradient.addColorStop(0,'#136c78');gradient.addColorStop(.7,'#79bbad');gradient.addColorStop(1,'#e2945d');
      rect(0,0,w,h,gradient);
      g.save();g.beginPath();g.arc(769,207,178,0,tau);g.clip();
      rect(570,0,395,430,'#ffb53b');
      for(let j=0;j<12;j++)rect(560,130+j*19,430,j+3,'#ec6732');
      g.restore();
      for(let i=0;i<2;i++){
        const c=i?'#672e27':'#cd5931';
        let x=-30;
        while(x<w){
          const y=between(182+i*135,275+i*84),width=between(50,149);
          polygon([[x-70,h],[x-12,y+25],[x+5,y],[x+width*.5,y-2],[x+width*.6,y+75],[x+width*.72,y+83],[x+width+28,h]],c);
          x+=width;
        }
      }
      rect(0,345,w,105,outline);
      g.save();g.translate(500,195);g.rotate(-.045);g.transform(1,0,-.17,1,0,0);
      text('CINDER PASS',2,27,176,flame,31,915);
      text('CINDER PASS',0,12,176,cream,16,915);g.restore();
      text('W E L C O M E   T O',325,67,48,cream,5,540);
      text('D U S T F I R E    •    C O U N T Y    R O A D    7',512,390,40,cream,0,780);
      for(const x of [70,954])star(x,390,25,flame);
    }else if(kind==='fuel'){
      rect(0,0,w,h,'#e43824');
      for(let j=0;j<12;j++)polygon([[512,162],[512+800*sin(j*PI/6),162+800*cos(j*PI/6)],[512+800*sin(j*PI/6+.21),162+800*cos(j*PI/6+.21)]],'#f3632a');
      rect(0,263,w,89,outline);
      g.save();g.translate(512,145);g.transform(1,0,-.16,1,0,0);
      text('OCTANE',3,6,209,outline,21,802);text('OCTANE',0,0,209,cream,11,802);g.restore();
      text('F U E L     •     D I N E R',512,302,52,cream,0,765);
    }else{
      rect(0,0,w,h,'#193d42');
      for(let j=0;j<4;j++)rect(10,28+j*15,1000,7,'#29958a');
      text('LAST STOP',514,179,164,'#e33d2c',20,915);
      text('LAST STOP',510,170,164,cream,6,915);
      text('R O A D S I D E    M O T E L',512,287,54,'#ecae48',0,921);
    }
    g.strokeStyle=cream;g.lineWidth=8;g.strokeRect(10,10,w-20,h-20);
    for(let i=0;i<9500;i++){
      g.globalAlpha=rand()*.32;
      rect(rand()*w,rand()*h,rand()*5,rand()*3,i%2?outline:cream);
    }
    for(let i=0;i<330;i++){
      g.globalAlpha=rand()*.3;
      rect(rand()*w,rand()*h,rand()*22,rand()*2,'#733917');
    }
    for(let i=0;i<13;i++){
      g.globalAlpha=.26;
      rect(i*80,0,2,h,outline);
      for(let k=0;k<6;k++)rect(i*80-5,21+k*(h-42)/5,5,5,outline);
    }
    const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    return new T.MeshBasicMaterial({map:t});
  }
  const signs={};
  function placard(x,y,z,w,h,kind){
    if(!signs[kind])signs[kind]=signTexture(kind);
    const panel=new T.Mesh(new T.PlaneGeometry(w,h),signs[kind]);
    panel.position.set(X(x,z),y,Z(x,z));panel.rotation.y=ang;scene.add(panel);
  }
  function billboard(x,z,a,w=12.4,y=7.1){
    begin(x,z,a);
    const h=w*.438;
    for(let k of [-1,1]){
      const t=k*w*.29;
      box(t,y*.5,0,.33,y,.35,wood);
      box(t,.32,0,.74,.64,.78,steel);
      rod(t,.55,-1.7,t,y-1,-.12,.088,steel,4);
      box(t,y+h/2-.23,.48,.12,.19,.96,iron);
      box(t,y+h/2-.39,.93,.87,.17,.27,steel);
      occlusion(t,0,1.52,1.9);obstacle(X(t,-.28),Z(t,-.28),.66);
      box(0,y,-.235,w*.62,.14,.12,wood,0,k*.46);
    }
    box(0,y,.19,w+.23,h+.23,.23,iron);
    placard(0,y,.32,w,h,'pass');
    box(0,y-h*.5-.28,.57,w+.32,.1,.76,wood);
    for(let k=-2;k<3;k++)rod(k*w*.21,y-h*.5-.32,.78,k*w*.21,y-h*.5-1.11,0,.04,steel,4);
  }
  billboard(15.7,11,-.49);
  billboard(-37,-28,1.21,10,6.65);
  function barrel(x,z,c=rust){
    rod(x,.01,z,x,.92,z,.33,c,10);
    for(const y of [.05,.31,.64,.91])rod(x,y,z,x,y+.04,z,.35,iron,10);
    occlusion(x,z,.85);
  }
  function store(x,z,a,fuel){
    begin(x,z,a);
    const accent=fuel?red:teal;
    box(0,1.85,0,14,3.7,7,bone);
    occlusion(0,0,12.5,7.3,.96);
    for(let i=-1;i<=1;i++)obstacle(X(i*4.4,0),Z(i*4.4,0),3.7);
    for(const k of [-1,1]){
      box(0,.51,3.52*k,14,1.04,.08,accent);
      box(0,.95,3.56*k,14,.12,.06,steel);
      for(let j=-2;j<3;j++){
        const t=j*2.7;
        box(t,1.98,k*3.53,2.4,1.85,.13,iron);
        box(t,1.98,k*3.609,2.26,1.72,.035,j===0?0x28505b:0x355d64);
        for(let l of [-1,1])box(t+l*.48,1.98,k*3.645,.052,1.69,.035,bone);
        box(t,2.42,k*3.641,2.32,.048,.045,bone);
      }
      box(k*7.01,1.68,0,.08,3.3,7,accent);
      for(let j of [-1,1]){
        box(k*7.05,1.76,j*1.63,.085,2.37,2.47,bone);
        box(k*7.11,1.82,j*1.63,.062,2.16,2.18,iron);
        box(k*7.16,1.98,j*1.63,.048,.11,2.26,bone);
      }
    }
    box(0,1.32,3.67,1.62,2.65,.16,accent);
    box(0,1.45,3.77,1.32,2.23,.062,0x243841);
    box(.53,1.48,3.85,.073,.51,.092,bone);
    box(0,3.52,0,14.9,.51,8.65,accent);
    box(0,3.83,0,15.08,.14,8.82,bone);
    box(0,4.0,0,15,.2,8.79,steel);
    for(let j=-10;j<=10;j++)box(j*.675,3.24,4.02,.66,.216,.88,j%2?accent:bone);
    for(let k of [-1,1]){
      box(k*4.53,4.58,-1.78,1.9,.92,1.85,steel);
      for(let j=0;j<4;j++)box(k*4.53,4.29+j*.18,-.83,1.77,.061,.099,iron);
    }
    if(fuel){
      for(let i of [-1,1]){
        const t=i*4;
        box(t,.126,10,2.62,.25,1.96,0xab9a84);
        box(t,2.24,9.43,.33,4.55,.33,bone);
        box(t,1.21,10.26,1.01,1.96,.79,red);
        box(t,1.64,10.26,1.04,1.06,.82,bone);
        box(t,1.67,10.68,.87,.59,.071,iron);
        box(t,1.78,10.72,.74,.18,.04,0xc3b890);
        rod(t+.53,1.83,10.37,t+1.01,.92,10.44,.05,iron,5);
        rod(t+1.01,.92,10.44,t+.79,.57,10.41,.05,iron,5);
        rod(t+.79,.57,10.41,t+.43,.88,10.35,.05,iron,5);
        occlusion(t,10,2.81,2.13);
        obstacle(X(t,10),Z(t,10),1.31);
      }
      box(0,4.69,10,12.1,.69,4.53,red);
      box(0,4.76,10,12.14,.18,4.59,gold);
      box(0,4.28,10,12.21,.17,4.64,bone);
      for(let k of [-1,1])box(k*2,5.62,10,.18,1.52,.18,iron);
      box(0,6.59,10,8.8,3.08,.22,iron);placard(0,6.59,10.128,8.65,2.98,'fuel');
    }else{
      box(0,5.5,3.06,9.64,3.4,.24,iron);placard(0,5.5,3.19,9.54,3.28,'motel');
      for(let j=-3;j<=3;j++)box(j*2.28,1.56,5.42,.09,3.21,.12,iron);
      box(0,3.24,5.03,14.31,.16,1.64,teal);
    }
    barrel(6.32,4.14);barrel(5.52,4.34,teal);barrel(6.16,4.86,red);
  }
  store(-26.6,22,1.24,true);
  store(37.8,-27.5,-.89,false);
  batch();

  // Modular safety walls and their recessed charcoal/yellow arrow markings.
  for(let i=0;i<144;i++){
    const a=tau*i/144;begin(101*sin(a),101*cos(a),a+PI);
    box(0,.39,0,4.27,.82,.59, i%4<2?0xc94827:0xd9c69e);
    box(0,.13,.22,4.27,.27,.54,0x9d816d);
    box(0,.828,0,4.27,.075,.49,0xd8b990);
    for(let k of [-1.76,1.76])box(k,.58,.302,.13,.20,.02,gold);
    if(i%6===0){
      for(let k of [-1.62,1.62])box(k,1.51,-.14,.095,1.6,.12,iron);
      box(0,2.1,0,4.24,1.33,.16,iron);
      for(let j=-1;j<2;j++)for(let k of [-1,1])box(j*1.25,2.1+k*.26,.088,.78,.26,.04,gold,0,-k*.84);
    }
  }
  batch(landscape,false);

  // Walking beams pivot over their own local fulcrums.
  function pumpjack(x,z,a,collides=true){
    begin(x,z,a);
    box(0,.27,0,10.64,.52,3.8,0x897460);
    box(-3.1,1.19,0,2.52,1.86,2.93,steel);
    box(-3.1,2.12,0,2.71,.23,3.08,rust);
    for(let k of [-1,1]){
      box(0,.67,k*1.35,10.14,.36,.33,iron);
      rod(-2.01,.57,k*1.31,0,6.17,k*.5,.23,iron,4);
      rod(2.56,.57,k*1.31,0,6.17,k*.5,.23,iron,4);
      rod(-.82,3.47,k*.89,1.28,3.47,k*.89,.13,rust,5);
      rod(-3.74,2.23,k*1.16,-3.11,4.12,k*1.16,.22,iron,6);
      rod(-3.11,4.12,1.08*k,-3.11,4.12,1.42*k,1.01,red,12);
      rod(-3.11,4.12,1.41*k,-3.11,4.12,1.53*k,.34,steel,8);
    }
    rod(0,6.17,-1,0,6.17,1,.43,rust,12);
    box(4.3,1.17,0,.98,1.64,.97,red);
    rod(4.3,1.86,0,4.3,3.15,0,.26,steel);
    if(collides)for(let k of [-1,0,1])obstacle(X(k*3.47,0),Z(k*3.47,0),2.02);
    occlusion(0,0,7.53,3.9,.85);
    barrel(-2.18,2.19,teal);
    batch();
    const rig=new T.Group();scene.add(rig);
    rig.position.set(x,0,z);rig.rotation.y=a;
    begin();
    box(0,0,0,8.48,.57,.83,iron);
    for(let k of [-1,1]){
      box(0,.29*k,0,8.66,.13,1.12,rust);
      box(-3.09,-1.13,.91*k,.17,2.82,.17,steel);
    }
    box(3.83,-.16,0,1.06,2.65,1.31,red);
    box(4.24,-.26,0,.45,2.47,1.36,gold,0,-.12);
    box(-3.05,.05,0,.29,.29,2.25,rust);
    const beam=batch(painted,true,rig);beam.position.y=6.17;
    rod(0,-3.66,0,0,.12,0,.074,iron,5);
    const stem=batch(painted,true,rig);
    const phase=rand()*tau;
    animations.push(time=>{
      const pitch=.25*sin(1.15*time+phase);
      beam.rotation.z=pitch;
      stem.position.set(4.3,5.48+4.23*sin(pitch),0);
    });
  }
  pumpjack(-17.5,-19.8,-.52);
  pumpjack(30.8,30.5,.51);
  pumpjack(26,-80.2,-.33);
  pumpjack(45.2,103,.28,false);
  pumpjack(58.8,108,1.07,false);

  function tower(x,z,a,wind=false,collides=true){
    begin(x,z,a);
    const h=wind?11.2:10.4,r=wind?.66:2.22,b=wind?1.66:2.63;
    for(let m of [-1,1])for(let n of [-1,1]){
      rod(m*b,0,n*b,m*r,h,n*r,wind?.13:.16,iron,6,.86);
      box(m*b,.27,n*b,.67,.54,.67,0x91786a);
      for(let j=0;j<3;j++){
        const w=b+(r-b)*j/3,v=b+(r-b)*(j+1)/3;
        rod(m*w,h*j/3,n*w,-m*v,h*(j+1)/3,n*v,.046,steel,4);
        rod(m*w,h*j/3,n*w,m*v,h*(j+1)/3,-n*v,.046,steel,4);
        rod(m*w,h*j/3,n*w,m*w,h*j/3,-n*w,.079,steel,4);
      }
    }
    occlusion(0,0,b*1.88,b*1.88,.61);
    if(collides)obstacle(x,z,b+.43);
    if(!wind){
      rod(0,9.79,0,0,10.22,0,3.87,iron,16);
      rod(0,10.22,0,0,15.92,0,3.32,0xad6a48,16);
      rod(0,12.31,0,0,14.15,0,3.38,bone,16);
      for(let j=0;j<6;j++)rod(0,10.32+j*1.09,0,0,10.46+j*1.09,0,3.44,iron,16);
      rod(0,15.93,0,0,17.42,0,3.89,teal,16,.061);
      rod(0,17.3,0,0,17.82,0,.26,iron);
      for(let j of [-.38,.38])rod(j,0,3.98,j,11.51,3.98,.058,steel,5);
      for(let i=0;i<27;i++)box(0,.59+i*.4,3.98,.8,.056,.076,steel);
      batch();return;
    }
    rod(0,h,-2.14,0,h,1.09,.22,steel);
    box(0,h,-2.31,.2,1.53,1.21,red);
    batch();
    begin();
    for(let i=0;i<14;i++){
      const u=tau*i/14,v=tau*(i+1)/14;
      rod(0,0,0,2.3*cos(u),2.3*sin(u),0,.05,iron,4);
      box(2.38*cos(u),2.38*sin(u),.13,1.86,.61,.09,i%2?bone:0x9f907b,0,u);
      box(3.16*cos(u),3.16*sin(u),.14,.32,.62,.11,red,0,u);
      rod(1.87*cos(u),1.87*sin(u),.01,1.87*cos(v),1.87*sin(v),.01,.06,steel,4);
    }
    rod(0,0,0,0,0,.43,.45,red,9);
    const rotor=batch();rotor.position.set(x+sin(a)*1.12,h,z+cos(a)*1.12);rotor.rotation.order='YXZ';rotor.rotation.y=a;
    animations.push(time=>rotor.rotation.z=time*.91);
  }
  tower(20.8,-27.2,-.64);
  tower(-37.1,31.8,1.22,true);
  tower(-22.8,-78,.4,true);
  tower(-69.2,-30.5,.79);
  tower(-22,115,2.9,true,false);
  tower(-102,55,1.53,false,false);

  // Telegraph lines frame the highway and define perspective at speed.
  function poles(x,z,a,count,step){
    begin(x,z,a);
    for(let i=0;i<count;i++){
      const offset=step*i;
      rod(0,0,offset,0,9.2,offset,.17,wood,7,.71);
      box(0,8.74,offset,3.85,.21,.23,wood);
      box(0,7.89,offset,2.32,.19,.24,wood);
      for(let k of [-1,1]){
        rod(0,7.36,offset,1.5*k,8.69,offset,.076,steel,4);
        for(let l of [1.01,1.67])rod(l*k,8.77,offset,l*k,9.13,offset,.089,iron,5);
      }
      if(i===count-1)continue;
      for(let d of [-1.67,-1.01,1.67]){
        for(let j=0;j<10;j++){
          const u=j/10,v=(j+1)/10;
          rod(d,9.12-5.86*u*(1-u),offset+step*u,d,9.12-5.86*v*(1-v),offset+step*v,.027,iron,3);
        }
      }
    }
    batch(landscape,false);
  }
  poles(10.47,100,PI,8,31);
  poles(-102,-10.97,PI/2,10,22.72);
  poles(81,87,-.11,7,23);

  function roadSign(x,z,a,turn){
    begin(x,z,a);
    box(0,1.31,0,.1,2.61,.12,steel);
    box(0,2.67,0,1.37,1.37,.14,iron,0,PI/4);
    box(0,2.67,.074,1.25,1.25,.04,gold,0,PI/4);
    box(0,2.67,.102,.15,.87,.027,iron);
    if(turn){
      for(let j of [-1,1])box(j*.14,2.99,.105,.15,.46,.026,iron,0,j*.79);
    }else box(0,2.67,.106,.89,.16,.026,iron);
    occlusion(0,0,.72);
  }
  roadSign(8.5,26.8,-.25,false);roadSign(-8.92,-43,PI-.12,true);
  roadSign(-33.7,8.35,1.79,false);roadSign(44.8,-8.71,-1.47,true);
  for(let i=0;i<38;i++){
    const a=tau*i/38,x=sin(a)*70.1,z=cos(a)*70.1;
    if(min(abs(x),abs(z))<9.21)continue;
    begin(x,z,a);
    box(0,.61,0,.18,1.21,.17,0xe6c79c);
    box(0,.9,0,.19,.33,.18,iron);box(0,.91,-.098,.14,.14,.027,gold);
  }
  function cactus(x,z,s,yaw=rand()*tau){
    begin(x,z,yaw);
    const c=pick([0x4f6338,0x69713d,0x435f46,0x758047]),r=s*.063;
    rod(0,-.04,0,0,s,0,r,c,8,.91);
    rod(0,s,0,0,s+r*.74,0,r*.91,c,8,.44);
    for(let k of [-1,1]){
      const start=s*between(.24,.56),w=k*s*between(.168,.242),end=start+s*between(.19,.42);
      rod(0,start,0,w*.71,start,0,r*.64,c,6);
      rod(w*.68,start-.02,0,w,start+r*1.25,0,r*.64,c,6);
      rod(w,start+r*.93,0,w,end,0,r*.66,c,6,.83);
    }
    occlusion(0,0,.83,1.09);
  }
  begin();
  const rockPiles=[[37,17,3.8],[17,76,3.4],[-25,74,4.2],[70,-26,5.2],[-38,-19,3.4],
    [35,-71,4],[-73,27,3.1],[-32,-67,3.1],[70,32,4.8],[-17,43,3.2],[-30,-33,3.2]];
  for(const [x,z,r] of rockPiles){
    begin(x,z,rand()*tau);
    boulder(0,.19,0,r,r*.79,r*.89,0xb05a3c);
    boulder(-.06*r,.67*r,0,r*.73,r*.41,r*.72,0xc5784f);
    for(let i=0;i<6;i++)boulder(sin(i)*r*.83,.06,cos(i)*r*.83,r*.44,r*between(.19,.48),r*.44,pick(sandstone));
    occlusion(0,0,r*1.72,r*1.72,.87);obstacle(x,z,r);
  }
  function clear(x,z){
    return min(abs(x),abs(z),abs(hypot(x,z)-62))>7.5 &&
      obstacles.every(o=>(o.x-x)**2+(o.z-z)**2>(o.r+.61)**2);
  }
  batch();
  measuringStems=true;
  for(let i=0;i<117;i++){
    const a=rand()*tau,r=between(19,122),x=sin(a)*r,z=cos(a)*r;
    if(clear(x,z))cactus(x,z,between(1.34,4.15),rand()*tau+(x<0&&z>15&&z<34?1.14:0));
  }
  cactus(-10.22,15.2,3.98,.18);
  cactus(15.91,23.5,3.31,-.57);
  cactus(-23.76,-12.5,3.75,.71);
  measuringStems=false;plantBatch(true);
  begin();
  // Fan-shaped clumps of dry grass, with darker stems near the ground.
  function bush(x,z,r){
    const color=pick([0xb7883e,0xc17e44,0x89803e,0xebbf67,0x827337,0xab9a43]);
    for(let j=0;j<10;j++){
      const a=rand()*tau,b=rand()*tau,k=r*between(.36,1.08),w=r*between(.11,.29);
      const p=[x+sin(a)*k*.26,.003,z+cos(a)*k*.26], q=[p[0]+sin(b)*w,.001,p[2]+cos(b)*w];
      const v=[x+sin(a)*k,r*between(.44,1.4),z+cos(a)*k];
      triangle(p,q,v,color,.39,.39,1.24);
      triangle(q,p,v,color,.39,.39,1.24);
      const baseDepth=.003+w*.058;
      plantThickness.push(baseDepth,baseDepth,.0008,baseDepth,baseDepth,.0008);
    }
    occlusion(x,z,r*1.48,r*1.38,.49);
  }
  for(let i=0;i<742;i++){
    const a=rand()*tau,r=between(15,117),x=sin(a)*r,z=cos(a)*r;
    if(!clear(x,z))continue;
    bush(x,z,between(.17,.57));
    if(rand()>.51)bush(x+rand()*.77,z+rand()*.77,between(.09,.26));
  }
  plantBatch(false);
  const pebble=new T.IcosahedronGeometry(1);
  for(let i=0;i<1380;i++){
    const a=rand()*tau,r=between(9,113),x=sin(a)*r,z=cos(a)*r;
    const shoulder=min(abs(x),abs(z),abs(r-62));
    if(shoulder<5.96)continue;
    const s=shoulder<7.8?between(.025,.11):between(.032,.26);
    geometry(pebble,x,.001,z,s*1.6,s*.86,s*1.1,pick(sandstone),q.setFromEuler(euler.set(.11,rand()*tau,.08)),between(.53,1.18));
    if(s>.145)occlusion(x,z,s*2.52,s*1.88);
  }
  batch(landscape,false);
  }else{
    buildVenue({scene,map,track,road,weather,night,cycle,mode,limit,ramps,breakables,time,lights,tex,cliffPhoto,animations,obstacles,obstacle,begin,box,rod,
      batch,triangle,boulder,occlusion,landscape,painted,mesa,strata,rand,between,pick,X,Z});
  }
  if(night&&map===1&&!track)canyonNight({scene,lights,begin,box,rod,batch,painted});
  const destruct=dynamicStage({scene,map,track,mode,limit,ramps,obstacles,breakables,lights,
    begin,box,rod,triangle,boulder,occlusion,batch,painted,landscape,tex,X,Z});
  const ao=new T.BufferGeometry();
  ao.setAttribute('position',new T.Float32BufferAttribute(aoPos,3));
  ao.setAttribute('color',new T.Float32BufferAttribute(aoCol,4));
  const aoMesh=new T.Mesh(ao,new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  aoMesh.renderOrder=-5;scene.add(aoMesh);
  return {ground,obstacles,ramps,limit,update(seconds,darkness,battle){
    time.value=seconds;
    if(Number.isFinite(darkness)){
      lights.darkness.value=Math.min(1,Math.max(0,darkness));
      lights.day.value=1-lights.darkness.value;
    }
    for(const animate of animations)animate(seconds);
    destruct(seconds,battle);
  }};
}
