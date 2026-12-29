import * as THREE from 'three'
import { createBike } from './bike.js'
import { baseModel,extraCars } from './fleet.js'
import { coachwork } from './exterior.js'
import { accessory,extendedPlates,finishFor,glowFor } from './power.js'
import { wearSystem } from './wear.js'

// Static parts sharing a finish are batched while the car is built. Only the
// suspension, wheels, turret and effects need individual transforms per frame.
const ink=0x141920, rubber=0x202126, graphite=0x323840, steel=0x616971,
      nickel=0xb6b9b8, white=0xf5ebca, orange=0xff7226, brass=0xcb914a
const X=[1,0,0], Y=[0,1,0], Z=[0,0,1], NZ=[0,0,-1]
const TAU=Math.PI*2, both=[-1,1]
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i])
const scale=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>scale(a,1/(Math.hypot(...a)||1))
const mix=(a,b,f)=>add(a,scale(sub(b,a),f))
const palette=new Map()
function rgb(color) {
  if(!palette.has(color)) palette.set(color,new THREE.Color(color).toArray())
  return palette.get(color)
}
function batch(detailed=true){
  const p=[], n=[], c=[], t=[]
  function face(color,verts,out,uv,ns){
    const norm=unit(cross(sub(verts[1],verts[0]),sub(verts[2],verts[0])))
    const rev=dot(norm,out)<0
    const normal=rev?scale(norm,-1):norm
    const colors=Array.isArray(color)?color:null
    for(let i=2;i<verts.length;i++){
      for(const j of rev?[0,i,i-1]:[0,i-1,i]){
        p.push(...verts[j]); n.push(...(ns?ns[j]:normal)); c.push(...rgb(colors?colors[j]:color))
        if(uv)t.push(...uv[j])
      }
    }
  }
  function box(color,x,y,z,w,h,d){
    const a=x-w/2,b=x+w/2,l=y-h/2,u=y+h/2,f=z-d/2,r=z+d/2
    for(const s of both){
      const i=s>0?b:a,j=s>0?u:l,k=s>0?r:f
      face(color,[[i,l,f],[i,l,r],[i,u,r],[i,u,f]],[s,0,0])
      face(color,[[a,j,f],[a,j,r],[b,j,r],[b,j,f]],[0,s,0])
      face(color,[[a,l,k],[a,u,k],[b,u,k],[b,l,k]],[0,0,s])
    }
  }
  function tube(color,a,b,r,N=8,R=r,caps=true,smooth=N>=10){
    if(!detailed)N=Math.max(4,Math.min(r<.02?4:9,Math.ceil(N*.65)))
    const dir=unit(sub(b,a)), u=unit(cross(dir,Math.abs(dir[1])>.9?Z:Y)), v=cross(u,dir)
    const start=[],end=[],norm=[]
    for(let i=0;i<N;i++){
      const angle=TAU*i/N, q=add(scale(u,Math.cos(angle)),scale(v,Math.sin(angle)))
      start.push(add(a,scale(q,r)));end.push(add(b,scale(q,R)))
      norm.push(R===r?q:unit(add(q,scale(dir,(r-R)/Math.hypot(...sub(b,a))))))
    }
    for(let i=0;i<N;i++){
      const j=(i+1)%N
      face(color,[start[i],start[j],end[j],end[i]],norm[i],null,smooth?[norm[i],norm[j],norm[j],norm[i]]:null)
    }
    if(caps){
      face(color,start,scale(dir,-1))
      face(color,end,dir)
    }
  }
  function build(parent,material,shadow=true) {
    if(!p.length)return null
    // Generate stable local-space UVs, so wheels and the gun carry their own
    // scuffs. Project each face onto its broadest plane to avoid stretching.
    if(!t.length && (material.normalMap || material.map || material.roughnessMap)){
      const {paintAtlas,texels}=material.userData
      for(let i=0;i<p.length;i+=9){
        const ax=Math.abs(n[i]),ay=Math.abs(n[i+1]),az=Math.abs(n[i+2])
        const side=ax>ay&&ax>az,up=!side&&ay>az
        for(let j=i;j<i+9;j+=3){
          const x=p[j],y=p[j+1],z=p[j+2]
          if(paintAtlas){
            // Three strips. Sides, deck/roof, front and rear.
            if(side)t.push(.5+z/5.4,(y+.15)/7.2)
            else if(up)t.push(.5+z/5.4,.5+x/7.2)
            else t.push((z<0?.25:.75)+x/5.4,2/3+(y+.15)/7.2)
          }else{
            t.push((up||side?z:x)*texels,(up?x:y)*texels)
          }
        }
      }
    }
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(n,3))
    geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3))
    if(t.length)geo.setAttribute('uv',new THREE.Float32BufferAttribute(t,2))
    const mesh=new THREE.Mesh(geo,material)
    mesh.castShadow=mesh.receiveShadow=shadow
    parent.add(mesh)
    return mesh
  }
  return {face,box,tube,build}
}
const sat=x=>Math.max(0,Math.min(1,x))
function texture(data,size,color=false,repeat=false){
  const map=new THREE.DataTexture(new Uint8Array(data.buffer),size,size)
  if(color)map.colorSpace=THREE.SRGBColorSpace
  if(repeat)map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.magFilter=THREE.LinearFilter
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

// A repeatable tile of surface relief, chips and depth variations. Periodic
// noise keeps the tiled fine-grain details continuous under moving reflections.
let surface
function machineFinish(){
  if(surface)return surface
  const N=256,count=N*N,grain=new Float32Array(count),scuff=new Float32Array(count)
  const height=new Float32Array(count),noise=new Float32Array(count)
  const orm=new Uint8ClampedArray(count*4),normal=new Uint8ClampedArray(count*4)
  let seed=63729
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(let i=0;i<count;i++)grain[i]=random()
  for(let oct=4;oct<=128;oct*=2){
    const f=oct/N,amp=.32*Math.pow(4/oct,.43),mask=oct-1
    for(let y=0;y<N;y++){
      const j=y*f|0,fy=y*f-j,sy=fy*fy*(3-2*fy),a=j*N,b=((j+1)&mask)*N
      for(let x=0;x<N;x++){
        const i=x*f|0,k=(i+1)&mask,fx=x*f-i,sx=fx*fx*(3-2*fx)
        const m=grain[a+i]*(1-sx)+grain[a+k]*sx,n=grain[b+i]*(1-sx)+grain[b+k]*sx
        noise[y*N+x]+=amp*(m*(1-sy)+n*sy)
      }
    }
  }
  for(let i=0;i<42;i++){
    const x=random()*N,y=random()*N,dy=(random()-.5)*.8,len=5+random()**3*44
    for(let j=0;j<len;j++){
      const k=((x+j)&255)+N*((y+j*dy)&255)
      scuff[k]=Math.sin(j*Math.PI/len)*(.5+random()*.5)
    }
  }
  for(let i=0;i<count;i++){
    const low=noise[i],hi=grain[i],cut=scuff[i]
    height[i]=low*1.35+hi*.26-cut*.66
    orm[i*4]=251-32*low-50*cut
    orm[i*4+1]=133+92*low+37*hi+41*cut
    orm[i*4+2]=240-34*low-40*cut
    orm[i*4+3]=255
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const k=4*(y*N+x)
    normal[k]=128+147*(height[y*N+((x-1)&255)]-height[y*N+((x+1)&255)])
    normal[k+1]=128+147*(height[((y-1)&255)*N+x]-height[((y+1)&255)*N+x])
    normal[k+2]=normal[k+3]=255
  }
  surface={noise,grain,scuff,normal:texture(normal,N,false,true),orm:texture(orm,N,false,true)}
  return surface
}

function alloy(metalness=.42,roughness=.43,scale=.24,density=1.36){
  const {normal,orm}=machineFinish()
  return new THREE.MeshStandardMaterial({vertexColors:true,
    metalness,roughness,envMapIntensity:1.09,
    normalMap:normal,normalScale:new THREE.Vector2(scale,scale),
    aoMap:orm,roughnessMap:orm,metalnessMap:orm,userData:{texels:density}
  })
}

// Local-space baked occlusion, road spray and exposed primer. Map coordinates
// are in metres, so the dirt wraps around each type's actual wheel openings.
const paintCache=new Map()
// A shared 2K coat is independent of the lower-frequency livery and dirt atlas.
// The fine directional polishing grain stays in the clear resin, above the paint.
let lacquer
function lacquerRelief(){
  if(lacquer)return lacquer
  const N=2048,data=new Uint8ClampedArray(N*N*4)
  let seed=8319235
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>24)
  for(let i=0;i<data.length;i+=4){
    data[i]=95+(random()>>2)
    data[i+1]=95+(random()>>2)
    data[i+2]=data[i+3]=255
  }
  for(let j=0;j<620;j++){
    const x=random()*8+random()%8,y=random()*8+random()%8,d=(random()-128)*.003
    const len=6+random()*.33
    for(let i=0;i<len;i++){
      const k=4*(((x+i)&2047)+N*((y+i*d)&2047))
      data[k+1]=174
      data[(k+N*4+1)%data.length]=83
    }
  }
  lacquer=texture(data,N,false,true)
  return lacquer
}
function carPaint(type,color,h,sill,r,wz,gunZ,id){
  const key=id+'-'+color
  if(paintCache.has(key))return paintCache.get(key)
  const N=768,colors=new Uint8ClampedArray(N*N*4),orm=new Uint8ClampedArray(N*N*4)
  const normal=new Uint8ClampedArray(N*N*4)
  const finish=machineFinish(),{grain,noise,scuff}=finish,norm=finish.normal.image.data
  const base=new THREE.Color(color).convertLinearToSRGB()
  const red=base.r*255,green=base.g*255,blue=base.b*255
  const distance=(x,y)=>Math.sqrt(x*x+y*y)
  const truck=type===1,front=[-.87,-1.152,-1.333,-.907,-1.041,-1.072][type],back=[1.398,.342,1.446,1.608,1.84,2.218][type]
  const rally=type===4&&id!==11,heavy=type===5
  for(let row=0;row<N;row++){
    const strip=row>>8, y=((row&255)+.5)*2.4/256-.15
    for(let col=0;col<N;col++){
      const k=(row*N+col)*4,i=(row&255)*256+(col&255)
      const a=noise[i],b=noise[(((row>>1)+73)&255)*256+(((col>>1)+39)&255)]
      const fleck=grain[i],scratch=scuff[i],z=(col+.5)*5.4/N-2.7
      let ao=1,dirt=0,seam=0
      if(strip===0){
        const dr=distance(Math.abs(z)-wz,y-r)-r
        const lip=sat(1-Math.abs(dr-.134)*10)
        const lower=sat((h-y)/(h-sill)),kick=sat(1-Math.abs(dr-.155)*3)
        const edge=Math.min(Math.abs(z-(truck?.056:rally?.563:heavy?.003:type===3?.543:.674)),Math.abs(z+.804))
        seam=sat(1-edge*106)*sat(1-(y-h+.096)*34)
        ao-=.4*lip+.15*lower+.54*seam
        dirt=.54*lower*lower+.24*kick+.14*lower*fleck
      }else if(strip===1){
        const x=Math.abs(y-1.05),hood=z<front,deck=z>back
        if(hood){
          ao-=.28*sat(1-Math.abs(z-front)*7)+.21*sat(1-(x-.304)*9)*sat(1-Math.abs(z+1.53)*2.5)
          seam=sat(1-112*Math.abs(x-.743))
        }else if(deck){
          ao-=.25*sat(1-Math.abs(z-back)*7)+.34*sat(1-Math.abs(x-(truck?.61:.89))*5)*sat(1-Math.abs(z-1.48)*1.65)
          seam=sat(1-112*Math.abs(x-.715))
        }else ao-=.48*sat(1-Math.abs(distance(x,z-gunZ)-.33)*5.6)
        dirt=.06+.09*x
        ao-=.39*seam
      }else{
        const lower=sat((h-y)/(h-sill))
        ao-=.28*sat(1-Math.abs(y-h+.31)*11)+.28*lower
        dirt=.48*lower*lower
      }
      const dust=sat(dirt*(.43+.75*a+.64*b+fleck*.24)-.094)
      const chip=sat((scratch-.36)*1.22)+sat((fleck+.22*a-1.105)*22)*.44
      const worn=sat(chip*1.05),shade=(1-.044*a-.02*fleck)*(1-.53*seam)*(1-dust*.42)*(1-worn)
      const dirtTone=dust*(.24+.24*fleck)*(1-worn)
      let pigmentR=red,pigmentG=green,pigmentB=blue
      if(rally){
        // A three-colour works livery registered across the roof and doors.
        const x=Math.abs(y-1.05),a=strip===0?z+.858*y:strip===1?x*.98-.098*z:Math.abs(z)-1.35
        let ink=0
        if(strip===0){
          if(y<.483+.063*z || a>.872&&a<1.091||a>2.005&&a<2.391)ink=1
          if(a>1.131&&a<1.975||a>2.428&&a<2.563||y<.378+.051*z)ink=2
          if(z<-.57&&y<.68+.262*(-z-.57)&&y>.596+.261*(-z-.57))ink=2
        }else if(strip===1){
          if(a>.211&&a<.382||a>.669&&a<.713)ink=1
          if(a>.4&&a<.642)ink=2
        }else if(y<.53)ink=y<.414?2:1
        if(ink===1){pigmentR=17;pigmentG=21;pigmentB=29}
        if(ink===2){pigmentR=id===17?241:212;pigmentG=id===17?183:12;pigmentB=25}
      }
      colors[k]=pigmentR*shade+188*dirtTone+180*worn
      colors[k+1]=pigmentG*shade+141*dirtTone+165*worn
      colors[k+2]=pigmentB*shade+105*dirtTone+144*worn
      colors[k+3]=255
      orm[k]=255*sat(ao-.073*a-.17*chip)
      orm[k+1]=(heavy?147:75)+59*a+34*b+19*fleck+171*dust+44*worn
      orm[k+2]=(type===3?173:heavy?72:120)+124*worn-71*dust
      orm[k+3]=255
      const amount=.31+1.4*dust+1.18*chip
      normal[k]=128+(norm[i*4]-128)*amount
      normal[k+1]=128+(norm[i*4+1]-128)*amount
      normal[k+2]=normal[k+3]=255
    }
  }
  const maps={map:texture(colors,N,true),normal:texture(normal,N),orm:texture(orm,N)}
  if(paintCache.size>=6)paintCache.delete(paintCache.keys().next().value)
  paintCache.set(key,maps)
  return maps
}
function glow(color,brightness){
  return new THREE.MeshStandardMaterial({color,vertexColors:true,emissive:color,emissiveIntensity:brightness})
}


// A running strip of section curves. Both the horizontal and section tangents
// contribute to each normal, so the sky highlights flow around the fenders.
function skin(layer,color,rows,axis){
  const n=rows.length-1,cols=rows[0].length-1
  const normals=rows.map((row,i)=>row.map((v,j)=>{
    const a=sub(rows[Math.min(i+1,n)][j],rows[Math.max(i-1,0)][j])
    const b=sub(row[Math.min(j+1,cols)],row[Math.max(j-1,0)])
    let normal=unit(cross(a,b))
    if(dot(normal,axis)<0)normal=scale(normal,-1)
    return normal
  }))
  const quad=(r,i,j)=>[r[i][j],r[i][j+1],r[i+1][j+1],r[i+1][j]]
  for(let i=0;i<n;i++)for(let j=0;j<cols;j++){
    const ns=quad(normals,i,j)
    layer.face(color,quad(rows,i,j),add(ns[0],ns[2]),null,ns)
  }
}
function join(layer,color,start,end,center,close=true){
  for(let i=0;i<start.length-(close?0:1);i++){
    const j=(i+1)%start.length
    const a=mix(start[i],start[j],.5)
    layer.face(color,[start[i],start[j],end[j],end[i]],sub(a,center))
  }
}
// Chamfered armor and curved fairings built from variable-width sections.
function armor(layer,color,stations){
  const rings=stations.map(([z,x,y,w,h,b])=>{
    const a=w/2,d=h/2,t=Math.min(a*.98,d*.98,b)
    return [[-a+t,-d],[a-t,-d],[a,-d+t],[a,d-t],[a-t,d],[-a+t,d],[-a,d-t],[-a,-d+t]].map(([u,v])=>[x+u,y+v,z])
  })
  for(let i=1;i<rings.length;i++){
    const [z,x,y]=stations[i-1]
    join(layer,color,rings[i-1],rings[i],[x,y,z])
  }
  const dir=Math.sign(stations[1][0]-stations[0][0])
  layer.face(color,rings[0],[0,0,-dir])
  layer.face(color,rings[rings.length-1],[0,0,dir])
}
function strip(layer,color,pts,width,n=6){
  for(let i=1;i<pts.length;i++)layer.tube(color,pts[i-1],pts[i],width,n,width,false)
}
const wheelCache=new Map()
function tireMarkings(wheel,edge,r,rim,type){
  if(typeof document==='undefined')return
  const cv=document.createElement('canvas')
  cv.width=cv.height=512
  const g=cv.getContext('2d')
  g.translate(256,256)
  g.textAlign='center'
  g.textBaseline='middle'
  g.fillStyle='#b8b2a1'
  const radius=256*(.875+rim+.045)*.5
  const words=['INTERCEPT  /  GT','BADLAND  /  AT','DYNAMIC  /  RS','SPRINT  /  XR','STAGE  /  R27','MUDTRACK  /  XT']
  const size=Math.max(15,Math.min(24,(.865-rim-.037)*212))
  const arc=(text,angle,gap,f)=>{
    g.font='900 '+Math.round(size*f)+'px Arial'
    g.save()
    g.rotate(angle-(text.length-1)*gap*.5)
    for(const c of text){
      g.fillText(c,0,-radius)
      g.rotate(gap)
    }
    g.restore()
  }
  arc(words[type],0,.092,1)
  arc('D U S T F I R E',Math.PI,.083,1)
  g.fillStyle='#73706b'
  arc('RADIAL',Math.PI*.5,.062,.61)
  arc(['325/40 R21','355/55 R21','315/35 R22','295/45 R19','265/50 R18','365/60 R20'][type],-Math.PI*.5,.057,.56)
  for(let i=0;i<4;i++){
    g.rotate(Math.PI*.5)
    g.save()
    g.rotate(.943)
    g.fillStyle='#a48e6b'
    for(let j=0;j<3;j++)g.fillRect(j*7,-radius-6,4,12)
    g.restore()
  }
  const map=new THREE.CanvasTexture(cv)
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4
  const art=batch(),x=edge*1.043
  art.face(white,[[x,-r,r],[x,-r,-r],[x,r,-r],[x,r,r]],X,[[0,0],[1,0],[1,1],[0,1]])
  art.build(wheel,new THREE.MeshStandardMaterial({map,roughness:.98,alphaTest:.25,transparent:true,depthWrite:false,opacity:.57}),false)
}
function makeWheel(r,w,type,hero,kit){
  const style=kit.rim||0,stock=kit.tire||0
  const key=[type,+hero,style,stock].join(':')
  if(wheelCache.has(key))return wheelCache.get(key)
  const geo=batch(hero),tire=hero?batch():geo,steps=hero?(stock===2?34:44):20,rim=stock===1?.734:stock===2?.509:[.663,.535,.729,.646,.607,.478][type]
  const edge=w*(stock===1?.54:stock===2?.558:.5),spokes=[0,5,14,7][style]||[5,8,7,5,10,8][type]
  const point=(x,dist,a)=>[x,dist*r*Math.sin(a),dist*r*Math.cos(a)]
  // Recessed brake disc and turned aluminium lip surrounded by a separate
  // radial tire carcass. The tread blocks wrap over the outside shoulder.
  const profile=[
    [-edge,.62,ink],[-edge,.88,rubber],[-.918*edge,.966,0x151619],
    [-.81*edge,.988,0x16171a],[.81*edge,.988,0x16171a],[.947*edge,.962,0x242528],
    [edge,.916,0x222326],[edge*1.03,.878,0x252629],[edge*1.036,.864,0x111215],
    [edge*1.034,rim+.072,0x242629],[edge*1.01,rim+.036,ink],
    [edge,rim+.022,0x191c1f],[edge*1.021,rim+.005,steel],
    [edge*1.023,rim-.019,0x6a6e71],[edge*.97,rim-.033,0x272b30],
    [edge*.808,rim-.046,ink],[edge*.598,rim-.048,0x17181b],
    [edge*.582,rim-.118,0x141619],[edge*.6,rim-.126,0x646267],
    [edge*.62,.229,0x555861],[edge*.626,.206,graphite],[edge*.63,0,ink]
  ]
  if(!hero){
    profile.splice(0,profile.length,
      [-edge,.62,ink],[-edge,.899,rubber],[-.834*edge,.987,0x1d1e20],
      [.81*edge,.987,0x232428],[.962*edge,.949,0x242527],[edge,.867,0x1d1e20],
      [edge,rim+.021,0x17181a],[edge*1.014,rim-.023,0x8c8d8e],
      [edge*.701,rim-.056,0x191b1d],[edge*.626,.174,0x141519],[edge*.63,0,ink])
  }
  for(let i=0;i<steps;i++){
    const f=TAU/steps,a=i*f,b=a+f
    for(let k=1;k<profile.length;k++){
      const [x,l,color]=profile[k-1], [xx,ll]=profile[k]
      const radial=point(0,1/r,(a+b)*.5)
      const normal=unit(add([l-ll,0,0],scale(radial,(xx-x)/r)))
      const body=k<=11?tire:geo
      const local=angle=>[normal[0],Math.sin(angle)*Math.hypot(normal[1],normal[2]),Math.cos(angle)*Math.hypot(normal[1],normal[2])]
      const verts=[point(x,l,a),point(x,l,b),point(xx,ll,b),point(xx,ll,a)]
      if(ll===0)verts.pop()
      body.face(color,verts,normal,null,hero?[local(a),local(b),local(b),local(a)]:null)
    }
    if(!hero){
      for(const s of both){
        tire.face(0x2d2e31,[point(0,1.002,a),point(edge*s*.82,1.002,a+f*.23),
          point(edge*s*.82,1.002,a+f*.87),point(0,1.002,a+f*.64)],point(0,1,a))
      }
      continue
    }
    if(stock===1){
      for(const d of [-.61,-.266,.266,.61]){
        tire.face(0x0c0d0e,[point(edge*(d-.032),.994,a),point(edge*(d+.032),.994,a),point(edge*(d+.032),.994,b),point(edge*(d-.032),.994,b)],point(0,1,a))
      }
    }else for(const s of both){
      const offset=s===1?0:f*.45
      const radial=point(0,1/r,a+offset)
      for(let j=0;j<2;j++){
        const d=(j===0?.025:.525)*edge*s,e=(j===0?.475:.833)*edge*s
        const base=a+offset+j*f*.3
        const height=stock===2?1.044:1.008
        const block=[point(d,height,base),point(e,height,base+f*.23),
          point(e,height,base+f*.98),point(d,height,base+f*.72)]
        tire.face(0x323336,block,radial)
        tire.face(0x16171a,[block[0],block[1],point(e,.983,base+f*.23),point(d,.983,base)],point(0,1,a-1.57))
        if(j===1)tire.face(0x2a2a2c,[block[1],block[2],point(edge*.99*s,stock===2?.829:.929,base+f*.96),point(edge*.99*s,stock===2?.829:.929,base+f*.273)],[s,0,0])
      }
    }
    if(i%2===0){
      const center=point(edge*.62,rim-.179,a)
      geo.tube(ink,center,add(center,[.003,0,0]),.009,5,.008,false)
      geo.face(0x16191c,Array.from({length:6},(_,j)=>add(center,[.003,.009*Math.sin(j*TAU/6),.009*Math.cos(j*TAU/6)])),X)
    }
    if(i%3===0)geo.tube(steel,point(edge*.975,rim-.044,a),point(edge*1.036,rim-.044,a),.009,6)
    if(style===3){
      geo.face(0xba8e4a,[point(edge*1.045,rim-.051,a),point(edge*1.045,rim+.04,a),point(edge*1.045,rim+.04,b),point(edge*1.045,rim-.051,b)],X)
      if(i%2===0)geo.tube(0x1b1b1e,point(edge*1.045,rim,a),point(edge*1.087,rim,a),.011,6)
    }
  }
  for(let i=0;i<spokes;i++){
    const a=i*TAU/spokes,q=edge*.96,offset=style===1?.181:type===1?.09:.116
    if(style===2){
      geo.face(0x9ca5b0,[point(q,.139,a-.177),point(q,rim-.023,a+.138),point(q,rim-.026,a+.381),point(q,.134,a+.103)],X)
      geo.face(0x32353a,[point(q,.142,a+.107),point(q,rim-.026,a+.381),point(q-.032,rim-.036,a+.433),point(q-.021,.154,a+.187)],X)
      continue
    }
    for(const s of both){
      const inner=point(q-.031,.133,a+s*.043)
      const bridge=point(q-.014,.311,a+s*offset*.73)
      const tip=point(q,rim-.033,a+s*(offset+.108))
      const outside=point(q,rim-.025,a+s*(offset+.186))
      const outsideBridge=point(q-.008,.302,a+s*(offset+.123))
      const inside=point(q-.033,.122,a+s*.347)
      const p=[inner,bridge,tip,outside,outsideBridge,inside]
      geo.face(style===1?0xb9955f:style===3?0x292c2e:[0x4d5157,0x5e543e,0x333943,0x171a20,0xc0beb9,0x414536][type],[inner,bridge,outsideBridge,inside],X)
      geo.face(style===1?0xd4a164:style===3?0x28272a:[0x3e434a,0x897146,0x1e222b,0x585860,0xf2eee6,0x373a31][type],[bridge,tip,outside,outsideBridge],X)
      geo.face(0x8e9296,[outside,outsideBridge,add(outsideBridge,[.003,0,.005]),add(outside,[.003,0,.005])],X)
      if(hero)join(geo,0x1b1e22,p,p.map(v=>add(v,[-.041,0,0])),[0,0,0])
    }
    if(hero){
      geo.tube(0x171718,point(q-.036,.137,a),point(q-.012,.137,a),.021,10)
      geo.tube(nickel,point(q-.012,.137,a),point(q-.002,.137,a),.012,6)
    }
  }
  geo.tube(0x2c3034,[edge*.65,0,0],[edge-.021,0,0],r*.165,16)
  geo.tube(steel,[edge-.021,0,0],[edge-.01,0,0],r*.094,16,r*.081)
  geo.tube(ink,[edge-.01,0,0],[edge-.008,0,0],r*.071,16)
  geo.tube(ink,[-edge,0,0],[-edge*.98,0,0],r*.83,12)
  const wheel=new THREE.Group()
  geo.build(wheel,hero?alloy(.844,.373,.179):alloy(.34,.79,.51),hero)
  if(hero){
    tire.build(wheel,alloy(.025,.996,.86,1.67),true)
    tireMarkings(wheel,edge,r,rim,type)
  }
  wheelCache.set(key,wheel)
  return wheel
}

function graphics(type,id){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=188
  const g=canvas.getContext('2d')
  g.fillStyle='#0a0d10';g.fillRect(0,0,512,188)
  g.lineWidth=5;g.strokeStyle='#9f9787';g.strokeRect(8,8,496,172)
  g.textAlign='center';g.fillStyle='#df9d60'
  g.font='bold 27px Arial';g.fillText('S A L T    V A L L E Y',256,37)
  g.fillStyle='#ddd7c8';g.font='bold 128px Arial'
  g.fillText(extraCars[id-8]?.en||['THUNDER','RHINO','VIPER','SPECTRE','LYNX','BASTION'][type],256,155,425)
  for(const x of [36,476]){g.beginPath();g.arc(x,29,7,0,TAU);g.fill()}
  const map=new THREE.CanvasTexture(canvas)
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4
  return new THREE.MeshStandardMaterial({map,roughness:.65,color:0xbeb9b6})
}

export function createCar(id,color,hero=true,kit={}){
  kit=kit||{}
  const type=baseModel(id)
  color=kit.color||color||extraCars[id-8]?.color||0x303743
  if(type===6||type===7)return createBike(type,color,hero,{
    batch,armor,skin,strip,alloy,machineFinish,flareTexture,makeAttachment,plating,id,kit
  })
  const root=new THREE.Group(), shell=new THREE.Group(), turret=new THREE.Group()
  root.add(shell);shell.add(turret)
  const truck=type===1,race=type===2,muscle=type===0,classic=type===3,rally=type===4,heavy=type===5
  const choose=(...values)=>values[type]
  const paint=batch(hero),metal=batch(hero),chrome=batch(hero),glass=batch(hero),decal=batch(hero),head=batch(hero),tail=batch(hero),amber=batch(hero)
  const coal=0x0c1015,voidBlack=0x05070a,gasket=0x151618,gunMetal=0x34383d,chromeDark=0x5d6164
  const accent=choose(0xfa591a,0xd19339,0xb52c1d,0xbc842e,0xd20c19,0xa35f2c)
  const r=choose(.42,.537,.392,.375,.399,.543),wx=choose(.937,.97,.952,.867,.888,.966),wz=choose(1.472,1.485,1.448,1.32,1.305,1.53)
  const h=choose(1.005,1.235,.911,.911,1.033,1.291),sill=choose(.271,.47,.205,.207,.279,.518),end=choose(2.407,2.4,2.384,2.24,2.077,2.372)
  const roof=choose(1.397,1.804,1.219,1.303,1.576,1.976),gunY=roof+.257+(kit.mount===2?.132:kit.mount===1?-.077:0),gunZ=choose(.148,-.343,.148,.165,.425,-.128)
  const wind=choose(-.87,-1.152,-1.333,-.907,-1.041,-1.072),back=choose(1.398,.342,1.446,1.608,1.84,2.218)
  const rf=choose(-.255,-.751,-.422,-.362,-.398,-.845),rr=choose(.565,.177,.454,.526,1.337,2.098),rw=choose(.696,.778,.654,.627,.761,.872)
  const cd=choose(.836,.889,.813,.818,.858,.955)
  const six=id===15||id===18
  const wheels=[],wheelModel=makeWheel(r,choose(.426,.474,.408,.366,.377,.464),type,hero,kit)
  const ride=(kit.height===2?.133:kit.height===1?-.056:0)+(six?.091:id===12||id===9?.082:0)
  for(const s of both)for(const e of (six?[-1,.517,1.248]:both)){
    const holder=new THREE.Group()
    holder.position.set(s*(six&&e>0?1.143:wx),r,wz*e);root.add(holder)
    const wheel=wheelModel.clone()
    holder.add(wheel)
    wheel.scale.x=s
    wheels.push({holder,wheel,e,s})
    if(hero){
      const brake=batch()
      armor(brake,truck||heavy?0xa67026:0x9d2216,[
        [.04,s*.139,.058,.031,.147,.009],[.105,s*.139,.061,.041,.19,.015],[.164,s*.139,.063,.029,.127,.009]
      ])
      brake.build(holder,alloy(.36,.622),false)
    }
  }
  metal.box(voidBlack,0,sill+.11,0,1.512,.209,2*end-.27)
  for(const e of both){
    metal.tube(gasket,[-wx,r,e*wz],[wx,r,e*wz],.101)
    if(truck||heavy)metal.tube(steel,[-.17,r,e*wz],[.17,r,e*wz],.168,10)
  }
  let front=choose(0,0,0,.756,.791,.986),rear=choose(0,0,0,.733,.883,1.067)
  const exY=sill+choose(.067,.041,.087,.024,.048,-.015),exX=choose(.741,.771,.535,.604,.649,.718)
  if(type>=3){
    specialist({type,color,hero,classic,rally,heavy,paint,metal,chrome,glass,decal,head,tail,amber,shell,
      r,wx,wz,h,sill,end,roof,gunZ,wind,back,rf,rr,rw,cd,wheelModel,front,rear,exY,exX,accent})
  }else{
  // Body sections carry a continuous belt line over the four wheel wells.
  const gap=r+.061
  const archLift=z=>Math.pow(Math.max(0,1-((Math.abs(z)-wz)/.768)**2),2)
  const width=z=>choose(1.015,1.039,1.028)+archLift(z)*choose(.071,.061,.094)-
    Math.pow(Math.max(0,(Math.abs(z)-1.96)/.46),2)*choose(.094,.069,.159)
  const top=z=>h-Math.pow(Math.max(0,-z-1.11),1.57)*choose(.085,.04,.162)
    -Math.pow(Math.max(0,z-1.79),1.29)*choose(.034,.009,.039)
  const belt=z=>top(z)+archLift(z)*choose(.095,.106,.157)
  const around=z=>{
    const d=Math.abs(z)-wz
    return Math.abs(d)<gap?r+Math.sqrt(Math.max(0,gap*gap-d*d)):sill
  }
  const cuts=[-end,-end+.052,-end+.146]
  const nArch=hero?24:11
  for(const zc of [-wz,wz]){
    cuts.push(zc-gap-.042,zc-gap-.012)
    for(let i=0;i<=nArch;i++)cuts.push(zc-Math.cos(i*Math.PI/nArch)*gap*.99999)
    cuts.push(zc+gap+.012,zc+gap+.042)
    if(zc<0)cuts.push(-.753,-.599,-.292,0,.291,.69)
  }
  cuts.push(end-.142,end-.04,end)
  cuts.sort((a,b)=>a-b)
  const lane=choose(.117,.55,.084), stripeW=choose(.061,.041,.029)
  const lineColor=choose(0xff5c19,0x1e2224,0x181a1b)
  const deckPoint=(s,z,k)=>{
    const x=width(z),u=top(z),y=belt(z)
    const ridge=choose(.672,.678,.568)
    const row=[[x-.074,y-.026],[x-.134,y+.002],[ridge+.065,u+.019],[ridge,u+.015],
      [ridge-.035,u+.008],[lane+stripeW,u+.021],[lane,u+.022],[0,u+.023]]
    return [s*row[k][0],row[k][1],z]
  }
  const stripePanel=(rows,s)=>{
    const count=rows[0].length
    for(let j=0;j<count-1;j++){
      const line=j===count-3
      skin(line?metal:paint,line?lineColor:color,rows.map(row=>[row[j],row[j+1]]),[s*.04,1,0])
    }
  }
  for(const s of both){
    const norm=[s,0,0]
    const rows=cuts.map(z=>{
      const x=width(z),y=belt(z),b=around(z)
      const shoulder=Math.max(b+.012,y-.133)
      return [
        [s*(x-.059),b,z],[s*(x-.039),b+(shoulder-b)*.19,z],
        [s*(x-.014),b+(shoulder-b)*.68,z],[s*x,shoulder,z],
        [s*(x-.007),shoulder+.025,z],[s*(x-.021),y-.061,z],
        deckPoint(s,z,0),deckPoint(s,z,1)
      ]
    })
    skin(paint,color,rows.slice().map(v=>v.slice(0,4)),norm)
    skin(paint,color,rows.slice().map(v=>v.slice(3)),[s,1,0])
    stripePanel(cuts.map(z=>[1,2,3,4,5,6,7].map(k=>deckPoint(s,z,k))),s)
    // Reinforced composite wheel-arch extensions follow the metal flanks.
    for(const e of both){
      const points=[[sill,-1,0]]
      for(let j=0;j<=nArch;j++)points.push([r,-Math.cos(j*Math.PI/nArch),Math.sin(j*Math.PI/nArch)])
      points.push([sill,1,0])
      const row=(base,a,b,extra,x)=>[s*x,base+b*(gap+extra),e*wz+a*(gap+extra)]
      const rims=points.map(([base,a,b])=>{
        const z=e*wz+a*gap,x=width(z)
        const peak=choose(1.176,1.229,1.192)-.047*(1-b)
        return [row(base,a,b,-.012,.681),row(base,a,b,-.012,peak-.019),
          row(base,a,b,.002,peak),row(base,a,b,.041,peak+.002),
          row(base,a,b,.064,peak-.019),row(base,a,b,.084,x-.025)]
      })
      for(let i=1;i<rims.length;i++){
        const a=rims[i-1],b=rims[i],v=[0,r-a[1][1],e*wz-a[1][2]]
        metal.face(voidBlack,[a[0],a[1],b[1],b[0]],v)
        metal.face(gasket,[a[1],a[2],b[2],b[1]],norm)
        if(hero&&(i%4===2||i===1)){
          const p=mix(a[2],a[3],.605)
          metal.tube(ink,p,add(p,[s*.007,0,0]),.017,8)
          chrome.tube(steel,add(p,[s*.007,0,0]),add(p,[s*.012,0,0]),.011,6)
        }
      }
      skin(metal,race?0x1b1b1d:0x292c30,rims.map(row=>row.slice(2)),norm)
      strip(metal,0x11151a,rims.map(row=>row[3]),.005,4)
      if(truck)metal.box(0x171719,s*1.017,.371,e*wz+gap+.028,.347,.392,.041)
    }
    const zl=wz-gap-.012
    armor(metal,0x202327,[
      [-zl,s*1.04,sill+.085,.14,.212,.029],[-zl+.164,s*1.049,sill+.045,.18,.148,.019],
      [zl-.286,s*1.051,sill+.044,.174,.144,.018],[zl,s*1.063,sill+.106,.167,.244,.034]
    ])
    const rail=[[-zl,s*1.121,sill+.087],[-zl+.221,s*1.142,sill+.032],[zl-.247,s*1.142,sill+.031],[zl,s*1.149,sill+.099]]
    strip(metal,accent,rail.map(([z,x,y])=>[x,y,z]),.009)
    if(truck){
      chrome.tube(steel,[s*1.136,sill-.022,-.81],[s*1.136,sill-.022,.81],.064,12)
      metal.box(ink,s*1.079,sill-.036,0,.279,.073,1.386)
    }
    if(hero){
      for(let j=0;j<7;j++){
        const z=(j-3)*.214
        chrome.tube(steel,[s*1.12,sill+.088,z],[s*1.146,sill+.088,z],.011,6)
      }
    }
    const doorEnd=truck?.056:.674
    const seam=(z,y)=>[s*(width(z)-.011),y,z]
    const seamPoints=[
      [s*.986,h-.077,-.798],seam(-.805,h-.193),[s*.979,sill+.181,-.755],
      [s*.969,sill+.144,-.632],[s*.968,sill+.133,doorEnd-.08],seam(doorEnd,sill+.25),
      seam(doorEnd,h-.177),[s*.984,h-.081,doorEnd]
    ]
    strip(metal,voidBlack,seamPoints,.009)
    const hx=s*1.012,hz=doorEnd-.14
    metal.tube(coal,[hx,h-.183,hz-.103],[hx,h-.183,hz+.099],.023,8)
    chrome.tube(chromeDark,[hx+s*.014,h-.176,hz-.079],[hx+s*.014,h-.176,hz+.084],.014,8)
    if(hero){
      // Recessed lock, door swage and metal sill fasteners.
      chrome.tube(steel,[hx,h-.231,hz+.041],[hx+s*.011,h-.231,hz+.041],.012,8)
      const crease=[]
      for(let j=0;j<=12;j++){
        const z=-.778+j*.125
        crease.push([s*(width(z)-.016),sill+.219+.059*(z+.77),z])
      }
      strip(metal,0x15181c,crease,.006,5)
      strip(chrome,0x44484c,crease.map(v=>add(v,[0,.009,0])),.003,5)
      for(let j=0;j<3;j++){
        const z=.31+j*.061
        metal.tube(j===0?accent:0x626568,[s*1.013,sill+.143,z],[s*1.016,sill+.209,z+.038],.013,5)
      }
    }
    // Extractor slots above the sills.
    const inset=race?.724:-.661
    for(let j=0;j<3;j++){
      const z=inset+j*.061
      const a=[s*.997,sill+.265,z-.083],b=[s*1.013,h-.236,z+.031]
      metal.tube(0x0b0c0e,a,b,.025,5,.021)
      chrome.tube(0x4d5358,add(a,[s*.008,0,-.021]),add(b,[s*.008,0,-.021]),.006,5)
    }
    const mx=truck?1.158:1.101,my=h+(truck?.171:.077),mz=truck?-.829:-.621
    metal.tube(ink,[s*.831,h+.022,mz-.039],[s*(mx-.031),my-.012,mz+.017],.041,8,.028)
    armor(metal,0x1e2125,[[mz-.063,s*mx,my,.112,.053,.019],[mz+.008,s*mx,my,.199,.095,.03],[mz+.07,s*mx,my,.197,.09,.028]])
    armor(chrome,0x889199,[[mz+.07,s*mx,my,.177,.081,.021],[mz+.079,s*mx,my,.176,.079,.019]])
    amber.box(orange,s*(mx+.095),my-.011,mz+.023,.011,.009,.055)
  }

  // Swept laminated glazing and a crowned roof. Two different pillars frame
  // the fastback glass, the pickup uses an upright armored cab instead.
  for(const s of both){
    const norm=[s,0,0]
    const a=[s*cd,h+.023,wind],b=[s*cd,h+.023,back],c=[s*rw,roof,rr],d=[s*rw,roof,rf]
    const q=mix(a,b,truck?.865:race?.714:.799),v=mix(d,c,.897)
    const wNormals=[[s,.29,-.091],[s,.491,-.075],[s,.49,.108],[s,.321,.095]].map(unit)
    glass.face([0x090f17,0x2a3944,0x283845,0x101822],[a,d,v,q],norm,null,wNormals)
    paint.face(color,[q,v,c,b],norm)
    const postA=mix(a,q,truck?.931:.698),postB=mix(d,v,truck?.931:.787)
    metal.tube(gasket,postA,postB,truck?.029:.037,6)
    if(hero)chrome.tube(0x4d535b,add(postA,[s*.026,0,-.016]),add(postB,[s*.031,0,-.017]),.008,5)
    metal.tube(0x23262a,a,b,.026,8)
    paint.tube(color,a,d,truck?.053:.043,10,.051)
    paint.tube(color,b,c,.073,10,.064)
    paint.tube(color,d,c,.041,10)
    metal.tube(0x141619,q,v,.017,6)
    const roofRows=[]
    for(let i=0;i<=6;i++){
      const f=i/6,z=rf+(rr-rf)*f,y=roof+.025*Math.sin(Math.PI*f)
      roofRows.push([[s*rw,roof,z],[s*(rw-.099),y+.031,z],[s*(lane+stripeW),y+.038,z],
        [s*lane,y+.039,z],[0,y+.04,z]])
    }
    stripePanel(roofRows,s)
  }
  for(const e of both){
    const z=e===1?back:wind,zu=e===1?rr:rf
    const glassRows=[]
    for(let i=0;i<=12;i++){
      const f=i/6-1,crown=1-f*f
      glassRows.push([[cd*f,h+.017,z+e*crown*.063],[f*(rw+cd)*.5,(roof+h)*.5+crown*.035,(z+zu)*.5+e*crown*.041],[rw*f,roof+crown*.032,zu]])
    }
    skin(glass,0x192833,glassRows,[0,.64,e])
    strip(metal,ink,glassRows.map(row=>row[0]),.019)
    strip(paint,color,glassRows.map(row=>row[2]),.023)
    if(e>0&&!truck){
      const count=race?5:7
      for(let j=1;j<=count;j++){
        const f=j/(count+1)
        const points=glassRows.map(row=>add(mix(row[0],row[2],f),[0,.045,.039]))
        skin(metal,0x17191c,points.map(p=>[add(p,[0,-.016,.052]),add(p,[0,0,.047]),add(p,[0,.018,-.042])]),[0,1,1])
        strip(metal,0x414447,points.map(v=>add(v,[0,-.012,.052])),.006,4)
      }
      for(const s of both)metal.tube(0x232528,[s*.389,h+.067,back+.081],[s*.323,roof+.047,rr+.063],.012,6)
      if(hero){
        // Thin heated glass traces underneath the louvers.
        for(let i=1;i<=9;i++){
          const f=i/10
          const line=glassRows.map(row=>add(mix(row[0],row[2],f),[0,.011,.007]))
          strip(metal,0x382a23,line,.002,3)
        }
      }
    }
    if(e<0&&hero){
      for(const s of both) metal.tube(ink,[.379*s-.302,h+.067,wind-.025],[.379*s+.247,h+.088,wind+.053],.012,5)
    }
  }

  // Scalloped hood, twin intakes and brake cooling slits.
  front=top(-end)-choose(.14,.164,.099)
  rear=top(end)-choose(.141,.164,.119)
  const nose=-end
  const bolt=(x,y,z,sign,rad=.012)=>{
    if(!hero)return
    chrome.tube(0x929290,[x,y,z],[x,y,z+sign*.009],rad,6)
    metal.tube(gasket,[x,y,z+sign*.009],[x,y,z+sign*.01],rad*.48,5)
  }
  for(const s of both){
    const ventRows=[]
    const start=choose(-2.039,-1.978,-2.066),stop=choose(-1.102,-1.273,-1.422)
    const vx=choose(.394,.294,.468)
    for(let i=0;i<=7;i++){
      const f=i/7,z=start+(stop-start)*f,y=top(z)
      const outer=vx+choose(.196,.194,.155)-f*.048,inner=vx-.127+f*.023
      const rise=Math.sin(f*Math.PI)*choose(.067,.042,.022)
      ventRows.push([[s*(inner-.06),y+.015,z],[s*inner,y+rise+.031,z],[s*outer,y+rise+.017,z],[s*(outer+.061),y+.016,z]])
    }
    skin(paint,color,ventRows.map(row=>row.slice(0,2)),Y)
    skin(paint,color,ventRows.map(row=>row.slice(2)),Y)
    skin(metal,0x0d1013,ventRows.map(row=>row.slice(1,3)),Y)
    for(let j=1;j<7;j++){
      const a=ventRows[j][1],b=ventRows[j][2],c=ventRows[j+1][2],d=ventRows[j+1][1]
      const v=[0,.017,.007]
      metal.face(0x303339,[add(a,v),add(b,v),mix(b,c,.624),mix(a,d,.624)],Y)
      if(hero)chrome.tube(0x55575a,add(a,v),add(b,v),.006,5)
    }
    for(const j of [0,7])paint.tube(color,ventRows[j][1],ventRows[j][2],.011,5)
    if(hero){
      const lock=[s*.675,top(-2.026)+.021,-2.026]
      metal.tube(ink,lock,add(lock,[0,.012,0]),.038,10)
      chrome.tube(steel,add(lock,[0,.012,0]),add(lock,[0,.022,0]),.029,12)
      chrome.tube(nickel,add(lock,[-.021,.027,0]),add(lock,[.021,.027,0]),.006,5)
    }
  }
  // Close the body around the slanted nose and rear lighting housings.
  for(const e of both){
    const z=e*end,upper=top(z),w=width(z)
    const panel=[[-w+.059,sill,z],[w-.059,sill,z],[w,upper-.133,z],[w-.021,upper-.061,z],[w-.074,upper-.026,z],[w-.134,upper+.002,z],[0,upper+.023,z],
      [-w+.134,upper+.002,z],[-w+.074,upper-.026,z],[-w+.021,upper-.061,z],[-w,upper-.133,z]]
    paint.face(color,panel,[0,0,e])
    for(const s of both){
      const x=width(e*2.174),u=belt(e*2.174)
      metal.box(0x101010,s*x,u-.161,e*2.174,.014,.032,.136)
      amber.box(orange,s*(x+.007),u-.161,e*2.174,.008,.016,.112)
    }
  }
  armor(metal,0x111418,[[nose+.044,0,front,1.854,truck?.351:.231,.075],[nose-.041,0,front,1.883,truck?.31:.217,.058],[nose-.073,0,front,1.813,truck?.285:.186,.051]])
  armor(metal,voidBlack,[[nose-.072,0,front,1.786,truck?.267:.169,.05],[nose-.082,0,front,1.773,truck?.249:.156,.047]])
  const grilleRows=truck?8:5
  for(let i=0;i<grilleRows;i++){
    metal.box(i%2?0x2d3034:0x242729,0,front+(i-(grilleRows-1)/2)*.027,nose-.085,.786,.009,.014)
  }
  for(let i=-6;i<=6;i++)metal.box(0x202327,i*.057,front,nose-.09,.009,truck?.251:.125,.016)
  if(truck)for(let i=-3;i<=3;i++)chrome.box(0x494e51,i*.112,front,nose-.098,.041,.245,.031)
  for(const s of both){
    if(muscle){
      for(const [x,rad] of [[.511,.071],[.701,.081]]){
        chrome.tube(0x67696b,[s*x,front,nose-.072],[s*x,front,nose-.096],rad+.01,16)
        glass.tube(0x273440,[s*x,front,nose-.096],[s*x,front,nose-.104],rad+.004,16)
        head.tube(white,[s*x,front,nose-.104],[s*x,front,nose-.108],rad,20)
        metal.tube(0x18202b,[s*x,front,nose-.108],[s*x,front,nose-.112],rad-.018,20)
        chrome.tube(steel,[s*x,front,nose-.112],[s*x,front,nose-.115],rad-.034,16)
        head.tube(white,[s*x,front,nose-.115],[s*x,front,nose-.119],rad-.047,16,rad-.05)
      }
      strip(head,white,[[s*.391,front+.069,nose-.113],[s*.793,front+.082,nose-.114],[s*.853,front+.048,nose-.106]],.009,6)
      amber.tube(orange,[s*.842,front+.019,nose-.105],[s*.838,front-.044,nose-.107],.012,5)
    }else if(truck){
      armor(chrome,0x46494a,[[nose-.066,s*.64,front,.426,.246,.053],[nose-.099,s*.64,front,.403,.223,.03]])
      armor(metal,0x181b1f,[[nose-.099,s*.64,front,.376,.204,.023],[nose-.109,s*.64,front,.365,.198,.022]])
      for(let j=0;j<4;j++)for(const d of both){
        head.box(white,s*(.528+j*.075),front+d*.034,nose-.116,.051,.041,.017)
      }
      strip(head,white,[[s*.466,front+.083,nose-.119],[s*.819,front+.083,nose-.119],[s*.824,front-.081,nose-.119],[s*.456,front-.081,nose-.119]],.01,6)
    }else{
      for(const d of [0,.063]){
        strip(head,white,[[s*.342,front-.057+d,nose-.099],[s*.731,front-.012+d,nose-.102],[s*.858,front+.031+d,nose-.094]],.016,6)
      }
      for(let j=0;j<4;j++)chrome.tube(steel,[s*(.441+j*.068),front-.014,nose-.095],[s*(.441+j*.068),front+.023,nose-.096],.013)
    }
    strip(paint,color,[[s*.394,front+.106,nose-.087],[s*.883,front+.124,nose-.059],[s*.979,front+.072,nose+.094]],.021,8)
  }
  // A segmented armored valance frames the intake and protects the splitter.
  const bumper=sill+(front-sill)*.389
  armor(metal,0x15181c,[[nose+.143,0,bumper,2.104,.356,.088],[nose-.066,0,bumper,1.986,.33,.083],[nose-.131,0,bumper,1.818,.244,.065]])
  armor(metal,voidBlack,[[nose-.123,0,bumper,1.002,.199,.063],[nose-.138,0,bumper,.956,.182,.047]])
  for(let i=-2;i<=2;i++)metal.box(0x282b2e,0,bumper+i*.029,nose-.14,.799,.009,.008)
  armor(metal,0x24272b,[[nose+.131,0,sill+.006,2.225,.074,.021],[nose-.164,0,sill+.017,1.939,.067,.022],[nose-.21,0,sill+.017,1.584,.033,.011]])
  for(const s of both){
    armor(metal,0x06080b,[[nose-.103,s*.692,bumper,.387,.223,.073],[nose-.143,s*.688,bumper,.339,.178,.043]])
    for(let i=-1;i<=1;i++)metal.box(0x30343a,s*.697,bumper+i*.042,nose-.148,.286,.019,.02)
    head.tube(white,[s*.573,bumper-.069,nose-.153],[s*.783,bumper-.069,nose-.154],.009,5)
    const barR=truck?.057:.032
    if(!race){
      strip(metal,0x303439,[[s*.477,sill+.027,nose-.146],[s*.448,bumper,nose-.177],[s*.388,front+.051,nose-.164],[s*.384,front+.135,nose-.039]],barR,10)
      chrome.tube(chromeDark,[s*.463,bumper-.036,nose-.182],[s*.41,front-.021,nose-.175],barR*.58,8)
    }
    strip(metal,accent,[[s*.416,sill+.041,nose-.19],[s*.834,sill+.048,nose-.181],[s*1.024,sill+.041,nose-.06]],.008,5)
    bolt(s*.864,bumper,nose-.133,-1)
  }
  if(truck){
    metal.tube(graphite,[-.401,front+.061,nose-.153],[.401,front+.061,nose-.153],.047,12)
    chrome.tube(steel,[-.376,bumper+.026,nose-.161],[.376,bumper+.026,nose-.161],.039,12)
    for(let j=-3;j<=3;j++)amber.box(orange,.053*j,front+.131,nose-.098,.021,.022,.021)
  }

  // Rear fascia: a recessed smoked optic, separate brake lamps, thick valance
  // and a real lower diffuser. Tubes are hollow with heat-blued exterior lips.
  const rz=end+.11,ry=rear-.011
  armor(metal,0x15181b,[[end-.074,0,rear,2.033,.257,.069],[end+.046,0,rear,1.976,.247,.067],[end+.084,0,rear,1.906,.224,.056]])
  armor(metal,0x08090c,[[end+.083,0,rear,1.903,.211,.052],[end+.099,0,rear,1.873,.204,.053]])
  if(muscle){
    armor(metal,0x601010,[[end+.097,0,rear+.047,1.806,.05,.021],[rz,0,rear+.047,1.814,.042,.019]])
    tail.box(white,0,rear+.047,rz+.005,1.774,.023,.009)
    for(const s of both){
      const corners=[[s*.124,rear-.025,rz],[s*.451,rear-.025,rz],[s*.518,rear-.061,rz],[s*.824,rear-.061,rz],[s*.893,rear+.041,rz]]
      strip(tail,white,corners,.011,7)
      for(let j=0;j<3;j++){
        const x=s*(.503+j*.117)
        const a=[x,ry+.031,rz+.009],b=[x+s*.061,ry-.041,rz+.011]
        metal.tube(0x8e1215,a,b,.027,7)
        tail.tube(white,add(a,[0,0,.014]),add(b,[0,0,.014]),.022,7)
      }
      for(let j=0;j<6;j++)metal.box(0x35373a,s*(.161+j*.041),ry+.016,rz,.018,.028,.018)
    }
  }else if(truck){
    for(const s of both){
      const x=s*.743
      armor(metal,0x0b0c0e,[[end+.078,x,rear-.062,.344,.41,.035],[rz+.02,x,rear-.062,.317,.396,.036]])
      for(const d of [.009,.041]){
        strip(tail,white,[[x-s*(.121-d),rear+.06-d,rz+.044],[x+s*(.113-d),rear+.06-d,rz+.044],[x+s*(.113-d),rear-.201+d,rz+.044],[x-s*(.11-d),rear-.201+d,rz+.044]],.0125,6)
      }
      amber.box(orange,x,rear-.079,rz+.033,.15,.022,.017)
      metal.box(steel,s*.292,rear+.012,rz,.367,.037,.016)
    }
  }else{
    for(const s of both){
      for(let j=0;j<2;j++){
        const y=rear+.057-j*.061
        const line=[[s*.082,y-.059,rz],[s*.283,y-.024,rz],[s*.774,y+.007,rz],[s*.904,y+.027,rz]]
        strip(tail,white,line,.0145,8)
      }
      tail.tube(white,[s*.812,ry-.034,rz],[s*.913,ry+.085,rz],.012,6)
    }
  }
  // The split shield emblem is made from brushed alloy.
  for(const s of both){
    chrome.face(nickel,[[0,rear+.022,rz+.034],[s*.079,rear+.009,rz+.035],[0,rear-.049,rz+.034]],Z)
    metal.face(ink,[[s*.006,rear+.009,rz+.036],[s*.047,rear+.003,rz+.036],[s*.006,rear-.024,rz+.036]],Z)
  }
  const py=rear-.23,pz=end+.098
  armor(metal,0x202327,[[end-.032,0,py,1.973,.214,.062],[end+.041,0,py,1.958,.221,.07],[end+.083,0,py,1.737,.21,.066]])
  armor(metal,0x080b0f,[[end+.07,0,py,.638,.217,.037],[pz,0,py,.58,.196,.03]])
  if(hero){
    const z=pz+.008
    decal.face(white,[[-.223,py-.079,z],[.223,py-.079,z],[.223,py+.079,z],[-.223,py+.079,z]],Z,[[0,0],[1,0],[1,1],[0,1]])
  }
  for(const s of both){
    bolt(s*.252,py,pz,1)
    armor(metal,0x090c10,[[pz-.038,s*.561,py,.47,.128,.021],[pz+.003,s*.571,py,.471,.106,.017]])
    const span=truck?.159:.211
    for(let j=-1;j<=1;j++){
      metal.box(0x323539,s*.566,py+.03*j,pz+.007,span*2,.011,.014)
    }
    if(hero)for(let j=-4;j<=4;j++){
      const x=s*(.565+j*span*.209)
      metal.tube(gasket,[x-.02,py-.049,pz+.009],[x+.02,py+.049,pz+.009],.006,4)
    }
    tail.tube(white,[s*.747,py-.036,pz+.017],[s*.871,py-.036,pz+.016],.008,6)
  }
  armor(metal,0x16181d,[[end-.161,0,exY,2.058,.294,.084],[end+.044,0,exY,2.033,.274,.079],[end+.121,0,exY+.015,1.968,.257,.059]])
  armor(metal,0x0b0d0f,[[end+.121,0,exY+.018,.991,.15,.023],[end+.156,0,exY+.012,.861,.136,.021]])
  for(const s of both){
    for(const j of [0,1,2]){
      const x=s*(.078+.138*j), y=exY-.034
      armor(metal,j===2?0x41454e:0x272b2f,[[end-.284,x,y-.009,.048,.128,.012],[end+.148,x,y,.041,.182,.011],[end+.224,x,y+.002,.021,.126,.008]])
      metal.tube(j===2?accent:graphite,[x,y-.068,end+.213],[x,y+.048,end+.225],.006,5)
    }
    for(const side of (truck?[0]:both)){
      const x=s*(exX+side*.106),radius=truck?.122:.093,seg=hero?24:12
      const pipe=(batch,col,t,u,r,R=r,caps=false)=>batch.tube(col,[x,exY,end+t],[x,exY,end+u],r*radius,seg,R*radius,caps)
      pipe(metal,0x07080b,-.136,.129,1.135,1.113,true)
      // Inward-facing exhaust wall. Its depth and color change at the weld.
      const inner=(a,t,d)=>[x+Math.cos(a)*radius*d,exY+Math.sin(a)*radius*d,end+t]
      for(let j=0;j<seg;j++){
        const a=j*TAU/seg,b=(j+1)*TAU/seg
        metal.face([0x0d0f11,0x0d0f11,0x222226,0x222226],
          [inner(a,.131,.816),inner(b,.131,.816),inner(b,.231,.892),inner(a,.231,.892)],
          [-Math.cos(a),-Math.sin(a),0])
      }
      pipe(chrome,0x7a7874,.122,.151,1.084,1.034)
      pipe(chrome,0x585956,.151,.184,1.034,1.008)
      pipe(chrome,0x544d56,.184,.198,1.008,1.018)
      pipe(chrome,0x424e66,.198,.225,1.018,1.02)
      pipe(chrome,0xa3a5ab,.225,.231,1.02,.891)
      if(hero){
        pipe(metal,0x242122,.129,.133,.691,.689,true)
        pipe(metal,voidBlack,.134,.138,.584,.581,true)
      }
    }
    strip(metal,0x3a3b3d,[[s*.359,exY-.078,end+.117],[s*.845,exY-.081,end+.099],[s*1.026,exY+.048,end-.012]],.019,7)
  }
  if(hero){
    const x=-.431
    chrome.tube(steel,[x,exY+.074,end+.138],[x,exY+.074,end+.222],.033,8)
    strip(metal,0xa02616,[[x-.032,exY+.077,end+.212],[x-.048,exY+.014,end+.224],[x-.028,exY-.044,end+.236],[x+.021,exY-.044,end+.236],[x+.043,exY+.017,end+.224],[x+.025,exY+.076,end+.212]],.014,7)
  }

  if(truck){
    armor(metal,0x15181c,[[.339,0,h+.029,1.763,.109,.039],[2.189,0,h+.032,1.703,.113,.039]])
    for(let i=-9;i<=9;i++)metal.box(0x2d3032,i*.084,h+.094,1.301,.043,.028,1.781)
    for(const s of both){
      metal.tube(gunMetal,[s*.829,h,.471],[s*.788,roof+.124,.455],.057,10)
      metal.tube(gunMetal,[s*.782,roof+.127,.459],[s*.862,h,1.293],.062,10)
      metal.tube(steel,[s*.81,h+.064,.443],[-s*.81,roof+.012,.442],.03,8)
      for(const z of [.482,1.198,2.088]){
        metal.box(ink,s*.898,h+.064,z,.104,.158,.157)
        chrome.tube(steel,[s*.898,h+.142,z],[s*.898,h+.157,z],.024,6)
      }
      metal.tube(0x23252a,[s*.896,h+.113,.464],[s*.896,h+.106,2.133],.041,10)
      for(let j=0;j<7;j++){
        const x=s*(.129+j*.088)
        head.box(white,x,roof+.098,.319,.067,.041,.039)
      }
    }
    metal.tube(steel,[-.799,roof+.125,.453],[.799,roof+.125,.453],.056,10)
    armor(metal,0x202327,[[.347,0,roof+.098,1.409,.114,.019],[.503,0,roof+.099,1.494,.093,.027]])
    // Ribbed central stowage case between the two rocket racks.
    armor(metal,0x48463d,[[.912,0,h+.224,.463,.209,.041],[1.804,0,h+.221,.463,.219,.041]])
    for(let j=0;j<5;j++)metal.box(0x2c2d25,0,h+.339,1.032+j*.156,.442,.029,.041)
    for(const s of both)metal.box(0x17181a,s*.154,h+.216,1.814,.048,.224,.029)
  }else if(muscle){
    // Integrated ducktail swept back at the tips.
    const foil=[]
    for(let i=0;i<=24;i++){
      const u=i/12-1,f=Math.abs(u),x=u*1.056,c=f*f
      const y=h+.016+c*.026,z=end-.052-c*.134
      foil.push([[x*.837,y-.034,z-.223],[x*.951,y+.026,z-.107],[x,y+.068,z+.044],[x,y+.071,z+.076],[x*.991,y+.026,z+.076],[x*.932,y-.024,z-.027]])
    }
    skin(metal,0x24282c,foil.map(v=>v.slice(0,4)),Y)
    skin(metal,0x101215,foil.map(v=>v.slice(3)),Z)
    strip(metal,0x36393e,foil.map(row=>row[3]),.009)
    for(const s of both){
      const index=s>0?24:0
      metal.face(0x25282c,foil[index],[s,0,0])
      armor(metal,0x101319,[[end-.306,s*.658,h+.013,.067,.044,.014],[end-.033,s*.689,h+.038,.074,.081,.017]])
      bolt(s*.69,h+.056,end-.028,1)
    }
    tail.tube(white,[-.242,h+.062,end+.031],[.242,h+.062,end+.031],.007,6)
  }else{
    // Raised twin-element wing on the speedster.
    for(const s of both){
      armor(metal,0x202327,[[1.854,s*.605,h+.024,.081,.104,.019],[1.983,s*.624,h+.103,.058,.238,.017],[2.09,s*.649,h+.172,.043,.224,.015]])
      armor(metal,0x141619,[[1.915,s*1.047,h+.294,.027,.093,.009],[2.225,s*1.059,h+.256,.034,.223,.011],[2.287,s*1.059,h+.281,.032,.144,.011]])
      for(const z of [1.971,2.163])chrome.tube(steel,[s*1.061,h+.279,z],[s*1.086,h+.278,z],.013,5)
    }
    armor(metal,0x1e2025,[[1.926,0,h+.224,2.087,.041,.019],[2.079,0,h+.264,2.127,.059,.02],[2.264,0,h+.308,2.123,.024,.009]])
    armor(metal,0x0e1114,[[2.051,0,h+.167,1.969,.041,.018],[2.248,0,h+.219,1.893,.024,.011]])
    tail.box(white,0,h+.283,2.24,.473,.016,.028)
  }

  // Compact launchers in open steel cradles. A perforated shroud, rear
  // collars, alignment studs and a lead run along each shoulder.
  for(const s of both){
    const py=h+choose(.191,.289,.188),px=s*choose(.914,.504,.938),pz=choose(1.412,1.436,1.434)
    const lights=truck?[-.147,.147]:[0]
    const radius=choose(.127,.131,.117)
    for(const dx of lights){
      const x=px+dx, seg=hero?18:9
      const pipe=(layer,col,a,b,r,R=r,caps=true)=>layer.tube(col,[x,py,pz+a],[x,py,pz+b],r*radius,seg,R*radius,caps)
      const off=(a,d,z)=>[x+Math.cos(a)*radius*d,py+Math.sin(a)*radius*d,pz+z]
      for(const t of [-.283,.304]){
        armor(metal,0x191b1d,[[pz+t-.069,x,py-.109,.163,.161,.033],[pz+t+.069,x,py-.105,.197,.153,.026]])
        pipe(metal,0x414347,t-.049,t+.032,1.087,1.087,false)
        pipe(chrome,0x747678,t-.051,t-.037,1.094,1.097,false)
        if(hero){
          chrome.tube(steel,[x,py+radius,pz+t],[x,py+radius+.018,pz+t],.019,6)
          chrome.tube(steel,[x+s*radius,py,pz+t],[x+s*(radius+.019),py,pz+t],.021,6)
        }
      }
      pipe(metal,0x121619,-.487,.43,.937)
      pipe(metal,gunMetal,-.466,.399,1,1,false)
      pipe(metal,0x131519,-.521,-.442,1.019,1.022,false)
      pipe(chrome,0x55595d,-.539,-.521,.973,1.019,false)
      pipe(metal,0x080a0b,-.539,-.482,.961,.959,true)
      pipe(metal,0x6d6959,-.539,-.606,.682,.605)
      pipe(metal,0x7d3925,-.603,-.649,.61,.498)
      pipe(metal,0x474b4d,-.647,-.734,.499,.189)
      pipe(chrome,0x8c8f92,-.734,-.752,.189,.094)
      pipe(chrome,0x6a6f72,.388,.429,1.026,1.02,false)
      pipe(metal,0x1f2225,.429,.484,1.024,.918)
      pipe(chrome,0x5d6062,.479,.509,.936,.801)
      pipe(metal,voidBlack,.51,.516,.762)
      // A low-key red igniter behind the dark exhaust grille.
      pipe(metal,0x652518,.513,.518,.529)
      pipe(metal,gasket,.518,.521,.31)
      if(hero){
        for(let j=0;j<7;j++){
          const a=j*TAU/7
          metal.tube(gunMetal,off(a,.31,.521),off(a,.782,.52),.007,5)
        }
        for(let j=0;j<7;j++){
          const angle=(s>0?j-1:7-j)*Math.PI/6
          for(let k=0;k<3;k++){
            const start=-.213+.149*k
            const verts=[off(angle-.115,1.01,start),off(angle+.115,1.01,start),off(angle+.115,1.01,start+.107),off(angle-.115,1.01,start+.107)]
            metal.face(0x090b0d,verts,[Math.cos(angle),Math.sin(angle),0])
          }
        }
        for(const y of [.04,.064])metal.tube(0x13171a,[x+s*.094,py+y,pz-.247],[x+s*.094,py+y,pz+.251],.011,6)
      }
      pipe(metal,0xa05922,-.419,-.397,1.013,1.013,false)
    }
    if(hero){
      const x=s*(truck?.777:1.034)
      const tail=[x,py-.062,pz+.364]
      strip(metal,0x13151a,[tail,add(tail,[s*.052,-.026,.018]),add(tail,[s*.064,-.074,.039]),add(tail,[-s*.106,-.174,.037])],.011,6)
    }
  }

  }
  const gun=batch(hero),barrels=batch(hero)
  turret.position.set(0,gunY,gunZ)
  const detail=hero?24:10
  // Low geared turret race, recoil frame and rotating six-barrel cluster.
  metal.tube(0x101316,[0,roof+.021,gunZ],[0,roof+.089,gunZ],.343,detail,.309)
  chrome.tube(0x67696b,[0,roof+.089,gunZ],[0,roof+.116,gunZ],.305,detail,.289)
  gun.tube(0x171a1d,[0,-.153,0],[0,-.097,0],.269,detail,.251)
  if(hero)for(let i=0;i<16;i++){
    const a=TAU*i/16,x=Math.cos(a)*.247,z=Math.sin(a)*.247
    gun.tube(steel,[x,-.116,z],[x,-.088,z],.013,6)
  }
  armor(gun,0x262b30,[[-.399,0,0,.259,.19,.048],[-.26,0,0,.413,.264,.063],[.189,0,.017,.399,.264,.046],[.379,0,.01,.309,.204,.044]])
  armor(gun,0x353a40,[[-.176,0,.143,.218,.038,.016],[.071,0,.159,.217,.048,.02],[.343,0,.121,.156,.051,.017]])
  gun.tube(0x0e1114,[0,.008,.359],[0,.008,.418],.092,16,.077)
  gun.tube(0x72787d,[0,.008,.418],[0,.008,.431],.076,16,.067)
  gun.tube(0x101417,[0,.008,.431],[0,.008,.439],.058,16)
  gun.tube(0x631c17,[0,.008,.439],[0,.008,.443],.031,12)
  for(const s of both){
    const x=s*.252
    gun.tube(0x3e4449,[x,-.021,-.207],[x,-.021,.239],.098,detail)
    for(const z of [-.181,.194])gun.tube(0x161b1f,[x,-.021,z],[x,-.021,z+.033],.108,detail)
    gun.tube(0x101318,[x,-.021,.239],[x,-.021,.265],.076,12)
    gun.tube(0x606465,[x,-.021,.261],[x,-.021,.272],.043,10)
    gun.tube(0x191d21,[x,-.021,.272],[x,-.021,.278],.032,8)
    gun.tube(gunMetal,[x,-.021,-.207],[s*.181,.012,-.41],.035,8)
    if(hero){
      for(let j=0;j<8;j++){
        const a=j*Math.PI/7
        const u=x+s*Math.cos(a)*.098,y=-.021+Math.sin(a)*.098
        gun.tube(0x181b1e,[u,y,-.132],[u,y,.181],.007,5)
      }
      strip(gun,0x16171a,[[x,-.093,.148],[x+s*.042,-.13,.221],[x,-.197,.319],[s*.115,-.192,.359],[s*.108,-.079,.331]],.016,6)
      for(let j=0;j<6;j++){
        const z=-.159+j*.061
        const a=[s*.242,.068,z],b=[s*.298,.117,z]
        gun.tube(0x937244,a,b,.018,8)
        gun.tube(0x7b5636,b,add(b,[s*.019,.017,0]),.017,7,.009)
        gun.tube(0xa0824e,add(a,[-s*.009,-.008,0]),a,.021,7)
      }
    }
    gun.tube(0x11151a,[s*.121,.096,-.194],[s*.121,.112,.286],.031,10)
    gun.tube(0x474e51,[s*.121,.112,.28],[s*.121,.112,.322],.023,8)
  }
  if(hero){
    // Independent sight, armored sensor window and braided barrel feed.
    const side=type%2===0?1:-1
    const x=side*.128,y=.161
    armor(gun,0x1b2024,[[-.279,x,y,.113,.087,.019],[-.221,x,y,.136,.109,.024],[.054,x,y,.117,.088,.021]])
    gun.tube(0x171a1c,[x,y,-.235],[x,y,-.307],.042,12)
    gun.tube(0x808689,[x,y,-.301],[x,y,-.316],.034,12)
    gun.tube(0x2d4d61,[x,y,-.316],[x,y,-.321],.027,12)
    gun.tube(0xa6c8d1,[x-.009,y+.009,-.321],[x-.009,y+.009,-.323],.006,7)
    for(let i=0;i<5;i++){
      gun.tube(0x495056,[x-.044,y+.051,-.184+.041*i],[x+.044,y+.051,-.184+.041*i],.006,5)
    }
    for(const dir of both){
      const points=[]
      for(let j=0;j<=12;j++){
        const f=j/12
        points.push([dir*(.176+.127*Math.sin(Math.PI*f)),.013-.144*Math.sin(Math.PI*f),-.248+.552*f])
      }
      strip(gun,0x111416,points,.021,7)
      for(let j=1;j<12;j+=2)gun.tube(0x605e58,points[j],mix(points[j],points[j+1],.273),.023,7)
    }
  }
  if(hero)for(let j=0;j<9;j++)
    gun.box(0x181d22,0,.189,-.154+.031*j,.145,.022,.018)
  for(const [z,r,d] of [[-.279,.147,.122],[-.54,.12,.064],[-.946,.105,.034],[-1.097,.111,.081]]){
    barrels.tube(gunMetal,[0,0,z],[0,0,z-d],r,detail)
    barrels.tube(0x191e23,[0,0,z-d+.021],[0,0,z-d-.001],r+.004,detail,r+.004,false)
    if(hero)barrels.tube(0x81868b,[0,0,z-d+.009],[0,0,z-d],r+.005,detail,r+.005,false)
  }
  barrels.tube(0x17191b,[0,0,-.362],[0,0,-1.153],.037,10)
  for(let i=0;i<6;i++){
    const a=TAU*i/6,x=Math.cos(a)*.072,y=Math.sin(a)*.072
    barrels.tube(0x44484e,[x,y,-.347],[x,y,-1.253],.028,hero?10:6)
    barrels.tube(0x1a1d20,[x,y,-1.181],[x,y,-1.214],.033,hero?10:6)
    barrels.tube(0x08090a,[x,y,-1.253],[x,y,-1.256],.021,hero?10:6)
  }
  const updateStyle=coachwork({shell,id,type,color,hero,h,sill,end,roof,wz,paint,metal,chrome,head,tail,amber,kit,exX,exY,gunZ},{batch,armor,strip})
  const finish=hero?carPaint(type,color,h,sill,r,wz,gunZ,id):machineFinish()
  const bodyMat=new THREE.MeshPhysicalMaterial({
    metalness:hero?.93:.445,roughness:hero?.471:.376,vertexColors:!hero,
    map:hero?finish.map:null,normalMap:finish.normal,normalScale:new THREE.Vector2(.29,.29),
    aoMap:finish.orm,roughnessMap:finish.orm,metalnessMap:finish.orm,
    clearcoat:heavy?.255:hero?.98:.39,clearcoatRoughness:hero?.231:.156,
      
    clearcoatRoughnessMap:hero?finish.orm:null,clearcoatNormalMap:hero?lacquerRelief():null,
    clearcoatNormalScale:new THREE.Vector2(.143,.143),envMapIntensity:heavy?.914:1.23,
    userData:{paintAtlas:hero,texels:1.04}
  })
  const steelMat=alloy(.63,.613,.251,1.06)
  const brakeMat=new THREE.MeshBasicMaterial({color:new THREE.Color(1.7,.008,.003),toneMapped:false})
  const bodyMesh=paint.build(shell,bodyMat)
  metal.build(shell,steelMat)
  chrome.build(shell,alloy(.915,.295,.116,2.1),hero)
  const glassMat=hero?new THREE.MeshPhysicalMaterial({
    vertexColors:true,metalness:.557,roughness:.127,clearcoat:.768,
    clearcoatRoughness:.117,ior:1.52,specularIntensity:.862,envMapIntensity:1.39
  }):alloy(.48,.155,.026,.64)
  const glassMesh=glass.build(shell,glassMat,hero)
  const applyWear=wearSystem({root,shell,bodyMesh,glassMesh,hero,h,end,sill,roof,ride},{batch,alloy,armor})
  if(hero&&typeof document!=='undefined')decal.build(shell,graphics(type,id),false)
  head.build(shell,glow(0xdce9ff,4.07),false)
  tail.build(shell,brakeMat,false)
  amber.build(shell,glow(0xff7a19,.588),false)
  const parkerized=alloy(.794,.548,.297,2.18)
  gun.build(turret,parkerized)
  const specials=[]
  const rotor=barrels.build(turret,parkerized,hero)
  const blur=flareTexture()
  const halos=[]
  const flare=(parent,x,y,z,size,color,opacity)=>{
    const mat=new THREE.SpriteMaterial({map:blur,color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false})
    const sprite=new THREE.Sprite(mat)
    sprite.position.set(x,y,z);sprite.scale.set(size,size,1)
    parent.add(sprite)
    return sprite
  }
  // Only the forward half-space of each lens emits a halo. Compute this per
  // render camera, including both split-screen views and reflected viewpoints.
  const lensHalo=(sprite,sign)=>{
    const axis=new THREE.Vector3(),eye=new THREE.Vector3(),origin=new THREE.Vector3()
    sprite.userData.intensity=sprite.material.opacity
    sprite.onBeforeRender=(_renderer,_scene,camera)=>{
      axis.setFromMatrixColumn(shell.matrixWorld,2).normalize()
      origin.setFromMatrixPosition(sprite.matrixWorld)
      eye.setFromMatrixPosition(camera.matrixWorld).sub(origin).normalize()
      const incidence=Math.max(0,sign*axis.dot(eye))
      sprite.material.opacity=sprite.userData.intensity*Math.min(1,incidence*1.65)
    }
    return sprite
  }
  for(const s of both){
    const stop=flare(shell,s*choose(.638,.743,.658,.724,.815,.9),rear,end+.153,1.16,0xff1007,.64)
    stop.scale.y=.61
    halos.push(lensHalo(stop,1))
    if(hero){
      const led=lensHalo(flare(shell,s*choose(.646,.646,.646,.716,.646,.741),front,-end-.134,1.092,0xcee0ff,.56),-1)
      led.scale.y=.637
    }
  }
  const flash=flare(turret,0,0,-1.386,1.311,0xff9827,.989)
  flash.visible=false
  const jets=batch(),boostGroup=new THREE.Group()
  boostGroup.position.set(0,exY,end+(kit.exhaust?.329:type>=3?.192:.234))
  shell.add(boostGroup)
  const cores=[]
  for(const s of both){
    const x=s*exX
    for(const side of truck||heavy?[0]:both){
      const offset=x+side*.106
      jets.tube(0x005afe,[offset,0,0],[offset,0,.879],truck?.159:.109,8,.014,false)
      jets.tube(0x03bbff,[offset,0,0],[offset,0,.492],truck?.136:.097,8,.01,false)
      jets.tube(0xfaffff,[offset,0,0],[offset,0,.389],truck?.097:.069,8,.002,false)
    }
    cores.push(flare(boostGroup,x,0,.235,1.529,0x13baff,.889))
  }
  jets.build(boostGroup,new THREE.MeshBasicMaterial({vertexColors:true,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,opacity:.367}),false)
  boostGroup.visible=false
  const clamp=THREE.MathUtils.clamp
  let prev=0,time=0,spin=0,roll=0,pitch=0,rollRate=0,pitchRate=0,rotSpeed=0,spring=0,springRate=0
  const weight=choose(1,1.19,.79,.87,1.07,1.36)
  const equipArmor=plating(shell,hero,type,{sill,h,end,wz,r})
  function update(dt,speed=0,steer=0,slip=0,boost=false,brake=false,damage=0,gunYaw=0,firing=false,weapon=0,charge=1,jammed=false,armor=0,u=null){
    equipArmor(armor,jammed,time)
    time+=dt
    updateStyle(time,damage)
    const amount=Math.min(1,Math.abs(speed)/25)
    const acc=clamp((speed-prev)/Math.max(.001,dt),-33,33)
    prev=speed
    spin=(spin-speed*dt/r)%TAU
    // Damped body motion follows longitudinal weight transfer and cornering.
    // Small integration steps keep the suspension stable at low frame rates.
    const targetRoll=clamp((-steer*amount*.062-slip*.003)*weight,-.093,.093)
    const targetPitch=((boost?.019:0)+acc*.00143-(brake&&speed>1?.021:0))*weight
    const road=amount*(Math.sin(time*22)*.013+Math.sin(time*13)*.009+Math.cos(time*8)*.005)
    const n=Math.max(1,Math.ceil(Math.min(dt,.1)*90)),step=Math.min(dt,.1)/n
    for(let i=0;i<n;i++){
      rollRate+=((targetRoll-roll)*196/weight-rollRate*16)*step
      pitchRate+=((targetPitch-pitch)*181/weight-pitchRate*15)*step
      springRate+=((road-spring)*319/weight-springRate*20)*step
      roll+=rollRate*step;pitch+=pitchRate*step;spring+=springRate*step
    }
    shell.rotation.z=roll
    shell.rotation.x=pitch
    shell.position.y=spring+ride
    applyWear(dt,damage,u,time)
    for(const {holder,wheel,e,s} of wheels){
      holder.position.y=r+Math.max(0,amount*Math.sin(time*19+s+e)*.009)+(kit.tire===2?.016:0)-(u?.air?.059:0)
      holder.rotation.y=e<0?steer*.425:0
      wheel.rotation.x=spin
    }
    turret.rotation.y=gunYaw
    const slot=specials[weapon]??=makeAttachment(turret,hero,parkerized,weapon)
    for(const other of specials)if(other)other.holder.visible=slot===other
    slot.indicator.color.copy(slot.color).multiplyScalar(jammed?.038:charge<1?.095+.52*charge:1.75+Math.sin(time*4)*.36)
    slot.holder.position.z=weapon!==1&&charge<.06?.109*(1-charge/.06):0
    if(weapon===1)slot.holder.rotation.y=.035*Math.sin(time*3)
    rotSpeed+=(Number(!!firing)*27-rotSpeed)*(1-Math.exp(-dt*12))
    rotor.rotation.z+=rotSpeed*dt
    rotor.position.z=firing?.035+.023*Math.sin(time*111):0
    brakeMat.color.setRGB(brake?3.7:1.7,brake?.039:.008,brake?.012:.003)
    for(const halo of halos) halo.userData.intensity=brake?.99:.64
    flash.visible=!!firing
    if(firing){
      const size=.943+Math.sin(time*88)*.359
      flash.scale.set(size*1.25,size,1)
      flash.material.opacity=.85+Math.cos(time*90)*.14
    }
    boostGroup.visible=!!boost
    if(boost){
      boostGroup.scale.z=1.67+Math.sin(time*49)*.26+Math.cos(time*102)*.179
      for(const core of cores) core.material.opacity=.868+Math.sin(time*43)*.13
    }
    bodyMat.color.setScalar(1-.48*clamp(damage,0,1))
    bodyMat.roughness=(hero?.471:.376)+.48*clamp(damage,0,1)
    bodyMat.clearcoatRoughness=(hero?.231:.156)+.55*clamp(damage,0,1)
  }
  return {root,update}
}


// Sports coupé, rally hatch and armored wagon. Each surface is generated from
// chassis dimensions so doors, glass, wheel tubs and fittings meet correctly.
function specialist(v){
  const {type,color,hero,classic,rally,heavy,paint,metal,chrome,glass,decal,head,tail,amber,shell,
    r,wx,wz,h,sill,end,roof,gunZ,wind,back,rf,rr,rw,cd,wheelModel,front,rear,exY,exX,accent}=v
  const pick=(a,b,c)=>classic?a:rally?b:c
  const black=0x080a0d,trim=0x202327,oxide=0x4a4b49,silver=0x969da4
  const gap=r+pick(.042,.056,.076),n=hero?24:12
  const flare=z=>Math.max(0,1-((Math.abs(z)-wz)/pick(.82,.737,.779))**2)**2
  const taper=z=>Math.max(0,(Math.abs(z)-end+.451)/.451)**2
  const width=z=>pick(.958,.989,1.076)+flare(z)*pick(.094,.071,.036)-taper(z)*pick(.181,.074,.032)
  const low=z=>{
    const d=Math.abs(z)-wz
    return Math.abs(d)<gap?r+Math.sqrt(Math.max(0,gap*gap-d*d)):sill
  }
  const top=z=>h-Math.max(0,wind-z)**1.43*pick(.172,.092,.03)-Math.max(0,z-back)*pick(.081,.036,0)
  const belt=z=>classic?h+flare(z)*.097+(z<-.91?.047:0)-taper(z)*.092:top(z)+flare(z)*pick(0,.067,.041)
  const cuts=[-end,-end+.052,-end+.112,end-.117,end-.042,end]
  for(const zc of both.map(d=>d*wz)){
    cuts.push(zc-gap-.022)
    for(let i=0;i<=n;i++)cuts.push(zc-Math.cos(i*Math.PI/n)*gap*.99999)
    cuts.push(zc+gap+.022)
  }
  for(let i=0;i<8;i++)cuts.push(-.79+i*.218)
  cuts.sort((a,b)=>a-b)
  const bolt=(x,y,z,axis,radius=.013)=>{
    if(!hero)return
    const a=[x,y,z],b=add(a,scale(axis,.01))
    chrome.tube(steel,a,b,radius,6)
    metal.tube(0x282a2d,b,add(b,scale(axis,.003)),radius*.46,6)
  }
  const plate=(x,y,z,w)=>{
    armor(metal,0x15181c,[[z-.039,x,y,w+.064,w*.427,.016],[z,x,y,w+.04,w*.411,.016]])
    if(hero){
      const a=w/2,d=w*.181
      decal.face(white,[[x-a,y-d,z+.002],[x+a,y-d,z+.002],[x+a,y+d,z+.002],[x-a,y+d,z+.002]],Z,[[0,0],[1,0],[1,1],[0,1]])
    }
  }
  const sideRail=(s,points,shade,size,layer=metal)=>strip(layer,shade,points.map(([x,y,z])=>[s*x,y,z]),size,7)
  const grill=(x,y,z,w,height,dir,lines)=>{
    armor(metal,black,[[z-dir*.034,x,y,w+.023,height+.023,.022],[z,x,y,w,height,.014]])
    for(let i=0;i<lines;i++){
      const d=(i+.5)/lines-.5
      metal.box(0x2b2e31,x,y+d*height*.88,z+dir*.005,w*.943,.009,.014)
    }
  }
  const lamp=(s,x,y,z,rad,facing,light=true)=>{
    const aim=unit([s*pick(.103,.024,.016),classic?.246:.053,facing])
    const pt=t=>add([s*x,y,z],scale(aim,t))
    const sides=hero?26:14
    const lens=(layer,col,a,b,r,R=r)=>layer.tube(col,pt(a),pt(b),rad*r,sides,rad*R)
    lens(metal,0x14191c,-rad*.77,0,1.17,1.14)
    lens(chrome,classic?silver:0x55595d,0,.013,1.123,1.08)
    lens(chrome,nickel,.013,.022,1.08,.988)
    lens(metal,0x171c22,.022,.028,.979,.932)
    lens(light?head:tail,white,.028,.033,.867,.837)
    lens(glass,0x677587,.033,.038,.753,.736)
    lens(chrome,steel,.038,.052,.588,.491)
    lens(light?head:tail,white,.052,.058,.448,.401)
    if(hero){
      for(const d of both)for(let i=1;i<=2;i++){
        const a=i*.128*rad,dd=d*Math.sqrt((rad*.676)**2-a*a)
        chrome.tube(0x84919a,add(pt(.043),[-a,dd,0]),add(pt(.043),[a,dd,0]),.004,4)
      }
    }
  }
  // Body skins. A deep front valley and broad rear haunches shape the coupé.
  for(const s of both){
    const norm=[s,0,0]
    const rows=cuts.map(z=>{
      const x=width(z),y=belt(z),u=top(z),b=low(z),edge=Math.max(b+.008,y-pick(.176,.115,.071))
      return [
        [s*(x-.066),b,z],[s*(x-.021),b+(edge-b)*.241,z],
        [s*(x-.004),b+(edge-b)*.78,z],[s*x,edge,z],
        [s*(x-pick(.025,.01,.004)),edge+(y-edge)*.47,z],
        [s*(x-pick(.077,.037,.018)),y-.012,z],[s*(x-pick(.15,.077,.046)),y+.014,z],
        [s*(x-pick(.227,.121,.092)),y+.009,z],[s*(x-pick(.32,.204,.163)),u+(y-u)*.298+.014,z],
        [s*(x-pick(.399,.244,.202)),u+.015,z],[s*.213,u+.026,z],[0,u+.027,z]
      ]
    })
    if(classic){
      skin(paint,color,rows.map(row=>row.slice(0,7)),[s,1,0])
      skin(paint,color,rows.map(row=>row.slice(6)),Y)
    }else{
      skin(paint,color,rows.map(row=>row.slice(0,4)),norm)
      skin(paint,color,rows.map(row=>row.slice(3,8)),[s,1,0])
      skin(paint,color,rows.map(row=>row.slice(7)),Y)
    }
    for(const i of [0,rows.length-1]){
      const row=rows[i],y=top(row[0][2]),z=row[0][2]
      for(let j=0;j<row.length-1;j++){
        paint.face(color,[[0,y*.64,z],row[j],row[j+1]],[0,0,z])
      }
      paint.face(color,[[0,y*.64,z],[0,sill,z],row[0]],[0,0,z])
    }
    for(const e of both){
      const flank=[]
      for(let i=-1;i<=n+1;i++){
        const a=Math.PI*sat(i/n),f=-Math.cos(a),g=Math.sin(a)
        const z=e*wz+f*gap,x=width(z),high=i<0||i>n?sill:r
        const reach=pick(1.088,1.138,1.268)-.039*(1-g)
        const pt=(d,t)=>[s*t,high+(gap+d)*g,z+d*f]
        flank.push([pt(-.012,.692),pt(-.012,reach-.013),pt(.004,reach),
          pt(pick(.031,.054,.072),reach-.001),pt(pick(.057,.092,.113),reach-.031),
          pt(pick(.086,.119,.162),x-.027)])
      }
      for(let j=1;j<flank.length;j++){
        const p=flank[j-1],q=flank[j]
        metal.face(black,[p[0],p[1],q[1],q[0]],[0,r-p[1][1],e*wz-p[1][2]])
        metal.face(trim,[p[1],p[2],q[2],q[1]],norm)
        if(!classic&&j%4===2)bolt(...mix(p[2],p[3],.53),norm,.012)
      }
      skin(heavy?metal:paint,heavy?0x292d28:color,flank.map(row=>row.slice(2)),[s,0,0])
      strip(metal,0x191b1d,flank.map(row=>row[2]),heavy?.011:.007,4)
      if(!classic){
        const mudZ=e*wz+gap+.021
        metal.box(heavy?0x1d201d:0x17191b,s*wx,sill-.022,mudZ,heavy?.403:.297,heavy?.448:.302,.026)
        if(rally)metal.box(0xc01823,s*wx,sill-.124,mudZ+.016,.291,.041,.013)
      }
    }
    const length=wz-gap-.012
    armor(metal,heavy?0x202421:0x181b1e,[
      [-length,s*1.017,sill+.049,.126,.159,.024],[-length+.12,s*1.029,sill+.041,.135,.099,.022],
      [length-.192,s*1.032,sill+.037,.139,.11,.022],[length,s*1.05,sill+.071,.164,.183,.026]
    ])
    if(classic){
      sideRail(s,[[1.056,sill+.092,-.827],[1.073,sill+.092,-.667],[1.079,sill+.092,.701],[1.077,sill+.141,.897]],0x81868a,.011,chrome)
    }
    if(heavy){
      chrome.tube(0x525751,[s*1.149,sill-.003,-.87],[s*1.149,sill-.003,.884],.067,10)
      for(let j=0;j<8;j++)metal.box(0x181b19,s*1.107,sill+.044,-.784+.219*j,.259,.032,.076)
    }
    // Side trim, narrow door gaps, recessed handles and mirrors.
    const doorZ=pick(.543,.563,.003),x=width(0)
    for(const z of heavy?[-.82,doorZ,.867]:[-.773,doorZ]){
      sideRail(s,[[x-.026,sill+.11,z],[x-.003,sill+.28,z],[x+.002,h-.132,z],[x-.022,h-.031,z]],black,.008)
    }
    for(const z of heavy?[-.123,.709]:[doorZ-.127]){
      metal.tube(black,[s*x,h-.198,z-.083],[s*x,h-.198,z+.081],.028,8)
      chrome.tube(classic?silver:0x353a3e,[s*(x+.021),h-.195,z-.071],[s*(x+.022),h-.195,z+.071],.015,8)
    }
    const mx=pick(1.027,1.068,1.183),mz=pick(-.568,-.706,-.821),my=h+pick(.076,.097,.219)
    metal.tube(0x17191c,[s*cd,h+.029,mz-.036],[s*(mx-.013),my-.011,mz+.028],heavy?.038:.024,8)
    armor(classic?chrome:metal,classic?silver:0x15181a,[
      [mz-.052,s*mx,my,.078,.073,.028],[mz+.011,s*mx,my,.181,heavy?.204:.113,.041],
      [mz+.071,s*mx,my,.172,heavy?.204:.108,.037]
    ])
    armor(chrome,0x717e85,[[mz+.071,s*mx,my,.157,heavy?.174:.093,.024],[mz+.078,s*mx,my,.147,heavy?.163:.084,.021]])
    // Flexible copper exhaust line, stainless trim and black inner liner.
    const exhaustX=s*exX
    for(const d of heavy?[0]:both){
      const x=exhaustX+d*.099,rad=heavy?.118:.082
      metal.tube(black,[x,exY,end-.323],[x,exY,end+.127],rad*1.051,12)
      chrome.tube(0x666a6c,[x,exY,end+.014],[x,exY,end+.174],rad*1.073,16,rad)
      chrome.tube(0xa6a7ab,[x,exY,end+.174],[x,exY,end+.186],rad,16,rad*.907)
      metal.tube(black,[x,exY,end+.186],[x,exY,end+.187],rad*.831,16)
    }
  }
  // Greenhouse sections are lofted to the actual curve of each roof.
  const glassX=f=>cd+(rw-cd)*f+.012*Math.sin(f*Math.PI)
  const cabY=f=>h+.018+(roof-h-.025)*f
  const roofCurve=(z,x)=>roof+.038*(1-(x/rw)**2)+pick(.034,.013,.006)*Math.sin(Math.PI*sat((z-rf)/(rr-rf)))
  const roofRows=[]
  for(let i=0;i<=10;i++){
    const z=rf+(rr-rf)*i/10,row=[]
    for(let j=-6;j<=6;j++){
      const x=rw*j/6
      row.push([x,roofCurve(z,x),z])
    }
    roofRows.push(row)
  }
  skin(paint,color,roofRows,Y)
  for(const s of both){
    const a=[s*cd,h+.018,wind],b=[s*cd,h+.018,back],c=[s*rw,roof,rr],d=[s*rw,roof,rf]
    const posts=heavy?[0,.343,.691,1]:[0,.591,1]
    const path=(f,u)=>[s*glassX(f),cabY(f),wind+(rf-wind)*f+u*(back-wind+f*(rr-rf-back+wind))]
    for(let j=1;j<posts.length;j++){
      const rows=[]
      for(let k=0;k<=5;k++){
        const f=k/5
        const aa=posts[j-1],bb=posts[j]-(j===posts.length-1?pick(.116-.057*f,.077,.056):0)
        rows.push([path(f,aa),path(f,bb)])
      }
      skin(glass,heavy?0x142125:0x192837,rows,[s,0,0])
      if(j===posts.length-1){
        const pillar=rows.map((row,i)=>[row[1],path(i/5,1)])
        skin(paint,color,pillar,[s,0,0])
      }
      if(j!==1)metal.tube(0x17191d,path(0,posts[j-1]),path(1,posts[j-1]),pick(.022,.048,.057),7)
    }
    chrome.tube(classic?0x858889:0x2a2e32,a,b,classic?.016:.024,8)
    paint.tube(color,a,d,heavy?.073:.045,10,heavy?.077:.047)
    paint.tube(color,b,c,heavy?.071:.057,10,heavy?.066:.044)
    paint.tube(color,d,c,heavy?.044:.037,10)
    if(classic){
      chrome.tube(0x777d81,add(a,[s*.029,0,.015]),add(d,[s*.029,0,.015]),.011,6)
      chrome.tube(0x777d81,add(d,[s*.031,0,0]),add(c,[s*.032,0,0]),.009,6)
    }
  }
  for(const e of both){
    const z=e<0?wind:back,t=e<0?rf:rr,curvature=pick(.08,.051,.016)
    const rows=[]
    for(let j=-8;j<=8;j++){
      const u=j/8,g=1-u*u
      const row=[]
      for(let k=0;k<=5;k++){
        const f=k/5
        row.push([glassX(f)*u,cabY(f)+.043*f*g+.037*g*Math.sin(f*Math.PI),z+(t-z)*f+g*curvature*(1-f)*e])
      }
      rows.push(row)
    }
    skin(glass,heavy?0x101d25:0x1a2934,rows,[0,.582,e])
    strip(metal,black,rows.map(r=>r[0]),.018)
    strip(paint,color,rows.map(r=>r[5]),.021)
    if(e<0)for(const s of both){
      const z=wind-curvature*.53
      metal.tube(ink,[s*.319-.271,h+.069,z],[s*.319+.293,h+.076,z+.039],.011,6)
      if(hero)metal.tube(0x393e43,[s*.227,h+.038,z-.016],[s*.319,h+.073,z+.017],.009,6)
    }
  }
  const tools={pick,black,trim,oxide,silver,top,belt,width,bolt,plate,sideRail,grill,lamp}
  if(classic)fastback(v,tools)
  if(rally)hatch(v,tools)
  if(heavy)wagon(v,tools)
}

// Sports coupé with a recessed bonnet and raised headlamp nacelles.
function fastback(v,t){
  const {color,hero,h,end,front,rear,sill,paint,metal,chrome,tail,amber,head,glass,roof}=v
  const {plate,lamp,grill,bolt,black,trim,silver,top}=t
  const nose=-end
  const prow=[],bumper=[],lower=[],duck=[]
  for(let j=-14;j<=14;j++){
    const u=j/14,f=u*u,x=u*.916,z=nose-.119+f*.251
    prow.push([[x*.986,.347,z+.084],[x,.434,z+.004],[x*.962,.558,z-.003],
      [x*.919,.619,z+.052],[x*.764,.646+f*.059,z+.163]])
    bumper.push([[x*1.017,.362,z+.01],[x*1.021,.393,z-.029],[x*1.012,.461,z-.028],[x*.996,.476,z+.018]])
    lower.push([[x*.998,.192,z-.054],[x*1.004,.243,z-.019],[x*1.001,.346,z+.029],[x,.375,z+.018]])
    const rz=end-.073-f*.134
    duck.push([[x*.79,.846,rz-.215],[x*.925,.973,rz-.088],[x*.952,1.039,rz+.018],
      [x*.961,1.062,rz+.069],[x*.959,1.014,rz+.085],[x*.946,.895,rz+.051],[x*.916,.821,rz+.023]])
  }
  skin(paint,color,prow,[0,.221,-1])
  skin(metal,0x15181c,bumper,NZ)
  skin(paint,color,lower,NZ)
  strip(metal,0x181b1e,lower.map(row=>row[0]),.032)
  strip(chrome,0x77797c,bumper.map(row=>row[2]),.009)
  skin(paint,color,duck.map(row=>row.slice(0,4)),Y)
  skin(paint,color,duck.map(row=>row.slice(3)),Z)
  strip(metal,0x1b1b1e,duck.map(row=>row[3]),.024)
  for(const s of both){
    const norm=[s,0,0],x=s*.716
    const cap=s<0?0:28
    paint.face(color,duck[cap],norm)
    for(const shape of [lower,prow])paint.face(color,shape[cap],norm)
    // Raised circular fenders blend into the depressed bonnet.
    const tub=[]
    for(let i=0;i<=7;i++){
      const f=i/7,z=-2.202+.764*f,w=.206+.051*Math.sin(f*Math.PI)
      const row=[]
      for(let j=0;j<=12;j++){
        const a=j*Math.PI/12
        row.push([x+s*Math.cos(a)*w,front-.062+.144*f+Math.sin(a)*(.266-.087*f),z+.033*Math.sin(a)])
      }
      tub.push(row)
    }
    skin(paint,color,tub,Y)
    lamp(s,.716,front,nose-.006,.157,-1)
    // Period bumper pads and amber front indicators.
    armor(metal,0x141619,[[nose-.114,s*.476,.398,.087,.179,.023],[nose-.061,s*.487,.399,.108,.223,.026]])
    armor(chrome,0x616668,[[nose-.129,s*.529,.524,.227,.072,.022],[nose-.099,s*.542,.522,.22,.076,.022]])
    amber.box(orange,s*.525,.524,nose-.134,.201,.039,.018)
    chrome.tube(silver,[s*.671,.303,nose-.109],[s*.671,.303,nose-.137],.055,12)
    head.tube(white,[s*.671,.303,nose-.137],[s*.671,.303,nose-.143],.044,12)
    const gap=[]
    for(let j=0;j<=14;j++){
      const f=j/14,z=-2.167+1.184*f
      gap.push([s*(.497+.036*f),top(z)+.023,z])
    }
    strip(metal,0x36393d,gap,.006,5)
    // Polished side vent in front of the rear tire.
    const panel=[[s*.972,.382,.572],[s*.989,.409,.789],[s*.978,.696,.806],[s*.966,.613,.699]]
    metal.face(black,panel,norm)
    for(let j=0;j<=3;j++){
      const f=.143+j*.212
      chrome.tube(0x45484b,mix(panel[0],panel[3],f),mix(panel[1],panel[2],f),.009,6)
    }
    // A compact guided launcher under each quarter glass.
    const px=s*.883,py=h+.186,pz=1.171
    armor(metal,0x161b1f,[[pz-.336,px,py-.072,.137,.143,.036],[pz+.289,px,py-.094,.152,.168,.044]])
    const pipe=(batch,col,a,b,r,R=r)=>batch.tube(col,[px,py,pz+a],[px,py,pz+b],r,hero?16:9,R)
    pipe(metal,0x212528,-.407,.427,.094)
    pipe(chrome,0x898c8e,-.384,-.36,.096)
    pipe(chrome,steel,.379,.42,.099)
    for(const z of [-.238,.208])pipe(metal,0x101214,z,z+.047,.108)
    pipe(metal,0x0d0e10,.42,.451,.094,.084)
    pipe(chrome,0x53575b,.451,.462,.066)
    pipe(metal,black,.462,.464,.052)
    pipe(metal,0x792318,.465,.468,.031)
    pipe(metal,0x7d7a68,-.401,-.482,.071,.052)
    pipe(metal,0x713623,-.482,-.504,.053,.041)
    pipe(chrome,0x52575a,-.504,-.577,.041,.013)
    if(hero)for(let j=-2;j<=2;j++){
      metal.box(black,px+s*.092,py,pz+j*.062,.009,.029,.039)
      chrome.box(0x54565a,px,py+.093,pz+j*.062,.029,.008,.038)
    }
    // Rear quarter lights wrap around the body taper.
    const line=[[s*.518,rear,end+.108],[s*.86,rear,end+.083],[s*.939,rear+.006,end-.121],[s*.96,rear+.003,end-.243]]
    strip(metal,0x180707,line,.061,10)
    const red=line.map(([x,y,z])=>[x+s*.021,y,z+.035])
    strip(tail,white,red,.031,10)
    for(let j=0;j<4;j++)chrome.box(0x6c2220,s*(.617+j*.063),rear,end+.151,.011,.086,.011)
    armor(metal,trim,[[end+.058,s*.39,.433,.124,.24,.033],[end+.168,s*.39,.439,.104,.213,.024]])
    bolt(s*.393,.49,end+.17,Z)
  }
  grill(0,.307,nose-.12,.798,.099,-1,3)
  grill(0,.501,nose-.124,.72,.071,-1,2)
  armor(paint,color,[[end-.101,0,.543,1.932,.46,.113],[end+.061,0,.544,1.852,.414,.09]])
  armor(metal,0x15171a,[[end+.033,0,.41,1.913,.149,.032],[end+.112,0,.407,1.838,.11,.041]])
  armor(metal,0x281011,[[end+.033,0,rear,1.759,.172,.051],[end+.098,0,rear,1.733,.159,.039]])
  tail.box(white,0,rear+.033,end+.112,1.747,.021,.022)
  tail.box(white,0,rear-.025,end+.112,1.734,.011,.022)
  for(let i=-6;i<=6;i++){
    metal.box(0x18191c,i*.073,rear+.006,end+.116,.011,.044,.017)
  }
  for(let i=0;i<7;i++){
    const z=1.653+i*.032
    metal.box(0x161c21,0,top(z)+.038,z,.981-i*.027,.021,.026)
    if(hero)chrome.box(0x606367,0,top(z)+.048,z,.961-i*.027,.006,.009)
  }
  plate(0,.531,end+.139,.439)
  // Small enameled shield in the bonnet.
  chrome.tube(0xab8254,[0,.71,nose+.213],[0,.733,nose+.213],.028,6)
}

function rallyPlacards(batch){
  if(typeof document==='undefined')return null
  const cv=document.createElement('canvas')
  cv.width=512;cv.height=432
  const g=cv.getContext('2d')
  g.fillStyle='#11151c';g.fillRect(0,0,512,432)
  g.fillStyle='#f0eee3';g.fillRect(9,65,494,353)
  g.fillStyle='#b9162c';g.fillRect(10,9,83,48)
  g.fillStyle='#ffffff';g.font='900 47px Arial';g.fillText('DF',18,49)
  g.font='900 38px Arial';g.textAlign='center';g.fillText('R A L L Y   S P O R T',301,46,375)
  g.fillStyle='#121519';g.font='italic 1000 355px Arial';g.fillText('27',245,363,429)
  g.fillStyle='#c51422';g.fillRect(25,382,464,21)
  const map=new THREE.CanvasTexture(cv)
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4
  return new THREE.MeshStandardMaterial({map,roughness:.65,metalness:.053,color:0xdfdbd9})
}

function hatch(v,t){
  const {color,hero,h,end,front,rear,roof,sill,paint,metal,chrome,glass,head,tail,amber,shell,accent}=v
  const {plate,lamp,grill,bolt,black,trim,silver,top}=t
  const n=-end, red=0xc2121e
  const badge=batch()
  armor(paint,color,[[n+.129,0,.587,2.025,.476,.084],[n-.038,0,.584,1.935,.432,.076]])
  armor(metal,0x191c20,[[n+.012,0,front,1.893,.217,.048],[n-.092,0,front,1.889,.187,.041]])
  armor(metal,0x17181b,[[n+.077,0,.315,2.121,.072,.021],[n-.163,0,.327,1.967,.067,.017]])
  grill(0,front,n-.109,.837,.143,-1,4)
  grill(0,.501,n-.095,1.053,.219,-1,6)
  for(const s of both){
    for(let j=0;j<3;j++){
      const x=s*(.516+j*.136)
      head.box(white,x,front+.021,n-.109,.114,.066,.029)
      chrome.box(0x73767b,x,front-.039,n-.109,.114,.025,.023)
    }
    amber.box(orange,s*.852,front+.013,n-.106,.078,.082,.026)
    grill(s*.755,.488,n-.081,.272,.179,-1,4)
    for(const j of [0,1]){
      const x=.141+j*.244,y=.662+j*.025
      metal.tube(black,[s*x,y-.147,n-.087],[s*x,y,n-.21],.036,8)
      lamp(s,x,y,n-.231,.109,-1)
    }
    // Large black bonnet extractors, paired red sill accents and mud flaps.
    for(let j=0;j<5;j++){
      const z=-1.786+j*.092,y=top(z)
      metal.box(0x101116,s*.487,y+.029,z,.29,.027,.077)
      chrome.box(0x34383b,s*.487,y+.052,z+.026,.288,.02,.018)
    }
    metal.tube(0x17191a,[s*.719,top(-1.763),-1.763],[s*.719,top(-1.763)+.056,-1.763],.024,7)
    const x=s*1.012,u=-.091
    if(!hero){
      const dx=s*1.002
      metal.face(red,[[dx,.418,.183],[dx,.425,.651],[dx,.922,.266],[dx,.922,-.184]],[s,0,0])
      metal.face(black,[[dx,.419,.067],[dx,.419,.144],[dx,.921,-.221],[dx,.921,-.31]],[s,0,0])
      metal.box(red,s*.346,h+.038,-1.323,.126,.024,.367)
    }
    badge.face(white,[[x,.402,u+s*.26],[x,.402,u-s*.26],[x,.852,u-s*.26],[x,.852,u+s*.26]],[s,0,0],[[0,0],[1,0],[1,1],[0,1]])
    metal.box(red,s*1.108,.344,0,.042,.04,1.636)
    metal.box(0x101318,s*1.072,.426,.001,.012,.038,1.565)
    for(let j=0;j<3;j++){
      const dz=.579+j*.088
      metal.tube(0x16191b,[s*1.001,.581,dz-.163],[s*1.024,.866,dz],.024,6)
    }
    // Housing for the twin shoulder tubes, integrated into the rear wing.
    const x0=s*.811,py=roof+.037
    armor(metal,0x1b2024,[[.558,x0,py,.159,.122,.034],[.972,x0,py,.224,.182,.049],[1.456,x0,py,.214,.161,.044]])
    for(const d of both){
      const x=x0+d*.052
      metal.tube(0x282e33,[x,py,.316],[x,py,1.459],.047,10)
      chrome.tube(steel,[x,py,.322],[x,py,.351],.051,10)
      metal.tube(0x95836d,[x,py,.319],[x,py,.221],.041,9,.013)
      chrome.tube(0x71777b,[x,py,1.453],[x,py,1.484],.048,10)
      metal.tube(black,[x,py,1.484],[x,py,1.489],.036,10)
    }
    armor(metal,red,[[1.239,s*.799,roof+.017,.059,.12,.021],[1.511,s*.836,roof+.107,.067,.221,.018],[1.69,s*.858,roof+.174,.067,.174,.017]])
    armor(metal,0x13181c,[[1.334,s*1.031,roof+.168,.021,.171,.009],[1.78,s*1.046,roof+.124,.031,.264,.011]])
    if(hero)for(const z of [1.435,1.693])bolt(s*1.058,roof+.182,z,[s,0,0])
    armor(metal,0x15181d,[[end-.058,s*.819,rear-.009,.244,.406,.041],[end+.084,s*.82,rear-.014,.206,.371,.038]])
    for(let j=0;j<4;j++){
      const y=rear+.089-j*.069
      const lens=j===2?amber:tail
      lens.box(white,s*.819,y,end+.102,.169,.045,.033)
    }
    strip(tail,white,[[s*.708,.748,end+.098],[s*.706,.987,end+.098],[s*.755,1.081,end+.018]],.012,6)
  }
  if(typeof document!=='undefined')badge.build(shell,rallyPlacards(),false)
  metal.box(0x15181b,0,.502,n-.114,1.001,.033,.021)
  metal.tube(red,[-.966,.342,n-.17],[.966,.342,n-.17],.011,6)
  // Ram-air intake over the windshield and swept flexible antenna.
  armor(paint,color,[[-.497,0,roof+.081,.591,.125,.051],[-.291,0,roof+.097,.606,.142,.051],[-.016,0,roof+.027,.511,.047,.015]])
  grill(0,roof+.086,-.503,.449,.076,-1,2)
  metal.tube(0x15181b,[.434,roof+.014,1.074],[.437,roof+.537,1.251],.008,6,.004)
  metal.tube(0x15181b,[.433,roof+.01,1.074],[.434,roof+.08,1.093],.029,8,.014)
  armor(metal,0x191b21,[[1.307,0,roof+.171,2.061,.049,.016],[1.529,0,roof+.209,2.083,.062,.015],[1.774,0,roof+.235,2.092,.039,.013]])
  armor(metal,0x14171a,[[1.361,0,roof+.054,1.881,.032,.011],[1.717,0,roof+.108,1.967,.037,.011]])
  tail.box(white,0,roof+.108,1.741,.596,.027,.018)
  armor(paint,color,[[end-.108,0,.644,2.073,.407,.071],[end+.091,0,.639,1.96,.367,.061]])
  armor(metal,0x181a1d,[[end-.047,0,.411,2.018,.146,.039],[end+.134,0,.406,1.939,.113,.029]])
  armor(metal,0x1d2024,[[end-.026,0,.91,1.349,.089,.024],[end+.026,0,.916,1.31,.069,.019]])
  tail.box(white,0,.919,end+.036,.896,.017,.012)
  for(let i=-3;i<=3;i++)metal.box(0x131519,i*.131,.332,end+.061,.041,.14,.239)
  metal.tube(ink,[-.343,h+.077,1.863],[.335,h+.091,1.846],.015,6)
  chrome.tube(nickel,[-.037,h+.038,1.927],[.067,h+.097,1.854],.019,7)
  plate(0,.687,end+.113,.476)
}

function wagon(v,t){
  const {color,hero,h,end,front,rear,roof,sill,paint,metal,chrome,glass,head,tail,amber,shell,wheelModel}=v
  const {plate,lamp,grill,bolt,black,trim,silver,top}=t
  const olive=0x434835,dark=0x191c1a,n=-end
  armor(paint,color,[[n+.153,0,.948,2.127,.646,.069],[n-.022,0,.963,2.096,.602,.055]])
  grill(0,.944,n-.051,.982,.514,-1,9)
  for(let i=-3;i<=3;i++)paint.box(color,i*.136,.958,n-.072,.057,.532,.044)
  armor(metal,0x2a2c28,[[n+.119,0,.594,2.263,.227,.057],[n-.161,0,.584,2.214,.199,.051],[n-.209,0,.582,1.798,.179,.051]])
  chrome.tube(steel,[-.217,.591,n-.226],[.217,.591,n-.226],.063,12)
  metal.box(black,0,.591,n-.269,.344,.037,.089)
  for(const s of both){
    lamp(s,.741,front,n-.052,.169,-1)
    amber.box(orange,s*.972,front,n-.058,.07,.131,.04)
    const guard=[[s*.545,.539,n-.209],[s*.549,1.221,n-.174],[s*.913,1.216,n-.173],[s*1.064,1.087,n-.144],[s*1.074,.789,n-.119]]
    strip(metal,0x252928,guard,.039,9)
    for(let i=0;i<3;i++)metal.tube(0x171a18,[s*.519,.859+i*.127,n-.179],[s*1.057,.859+i*.127,n-.16],.013,6)
    strip(metal,0x9c4920,[[s*.498,.633,n-.213],[s*.475,.498,n-.267],[s*.381,.501,n-.27],[s*.371,.637,n-.216]],.023,8)
    for(let i=0;i<7;i++){
      const z=-2.068+i*.094
      metal.box(0x111412,s*.434,top(z)+.029,z,.317,.032,.069)
      metal.box(olive,s*.434,top(z)+.047,z+.017,.338,.026,.057)
    }
    for(const z of [-1.96,-1.333]){
      metal.box(dark,s*.969,h-.023,z,.116,.109,.114)
      chrome.box(steel,s*1.029,h-.014,z,.028,.098,.043)
    }
    // Side hinges, window impact guards and bolt-on sponsons.
    for(const z of [-.838,.013,.842]){
      for(const y of [.752,1.088]){
        metal.box(0x34392d,s*1.082,y,z,.049,.112,.187)
        chrome.tube(0x5d6052,[s*1.113,y-.057,z],[s*1.113,y+.057,z],.024,7)
        for(const d of both)bolt(s*1.107,y,z+d*.064,[s,0,0])
      }
    }
    for(let i=0;i<3;i++){
      const z=.961+i*.239
      metal.tube(0x191c1b,[s*.973,h+.049,z],[s*.894,roof-.027,z],.022,7)
    }
    metal.tube(0x2a2f2c,[s*.943,1.576,.869],[s*.943,1.576,2.121],.021,6)
    // Roof-mounted weapon racks with three visible canisters per side.
    const cx=s*.642
    for(const z of [.682,1.603]){
      metal.box(0x1b201c,cx,roof+.119,z,.489,.129,.114)
      metal.box(0x45473c,cx,roof+.299,z,.482,.065,.09)
      for(const d of both)metal.box(0x1e211e,cx+d*.226,roof+.203,z,.046,.183,.081)
    }
    for(let i=-1;i<=1;i++){
      const x=cx+i*.136,y=roof+.228
      metal.tube(olive,[x,y,.387],[x,y,1.789],.068,10)
      chrome.tube(steel,[x,y,1.732],[x,y,1.811],.072,10)
      metal.tube(black,[x,y,1.812],[x,y,1.819],.057,10)
      metal.tube(0x641d17,[x,y,1.819],[x,y,1.824],.034,9)
      metal.tube(0x743c26,[x,y,.397],[x,y,.336],.061,10)
      chrome.tube(steel,[x,y,.337],[x,y,.227],.061,10,.019)
    }
    metal.tube(0x232622,[s*.882,roof+.083,-.711],[s*.882,roof+.083,2.262],.035,9)
    for(const z of [-.663,.262,1.327,2.104])metal.tube(trim,[s*.846,roof-.053,z],[s*.888,roof+.089,z],.031,7)
    for(let j=0;j<7;j++){
      const x=s*(.129+j*.098)
      head.box(white,x,roof+.076,-.998,.064,.043,.039)
    }
    // Guarded rear lamps, recovery eyes and bumper-mounted work lights.
    armor(metal,0x121411,[[end-.072,s*.899,rear,.239,.36,.039],[end+.079,s*.899,rear,.232,.331,.033]])
    for(let i=0;i<3;i++){
      const layer=i===1?amber:tail
      layer.box(white,s*.902,rear+(i-1)*.099,end+.092,.169,.071,.032)
    }
    for(const d of both)metal.box(0x111312,s*.9,rear+d*.051,end+.111,.211,.017,.024)
    metal.box(0x171917,s*.846,.646,end+.117,.111,.094,.035)
    tail.box(white,s*.847,.657,end+.143,.091,.029,.022)
    strip(metal,0x893721,[[s*.416,.654,end+.129],[s*.427,.523,end+.197],[s*.338,.513,end+.197],[s*.329,.654,end+.128]],.021,7)
  }
  metal.tube(dark,[-.571,1.198,n-.174],[.571,1.198,n-.174],.043,10)
  armor(metal,0x232723,[[-.968,0,roof+.079,1.621,.111,.022],[-.812,0,roof+.075,1.646,.101,.029]])
  // Snorkel, antenna and rear spare wheel with locking plate.
  strip(metal,0x232723,[[1.024,h-.024,-1.218],[1.098,h+.118,-1.148],[1.01,roof-.031,-.894],[.997,roof+.096,-.87]],.049,10)
  metal.tube(dark,[.996,roof+.072,-.866],[.989,roof+.178,-.86],.082,10)
  metal.tube(0x242825,[.864,roof+.06,1.886],[.944,roof+.704,2.009],.011,6,.004)
  armor(metal,0x2b2e2a,[[end-.164,0,.644,2.254,.258,.081],[end+.126,0,.642,2.184,.218,.048]])
  armor(paint,color,[[end-.227,0,1.156,1.52,.648,.047],[end+.063,0,1.171,1.419,.612,.048]])
  const spare=wheelModel.clone()
  spare.rotation.y=-Math.PI*.5
  spare.position.set(.131,1.376,end+.064)
  spare.scale.set(.73,.861,.861)
  shell.add(spare)
  metal.tube(0x242922,[.131,1.376,end+.129],[.131,1.376,end+.278],.108,12)
  chrome.tube(0x75796a,[.131,1.376,end+.276],[.131,1.376,end+.291],.034,6)
  armor(metal,0x454b36,[[end-.062,-.544,1.222,.309,.574,.042],[end+.197,-.544,1.222,.311,.521,.048]])
  for(const d of both){
    metal.tube(0x2b3026,[-.544+d*.122,1.419,end+.204],[-.544-d*.122,1.011,end+.204],.017,6)
    metal.box(0x1c201c,-.544,1.222+d*.197,end+.219,.323,.039,.024)
  }
  metal.tube(0x353925,[-.625,1.493,end+.097],[-.625,1.537,end+.097],.044,8)
  for(const x of [.633,.857])metal.tube(0x1d201c,[x,.832,end+.149],[x,roof+.039,2.258],.021,7)
  for(let j=0;j<5;j++){
    const z=end+.147-.054*j
    metal.tube(0x45493f,[.633,.91+j*.237,z],[.853,.91+j*.237,z],.021,7)
  }
  plate(0,.692,end+.151,.484)
}

function flareTexture(){
  const n=64, data=new Uint8Array(n*n*4)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=(i+j*n)*4, d=Math.hypot(i-31.5,j-31.5)/31.5
    data[k]=data[k+1]=data[k+2]=255
    data[k+3]=255*Math.max(0,1-d)**3.65
  }
  const map=new THREE.DataTexture(data,n,n)
  map.magFilter=map.minFilter=THREE.LinearFilter
  map.needsUpdate=true
  return map
}

// Auxiliary modules live on the existing roof pivot. Gun, missile racks and
// mines remain available. Mesh batches are built lazily when the loadout changes.
function makeAttachment(turret,hero,metalFinish,kind){
 const holder=new THREE.Group(),casing=batch(hero),lit=batch(hero)
 turret.add(holder)
 const d=hero?18:8
 const enamel=finishFor(kind)
 const indicator=new THREE.MeshBasicMaterial({toneMapped:false})
 const glow=glowFor(kind)
 for(const s of both){
  const x=s*.308
  casing.box(ink,x,.033,-.027,.158,.146,.436)
  casing.box(steel,x,.115,-.024,.129,.027,.384)
  if(hero)for(const z of [-.173,.112])casing.tube(nickel,[x,.122,z],[x,.138,z],.016,6)
 }
 if(kind>=5){
  accessory(kind,hero,casing,lit,strip,armor)
 }else if(kind===0){
  // Twin armoured scatter pods with independent fluted shrouds.
  for(const s of both){
   const x=.356*s
   casing.box(graphite,x,.059,-.319,.221,.208,.537)
   casing.box(enamel,x,.161,-.34,.213,.042,.41)
   casing.box(ink,x,.188,-.34,.158,.015,.356)
   for(let j=0;j<4;j++)casing.box(steel,x,.205,-.448+j*.073,.181,.022,.034)
   for(const side of both){
     const y=.062+.055*side
     casing.tube(steel,[x,y,-.55],[x,y,-.914],.054,d)
     casing.tube(ink,[x,y,-.81],[x,y,-.937],.058,d)
     lit.tube(white,[x,y,-.869],[x,y,-.886],.059,d)
     casing.tube(0x040608,[x,y,-.939],[x,y,-.941],.041,d)
   }
   for(let i=0;i<3;i++)lit.box(white,x,.094-i*.047,.203,.12,.021,.015)
   casing.box(enamel,x,.079,.17,.174,.159,.053)
  }
 }else if(kind===1){
  casing.tube(ink,[0,.159,.134],[0,.227,.134],.16,d)
  const n=hero?30:16
  for(let i=0;i<n;i++){
   const pos=(j,r,y)=>[Math.cos(j*TAU/n)*r,y,.126+Math.sin(j*TAU/n)*r]
   for(let k=0;k<2;k++){
    const y=.237+.073*k
    casing.tube(steel,pos(i,.302,y),pos(i+1,.302,y),.033,6)
    lit.tube(white,pos(i,.265,y+.014),pos(i+1,.265,y+.014),.018,6)
   }
   if(i%3===0){
    casing.tube(ink,pos(i,.304,.212),pos(i,.304,.348),.041,6)
    casing.tube(enamel,pos(i,.305,.315),pos(i,.22,.337),.032,6)
    if(hero)casing.tube(steel,pos(i,.105,.225),pos(i,.292,.23),.02,6)
   }
  }
  casing.tube(graphite,[0,.227,.126],[0,.343,.126],.113,d,.081)
  lit.tube(white,[0,.342,.126],[0,.352,.126],.082,d,.062)
 }else if(kind===3){
  // Two capacitor banks run into a fork of ceramic-insulated arc emitters.
  for(const s of both){
   const x=.348*s
   casing.tube(ink,[x,.063,.272],[x,.063,-.44],.121,d)
   casing.tube(enamel,[x,.063,.213],[x,.063,-.43],.135,d)
   for(let j=0;j<7;j++){
    const z=.178-.091*j
    casing.tube(steel,[x,.063,z],[x,.063,z-.035],.156,d)
    lit.tube(white,[x,.063,z-.034],[x,.063,z-.055],.141,d)
   }
   casing.tube(steel,[x,.063,.259],[x,.063,.283],.113,d)
   lit.tube(white,[x,.063,.283],[x,.063,.297],.082,d)
   casing.tube(ink,[x,.063,.298],[x,.063,.301],.048,d)
   const paths=[[x,.064,-.406],[s*.431,.097,-.743],[s*.411,.124,-1.05],[s*.24,.115,-1.327]]
   strip(casing,graphite,paths,.063,10)
   strip(lit,white,paths.map(v=>add(v,[0,.059,0])),.021,6)
   const tip=paths[3]
   casing.tube(nickel,tip,add(tip,[0,0,-.191]),.071,d,.025)
   lit.tube(white,add(tip,[0,0,-.156]),add(tip,[0,0,-.224]),.034,d,.021)
   if(hero)for(let i=0;i<5;i++){
    const p=mix(paths[0],paths[1],.106+i*.154)
    casing.tube(0xb3bc95,p,add(p,[s*.007,0,-.024]),.081,d)
   }
  }
 }else if(kind===4){
  // Paired pressure vessels, heat shields and glowing pilot burners.
  for(const s of both){
   const x=s*.373
   casing.tube(ink,[x,.033,.372],[x,.033,-.423],.129,d)
   casing.tube(enamel,[x,.033,.311],[x,.033,-.382],.151,d)
   casing.tube(0xab341b,[x,.033,.311],[x,.033,.391],.147,d,.079)
   for(const z of [.221,-.286])casing.tube(steel,[x,.033,z],[x,.033,z-.047],.161,d)
   casing.tube(brass,[x,.033,.374],[x,.033,.421],.063,d)
   lit.tube(white,[x,.033,.421],[x,.033,.43],.032,d)
   const y=.051
   casing.tube(0x28272a,[x,y,-.395],[x,y,-1.057],.072,d)
   for(let i=0;i<6;i++){
    const z=-.449-i*.089
    casing.tube(i%2?steel:graphite,[x,y,z],[x,y,z-.049],.091,d)
   }
   casing.tube(ink,[x,y,-.944],[x,y,-1.204],.078,d,.124)
   lit.tube(white,[x,y,-1.186],[x,y,-1.212],.126,d)
   casing.tube(steel,[x,y,-1.212],[x,y,-1.261],.129,d,.114)
   lit.tube(white,[x,y,-1.261],[x,y,-1.268],.094,d)
   casing.tube(ink,[x,y,-1.269],[x,y,-1.27],.073,d)
   strip(casing,brass,[[x,.139,-.308],[x,.212,-.442],[x,.182,-.997],[x,.164,-1.173]],.019,7)
   lit.tube(white,[x,.163,-1.179],[x,.15,-1.356],.021,7,.009)
  }
 }else{
  // Charge strips and cooling vanes straddle the free-spinning central barrel.
  for(const s of both){
   const x=.201*s
   casing.box(steel,x,.023,-.823,.112,.128,1.393)
   casing.box(ink,x,.076,-.908,.13,.067,1.252)
   casing.box(enamel,x,.105,-.917,.087,.026,1.159)
   lit.box(white,x,.122,-.92,.025,.014,1.151)
   lit.box(white,x+s*.064,.051,-1.02,.01,.024,1.022)
   casing.box(graphite,x,.039,-1.49,.157,.182,.164)
   casing.box(ink,x,.034,-1.578,.105,.102,.017)
   lit.box(white,x,.038,-1.59,.033,.075,.014)
   casing.box(ink,s*.334,.107,.118,.123,.114,.331)
   for(let j=0;j<4;j++){
    const z=-.437-j*.118
    casing.box(graphite,x,.049,z,.147,.194,.032)
    lit.box(white,s*.332,.17,.013+j*.073,.075,.016,.028)
   }
   lit.box(white,s*.333,.119,.291,.082,.046,.017)
  }
 }
 casing.build(holder,metalFinish,hero)
 lit.build(holder,indicator,false)
 return {holder,indicator,color:new THREE.Color(glow)}
}

// Each loadout is built only when selected. The extra plates ride with the
// sprung shell, leaving clearance for the tires, rider, optics and exhaust.
function plating(parent,hero,type,dims){
  const {sill,h,end,wz,r}=dims,bike=type>=6
  const x=bike?(type===6?.293:.321):[1.023,1.036,1.018,.962,1.019,1.114][type]
  const kits=[]
  function make(level){
    const node=new THREE.Group(),panel=batch(hero),light=batch(hero)
    const thick=level===1?.04:level===2?.114:.096,react=level===3||level===8
    const trim=[0,0x939ca3,0x646254,0x405467,0xe3dfcd,0x65b3af,0xe96628,0x8e9193,0x53ba78,0xb99453][level]
    const finish=[0,0x363e48,0x30322d,0x192534,0x72736c,0x1b3936,0x402b23,0x28272a,0x1e3526,0x30291e][level]
    const y=bike?sill+.266:sill+(h-sill)*.471
    const len=bike?.214:wz-r-.182,hh=bike?.205:(h-sill)*.408
    for(const s of both){
      const z0=bike?-.286:0
      if(level>3)extendedPlates(level,bike,x,y,len,z0,s,panel,light,trim)
      const sx=s*(x+thick*.39)
      const rib=(z,t,w,depth,b=.016)=>[z0+z,sx,y+t,depth,w,b]
      armor(panel,ink,[rib(-len,-.036,hh*.63,thick+.053),rib(-len+.081,0,hh+.032,thick+.053),rib(len-.081,0,hh+.032,thick+.053),rib(len,.021,hh*.782,thick+.053)])
      const xx=s*(x+thick+.034)
      const buttons=(z,a=0)=>{
        if(!hero)return
        panel.tube(steel,[xx-s*.005,y+a,z],[xx+s*.009,y+a,z],.011,6)
      }
      if(level===1){
        // Slender chamfered composite fairing with a silver leading edge.
        const path=[[-len,-.073],[-len+.088,-hh*.396],[len-.127,-hh*.192],[len,hh*.246]]
        strip(panel,trim,path.map(([z,a])=>[xx,y+a,z+z0]),.014,6)
        const face=path.map(([z,a])=>[xx,y+a,z+z0])
        panel.face(finish,[...face.slice(0,3),[xx,y+hh*.281,z0+len-.081],[xx,y+hh*.325,z0-len+.108]],[s,0,0])
        buttons(z0-len+.109);buttons(z0+len-.092)
      }else{
        const count=bike?3:react?7:4,seg=(len*2-.061)/count
        for(let i=0;i<count;i++){
          const z=z0-len+.029+seg*(i+.5),th=hh*(i===0||i===count-1?.782:1)
          armor(panel,finish,[[z-seg*.481,xx,y,.043,th-.03,.01],[z-seg*.342,xx+s*.011,y,.061,th,.018],[z+seg*.456,xx,y,.06,th,.016]])
          const ux=xx+s*.036
          if(react)light.box(white,ux,y+th*.309,z,.018,.019,seg*.605)
          else panel.box(trim,ux,y,z,.027,th*.801,.033)
          if(hero)for(const d of both)panel.tube(0x9b9b92,[ux,y-.084*th,z+d*seg*.259],[ux+s*.011,y-.084*th,z+d*seg*.259],.009,6)
        }
      }
      // The rear braces are deliberately visible in the chase view.
      if(bike){
        const bx=s*(type===6?.259:.302),by=h+.02,z0=type===6?.475:.517
        const dy=level===1?.075:level===2?.19:.149
        armor(panel,finish,[[z0,bx,by,.126,dy*.512,.021],[z0+.127,bx,by+.026,.172,dy,.026],[z0+.386,bx,by+.044,.159,dy*.843,.024]])
        for(const z of [.124,.302])panel.box(trim,bx,by+.028,z0+z,.178,dy+.009,.024)
        if(react)for(const k of both)light.box(white,bx,by+.046+k*.023,z0+.395,.107,.013,.012)
      }else{
        const ay=sill+.243,ax=s*.972
        for(const e of both){
          const z=end*e
          armor(panel,finish,[[z-e*.259,ax,ay,.131,.253,.039],[z-e*.079,ax+s*.037,ay,.159,.246,.042],[z+e*.134,ax,ay+.009,.153,.177,.041]])
          panel.box(trim,ax,ay+.011,z+e*.135,.074,.138,.018)
          if(react)light.box(white,ax,ay+.012,z+e*.151,.034,.117,.017)
        }
        if(level>1){
          const cx=s*(type===3?.557:.626)
          const high=h+(type===2?-.059:.017)
          armor(panel,finish,[[-end+.187,cx,high-.078,.154,.034,.014],[-end+.488,cx,high+.022,.183,.092,.017],[-1.181,cx,high+.026,.207,.061,.019]])
          for(let j=0;j<4;j++)(react?light:panel).box(react?white:trim,cx,high+.061,-1.224-j*.112,.129,.019,.027)
        }
      }
    }
    panel.build(node,alloy(.647,.541,.383),hero)
    const emitter=new THREE.MeshBasicMaterial({color:level===8?0x65ff8d:0x6cabff,toneMapped:false})
    if(react)light.build(node,emitter,false)
    parent.add(node)
    return {node,emitter}
  }
  return (level,jammed,time)=>{
    const active=level>0&&level<=9?(kits[level]??=make(level)):null
    for(const kit of kits)if(kit)kit.node.visible=active===kit
    if(active&&level===3)active.emitter.color.setHex(0x6cabff).multiplyScalar(jammed?.054:1.16+.191*Math.sin(time*5))
  }
}
