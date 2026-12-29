import * as THREE from 'three'

// The release packer embeds bodykits.glb. Only the tightly packed, indexed
// position/normal primitives used by this local glTF 2.0 asset are read.
const binary='BODYKIT_GLB'
const ink=0x16191e,black=0x0b0e12,coal=0x1e2228,steel=0x656c71,chrome=0xc0c0b9,
  brass=0xb08243,red=0xa82617,white=0xf5f2e7,orange=0xe05414,signs=[-1,1]
const add=(a,b)=>a.map((v,i)=>v+b[i]),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
let cached
function loadPanels(){
  if(cached)return cached
  if(binary.length<80)return [] // Plain, unbundled module during isolated unit tests.
  const bytes=Uint8Array.from(atob(binary),c=>c.charCodeAt(0)),head=new DataView(bytes.buffer)
  if(head.getUint32(0,true)!==0x46546c67||head.getUint32(4,true)!==2)throw Error('Invalid Dustfire body kit')
  const jsonSize=head.getUint32(12,true),offset=28+jsonSize
  const gltf=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonSize)))
  function array(index){
    const access=gltf.accessors[index],view=gltf.bufferViews[access.bufferView]
    const bufferType=access.componentType===5126?Float32Array:Uint16Array
    return new bufferType(bytes.buffer,offset+(view.byteOffset||0)+(access.byteOffset||0),access.count*(access.type==='VEC3'?3:1))
  }
  cached=gltf.meshes.map(m=>{
    const p=m.primitives[0],geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.BufferAttribute(array(p.attributes.POSITION),3))
    geometry.setAttribute('normal',new THREE.BufferAttribute(array(p.attributes.NORMAL),3))
    geometry.setIndex(new THREE.BufferAttribute(array(p.indices),1))
    geometry.computeBoundingSphere()
    return {name:m.name,material:p.material,geometry}
  })
  return cached
}
function aeroKit(shell,id,color,hero){
  const stripes=id===8?0xfe5615:id===14?0xdaeb4b:0xae67e1
  const materials=[
    new THREE.MeshPhysicalMaterial({color,roughness:.23,metalness:.51,clearcoat:.914,clearcoatRoughness:.14}),
    new THREE.MeshStandardMaterial({color:0x15181c,roughness:.37,metalness:.45}),
    new THREE.MeshStandardMaterial({color:stripes,roughness:.31,metalness:.218}),
    new THREE.MeshStandardMaterial({color:0x808689,roughness:.24,metalness:.83})
  ]
  for(const mat of materials)mat.side=THREE.DoubleSide
  const node=new THREE.Group()
  node.name='GT aero panels';shell.add(node)
  for(const part of loadPanels()){
    if(id===14&&!['Tailplane','Tunnel supports','Splitter'].includes(part.name))continue
    if(id===20&&!['Side tunnels','Splitter','Air dam'].includes(part.name))continue
    if(!hero&&part.name==='Canards')continue
    const mesh=new THREE.Mesh(part.geometry,materials[part.material])
    mesh.name=part.name
    mesh.castShadow=hero&&part.material!==2
    mesh.receiveShadow=true
    node.add(mesh)
  }
  return materials[0]
}

function stripePanel(g,tint,sign,x,y,z,w,h,slant=.076){
  g.face(tint,[[x*sign,y,z-w*.5],[x*sign,y,z+w*.5],[x*sign,y+h,z+w*.5+slant],[x*sign,y+h,z-w*.5+slant]],[sign,0,0])
}
function grille(layer,x,y,z,w,h,lines){
  layer.box(black,x,y,z,w,h,.036)
  for(let i=0;i<lines;i++)layer.box(0x41464a,x,y+h*.795*((i+.5)/lines-.5),z-.021,w*.941,.012,.014)
}
function beaconPair(shell,batch,y,z,half=1){
  const mats=[]
  for(const s of signs){
    const bulb=batch(false)
    const color=s<0?0x168cff:0xff1a17
    bulb.box(white,s*.31*half,y,z,.493*half,.064,.149)
    const m=new THREE.MeshBasicMaterial({color,toneMapped:false})
    bulb.build(shell,m,false)
    mats.push([s,m,new THREE.Color(color)])
  }
  return time=>{
    const phase=time%1
    for(const [s,m,c] of mats){
      const on=(phase<.5)===(s<0)
      m.color.copy(c).multiplyScalar(on&&time%.166<.114?3.11:.178)
    }
  }
}

export function coachwork(a,k){
  const {shell,id,type,color,hero,h,sill,end,roof,wz,paint,metal,chrome:polish,head,tail,amber,kit}=a
  const {batch,strip,armor}=k
  let pulse=null,extraPaint=null
  const y=h,up=[0,1,0]
  const spikes=(s,x,y,z,n,step)=>{
    for(let i=0;i<n;i++)metal.tube(steel,[s*x,y,z+i*step],[s*(x+.108),y+.025,z+i*step-.037],.048,6,.006)
  }
  const bolts=(s,x,y,z,count,spacing)=>{
    if(!hero)return
    for(let i=0;i<count;i++)polish.tube(steel,[s*x,y,z+i*spacing],[s*(x+.015),y,z+i*spacing],.016,6)
  }
  const wing=(level,depth,width,tip,slant=.109)=>{
    armor(metal,coal,[[depth-.266,0,level-.046,width,.043,.015],[depth,0,level,width+.067,.052,.022],[depth+.115,0,level+.032,width+.047,.028,.012]])
    for(const s of signs){
      const x=s*width*.5
      armor(metal,tip,[[depth-.292,x,level,.029,.153,.01],[depth+.123,x,level,.033,.247,.012]])
      metal.tube(0x171b1e,[s*.599,h,depth-.151],[s*(.582+slant),level,depth-.051],.047,6)
      metal.tube(0x424649,[s*.741,h,depth+.011],[s*(.582+slant),level,depth-.051],.028,6)
      bolts(s,width*.5+.019,level-.029,depth-.178,3,.091)
    }
  }
  if([8,14,20].includes(id)){
    extraPaint=aeroKit(shell,id,color,hero)
    if(id===8){
      // Inboard air tunnels and a central fin feed the high-mounted double wing.
      for(const s of signs){
        metal.face(0x23282d,[[s*.042,roof-.096,.721],[s*.021,roof+.047,.659],[s*.016,1.321,1.96],[s*.035,.917,1.691]],[s,0,0])
        for(let j=0;j<4;j++)metal.box(black,s*.602,h+.068,-1.784+j*.067,.173,.033,.034)
        stripePanel(metal,0xff6826,s,1.193,.423,.271,.11,.203,-.19)
        metal.box(0xe46c20,s*1.034,.444,-2.253,.038,.045,.276)
      }
      metal.tube(orange,[0,1.311,.69],[0,1.315,1.99],.012,6)
      tail.box(white,0,1.444,2.553,.549,.013,.008)
    }else if(id===14){
      // Drift car with a ventilated rear quarter and asymmetric track stripes.
      for(const s of signs){
        armor(metal,0x15151b,[[-1.001,s*1.133,.239,.123,.051,.016],[-.743,s*1.138,.247,.138,.049,.016],[.866,s*1.152,.346,.106,.206,.025]])
        for(let j=0;j<6;j++)stripePanel(metal,j%2?0x141519:0xd9ef33,s,1.023,.285,-.739+j*.203,.108,.491,.424)
        for(let j=0;j<3;j++){
          const z=.873+j*.083
          metal.tube(black,[s*1.072,.705,z],[s*1.19,.836,z+.102],.024,6)
        }
        strip(metal,0xd1eb29,[[s*.884,.126,-2.583],[s*1.137,.178,-2.31],[s*1.237,.258,-2.064]],.018,6)
        metal.box(0xd0ee22,s*.899,.979,-.657,.043,.066,.136)
      }
      armor(metal,black,[[-.446,0,roof+.06,.564,.118,.043],[-.212,0,roof+.041,.422,.077,.022]])
      grille(metal,0,roof+.073,-.451,.47,.069,2)
    }else{
      // Enclosed prototype nose, flush sliding side shields and luminous edges.
      for(const s of signs){
        armor(paint,color,[[-1.044,s*.913,.802,.157,.109,.037],[-.28,s*.886,.932,.177,.239,.038],[.886,s*.891,.753,.166,.24,.051]])
        strip(metal,0x100f16,[[s*.921,.864,-1.09],[s*.949,1.053,-.266],[s*.983,.864,.892]],.028,7)
        for(let j=0;j<4;j++)metal.box(0xb452eb,s*1.206,.271+.028*j,.315+j*.119,.017,.024,.077)
        armor(metal,0x1d192b,[[1.746,s*.746,1.191,.046,.066,.018],[2.133,s*.786,1.263,.043,.417,.016],[2.333,s*.778,1.201,.041,.191,.013]])
      }
      const rim=batch(hero)
      for(const s of signs){
        strip(rim,white,[[s*.517,.316,-2.523],[s*.945,.358,-2.546],[s*1.11,.415,-2.263]],.011,7)
        strip(rim,white,[[s*1.163,.251,-.866],[s*1.205,.265,.022],[s*1.259,.319,.855]],.013,7)
      }
      rim.build(shell,new THREE.MeshBasicMaterial({color:0xc156ff,toneMapped:false}),false)
    }
  }
  if(id===9||id===15){
    // Wide rocker rails and a full tubular external roll cage.
    const desert=id===9
    for(const s of signs){
      const x=s*.937
      strip(metal,desert?0x383731:0x43332a,[[x,1.191,-1.141],[x,1.918,-.729],[x,1.937,.237],[x,1.63,.812],[x,1.239,1.919]],.059,9)
      metal.tube(black,[x,1.618,.812],[x,h,.403],.052,9)
      metal.tube(steel,[x,1.861,.198],[-x,h,.659],.041,8)
      for(const j of [0,1,2])stripePanel(metal,j===0?0xe9ded2:0x171819,s,1.043,.606,-.683+j*.201,.136,.493,.211)
      metal.tube(0x25221f,[s*1.171,.489,-.897],[s*1.174,.504,.849],.059,10)
      if(desert){
        for(const z of [-1.486,1.482]){
          metal.box(0x16171b,s*1.112,.386,z+.596,.418,.542,.056)
          metal.box(0xbe5422,s*1.117,.226,z+.631,.368,.065,.016)
        }
        for(const e of signs)metal.tube(0x171717,[s*1.041,.576,e*2.319],[s*.982,.82,e*2.593],.048,8)
      }else{
        // Fuel recovery rig with dual exhaust stacks and twin rear axles.
        const ox=s*1.028
        metal.tube(ink,[ox,.846,.492],[ox,2.061,.451],.082,12)
        polish.tube(steel,[ox,1.404,.463],[ox,2.038,.452],.095,12)
        metal.tube(black,[ox,2.012,.447],[ox,2.179,.483],.098,12,.112)
        for(let j=0;j<6;j++)metal.tube(coal,[ox,1.447+j*.067,.462],[ox,1.471+j*.067,.46],.097,9)
        armor(metal,0x36302b,[[.168,s*1.022,1.159,.216,.209,.034],[.471,s*1.144,1.289,.342,.143,.037],[2.21,s*1.142,1.274,.321,.116,.024]])
      }
    }
    if(desert){
      for(const z of [-.657,.113])metal.tube(coal,[-.942,1.927,z],[.942,1.927,z],.05,9)
      metal.tube(coal,[-.983,.813,-2.586],[.983,.813,-2.586],.057,10)
      for(let j=-2;j<=2;j++){
        const x=j*.249
        metal.tube(black,[x,.917,-2.491],[x,.951,-2.63],.122,12)
        head.tube(white,[x,.951,-2.63],[x,.953,-2.644],.094,12)
      }
      metal.tube(black,[.876,1.298,1.967],[.918,2.266,2.171],.013,6,.004)
      metal.face(0xc84822,[[.913,2.221,2.156],[.913,2.019,2.126],[.912,2.134,2.485]],[1,0,0])
    }else{
      metal.tube(0x4c4942,[0,1.625,.671],[0,1.625,2.289],.384,18)
      for(const z of [.799,1.404,2.057])metal.tube(0x29251f,[0,1.625,z],[0,1.625,z+.089],.414,16)
      metal.tube(0xa34b2b,[0,1.625,2.291],[0,1.625,2.308],.214,10)
      metal.tube(steel,[0,1.625,2.31],[0,1.625,2.369],.139,10)
      for(let j=-3;j<=3;j++)metal.box(0x121418,j*.135,1.001,-end-.187,.059,.728,.044)
    }
  }
  if(id===10||id===19){
    const raven=id===10
    for(const s of signs){
      const x=s*.932
      if(raven){
        // A separate vinyl canopy, chrome waistline and swept tail fins.
        strip(polish,chrome,[[x,1.054,-.855],[s*.729,1.399,-.239],[s*.73,1.401,.564],[s*.881,1.046,1.363]],.019,8)
        strip(polish,0xa3997e,[[s*.943,.883,-2.213],[s*1.018,.879,-.901],[s*1.018,.876,.826],[s*1.07,.929,1.316],[s*.976,.931,2.249]],.012,6)
        armor(paint,color,[[1.584,s*.978,1.039,.109,.044,.014],[2.092,s*.981,1.106,.094,.27,.024],[2.362,s*.968,1.128,.087,.346,.029]])
        tail.tube(white,[s*.973,1.037,2.369],[s*.973,1.231,2.369],.016,7)
        for(let j=0;j<6;j++)metal.tube(black,[s*.425+j*.002,1.043+j*.049,1.298-j*.101],[s*.807,1.043+j*.049,1.298-j*.101],.011,6)
      }else{
        // Dragster side pipes and exposed blower belt.
        for(let j=0;j<3;j++){
          const z=-.852+j*.151
          strip(polish,0x747169,[[s*.928,.562,z],[s*1.13,.478,z],[s*1.19,.297,z+.119],[s*1.19,.292,.444+j*.073]],.042,9)
        }
        polish.tube(0x68676a,[s*1.173,.307,.177],[s*1.171,.321,.854],.087,10,.097)
        metal.tube(ink,[s*1.169,.32,.854],[s*1.168,.321,.866],.079,10)
        stripePanel(metal,0xf1d6a5,s,1.023,.453,-.321,.151,.343,.239)
        spikes(s,1.061,.773,-.788,3,.141)
      }
    }
    if(raven){
      metal.box(0x171316,0,1.449,.163,1.213,.031,.632)
      armor(polish,0x8e836b,[[-2.473,0,.753,.747,.169,.059],[-2.509,0,.753,.681,.138,.053]])
      grille(metal,0,.756,-2.519,.633,.124,4)
    }else{
      armor(metal,0x242529,[[-1.993,0,1.12,.586,.254,.067],[-1.319,0,1.134,.555,.244,.056]])
      armor(polish,0x818588,[[-2.063,0,1.284,.692,.191,.044],[-1.493,0,1.272,.523,.184,.039]])
      for(let j=-1;j<=1;j++){
        polish.tube(0x9b9ba0,[j*.186,1.29,-2.044],[j*.186,1.29,-2.158],.089,12,.102)
        metal.tube(black,[j*.186,1.29,-2.162],[j*.186,1.29,-2.169],.081,12)
      }
      wing(1.37,2.09,2.134,0x292b2d)
    }
  }

  if(id===11||id===13){
    const swat=id===13
    const lightZ=swat?-.699:-.142
    // Alternating red/blue bar, push frame, low grille strobes and radio whips.
    armor(metal,0x141619,[[lightZ-.102,0,roof+.077,1.26,.072,.025],[lightZ+.115,0,roof+.078,1.243,.071,.021]])
    pulse=beaconPair(shell,batch,roof+.144,lightZ)
    for(const s of signs){
      const x=swat?1.118:1.034
      stripePanel(metal,swat?0x151b20:0x1e3046,s,x,sill+.204,0,1.521,.261,.038)
      stripePanel(metal,swat?0x8e9098:0xb69b4b,s,x+.004,sill+.215,0,1.525,.026,.008)
      const mark=batch(hero)
      const z=swat?-.419:-.123
      mark.face(white,[[s*(x+.009),sill+.25,z+s*.264],[s*(x+.009),sill+.25,z-s*.264],[s*(x+.009),sill+.436,z-s*.264],[s*(x+.009),sill+.436,z+s*.264]],[s,0,0],[[0,0],[1,0],[1,1],[0,1]])
      if(typeof document!=='undefined'){
        const c=document.createElement('canvas');c.width=512;c.height=171
        const ctx=c.getContext('2d')
        ctx.fillStyle='#eeeedd';ctx.font='italic 900 126px Arial';ctx.textAlign='center'
        ctx.fillText(swat?'WARDEN':'POLICE',256,134,489)
        const map=new THREE.CanvasTexture(c)
        map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4
        mark.build(shell,new THREE.MeshStandardMaterial({map,alphaTest:.47}),false)
      }
      const zbar=-end-.283
      strip(metal,black,[[s*.393,sill+.052,zbar+.095],[s*.413,sill+.183,zbar],[s*.421,h-.081,zbar],[s*.424,h-.051,zbar+.234]],.046,9)
      metal.tube(black,[s*.623,roof+.061,swat?1.718:.96],[s*.667,roof+.553,swat?1.957:1.184],.009,6,.004)
      if(swat){
        for(let j=0;j<7;j++){
          const z=-.681+j*.399
          metal.tube(0x282a2d,[s*.961,1.362,z],[s*.922,1.887,z-.016],.023,6)
        }
        armor(metal,0x161b23,[[.307,s*.666,2.184,.402,.163,.043],[1.473,s*.663,2.124,.423,.172,.051]])
      }
    }
    for(const d of [0,.182])metal.tube(0x181b1e,[-.413,sill+.175+d,-end-.292],[.413,sill+.175+d,-end-.292],.038,10)
  }
  if(id===12||id===16){
    const sand=id===12
    if(sand){
      for(const s of signs){
        metal.tube(black,[s*.936,.221,-.792],[s*.959,.218,.797],.059,10)
        strip(metal,0x25231e,[[s*.947,.29,-2.163],[s*.548,.43,-2.489],[s*.471,.708,-2.484],[s*.404,.772,-2.192]],.033,8)
        metal.box(0x181a1b,s*.876,.274,1.836,.337,.328,.04)
        stripePanel(metal,0x5e4937,s,.971,.349,-.132,1.189,.109,.167)
        strip(metal,0x272929,[[s*.641,1.336,-.297],[s*.626,1.441,.036],[s*.614,1.426,.762],[s*.612,1.299,.849]],.021,8)
      }
      metal.tube(steel,[-.541,.421,-2.488],[.541,.421,-2.488],.042,8)
      for(let j=0;j<4;j++){
        const x=(j-1.5)*.242
        metal.tube(ink,[x,.547,-2.324],[x,.547,-2.557],.121,14)
        head.tube(white,[x,.547,-2.557],[x,.547,-2.57],.088,14)
      }
      for(const z of [.573,.676,.78])metal.tube(steel,[-.612,1.416,z],[.612,1.416,z],.017,7)
      armor(metal,0x4a483e,[[.615,0,1.512,1.101,.193,.026],[.921,0,1.429,1.042,.174,.031]])
    }else{
      wing(1.263,1.983,1.978,0xe6d6b7)
      for(const s of signs){
        const x=s*.175
        strip(metal,0xebdabc,[[x,.704,-2.093],[x,.805,-1.741],[x,.896,-1.387],[x,.954,-.879]],.052,7)
        strip(metal,0xe9d2ad,[[x,1.332,-.327],[x,1.369,.044],[x,1.331,.493]],.044,6)
        for(let j=0;j<3;j++)stripePanel(metal,j===1?0xcc4a30:0xf1dfbc,s,.966,.363,-.607+j*.174,.099,.302,.183)
        for(let i=0;i<5;i++){
          const z=-1.582+i*.067
          metal.box(0x191b21,s*.746,.987,z,.198,.029,.039)
        }
      }
    }
  }
  if(id===17){
    // Full rally protection and a braced external wing.
    for(const s of signs){
      const x=s*1.14
      strip(metal,0xefd13e,[[s*1.09,.312,-.912],[x,.337,-.684],[x,.333,.711],[s*1.146,.421,.857]],.026,7)
      metal.box(0xe4c832,s*.957,.296,1.842,.309,.39,.032)
      metal.tube(black,[s*.648,1.429,1.597],[s*.796,1.789,1.986],.034,6)
      metal.tube(0x272d32,[s*.769,1.461,1.597],[s*.557,1.777,1.991],.028,6)
      metal.box(0xc8ae24,s*1.103,1.763,1.893,.024,.154,.437)
      for(let j=0;j<3;j++)metal.box(black,s*.673,.982,-1.919+j*.047,.201,.026,.028)
    }
    armor(metal,0x171b22,[[1.642,0,1.776,2.201,.049,.016],[2.041,0,1.845,2.204,.042,.016]])
    metal.tube(0xe5cc39,[-1.11,1.837,2.048],[1.11,1.837,2.048],.012,6)
  }
  if(id===18||id===21){
    const ram=id===21
    for(const s of signs){
      const x=s*1.099
      armor(metal,ram?0x38332b:0x47535d,[[-.887,x,.829,.128,.462,.035],[-.056,x,.843,.121,.537,.064],[.821,x,.854,.125,.506,.052]])
      for(let i=0;i<5;i++){
        const z=-.759+.352*i
        metal.box(0x232527,x+s*.075,.827,z,.055,.401,.249)
        metal.box(ram?0xb0762c:0x9daeb4,x+s*.101,.908,z,.027,.049,.221)
      }
      bolts(s,1.199,.737,-.776,7,.246)
      if(!ram){
        armor(metal,0x393e42,[[.213,s*1.182,1.182,.239,.123,.039],[.462,s*1.18,1.32,.329,.105,.032],[2.287,s*1.161,1.319,.329,.119,.022]])
        metal.box(0x687785,s*.851,2.181,1.236,.222,.298,1.433)
        for(const z of [.716,1.667])metal.box(0x242729,s*.843,2.185,z,.251,.311,.091)
        metal.tube(0xe17a21,[s*.591,2.113,.533],[s*.592,2.114,1.991],.043,8)
      }else{
        spikes(s,1.185,1.098,-.726,6,.281)
        strip(metal,0x5c513e,[[s*.992,1.294,-1.109],[s*.945,2.041,-.799],[s*.944,2.048,1.993],[s*1.054,1.34,2.296]],.064,8)
        metal.tube(0x34332d,[s*.844,1.973,.323],[s*.867,2.385,.351],.132,10)
        metal.tube(ink,[s*.869,2.381,.351],[s*.873,2.46,.359],.147,10)
        for(let j=0;j<4;j++)metal.tube(0x655744,[s*.963,1.358,-.656+j*.72],[s*.951,2.05,-.774+j*.719],.036,8)
      }
    }
    if(ram){
      armor(metal,0x37332a,[[-2.441,0,.819,2.262,.512,.096],[-2.771,0,.576,2.468,.258,.066]])
      for(let j=-4;j<=4;j++){
        metal.tube(0x786550,[j*.265,.615,-2.71],[j*.265,.537,-2.929],.109,6,.008)
        metal.box(0xd0a343,j*.253,.742,-2.658,.105,.045,.089)
      }
      for(let j=0;j<4;j++)metal.tube(0x1c1e1a,[-.934,1.447+j*.132,-1.051+j*.051],[.934,1.447+j*.132,-1.051+j*.051],.04,7)
    }else{
      metal.tube(0x27343e,[-1.121,.694,-2.613],[1.121,.694,-2.613],.077,9)
      for(let j=-2;j<=2;j++)amber.box(orange,j*.198,2.141,-.782,.133,.061,.101)
      for(let j=-1;j<=1;j++)armor(metal,0x5b6265,[[.669,j*.368,2.126,.31,.187,.041],[1.969,j*.368,2.119,.32,.184,.049]])
    }
  }
  // Exhaust tips and thermal collars attach to the existing exhaust axes.
  if(kit.exhaust){
    const hot=kit.exhaust===2
    for(const s of signs)for(const d of (type===1||type===5?[0]:signs)){
      const x=s*(a.exX+d*.103),r=type===1||type===5?.121:.092
      const sleeve=(g,c,z1,z2,p,q=p)=>g.tube(c,[x,a.exY,end+z1],[x,a.exY,end+z2],p*r,hero?16:9,q*r)
      sleeve(polish,hot?0x8c4d28:0x474e75,.163,.257,1.144,1.127)
      sleeve(polish,hot?0xa4592b:0x586895,.238,.308,1.129,1.066)
      sleeve(polish,chrome,.308,.32,1.066,.991)
      sleeve(metal,black,.321,.324,.899)
      if(hot){sleeve(amber,orange,.325,.328,.741);sleeve(metal,black,.329,.333,.553)}
    }
  }
  if(kit.turbo){
    for(const s of signs){
      const x=s*.36
      armor(metal,0x161a1f,[[-1.809,x,h+.037,.234,.128,.033],[-1.182,x,h+.046,.188,.087,.033]])
      for(let j=0;j<kit.turbo;j++)metal.box(0x53575c,x,h+.114,-1.705+j*.132,.221,.028,.041)
    }
  }
  if(kit.mount===2){
    metal.tube(coal,[0,roof+.085,a.gunZ],[0,roof+.262,a.gunZ],.299,16,.246)
    polish.tube(0x73767a,[0,roof+.183,a.gunZ],[0,roof+.214,a.gunZ],.286,16)
    for(let i=0;i<10;i++){
      const x=Math.cos(i*.6283)*.286,z=a.gunZ+Math.sin(i*.6283)*.286
      metal.tube(ink,[x,roof+.099,z],[x,roof+.237,z],.019,7)
    }
  }
  return (time,damage)=>{
    if(pulse)pulse(time)
    if(extraPaint)extraPaint.color.setHex(color).multiplyScalar(1-.47*damage)
  }
}
