import * as T from 'three';

const {PI,sin,cos,min,max,abs,hypot,floor}=Math;
const tau=PI*2;

// One 54 m block, in metres. The three channels respectively encode the
// white thermoplastic, amber paint and ironwork. The ground shader samples
// this instead of a rally distance field, keeping the sampler count stable.
export function streetSurface(){
  const c=document.createElement('canvas'),s=1536;
  c.width=c.height=s;
  const g=c.getContext('2d');
  g.fillStyle='#000';g.fillRect(0,0,s,s);
  g.translate(s/2,s/2);g.scale(s/54,s/54);
  const rect=(x,z,w,h,col='#ff0000')=>{g.fillStyle=col;g.fillRect(x,z,w,h)};
  const poly=(ps,color='#ff0000')=>{
    g.fillStyle=color;g.beginPath();for(const p of ps)g.lineTo(...p);g.closePath();g.fill();
  };
  function ring(x,z,r,color){
    g.fillStyle=color;g.beginPath();g.arc(x,z,r,0,tau);g.fill();
  }
  for(let turn=0;turn<4;turn++){
    g.save();g.rotate(turn*PI*.5);
    for(let i=0;i<16;i++)rect(-7.01+i*.89,8.34,.53,2.77);
    rect(-7.12,8.06,14.24,.15);rect(-7.12,11.21,14.24,.15);
    rect(.39,12.19,6.69,.36);
    for(const k of [-1,1]){
      rect(.21*k-.072,11.44,.144,15.63,'#00ff00');
      rect(k*7.01-.063,11.51,.126,15.61);
      for(let j=0;j<3;j++)rect(k*3.59-.074,12.9+5.4*j,.148,2.63);
      for(let j=0;j<18;j++)rect(k*7.51-.081,11.81+j*.93,.162,.083,'#0000bb');
    }
    // Through/left and through/right arrows at each stop bar.
    for(let k of [-1,1]){
      g.save();g.translate(k<0?1.95:5.22,15.45);g.scale(k,1);
      rect(-.135,-.37,.27,2.54);
      poly([[-.59,-.18],[0,-1.87],[.59,-.18]]);
      poly([[0,1.05],[.86,.13],[.94,.39],[0,1.55]]);
      poly([[.46,.06],[1.14,-.38],[1.07,.72]]);
      g.restore();
    }
    // Storm drains, relief grooves and maintenance covers.
    rect(7.14,13.07,.54,1.19,'#0000cc');
    for(let j=0;j<7;j++)rect(7.195,13.14+.15*j,.43,.075,'#000043');
    if(turn%2===0){
      for(const [r,col] of [[.49,'#0000ff'],[.438,'#000050'],[.411,'#0000f0'],[.392,'#0000ad']])ring(2.51,22.12,r,col);
      for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++)if(j*j+k*k<7)
        rect(2.47+j*.12,22.087+k*.125,.079,.065,'#000049');
    }
    g.restore();
  }
  const marks=new T.CanvasTexture(c);
  marks.flipY=false;marks.wrapS=marks.wrapT=T.RepeatWrapping;
  marks.anisotropy=6;marks.name='Metro • traffic paint & drains';
  return marks;
}

// Interior room sets are generated once per scene. Each room is lit from
// the ceiling, with independent shelves, framed art, partitions and desks.
// The facade shader projects the camera ray onto this virtual back wall.
function rooms(){
  const c=document.createElement('canvas'),s=128;
  c.width=c.height=s*8;
  const g=c.getContext('2d');
  let seed=74268;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const rect=(x,y,w,h,fill)=>{g.fillStyle=fill;g.fillRect(x,y,w,h)};
  const base=['#b5bdbe','#b2b7ae','#ccbba0','#b9bec5','#c6bdab'];
  for(let i=0;i<64;i++){
    g.save();g.translate((i%8)*s,floor(i/8)*s);
    g.beginPath();g.rect(0,0,s,s);g.clip();
    const shop=i>=48,colour=base[floor(random()*base.length)];
    rect(0,0,s,s,colour);
    const gradient=g.createLinearGradient(0,0,0,s);
    for(let [v,k] of [[0,.66],[.12,.12],[.28,.32],[.55,.49],[.77,.67],[1,.81]])gradient.addColorStop(v,'rgba(9,12,22,'+k+')');
    rect(0,0,s,s,gradient);
    rect(0,0,s,18,'#444a4d');rect(0,17,s,2,'#26282d');
    rect(0,20,s,4,'#e1e2d991');rect(0,100,s,4,'#22242b');
    for(let k=0;k<3;k++){
      const x=22+43*k,r=17+random()*11;
      const tint=g.createRadialGradient(x,15,0,x,15,r);
      tint.addColorStop(0,'rgba(255,244,221,.93)');tint.addColorStop(1,'rgba(255,244,221,0)');
      rect(x-r,15-r,r*2,r*2,tint);rect(x-9,11,18,3,'#fffbe2');
    }
    if(shop){
      for(let shelf=0;shelf<3;shelf++){
        rect(0,33+18*shelf,128,14,'#323134');
        for(let v=0;v<23;v++){
          const h=4+random()*8;
          rect(5.5*v,46+18*shelf-h,3+random()*2,h,random()<.3?'#ae7450':'#90908b');
        }
        rect(0,47+18*shelf,128,2,'#ba9b69');rect(0,49+18*shelf,128,1,'#eee4c4');
      }
      rect(18,79,103,23,'#4e413c');rect(16,78,107,4,'#b49575');
      rect(20,83,98,1,'#e6bb85');
    }else{
      let x=5+random()*31;
      rect(x,33,28,30,'#2e302f');rect(x+2,35,24,26,'#c6c3b0');
      rect(x+6,38,16,19,random()<.5?'#69543c':'#495c72');
      rect(x+47,27,28,76,'#4b4d4b');rect(x+49,30,24,72,'#69635d');
      for(let j=0;j<4;j++)rect(x+50,30+j*18,23,1,'#878481');
      for(let j=0;j<2;j++){
        let u=4+j*64+random()*12,y=70+random()*11;
        rect(u,y,53,5,'#62554c');rect(u+1,y+5,3,21,'#2a2a27');rect(u+42,y+5,4,21,'#252621');
        rect(u+9,y-14,21,11,'#232a2e');rect(u+17,y-5,4,5,'#303335');
        rect(u+19,y-4,17,13,'#23272a');rect(u+26,y+9,3,12,'#27292b');
      }
    }
    if(random()<.63){
      const x=5+random()*112;
      rect(x-5,86,10,14,'#473a2d');
      for(let leaf=0;leaf<9;leaf++){
        g.beginPath();g.lineWidth=2.1;g.strokeStyle='#29352b';g.moveTo(x,88);
        g.quadraticCurveTo(x,75,x+(random()-.5)*21,57+22*random());g.stroke();
      }
    }
    rect(0,0,7,s,'#333531');rect(123,0,5,s,'#41413d');
    g.restore();
  }
  const sheet=new T.CanvasTexture(c);sheet.colorSpace=T.SRGBColorSpace;
  sheet.name='Metro • office and retail interiors';sheet.anisotropy=2;
  return sheet;
}

export function buildingMaterial(a){
  const sheet=rooms();
  const m=new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.43,envMapIntensity:.35});
  m.name='Metro • ceramic cladding and curtain wall';
  m.userData.extraTextures=[sheet];
  m.onBeforeCompile=shader=>{
    shader.uniforms.uNoise={value:a.tex};
    shader.uniforms.uInside={value:sheet};
    shader.uniforms.uEvening=a.lights.darkness;
    shader.vertexShader='varying vec3 vBlock, vAxis;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vBlock=position;vAxis=normal;');
    shader.fragmentShader='varying vec3 vBlock, vAxis; uniform sampler2D uNoise,uInside; uniform float uEvening;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec2 tangentB=vec2(vAxis.z,-vAxis.x);
      float offset=dot(vBlock.xz,vAxis.xz);
      vec2 wallPos=vec2(dot(vBlock.xz,tangentB),vBlock.y);
      vec3 eye=normalize(cameraPosition-vBlock);
      float facing=max(.075,dot(eye,vAxis));
      float height=wallPos.y;
      float shop=1.-step(4.05,height);
      float idB=fract(37.13*diffuseColor.r+6.85*diffuseColor.g+diffuseColor.b*.67);
      float towerStyle=step(.49,idB);
      float frameWidth=mix(.43,.48,towerStyle);
      float spacing=mix(2.07+idB*.67,2.4,shop);
      vec2 grid=vec2((wallPos.x+.37)/spacing,(height-4.05)/3.46);
      grid.y=mix(grid.y,height/4.05-1.,shop);
      vec2 cell=fract(grid);
      vec2 edgeB=abs(cell-.5);
      vec2 blockId=floor(grid)+vec2(floor(offset*9.7),floor(offset*2.7));
      vec3 scatter=texture2D(uNoise,(blockId+.5)/512.).rgb;
      vec2 idLight=vec2(floor(grid.x*.271)+floor(offset*9.7),blockId.y);
      vec3 occupation=texture2D(uNoise,(idLight+.5)/512.).rgb;
      vec3 weathering=texture2D(uNoise,wallPos*vec2(.042,.009)).rgb;
      vec2 aaWall=clamp(fwidth(grid)*.48,.002,.21);
      vec2 opening=mix(vec2(frameWidth,.31+.091*towerStyle),vec2(.47,.412),shop);
      vec2 seeGlass=1.-smoothstep(opening-aaWall,opening+aaWall,edgeB);
      float glass=seeGlass.x*seeGlass.y*(1.-smoothstep(.2,.8,abs(vAxis.y)));
      float reveal=max(edgeB.x-opening.x,edgeB.y-opening.y);
      float ledge=1.-smoothstep(.0,.032,abs(reveal-.017));
      float joint=1.-smoothstep(.002,.021,min(abs(fract(grid.x*.5)-.5),abs(cell.y-.05)));
      float grime=.72+.27*weathering.r+.28*weathering.g;
      vec3 wall=diffuseColor.rgb*grime*(1.-.39*joint-.51*ledge);
      wall*=.64+.35*smoothstep(.03,.38,cell.y)+.11*(scatter.b-.5);

      // Interior parallax, separated into lit rooms, offices and shops.
      vec2 ray=vec2(dot(eye.xz,tangentB),eye.y)/max(.33,facing);
      vec2 roomUV=clamp(.5+(cell-.5)*.81-ray*vec2(.27,.19),.018,.982);
      vec2 suite=vec2(floor(scatter.b*7.99),floor(scatter.g*5.99));
      suite.y=mix(suite.y,6.+floor(scatter.r*1.99),shop);
      vec3 inside=texture2D(uInside,(suite+roomUV)/8.).rgb;
      float shade=step(1.-scatter.b*.79,cell.y)*step(.54,scatter.g)*(1.-shop);
      float venetian=.79+.17*sin(cell.y*165.)*(1.-smoothstep(.002,.038,aaWall.y));
      inside=mix(inside,vec3(.27,.25,.23)*venetian,shade);
      float activeRoom=smoothstep(.483,.592,occupation.b*.72+scatter.g*.28);
      activeRoom=mix(activeRoom,.63+.34*scatter.b,shop);
      vec3 bulbTint=mix(vec3(1.,.51,.21),vec3(.56,.78,1.),smoothstep(.19,.9,occupation.g));
      bulbTint=mix(bulbTint,vec3(1.,.65,.34),shop*.49);

      // Reflected apartments behind the player intersect a virtual street
      // wall. Viewing angle moves the reflection opposite the room interior.
      vec3 rayOut=reflect(-eye,vAxis);
      vec2 viewStrip=wallPos+vec2(dot(rayOut.xz,tangentB),rayOut.y)*(28./max(.17,facing));
      vec2 opposite=viewStrip*vec2(.403,.281);
      vec2 fSky=fract(opposite);
      float skyline=19.+67.*texture2D(uNoise,vec2(floor(viewStrip.x/21.)+.5,9.5)/512.).b;
      float sky=smoothstep(skyline-.71,skyline+.7,viewStrip.y);
      float windows=(1.-smoothstep(.397,.477,abs(fSky.x-.5)))*(1.-smoothstep(.31,.44,abs(fSky.y-.5)));
      float hit=texture2D(uNoise,(floor(opposite)+.5)/512.).b;
      vec3 reflection=mix(vec3(.108,.131,.15),vec3(.035,.056,.079)*(.62+hit),windows);
      reflection=mix(reflection,vec3(.29,.446,.575),sky);
      reflection*=.56+.49*smoothstep(.03,46.,viewStrip.y);
      float fresnel=pow(1.-min(1.,facing),3.);
      vec3 glassCol=reflection*(.31+.93*fresnel)*(.63+.44*scatter.g);
      glassCol+=vec3(.014,.019,.023)*(.61+scatter.b);
      diffuseColor.rgb=mix(wall,glassCol,glass);
      float visibility=mix(.46,1.,smoothstep(.24,.91,facing));
      float dim=.11+.16*shop+uEvening*(.82+.73*shop);
      vec3 backlight=inside*bulbTint*activeRoom*dim*visibility;
      backlight+=vec3(.34,.26,.17)*fresnel*step(.77,hit)*windows*uEvening*.38*(1.-sky);
      backlight+=reflection*(.22+.14*fresnel)*(1.-uEvening*.91);
      totalEmissiveRadiance+=glass*backlight;
      `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.76,.19+.087*scatter.g,glass);
      `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=mix(.058,.37,glass);
      `);
  };
  return m;
}

// Combine brand, destination, street blade and poster artwork in one atlas.
// All lettering is generated locally, so the same assets work offline.
function cityGraphics(){
  const c=document.createElement('canvas'),g=c.getContext('2d');
  c.width=c.height=2048;
  const white='#fbfaf3',ink='#101721';
  const rect=(x,y,w,h,fill)=>{g.fillStyle=fill;g.fillRect(x,y,w,h)};
  const polygon=(ps,fill)=>{g.fillStyle=fill;g.beginPath();for(const p of ps)g.lineTo(...p);g.closePath();g.fill()};
  const disk=(x,y,r,fill)=>{g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,tau);g.fill()};
  const text=(s,x,y,px,w,fill=white,type='Arial',style='900')=>{
    g.font=style+' '+px+'px '+type;
    g.fillStyle=fill;g.textAlign='center';g.textBaseline='middle';g.fillText(s,x,y,w);
  };
  const grad=(x,y,u,v,a,b)=>{
    const fill=g.createLinearGradient(x,y,u,v);fill.addColorStop(0,a);fill.addColorStop(1,b);return fill;
  };
  for(let i=0;i<32;i++){
    g.save();g.translate((i%4)*512,floor(i/4)*256);
    g.beginPath();g.rect(0,0,512,256);g.clip();
    if(i<12){
      g.scale(1,2);
      const shades=['#1b3852','#241c2a','#00655d','#1b2943','#49221f','#282128','#b12323','#11171c','#1d2829','#092e55','#144552','#bb5622'];
      const names=['U N I O N','MIRAGE','JUNCTION','PARKING','BRASS','PLATFORM','DOJO','RELAY','SAPPHIRE','F O R M','N O R T H','STREET  8'];
      const notes=['M E T R O   B A N K','H O T E L  &  S P A','M A R K E T','2 4   H O U R S','C O F F E E   R O A S T E R S','M E T R O   R A I L','T O K Y O    G R I L L','A U D I O   •   H I  F I','P A L A C E   C I N E M A','A T H L E T I C S','A R C H I T E C T S','D I N E R'];
      const accent=['#64d6ff','#ffd796','#95ffe0','#55b8ff','#ffbf7e','#fa603e','#ffd794','#ea477d','#fee6ac','#61f8e6','#7bc1db','#fff396'][i];
      rect(0,0,512,128,grad(0,0,0,126,shades[i],ink));
      rect(0,2,512,3,accent);rect(0,121,512,3,accent);
      if(i%3===0){
        for(let j=0;j<3;j++){
          const x=22+24*j;
          polygon([[x,94],[x+26,31],[x+44,31],[x+18,94]],j===1?white:accent);
        }
      }else if(i%3===1){
        disk(65,64,43,accent);disk(65,64,37,ink);
        text(names[i][0],65,69,60,55,white,'Georgia','italic 800');
      }else{
        polygon([[64,19],[109,62],[64,109],[19,62]],accent);
        polygon([[64,32],[95,62],[64,96],[32,62]],ink);
        polygon([[64,44],[83,62],[64,84],[45,62]],white);
      }
      const serif=i===1||i===4||i===8;
      text(names[i],305,50,serif?64:67,352,white,serif?'Georgia':'Arial',serif?'700':'900');
      text(notes[i],305,97,18,345,accent);
    }else if(i===12){
      rect(0,0,512,256,grad(0,0,432,256,'#b73927','#ffb541'));
      for(let j=0;j<6;j++)polygon([[294+34*j,0],[314+34*j,0],[149+34*j,256],[129+34*j,256]],'#fbe5be5a');
      text('RAPID',175,72,121,310,white,'Impact, Arial','italic 900');
      text('G T     S E R I E S',415,33,18,156,ink);
      rect(0,203,512,53,ink);
      polygon([[50,177],[123,152],[202,143],[270,106],[347,106],[410,133],[467,134],[478,195],[35,195]],ink);
      polygon([[226,142],[279,112],[343,112],[377,131]],'#ffe0b6');
      polygon([[205,151],[453,137],[325,156],[364,173],[153,173]],'#9c2924');
      polygon([[57,171],[152,158],[117,171]],white);
      for(const x of [133,406]){
        disk(x,187,38,ink);disk(x,187,24,'#c7c9c6');disk(x,187,17,'#414849');disk(x,187,6,'#db4431');
      }
      text('O N E   M O R E   L A P',253,231,20,293,white);
    }else if(i===13){
      rect(0,0,512,256,grad(0,15,440,217,'#18182a','#6e165a'));
      for(let j=0;j<15;j++){
        const x=392+sin(j*.32)*35,y=116+j*2;
        disk(x,y,114-j*5,j%2?'#fb356f':'#16172a');
      }
      disk(355,147,44,'#33ddf0');disk(355,147,10,ink);
      text('AFTER',134,79,85,220);text('DARK',134,155,90,220,'#41fbe7');
      text('S O U N D   F E S T  /  L I V E',149,224,18,252);
    }else if(i===14){
      rect(0,0,512,256,grad(0,0,0,256,'#056b93','#efba96'));
      disk(390,99,69,'#ffe9a8');
      for(let j=0;j<4;j++)polygon([[0,109+j*29],[161,140+j*21],[370,75+j*40],[512,114+j*31],[512,256],[0,256]],['#6d8390','#436d82','#2d4356','#152234'][j]);
      text('PACIFIC',160,78,87,281,white,'Georgia','700');
      text('C O A S T     E X P R E S S',158,134,19,282);
      text('FROM  METRO  CENTRAL    →',169,224,20,326);
    }else if(i===15){
      rect(0,0,512,256,grad(0,0,512,256,'#152021','#1c8170'));
      for(let j=0;j<19;j++){
        const y=5+j*15;
        polygon([[328,y],[484,y-58],[497,y-51],[341,y+8]],j%2?'#5ad8a3':'#d9f6b6');
      }
      text('VERTEX',170,97,86,301,white,'Arial','italic 900');
      text('S K Y   R E S I D E N C E S',170,163,19,281);
      text('N O W    L E A S I N G',170,223,16,226,'#52e5ce');
    }else if(i<24){
      const local=i>=20;
      g.scale(1,local?2.45:1.55);
      const h=local?104:165,bg=local?'#183654':'#126147';
      rect(0,0,512,h,white);rect(6,5,500,h-11,bg);
      if(local){
        text(['CENTRAL AV','STATE ST','WATER ST','BROADWAY'][i-20],237,53,62,414);
        text(['N','E','S','W'][i-20],470,52,36,39,'#bfeaff');
      }else{
        rect(27,20,72,47,'#24548a');
        text(['09','21','68','76'][i-16],63,45,38,57);
        text(['Uptown','Financial','West Loop','East Side'][i-16],248,49,61,267);
        text(['Union Plaza','Central Station','Rail District','Harbor'][i-16],217,117,43,361);
        text(i%2?'↗':'↑',448,85,87,88);
      }
    }else{
      g.scale(4,1);
      const label=['HOTEL','GRILL','MALL','BANK','PARK','LIVE','METRO','CAFE'][i-24];
      const accent=['#f7315c','#fc7343','#61e4f6','#71cfff','#3484ea','#e43eac','#52e2b9','#faa45c'][i-24];
      rect(0,0,128,256,accent);rect(6,3,116,250,ink);
      rect(14,12,100,3,accent);rect(14,241,100,3,accent);
      const h=209/label.length;
      for(let j=0;j<label.length;j++)text(label[j],64,26+h*(.5+j),h*.97,95,j%2?white:accent);
    }
    g.restore();
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  t.name='Metro • shop fronts, transit and displays';
  return t;
}

function graphicsBatch(a){
  const p=[],uv=[],rgb=[];
  function sign(tile,x,y,z,w,h,power=1){
    const l=tile%4*.25+.001,r=l+.248,t=1-floor(tile/4)*.125-.001,b=t-.123;
    const points=[[x-w*.5,y-h*.5,l,b],[x+w*.5,y-h*.5,r,b],[x+w*.5,y+h*.5,r,t],[x-w*.5,y+h*.5,l,t]];
    for(let i of [0,1,2,0,2,3]){
      const [u,v,s,t]=points[i];
      p.push(a.X(u,z),v,a.Z(u,z));uv.push(s,t);rgb.push(power,power,power);
    }
  }
  function flush(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    const mat=new T.MeshBasicMaterial({map:cityGraphics(),vertexColors:true,side:T.DoubleSide});
    const mesh=new T.Mesh(g,mat);mesh.name='Metro • illuminated signage';a.scene.add(mesh);
    a.animations.push(()=>{mat.color.setScalar(.79+.98*a.lights.darkness.value)});
  }
  return {sign,flush};
}

const steel=0x6a7579,iron=0x2d353d,black=0x13181c,cream=0xbeb5a6,red=0xcc4734;

// The many handrails, window frames, light strips and braces use one shared
// unit cube in two instance batches. The smaller trims drop out with distance.
function modules(a){
  const items=[[],[]],m=new T.Matrix4(),col=new T.Color();
  function part(x,y,z,w,h,d,c,lit=false){
    const u=a.X(1,0)-a.X(0,0),v=a.X(0,1)-a.X(0,0);
    m.set(u*w,0,v*d,a.X(x,z),0,h,0,y,-v*w,0,u*d,a.Z(x,z),0,0,0,1);
    col.setHex(c);
    items[lit?1:0].push(...m.elements,col.r,col.g,col.b);
  }
  function flush(){
    const cube=new T.BoxGeometry();
    for(let i=0;i<2;i++){
      const data=items[i],count=data.length/19;
      const mat=i?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.7,metalness:.18,envMapIntensity:.35});
      mat.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          vec3 center=instanceMatrix[3].xyz;
          vec2 horizontal=center.xz-cameraPosition.xz;
          float sizeB=max(max(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)),length(instanceMatrix[2].xyz));
          float radius=99.+min(10.,sizeB)*17.;
          if(dot(horizontal,horizontal)>radius*radius)gl_Position=vec4(2.,2.,2.,1.);
        `);
      };
      if(i)a.animations.push(()=>mat.color.setScalar(.78+2.32*a.lights.darkness.value));
      const mesh=new T.InstancedMesh(cube,mat,count);
      for(let j=0;j<count;j++){
        mesh.setMatrixAt(j,m.fromArray(data,19*j));
        mesh.setColorAt(j,col.fromArray(data,19*j+16));
      }
      mesh.name=i?'Metro • architectural lighting':'Metro • street fixtures';
      a.scene.add(mesh);
    }
  }
  return {part,flush};
}

// Chamfered footprints hug the simulation's rounded collision volumes,
// leaving the corners available for a driver to slide around a building.
function extrude(a,r,y0,y1,color){
  const d=.909*r,w=.433*r;
  const outline=[[-w,d],[w,d],[d,w],[d,-w],[w,-d],[-w,-d],[-d,-w],[-d,w]];
  const p=(j,y)=>{
    const [x,z]=outline[j%8];return [a.X(x,z),y,a.Z(x,z)];
  };
  for(let j=0;j<8;j++){
    const l=p(j,y0),u=p(j,y1),v=p(j+1,y1),k=p(j+1,y0);
    a.triangle(l,k,v,color);a.triangle(l,v,u,color);
    a.triangle([a.X(0,0),y1,a.Z(0,0)],u,v,color);
  }
}

export function metro(a){
  const {scene,cx,cz,rx,rz,track,n,sample,clear,begin,box,rod,batch,bulb,lamp,
    occlusion,obstacle,painted,between,rand,pick,lights,breakables,X,Z}=a;
  const graphics=graphicsBatch(a),kit=modules(a),{sign}=graphics,{part}=kit;
  const towers=[],parks=[];
  function block(x,z,yaw,r,h,near,solid){
    begin(x,z,yaw);
    const color=pick([0x808689,0xc0ad93,0x537186,0x45596b,0x666d7c,0x8c8175,0xa5a9a4]);
    let style=floor(rand()*5);
    if(!track&&x===27&&z===27){style=0;h=135}
    if(!track&&x===-27&&z===27){style=2;h=91}
    if(near){
      extrude(a,r,0,8.48,color);
      towers.push({x,z,yaw,r,h,style,color});
      if(solid)obstacle(x,z,r);
      occlusion(0,0,r*1.83,r*1.83,.98);
    }
    const base=near?8.41:0;
    const shaft=(r,from,to)=>box(0,(from+to)/2,0,r*1.48,to-from,r*1.47,color);
    if(style===0){
      shaft(r,base,h*.71);shaft(r*.81,h*.71,h*.86);shaft(r*.56,h*.86,h);
      for(let h0 of [.71,.86,1.])part(0,h*h0,0,r*(2.5-h0*1.58),.56,r*(2.5-h0*1.58),cream);
      part(0,h+1.91,0,4.71,3.83,4.71,steel);
      part(0,h+10.41,0,.49,17.13,.49,iron);
      if(near)bulb(0,h+19.04,0,.38,0xff4332);
    }else if(style===1){
      shaft(r*.9,base,h*.66);
      rod(0,h*.66,0,0,h*1.14,0,.71*r,color,16);
      part(0,h*1.16,0,r*.89,3.17,r*.89,steel);
    }else if(style===2){
      extrude(a,r*.89,base,h,color);
      if(near){
        for(let l of [-1,1])for(let u of [-1,1]){
          part(r*.819*l,(base+h)/2,u*r*.33,.34,h-base,.36,steel);
          part(r*.836*l,(base+h)/2,u*r*.33,.16,h-base,.23,0x7dbad9,true);
        }
      }
      part(0,h+.64,0,r*1.18,1.26,r*1.18,iron);
    }else{
      shaft(r,base,h);
      if(style===3){
        box(r*.31,h*.91,0,r*.58,.56*h,r*1.26,color);
        part(r*.31,h*1.19,0,r*.61,.91,r*1.29,iron);
      }
      part(0,h+.54,0,r*1.49,1.08,r*1.48,steel);
    }
  }
  if(track){
    for(let i=0;i<n;i+=12)for(let k of [-1,1]){
      const p=sample(i,k*25);
      if(clear(p.x,p.z,11.9))block(p.x,p.z,p.yaw-k*PI/2,10.22,between(21,101),true,false);
    }
    for(let x=cx-rx-78;x<cx+rx+86;x+=33)for(let z=cz-rz-76;z<cz+rz+91;z+=33){
      if(clear(x,z,32))block(x,z,0,between(12,18),between(29,122),false,false);
    }
  }else{
    for(let i=-6;i<6;i++)for(let j=-6;j<6;j++){
      const x=27+54*i,z=27+54*j,d=hypot(x,z);
      if(d>309)continue;
      if((i*3+j*5+98)%11===0&&d>55){
        for(let l of [-1,1])for(let k of [-1,1])breakables.push([x+k*9,z+l*9,'tree',i+j]);
        parks.push([x,z]);continue;
      }
      const h=between(27,78)+max(0,56-d*.34);
      block(x,z,(i+j)%2?PI/2:0,between(11.9,15.1),h,true,true);
    }
    for(let i=0;i<92;i++){
      const t=tau*i/92,r=between(325,386);
      block(sin(t)*r,cos(t)*r,0,between(13,25),between(48,155),false,false);
    }
  }
  const wallMesh=batch(buildingMaterial(a),false);
  wallMesh.name='Metro • tower glazing';
  // The lower levels cast tightly bounded shadows. Upper stories have
  // baked occlusion in the facade to keep near-street shadow maps stable.
  for(let {x,z,yaw,r,h,style} of towers){
    begin(x,z,yaw);
    const brand=floor(rand()*12),sill=style===0?cream:iron;
    const tone=[0x75d9ff,0xffb345,0x52e3e3,0x68a2ff,0xe8894d,0xff5532,
      0xff6742,0xef5080,0xffcb77,0x6afcea,0xb7e6ff,0xe98739][brand];
    extrude(a,r,.03,.38,iron);
    extrude(a,r*1.029,4.02,4.47,sill);
    extrude(a,r*1.037,8.41,8.89,sill);
    box(0,4.11,0,1.302*r,8.12,1.302*r,iron);
    for(let side=0;side<(track?1:4);side++){
      const yawFace=track?yaw:side*PI/2;
      begin(x,z,yawFace);
      const face=r*.909,w=r*.85,d=face+.12;
      const kind=(brand+side*2)%12;
      // Recessed lobby doors and projecting marquees.
      part(0,2.01,d,2.86,3.78,.19,black);
      part(0,1.99,d+.12,2.55,3.52,.092,0x254655);
      part(0,2.09,d+.19,.094,3.61,.12,steel);
      part(0,4.45,d+.34,w+.61,1.84,.81,iron);
      sign(kind,0,4.43,d+.792,w,1.63);
      part(0,5.49,d+.5,w+.94,.23,1.47,sill);
      part(0,5.47,d+1.255,w+.87,.099,.085,tone,true);
      for(let k of [-1,1]){
        part(k*(w*.5-.19),2.18,d,.44,4.37,.55,sill);
        part(k*(w*.5-.19),2.21,d+.295,.137,3.67,.074,tone,true);
      }
      lights.spill(X(0,d+1.66),Z(0,d+1.66),9.5,tone,.83);
      if(style===0||style===4){
        // Vertical pilasters and terracotta spandrels.
        const height=h*(style===0?.71:1)-8.8;
        for(let k of [-2,-1,0,1,2])part(r*.339*k,8.8+height*.5,r*.745,.36,height,.44,style===0?cream:steel);
      }
      if(style===3||style===1){
        const step=style===1?10.38:13.84;
        for(let y=10.72;y<h*(style===1?.651:.93);y+=step){
          const d=r*(style===1?.678:.748);
          part(0,y,d,2*d,.37,.45,steel);
        }
      }
    }
    // Advertising panels face the junctions, rather than the road edge.
    for(let side of track?[0]:[0,1,2,3]){
      const u=track?yaw:PI/4+side*PI/2;
      begin(x,z,u);
      const d=r*(track?.915:.949),w=r*.639;
      if((side+brand)%3===1||track){
        const ad=12+(brand+side+style)%4;
        const baseH=track?10.94:8.33;
        part(0,baseH,d+.44,w+.53,w*.6+.56,.69,black);
        sign(ad,0,baseH,d+.814,w,w*.6,1.21);
        part(0,baseH-w*.3-.16,d+.82,w+.28,.069,.17,tone,true);
        lights.spill(X(0,d+3.1),Z(0,d+3.1),11.47,tone,.57);
      }else if((side+style)%2===1){
        const h=style%2?11.8:8.49,w=2.37;
        part(0,5.17+h*.5,d+.42,w+.27,h+.56,.78,black);
        sign(24+((brand+side)%8),0,5.17+h*.5,d+.87,w,h,1.15);
        part(0,5.17,d+.03,3.13,.32,1.53,iron);
      }else{
        part(0,4.08,d+.17,w+.18,.39,.89,iron);
        part(0,4.08,d+.651,w,.127,.089,tone,true);
      }
    }
  }
  batch(painted);
  if(!track)streetScene(a,part,sign,parks);
  railway(a,part,sign);
  kit.flush();graphics.flush();
}

function streetScene(a,part,sign,parks){
  const {track,begin,box,rod,batch,bulb,obstacle,painted,cx,lamp,breakables}=a;
  // Street furniture and signal arms at staggered intersections.
  if(!track){
    for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
      const x=54*i,z=54*j,k=(i+j)%2?-1:1;
      if(hypot(x,z)>283)continue;
      begin(x+9.32*k,z+9.13*k);
      box(0,3.32,0,.23,6.64,.23,steel);box(-3.76*k,6.43,0,7.66,.19,.2,iron);
      part(0,.58,0,.49,1.16,.52,iron);
      part(0,2.1,0,.33,.41,.42,0xe29d3f);
      part(-1.39*k,5.82,0,2.65,.71,.18,black);
      sign(20+abs(j)%4,-1.39*k,5.82,.11,2.58,.65);
      sign(20+abs(j)%4,-1.39*k,5.82,-.11,-2.58,.65);
      for(let j of [3.21,6.85]){
        const col=j>5?0x55ff82:0xff3120,y=j>5?5.18:6.16;
        box(-j*k,5.67,0,.57,1.56,.5,black);
        part(-j*k,5.67,0,.65,1.65,.19,0xec9924);
        for(let l of [-1,0,1])part(-j*k,5.88+l*.49,0,.48,.06,.94,iron);
        for(let l of [-1,1])part(-j*k,y,l*.28,.298,.29,.12,col,true);
        bulb(-j*k,y,.35,.167,col);
      }
      lamp(x-9.14*k,z-14.11*k,PI/2*k,9.24);
      lamp(x+9.57*k,z+31.25*k,-PI/2*k,9.47);
      lamp(x-18.7*k,z+9.43*k,k>0?PI:0,8.52);
      // Station shelter, timetable and benches on alternating corners.
      begin(x-10.14*k,z-21.75*k,k*PI*.5);
      if((i*3+j)%3!==0){
        part(0,2.81,0,5.71,.19,1.94,iron);
        part(0,2.76,.99,5.75,.12,.071,0x6bb7c8,true);
        part(0,1.42,-.75,5.2,2.54,.12,0x354858);
        part(1.37,.64,0,2.6,.18,.62,cream);
        for(let k of [-1,1])part(k*2.7,1.46,0,.148,2.94,1.66,iron);
        sign(12+abs(i+j)%4,-.78,1.46,-.63,3.59,2.12);
        a.lights.spill(x-8.91*k,z-21.75*k,7.52,0x93d8ff,.79);
      }else{
        part(.1,.79,0,1.16,1.58,1.08,0x33404b);
        part(.1,1.65,0,1.04,.18,1.01,0xd18d32);
        part(.1,.61,.58,.79,.69,.059,0x89979b);
        part(2.1,.53,0,.38,1.02,.37,red);
        part(2.1,.71,0,.72,.24,.25,red);
        part(2.1,.96,0,.49,.33,.41,red);
      }
      if(abs(x)>5&&abs(z)>5&&abs(i+j)%3===1)breakables.push([x+9.55*k,z-15.67*k,'wall',PI/2]);
    }
    for(let [x,z] of parks){
      for(let k of [-1,1]){
        lamp(x+14*k,z+13*k,k>0?PI:0,6.12);
        begin(x+14*k,z-12*k,k>0?PI:0);
        part(0,1.57,0,2.66,3.14,.36,iron);
        sign(12+abs(x/27)%4,0,1.64,.21,2.49,1.61);
        part(0,2.89,0,2.72,.24,.41,0x65e5b7,true);
      }
    }
  }
  batch(painted);
}
function railway(a,part,sign){
  const {track,begin,box,batch,bulb,obstacle,painted,cx,clear}=a;
  // Twin viaducts crossing the grid. The piers sit on sidewalk islands.
  for(let z of (track?[-65,98]:[-108,108])){
    const width=track?610:631;
    begin(0,z);
    box(cx,10.82,0,width,1.41,12.41,0x75797c);
    for(let k of [-1,1]){
      box(cx,11.91,k*6.06,width,.96,.33,0x8a8882);
      box(cx,9.91,k*4.08,width,.96,.53,iron);
    }
    for(let i=-5;i<=5;i++){
      const x=i*54+13;
      if(track&&!clear(x,z,5.1))continue;
      box(x,4.76,0,1.61,9.52,2.51,0x8a8b86);
      box(x,9.54,0,3.12,.88,10.29,0x6f7a7c);
      if(!track&&hypot(x,z)<297)obstacle(x,z,1.36);
      for(let k of [-1,1]){
        bulb(x,9.46,k*4.76,.41,0xffde9b);
        part(x-13,10.36,k*6.28,53.97,.19,.27,iron);
        part(x-13,11.3,k*6.26,53.97,.28,.16,iron);
        for(let u=-4;u<=4;u++)part(x-13+u*6,10.79,k*6.31,.21,1.09,.24,iron);
        part(x-13,8.95,k*6.27,13.89,3.42,.39,iron);
        for(let u of [-1,1]){
          part(x-13+u*5,10.35,k*6.19,.25,3.14,.39,steel);
          sign(16+abs(i*2+(u+1)*.5+(k+1))%4,x-13+3.46*u,8.99,k*6.52,k*6.73,2.93,.74);
          part(x-13+u*3.47,10.79,k*6.68,6.35,.087,.17,0xffdb94,true);
          part(x-13+u*4.11,9.31,k*4.14,2.68,.083,.46,0xffddaa,true);
        }
        a.lights.spill(x-13,z+k*4.7,16.3,0xffc880,.72);
      }
    }
  }
  batch(painted);
  begin();
  for(let j=-3;j<=3;j++){
    const x=14.26*j;
    box(x,1.93,0,14.01,3.71,3.59,0x99a3ae);box(x,2.21,0,14.02,1.63,3.71,0x273b4d);
    box(x,1.07,0,14.11,.41,3.76,0x95513b);
    for(let k of [-1,1])box(x+k*4,2.05,0,1.37,3.34,3.79,0x415265);
    box(x,3.99,0,9.15,.42,3.23,0x525960);
  }
  const train=batch(painted,false);
  a.animations.push(t=>train.position.set(cx-331+(t*22+221)%718,11.56,track?-65:-108));
}
