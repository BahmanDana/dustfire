import * as T from 'three';
import {vapour,welding} from './frontiers.js';
import {metro} from './metro.js';

const {sin,cos,hypot,PI,max,min,abs,atan2,floor}=Math,TAU=PI*2;
const steel=0x6f7776,iron=0x31383e,black=0x171b22,rust=0xa44927,amber=0xf6a833,ivory=0xdedbc8;
export function buildExpedition(a){
  [osaka,glacier,sahara,islands,metro,caldera][a.map-9](a);
}


// Petals and drifting cinders use one GPU batch around the full play area.
function drift(a,ember=false){
  const {scene,cx,cz,rx,rz,rand,time,track,n,sample}=a;
  const xyz=[],seeds=[],count=track?4900:2800;
  for(let i=0;i<count;i++){
    const p=track?sample(floor(rand()*n),(rand()-.5)*36):{x:cx+(rand()-.5)*rx*2,z:cz+(rand()-.5)*rz*2};
    xyz.push(p.x,rand()*19,p.z);seeds.push(rand());
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('seed',new T.Float32BufferAttribute(seeds,1));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:ember?T.AdditiveBlending:T.NormalBlending,
    uniforms:{uTime:time,uEmber:{value:ember?1:0},uDark:a.lights.darkness},
    vertexShader:`
      uniform float uTime,uEmber;attribute float seed; varying vec2 vMotion;
      void main(){
        float life=fract(position.y/19.+uTime*(.047+seed*.046));
        vec3 p=position;p.y=mix(1.-life,life,uEmber)*19.;
        p.x+=sin(seed*33.+uTime*1.27)+life*3.1;p.z+=sin(seed*27.+uTime*.68)*1.8;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((92.+seed*47.)/-mv.z,1.,11.);
        vMotion=vec2(sin(life*3.14159)*(1.-smoothstep(32.,107.,-mv.z)),seed);
      }`,
    fragmentShader:`
      uniform float uTime,uEmber,uDark; varying vec2 vMotion;
      void main(){
        vec2 q=gl_PointCoord-.5;
        q.x+=sin(vMotion.y*18.+uTime)*q.y*.64;
        float opacity=(1.-smoothstep(.17,.48,length(q*vec2(1.43,1.))))*vMotion.x;
        vec3 bloom=mix(vec3(.99,.31,.49),vec3(1.,.79,.81),vMotion.y)*(1.-uDark*.71);
        gl_FragColor=vec4(mix(bloom,vec3(2.2,.37,.017),uEmber),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Points(g,mat);mesh.frustumCulled=false;scene.add(mesh);
}

function osaka(a){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,sign,lamp,ridges,
    triangle,boulder,occlusion,animations,obstacle,painted,landscape,between,rand,pick,lights,breakables,X,Z}=a;
  const red=0xb3251b,beam=0x5d291d,tile=0x243b3b,gold=0xd19943;
  const pt=(x,y,z)=>[X(x,z),y,Z(x,z)];
  const lanterns=[];
  function lantern(x,y,z,sz=1){
    rod(x,y+.53*sz,z,x,y+.94*sz,z,.036,black,4);
    for(let s of [-1,1])rod(x,y+s*.45*sz,z,x,y+s*.58*sz,z,.37*sz,black,8);
    lanterns.push([X(x,z),y,Z(x,z),sz]);bulb(x,y-.68*sz,z,.16,0xff8826);
  }
  function torii(x,z,yaw,w=11.36,solid=false){
    begin(x,z,yaw);
    for(let k of [-1,1]){
      rod(w*k,0,0,(w-.39)*k,11.1,0,.66,red,10,.79);
      rod(w*k,0,0,w*k,1.33,0,.77,black,10);
      box(w*k,10.94,0,1.94,.39,1.54,black);
      box(w*k,11.37,0,2.38,.49,1.85,red);
      box(k*(w+1.73),12.28,0,4,.93,1.61,black,0,k*.135);
      box(k*(w+1.73),12.77,0,4,.12,1.7,gold,0,k*.135);
      lantern(w*.61*k,7.46,0,1.29);
      lights.spill(X(k*w*.58,0),Z(k*w*.58,0),13,0xff8041,.91);
      if(solid)obstacle(X(w*k,0),Z(w*k,0),.8);
      occlusion(w*k,0,2.51,2.53);
    }
    box(0,8.94,0,w*2+4.41,.7,.71,red);
    box(0,10.96,0,w*2+3.46,.67,1.04,red);
    box(0,11.98,0,w*2,.99,1.68,black);box(0,12.53,0,w*2,.12,1.7,gold);
    box(0,10.52,0,3.83,2.92,.88,black);sign(0,0,10.51,.49,3.61,1.59);
  }
  function pagoda(x,z,yaw,floors,solid=false){
    begin(x,z,yaw);
    box(0,.61,0,11.72,1.22,11.72,0x6a6561);
    for(let j=0;j<floors;j++){
      const h=1.21+j*5.18,r=5.28-j*.48;
      box(0,h+1.93,0,2*r,3.92,2*r,ivory);
      box(0,h+.23,0,2*r+1,.49,2*r+1,red);
      for(let k of [-1,1]){
        box(0,h+2.01,r*k,2*r,1.96,.14,0x524335);
        box(r*k,h+2.01,0,.14,1.96,2*r,0x524335);
        for(let l=-3;l<=3;l++){
          box(r*l/3,h+1.99,r*k,.158,3.91,.36,red);
          box(r*k,h+1.99,r*l/3,.36,3.91,.158,red);
        }
        lantern(k*r,h+2.83,r+.65,.91);
      }
      const d=r+2.15;
      // Swept ridge and upswept eave corners on each roof tier.
      for(let k=0;k<4;k++){
        begin(x,z,yaw+k*PI/2);
        const vec=t=>[t*d,h+3.77+t*t*1.04,d];
        for(let i=0;i<8;i++){
          const u=i*.25-1,v=u+.25;
          const A=pt(...vec(u)),B=pt(...vec(v)),C=pt(v*.83*d,h+5.33,.81*d),D=pt(u*.83*d,h+5.33,.81*d);
          triangle(A,B,C,tile,.76,.76,1.19);triangle(A,C,D,tile);
          rod(...vec(u),...vec(v),.083,gold,4);
          if(j===floors-1)triangle(D,C,pt(0,h+7.82,0),tile);
        }
      }
      begin(x,z,yaw);
    }
    const top=5.18*floors+3.41;
    rod(0,top,0,0,top+6.01,0,.231,gold,6,.29);
    for(let j=0;j<6;j++)rod(0,top+.73*j,0,0,top+.73*j+.17,0,.79-.09*j,gold,8);
    occlusion(0,0,11.62,11.62,.92);
    if(solid)obstacle(x,z,6.37);
  }
  if(track){
    torii(0,-29,0);pagoda(-31,-47,.68,5);pagoda(29,-17,-.37,3);
    for(let i=88;i<n-30;i+=126){const p=sample(i);torii(p.x,p.z,p.yaw)}
    for(let i=114;i<n-40;i+=79){
      const p=sample(i,(i%2?1:-1)*30);
      if(clear(p.x,p.z,13))pagoda(p.x,p.z,p.yaw,3+i%3);
    }
    for(let side of [-1,1])for(let i=-16;i<57;i+=3){
      const p=sample(i,side*10.8);
      begin(p.x,p.z,p.yaw);box(0,1.24,0,.3,2.49,.33,red);
      for(let h of [1.32,2.23])box(0,h,0,.19,.203,7.19,red);
      box(0,2.52,0,.37,.22,.38,gold);
      if((i+16)%12===0)lantern(0,3.1,0,.73);
    }
  }else{
    torii(0,16,0,14.61,true);torii(0,-41,0,16.9,true);
    pagoda(-31,19,.49,5,true);pagoda(29,-22,-.72,4,true);
    pagoda(-76,-21,.89,3,true);pagoda(37,76,2.21,3,true);
    for(let i=0;i<7;i++){const t=TAU*i/7;pagoda(sin(t)*122,cos(t)*122,t+PI,3+i%3)}
    for(let k of [-1,1])for(let t of [28,42,71])breakables.push([13.5*k,t,'tree',t]);
  }
  const roof=painted.clone();roof.onBeforeCompile=painted.onBeforeCompile;roof.side=T.DoubleSide;
  batch(roof);
  begin();
  for(let [x,y,z,r] of lanterns)rod(x,y-.49*r,z,x,y+.49*r,z,.375*r,0xff5124,10);
  const lampMat=new T.MeshBasicMaterial({vertexColors:true});
  batch(lampMat,false);animations.push(()=>lampMat.color.setScalar(1+lights.darkness.value*1.51));
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d');
  for(let i=0;i<1050;i++){
    const t=rand()*TAU,d=111*Math.sqrt(rand()),x=128+sin(t)*d,y=128+cos(t)*d;
    const r=between(2,15);
    g.fillStyle=pick(['#ffaec3','#bd6179','#ffdeeb','#fac8d3','#e697a7','#f2a9c5']);
    g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
    g.fillStyle='#ffdde9';g.fillRect(x,y,r*.54,r*.52);
  }
  const flowers=new T.CanvasTexture(c);flowers.colorSpace=T.SRGBColorSpace;
  const xyz=[],uv=[];
  function sakura(x,z,h,solid=false){
    begin(x,z,rand()*TAU);rod(0,0,0,.42,h*.68,0,h*.066,beam,7,.54);
    for(let i=0;i<5;i++){
      const t=i*2.39,dx=sin(t)*h*.328,dz=cos(t)*h*.328,y=h*between(.7,1.11);
      rod(.21,h*.43,0,dx,y,dz,.19,beam,5,.36);
      const w=h*.354;
      for(let k=0;k<3;k++){
        const dir=TAU*k/3;
        for(let j of [0,1,2,2,3,0]){
          const u=j===1||j===2?1:0,v=j>1?1:0;
          xyz.push(...pt(dx+cos(dir)*(2*u-1)*w,y+(2*v-1)*w*.67,dz+sin(dir)*(2*u-1)*w));uv.push(u,v);
        }
      }
    }
    if(solid)obstacle(x,z,h*.071);
    occlusion(0,0,h*.62,h*.6,.64);
  }
  if(track){
    for(let i=0;i<n;i+=5)for(let k of [-1,1]){
      const p=sample(i,k*between(14.55,20.78));
      if(clear(p.x,p.z,3.5))sakura(p.x,p.z,between(6.11,11.79));
    }
  }else{
    for(let i=0;i<89;i++){
      const t=i*TAU/89,d=between(106,122);sakura(d*sin(t),d*cos(t),between(7,14));
    }
    for(let [x,z] of [[-13,-15],[13,-16],[-26,37],[33,24],[20,33],[-41,-25],[80,11],[-16,78],[-11,-79],[32,-77]])sakura(x,z,8.78,true);
  }
  batch(painted);
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.computeVertexNormals();
  const bloom=new T.MeshLambertMaterial({map:flowers,side:T.DoubleSide,alphaTest:.49,emissive:0x471321});
  scene.add(new T.Mesh(geom,bloom));
  ridges(true);drift(a);
}

function glacier(a){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,sign,lamp,ridges,
    triangle,boulder,occlusion,animations,obstacle,painted,landscape,between,rand,pick,lights,breakables,X,Z}=a;
  const ice=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.27,metalness:.065,envMapIntensity:.91});
  ice.onBeforeCompile=shader=>{
    shader.uniforms.uFrost={value:tex};
    shader.vertexShader='varying vec3 vGlacier;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vGlacier=position;');
    shader.fragmentShader='varying vec3 vGlacier; uniform sampler2D uFrost;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvIce=vec2(vGlacier.x+vGlacier.z,vGlacier.y);
      float frost=texture2D(uFrost,uvIce*vec2(.09,.021)).r;
      float band=texture2D(uFrost,uvIce*vec2(.018,.19)).r;
      float seam=1.-smoothstep(.001,.013,abs(frost+.29*band-.67));
      diffuseColor.rgb*=.5+.66*frost+.44*band;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.86,.92),seam*.54);
      totalEmissiveRadiance+=vec3(.003,.051,.081)*(1.-smoothstep(.2,5.1,vGlacier.y));
      `);
  };
  function shelf(x,z,r,h,solid=false){
    const ring=[];
    for(let i=0;i<8;i++){
      const t=i*TAU/8,dx=sin(t)*r*between(.76,1.19),dz=cos(t)*r*between(.87,1.12);
      ring.push([[x+dx,-.23,z+dz],[x+dx*.91,h*between(.39,.68),z+dz*.89],
        [x+dx*.57+r*.21,h*(.91+.14*sin(t)+between(-.05,.08)),z+dz*.64]]);
    }
    for(let i=0;i<8;i++){
      const p=ring[i],q=ring[(i+1)%8];
      for(let j=0;j<2;j++){
        const tint=j?0x9ed7e5:0x4997bc;
        triangle(p[j],q[j],q[j+1],tint,.48,.56,1);triangle(p[j],q[j+1],p[j+1],tint,.51,.93,1);
      }
      triangle(p[2],q[2],[x,h*1.01,z],0xe8f5fc);
    }
    if(solid)obstacle(x,z,r);
    begin(x,z);occlusion(0,0,r*1.66,r*1.68,.64);
  }
  for(let i=0;i<135;i++){
    const t=i*TAU/135,d=between(14,32),x=cx+sin(t)*(rx+d),z=cz+cos(t)*(rz+d),r=between(6.54,16.41);
    if(clear(x,z,r*1.23))shelf(x,z,r,between(7.43,29.42));
  }
  if(track)for(let i=0;i<n;i+=7){
    const p=sample(i,(i%2?1:-1)*between(21.3,25.9)),r=between(4.14,9.1);
    if(clear(p.x,p.z,r*1.21))shelf(p.x,p.z,r,between(4.31,18.18));
  }
  else for(let [x,z,r,h] of [[-20,21,5,9],[24,-17,5,11],[32,26,4,4],[-34,-20,6,9],
    [13,-41,3,4],[-17,-36,3,4],[76,12,6,7],[28,-76,5,9],[-75,-31,5,8],[-31,73,4,5]])shelf(x,z,r,h,true);
  batch(ice,true);ridges(true);
  // Gondola lift spanning the frozen lake.
  const cableZ=track?-38:-14;
  begin();
  const pylons=track?[-48,36,111,205,293]:[-94,-36,42,95];
  for(let x of pylons){
    if(track&&!clear(x,cableZ,2))continue;
    rod(x,0,cableZ,x,19.94,cableZ,1.09,steel,8,.41);
    box(x,19.71,cableZ,1.44,.88,9.1,iron);
    box(x,1.7,cableZ,2.26,3.4,2.32,0xda621e);
    bulb(x,20.43,cableZ,.34,0xff6a21);
    if(!track)obstacle(x,cableZ,1.37);
  }
  for(let z of [cableZ-3.52,cableZ+3.52])rod(cx-rx-110,19.6,z,cx+rx+110,19.6,z,.055,iron,4);
  for(let k of [-1,1]){
    const p=track?sample(k>0?32:147,24*k):{x:k*27,z:k*36};
    if(track&&!clear(p.x,p.z,8))continue;
    begin(p.x,p.z,.47);
    box(0,2,0,10.81,4.21,6.56,0xcc4c19);box(0,4.23,0,11.2,.36,7.12,ivory);
    for(let i=-2;i<3;i++)box(2*i,2.29,3.31,1.56,1.3,.21,0x294957);
    box(0,5.53,0,8.61,2.27,.26,steel);sign(14,0,5.53,.14,8.49,2.16);
    if(!track)for(let i of [-2.46,2.46])obstacle(X(i,0),Z(i,0),3.49);
  }
  batch(painted);
  for(let k of [-1,1]){
    begin();
    for(let i=-1;i<=1;i++){
      const x=i*68;
      box(x,0,0,3.41,3.24,2.61,k>0?0xc73815:0x305b83);
      box(x,.42,0,3.46,1.49,2.68,0x183341);
      box(x,1.76,0,3.55,.29,2.79,ivory);rod(x,1.76,0,x,4.4,0,.12,steel,4);
    }
    const lift=batch(painted,false);
    animations.push(t=>lift.position.set(cx+k*((t*5+27)%400-200),15.22,cableZ+k*3.52));
  }
}
function palms(a,rows){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,sign,lamp,
    triangle,boulder,occlusion,animations,obstacle,painted,landscape,between,rand,pick,lights,breakables,X,Z}=a;
  for(let [x,z,h,solid] of rows){
    begin(x,z,rand()*TAU);
    const lean=between(-.18,.18)*h,tip=h*.96;
    for(let i=0;i<7;i++){
      const u=i/7,v=(i+1)/7;
      rod(lean*u*u,h*u,0,lean*v*v,h*v,0,h*(.034-u*.016),i%2?0x796142:0x65523b,6,.86);
    }
    boulder(lean,tip,0,.62,.68,.62,0x684d28);
    for(let i=0;i<15;i++){
      const t=i*2.39,dx=sin(t),dz=cos(t),l=between(.31,.47)*h;
      const sag=i/14,clr=pick([0x587229,0x6a8435,0x374f26,0x6f802b,0x526e1f]);
      const end=(u,v)=>{
        const d=l*u*(.66+sag*.46),w=Math.sqrt(max(0,sin(u*PI)))*v*l*.121;
        const y=tip+l*(u*1.35-u*u*(.71+sag*1.38))-abs(w)*.77;
        return [X(lean+dx*d+dz*w,dz*d-dx*w),y,Z(lean+dx*d+dz*w,dz*d-dx*w)];
      };
      for(let j=0;j<7;j++){
        const u=j/7,v=(j+1)/7;
        for(let k of [-1,1]){
          const b0=end(u,0),b1=end(v,0),e0=end(u+.063,k),e1=end(v,k);
          triangle(b0,b1,e0,clr,.73,.86,1.22);triangle(b1,e0,e1,clr,.93,.97,1.18);
        }
      }
    }
    occlusion(0,0,h*.4,h*.38,.61);if(solid)obstacle(x,z,h*.034+.05);
  }
  const leaves=landscape.clone();leaves.side=T.DoubleSide;
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.uWind=a.time;
    shader.vertexShader='uniform float uWind;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      float crown=smoothstep(3.,11.,position.y);
      transformed.x+=.151*crown*sin(position.z*.68+uWind*1.53);
      transformed.y+=.091*crown*cos(position.x*1.1+uWind*1.91);
      `);
  };
  batch(leaves,true);
}

function ruins(a,tropical){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,sign,lamp,
    triangle,boulder,occlusion,animations,obstacle,painted,landscape,between,rand,pick,lights,breakables,X,Z}=a;
  const stone=pick(tropical?[0x84775f,0x776853]:[0xbc8a50,0xc8965a]),cap=tropical?0x4c5541:0xab733e;
  const pt=(x,y,z)=>[X(x,z),y,Z(x,z)];
  const walls=painted.clone();walls.side=T.DoubleSide;
  walls.onBeforeCompile=shader=>{
    shader.uniforms.uBlocks={value:tex};shader.uniforms.uTropic={value:tropical?1:0};
    shader.vertexShader='varying vec3 vTemple; varying float vTop;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vTemple=position;vTop=normal.y;');
    shader.fragmentShader='varying vec3 vTemple; varying float vTop; uniform sampler2D uBlocks; uniform float uTropic;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec2 faceUV=vec2(vTemple.x+vTemple.z,vTemple.y);
      vec3 pore=texture2D(uBlocks,faceUV*.117).rgb;
      vec3 runoff=texture2D(uBlocks,faceUV*vec2(.027,.006)).rgb;
      vec2 course=faceUV*vec2(.64,1.19)+.047*(pore.r-.5);
      course.x+=.5*mod(floor(course.y),2.);
      float tone=texture2D(uBlocks,(floor(course)+.5)/512.).b;
      vec2 edge=abs(fract(course)-.5);
      float slab=smoothstep(.458,.499,max(edge.x,edge.y))*(1.-smoothstep(.15,.83,max(fwidth(course.x),fwidth(course.y))));
      diffuseColor.rgb*=.46+.33*tone+.39*pore.g+.34*runoff.r-.36*slab;
      float moss=smoothstep(.43,.64,runoff.r+.29*vTop+.17*(pore.r-.5));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.039,.084,.013)*(.38+pore.g),moss*uTropic*.91);
      `);
  };
  function pillar(x,z,h,solid=false){
    begin(x,z);
    box(0,.39,0,3.83,.78,3.83,cap);
    box(0,.963,0,3.21,.38,3.21,stone);
    rod(0,1.16,0,0,h,0,1.32,stone,10,.79);
    for(let j=0;j<3;j++)rod(0,h-j*.29-.2,0,0,h-j*.29,0,1.18,cap,10);
    rod(0,h,0,0,h+.84,0,1.26,stone,10,1.41);
    box(0,h+1.05,0,3.38,.42,3.38,cap);
    occlusion(0,0,3.92,3.81,.91);if(solid)obstacle(x,z,1.78);
  }
  function gate(x,z,yaw,w,solid=false){
    for(let k of [-1,1]){
      begin(x,z,yaw);
      const px=X(k*w,0),pz=Z(k*w,0);
      pillar(px,pz,9.3,solid);
      begin(x,z,yaw);
      for(let j=0;j<5;j++)box(k*(w-j*.58),10.76+j*.52,0,4.76+.89*j,.56,3.53,stone);
      bulb(w*k,8.35,1.26,.32,0xff8829);
      lights.spill(X(k*w*.69,0),Z(k*w*.69,0),9.35,0xff891c,.82);
    }
    begin(x,z,yaw);
    box(0,13.71,0,2*w+4.62,1.35,4.01,stone);
    box(0,14.46,0,2*w+4.96,.29,4.28,cap);
    box(0,12.58,0,4.8,1.51,3.83,cap);
    for(let k=-8;k<=8;k++)box(k*w/8,14.91,0,.68,.76,2.38,stone);
  }
  function temple(x,z,yaw,s){
    begin(x,z,yaw);
    for(let j=0;j<9;j++){
      const d=s*(1-j*.081);
      box(0,s*(.064+j*.125),0,d*2,s*.128,d*2,stone);
      box(0,s*(.105+j*.125),0,d*2+.37,s*.034,d*2+.37,cap);
    }
    for(let j=0;j<31;j++){
      box(0,s*(j+.5)*.036,1.12*s-j*.027*s,s*.414,s*.037,s*.37,stone);
    }
    for(let k of [-1,1]){
      box(k*.23*s,1.34*s,0,.158*s,.46*s,.46*s,stone);
      box(k*.24*s,1.45*s,0,.235*s,.31*s,.49*s,cap);
    }
    box(0,1.62*s,0,s*.71,.17*s,.61*s,stone);box(0,1.76*s,0,s*.53,.11*s,.46*s,cap);
    box(0,1.89*s,0,s*.26,.15*s,.41*s,stone);
    occlusion(0,0,1.74*s,1.81*s,.96);
  }
  function pyramid(x,z,yaw,r){
    begin(x,z,yaw);
    for(let k=0;k<4;k++){
      begin(x,z,yaw+k*PI/2);
      const h=r*1.36;
      triangle(pt(-r,-.56,r),pt(r,-.56,r),pt(0,h,0),stone,.71,.83,1.41);
      for(let j=0;j<4;j++)box(0,.69+j*1.42,r-j*.99,2*(r-j*.98),1.48,1.43,stone);
    }
  }
  const landmark=tropical?temple:pyramid;
  if(track){
    const first=sample(15);gate(first.x,first.z,first.yaw,12.02);
    for(let i=88;i<n-50;i+=132){const p=sample(i);gate(p.x,p.z,p.yaw,12.2)}
    for(let i=0;i<n;i+=11){
      const p=sample(i,(i%2?-1:1)*between(14.7,21.7));
      if(clear(p.x,p.z,2.6)&&(!tropical||p.x>3))pillar(p.x,p.z,between(2.73,11.44));
    }
    for(let i=54;i<n-30;i+=84){
      const k=i%5?1:-1,p=sample(i,k*51.41);
      if(clear(p.x,p.z,31))landmark(p.x,p.z,p.yaw-k*PI/2,20.31);
    }
    if(tropical)temple(38,-45,-.96,15.4);
    else pyramid(51,-19,-.25,22.72);
  }else{
    gate(0,19,0,17.1,true);gate(0,-38,0,15.86,true);
    gate(-36,0,PI/2,18.33,true);
    for(let [x,z] of [[34,19],[23,-27],[79,14],[-32,36],[-20,36],[-19,-81],[21,77],[-76,-22]])pillar(x,z,between(3.12,10.48),true);
    for(let [x,z] of [[-33,-25],[25,32],[17,43],[34,-28],[74,-25],[21,-79]])breakables.push([x,z,'wall',x]);
  }
  for(let i=0;i<8;i++){
    const t=i*TAU/8+.14,x=cx+sin(t)*(rx+68),z=cz+cos(t)*(rz+68);
    if(clear(x,z,50)&&(!tropical||x>-20))landmark(x,z,t+PI,between(22,39));
  }
  batch(walls);
}

function sahara(a){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,sign,lamp,
    triangle,boulder,occlusion,animations,obstacle,painted,landscape,between,rand,pick,lights,breakables,X,Z}=a;
  ruins(a,false);
  const xyz=[],idx=[],data=[],color=new T.Color(),count=298;
  for(let i=0;i<=count;i++){
    const t=i*TAU/count;
    const support=track?max(...track.points.map(p=>(p.x-cx)*sin(t)+(p.z-cz)*cos(t)))+14:103;
    for(let j=0;j<22;j++){
      const d=support+j*7.7;
      const cross=cos(t*5-j*.35)+.39*sin(t*11-j*.24)+.092*sin(t*25+j*.25);
      const spine=Math.exp(-1.09*cross*cross);
      const h=min(1,j*.46)*(3+spine*(7+j*1.55)*(1+.25*sin(t*9+j*.17))+j*.46);
      xyz.push(cx+d*sin(t),j===0?-1:h,cz+d*cos(t));
      color.setHex(0xe5a553).multiplyScalar(.78+.36*spine);
      data.push(color.r,color.g,color.b);
      if(i<count&&j<21){const p=i*22+j;idx.push(p,p+1,p+22,p+22,p+1,p+23)}
    }
  }
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(data,3));geom.setIndex(idx);geom.computeVertexNormals();
  const sand=landscape.clone();
  sand.onBeforeCompile=shader=>{
    shader.uniforms.uNoise={value:tex};
    shader.vertexShader='varying vec3 vDune;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vDune=position;');
    shader.fragmentShader='varying vec3 vDune; uniform sampler2D uNoise;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      float wind=texture2D(uNoise,vDune.xz*.011).r;
      float ridge=sin(vDune.x*1.11+vDune.z*.42+17.*wind);
      diffuseColor.rgb*=.87+.28*wind+.041*ridge;
      `);
  };
  scene.add(new T.Mesh(geom,sand));
  const rows=[];
  if(track){
    for(let i=4;i<n;i+=78){
      const p=sample(i,26*(i%4?1:-1));
      if(!clear(p.x,p.z,7))continue;
      for(let j=0;j<5;j++)rows.push([p.x+sin(2.4*j)*5,p.z+cos(2.4*j)*5,between(7,14),false]);
    }
  }else{
    for(let [x,z] of [[-34,18],[21,32],[29,-28],[-74,32],[19,80]]){
      for(let j=0;j<3;j++)rows.push([x+sin(j*2.1)*4.1,z+cos(j*2.1)*4.1,between(7.21,13.9),true]);
    }
  }
  palms(a,rows);
}

function islands(a){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,sign,lamp,
    triangle,boulder,occlusion,animations,obstacle,painted,landscape,between,rand,pick,lights,breakables,X,Z}=a;
  ruins(a,true);
  const sea=new T.MeshBasicMaterial({color:0xffffff});
  sea.onBeforeCompile=shader=>{
    shader.uniforms.uNoise={value:tex};shader.uniforms.uClock=a.time;shader.uniforms.uSun=lights.day;
    shader.vertexShader='varying vec3 vReef;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvReef=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 vReef; uniform sampler2D uNoise; uniform float uClock,uSun;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
      vec2 p=vReef.xz;
      vec3 eye=normalize(cameraPosition-vReef);
      vec3 ripple=texture2D(uNoise,p*vec2(.033,.092)+vec2(.034,-.012)*uClock).rgb;
      float reef=texture2D(uNoise,p*.009).r;
      float froth=smoothstep(.65,.92,ripple.r+ripple.g*.11);
      vec3 water=mix(vec3(.019,.12,.19),vec3(.021,.53,.49),smoothstep(.26,.64,reef));
      water+=vec3(.39,.47,.47)*(froth+pow(1.-eye.y,6.)*.37);
      diffuseColor.rgb=water*(.092+.91*uSun);
      `);
  };
  const ocean=new T.Mesh(new T.PlaneGeometry(1340,1340),sea);
  ocean.rotation.x=-PI/2;ocean.position.set(cx,-.95,cz);scene.add(ocean);
  const rows=[];
  begin();
  for(let i=0;i<71;i++){
    const t=i*TAU/71,d=between(58,111),x=cx+sin(t)*(rx+d),z=cz+cos(t)*(rz+d);
    if(!clear(x,z,25))continue;
    const w=between(9.77,26),h=between(4.5,31);
    boulder(x,-1,z,w,h,w,0x746656);
    boulder(x,h*.55,z,w*.76,h*.56,w*.86,0x445d2b);
    for(let j=0;j<3;j++)rows.push([x+j*2,z+sin(j)*3,between(7.64,13)+h*.86,false]);
  }
  batch(landscape,false);
  if(track){
    for(let i=0;i<n;i+=6){
      const p=sample(i,between(14.11,21.46)*(i%4?1:-1));
      if(clear(p.x,p.z,3.1))rows.push([p.x,p.z,between(6.78,14.72),false]);
    }
  }else{
    for(let [x,z] of [[34,21],[14,-22],[-11,36],[23,31],[-76,21],[-21,-75],[11,81],[76,-18]]){
      for(let i=0;i<4;i++)rows.push([x+4.43*sin(i*1.57),z+4.43*cos(i*1.57),between(7.43,14.23),true]);
    }
  }
  palms(a,rows);
}
function caldera(a){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,sign,lamp,silo,container,
    triangle,boulder,occlusion,animations,obstacle,painted,landscape,between,rand,pick,lights,breakables,X,Z}=a;
  const smoke=[],hot=[],molten=[];
  const basalt=painted.clone();basalt.side=T.DoubleSide;
  basalt.onBeforeCompile=shader=>{
    shader.uniforms.uNoise={value:tex};
    shader.uniforms.uAshTime=a.time;
    shader.vertexShader='varying vec3 vBasalt; varying float vRim;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vBasalt=position;vRim=normal.y;');
    shader.fragmentShader='varying vec3 vBasalt; varying float vRim; uniform sampler2D uNoise; uniform float uAshTime;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvRock=vec2(vBasalt.x+vBasalt.z,vBasalt.y);
      float wear=texture2D(uNoise,uvRock*vec2(.07,.013)).r;
      vec3 fleck=texture2D(uNoise,uvRock*.16).rgb;
      diffuseColor.rgb*=.42+.47*wear+.68*fleck.g;
      float ember=1.-smoothstep(.006,.021,abs(wear+.091*fleck.r-.44));
      float pulse=.55+.45*sin(uAshTime*1.91+uvRock.y*.47+fleck.r*9.);
      totalEmissiveRadiance+=vec3(.71,.049,.004)*ember*pulse*(1.-smoothstep(.4,.96,vRim));
      `);
  };
  function volcano(x,z,r,h){
    const count=178,rings=17,pts=[],colors=[],idx=[],col=new T.Color();
    for(let i=0;i<=count;i++){
      const t=TAU*i/count;
      const ridge=.11*sin(t*9)+.073*cos(t*17)+.051*sin(t*31)+.032*sin(t*69);
      for(let j=0;j<=rings;j++){
        const f=j/rings;
        const radius=r*(.135+.86*f)*(.95+ridge*.46+.023*sin(j*.44+t*22));
        const slope=(1-f)**1.39*(.934+ridge*.69)+.025*sin(t*15+j*.56);
        const height=h*slope-2;
        pts.push(x+radius*sin(t),height,z+radius*cos(t));
        col.setHex(0x392c2b).multiplyScalar(.71+.54*rand());
        colors.push(col.r,col.g,col.b);
        if(i<count&&j<rings){
          const k=i*(rings+1)+j;
          idx.push(k,k+1,k+rings+1,k+1,k+rings+2,k+rings+1);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    mat.onBeforeCompile=shader=>{
      shader.uniforms.uNoise={value:tex};shader.uniforms.uLavaTime=a.time;
      shader.uniforms.uSummit={value:new T.Vector4(x,z,r,h)};
      shader.vertexShader='varying vec3 vCone;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n vCone=position;');
      shader.fragmentShader='varying vec3 vCone; uniform sampler2D uNoise; uniform vec4 uSummit; uniform float uLavaTime;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`
        #include <color_fragment>
        vec2 delta=vCone.xz-uSummit.xy;
        float radius=length(delta)/uSummit.z;
        float theta=atan(delta.x,delta.y);
        float heat=1.-smoothstep(.19,.89,radius);
        vec2 uvL=vec2(theta*1.46,radius*.98);
        vec3 seams=texture2D(uNoise,uvL*.48).rgb;
        float channels=sin(22.*theta+1.79*sin(theta*7.+radius*14.)+2.6*(seams.r-.5));
        float river=1.-smoothstep(.016,.14+heat*.26,abs(channels));
        float lava=river*heat*smoothstep(.22,.62,seams.r+.23);
        lava+=1.-smoothstep(.124,.201,radius);
        float bubble=texture2D(uNoise,uvL*2.7-vec2(0.,uLavaTime*.096)).r;
        totalEmissiveRadiance+=vec3(4.21,.12+.29*heat,.024)*lava*(.57+1.87*bubble);
        diffuseColor.rgb*=.39+.74*seams.g+.79*seams.r;
        `).replace('#include <fog_fragment>',`
        #include <fog_fragment>
        // Even in thick fog the streams glow through the plume of ash.
        gl_FragColor.rgb+=vec3(.54,.047,.01)*(lava+heat*heat*.31);
        `);
    };
    scene.add(new T.Mesh(g,mat));
    for(let k=0;k<8;k++){
      const px=x+r*.102*sin(k*TAU/8),pz=z+r*.102*cos(k*TAU/8);
      smoke.push([px,h*.87,pz,between(21,46)]);
      hot.push([px,h*.925,pz]);
    }
  }
  volcano(track?-34:2,cz-rz-105,104,track?85:73);
  volcano(cx+rx+102,cz+rz+49,105,73);
  for(let i=0;i<94;i++){
    const u=i*TAU/94,d=between(26,41),x=cx+sin(u)*(rx+d),z=cz+cos(u)*(rz+d);
    if(!clear(x,z,24))continue;
    begin(x,z);
    boulder(0,-2.14,0,between(11.21,23.5),between(7,25),between(14,22),0x43312b);
  }
  function vent(x,z,r,solid=false){
    begin(x,z,rand()*TAU);
    for(let k=0;k<7;k++){
      const u=k*TAU/7,h=between(.76,1.56)*r;
      rod(cos(u)*r*.74,-.12,sin(u)*r*.74,cos(u)*r*.98,h,sin(u)*r*.98,r*.41,k%2?0x443832:0x372d2b,5,.64);
    }
    for(let j=0;j<4;j++)boulder(sin(j*2.4)*r*.94,.11,cos(j*2.4)*r*.94,r*.44,r*.41,r*.61,0x3c3536);
    occlusion(0,0,r*1.81,r*1.81,.91);
    if(solid)obstacle(x,z,r*1.18);
    lights.spill(x,z,4.3+r*2.9,0xff3d08,1.11);
    hot.push([x,r*.85,z]);smoke.push([x,r*.71,z,r*2.17]);molten.push([x,z,r]);
  }
  if(track){
    for(let i=0;i<n;i+=11){
      const p=sample(i,(i%2?1:-1)*between(16.93,23.72)),r=between(2.31,4.33);
      if(clear(p.x,p.z,r*1.64))vent(p.x,p.z,r);
    }
  }else for(let [x,z,r] of [[-19,18,4.11],[20,23,4.21],[-27,-26,5.13],[27,-19,4.66],
    [73,25,5.44],[-76,-20,4.9],[16,79,4.97],[-23,-79,4.89],[-31,38,3.54]])vent(x,z,r,true);
  batch(basalt);
  for(const [x,z,r] of molten){
    begin(x,z);rod(0,.01,0,0,r*.78,0,r*.58,0xff4a09,11,.72);
    rod(0,r*.69,0,0,r*.79,0,r*.34,0xffb534,11,.97);
  }
  const lava=new T.MeshBasicMaterial({vertexColors:true});
  batch(lava,false);animations.push(t=>lava.color.setRGB(3.26+.78*sin(t*4.85),1.81+.57*cos(t*3.67),.39));
  function monitoring(x,z,yaw,solid=false){
    begin(x,z,yaw);
    const hazard=0xefd14d;
    box(0,2.1,0,9.3,4.21,6,0x695a4a);
    box(0,2.48,3.09,8.68,1.43,.14,0x162c3f);
    box(0,4.35,0,10.05,.33,6.53,steel);
    for(let i=-3;i<=3;i++)box(i*1.33,2.44,3.17,.094,1.57,.087,hazard);
    box(0,.97,3.1,8.62,.65,.23,iron);sign(7,0,.98,3.23,8.53,.61);
    box(0,5.59,2.37,7.77,1.86,.31,black);sign(14,0,5.59,2.54,7.62,1.79);
    for(let k of [-1,1]){
      box(k*4.22,2.21,3.31,.27,4.39,.23,hazard);
      bulb(k*4.1,4.74,2.89,.32,0xff3011);
      rod(k*1.03,4.56,-1.45,k*.38,14.4,-1.45,.14,iron,4);
    }
    for(let j=0;j<7;j++){
      const w=1.03-j*.083;
      rod(-w,4.63+j*1.38,-1.45,w-.083,6.01+j*1.38,-1.45,.077,steel,4);
      rod(w,4.63+j*1.38,-1.45,-w+.083,6.01+j*1.38,-1.45,.077,steel,4);
    }
    bulb(0,14.61,-1.45,.37,0xff3211);
    if(solid)for(let k of [-1,1])obstacle(X(2.1*k,0),Z(2.1*k,0),3.29);
    occlusion(0,0,8.81,5.79,.94);
  }
  if(track){
    for(let i=15;i<n;i+=83){
      const s=i%2?1:-1,p=sample(i,26*s);
      if(clear(p.x,p.z,9))monitoring(p.x,p.z,p.yaw-s*PI/2);
    }
  }else{
    monitoring(38,14,-1.23,true);monitoring(-23,-40,.35,true);
  }
  batch(painted);
  drift(a,true);vapour(a,smoke,true);welding(a,hot);
}
