import * as T from 'three';
import {buildDistrict} from './districts.js';
import {buildFrontier} from './frontiers.js';
import {buildExpedition} from './frontlines.js';

const {PI,sin,cos,max,min,hypot,abs,ceil,floor,atan2}=Math,TAU=PI*2;
const limit=(v,minV,maxV)=>max(minV,min(maxV,v));
const paint=[0x9b4832,0x325761,0xa99062,0x475465,0xaa6c31,0x636f63,0x823829,0x959b99];
const names=['BLACKWATER','CINDER PASS','WHITE RIDGE','NEON HARBOR','PACIFIC RUN','IRONFIELD','FOUNDRY','REDWOOD','SOLAR FLATS','OSAKA','GLACIER','SAHARA','ISLAND RUINS','METRO','VOLCANO'];

// Bake lateral distance and arc length to RG and BA respectively. Two bytes
// per channel pair keep the paint crisp even on long circuits. The bilinear
// interpolant follows the exact same polyline used for collision and steering.
export function bakeRoad(track){
  const {points,length}=track;
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
  const x0=floor(min(...xs)-23),x1=ceil(max(...xs)+23),z0=floor(min(...zs)-23),z1=ceil(max(...zs)+23);
  const scale=min(3.2,1750/max(x1-x0,z1-z0)),w=ceil((x1-x0)*scale),h=ceil((z1-z0)*scale);
  const data=new Uint8Array(w*h*4),d2=new Float32Array(w*h);
  d2.fill(16*16);
  for(let i=0;i<data.length;i+=4){data[i]=255;data[i+1]=255}
  const n=points.length;
  for(let i=0;i<n;i++){
    const a=points[i],b=points[(i+1)%n],dx=b.x-a.x,dz=b.z-a.z,inv=1/max(1e-8,dx*dx+dz*dz);
    const l=max(0,floor((min(a.x,b.x)-x0-16)*scale)),r=min(w,ceil((max(a.x,b.x)-x0+16)*scale));
    const t=max(0,floor((min(a.z,b.z)-z0-16)*scale)),bot=min(h,ceil((max(a.z,b.z)-z0+16)*scale));
    for(let y=t;y<bot;y++){
      const pz=z0+(y+.5)/scale-a.z;
      for(let x=l;x<r;x++){
        const px=x0+(x+.5)/scale-a.x,s=limit((px*dx+pz*dz)*inv,0,1);
        const ex=px-dx*s,ez=pz-dz*s,dist=ex*ex+ez*ez,idx=y*w+x;
        if(dist>=d2[idx])continue;
        d2[idx]=dist;
        // Unsigned distance avoids interpolation across a sign change between
        // unrelated segments in narrow medians and out to the 16 m border.
        const distance=Math.sqrt(dist);
        const lane=floor(distance*65535/16+.5);
        const arc=floor(((i+s)/n+.5)%1*65535+.5);
        data[4*idx]=lane>>8;data[4*idx+1]=lane&255;data[4*idx+2]=arc>>8;data[4*idx+3]=arc&255;
        // Close to the centre, interpolating absolute distances would blunt
        // the zero crossing. Reuse the low byte there as a signed distance
        // to keep a continuous thin white line through sub-texel curves.
        if(distance<.96)data[4*idx+1]=floor((1+(px*dz-pz*dx<0?distance:-distance))*127.5+.5);
      }
    }
  }
  const tex=new T.DataTexture(data,w,h);
  tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
  tex.name='Rally • pavement field';
  return {tex,bounds:new T.Vector4(x0,z0,scale/w,scale/h),limit:max(abs(x0),abs(x1),abs(z0),abs(z1)),
    cx:(x0+x1)/2,cz:(z0+z1)/2,rx:(x1-x0)/2-23,rz:(z1-z0)/2-23};
}

// World-space grime, damp tide marks, mill scale, and a light snow dusting.
export function weathered(material,tex,weather,lights){
  material.onBeforeCompile=shader=>{
    shader.uniforms.uPatina={value:tex};
    shader.uniforms.uPaintLamps={value:lights.texture};
    shader.uniforms.uPaintDim=lights.darkness;
    shader.uniforms.uPaintSpan={value:lights.span};
    shader.uniforms.uPaintOrigin={value:lights.origin};
    shader.uniforms.uSnowLine={value:weather===3?1:0};
    shader.vertexShader='varying vec3 vPaint; varying float vTopFace;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vPaint=(modelMatrix*vec4(position,1.)).xyz; vTopFace=(mat3(modelMatrix)*normal).y;');
    shader.fragmentShader='varying vec3 vPaint; varying float vTopFace; uniform sampler2D uPatina, uPaintLamps; uniform float uSnowLine,uPaintDim,uPaintSpan; uniform vec2 uPaintOrigin;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec2 uvGrime=vec2(vPaint.x+vPaint.z,.21*vPaint.x-.18*vPaint.z+vPaint.y);
      vec3 dustTex=texture2D(uPatina,uvGrime*.133).rgb;
      float rainTrail=texture2D(uPatina,vec2(uvGrime.x*.087,vPaint.y*.011)).r;
      float scaleStain=smoothstep(.57,.74,rainTrail+dustTex.r*.14);
      float dirtyFoot=1.-smoothstep(-.4,.74,vPaint.y+.36*(dustTex.r-.5));
      diffuseColor.rgb*=max(.22,.80+.24*dustTex.r+.23*dustTex.g-.27*scaleStain-.36*dirtyFoot);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.143,.086,.041),.13*dirtyFoot+.045*scaleStain);
      float snowcap=uSnowLine*smoothstep(.45,.87,vTopFace+(.52-dustTex.r)*.5);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.723,.78)*(.88+.21*dustTex.r),snowcap*.93);
      vec3 reflectedLamp=texture2D(uPaintLamps,(vPaint.xz-uPaintOrigin)/uPaintSpan+.5).rgb*(.12+.88*uPaintDim);
      totalEmissiveRadiance+=reflectedLamp*diffuseColor.rgb*(1.-smoothstep(3.,16.,vPaint.y))*(.42+.26*vTopFace);
      `);
  };
}

// One procedural decal sheet for entire venue, including the container doors,
// stencilled handling marks, bridge truss identity, sponsor walls and chevrons.
function makeAtlas(map,rand){
  const c=document.createElement('canvas'),g=c.getContext('2d');
  c.width=2048;c.height=2048;
  const box=(x,y,w,h,fill)=>{g.fillStyle=fill;g.fillRect(x,y,w,h)};
  const text=(s,x,y,px,col,width=930,italic=false)=>{
    g.save();g.translate(x,y);
    if(italic)g.transform(1,0,-.17,1,0,0);
    g.font='900 '+px+'px Impact, Haettenschweiler, Arial Black, Arial';
    g.fillStyle=col;g.textAlign='center';g.textBaseline='middle';g.fillText(s,0,0,width);g.restore();
  };
  const poly=(ps,fill)=>{g.fillStyle=fill;g.beginPath();for(const p of ps)g.lineTo(...p);g.closePath();g.fill()};
  const white='#e9e9dc',dark='#191e22',amber='#ff8b21';
  function slashes(x,y,w,h,count,col){
    for(let j=0;j<count;j++){
      const u=x+j*w*1.35;
      poly([[u,y+h],[u+h*.31,y],[u+h*.31+w,y],[u+w,y+h]],col);
    }
  }
  for(let index=0;index<16;index++){
    g.save();g.translate((index%2)*1024,floor(index/2)*256);
    g.beginPath();g.rect(0,0,1024,256);g.clip();
    box(0,0,1024,256,dark);
    if(index<6&&map>=9){
      const brands={
        9:['山 道','OSAKA','峠  9','SAKURA','K  /  9','橋'],
        10:['ICE  PORT','POLAR','STATION  10','TUNDRA','RESCUE','BLUE  ICE'],
        11:['CARAVAN','OASIS','NORTH','DUNES','ATLAS','GRAND  SUD'],
        12:['RUINS','EXPEDITION','ISLA','RESERVE','ALTAR','RELIC'],
        13:['CENTRAL BANK','NOVA  HOTEL','METRO','PARKING','COFFEE','TRANSIT'],
        14:['LAVA','SEISMIC','RESTRICTED','CALDERA','LAB  14','DANGER']};
      const tone=['#142b46','#983b2d','#226362','#323a42','#603923','#22547f'][index];
      box(0,0,1024,256,tone);
      box(0,0,1024,13,'#c7c9b8');
      box(0,243,1024,13,'#c7c9b8');
      text(brands[map][index],512,133,173,white,925);
    }else if(index<6){
      box(0,0,1024,256,'#e1e4dc');
      const logo=['NORTHLINE','BY  76','A T L A S','FRONTIER','BLACKWATER','W E S T   04'][index];
      text(logo,480,127,index===2?103:119,index===3?'#161c1e':'#fff',749,true);
      if(index===3||index===0)slashes(70,62,18,119,3,'#222831');
      for(let i=0;i<32;i++){
        const x=8+i*31.5;
        box(x,12,23,232,'rgba(28,30,31,.19)');
        box(x,12,4,232,'rgba(10,12,14,.32)');
        box(x+17,12,5,232,'rgba(250,248,241,.44)');
        box(x,12,22,6,'rgba(23,18,14,.31)');
      }
      for(let i=0;i<5;i++)text(['BWCU 819257','GB 2210','MAX 30 460','TARE   2 210','CU.CAP 33.2'][i],916,32+i*15,14,dark,113);
      box(897,175,63,26,dark);text('2.6 M',930,188,19,'#fff');
    }else if(index===6){
      for(let i=0;i<2;i++){
        const x=i*512;
        box(x,0,512,256,'#aab0af');
        for(let j=0;j<4;j++){
          box(x+22,16+j*57,466,54,'#777d7e');box(x+22,18+j*57,466,49,'#b7bebe');
        }
        for(let j of [16,104,181,330,408,494]){
          box(x+j-6,0,18,256,'#323638');box(x+j-1,0,7,256,'#f8f8ef');
          for(let k of [21,95,156,237])box(x+j-8,k,20,6,'#4b4c4a');
        }
        box(x+248,0,13,256,dark);text('BW 7724',x+377,38,14,dark,132);
        box(x+271,123,48,31,'#151616');text('ISO',x+295,139,17,'#fff');
      }
    }else if(index===7){
      box(0,0,1024,256,'#25272a');
      for(let i=-1;i<12;i++){
        const u=i*96;
        poly([[u-53,256],[u+57,0],[u+102,0],[u-8,256]],'#f7a932');
      }
    }else if(index===8){
      // The physical banner is 8:1, so compress the lettering horizontally here.
      box(0,0,1024,256,'#171c20');box(0,0,1024,9,amber);box(0,248,1024,8,'#dddacb');
      slashes(22,51,14,146,3,amber);
      text('DUSTFIRE',353,133,197,white,432,true);
      poly([[620,256],[706,0],[1024,0],[1024,256]],amber);
      text('RALLY',839,134,185,dark,298,true);
    }else if(index===9){
      box(0,0,1024,256,'#e8e4d7');slashes(16,35,23,185,3,dark);
      text(names[map],570,138,196,dark,767,true);
    }else if(index===10){
      box(0,0,1024,256,'#151a1e');slashes(30,46,26,163,3,amber);
      text('DUSTFIRE',588,138,212,white,737,true);
    }else if(index===11){
      box(0,0,1024,256,'#de4e24');text('R A L L Y   /   0'+(map+1),501,130,165,white,901,true);
    }else if(index===12||index===13){
      if(index===13){g.translate(1024,0);g.scale(-1,1)}
      box(0,0,1024,256,'#131719');box(0,1,1024,6,white);box(0,249,1024,6,white);
      for(let i=0;i<5;i++){
        const x=i*200+32;
        poly([[x,24],[x+69,24],[x+156,128],[x+69,232],[x,232],[x+83,128]],'#ffac23');
      }
    }else if(index===14){
      box(0,0,1024,256,'#233d49');text(['QUAY   07','MILE   28','RIDGE   03','TRANSIT   04','ROUTE   1','HANGAR   09','MILL   06','SECTOR   7','ARRAY  08','OSAKA  09','ICE   10','OASIS   11','TEMPLE  12','DOWNTOWN','ZONE   14'][map],508,131,197,'#eee9d9');
      box(15,9,995,6,white);box(15,241,995,6,white);
    }else{
      box(0,0,1024,256,'#eeeae1');text('DANGER',363,137,182,'#931c14',603);
      slashes(696,42,38,166,4,dark);
    }
    for(let i=0;i<70;i++){
      const x=rand()*1024,t=rand()*181;g.globalAlpha=rand()*.28;box(x,0,rand()*3,t,'#33180e');
    }
    g.globalAlpha=1;
    for(let i=0;i<3500;i++){
      const x=rand()*1024,y=rand()*256;
      g.globalAlpha=rand()*(index<7?.56:.35);box(x,y,rand()*5,rand()*2.5,i%2?'#492d21':'#f3eddd');
    }
    g.globalAlpha=1;box(0,0,1024,3,'#262421');box(0,253,1024,3,'#222020');g.restore();
  }
  const atlas=new T.CanvasTexture(c);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
  return atlas;
}

export function buildVenue(api){
  const {scene,map,track,road,weather,night,tex,animations,obstacles,obstacle,begin,box,rod,
    batch,triangle,boulder,occlusion,landscape,painted,mesa,strata,rand,between,pick,X,Z}=api;
  const {cx,cz,rx,rz}=road||{cx:0,cz:0,rx:101,rz:101};
  const rust=0xaa4d2e,steel=0x6f777a,iron=0x252c30,white=0xe0ded3,black=0x14191c,amber=0xeb922a;
  const points=track?.points,n=points?.length||0,step=track?.length/n||1,half=track?.width/2||api.limit;
  function sample(i,offset=0){
    i=(i%n+n)%n;
    const a=points[i],b=points[(i+n-1)%n],c=points[(i+1)%n];
    const yaw=atan2(b.x-c.x,b.z-c.z);
    return {x:a.x+cos(yaw)*offset,z:a.z-sin(yaw)*offset,yaw};
  }
  function clear(x,z,padding=0){
    if(!track)return hypot(x,z)>=half+4+padding;
    const sq=(half+2+padding)**2;
    for(const p of points)if((x-p.x)**2+(z-p.z)**2<sq)return false;
    return true;
  }
  // Multi-quad decal batch. The caller supplies corners in the local frame.
  const decalMat=new T.MeshStandardMaterial({map:makeAtlas(map,rand),vertexColors:true,
    roughness:.74,metalness:.1,side:T.DoubleSide,envMapIntensity:.35});
  if(night||map===3){decalMat.emissiveMap=decalMat.map;decalMat.emissive.setHex(0xb9cbe7);decalMat.emissiveIntensity=night?(map===3?.9:.39):.18}
  const positions=[],uv=[],colors=[],col=new T.Color();
  function panel(tile,coords,tone=0xffffff,repeat=1){
    const u0=(tile%2)*.5+.002,v0=1-(floor(tile/2)+1)*.125+.001;
    const u1=u0+.496*repeat,v1=v0+.123;
    const uvs=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]];
    col.set(tone);
    for(const i of [0,1,2,0,2,3]){
      positions.push(...coords[i]);uv.push(...uvs[i]);colors.push(col.r,col.g,col.b);
    }
  }
  function sign(tile,x,y,z,w,h,tone=0xffffff){
    panel(tile,[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]
      .map(([u,v])=>[X(u,z),v,Z(u,z)]),tone);
  }
  function flushSigns(){
    if(!positions.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    const mesh=new T.Mesh(g,decalMat);mesh.receiveShadow=true;scene.add(mesh);
    positions.length=uv.length=colors.length=0;
  }
  const glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  if(night)glow.color.setRGB(1.7,1.58,1.49);
  if(api.cycle)animations.push(()=>{
    const dim=api.lights.darkness.value;
    glow.color.setRGB(.61+dim*1.09,.61+dim*.97,.61+dim*.88);
    decalMat.emissiveIntensity=map===3?.18+dim*.72:.39*dim;
  });
  const bulbs=[];
  function bulb(x,y,z,r,color){
    const wx=X(x,z),wz=Z(x,z);
    bulbs.push([wx,y,wz,r,color]);
    if(night&&y<17)api.lights.spill(wx,wz,Math.min(16,3+y*1.03),color,.44*r);
  }
  function lights(){
    if(!bulbs.length)return;
    begin();
    for(let [x,y,z,r,c] of bulbs)box(x,y,z,r*1.6,r*.67,r*1.6,c);
    batch(glow,false);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const g=canvas.getContext('2d'),grad=g.createRadialGradient(32,32,0,32,32,32);
    for(let [s,a] of [[0,1],[.12,.54],[.28,.19],[.62,.043],[1,0]])grad.addColorStop(s,'rgba(255,255,255,'+a+')');
    g.fillStyle=grad;g.fillRect(0,0,64,64);
    const geom=new T.BufferGeometry(),pts=[],rgb=[];
    for(let [x,y,z,r,c] of bulbs){pts.push(x,y,z);col.set(c);rgb.push(col.r,col.g,col.b)}
    geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    const mat=new T.PointsMaterial({map:new T.CanvasTexture(canvas),size:night?5.3:map===3?3.7:2.2,opacity:night?.91:.58,vertexColors:true,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
    if(api.cycle)animations.push(()=>{mat.opacity=.42+.49*api.lights.darkness.value;mat.size=2.2+3.1*api.lights.darkness.value});
    scene.add(new T.Points(geom,mat));
  }
  function lamp(x,z,a,h=9){
    begin(x,z,a);
    rod(0,0,0,0,h,0,.125,0x555e61,6,.58);
    box(0,.35,0,.49,.7,.49,0x817e73);
    rod(0,h-.65,0,0,h+.66,1.05,.094,steel,4);
    rod(0,h+.66,1.05,0,h+.84,2.38,.074,steel,5);
    const color=map===8?0xbee9ff:map===6?0xffab5a:0xffe6bb;
    box(0,h+.83,2.54,.48,.19,1.06,iron);bulb(0,h+.68,2.61,.26,color);
    if(night)api.lights.spill(X(0,4.9),Z(0,4.9),h*1.57,color,.81);
    occlusion(0,0,.96,1.05);
  }

  function bridge(at,tile=8){
    const p=sample(at);begin(p.x,p.z,p.yaw);
    for(let k of [-1,1]){
      const x=k*(half+1.24);
      box(x,.84,0,1.67,1.68,2.4,0x73767a);
      for(let j of [-1,1]){
        box(x,4.35,j*.76,.37,8.52,.38,steel);
        for(let l=0;l<5;l++)rod(x,l*1.41+1.55,j*.75,x,l*1.41+2.96,-j*.75,.083,steel,4);
      }
      box(x,4.29,1,1.25,5.51,.19,black);
      for(let l=0;l<4;l++)box(x,2.3+l*1.1,1.11,1.21,.38,.034,amber,0,.4);
      box(x,8.86,0,1.23,.58,2.37,iron);
      bulb(x,9.33,0,.21,0xff4631);
      occlusion(x,0,2.6,2.8);
    }
    const w=2*(half+1.32);
    for(let side of [-.85,.85]){
      for(let y of [6.86,8.86])box(0,y,side,w+.72,.26,.23,iron);
      for(let j=0;j<20;j++){
        let u=-w*.5+j*w/20;
        rod(u,j%2?6.86:8.86,side,u+w/20,j%2?8.86:6.86,side,.102,steel,4);
      }
    }
    box(0,7.88,1,w+.76,2.28,.25,black);
    sign(tile,0,7.88,1.134,w+.58,2.18);
    box(0,7.75,-.98,w+.2,1.59,.18,0x555a5c);
    if(tile===8){
      for(let k of [-1,1])box(k*1.76,6.52,.41,.13,.93,.12,iron);
      box(0,6.15,.7,5.16,1.02,.52,black);
      for(let i=-2;i<=2;i++){
        box(i*.96,6.17,1.04,.79,.84,.16,iron);
        rod(i*.96,6.17,1.13,i*.96,6.17,1.19,.33,black,10);
        bulb(i*.96,6.17,1.24,.29,0x88ffb7);
      }
    }
  }
  const orient=(p,d,y)=>[p.x+cos(p.yaw)*d,y,p.z-sin(p.yaw)*d];
  const fencePts=[],fenceUV=[];
  function safety(){
    const count=track?n:Math.round(half*2.26),sides=track?[-1,1]:[1];
    for(const side of sides){
      for(let i=0;i<count;i++){
        const get=k=>track?sample(k):{x:0,z:0,yaw:k*TAU/count};
        const p=get(i),q=get(i+1),mid=get(i+2);
        const to=(pt,d,h)=>orient(pt,side*(half+d),h);
        const shade=pick([0x828381,0x787977,0x848682,0x8c8a83]);
        const face=(offset0,h0,offset1,h1,tone,ao=.84)=>{
          const a=to(p,offset0,h0),b=to(q,offset0,h0),c=to(q,offset1,h1),d=to(p,offset1,h1);
          if(side===1){triangle(a,d,c,tone,ao,1,1);triangle(a,c,b,tone,ao,1,ao)}
          else{triangle(a,b,c,tone,ao,ao,1);triangle(a,c,d,tone,ao,1,1)}
        };
        face(.12,-.08,.12,.19,0x3c4041,.42);
        face(.12,.19,.32,.49,shade,.67);
        face(.32,.49,.32,1.04,shade);
        face(.32,1.04,.32,1.16,i%12<4?0xbd4e29:i%12<8?0xb7b6ac:iron);
        face(.32,1.16,.77,1.16,0xaca99f,1);
        face(.77,1.16,.77,-.05,0x575958);
        if(i%3===0){
          const edge=to(p,.51,0);begin(edge[0],edge[2],p.yaw);
          box(0,1.2,0,.28,.092,.17,side>0?amber:0xfdf7e0);
        }
        if(i%12<6&&i%2===0){
          const a=to(p,.301,.51),b=to(mid,.301,.51),c=to(mid,.301,1.038),d=to(p,.301,1.038);
          const logo=[9,10,11][floor(i/12)%3];
          panel(logo,side===1?[b,a,d,c]:[a,b,c,d],0xc6c2b9);
        }
        const fenced=track?(map===0?i%90<56:i%140<28):(i%42<12);
        if(fenced){
          const a=to(p,.62,1.15),b=to(q,.62,1.15),c=to(q,.62,3.54),d=to(p,.62,3.54);
          fencePts.push(...a,...b,...c,...a,...c,...d);fenceUV.push(0,0,1,0,1,1,0,0,1,1,0,1);
          if(i%2===0){
            begin(a[0],a[2],p.yaw);
            box(0,2.36,0,.087,2.54,.085,steel);
          }
          face(.59,3.51,.59,3.58,iron);
        }
        if(track){
          const future=get(i+7),past=get(i-7);
          const bend=Math.sin(future.yaw-past.yaw);
          if(abs(bend)>.27&&side*bend>0&&i%7===0){
            const pos=to(p,1.56,0);
            begin(pos[0],pos[2],p.yaw-side*.96);
            for(let k of [-1.25,1.25])box(k,1.74,0,.11,1.44,.12,steel);
            box(0,2.23,0,4.1,1.17,.145,black);
            sign(side>0?13:12,0,2.23,.084,4,1.09);
          }
          if((i+(side===1?6:0))%(night?12:(map===0||map===3)?13:24)===0){
            const lampPos=to(p,1.23,0);
            lamp(lampPos[0],lampPos[2],p.yaw-side*PI/2,(map===0||map===3)?10:7.25);
          }
        }else if(i%11===0){
          begin(0,0,p.yaw);
          const px=X(half+1.41,0),pz=Z(half+1.41,0);
          begin(px,pz,p.yaw-PI/2);
          box(0,2.14,0,5.2,1.54,.15,iron);sign(12,0,2.14,.083,5,1.39);
          for(let k of [-1.69,1.69])box(k,1.2,0,.13,1.42,.09,steel);
        }
      }
    }
    if(track){bridge(0);bridge(Math.round(n*.53),9)}
    if(night&&!track){
      for(let i=0;i<24;i++){
        const t=i*TAU/24;
        lamp(sin(t)*(half+1.94),cos(t)*(half+1.94),t+PI,12.41);
      }
      for(let z of [-82,-58,-29,26,54,78]){
        const side=Math.round(z/14)%2?1:-1;
        lamp(side*9.72,z,-side*PI/2,8.35);
        lamp(z,-side*9.73,side>0?0:PI,8.35);
      }
    }
    batch(painted);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d');ctx.strokeStyle='#888987';ctx.lineWidth=2;
    for(let i=-256;i<=512;i+=24){
      ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+256,256);ctx.moveTo(i,0);ctx.lineTo(i-256,256);ctx.stroke();
    }
    const meshTex=new T.CanvasTexture(canvas);meshTex.colorSpace=T.SRGBColorSpace;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(fencePts,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(fenceUV,2));
    scene.add(new T.Mesh(g,new T.MeshBasicMaterial({map:meshTex,color:0x575e61,side:T.DoubleSide,
      transparent:true,depthWrite:false,opacity:.83})));
  }
  safety();

  function container(x,z,a,stack=1,collide=false,detailed=true){
    begin(x,z,a);
    for(let i=0;i<stack;i++){
      const tone=pick(paint),y=i*2.67+1.33;
      box(0,y,0,11.9,2.61,2.44,tone);
      for(let k of [-1,1]){
        sign(i%3===0?floor(rand()*6):floor(rand()*4),0,y,k*1.231,k*11.83,2.51,tone);
        const x=k*5.963;
        panel(6,[[x,y-1.28,k*1.2],[x,y-1.28,-k*1.2],[x,y+1.28,-k*1.2],[x,y+1.28,k*1.2]]
          .map(([u,v,w])=>[X(u,w),v,Z(u,w)]),tone,.5);
        if(detailed){
          box(0,y+1.286*k,0,12.02,.105,2.56,0x414747);
          for(let l of [-1,1])box(k*5.95,y,l*1.215,.125,2.56,.082,iron);
        }
      }
    }
    if(collide)for(const d of [-4.6,-1.56,1.56,4.6])obstacle(X(d,0),Z(d,0),1.64);
    occlusion(0,0,8.48,2.62,.92);
  }
  function portCrane(x,z,a,details=true){
    begin(x,z,a);
    const body=pick([0x9f482d,0xc55d2e,0x9b4432,0xd78c39]),dark=0x5b3930;
    for(let s of [-1,1]){
      for(let k of [-1,1]){
        const u=s*6.6,v=k*4.41;
        box(u,.91,v,2.2,1.4,3.8,iron);
        box(u,2.06,v,2.15,1.08,3.88,body);
        rod(u,2.43,v,u*.71,20.23,v*.63,1.03,body,4,.83);
        rod(u,5.3,v,u*.15,19.5,v*.66,.45,body,4);
        rod(u,12.7,v*.78,u*.83,12.7,-v*.78,.46,dark,4);
        if(details){
          for(let d of [-1.23,1.23])rod(u-.97,.51,v+d,u+.97,.51,v+d,.53,black,8);
          rod(u,5.65,v,u*.73,15.2,-v*.71,.26,steel,4);
        }
      }
      box(0,7.36,s*4.06,12.85,.88,.68,body);
      box(0,19.9,s*3.1,13.21,1.21,.86,body);
      // Luffing boom, latticework, catwalk and tie cables.
      box(6.6,21.32,s*2.32,46.6,1.21,.63,body);
      box(6.6,23.81,s*2.32,46.6,.41,.42,body);
      for(let i=0;i<16;i++){
        const t=-16.6+i*2.9;
        rod(t,i%2?23.87:21.75,2.31*s,t+2.9,i%2?21.75:23.87,2.31*s,.185,body,4);
      }
      rod(-7.3,22.07,s*2.33,-2.62,34.03,s*1.76,.64,body,4,.76);
      rod(5.77,22.07,s*2.33,-2.62,34.03,s*1.76,.52,body,4,.76);
      for(let u of [-15.78,13.15,28.8])rod(-2.51,33.96,1.72*s,u,23.88,2.33*s,.072,0x444642,4);
      box(6.32,21.86,2.91*s,46.7,.127,.91,steel);
      if(details){
        box(6.32,22.83,3.29*s,46.72,.079,.084,0xd1a349);
        for(let i=0;i<21;i++)box(-16.75+i*2.3,22.38,3.29*s,.064,1.04,.075,0xb38b36);
        for(let i=0;i<9;i++)box(-15+i*5.2,21.59,0,.24,.34,4.62,iron);
      }
      for(let k of [-1,1]){
        rod(11.57+k*4,20.86,s*1.16,11.57+k*3.06,14.04,s*.9,.05,iron,4);
      }
    }
    box(11.6,14.16,0,8.8,.66,2.41,amber);box(11.6,13.71,0,8.74,.22,2.61,black);
    sign(7,11.6,14.16,1.211,8.59,.48);
    box(-2.61,34.22,0,2.77,.68,4.53,body);bulb(-2.61,34.91,0,.27,0xff483a);
    box(-12.15,22.69,0,6.42,3.71,5.26,0xaaa593);
    for(let k of [-1,1]){
      box(-12.18,23.13,2.67*k,5.71,1.08,.16,0x263542);
      sign(14,-12.1,21.69,k*2.665,k*5.8,1.21);
    }
    box(-12.15,24.69,0,7.03,.28,5.88,iron);
    box(5.74,19.92,-.32,2.99,2.7,3.12,steel);
    box(5.74,20.04,-.32,3.05,1.56,3.15,0x122431);
    for(let i of [4.32,5.71,7.11])box(i,19.47,-.32,.1,2.96,3.3,0xe7d5a5);
    if(details){
      for(let j=0;j<20;j++)box(-6.48+j*.066,2.6+j*.79,4.96-j*.069,.94,.055,.12,amber);
      for(let sign of [-.49,.49])rod(-6.46+sign,2.33,4.98,-5.18+sign,18.48,3.6,.063,amber,4);
    }
    occlusion(0,0,13,9,.71);
  }
  function chimney(x,z,h,r){
    begin(x,z);
    rod(0,0,0,0,h,0,r,0x777570,12,.64);
    for(let i=0;i<6;i++)rod(0,h*(.64+.06*i),0,0,h*(.70+.06*i),0,r*(.79-.021*i),i%2?0xa94430:0xdbd6c6,12,.99);
    for(let i=1;i<=5;i++)rod(0,h*i/5-.18,0,0,h*i/5,0,r*(1.125-.064*i),iron,12);
    rod(0,h,0,0,h+.43,0,r*.68,0x242729,12);
    bulb(0,h+.59,0,.31,0xff4932);
  }
  function silo(x,z,h=12,r=4){
    begin(x,z);
    rod(0,0,0,0,h,0,r,0xb3b4ad,18);
    rod(0,h,0,0,h+1.51,0,r*1.05,steel,18,.27);
    for(let k=0;k<4;k++)rod(0,k*h/4,0,0,k*h/4+.21,0,r*1.02,0x555d5e,18);
    rod(0,h*.6,0,0,h*.73,0,r*1.01,0x95432e,18);
    rod(0,.41,r+.19,0,h+1.33,r+.19,.174,iron,6);
    rod(0,h+1.33,r+.19,0,h+1.33,.81,.174,iron,6);
    occlusion(0,0,r*1.87,r*1.86,.89);
  }
  function depot(x,z,a){
    begin(x,z,a);
    box(0,5.71,0,33.1,11.41,16.04,0x797e7b);
    box(0,11.59,0,34.08,.47,17.41,0x343b3c);
    box(0,10.76,8.07,33.2,.69,.14,rust);
    for(let k of [-1,0,1]){
      const u=k*10;
      box(u,3.19,8.13,8.62,6.35,.27,iron);
      box(u,3.03,8.29,7.95,6.08,.17,0x5d686b);
      for(let j=1;j<12;j++)box(u,j*.51,8.398,7.93,.041,.08,0x33373a);
      for(let s of [-1,1]){
        box(u+s*4.27,1.09,8.58,.22,2.19,.21,amber);
        box(u+s*4.27,1.41,8.58,.24,.36,.23,black);
      }
      box(u,7.05,8.64,9.43,.22,1.52,iron);
      box(u,9.09,8.11,9.41,1.61,.14,0x253340);
      for(let j=-3;j<=3;j++)box(u+j*1.37,9.1,8.26,.084,1.69,.13,steel);
      bulb(u,6.85,9.19,.29,0xffe6c6);
      box(u,12.17,-2.1,3.91,.73,3.47,steel);
    }
    box(0,12.88,6.19,10.83,2.64,.24,iron);sign(14,0,12.88,6.33,10.65,2.55);
    occlusion(0,0,24,16,.91);
  }
  function skyline(){
    const downtown=landscape.clone();
    downtown.onBeforeCompile=shader=>{
      shader.uniforms.uNoise={value:tex};
      shader.vertexShader='varying vec3 vBlock;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n vBlock=position;');
      shader.fragmentShader='varying vec3 vBlock; uniform sampler2D uNoise;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`
        #include <color_fragment>
        vec2 grid=vec2((vBlock.x+vBlock.z)*.417,vBlock.y*.301);
        vec2 cell=abs(fract(grid)-.5);
        float glass=step(cell.x,.39)*step(cell.y,.291);
        float shade=texture2D(uNoise,(floor(grid)+.5)/512.).b;
        diffuseColor.rgb*=1.-glass*(.29+shade*.53);
        totalEmissiveRadiance+=vec3(.39,.246,.115)*step(.89,shade)*glass;
        `);
    };
    for(let i=0;i<151;i++){
      const t=i*TAU/151;
      const radius=between(76,176),x=cx+sin(t)*(rx+radius),z=cz+cos(t)*(rz+radius);
      if(!clear(x,z,24))continue;
      const w=between(9,24),d=between(10,26),h=between(13,69)+(i%7===0?29:0);
      const c=pick([0x545e68,0x777c81,0x424e59,0x988e87,0x3e4a56]);
      begin(x,z);box(0,h/2,0,w,h,d,c);
      if(i%2)box(0,h+1.36,0,w*.71,2.71,d*.72,steel);
      if(i%5===0){
        box(0,h+3.19,0,w*.54,6.5,d*.62,c);
        box(0,h+8.77,0,.33,11.71,.32,iron);
      }
    }
    batch(downtown,false);
  }
  function seaport(){
    skyline();
    if(track){
      portCrane(-22,-45,.1);
      portCrane(26,-99,PI-.12);
      portCrane(-29,54,-.22);
      depot(23,-34,-PI/2);depot(-26,-94,PI/2);
      for(let j=0;j<4;j++)container(-14,-14+j*13,PI/2,2+(j%2));
      for(let j=0;j<4;j++)container(13.7,5+j*13,PI/2,1+(j%3));
      for(let j=0;j<3;j++)chimney(-39-j*7,-136+j*5,36+j*8,2.22);
      for(let k=0;k<4;k++)silo(33+k*10,-66,12+k*2,4.51);
      batch(painted);
      for(let i=46;i<n-58;i+=7){
        const s=(i%3?1:-1),u=sample(i,15.31*s);
        if(clear(u.x,u.z,5.51))container(u.x,u.z,u.yaw+PI/2,1+floor(rand()*3),false,i%4===0);
        const k=sample(i,-19.04*s);
        if(i%3===0&&clear(k.x,k.z,6.2))container(k.x,k.z,k.yaw+PI/2,1+floor(rand()*3),false,false);
      }
      for(let i=99;i<n-61;i+=58){
        const s=i%3?1:-1,u=sample(i,s*32);
        if(!clear(u.x,u.z,20))continue;
        if(i%4===1)depot(u.x,u.z,u.yaw-s*PI/2);
        else portCrane(u.x,u.z,u.yaw+(s>0?PI:0),false);
      }
      batch(painted);
    }else{
      // Collision volumes only for solids in the playable circle.
      const groups=[[-14,21,1.57,2],[16,18,.19,2],[-30,-14,.2,1],[26,-26,-.73,2],
        [-31,32,.67,1],[29,34,-.42,2],[45,-12,-.91,2],[-15,-42,-.49,1],
        [78,15,1.49,2],[-74,-31,.29,1],[21,75,1.58,2],[19,-80,1.2,2],[-19,79,.71,2]];
      for(const row of groups)container(...row,true);
      for(let i=0;i<14;i++){
        let t=i*TAU/14;
        lamp(sin(t)*102.1,cos(t)*102.1,PI+t,11);
      }
      for(let z of [-71,-37,37,71])for(let x of [-10.91,10.92])lamp(x,z,x>0?-PI/2:PI/2,8.5);
      for(let [x,z,r] of [[-26,15,3.41],[42,13,3.8],[-34,-31,4.2],[71,-26,4.7]]){
        silo(x,z,between(6,10),r);obstacle(x,z,r);
      }
      batch(painted);
      portCrane(-120,0,-.12);
      portCrane(115,38,PI-.11);
      portCrane(42,-113,PI+.04);
      portCrane(-23,-114,.24);
      depot(-78,89,2.52);depot(-75,-97,.62);
      for(let k=-2;k<=2;k++)chimney(71+k*6,110-k*4,35+5*k,2.6);
      batch(painted);
    }
    // Breakwater and service yards form a second, deeper layer behind the road.
    for(let i=0;i<64;i++){
      const t=i*TAU/64,offset=between(26,41);
      const x=cx+sin(t)*(rx+offset),z=cz+cos(t)*(rz+offset);
      if(clear(x,z,7))container(x,z,t,1+floor(rand()*4),false,false);
      if(i%6===0&&clear(x,z,14)){
        for(let j=0;j<3;j++)silo(x+sin(t)*15+cos(t)*j*10,z+cos(t)*15-sin(t)*j*10,between(11.4,19.7),4.4);
        if(i%12===0)chimney(x+sin(t)*28,z+cos(t)*28,between(32,58),2.61);
      }
    }
    batch(painted,false);
    // Elevated freight viaduct, parapet and pier caps.
    for(let edge of [-1,1]){
      begin(cx,cz+edge*(rz+48),0);
      const count=ceil((rx+139)/20);
      box(0,12.5,0,count*40,1.46,12.1,0x757675);
      for(let k of [-1,1]){
        box(0,13.71,5.93*k,count*40,.96,.29,0x919392);
        box(0,11.71,4.85*k,count*40,.59,.56,iron);
      }
      for(let i=-count;i<count;i++){
        box(i*20,5.45,0,2.21,10.9,4.39,0x8a8882);
        box(i*20,11.19,0,2.81,1.27,10.44,0x767878);
        box(i*20,16.82,5.59,.18,6.56,.18,iron);
        box(i*20,20.12,4.23,.29,.27,3.26,iron);
      }
    }
    batch(landscape,false);
  }
  if(map===0)seaport();
  function ridges(alpine){
    const material=landscape.clone();
    material.onBeforeCompile=shader=>{
      shader.uniforms.uNoise={value:tex};
      shader.uniforms.uRidgeScan={value:api.cliffPhoto||tex};
      shader.uniforms.uRidgeWeight={value:api.cliffPhoto?1:0};
      shader.uniforms.uMountain={value:alpine?1:0};
      shader.uniforms.uSnowHeight={value:weather===3?4:alpine?39:116};
      shader.vertexShader='varying vec3 vCrag; varying float vRise;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n vCrag=position;vRise=normal.y;');
      shader.fragmentShader='varying vec3 vCrag; varying float vRise; uniform sampler2D uNoise,uRidgeScan; uniform float uMountain,uSnowHeight,uRidgeWeight;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`
        #include <color_fragment>
        vec2 st=vec2(vCrag.x+vCrag.z,vCrag.y+.3*vCrag.z);
        float tarnish=texture2D(uNoise,st*.009).r;
        float flecks=texture2D(uNoise,st*.066).g;
        float erosion=texture2D(uNoise,vec2(st.x*.03,vCrag.y*.004)).r;
        float strata=texture2D(uNoise,vec2(st.x*.003,(vCrag.y+erosion*1.35)*.072)).r;
        float frost=smoothstep(-5.,9.,vCrag.y-uSnowHeight+(tarnish-.5)*53.);
        float cover=frost*smoothstep(.43,.92,vRise+(erosion-.5)*1.52+(tarnish-.5)*.81);
        diffuseColor.rgb*=.35+.68*tarnish+.34*erosion+.24*flecks;
        diffuseColor.rgb*=mix(.48+strata,1.,uMountain);
        if(uRidgeWeight>.5){
          vec3 rock=texture2D(uRidgeScan,st*.059).rgb;
          diffuseColor.rgb*=clamp(.65+rock*2.7,.58,1.56);
        }
        vec3 snow=vec3(.58,.68,.78)*(.57+.6*tarnish+.2*flecks);
        diffuseColor.rgb=mix(diffuseColor.rgb,snow,cover);
        `);
    };
    const count=237,cols=[],steps=[0,5,11,19,30,44,59,80,105,129,161,205,254];
    for(let i=0;i<count;i++){
      const a=i*TAU/count,sa=sin(a),ca=cos(a);
      let inner=track?0:104;
      if(track)for(const p of points){
        const x=p.x-cx,z=p.z-cz;
        const lateral=abs(x*ca-z*sa);
        if(lateral<43)inner=max(inner,x*sa+z*ca+Math.sqrt(43*43-lateral*lateral)-16);
      }
      inner=max(104,inner);
      const crest=abs(sin(a*4+1.79)+.53*sin(a*7-.8)+.18*sin(a*17)+.067*sin(a*38));
      const peak=alpine?34+crest*43:18+crest*22;
      cols.push(steps.map((d,j)=>{
        const r=inner+d+(d>0?between(-1.7,1.7):0);
        const ridge=.84+.16*abs(sin(a*17+d*.007));
        const gradient=min(1.03,d/(alpine?125:94))*max(.51,1.03-max(d-145,0)/210);
        const y=j===0?-2:max(-1,peak*gradient*ridge*between(.93,1.07)+sin(a*44+d*.023)*min(4,d*.073));
        return [cx+sa*r,y,cz+ca*r];
      }));
    }
    for(let i=0;i<count;i++)for(let j=0;j<steps.length-1;j++){
      const a=cols[i],b=cols[(i+1)%count],c=alpine?(j<3?0x4c5048:0x64676b):0x935736;
      const q=between(.86,1.07);
      triangle(a[j],a[j+1],b[j],c,q,q*.87,q);triangle(b[j],a[j+1],b[j+1],c,q*.88,q,q);
    }
    batch(material,false);
  }
  function lodge(x,z,a,collides=false){
    begin(x,z,a);
    box(0,2.77,0,13.43,5.55,7.85,0x684436);
    for(let i=0;i<13;i++)box(0,.27+i*.42,0,13.52,.083,7.98,0x51362b);
    box(0,.42,0,13.83,.84,8.11,0x686866);
    for(let k of [-1,1]){
      box(k*3.71,6.45,0,8.23,.52,9.52,0x33383a,0,-k*.337);
      box(k*3.71,6.73,0,8.29,.22,9.66,weather===3?0xd4e1e9:0x747c7e,0,-k*.337);
      for(let m of [-1,1]){
        box(k*3.52,6.35,m*4.74,8.32,.19,.15,0x472e1d,0,-k*.337);
        for(let l of [2.03,4.87]){
          box(l*k,2.76,m*4.01,2.01,2.34,.14,0x281d18);
          box(l*k,2.76,m*4.09,1.81,2.13,.14,0xd1a162);
          box(l*k,2.76,m*4.16,.11,2.15,.095,iron);
          box(l*k,2.76,m*4.16,1.92,.1,.095,iron);
        }
        box(k*6.95,2.43,m*4.21,.26,5.11,.25,0x543a2f);
      }
      box(k*1.78,5.71,0,3.54,.43,8,0x583926);
    }
    box(0,6.24,0,3.61,.68,8,0x624333);box(0,6.81,0,2.31,.86,8,0x644333);
    box(0,1.66,4.02,1.67,3.31,.21,0x3e2519);
    box(-4,7.31,1.01,1.04,3.65,1.03,0x6a5654);box(-4,9.21,1.01,1.25,.25,1.21,iron);
    if(collides)for(let k of [-4.3,0,4.3])obstacle(X(k,0),Z(k,0),4.09);
    occlusion(0,0,10.31,7.88,.93);
  }
  // Crossed, alpha-tested spruce branch cards. Needle clusters are drawn once
  // per sheet, then shared by all the trees instead of thousands of materials.
  function forest(crowns=[],reserved=[]){
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=768;
    const g=canvas.getContext('2d');
    const snowy=weather===3;
    for(let j=0;j<4;j++){
      g.save();g.translate(j*256+128,0);g.beginPath();g.rect(-127,0,254,768);g.clip();
      const twig=(x,y,u,v,line,tint)=>{
        g.strokeStyle=tint;g.lineWidth=line;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
      };
      twig(0,758,0,150,12,'#453a2a');twig(0,648,0,16,5,'#352f23');
      const branches=143+j*14;
      for(let k=0;k<branches;k++){
        const t=k/branches,s=k%2?1:-1,y=681-652*t;
        const width=(116-j*5)*(1-t)**.74*between(.32,1.08)+2;
        const fall=between(14,79)*(1-t*.54),bend=between(18,43);
        const col=pick(['#243a2d','#1b3325','#203525','#384b33','#2f493c']);
        for(let f=0;f<18;f++){
          const v=f/18,u=(f+1)/18;
          const x=s*width*v,h=y+fall*v-bend*v*v;
          twig(x,h,s*width*u,y+fall*u-bend*u*u,(1-v)*5+1,col);
          const sz=(.72+width*.005)*(1-v*.67);
          for(let l=0;l<4;l++){
            const dx=between(0,18)*s*sz,dy=between(-21,32)*sz;
            twig(x,h,x+dx,h+dy,between(1,4.6),pick([col,'#192e23','#294034','#53644a','#425a42']));
          }
          if(snowy&&rand()>.21)twig(x,h-3,s*width*u,y+fall*u-bend*u*u-3,between(6,15),'#ccd5d3');
        }
      }
      g.restore();
    }
    const trees=new T.CanvasTexture(canvas);trees.colorSpace=T.SRGBColorSpace;trees.anisotropy=2;
    const mat=new T.MeshLambertMaterial({map:trees,vertexColors:true,side:T.DoubleSide,alphaTest:.39});
    const time={value:0};animations.push(t=>time.value=t);
    mat.onBeforeCompile=shader=>{
      shader.uniforms.uForestTime=time;
      shader.vertexShader='uniform float uForestTime;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`
        #include <begin_vertex>
        float gust=sin(position.x*.13+position.z*.08+uForestTime*.82);
        transformed.x+=uv.y*uv.y*(.14*gust+.05*sin(uForestTime*1.72+position.z));
        transformed.z+=uv.y*uv.y*.086*gust;
        `);
    };
    const xyz=[],uvs=[],rgb=[];
    function spruce(x,z,h,near=false,base=0,width=0){
      const variant=floor(rand()*4),a=rand()*PI;
      const w=width||h*between(.132,.219),b=between(.73,1.3);
      for(let k=0;k<2;k++){
        const dx=cos(a+k*PI/2)*w,dz=sin(a+k*PI/2)*w;
        const verts=[[x-dx,base-.22,z-dz],[x+dx,base-.22,z+dz],[x+dx,h+base,z+dz],[x-dx,h+base,z-dz]];
        for(let i of [0,1,2,2,3,0]){
          xyz.push(...verts[i]);uvs.push((variant+(i===0||i===3?.005:.995))*.25,i>1?.999:.001);
          const t=i>1?b:b*.34;rgb.push(t,t,t);
        }
      }
      if(near){
        rod(x,-.1,z,x,h*.51,z,.015*h,0x48392b,6,.47);
        occlusion(x,z,w*1.36,w*1.35,.86);
      }
    }
    begin();
    for(let [x,z,height,base,w] of crowns)spruce(x,z,height,false,base,w);
    const excluded=(x,z)=>reserved.some(([u,v,r])=>(x-u)**2+(z-v)**2<r*r);
    for(let i=0;i<4050;i++){
      const x=cx+between(-rx-53,rx+53),z=cz+between(-rz-53,rz+53);
      if(!clear(x,z,3.8)||excluded(x,z))continue;
      const h=between(6.7,21.2)*(.91+.15*sin(x*.13+z*.12));
      spruce(x,z,map===7?h*1.35:h,false);
    }
    if(track){
      for(let i=0;i<n;i+=3)for(let k of [-1,1]){
        const p=sample(i,k*between(15.6,22));
        if(clear(p.x,p.z,4)&&i%23<18&&!excluded(p.x,p.z))spruce(p.x,p.z,between(6.42,16.9),true);
      }
    }else{
      for(let j=0;j<320;j++){
        const a=rand()*TAU,d=between(104.7,117.6);
        spruce(d*sin(a),d*cos(a),between(10.3,25.9));
      }
      if(map!==7)for(const [x,z,r] of [[15,14,2],[-16,22,2.6],[31,30,3.4],[45,-15,2.4],[-39,-17,2.49],
        [-19,-42,2],[13,-41,3.11],[20,73,3],[-77,-20,2.4],[72,-19,2],[-34,73,2.5],[39,-70,3]]){
        for(let k=0;k<5;k++)spruce(x+sin(k*1.3)*r*.69,z+cos(k*1.3)*r*.7,between(7,15),true);
        obstacle(x,z,r);
      }
    }
    if(track||map!==7)batch(painted);
    const gTree=new T.BufferGeometry();
    gTree.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    gTree.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    gTree.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));gTree.computeVertexNormals();
    const mesh=new T.Mesh(gTree,mat);mesh.receiveShadow=true;scene.add(mesh);
  }
  function gallery(start,len){
    const c=0x5d6368,r=half+1.93;
    for(let j=0;j<=len;j++){
      const p=sample(start+j);begin(p.x,p.z,p.yaw);
      for(let k of [-1,1]){
        box(k*r,4.03,0,.91,8.08,2.45,c);
        box(k*(r-.48),4.26,0,.21,.53,2.63,amber);
        if(j%3===0){
          box(k*(r-1.11),6.43,0,.59,3.17,.73,c,0,k*.73);
          box(k*(r-2.28),7.54,0,.65,.31,1.17,iron);
          bulb(k*(r-2.28),7.29,0,.39,0xffdb9c);
        }
      }
      box(0,8.79,0,r*2+1.49,1.62,3.79,c);
      if(j===0||j===len){
        box(0,9.01,0,2*r+2.55,2.22,1.14,0x7d8184);
        for(let k of [-1,1])box(k*r,4.12,0,1.91,8.27,1.57,0x7b8182);
        if(j===0)sign(14,0,9.01,.59,9.62,1.97);
      }
    }
  }
  function alpine(){
    ridges(true);
    if(track){
      for(let i of [21,110,197,269,352,475,545,636]){
        const side=i%2?1:-1,p=sample(i,23.91*side);
        if(clear(p.x,p.z,9))lodge(p.x,p.z,p.yaw-PI/2*side);
      }
      gallery(floor(n*.738),14);
    }else{
      lodge(-26,30,.97,true);lodge(24,-23,-.81,true);lodge(-77,27,1.21,true);
      for(let i=0;i<10;i++){
        const a=i/10*TAU;
        lodge(111*sin(a),111*cos(a),a+PI);
      }
      for(let z of [-71,-37,37,71])for(let x of [-10.91,10.92])lamp(x,z,x>0?-PI/2:PI/2,8.5);
    }
    batch(painted);
    forest();
  }
  if(map===2)alpine();
  function derrick(x,z,a,h){
    begin(x,z,a);
    for(let i=0;i<4;i++){
      const u=i<2?1:-1,v=i%2?1:-1;
      rod(u*3,0,v*3,u*.76,h,v*.76,.23,iron,4,.79);
      for(let j=0;j<6;j++){
        const w=3-2.24*j/6,d=3-2.24*(j+1)/6;
        rod(u*w,j*h/6,v*w,-u*d,(j+1)*h/6,v*d,.077,rust,4);
        rod(u*w,j*h/6,v*w,u*d,(j+1)*h/6,-v*d,.077,steel,4);
        rod(u*w,j*h/6,v*w,-u*w,j*h/6,v*w,.155,iron,4);
      }
    }
    box(0,h,0,3.8,.57,3.21,iron);box(0,h+.66,0,1.66,1.1,1.75,rust);
    box(0,1.8,0,5.64,3.61,5.62,0x71412e);
    bulb(0,h+1.53,0,.24,0xff4633);
    occlusion(0,0,7.77,7.18,.79);
  }
  function canyon(){
    ridges(false);
    for(let i=0;i<88;i++){
      const a=i/88*TAU,r=between(7,20),x=cx+sin(a)*(rx+34+r*1.14),
        z=cz+cos(a)*(rz+34+r*1.14);
      if(clear(x,z,r*1.84))mesa(x,z,r,r*.75,between(15,54),i%4===0);
    }
    for(let j=0;j<50;j++){
      const x=cx+between(-rx,rx),z=cz+between(-rz,rz),r=between(4.5,15);
      if(clear(x,z,r*1.86))mesa(x,z,r,r*.77,between(9,43),false);
    }
    for(let i=0;i<n;i+=5){
      for(let k of [-1,1]){
        if(rand()<.39)continue;
        const r=between(1.7,7.6),p=sample(i,k*(14+r));
        if(!clear(p.x,p.z,r))continue;
        begin(p.x,p.z,rand()*TAU);
        boulder(0,.61,0,r,r*between(.56,1.11),r*.88,pick([0xa15a36,0xa36b4c,0x804730]));
        boulder(r*.72,.19,-.18,r*.44,r*.41,r*.61,0xab6d48);
        occlusion(0,0,r*1.59,r*1.48,.76);
      }
    }
    batch(strata,false);
    for(let i=0;i<n;i+=44){
      const k=i%3?1:-1,p=sample(i,26*k);
      if(clear(p.x,p.z,6))derrick(p.x,p.z,p.yaw,between(15,25));
    }
    for(let i=0;i<n;i+=5){
      const p=sample(i,between(13.2,19.1)*(i%2?1:-1));
      if(!clear(p.x,p.z,1.7))continue;
      begin(p.x,p.z,rand()*TAU);
      const h=between(2.4,5.6),r=h*.046,c=pick([0x3e503a,0x667044,0x51583c]);
      rod(0,0,0,0,h,0,r,c,7,.83);
      for(let k of [-1,1]){
        const t=between(.24,.5)*h;
        rod(0,t,0,k*r*3.1,t+.14,0,r*.68,c,6);
        rod(k*r*3.1,t+.14,0,k*r*3.31,t+between(.18,.43)*h,0,r*.68,c,6,.86);
      }
      occlusion(0,0,.93,1.08);
    }
    batch(painted);
    begin();
    for(let i=0;i<n;i+=15){
      const p=sample(i,-13.1),q=sample(i+15,-13.1);
      if(!clear(p.x,p.z,.7))continue;
      rod(p.x,0,p.z,p.x,9.41,p.z,.153,0x553930,7,.69);
      box(p.x,8.76,p.z,3.78,.21,.23,0x554039,p.yaw);
      for(let k of [-1,0,1]){
        const a=orient(p,k*1.54,8.89),b=orient(q,k*1.54,8.89);
        for(let l=0;l<6;l++){
          const s=l/6,t=(l+1)/6;
          rod(a[0]+s*(b[0]-a[0]),8.89-5.3*s*(1-s),a[2]+s*(b[2]-a[2]),
            a[0]+t*(b[0]-a[0]),8.89-5.3*t*(1-t),a[2]+t*(b[2]-a[2]),.026,iron,3);
        }
      }
    }
    batch(landscape,false);
  }
  if(map===1)canyon();
  const helpers={...api,cx,cz,rx,rz,n,half,step,sample,clear,panel,sign,bulb,lamp,container,silo,depot,glow,ridges,forest,lodge,chimney};
  if(map>2&&map<6)buildDistrict(helpers);
  if(map>=6&&map<9)buildFrontier(helpers);
  if(map>8)buildExpedition(helpers);
  flushSigns();lights();
}
