import * as T from 'three';

const {PI,sin,cos,hypot,floor,max,min,abs,atan2}=Math,TAU=PI*2;
const steel=0x6a7075,iron=0x292d33,dark=0x15191e,ivory=0xe6dfc9,vapor=0x2a3a4b;

export function buildDistrict(a){
  if(a.map===3)neonHarbor(a);
  if(a.map===4)pacificRun(a);
  if(a.map===5)ironfield(a);
}

// Luminous commercial facades share one LED sheet and a single draw call.
function makeLights({scene,X,Z,rand,night,lights,animations}){
  const c=document.createElement('canvas'),g=c.getContext('2d');
  c.width=2048;c.height=2048;
  const words=['AFTER DARK','HYDRA','SECTOR  09','AIRWAVE','NIGHTLINE','V O L T','BAY  CITY','NEON  /  04'];
  const caps=['METRO    /    02:15','TWIN   TURBO','UNDERGROUND','98.4   FM','CENTRAL   STATION','ELECTRIC   DRIVE','PORT   DISTRICT','HARBOUR   EXPRESS'];
  for(let i=0;i<8;i++){
    const hot=i%2?'#ff2056':'#0deaf7',cold=i%2?'#4c0c39':'#092952';
    g.save();g.translate(i%2*1024,floor(i/2)*512);g.beginPath();g.rect(0,0,1024,512);g.clip();
    const gradient=g.createLinearGradient(0,0,910,430);
    gradient.addColorStop(0,cold);gradient.addColorStop(.64,'#090d1e');gradient.addColorStop(1,cold);
    g.fillStyle=gradient;g.fillRect(0,0,1024,512);
    g.lineWidth=7;g.strokeStyle=hot;g.strokeRect(11,11,1002,490);
    g.shadowColor=hot;g.shadowBlur=23;
    for(let k=0;k<8;k++){
      g.beginPath();g.arc(i%3?948:109,137,78+k*29,0,TAU);
      g.lineWidth=3.7;g.stroke();
    }
    g.fillStyle='rgba(6,9,24,.82)';g.fillRect(0,154,1024,221);
    g.fillStyle=hot;g.fillRect(0,142,1024,7);g.fillRect(0,383,1024,4);
    g.textAlign='center';g.textBaseline='middle';
    g.font='900 169px Impact, Arial Black, Arial';
    g.save();g.translate(512,267);g.transform(1,0,-.17,1,0,0);
    for(let k=0;k<2;k++)g.fillText(words[i],0,0,922);
    g.fillStyle='#ffeef5';g.shadowBlur=3;g.fillText(words[i],0,0,922);g.restore();
    g.font='900 53px Arial';g.fillStyle='#e2f9ff';g.fillText(caps[i],512,446,834);
    g.fillStyle=hot;
    for(let j=0;j<13;j++)g.fillRect((i%3?60:558)+j*28,68,16,43);
    g.shadowBlur=0;g.fillStyle='rgba(0,0,0,.27)';
    for(let k=0;k<512;k+=5)g.fillRect(0,k,1024,1.3);
    for(let k=0;k<430;k++)g.fillRect(rand()*1024,rand()*512,3,3);
    g.restore();
  }
  const pos=[],uv=[];
  function sign(index,x,y,z,w,h){
    for(let i of [0,1,2,2,3,0]){
      const u=i===1||i===2?1:0,v=i>1?1:0;
      const dx=x+(u-.5)*w;
      pos.push(X(dx,z),y+(v-.5)*h,Z(dx,z));
      uv.push((index%2+.004+u*.992)/2,1-(floor(index/2)+.997-v*.994)/4);
    }
  }
  return {sign,done(){
    const atlas=new T.CanvasTexture(c);atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const mat=new T.MeshBasicMaterial({map:atlas,side:T.DoubleSide});
    if(night)animations.push(()=>mat.color.setRGB(1+.82*lights.darkness.value,1+.68*lights.darkness.value,1+.96*lights.darkness.value));
    scene.add(new T.Mesh(geom,mat));
  }};
}

function neonHarbor(a){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,lamp,
    triangle,occlusion,animations,obstacle,painted,between,rand,pick,sign}=a;
  const cyan=0x20eeff,pink=0xff174e;
  const signs=makeLights(a),strips=[];
  const clock={value:0};animations.push(t=>clock.value=t);
  const edifice=new T.MeshStandardMaterial({vertexColors:true,metalness:.23,roughness:.36,envMapIntensity:.35});
  edifice.onBeforeCompile=shader=>{
    shader.uniforms.uNoise={value:tex};
    shader.uniforms.uTimeCity=clock;
    shader.uniforms.uCityNight=a.lights.darkness;
    shader.vertexShader='varying vec3 vTown;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvTown=position;');
    shader.fragmentShader='varying vec3 vTown; uniform sampler2D uNoise; uniform float uTimeCity,uCityNight;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec2 facade=vec2(vTown.x+vTown.z,vTown.y);
      vec2 grid=facade*vec2(.55,.306);
      vec2 cell=abs(fract(grid)-.5);
      vec2 id=floor(grid);
      vec3 random=texture2D(uNoise,(id+.5)/512.).rgb;
      float floorLit=texture2D(uNoise,(floor(grid*vec2(.18,1.))+.5)/512.).g;
      float glass=(1.-smoothstep(.405,.448,cell.x))*(1.-smoothstep(.29,.352,cell.y));
      float shutter=smoothstep(.08,.99,random.b)*.26+.73;
      float lightOn=step(.49,random.g*.36+floorLit*.64);
      vec3 lamp=mix(vec3(.86,.43,.237),vec3(.29,.61,.89),smoothstep(.28,.64,random.r));
      lamp*=.26+random.b*.83;
      float scanning=.82+.17*sin(uTimeCity*.72+random.b*21.);
      float bands=step(.054,fract(grid.y*17.));
      float vertical=smoothstep(.465,.482,cell.x);
      float env=.4+.6*sin(facade.x*.161+.9*random.r);
      totalEmissiveRadiance+=glass*(lightOn*lamp*scanning*shutter*(.76+.24*bands)*(.06+.94*uCityNight)
        +vec3(.016,.039,.096)*(.24+.78*env));
      totalEmissiveRadiance+=.047*vec3(.15,.43,.8)*vertical;
      diffuseColor.rgb*=1.-glass*.58;
      diffuseColor.rgb+=glass*vec3(.089,.136,.171)*(.46+.54*env)*(1.-uCityNight);
      `);
  };
  function tower(x,z,w,d,h,yaw,near=false){
    begin(x,z,yaw);
    const tint=pick([0x253445,0x1e2c3c,0x222536,0x273b4d,0x2f2c3e]);
    box(0,h/2,0,w,h,d,tint);
    const tall=h>51;
    if(tall){
      box(0,h+3.74,0,w*.74,7.48,d*.81,tint);
      box(0,h+9.41,0,w*.44,4,d*.49,tint);
      rod(0,h+11,0,0,h+19,0,.18,steel,4,.37);
      if(rand()>.74)bulb(0,h+19,0,.23,0xff1a33);
    }
    const tint2=pick([cyan,pink,0x48a7ff,0xd947ff,0xff8152]);
    strips.push([x,z,yaw,0,h+.34,0,w+.18,.41,d+.19,tint2]);
    if(!near)return;
    for(let k of [-1,1]){
      strips.push([x,z,yaw,k*(w*.5-.23),h/2,d*.5+.09,.15,h,.19,tint2]);
      strips.push([x,z,yaw,0,h*.36+k*.41,d*.5+.061,w,.16,.12,tint2]);
    }
    box(0,2.1,d*.5+.49,w,4.2,1.11,iron);
    const kind=floor(rand()*8);
    signs.sign(kind,0,7.74,d*.5+.15,w*.82,min(6.23,w*.415));
    if(!track){
      signs.sign((kind+3)%8,0,6.12,-d*.5-.09,-w*.94,min(6.23,w*.43));
      strips.push([x,z,yaw,0,2.7,-d*.5-.13,w,.18,.21,tint2]);
      for(let k of [-1,1])strips.push([x,z,yaw,k*w*.49,h/2,-d*.5-.10,.14,h,.2,tint2]);
    }
    if(h>30&&rand()>.5)signs.sign((kind+5)%8,0,h*.76,d*.5+.14,w*.84,w*.59);
    strips.push([x,z,yaw,0,3.98,d*.5+1.07,w,.19,.28,tint2]);
    occlusion(0,d*.5,w*.81,4.82,.81);
  }
  for(let i=0;i<225;i++){
    const t=i*TAU/225,r=between(52,142),x=cx+(rx+r)*sin(t),z=cz+(rz+r)*cos(t);
    if(!clear(x,z,24))continue;
    tower(x,z,between(11.9,24),between(14,26),between(31,118),0);
  }
  if(track){
    for(let i=0;i<n;i+=11){
      for(let s of [-1,1]){
        let p=sample(i,s*23.4);
        if(clear(p.x,p.z,10.8))tower(p.x,p.z,between(14.5,20.1),14,between(18,75),p.yaw-PI/2*s,true);
        p=sample(i,s*51);
        if(clear(p.x,p.z,16))tower(p.x,p.z,between(15,26),20,between(48,96),0);
      }
    }
  }else{
    for(let i=0;i<39;i++){
      const t=i*TAU/39;
      tower(sin(t)*115,cos(t)*115,between(16,19),16,between(19,82),PI+t,true);
    }
    for(let [x,z,r,h] of [[-19,23,5.61,18],[19,19,5.02,24],[-32,-24,5.31,33],[27,-23,6,25],
      [18,79,6.12,27],[-76,24,5.8,28],[69,-39,6.19,42],[-21,-75,6.38,29]]){
      tower(x,z,r*1.72,r*1.71,h,atan2(-x,-z),true);
      obstacle(x,z,r);
    }
  }
  batch(edifice,false);
  // Elevated commuter line. The train moves as a single rigid assembly.
  const railZ=track?-57:-13;
  begin(cx,railZ,0);
  const width=rx*2+238;
  box(0,10.27,0,width,1.18,7.32,0x424757);
  for(let k of [-1,1]){
    box(0,11.06,k*3.47,width,.62,.27,iron);
    box(0,9.43,2.52*k,width,.73,.68,iron);
    box(0,11.02,k*1.52,width,.28,.18,steel);
    strips.push([cx,railZ,0,0,10.46,k*3.693,width,.122,.11,k===1?cyan:pink]);
  }
  for(let x=-floor(width/50)*25;x<width/2;x+=25){
    if(track&&!clear(cx+x,railZ,2.15))continue;
    if(!track&&abs(cx+x)<11)continue;
    box(x,4.55,0,1.79,9.1,2.58,0x5c636e);
    box(x,9.05,0,2.86,1.61,6.17,steel);
    box(x,1.49,0,1.99,2.98,2.86,0x454451);
    signs.sign(1,x,3.74,1.33,1.72,1.23);
    if(!track&&abs(cx+x)<97)obstacle(cx+x,railZ,1.59);
  }
  if(!track){
    for(let z of [-79,-38,37,77])for(let s of [-1,1])lamp(10.73*s,z,-PI/2*s,8.5);
    for(let x of [-44,44]){
      begin(x,24,0);
      box(0,1.95,0,8.71,3.88,2.32,steel);signs.sign(x<0?6:5,0,2,1.18,8.61,3.71);
      for(let k of [-1,0,1])obstacle(x+k*2.83,24,1.31);
    }
  }
  batch(painted);
  begin();
  for(let i=-2;i<=2;i++){
    const x=i*15.3;
    box(x,1.94,0,14.98,3.46,3.58,0x9ca6b7);
    box(x,2.05,0,15,1.59,3.69,vapor);
    box(x,.88,0,15,.31,3.71,0xa32a3f);
    for(let j of [-3,0,3])box(x+j*1.91,1.78,0,1.44,2.91,3.77,iron);
    box(x,3.91,0,9.44,.55,2.7,steel);
    for(let k of [-1,1])box(x+6.05*k,.11,0,2.06,.43,3.03,dark);
  }
  const train=batch(painted,false),lit=new T.MeshBasicMaterial({vertexColors:true});
  lit.color.setRGB(2,2,2);
  for(let j=-2;j<=2;j++)for(let d of [-4.6,-3.18,-1.62,1.62,3.18,4.6]){
    box(j*15.3+d,2.06,0,1.26,1.19,3.74,pick([0xffe6bf,0x82c4ea,0x313951]));
  }
  const trainLights=batch(lit,false);
  animations.push(t=>{
    train.position.set(cx-177+((t*18.5+73)%344),11.24,railZ);
    trainLights.position.copy(train.position);
  });
  for(const [x,z,a,...params] of strips){begin(x,z,a);box(...params)}
  if(track){
    for(let i=0;i<n;i++)for(let s of [-1,1]){
      const p=sample(i,s*8.784),q=sample(i+1,s*8.784),tint=s===1?pink:cyan;
      const a=[p.x,1.03,p.z],b=[q.x,1.03,q.z],c=[q.x,1.15,q.z],d=[p.x,1.15,p.z];
      if(s>0){triangle(a,d,c,tint);triangle(a,c,b,tint)}
      else {triangle(a,b,c,tint);triangle(a,c,d,tint)}
      if(i%11===0){begin(p.x,p.z);bulb(0,1.24,0,.18,tint)}
    }
  }else{
    for(let s of [-1,1])for(let i=-8;i<=8;i++){
      begin(s*8.02,i*10.6);
      for(let k of [-3.6,0,3.6])box(0,.031,k,.143,.06,2.98,s>0?pink:cyan);
    }
  }
  batch(lit,false);signs.done();
}

function pacificRun(a){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,sign,
    triangle,boulder,occlusion,animations,obstacle,painted,strata,landscape,between,rand,pick,weather,X,Z}=a;
  const clock={value:0};animations.push(t=>clock.value=t);
  const sea=new T.MeshBasicMaterial({color:0xffffff});
  sea.onBeforeCompile=shader=>{
    shader.uniforms.uNoise={value:tex};shader.uniforms.uWaveClock=clock;
    shader.uniforms.uPacificRace={value:track?1:0};
    shader.uniforms.uOceanNight=a.lights.darkness;
    shader.vertexShader='varying vec3 vSea;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvSea=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='varying vec3 vSea; uniform sampler2D uNoise; uniform float uWaveClock, uPacificRace,uOceanNight;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
      vec2 p=vSea.xz;
      vec3 eye=normalize(cameraPosition-vSea);
      float t=uWaveClock;
      vec2 ripple=texture2D(uNoise,p*vec2(.022,.076)+vec2(.024,-.006)*t).rg;
      vec2 chop=texture2D(uNoise,p*vec2(.081,.036)-.013*t).rg;
      float wave=sin(p.x*.76+p.y*.097+t*1.52+ripple.x*3.1)*.52+ripple.x+chop.r*.67;
      vec3 normalSea=normalize(vec3((wave-.85)*.31,1.,(chop.r+ripple.y-1.)*.43));
      vec3 sky=vec3(.39,.66,.82);
      float fres=pow(1.-clamp(dot(eye,normalSea),0.,1.),4.);
      float shore=uPacificRace>.5?abs(p.x+14.):abs(length(p)-104.);
      float shallow=1.-smoothstep(1.,27.,shore);
      float foam=1.-smoothstep(.2,2.4,abs(shore-wave*1.8-1.6));
      vec3 turquoise=mix(vec3(.016,.117,.211),vec3(.038,.426,.46),shallow);
      vec3 ocean=mix(turquoise*(.7+wave*.35),sky,.075+fres*.59);
      ocean+=foam*vec3(.38,.47,.49)*smoothstep(.29,.64,chop.g);
      float glint=max(0.,dot(reflect(-eye,normalSea),normalize(vec3(-1.,.32,-1.23))));
      diffuseColor.rgb=mix(ocean,vec3(.039,.108,.188)*ocean,uOceanNight)
        +mix(vec3(2.7,2.18,1.57),vec3(.27,.39,.69),uOceanNight)*pow(glint,174.);
      `);
  };
  const ocean=new T.Mesh(new T.PlaneGeometry(1340,1340),sea);
  ocean.rotation.x=-PI/2;ocean.position.set(cx,-1.6,cz);scene.add(ocean);

  // Cable-stayed approaches and a suspended main span.
  const bridgeRed=0xb34326,orange=0xd35a2f;
  const r=track?11.05:15.81,zA=track?-62:-33,zB=track?42:36;
  begin();
  for(let z of [zA,zB]){
    for(let k of [-1,1]){
      box(k*r,16.3,z,2.13,38.2,3.8,bridgeRed);
      box(k*r,2.25,z,2.86,5.9,4.27,0x867b6c);
      box(k*r,6.12,z,2.43,2.02,4,orange);
      box(k*r,34.92,z,2.57,1.52,4.13,orange);
      for(let d of [-1,1])box(k*r+d*.7,20.51,z,.25,28.53,4.08,orange);
      bulb(k*r,36, z,.31,0xff422a);
      if(!track)obstacle(k*r,z,2.29);
    }
    for(let h of [13,24,33.2]){
      box(0,h,z,r*2,1.33,2.83,bridgeRed);
      for(let k of [-1,1]){
        box(0,h+k*.69,z,r*2,.24,3.13,orange);
        rod(r*k,h-4.39,z,(r-4.63)*k,h-.61,z,.54,bridgeRed,4);
      }
    }
  }
  for(let s of [-1,1]){
    for(let j=0;j<36;j++){
      const t=j/36,v=(j+1)/36;
      const z=zA+(zB-zA)*t,next=zA+(zB-zA)*v;
      const height=u=>34.7-104*u*(1-u);
      rod(r*s,height(t),z,r*s,height(v),next,.24,bridgeRed,6);
      rod(r*s,track?.31:8.21,z,r*s,height(t),z,.061,bridgeRed,4);
      if(j%4===0)bulb(r*s,height(t)+.24,z,.135,0xffd495);
    }
    rod(r*s,34.7,zA,(r+5)*s,.12,zA-(track?49:79),.21,bridgeRed,6);
    rod(r*s,34.7,zB,(r+5)*s,.12,zB+(track?49:79),.21,bridgeRed,6);
    if(track){
      box(11.25*s,-1.08,-11.5,.57,2.47,141,iron);
      box(11.25*s,.74,-11.5,.32,.32,141,orange);
    }else{
      // The battle space extends below a pair of suspended service walks.
      // Their hangers end on the deck, so players can cross either axis.
      const mid=(zA+zB)/2,len=zB-zA+3.1;
      box(r*s,8.05,mid,2.46,.42,len,iron);
      for(let k of [-1,1]){
        box(r*s+k,7.76,mid,.29,.45,len,bridgeRed);
        box(r*s+k,9.23,mid,.083,.086,len,steel);
        for(let j=0;j<=18;j++)box(r*s+k,8.77,zA+(zB-zA)*j/18,.072,1.08,.087,steel);
      }
      for(let j=0;j<7;j++)bulb(r*s,7.62,zA+5.4+j*9.67,.24,0xffd69a);
    }
  }
  batch(painted);
  function beacon(x,z,size){
    begin(x,z);
    const h=size;
    rod(0,-2,0,0,h*.6,0,h*.189,0xf0e3c9,18,.74);
    rod(0,h*.6,0,0,h*.8,0,h*.14,0xb32e23,18,.86);
    rod(0,h*.8,0,0,h,0,h*.12,ivory,18,.83);
    rod(0,h,0,0,h+.51,0,h*.176,iron,18);
    rod(0,h+.51,0,0,h+3.26,0,h*.105,0xc0ad67,14);
    for(let i=0;i<12;i++){
      const angle=i*TAU/12;
      rod(sin(angle)*h*.105,h+.4,cos(angle)*h*.105,sin(angle)*h*.105,h+3.44,cos(angle)*h*.105,.086,iron,4);
      bulb(sin(angle)*h*.108,h+2,cos(angle)*h*.108,.58,0xffebb2);
      rod(sin(angle)*h*.17,h+.4,cos(angle)*h*.17,sin(angle)*h*.17,h+1.79,cos(angle)*h*.17,.052,iron,4);
      rod(sin(angle)*h*.17,h+1.71,cos(angle)*h*.17,sin(angle+PI/6)*h*.17,h+1.71,cos(angle+PI/6)*h*.17,.077,iron,4);
    }
    rod(0,h+3.32,0,0,h+5.23,0,h*.151,0x963c29,16,.077);
    rod(0,h+5,0,0,h+8.13,0,.097,iron,5);
    box(6.51,2.71,1.91,8.48,5.71,9.42,ivory);
    for(let s of [-1,1])box(6.51+s*2.24,6.1,1.91,5.27,.41,10.22,0x783626,0,-s*.33);
  }
  beacon(track?-38:-55,track?-110:-103,25);
  beacon(track?27:74,track?190:109,18);
  batch(painted);
  // Broken shoreline, sea stacks, outcrops and a backdrop of coastal bluffs.
  begin();
  for(let i=0;i<21;i++){
    const t=i*TAU/21,off=between(4.5,15);
    boulder((track?-38:-55)+sin(t)*off,-2,(track?-110:-103)+cos(t)*off,11,between(3.2,9),9,0x6a726e);
  }
  for(let j=0;j<160;j++){
    const t=j*TAU/160;
    const x=track?-26+between(-6,4):sin(t)*115,z=track?-354+j*4.8:cos(t)*115;
    boulder(x,-1.61,z,between(2,7.1),between(1,6),between(3,8.6),pick([0x77736a,0x887667,0x6d6a64]));
  }
  for(let k=0;k<88;k++){
    const t=k*TAU/88,x=cx+sin(t)*(rx+56),z=cz+cos(t)*(rz+56);
    if(x>37&&clear(x,z,27)){
      const h=between(13,50);boulder(x,-3,z,23,h,26,0x6c6d5f);
      boulder(x+between(-7,7),h*.26,z,21,h*.69,24,pick([0x737342,0x605e42,0x685f54]));
    }
  }
  for(let j=0;j<26;j++){
    const x=between(-227,-157),z=between(-302,302);
    boulder(x,-4,z,between(9,43),between(9,24),between(17,31),0x6d6862);
  }
  batch(strata,false);
  // Arching segmented palm fronds. Each leaf has a darker shaded underside.
  function palm(x,z,h){
    begin(x,z,rand()*TAU);
    const drift=h*between(-.12,.12);
    for(let k=0;k<5;k++){
      const l=k/5,r=(k+1)/5;
      rod(drift*l*l,l*h,0,drift*r*r,r*h,0,h*(.028-l*.011),k%2?0x756348:0x5c4936,6,.86);
    }
    boulder(drift,h-.11,0,.51,.61,.51,0x5a462f);
    occlusion(0,0,1.64,1.47,.69);
    const pt=(x,y,z)=>[X(x,z),y,Z(x,z)];
    for(let i=0;i<13;i++){
      const a=i*2.4,u=sin(a),v=cos(a),length=h*between(.26,.39);
      const c=pick([0x62743b,0x344c29,0x728045,0x455e2e,0x79854c]),fall=i/12;
      const leaf=(f,w)=>{
        const dist=length*f*(.59+.47*fall),radius=w*h*.044*sin(PI*f);
        return pt(drift+u*dist+v*radius,h+length*(f*1.38-f*f*(.74+fall*1.44))-abs(radius)*.52,v*dist-u*radius);
      };
      for(let j=0;j<6;j++){
        const t=j/6,b=(j+1)/6;
        const bare=leaf(t,0),tip=leaf(b,0);
        for(let side of [-1,1]){
          const x=leaf(t+.046,side*.95),y=leaf(b,side);
          triangle(bare,x,tip,c,.61,.95,1);triangle(tip,x,y,c,.91,1,.84);
        }
      }
    }
  }
  if(track){
    for(let i=49;i<n-39;i+=8){
      const p=sample(i,(i%3?1:-1)*between(14.1,24.3));
      if(clear(p.x,p.z,2.5)&&p.x>-11)palm(p.x,p.z,between(7,14));
    }
  }else{
    for(let [x,z,r] of [[-33,18,3.1],[30,22,3.1],[29,-29,3.6],[-37,-26,3.8],[72,22,4],[-29,79,3.6],
      [10,-76,3.6],[-71,-18,4.71],[76,-22,4.25],[27,75,3.83],[-16,73,3.01]]){
      begin(x,z);boulder(0,.29,0,r,r*.49,r,0x776b5a);occlusion(0,0,r*1.84,r*1.6,.81);
      for(let k=0;k<3;k++)palm(x+sin(k*2.08)*r*.62,z+cos(k*2.08)*r*.62,between(8.15,13.3));
      obstacle(x,z,r);
    }
  }
  const leaves=landscape.clone();leaves.side=T.DoubleSide;
  batch(leaves,true);
}
function ironfield(a){
  const {scene,tex,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,sign,lamp,silo,container,
    triangle,boulder,occlusion,animations,obstacle,painted,landscape,between,rand,pick,weather,X,Z}=a;
  const zinc=0x9ca5a7,oxide=0x973b27,yellow=0xd49d34,rubber=0x1d2121;
  const point=(x,y,z)=>[X(x,z),y,Z(x,z)];
  function panel(a,b,c,d,base,l=1){
    triangle(a,b,c,base,l,l*.85,l);triangle(a,c,d,base,l,l,l*.9);
  }
  // Parked twin-engine interceptors. Sections taper from the radome up to
  // the glass canopy and broaden again at the exhaust shrouds.
  function aircraft(x,z,angle,solid=false){
    begin(x,z,angle);
    const body=pick([0x879594,0x74828a,0x86867a,0x677779]),belly=0x4c555b;
    const pts=[[-9.5,2.1,.07,.07],[-7.48,2.26,.59,.56],[-5.74,2.43,.93,.8],
      [-3.6,2.51,1.19,.96],[-1.28,2.43,1.43,1.04],[2.12,2.42,1.41,.84],[5.76,2.53,1.36,.74],[7.38,2.53,1.14,.54]];
    function shell(steps,c,topOnly=false){
      for(let j=0;j<steps.length-1;j++){
        for(let i=0;i<(topOnly?6:12);i++){
          const section=([z,y,rx,ry],k)=>point(rx*cos(k*TAU/12),y+ry*sin(k*TAU/12),z);
          panel(section(steps[j],i),section(steps[j],i+1),section(steps[j+1],i+1),section(steps[j+1],i),
            topOnly?c:j===0?0x32383d:i<6?c:belly);
        }
      }
    }
    shell(pts,body);
    shell([[-6.5,2.92,.17,.12],[-5.48,3.01,.71,.67],[-4.22,3.18,.78,.96],[-3.13,3.34,.74,.72],[-1.49,3.37,.39,.11]],0x183449,true);
    for(let k of [-1,1]){
      rod(0,3.96,-3.39,.71*k,3.21,-3.64,.088,body,4);
      rod(0,3.74,-5.27,.68*k,3.04,-5.64,.06,body,4);
      const u1=point(k*.83,2.59,-3.26),u2=point(k*7.53,2.38,2.61),
        u3=point(k*7.49,2.34,4.14),u4=point(k*.85,2.42,3.06);
      const b1=point(k*.79,2.19,-3.26),b2=point(k*7.53,2.24,2.61),
        b3=point(k*7.49,2.23,4.14),b4=point(k*.87,2.17,3.06);
      panel(u1,u2,u3,u4,body);panel(b1,b2,b3,b4,belly);panel(u1,u2,b2,b1,zinc);panel(u4,u3,b3,b4,belly);
      panel(point(k*1.13,2.67,4.16),point(k*4.31,2.57,6.42),point(k*4.32,2.48,8.05),point(k*.92,2.54,7.26),body);
      // Vertical stabilizers and rudder flash.
      for(let j of [-1,1]){
        const fin=(l,y,z)=>point(k*l+.083*j,y,z);
        panel(fin(.95,2.78,2.96),fin(1.71,6.32,5.25),fin(1.81,6.34,6.81),fin(1.04,2.62,7.32),body);
        panel(fin(1.71,6.32,5.25),fin(1.82,6.78,5.52),fin(1.91,6.81,6.72),fin(1.81,6.34,6.81),oxide);
      }
      rod(k*1.07,2.48,-2.43,k*.91,2.44,6.48,.67,body,10,.89);
      rod(k*1.07,2.48,-2.48,k*1.07,2.48,-2.55,.61,iron,10);
      rod(k*.87,2.49,6.14,k*.87,2.54,7.92,.68,iron,10,.82);
      rod(k*.87,2.54,7.96,k*.87,2.54,8.02,.52,rubber,10);
      rod(k*7.42,2.34,2.11,k*7.42,2.32,4.45,.123,zinc,6);
      rod(k*3.79,2.14,-.38,k*3.77,2.13,3.43,.34,steel,8);
      rod(k*3.79,2.14,-1.03,k*3.79,2.14,-.38,.035,zinc,8,9.52);
      rod(k*1.42,2,1.31,k*1.97,.46,1.72,.133,steel,5);
      rod(k*1.79,.49,1.72,k*2.15,.49,1.72,.483,rubber,10);
      rod(k*1.71,.49,1.72,k*2.18,.49,1.72,.233,steel,8);
      bulb(k*7.42,2.53,3.62,.16,k===1?0x71dd8b:0xfe463b);
    }
    rod(0,1.89,-5.76,0,.49,-5.48,.132,steel,5);
    rod(-.17,.43,-5.48,.17,.43,-5.48,.421,rubber,9);
    rod(-.2,.43,-5.48,.2,.43,-5.48,.24,steel,8);
    for(let u of [-1.97,1.97])occlusion(u,1.72,1.49,1.31,.84);
    occlusion(0,-5.51,1.03,1.25,.84);
    occlusion(0,0,4.88,12.25,.82);occlusion(0,2.31,8.91,3.62,.67);
    if(solid){
      for(let t of [-6.4,-3.2,0,3.21,6.42])obstacle(X(0,t),Z(0,t),1.68);
      for(let j of [-5.91,-3.1,3.1,5.91])obstacle(X(j,1.75),Z(j,1.75),1.68);
    }
  }
  // Arched aircraft halls with corrugated ribs, service doors and skylights.
  function hall(x,z,yaw,number){
    begin(x,z,yaw);
    const tin=pick([0x777e79,0x636e6b,0x818283]);
    box(0,3.84,0,29.8,7.68,27.2,tin);
    for(let i=0;i<16;i++){
      const p=t=>[15.51*cos(t*PI/16),7.66+6.01*sin(t*PI/16)];
      const [x0,y0]=p(i),[x1,y1]=p(i+1);
      panel(point(x0,y0,13.89),point(x1,y1,13.89),point(x1,y1,-13.89),point(x0,y0,-13.89),tin);
      triangle(point(0,7.61,13.71),point(x0,y0,13.71),point(x1,y1,13.71),tin);
      triangle(point(0,7.61,-13.71),point(x0,y0,-13.71),point(x1,y1,-13.71),tin);
      for(let k of [-1,1])rod(x0,y0,k*13.9,x1,y1,k*13.9,.186,iron,4);
      rod(x0,y0,-13.91,x0,y0,13.91,.132,0x5c6367,4);
    }
    box(0,3.73,13.65,26.24,7.39,.21,iron);
    box(0,3.65,13.84,25.61,7.23,.26,0x525b5b);
    for(let k=0;k<16;k++){
      box(-12.15+k*1.62,3.61,14.01,.14,7.19,.12,0x383d3a);
      box(-12.15+k*1.62,5.31,14.05,1.35,1.19,.12,0x1f343f);
    }
    for(let j of [-1,1]){
      box(j*12.89,3.76,14.09,.27,7.56,.36,yellow);
      box(j*14.19,1.06,14.32,.56,2.12,.51,oxide);
      bulb(j*11.88,7.41,14.62,.27,0xffcf94);
    }
    box(0,9.81,13.91,12.83,2.71,.39,iron);sign(14,0,9.81,14.13,12.61,2.5);
    box(0,7.61,14.44,27.46,.21,1.04,steel);
    occlusion(0,0,24,24,.94);
  }
  function control(x,z,h){
    begin(x,z,.13);
    rod(0,.01,0,0,h,0,4.62,0x8e8f88,8,.67);
    for(let i=1;i<5;i++)rod(0,h*i/5,0,0,h*i/5+.39,0,4.67-i*.27,0x636969,8);
    rod(0,h-.3,0,0,h+2.17,0,3.56,0x686b66,8,1.87);
    rod(0,h+2.1,0,0,h+2.66,0,7.34,iron,8);
    rod(0,h+2.66,0,0,h+3.76,0,5.69,ivory,8);
    rod(0,h+3.76,0,0,h+7.86,0,5.68,0x30485a,8,1.14);
    rod(0,h+7.86,0,0,h+8.54,0,7.03,iron,8);
    rod(0,h+8.54,0,0,h+9.32,0,5.9,steel,8);
    for(let i=0;i<16;i++){
      const angle=i*TAU/16,u=sin(angle),v=cos(angle);
      rod(5.6*u,h+3.61,5.6*v,6.54*u,h+7.99,6.54*v,.127,zinc,4);
      rod(7*u,h+2.45,7*v,7*u,h+3.84,7*v,.077,steel,4);
      rod(7*u,h+3.84,7*v,7*sin(angle+TAU/16),h+3.84,7*cos(angle+TAU/16),.087,steel,4);
      if(i%4===0)bulb(6.51*u,h+8.52,6.51*v,.29,0xff4729);
    }
    for(let k of [-1,1])rod(3.21*k,h+9,1,3.21*k,h+13.41,1,.13,steel,5);
    rod(0,h+8,0,0,h+13.94,0,.27,iron,6);
    occlusion(0,0,12.13,12.13,.91);
    batch(painted);
    begin();box(0,0,0,8.18,1.47,.56,0x655f57);
    for(let i=-6;i<=6;i++)box(i*.58,0,.31,.16,1.36,.19,ivory);
    const radar=batch(painted,false);radar.position.set(x,h+13.91,z);
    animations.push(t=>radar.rotation.y=.72*t);
  }
  function flood(x,z,a){
    begin(x,z,a);
    rod(0,0,0,0,15.19,0,.26,steel,6,.47);
    box(0,15.61,0,4.62,2.28,.25,iron);
    for(let j=-2;j<=2;j++)for(let k of [-1,1])bulb(j*.88,15.61+k*.52,.31,.43,0xffe6c6);
  }
  const body=painted.clone();body.side=T.DoubleSide;body.roughness=.54;body.metalness=.26;
  body.onBeforeCompile=painted.onBeforeCompile;
  if(track){
    for(let j=0;j<5;j++)aircraft(21.86,-j*24+14,-1.23+.082*j);
    for(let j=0;j<3;j++)aircraft(-23.16,-j*27-17,1.22+j*.14);
    for(let i=112;i<n-53;i+=37){
      const s=i%2?1:-1,p=sample(i,s*27.3);
      if(clear(p.x,p.z,13))aircraft(p.x,p.z,p.yaw+PI/2*s+.29);
    }
  }else{
    for(const [x,z,r] of [[-21,23,1.13],[26,19,-1.19],[-31,-29,2.27],[27,-24,-2.34],
       [-72,38,.96],[73,-35,-1.56],[23,77,-.7]])aircraft(x,z,r,true);
  }
  batch(body);
  if(track){
    for(let i=0;i<5;i++)hall(-51.5,46-i*41,PI/2,i);
    for(let j of [94,145,192,261,321,403,515,570]){
      const p=sample(j,-36.74);
      if(clear(p.x,p.z,23))hall(p.x,p.z,p.yaw+PI/2,j);
    }
    for(let i=0;i<n;i+=29){
      const s=i%2?1:-1,p=sample(i,15.61*s);
      if(clear(p.x,p.z,1.88))flood(p.x,p.z,p.yaw-PI/2*s);
    }
  }else{
    for(let i=0;i<16;i++){
      const yaw=i*TAU/16;
      if(i%5!==0)hall(128*sin(yaw),128*cos(yaw),yaw+PI,i);
      flood(102*sin(yaw),102*cos(yaw),yaw+PI);
    }
  }
  batch(body);
  begin();
  for(let k of [-1,1]){
    for(let i=-13;i<14;i++){
      const z=track?i*10:i*6.92;
      if(track&&abs(z)>115)continue;
      const p=track?sample(-i*5,9.78*k):{x:11.72*k,z};
      box(p.x,.15,p.z,.55,.31,.62,iron);bulb(p.x,.42,p.z,.28,abs(i)>10?0xff4929:0x97cef5);
    }
  }
  if(track){
    for(let j=0;j<6;j++)silo(143+j*12,217,14,4.9);
    control(-22,-104,25);control(311,31,20);
  }else{
    for(let [x,z] of [[76,19],[-18,77],[-72,-21],[24,-79]]){
      silo(x,z,8,3.71);obstacle(x,z,3.81);
    }
    control(-23,-77,23);obstacle(-23,-77,4.51);
  }
  begin();
  for(let i=0;i<80;i++){
    const u=i*TAU/80,rad=between(48,102);
    const x=cx+sin(u)*(rx+rad),z=cz+cos(u)*(rz+rad);
    if(clear(x,z,46))boulder(x,-3,z,between(14,41),between(9,27),between(19,47),pick([0x68635d,0x735853,0x615753]));
  }
  batch(landscape,false);
}
