import * as THREE from 'three'

// Generated once, projected in body space. The same impact stays glued to a
// panel as the body rolls, steers and subsequently repairs.
const sat=v=>Math.min(1,Math.max(0,v))
let scuff,crack
function textures(){
  if(typeof document==='undefined'||scuff)return
  let seed=13921
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function draw(fn){
    const c=document.createElement('canvas')
    c.width=c.height=512
    const g=c.getContext('2d')
    fn(g)
    const map=new THREE.CanvasTexture(c)
    map.wrapS=map.wrapT=THREE.RepeatWrapping
    map.colorSpace=THREE.SRGBColorSpace
    return map
  }
  scuff=draw(g=>{
    for(let i=0;i<48;i++){
      const x=rng()*512,y=rng()*512,r=13+rng()*73
      const dust=g.createRadialGradient(x,y,0,x,y,r)
      dust.addColorStop(0,'rgba(22,17,14,.91)');dust.addColorStop(1,'rgba(54,41,33,0)')
      g.fillStyle=dust;g.fillRect(x-r,y-r,2*r,2*r)
    }
    for(let i=0;i<7500;i++){
      const s=.29+rng()**4*3.1
      g.fillStyle=rng()>.22?'rgba(26,21,17,.47)':'rgba(148,119,89,.54)'
      g.fillRect(rng()*512,rng()*512,s,s*.71)
    }
    for(let i=0;i<34;i++){
      const x=rng()*512,y=rng()*512,dx=13+rng()*63,dy=(rng()-.5)*68
      for(let j=0;j<7;j++){
        g.strokeStyle=j%3?'#161513':'#9e9689'
        g.lineWidth=rng()*1.8
        g.beginPath();g.moveTo(x+rng()*6,y+j*1.6);g.lineTo(x+dx*(.4+rng()*.6),y+dy+j*1.6);g.stroke()
      }
    }
  })
  crack=draw(g=>{
    for(const [x,y,size] of [[145,242,135],[391,349,112],[318,115,73]]){
      for(let i=0;i<14;i++){
        let a=i*6.283/14+rng()*.14,px=x,py=y
        for(let j=0;j<7;j++){
          const d=size*(.091+rng()*.146)
          a+=(rng()-.5)*.81
          const qx=px+d*Math.cos(a),qy=py+d*Math.sin(a)
          g.beginPath();g.moveTo(px,py);g.lineTo(qx,qy)
          g.strokeStyle='rgba(190,208,218,.88)';g.lineWidth=1.86-j*.173;g.stroke()
          if(rng()<.54){g.lineTo(qx+d*.75*Math.sin(a),qy-d*.75*Math.cos(a));g.lineWidth=.67;g.stroke()}
          px=qx;py=qy
        }
      }
      g.fillStyle='#192025';g.beginPath();g.arc(x,y,size*.064,0,Math.PI*2);g.fill()
    }
  })
}
function marks(parent,mesh,map,bike){
  if(!mesh||!map)return null
  const geo=new THREE.BufferGeometry()
  const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal
  const uv=new Float32Array(p.count*2),m=bike?1.39:.676
  for(let i=0;i<p.count;i+=3){
    const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i))
    for(let j=i;j<i+3;j++){
      uv[j*2]=(a>c||b>c?p.getZ(j):p.getX(j))*m+.51
      uv[j*2+1]=(b>a&&b>c?p.getX(j):p.getY(j))*m+.39
    }
  }
  geo.setAttribute('position',p)
  geo.setAttribute('uv',new THREE.BufferAttribute(uv,2))
  const mat=new THREE.MeshBasicMaterial({map,transparent:true,opacity:0,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  const overlay=new THREE.Mesh(geo,mat)
  overlay.visible=false
  parent.add(overlay)
  return overlay
}
export function wearSystem(options,k){
  const {root,shell,bodyMesh,glassMesh,hero,h,end,sill,ride=0,bike=false}=options
  const {batch,alloy,armor}=k
  let bumper=null
  if(!bike){
    const g=batch(hero)
    armor(g,0x292c33,[[-.064,0,0,1.982,.085,.023],[.029,0,.001,1.907,.094,.023],[.073,0,.008,1.681,.071,.019]])
    for(const s of [-1,1]){
      g.box(0x61636a,s*.585,.003,.068,.216,.042,.022)
      g.box(0x101419,s*.769,.01,.068,.064,.082,.039)
      g.box(0x96331c,s*.391,.011,.078,.073,.026,.008)
    }
    bumper=g.build(shell,alloy(.74,.58),hero)
    bumper.position.set(0,sill+.174,end+.143)
  }
  const glass=glassMesh?.material,baseline=glass?.roughness||.1
  let dust=null,cracks=null,fallen=false,t=0,distance=0
  const down=new THREE.Vector3()
  return function apply(dt,damage,u,time){
    const level=sat(damage||0)
    const grit=sat((u?.grime||0)+distance/11500)
    distance+=Math.abs(u?.speed||0)*dt
    if(level>.103||grit>.028){
      textures()
      dust??=marks(shell,bodyMesh,scuff,bike)
      if(level>.367)cracks??=marks(shell,glassMesh,crack,bike)
    }
    if(dust){
      dust.visible=level>.105||grit>.028
      dust.material.opacity=sat((level-.09)*1.03+grit*.235)
    }
    if(cracks){
      cracks.visible=level>.372&&level<.93
      cracks.material.opacity=sat((level-.372)*4.84)
    }
    if(glass){
      glass.roughness=baseline+.42*level*level
      glass.color.setScalar(level>.91?.067:1-level*.45)
      if(bike)glassMesh.visible=level<.79
    }
    if(!bumper)return
    if(level>.635&&!fallen){
      fallen=true;t=0
      root.updateWorldMatrix(true,true)
      bumper.getWorldPosition(down)
      root.attach(bumper)
    }
    if(fallen&&level<.42){
      shell.add(bumper);bumper.visible=true
      bumper.position.set(0,sill+.174,end+.143)
      bumper.rotation.set(0,0,0);fallen=false
    }
    if(fallen&&bumper.visible){
      t+=dt
      const p=down.clone()
      p.y=Math.max(.105,down.y+1.23*t-4.91*t*t)
      root.updateWorldMatrix(true,false)
      bumper.position.copy(root.worldToLocal(p))
      bumper.position.z+=t*1.41
      bumper.rotation.set(Math.min(1.49,t*4.52),t*.463,.238*Math.sin(t*7.23)*Math.exp(-t*3))
      if(t>2.66||bumper.position.lengthSq()>1400)bumper.visible=false
    }else if(!fallen){
      bumper.rotation.z=-sat((level-.376)*3.3)*.131
    }
  }
}
