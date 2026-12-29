import * as T from 'three';

const {PI,sin,cos,hypot,floor,max,min,abs,atan2}=Math,TAU=PI*2;
const steel=0x6f7776,iron=0x343a3c,black=0x191d21,rust=0xa44927,amber=0xf6a833,ivory=0xdedbc8;

// Bake the hundreds of static lamps into one local irradiance map, shared by
// the tarmac and painted scenery. Dynamic lighting stays available to vehicles.
export function lightingGrid(road,night,limit=100,cycle=false){
  const origin=new T.Vector2(road?.cx||0,road?.cz||0);
  const span=limit>200?700:512,darkness={value:night&&!cycle?1:0},day={value:1-darkness.value};
  const data=new Uint8Array(512*512*4),texture=new T.DataTexture(data,512,512);
  texture.name='Venue • local irradiance';texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.needsUpdate=true;
  const col=new T.Color();
  function spill(x,z,radius,clr,power){
    const cx=(x-origin.x)*512/span+256,cz=(z-origin.y)*512/span+256;
    radius*=512/span;
    const r2=radius*radius;
    col.set(clr);
    for(let dz=max(0,floor(cz-radius));dz<min(512,cz+radius);dz++){
      for(let dx=max(0,floor(cx-radius));dx<min(512,cx+radius);dx++){
        const d=((dx+.5-cx)**2+(dz+.5-cz)**2)/r2;
        if(d>1)continue;
        const falloff=power*255*(1-d)**2/(1+d*3.2);
        const i=4*(dz*512+dx);
        data[i]=min(255,data[i]+col.r*falloff);data[i+1]=min(255,data[i+1]+col.g*falloff);
        data[i+2]=min(255,data[i+2]+col.b*falloff);data[i+3]=255;
      }
    }
  }
  return {origin,texture,night,spill,span,darkness,day};
}

export function canyonNight({scene,lights,begin,box,rod,batch,painted}){
  begin();
  const fixtures=[[-18,18,4,0xff7844],[-14,25,4,0xffb375],[34,-25,4,0xffa464],
    [15,11,4,0x68d4ed],[-37,-28,4,0xffaa52],[-31,27,6.45,0xf48240]];
  for(let i=0;i<20;i++){
    const t=i*TAU/20,r=98.8,x=r*sin(t),z=r*cos(t);
    rod(x,0,z,x,8.52,z,.103,steel,6);fixtures.push([x,z,8.56,0xffc478]);
  }
  for(let i=-3;i<=3;i++){
    const x=i%2?9.8:-9.8,z=i*25+9;
    if(abs(z)<15)continue;
    rod(x,0,z,x,9,z,.14,iron,6);
    rod(x,8.56,z,x*.76,9.19,z,.105,steel,5);
    fixtures.push([x*.76,z,9.03,0xffdc9d]);
  }
  batch(painted);
  const g=new T.BufferGeometry(),pts=[],rgb=[];
  for(const [x,z,y,c] of fixtures){
    box(x,y,z,.61,.18,.57,c);lights.spill(x*.93,z*.96,14.4,c,.86);
    pts.push(x,y,z);rgb.push(...new T.Color(c).toArray());
  }
  batch(new T.MeshBasicMaterial({vertexColors:true}),false);
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  const m=new T.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec3 tint;void main(){tint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(1250./gl_Position.w,1.,116.);}`,
    fragmentShader:`varying vec3 tint;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(tint,pow(max(0.,1.-2.*d),3.)*.72);}`});
  scene.add(new T.Points(g,m));
}

export function buildFrontier(a){
  if(a.map===6)foundry(a);
  if(a.map===7)redwood(a);
  if(a.map===8)solar(a);
}

// Wind-advected mist and stacks of hot gas use the same noise field as the
// land. Each sprite is expanded in view space and fades out near the camera.
export function vapour(a,sources,plume){
  if(!sources.length)return;
  const {scene,tex,rand,animations,night}=a;
  const pts=[],uv=[],seed=[];
  const count=plume?11:1;
  for(const [x,y,z,scale] of sources)for(let k=0;k<count;k++){
    const phase=(k+rand()*.63)/count,r=rand();
    for(let index of [0,1,2,2,3,0]){
      pts.push(x,y,z);uv.push(index===1||index===2?1:0,index>1?1:0);
      seed.push(scale,phase,r);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('seed',new T.Float32BufferAttribute(seed,3));
  const time={value:0};animations.push(t=>time.value=t);
  const mat=new T.ShaderMaterial({
    uniforms:{uNoise:{value:tex},uClock:time,uStack:{value:plume?1:0},uNight:a.lights.darkness},
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 seed; uniform float uClock,uStack;
      varying vec2 vUV; varying vec3 vLife;
      void main(){
        float life=fract(seed.y+uClock*.065);
        vec3 p=position;
        p+=uStack*vec3(life*life*29.+sin(life*5.+seed.z)*1.23,life*37.,life*6.);
        p.x+=sin(uClock*.087+seed.z*23.)*(1.-uStack)*3.1;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float size=seed.x*mix(1.,.62+1.6*life,uStack);
        mv.xy+=(uv-.5)*size*vec2(1.,mix(.165,1.,uStack));
        gl_Position=projectionMatrix*mv;
        vLife=vec3(life,seed.z,-mv.z);
        vUV=uv;
      }`,
    fragmentShader:`
      varying vec2 vUV; varying vec3 vLife; uniform float uClock,uStack,uNight; uniform sampler2D uNoise;
      void main(){
        vec2 st=vUV+vLife.y;
        float a=texture2D(uNoise,st*.83+vec2(-.017,.014)*uClock).r;
        float b=texture2D(uNoise,st*2.7-uClock*.011).r;
        float opacity=smoothstep(.04,.44,.49-distance(vUV,vec2(.5))+(a-.5)*.49+(b-.5)*.19);
        float life=uStack>.5?sin(3.14159*vLife.x):1.;
        float fade=smoothstep(2.,11.,vLife.z)*(1.-smoothstep(127.+99.*uStack,239.+181.*uStack,vLife.z));
        vec3 fogCol=mix(vec3(.44,.49,.48),vec3(.143,.126,.112),uStack)*(.73+.52*a);
        fogCol=mix(fogCol,fogCol*vec3(.19,.29,.45),uNight);
        gl_FragColor=vec4(fogCol,opacity*life*fade*mix(.28,.44,uStack));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;scene.add(mesh);
}

export function welding(a,sources){
  const {scene,rand,animations}=a,vertices=[],spray=[];
  for(const [x,y,z] of sources)for(let k=0;k<69;k++){
    const angle=rand()*TAU,speed=.7+rand()*2.9,dy=2.2+rand()*5.31,phase=rand();
    for(let j=0;j<=1;j++){
      vertices.push(x,y,z);spray.push(sin(angle)*speed,dy,cos(angle)*speed,phase+j*2);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('spray',new T.Float32BufferAttribute(spray,4));
  const time={value:0};animations.push(t=>time.value=t);
  const mat=new T.ShaderMaterial({uniforms:{uTime:time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 spray; uniform float uTime; varying float intensity;
      void main(){
        float life=max(0.,fract(fract(spray.w)+uTime*.68)-step(1.5,spray.w)*.018);
        float t=life*1.48;
        vec3 p=position+spray.xyz*t;
        p.y-=4.9*t*t;
        intensity=(1.-life)*(1.-life)*smoothstep(.0,.11,p.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float intensity;void main(){gl_FragColor=vec4(2.6,.53+.76*intensity,.053,intensity);}`});
  scene.add(new T.LineSegments(g,mat));
}

function foundry(a){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,sign,lamp,silo,depot,chimney,
    triangle,boulder,occlusion,animations,obstacle,painted,landscape,between,rand,pick,weather,X,Z,lights,night}=a;
  const smoke=[],hot=[],heat=[];
  function furnace(x,z,yaw,collide=false){
    begin(x,z,yaw);
    const ochre=0xc75b29,scale=0x5c5145;
    // Blast furnace profile from the hearth up to the throat.
    const profile=[[0,4.52],[2.43,4.56],[6.36,5.21],[10.22,5.14],[21,3.54],[24,3.56],[26.5,1.97]];
    for(let i=1;i<profile.length;i++){
      const [y0,r0]=profile[i-1],[y1,r1]=profile[i];
      rod(0,y0,0,0,y1,0,r0,i===2?rust:scale,17,r1/r0);
      rod(0,y1,0,0,y1+.33,0,r1+.19,iron,17);
    }
    for(let k=0;k<8;k++){
      const u=sin(k*PI/4),v=cos(k*PI/4);
      rod(u*4.86,5,v*4.86,u*4.89,12,v*4.89,.205,iron,5);
      rod(u*3.1,14.13,v*3.1,u*2.7,27.7,v*2.7,.28,iron,5);
    }
    for(let h of [6.8,13.4,22.55]){
      const r=h<10?6.42:h<16?5.93:4.97;
      rod(0,h,0,0,h+.25,0,r,steel,16);
      for(let j=0;j<12;j++){
        const t=j*TAU/12;
        rod(sin(t)*r,h,cos(t)*r,sin(t)*r,h+1.43,cos(t)*r,.062,amber,4);
        rod(sin(t)*r,h+1.39,cos(t)*r,sin(t+PI/6)*r,h+1.39,cos(t+PI/6)*r,.062,amber,4);
      }
    }
    for(let s of [-1,1]){
      rod(s*1.35,25.9,0,s*2.39,29,0,.84,0x645f52,9);
      rod(s*2.39,29,0,s*7.61,29,0,.84,0x645f52,9);
      rod(s*7.61,29,0,s*10.4,8,-2.16,.83,0x756255,9);
      rod(s*10.4,8,-2.16,s*9.41,6.12,-2.16,.86,0x756255,9);
      rod(s*9.41,6.12,-2.16,s*3.93,6.12,-2.16,.84,0x645f52,9);
      rod(s*7.53,6.12,-2.16,s*7.33,6.12,-2.16,.97,iron,9);
      box(s*4.17,5.3,4.11,.48,10.6,.57,iron);
      box(s*4.17,3.84,4.11,.52,.65,.6,amber);
      bulb(s*3.1,7.14,5.63,.32,0xff9832);
    }
    // Tap hole, trough and glare from the coke bed.
    box(0,2.1,4.57,5.3,4.21,.93,iron);
    box(0,2.28,5.09,4.34,2.81,.22,black);
    box(0,4.34,5.63,6.53,.39,2.47,steel);
    const flameX=X(0,5.25),flameZ=Z(0,5.25);
    heat.push([flameX,flameZ,yaw]);
    lights.spill(X(0,7.56),Z(0,7.56),13,0xff5711,1.41);
    hot.push([flameX,1.7,flameZ]);
    sign(14,0,9.33,5.26,6.24,1.63);
    bulb(0,27.55,0,.27,0xfb3010);
    smoke.push([x,27.7,z,15.2]);
    occlusion(0,0,11.31,9.65,.97);
    if(collide){
      obstacle(x,z,5.41);
      for(let k of [-1,1])obstacle(X(k*4.2,4.11),Z(k*4.2,4.11),.67);
    }
  }
  function stacks(x,z,h){
    chimney(x,z,h,2.53);smoke.push([x,h+.33,z,11.8]);
    begin(x,z,0);
    for(let k of [-1,1])rod(k*.52,0,2.69,k*.52,h,1.94,.085,steel,4);
    for(let j=1;j<h;j+=1.17)box(0,j,2.69-j/h*.75,1.16,.084,.093,steel);
  }
  function pipeRack(x,z,a,span,active=true){
    begin(x,z,a);
    for(let s of [-1,1]){
      const u=s*span/2;
      for(let k of [-1,1]){
        box(u,5.09,k*1.73,.42,10.2,.39,iron);
        box(u,1.02,k*1.73,.79,2,.77,0x725f51);
        for(let j=0;j<3;j++)rod(u,j*2.6+1.79,k*1.73,u,j*2.6+4.39,-k*1.73,.1,rust,4);
      }
      box(0,9.22,1.77*s,span+.53,.59,.37,iron);
      box(0,12.19,1.77*s,span+.53,.37,.31,rust);
      for(let j=0;j<14;j++){
        const t=-span*.5+j*span/14;
        rod(t,j%2?9.31:12.24,s*1.77,t+span/14,j%2?12.24:9.31,s*1.77,.122,rust,4);
      }
    }
    for(let k of [-1,0,1]){
      const clr=k?steel:0x9a7043;
      rod(-span*.5,10.27,k*1.21,span*.5,10.27,k*1.21,.55,clr,9);
      for(let j=-3;j<=3;j++)rod(j*span/7,10.27,k*1.21,j*span/7+.22,10.27,k*1.21,.65,iron,9);
    }
    if(active){
      box(0,10.7,1.97,10.87,2.07,.26,black);
      sign(15,0,10.7,2.13,10.74,2.01);
      for(let k of [-1,1]){
        bulb(5*k,8.85,1.56,.31,0xff9548);
        lights.spill(X(k*5,1.5),Z(k*5,1.5),11,0xff8244,night?.63:.23);
      }
    }
  }
  function railway(x,z,len){
    begin(x,z);
    for(let k of [-1,1]){
      box(1.17*k,.19,0,.17,.22,len,steel);
      box(1.17*k,.33,0,.21,.122,len,0xbec5ba);
    }
    for(let i=-len*.5;i<len*.5;i+=1.24)box(0,.044,i,3.77,.148,.34,0x513f33);
    for(let i=-len*.5+7;i<=len*.5-7;i+=13.1){
      box(0,1.29,i,3.07,.69,12.44,iron);
      box(0,2.76,i,3.55,2.61,11.78,pick([0x813922,0x7d6547,0x4c4845]));
      box(0,4.14,i,3.78,.28,12.19,iron);
      for(let k of [-1,1]){
        for(let j=-3;j<=3;j++)box(k*1.83,2.84,i+1.71*j,.137,2.66,.14,steel);
        for(let l of [-1,1])rod(1.01*k,.8,i+4.89*l,k*1.39,.8,i+4.89*l,.55,black,8);
      }
      for(let k=-2;k<=2;k++)boulder(0,4.09,i+2.06*k,1.74,between(.58,1.53),1.72,0x282929);
      occlusion(0,i,4.6,8.9,.94);
    }
  }
  if(track){
    furnace(-21,-32,1.14);furnace(-23,-77,1.19);furnace(28,27,-1.02);
    railway(14.5,-39,132);
    for(let k=0;k<4;k++)silo(25+8*k,-51,between(19,24),3.42);
    for(let k=0;k<3;k++)stacks(25+9*k,-91-k*6,39+k*7);
    for(let z of [-17,-59,-104,49])pipeRack(0,z,0,23.71);
    for(let i=91;i<n-67;i+=50){
      const p=sample(i);
      pipeRack(p.x,p.z,p.yaw,25.6,i%3!==0);
    }
    batch(painted);
    for(let i=97;i<n-60;i+=18){
      const k=i%4===1?-1:1,p=sample(i,k*26);
      if(!clear(p.x,p.z,13))continue;
      if(i%5===0)furnace(p.x,p.z,p.yaw-k*PI/2);
      else if(i%3===0)stacks(p.x,p.z,between(24,49));
      else silo(p.x,p.z,between(6,21),between(3.21,7.41));
    }
  }else{
    furnace(-23,19,1.03,true);furnace(27,17,-1.04,true);
    furnace(-27,-27,.71,true);furnace(28,-26,-.77,true);
    for(let z of [-40,34]){
      pipeRack(0,z,0,36);
      for(let k of [-1,1])for(let n of [-1,1])obstacle(k*18,z+n*1.73,.64);
    }
    for(let x of [-80,80]){
      for(let k of [-1,1]){
        stacks(x,k*15,between(29,48));obstacle(x,k*15,2.58);
        silo(k*19,x,11.71,4.81);obstacle(k*19,x,4.84);
      }
    }
    for(let k of [-1,1])railway(k*110,0,134);
  }
  batch(painted);
  for(let i=0;i<39;i++){
    const y=i*TAU/39,x=cx+sin(y)*(rx+38),z=cz+cos(y)*(rz+38);
    if(!clear(x,z,21))continue;
    if(i%3===0)depot(x,z,y+PI);
    else if(i%3===1){
      for(let j of [-7,0,7])silo(x+cos(y)*j,z-sin(y)*j,between(12,26),3.25);
    }else{
      stacks(x,z,between(32,59));
      stacks(x+7.61,z-2.7,between(24,49));
    }
  }
  batch(painted,false);
  const fire=new T.MeshBasicMaterial({vertexColors:true});
  const heatTime={value:0};
  fire.onBeforeCompile=shader=>{
    shader.uniforms.uFurnaceNoise={value:tex};
    shader.uniforms.uHeatTime=heatTime;
    shader.vertexShader='varying vec3 vHotFace;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vHotFace=position;');
    shader.fragmentShader='varying vec3 vHotFace; uniform float uHeatTime; uniform sampler2D uFurnaceNoise;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec2 throat=vec2(vHotFace.x+vHotFace.z,vHotFace.y);
      float swirl=texture2D(uFurnaceNoise,throat*.21-vec2(.03,.27)*uHeatTime).r;
      float coal=texture2D(uFurnaceNoise,throat*.56+vec2(.0,.32)*uHeatTime+swirl*.11).r;
      float fireBed=smoothstep(.22,.62,swirl*.66+coal*.42-.13*(vHotFace.y-2.));
      diffuseColor.rgb*=vec3(.21+.83*fireBed,.043+fireBed,.013+.93*fireBed*fireBed);
      `);
  };
  for(let [x,z,r] of heat){
    begin(x,z,r);
    box(0,2.09,0,3.66,2.21,.12,0xff5d0c);box(0,1.93,.079,2.93,1.48,.13,0xffcc58);
    for(let j=-3;j<=3;j++)box(j*.47,1.36,.274,.14,1.17,.169,0xff4610);
  }
  batch(fire,false);
  animations.push(t=>{
    heatTime.value=t;fire.color.setRGB(3.34+sin(7.71*t)*.46,1.74+.37*sin(16.1*t),.93);
  });
  welding(a,hot);vapour(a,smoke,true);
}
function redwood(a){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,sign,lamp,lodge,forest,ridges,
    triangle,boulder,occlusion,animations,obstacle,painted,landscape,between,rand,pick,weather,X,Z,lights,night}=a;
  const bark=0x66371f,cut=0xc9975e,cedar=0x91512b,green=0x364431;
  const crowns=[],reserved=[],fog=[],windows=[];
  function millYard(x,z,yaw,collide=false){
    begin(x,z,yaw);
    reserved.push([x,z,7.56]);
    for(let row=0;row<4;row++){
      for(let j=0;j<5-row;j++){
        const u=(j-(4-row)*.5)*.81,y=.41+row*.697,len=between(4.44,5.25);
        const tint=pick([bark,0x714225,0x623319,0x895432]);
        rod(-len,y,u,len,y,u,.406,tint,9);
        for(let k of [-1,1]){
          rod(k*len,y,u,k*(len+.043),y,u,.33,cut,8);
          rod(k*(len+.044),y,u,k*(len+.071),y,u,.147,0x9b622f,7);
        }
      }
    }
    for(let k of [-1,1]){
      box(k*2.99,2.88,0,.127,.056,.97,iron);
      for(let s of [-1,1])rod(k*2.99,2.92,s*.26,k*2.99,.16,s*2.17,.094,iron,4);
    }
    if(collide)for(let k of [-3.38,0,3.38])obstacle(X(k,0),Z(k,0),2.02);
    occlusion(0,0,7.37,3.43,.93);
  }
  function lookout(x,z,yaw,collide=false){
    begin(x,z,yaw);reserved.push([x,z,12.6]);
    for(let s of [-1,1]){
      for(let k of [-1,1]){
        rod(3.21*s,0,3.21*k,2.48*s,15.31,2.48*k,.349,bark,7,.82);
        box(s*3.21,.57,k*3.21,.83,1.14,.86,0x5b5751);
        for(let j=0;j<3;j++){
          const r=3.21-.242*j;
          rod(r*s,.31+j*4.82,r*k,(r-.24)*s,5.13+j*4.82,-(r-.24)*k,.142,cedar,5);
          rod(r*s,.31+j*4.82,r*k,-(r-.24)*s,5.13+j*4.82,(r-.24)*k,.134,bark,5);
        }
        if(collide)obstacle(X(3.21*s,3.21*k),Z(3.21*s,3.21*k),.61);
      }
      for(let j=0;j<13;j++){
        const t=-4.5+j*.75;
        box(t,15.91,4.52*s,.095,1.28,.116,bark);
        box(4.52*s,15.91,t,.098,1.28,.116,bark);
      }
      box(0,16.57,4.52*s,9.21,.142,.131,cut);
      box(4.52*s,16.57,0,.141,.15,9.21,cut);
      box(0,14.61,4.12*s,9.24,.39,.39,bark);
      box(0,17.29,3.18*s,6.42,1.86,.18,0x243b3d);
      box(3.18*s,17.29,0,.18,1.86,6.42,0x243b3d);
      for(let j=-2;j<=2;j++){
        box(j*1.53,17.44,3.32*s,.14,2.17,.14,bark);
        box(3.32*s,17.44,j*1.53,.14,2.17,.14,bark);
      }
    }
    for(let level=0;level<4;level++){
      const direction=level%2?-1:1;
      box(0,level*3.73,-2.16*direction,3.41,.2,1.19,bark);
      for(let i=0;i<13;i++)box(.83*direction,.27+i*.287+3.73*level,(-2.01+i*.34)*direction,1.46,.153,.44,0x876142);
      rod(1.64*direction,1.08+level*3.73,-2.19*direction,1.64*direction,4.81+level*3.73,2.19*direction,.091,cut,4);
    }
    box(0,15.07,0,9.36,.41,9.36,bark);box(0,15.93,0,6.54,1.37,6.54,cedar);
    box(0,18.64,0,8.35,.41,8.35,bark);
    rod(0,18.82,0,0,20.86,0,6.34,weather===3?ivory:green,4,.09);
    rod(0,20.61,0,0,25.8,0,.083,steel,4);
    for(let k=0;k<4;k++)box(0,25.4-k*.53,0,1.04+k*.23,.061,.11,steel);
    sign(14,0,14.62,4.71,7.42,1.71);
    bulb(0,25.86,0,.24,0xff293a);bulb(0,14.03,4.3,.28,0xffda8c);
    if(night)windows.push([x,z,yaw]);
    occlusion(0,0,8.91,8.91,.73);
  }
  if(track){
    lookout(23,-33,-.77);millYard(-14.63,-26,1.46);millYard(-15.27,-39,1.34);
    millYard(13.67,-12,1.46);lodge(31,2,-1.47);reserved.push([31,2,11]);
    for(let i=78;i<n-48;i+=41){
      const s=i%2?1:-1,p=sample(i,21.63*s);
      if(!clear(p.x,p.z,9))continue;
      if(i%5===0)lookout(p.x,p.z,p.yaw-PI/2*s);
      else if(i%7===0){lodge(p.x,p.z,p.yaw-PI/2*s);reserved.push([p.x,p.z,11])}
      else millYard(p.x,p.z,p.yaw+PI/2);
    }
  }else{
    lookout(25,17,-1.02,true);lookout(-67,-42,.86,true);
    lodge(-30,-25,.89,true);lodge(-23,78,2.37,true);
    for(const [x,z,r] of [[-16,22,1.45],[36,-22,-.51],[20,38,.44],[72,27,1.21],[-73,27,-.82],[29,-71,.09]])millYard(x,z,r,true);
  }
  batch(painted);
  if(windows.length){
    for(const [x,z,yaw] of windows){
      begin(x,z,yaw);
      for(let s of [-1,1])for(let i=-2;i<2;i++){
        box(i*1.53+.76,17.62,3.287*s,1.29,1.53,.074,0xffc674);
        box(3.287*s,17.62,i*1.53+.76,.074,1.53,1.29,0xffc674);
      }
    }
    batch(new T.MeshBasicMaterial({vertexColors:true}),false);
  }

  // Fluted old-growth trunks. Uneven buttress roots taper into a fluted
  // bole and the canopy is carried by the larger live branches.
  const wood=painted.clone();wood.side=T.DoubleSide;
  wood.onBeforeCompile=shader=>{
    shader.uniforms.uNoise={value:tex};
    shader.vertexShader='varying vec3 vTrunk;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vTrunk=position;');
    shader.fragmentShader='varying vec3 vTrunk; uniform sampler2D uNoise;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvB=vec2(vTrunk.x+vTrunk.z,vTrunk.y);
      float swirl=texture2D(uNoise,uvB*vec2(.07,.04)).r;
      vec3 grain=texture2D(uNoise,uvB*vec2(.23,.017)+swirl*.019).rgb;
      float bark=smoothstep(.33,.64,grain.r*.86+.14*grain.g);
      diffuseColor.rgb*=.46+.76*bark+.51*grain.b;
      float moss=1.-smoothstep(-.4,1.43,vTrunk.y+(swirl-.5)*6.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.081,.017)*(.4+grain.g),moss*.71);
      `);
  };
  function giant(x,z,h,r,solid=false){
    begin(x,z,rand()*TAU);
    const color=pick([0x713821,0x833f24,0x633520,0x8c4a29]),rings=[],count=11;
    const tilt=between(-.045,.045);
    for(let j=0;j<count;j++){
      const s=sin(j*TAU/count),c=cos(j*TAU/count),k=between(.86,1.12);
      rings.push([[-.16,between(1.14,1.76)],[1.41,1.1],[h*.17,.95],[h*.5,.69],[h*.83,.33],[h,.037]]
        .map(([y,v])=>[X(r*v*k*s+tilt*y,r*v*k*c),y,Z(r*v*k*s+tilt*y,r*v*k*c)]));
    }
    for(let i=0;i<count;i++){
      const p=rings[i],q=rings[(i+1)%count],shade=between(.76,1.21);
      for(let j=0;j<p.length-1;j++){
        const low=(j?.89:.28)*shade;
        triangle(p[j],q[j],q[j+1],color,low,low,shade);
        triangle(p[j],q[j+1],p[j+1],color,low,shade,shade);
      }
    }
    for(let j=0;j<5;j++){
      const y=h*between(.34,.69),l=r*between(1.48,2.63),t=j*2.46;
      rod(y*tilt,y,0,y*tilt+sin(t)*l,y+between(.33,1.38),cos(t)*l,r*.138,color,4,.26);
    }
    crowns.push([X(h*tilt*.6,0),Z(h*tilt*.6,0),h*.82,h*.29,r*between(3.38,5.11)]);
    for(let j=0;j<2;j++){
      const b=j*PI+h*.48;
      crowns.push([x+sin(b)*r*1.5,z+cos(b)*r*1.5,h*.45,h*.39,r*2.84]);
    }
    occlusion(0,0,r*3.53,r*3.53,.89);
    if(solid)obstacle(x,z,r*1.22);
  }
  const open=(x,z)=>reserved.every(([u,v,r])=>(x-u)**2+(z-v)**2>(r+1.5)**2);
  if(track){
    for(let i=0;i<n;i+=5){
      const k=i%2?1:-1,p=sample(i,k*between(15.06,22.64));
      if(clear(p.x,p.z,4.2)&&open(p.x,p.z))giant(p.x,p.z,between(28,52),between(1.06,2.28));
      if(i%15===0)fog.push([p.x-k*8*cos(p.yaw),between(1.34,1.8),p.z+k*8*sin(p.yaw),between(24,44)]);
    }
  }else{
    for(const [x,z] of [[-12,32],[-28,23],[16,23],[-36,17],[34,23],[25,-23],[14,-28],[34,-14],
      [-17,-21],[-40,-14],[-15,-44],[70,-33],[-31,-76],[-15,82],[72,14],[19,81],[-71,41],[-76,-22]])giant(x,z,between(29,48),between(1.59,2.52),true);
    for(let i=0;i<24;i++){
      const r=between(27,98);
      fog.push([sin(i*2.4)*r,1.54,cos(i*2.4)*r,between(24,51)]);
    }
    for(let i=0;i<86;i++){
      const t=i*TAU/86,r=between(105,132);
      giant(r*sin(t),r*cos(t),between(29,61),between(1.55,2.63));
    }
  }
  batch(wood);
  // Sword ferns and patches of bracken on the forest floor.
  begin();
  for(let i=0;i<420;i++){
    const u=track?sample(floor(rand()*n),(i%2?1:-1)*between(11.9,16.7)):
      {x:between(-93,93),z:between(-93,93)};
    if(track&&!clear(u.x,u.z,.76))continue;
    if(!track&&min(abs(u.x),abs(u.z),abs(hypot(u.x,u.z)-62))<8.76)continue;
    const s=between(.55,1.42),clr=pick([0x617233,0x3a571d,0x6a7527,0x496127]);
    for(let j=0;j<9;j++){
      const t=j*2.4,l=between(.5,1.11)*s;
      const f=[u.x,0,u.z],q=[u.x+sin(t)*l,l*.72,u.z+cos(t)*l];
      const edge=k=>[u.x+sin(t)*l*.51+cos(t)*k*.11*s,l*.78,u.z+cos(t)*l*.51-sin(t)*k*.11*s];
      triangle(f,edge(-1),q,clr,.21,.76,1.3);triangle(f,q,edge(1),clr,.21,1.01,.92);
    }
  }
  const ferns=landscape.clone();ferns.side=T.DoubleSide;batch(ferns,false);
  forest(crowns,reserved);
  vapour(a,fog,false);
}
function solar(a){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,sign,lamp,silo,
    triangle,boulder,occlusion,animations,obstacle,painted,landscape,between,rand,pick,weather,X,Z,lights,night}=a;
  const chalk=0xe7e6df,aluminum=0xa7adb2,cobalt=0x284b69;
  const point=(x,y,z)=>[X(x,z),y,Z(x,z)];
  const turbines=[],panels=[],uvs=[];
  function farm(x,z,a,rows=1,solid=false){
    begin(x,z,a);
    for(let i=0;i<rows;i++){
      const z0=(i-(rows-1)*.5)*5.97,slope=between(.45,.58),r=2.14;
      const p=(u,v)=>point(u,2.1+v*sin(slope),z0-v*cos(slope));
      const corners=[p(-6.48,-r),p(6.48,-r),p(6.48,r),p(-6.48,r)];
      for(let j of [0,1,2,2,3,0]){
        panels.push(...corners[j]);uvs.push(j===0||j===3?0:1,j<2?0:1);
      }
      for(let k of [-1,1]){
        box(0,2.1+k*r*sin(slope),z0-k*r*cos(slope),13.1,.135,.141,aluminum);
        box(k*4.2,1.05,z0,.195,2.1,.21,steel);
        rod(k*4.2,.72,z0,k*4.2,2.1+1.79*sin(slope),z0-1.79*cos(slope),.09,steel,4);
      }
      for(let k=-3;k<=3;k++)rod(k*2.159,2.1-r*sin(slope),z0+r*cos(slope),
        k*2.159,2.1+r*sin(slope),z0-r*cos(slope),.063,aluminum,4);
      occlusion(0,z0,9.34,3.8,.76);
      if(solid)for(let k of [-4.62,-1.54,1.54,4.62])obstacle(X(k,z0),Z(k,z0),1.85);
    }
  }
  function photovoltaic(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(panels,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.computeVertexNormals();
    const silicon=new T.MeshStandardMaterial({roughness:.19,metalness:.43,envMapIntensity:.91,side:T.DoubleSide});
    silicon.onBeforeCompile=shader=>{
      shader.uniforms.uNoise={value:tex};
      shader.uniforms.uDay=lights.day;
      shader.vertexShader='varying vec2 vPanel;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n vPanel=uv;');
      shader.fragmentShader='varying vec2 vPanel; uniform sampler2D uNoise; uniform float uDay;\n'+shader.fragmentShader.replace(
        '#include <map_fragment>',`
        vec2 modules=vPanel*vec2(12.,2.);
        vec2 cells=vPanel*vec2(60.,20.);
        vec2 aa=fwidth(cells);
        vec2 edge=abs(fract(cells)-.5);
        vec2 seam=abs(fract(modules)-.5);
        float micro=1.-smoothstep(.09,.68,max(aa.x,aa.y));
        float line=smoothstep(.424,.493,max(edge.x,edge.y))*micro;
        float frame=smoothstep(.469,.498,max(seam.x,seam.y));
        float bevel=smoothstep(.748,.94,edge.x+edge.y)*micro;
        float variation=texture2D(uNoise,(floor(cells)+.5)/512.).b;
        vec3 base=mix(vec3(.006,.021,.047),vec3(.029,.086,.165),variation);
        diffuseColor.rgb=mix(base,vec3(.36,.43,.48),max(.33*line,max(.54*bevel,frame*.81)));
        totalEmissiveRadiance+=vec3(.033,.087,.159)*(.22+.78*uDay)*vPanel.y;
        `);
    };
    const cells=new T.Mesh(g,silicon);cells.castShadow=true;cells.receiveShadow=true;scene.add(cells);
  }
  function windmill(x,z,h,yaw,collide=false){
    begin(x,z,yaw);
    const scale=h/37;
    rod(0,0,0,0,h,0,1.45*scale,chalk,11,.47);
    rod(0,.01,0,0,h*.089,0,1.48*scale,cobalt,11,.96);
    rod(0,h*.11,0,0,h*.127,0,1.42*scale,amber,11,.99);
    box(0,h,0,2.09*scale,2.11*scale,5.2*scale,chalk);
    box(0,h+.25,-2.61*scale,1.56*scale,.82*scale,.16,iron);
    rod(0,h,2.5*scale,0,h,3.3*scale,.78*scale,steel,9);
    bulb(0,h+1.23*scale,-1.77*scale,.24,0xff3d21);
    occlusion(0,0,4.76*scale,5.16*scale,.88);
    turbines.push({x:X(0,3.31*scale),z:Z(0,3.31*scale),yaw,h,scale,start:rand()*TAU});
    if(collide)obstacle(x,z,1.48*scale);
  }
  function rotors(){
    // One airfoil mesh shared by every tower. The instances only rotate
    // around their hub, at a constant tip speed for differently sized blades.
    const xyz=[],rgb=[],tint=new T.Color();
    function tri(a,b,c,color){
      tint.set(color);xyz.push(...a,...b,...c);
      for(let k=0;k<3;k++)rgb.push(tint.r,tint.g,tint.b);
    }
    for(let j=0;j<3;j++){
      const c=cos(j*TAU/3),s=sin(j*TAU/3);
      const at=(u,h,z)=>[c*u+s*h,-s*u+c*h,z];
      const sections=[[.25,.25,-.28,0],[2.43,.46,-.53,.1],[4.71,.59,-1.07,.21],[12.32,.42,-.57,.14],
        [16.12,.09,-.52,.04],[17.72,-.13,-.37,.03]];
      for(let k=0;k<sections.length-1;k++){
        const [h0,x0,y0,t0]=sections[k],[h1,x1,y1,t1]=sections[k+1];
        const p=at(x0,h0,0),q=at(y0,h0,t0),r=at(y1,h1,t1),v=at(x1,h1,0);
        const color=k===4?0xbb4435:chalk;
        tri(p,q,r,color);tri(p,r,v,color);
        const rib0=at((x0+y0)*.5,h0,t0+.13),rib1=at((x1+y1)*.5,h1,t1+.13);
        tri(q,rib0,rib1,color);tri(q,rib1,r,color);
        tri(rib0,p,v,color);tri(rib0,v,rib1,color);
      }
    }
    for(let i=0;i<14;i++){
      const t=i*TAU/14,v=(i+1)*TAU/14;
      tri([cos(t),sin(t),.27],[cos(v),sin(v),.27],[0,0,1.71],chalk);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();
    const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.48,metalness:.09});
    const inst=new T.InstancedMesh(g,mat,turbines.length);
    inst.castShadow=true;inst.frustumCulled=false;inst.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const dummy=new T.Object3D();
    const tick=t=>{
      turbines.forEach(({x,z,h,yaw,scale,start},i)=>{
        dummy.position.set(x,h,z);dummy.rotation.set(0,yaw,start-.89*t/scale,'YXZ');
        dummy.scale.setScalar(scale);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate=true;
    };
    tick(0);scene.add(inst);animations.push(tick);
  }
  function dish(x,z,yaw,r,solid=false){
    begin(x,z,yaw);
    const h=r*1.14,az=between(.48,.98),D=(u,v,d)=>[u,h+v*cos(az)+d*sin(az),d*cos(az)-v*sin(az)];
    const P=(u,v,d)=>point(...D(u,v,d));
    const on=(t,ring)=>P(ring*sin(t),ring*cos(t),ring*ring*.36/r);
    rod(0,-.08,0,0,h*.67,0,r*.31,chalk,12,.78);
    rod(0,h*.63,0,0,h*.72,0,r*.32,cobalt,14);
    rod(0,h*.7,0,0,h*.88,0,r*.256,steel,12,.86);
    box(0,h*.92,0,.81*r,.18*r,.46*r,ivory);
    for(let i=0;i<24;i++){
      const t=i*TAU/24,f=(i+1)*TAU/24;
      for(let j=0;j<4;j++){
        const a=on(t,j*r/4),b=on(t,(j+1)*r/4),c=on(f,(j+1)*r/4),d=on(f,j*r/4);
        triangle(a,b,c,chalk,.83,.97,.94);triangle(a,c,d,chalk,.83,.94,.87);
      }
      const A=D(sin(t)*r,cos(t)*r,.36*r),B=D(sin(f)*r,cos(f)*r,.36*r);
      rod(...A,...B,.094,steel,5);
      if(i%2===0)rod(...D(0,0,-r*.23),...A,.079,steel,4);
      if(i%6===0)rod(...A,...D(0,0,r*.87),.086,iron,5);
    }
    rod(...D(0,0,r*.76),...D(0,0,r*.93),r*.074,cobalt,9,.78);
    bulb(...D(0,0,r*.96),.22,0xff412a);
    sign(14,0,h*.39,r*.296,r*.44,r*.143);
    occlusion(0,0,r*.98,r*.93,.81);
    if(solid)obstacle(x,z,r*.32);
  }
  if(track){
    windmill(-21,-37,38,.44);windmill(30,-75,45,-.58);
    windmill(-30,20,47,.23);
    dish(26,-29,-.73,12.41);
    dish(-25,-84,.62,11.31);
    for(let i=0;i<n;i+=11){
      for(let s of [-1,1]){
        const p=sample(i,s*18.51);
        if(!clear(p.x,p.z,6.8)||abs(p.x)<39&&abs(p.z)<97&&i%22===0)continue;
        farm(p.x,p.z,p.yaw+PI/2,s===1?2:1);
      }
    }
    for(let i=89;i<n-55;i+=41){
      const s=i%2?1:-1,p=sample(i,s*34.8);
      if(!clear(p.x,p.z,16))continue;
      if(i%3===0)dish(p.x,p.z,p.yaw-PI/2*s,11.86);
      else windmill(p.x,p.z,between(31.3,52),between(-.48,.5));
    }
  }else{
    for(let [x,z,r] of [[15,19,.23],[-22,31,1.08],[35,-26,.6],[-24,-35,-.84],
      [80,26,-.62],[-74,-16,.62],[-74,32,.5],[28,-76,.4],[-28,77,.61]])farm(x,z,r,1,true);
    for(let [x,z,h] of [[-36,20,39],[39,17,45],[18,-41,33],[-80,13,39],[19,80,43]])windmill(x,z,h,.19,true);
    dish(-16,17,.81,9.6,true);dish(-34,-18,1.13,11.2,true);
    dish(73,-29,-1.19,13.13,true);
  }
  const alloy=painted.clone();alloy.side=T.DoubleSide;alloy.onBeforeCompile=painted.onBeforeCompile;
  alloy.roughness=.53;alloy.metalness=.16;
  batch(alloy);
  for(let i=0;i<34;i++){
    const t=i*TAU/34,r=between(24,60);
    const x=cx+sin(t)*(rx+r),z=cz+cos(t)*(rz+r);
    if(!clear(x,z,16))continue;
    if(i%6===0)dish(x,z,t+PI,between(9.2,16.3));
    else windmill(x,z,between(32,56),between(-.63,.37));
    if(i%2)farm(x+sin(t)*19,z+cos(t)*19,t+PI,4);
  }
  batch(alloy,false);photovoltaic();rotors();
  begin();
  for(let i=0;i<74;i++){
    const t=i*TAU/74,r=between(102,170);
    const x=cx+sin(t)*(rx+r),z=cz+cos(t)*(rz+r);
    boulder(x,-6,z,between(24,58),between(13,44),between(29,62),pick([0x8e7c70,0x92725e,0x847d7d]));
  }
  batch(landscape,false);
}
