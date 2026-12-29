import * as THREE from 'three'
import { wearSystem } from './wear.js'

// Both bikes use the car renderer's batched finishes and weapon sockets.
// The bike-local axes are +Y up, -Z forward. All dimensions are in metres.
const tau=2*Math.PI, signs=[-1,1],X=[1,0,0],Y=[0,1,0],Z=[0,0,1],NZ=[0,0,-1]
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i])
const scale=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit=a=>scale(a,1/(Math.hypot(...a)||1)),mix=(a,b,f)=>add(a,scale(sub(b,a),f))
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const black=0x090b0f,ink=0x15181c,rubber=0x1f2021,coal=0x24282d,grey=0x353a41,
  steel=0x616970,chrome=0x9b9e9d,silver=0xd4d5ce,bone=0xe6e1d3,
  yellow=0xfda525,bronze=0xad733c,white=0xffffff,red=0xb3111b
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),up=V(0,1,0)

// Smooth elliptical sections also support a superellipse profile for forged
// edges and hard armor. Normals follow both the section and longitudinal curve.
function sweep(g,color,sections,u,v,n=14,power=1){
  const vertices=[],centers=[]
  const f=a=>Math.sign(a)*Math.abs(a)**power
  for(const [center,rx,ry] of sections){
    centers.push(center)
    const ring=[]
    for(let i=0;i<n;i++){
      const a=i*tau/n
      ring.push(add(add(center,scale(u,rx*f(Math.cos(a)))),scale(v,ry*f(Math.sin(a)))))
    }
    vertices.push(ring)
  }
  const last=sections.length-1
  const normals=vertices.map((row,j)=>row.map((p,i)=>{
    const tan=sub(row[(i+1)%n],row[(i+n-1)%n])
    const lon=sub(vertices[Math.min(j+1,last)][i],vertices[Math.max(j-1,0)][i])
    const n0=unit(cross(tan,lon))
    return dot(n0,sub(p,centers[j]))<0?scale(n0,-1):n0
  }))
  for(let j=0;j<last;j++)for(let i=0;i<n;i++){
    const k=(i+1)%n,a=vertices[j],b=vertices[j+1],na=normals[j],nb=normals[j+1]
    g.face(color,[a[i],a[k],b[k],b[i]],add(na[i],na[k]),null,[na[i],na[k],nb[k],nb[i]])
  }
  g.face(color,vertices[0],sub(centers[0],centers[1]))
  g.face(color,vertices[last],sub(centers[last],centers[last-1]))
}
function loft(g,color,rows,axis=2,n=16,power=.85){
  sweep(g,color,rows.map(([t,x,h,w,d])=>[axis===2?[x,h,t]:[x,t,h],w,d]),X,axis===2?Y:Z,n,power)
}
function span(g,color,a,b,r1,r2,n=10){
  const dir=unit(sub(b,a)),u=unit(cross(dir,Math.abs(dir[2])>.928?Y:Z)),v=unit(cross(dir,u))
  sweep(g,color,[[a,r1*.72,r1*.79],[mix(a,b,.12),r1,r1],[mix(a,b,.54),(r1+r2)*.49,(r1+r2)*.538],
    [mix(a,b,.92),r2,r2],[b,r2*.74,r2*.76]],u,v,n)
}
function round(g,color,pos,x,y,z,n=12){
  const sections=[-.984,-.79,-.415,0,.415,.79,.984].map(f=>{
    const a=Math.sqrt(1-f*f)
    return [add(pos,[0,y*f,0]),x*a,z*a]
  })
  sweep(g,color,sections,X,Z,n)
}
function ring(g,color,center,r,thickness,n=18,axis=X){
  const u=axis===X?Y:X,v=axis===Z?Y:Z
  const p=a=>add(add(center,scale(u,r*Math.sin(a))),scale(v,r*Math.cos(a)))
  for(let j=0;j<n;j++)g.tube(color,p(j*tau/n),p((j+1)*tau/n),thickness,5,thickness,false)
}
function forkSpring(g,a,b,r,n=5){
  const u=unit(cross(sub(b,a),X)),v=unit(cross(u,sub(b,a)))
  let last
  for(let i=0;i<=n*8;i++){
    const t=i/(n*8),angle=t*tau*n
    const p=add(add(mix(a,b,t),scale(u,r*Math.sin(angle))),scale(v,r*Math.cos(angle)))
    if(i)g.tube(0xbe882f,last,p,.008,5,.008,false)
    last=p
  }
}

function wheelAssembly(parent,r,w,front,offroad,hero,k){
  const {batch,alloy}=k
  const wheel=k.kit.rim||0,neon=k.id===24
  offroad=k.kit.tire===2||!k.kit.tire&&offroad
  const spinner=new THREE.Group(),g=batch(hero),tire=batch(hero)
  parent.add(spinner)
  const edge=w*.5,steps=hero?48:24,inside=offroad?.673:.726
  const p=(x,d,a)=>[x,d*r*Math.sin(a),d*r*Math.cos(a)]
  for(let i=0;i<steps;i++){
    const f=tau/steps,a=f*i,b=a+f
    for(const s of signs){
      const shape=offroad?
        [[0,.959],[.488,.954],[.812,.936],[.947,.899],[1,.819],[.966,.767],[.879,inside]]:
        [[0,.996],[.367,.989],[.673,.965],[.897,.918],[1,.855],[.983,.811],[.919,inside]]
      const facets=hero?shape:shape.filter((_,k)=>k%2===0)
      for(let j=0;j<facets.length-1;j++){
        const [x,d]=facets[j],[x1,d1]=facets[j+1],t=(a+b)*.5
        const norm=unit([s*(d-d1)*r,(x1-x)*edge*Math.sin(t),(x1-x)*edge*Math.cos(t)])
        const ns=(angle,k)=>{
          const [v,z]=facets[Math.max(k-1,0)],[v1,z1]=facets[Math.min(k+1,facets.length-1)]
          return unit([s*(z-z1)*r,(v1-v)*edge*Math.sin(angle),(v1-v)*edge*Math.cos(angle)])
        }
        tire.face(j===0?0x202124:0x1c1d21,[p(edge*x*s,d,a),p(edge*x*s,d,b),p(edge*x1*s,d1,b),p(edge*x1*s,d1,a)],norm,
          null,hero?[ns(a,j),ns(b,j),ns(b,j+1),ns(a,j+1)]:null)
      }
      const ll=.901*edge*s,q=inside
      const rim=[[ll,q+.011,0x35393b],[ll,q-.013,offroad?0x9f753f:0x94161d],[ll,q-.031,0x66696b],[ll*.822,q-.055,0x2a3036],[0,q-.073,0x15191e]]
      for(let j=0;j<rim.length-1;j++){
        const [x,d,col]=rim[j],[xx,dd]=rim[j+1]
        g.face(col,[p(x,d,a),p(x,d,b),p(xx,dd,b),p(xx,dd,a)],unit([s*(d-dd)*r,Math.abs(x-xx)*Math.sin(tau*.5+a),Math.abs(x-xx)*Math.cos(tau*.5+a)]))
      }
      if(offroad){
        const base=a+(s===1?0:f*.49),top=[p(s*edge*.031,1.005,base),p(s*edge*.53,1.004,base+.14*f),
          p(s*edge*.53,1.003,base+.869*f),p(s*edge*.031,1.006,base+.727*f)]
        tire.face(0x303134,top,p(0,1,a))
        tire.face(0x202124,[top[0],top[1],p(s*edge*.53,.947,base+.14*f),p(s*edge*.031,.948,base)],p(0,1,a-1.57))
        const shoulder=[p(s*edge*.611,.988,base+.288*f),p(s*edge*.974,.957,base+.367*f),p(s*edge*.974,.957,base+f),p(s*edge*.611,.988,base+.967*f)]
        tire.face(0x2b2c2d,shoulder,p(0,1,a))
        tire.face(0x232428,[shoulder[1],shoulder[2],p(s*edge,.88,base+f),p(s*edge,.88,base+.367*f)],[s,0,0])
        if(hero)tire.face(0x151719,[shoulder[0],shoulder[1],p(s*edge,.871,base+.351*f),p(s*edge*.594,.931,base+.283*f)],p(0,1,a-1.57))
      }else if(hero){
        const t=a+(s===1?0:.051)
        tire.face(0x0d0e10,[p(s*edge*.119,.998,t),p(s*edge*.676,.969,t+.041),p(s*edge*.676,.971,t+.063),p(s*edge*.119,.998,t+.015)],p(0,1,a))
        tire.face(0x0a0c0e,[p(s*edge*.694,.965,t+.043),p(s*edge*.889,.921,t+.101),p(s*edge*.889,.921,t+.124),p(s*edge*.694,.965,t+.069)],p(0,1,a))
      }
      if(hero&&i%24<7){
        tire.face(i%24===0?0xa38f71:0x5b5c5b,[p(s*edge*1.005,.806,a),p(s*edge*1.005,.806,a+f*.737),p(s*edge*1.005,.856,a+f*.788),p(s*edge*1.005,.856,a+.006)],[s,0,0])
      }
    }
  }
  const spokes=[offroad?(hero?27:18):8,5,14,9][wheel]
  for(const s of signs){
    if(neon||wheel===3){
      ring(g,neon?0x00dffa:bronze,[s*edge*.963,0,0],(inside-.029)*r,.014,hero?32:20)
      for(let j=0;j<12;j++)g.tube(silver,p(s*edge*.924,inside-.029,j*tau/12),p(s*edge*1.11,inside-.029,j*tau/12),.007,6)
    }
    if(neon)g.tube(ink,[s*edge*.524,0,0],[s*edge*.493,0,0],r*(inside-.05),24)
    for(let j=0;j<spokes;j++){
      const a=j*tau/spokes
      if(wheel===2||neon)g.face(neon?0x19d7f0:silver,[p(s*edge*.77,.143,a),p(s*edge*.76,.143,a+.26),p(s*edge*.65,inside-.04,a+.48),p(s*edge*.76,inside-.04,a+.31)],[s,0,0])
      else if(offroad&&!wheel)g.tube(steel,p(s*edge*.477,.183,a),p(s*edge*.522,inside-.041,a+s*.364),hero?.005:.007,5,.005,false)
      else{
        for(const d of signs){
          const u=p(s*edge*.686,.147,a),v=p(s*edge*.446,.386,a+d*.102),z=p(s*edge*.643,inside-.044,a+d*.184)
          g.tube(wheel===1?bronze:0x4c535d,u,v,.021,6,.012)
          g.tube(0x343b43,v,z,.014,6,.017)
        }
      }
    }
    const rotorX=(edge+.003)*s
    if(front||s===1){
      const n=hero?32:16,outer=front?.446:.359
      for(let j=0;j<n;j++){
        const a=tau*j/n,b=tau*(j+1)/n
        const inner=outer-.131
        g.face(0x868887,[p(rotorX,outer,a),p(rotorX,outer,b),p(rotorX,inner,b),p(rotorX,inner,a)],[s,0,0])
        if(j%4===0)g.tube(0x595b5e,p(rotorX,inner+.035,a),p(rotorX,.111,a+.18),.013,5)
        if(hero){
          const loc=p(rotorX+s*.001,outer-.055,a)
          g.face(0x141519,Array.from({length:6},(_,j)=>add(loc,[0,.005*Math.sin(j*tau/6),.005*Math.cos(j*tau/6)])),[s,0,0])
        }
      }
    }else{
      g.tube(0x65594b,[-edge,0,0],[-edge-.016,0,0],r*.344,18)
      g.tube(coal,[-edge-.017,0,0],[-edge-.018,0,0],r*.273,18)
      if(hero)for(let i=0;i<24;i++)g.tube(steel,p(-edge-.011,.319,i*tau/24),p(-edge-.011,.362,i*tau/24),.012,5)
    }
  }
  g.tube(grey,[-edge-.023,0,0],[edge+.023,0,0],.064,hero?14:8)
  g.tube(steel,[-edge-.032,0,0],[edge+.032,0,0],.032,8)
  g.build(spinner,alloy(.788,.451,.19),hero)
  tire.build(spinner,alloy(.034,.981,.621,1.85),hero)
  return spinner
}

// Arm bones are solved against both moving grips. The hip pivot, elbows and
// cervical joint respond separately to throttle, braking and steering.
function makeRider(shell,steering,bar,offroad,hero,color,k){
  const {batch,strip,alloy,armor,skin}=k
  const hips=new THREE.Group(),upper=new THREE.Group(),head=new THREE.Group()
  const hipsY=offroad?1.014:.891,hipsZ=offroad?.168:.223
  hips.position.set(0,hipsY,hipsZ);shell.add(hips);hips.add(upper);upper.add(head)
  const jacket=batch(hero),legs=batch(hero),helmet=batch(hero),visor=batch(hero),gloves=batch(hero)
  const cloth=alloy(.061,.976,.603,2.214),leather=alloy(.137,.762,.373,2.041)
  const driver=k.kit.driver||0
  const coat=[offroad?0x5b513f:0x171b22,0xe3e1da,0x535643,0x101419][driver],
    trim=[offroad?0x9b7856:color,color,0x8e815c,0x263344][driver],
    stripe=[offroad?0xc2aa7c:bone,red,0x1d2019,0x24cedd][driver],
    suit=[offroad?0x373a35:0x171a20,0x272b31,0x414339,0x101214][driver]
  const n=hero?18:12
  const shoulders=.464,neck=.552
  // Curved armored jacket, padded waist, ribs, and dedicated spinal protector.
  loft(jacket,coat,[
    [-.061,0,.002,.131,.086],[.023,0,.005,.168,.104],[.136,0,-.013,.152,.108],
    [.226,0,-.018,.171,.118],[.366,0,-.028,.208,.133],[.438,0,-.009,.231,.118],
    [.493,0,.006,.198,.103],[.521,0,.005,.104,.083]
  ],1,n,.854)
  loft(jacket,black,[[.012,0,0,.16,.103],[.039,0,.002,.175,.119],[.089,0,.001,.171,.117],[.099,0,0,.147,.106]],1,n,.767)
  loft(jacket,suit,[[.492,0,0,.113,.09],[.529,0,.008,.109,.091],[.581,0,.006,.093,.092]],1,n)
  jacket.tube(black,[0,.542,0],[0,.622,0],.081,n)
  jacket.tube(trim,[0,.511,0],[0,.526,0],.11,n)
  for(const s of signs){
    const seam=[[s*.119,.115,.071],[s*.153,.232,.057],[s*.188,.367,.061],[s*.17,.469,.074],[s*.1,.494,.083]]
    strip(jacket,trim,seam,.027,7)
    if(hero)strip(jacket,stripe,seam.map(v=>add(v,[s*.017,0,.012])),.008,5)
    jacket.tube(black,[s*.069,.079,.116],[s*.119,.178,.099],.023,7)
    round(jacket,trim,[s*.206,.442,.017],.094,.093,.109,n)
    round(jacket,offroad?0x3c3b35:ink,[s*.232,.466,.015],.089,.078,.099,n)
    strip(jacket,stripe,[[s*.116,.478,.071],[s*.172,.498,.079],[s*.237,.49,.108],[s*.289,.467,.082]],.01,6)
    if(hero){
      for(const row of [.034,.076]){
        jacket.box(0x444749,s*.11,row,.093,.041,.013,.028)
      }
      jacket.tube(0x89817a,[s*.228,.449,.102],[s*.228,.449,.121],.008,6)
    }
  }
  if(offroad){
    loft(jacket,0x2d312d,[[.119,0,.112,.103,.057],[.176,0,.139,.161,.084],[.417,0,.147,.159,.078],[.494,0,.122,.103,.053]],1,n,.462)
    armor(jacket,0x4a493c,[[.18,0,.297,.264,.216,.038],[.243,0,.299,.23,.197,.028]])
    for(const s of signs){
      strip(jacket,0x191d1b,[[s*.096,.108,.103],[s*.122,.19,.228],[s*.119,.403,.223],[s*.087,.499,.147]],.021,6)
      jacket.box(0x807355,s*.113,.212,.242,.051,.041,.021)
    }
    for(let i=0;i<4;i++)jacket.box(0x34362f,0,.231+i*.043,.246,.197,.013,.014)
    jacket.box(0x98846a,0,.383,.248,.096,.037,.008)
    if(hero)strip(jacket,0x242525,[[.113,.449,.15],[.153,.564,.112],[.176,.582,.021],[.205,.472,-.073],[.147,.301,-.137]],.012,6)
  }else{
    loft(jacket,ink,[[.104,0,.107,.04,.021],[.204,0,.112,.079,.04],[.369,0,.123,.137,.077],[.445,0,.115,.121,.056],[.505,0,.091,.087,.026]],1,n,.712)
    for(let j=0;j<7;j++){
      const y=.181+j*.041,z=.146+.047*Math.sin((j+.25)*.381)
      const width=.091+j*.013
      armor(jacket,j===5?trim:0x343941,[[z-.017,0,y,width+.036,.038,.009],[z+.011,0,y,width,.026,.008]])
    }
    for(const s of signs)strip(jacket,stripe,[[s*.071,.173,.129],[s*.11,.292,.148],[s*.143,.394,.156],[s*.148,.461,.117]],.012,6)
  }
  jacket.build(upper,cloth,hero)

  // The seat fixes the hips, with toes facing forward over the gear lever
  // and brake pedal. Thighs and shins are separate tailored volumes.
  loft(legs,suit,[[-.097,0,.016,.131,.106],[-.046,0,.009,.159,.142],[.048,0,.004,.161,.118]],1,n)
  for(const s of signs){
    const hip=[s*.117,-.027,-.004]
    const knee=[s*(offroad?.244:.238),offroad?-.295:-.241,offroad?-.332:-.372]
    const ankle=[s*(offroad?.236:.237),offroad?-.492:-.418,offroad?-.016:.014]
    const hinge=[s*.259,knee[1]+.031,knee[2]+.022]
    span(legs,suit,hip,knee,.113,.082,n)
    span(legs,0x181a1b,knee,ankle,.084,.063,n)
    round(legs,coal,knee,.091,.093,.097,n)
    round(legs,offroad?0x685744:trim,hinge,.066,.094,.084,n)
    const cap=add(hinge,[s*.044,.006,-.018])
    round(legs,ink,cap,.038,.065,.061,10)
    const seam=[[s*.179,.016,.038],add(mix(hip,knee,.337),[s*.106,.027,.014]),add(mix(hip,knee,.788),[s*.091,.025,.012]),add(knee,[s*.068,.025,0])]
    strip(legs,trim,seam,.019,7)
    if(hero)strip(legs,stripe,seam.map(p=>add(p,[0,-.018,.01])),.008,5)
    const calf=mix(knee,ankle,.438)
    span(legs,0x25282b,calf,ankle,.083,.061,12)
    for(let i=0;i<3;i++){
      const t=.587+.151*i
      legs.tube(i===1?trim:0x141619,mix(knee,ankle,t),mix(knee,ankle,t+.047),.082-i*.006,10,.08-i*.006)
    }
    const [x,y,z]=ankle
    const boot=[[z-.177,x,y-.048,.049,.027],[z-.143,x,y-.045,.072,.044],[z-.044,x,y-.023,.078,.064],[z+.021,x,y,.073,.076],[z+.066,x,y-.017,.062,.054]]
    loft(legs,offroad?0x363330:0x18191d,boot,2,12,.69)
    loft(legs,black,boot.map(([d,a])=>[d,a,y-.081,.067,.017]),2,10,.572)
    legs.tube(trim,[x+s*.061,y,z],[x+s*.079,y,z],.031,9)
    legs.tube(steel,[x+s*.079,y,z],[x+s*.084,y,z],.014,7)
    if(hero)for(let i=0;i<3;i++)legs.box(0x444645,x,y-.006+i*.007,z-.121+i*.022,.091,.013,.009)
  }
  legs.build(hips,leather,hero)

  // Full-face helmet with a curved mirrored shield, chin bar, ear fittings,
  // exhaust ports, rear graphics and a protective peak on the trail model.
  head.position.set(0,neck+.137,.053)
  const shellColor=[offroad?0x333735:0xe4e4df,color,0x535a3b,0x161b23][driver]
  const horizontal=[
    [-.145,0,.004,.091,.111],[-.12,0,-.009,.127,.144],[-.071,0,-.011,.142,.16],
    [.017,0,.004,.147,.166],[.083,0,.011,.132,.149],[.13,0,.016,.091,.104],[.151,0,.013,.047,.061],[.155,0,.012,.014,.026]
  ]
  loft(helmet,shellColor,horizontal,1,hero?26:14)
  loft(helmet,ink,[[-.151,0,.006,.088,.109],[-.137,0,-.004,.126,.136],[-.128,0,-.004,.124,.139]],1,n)
  const glassRows=[]
  for(let j=0;j<=n;j++){
    const a=2.752*(j/n-.5),f=Math.cos(a),q=Math.sin(a)
    glassRows.push([[.137*q,-.067+.036*(1-f),-.181*f-.007],[.151*q,-.011,-.18*f-.008],[.144*q,.054+.017*f,-.164*f-.013]])
  }
  skin(visor,offroad?0x54351a:0x173445,glassRows,NZ)
  strip(helmet,black,glassRows.map(row=>row[0]),.008,6)
  strip(helmet,ink,glassRows.map(row=>row[2]),.009,6)
  loft(helmet,offroad?0x242823:trim,[[-.137,0,-.083,.112,.073],[-.107,0,-.112,.121,.069],[-.077,0,-.111,.108,.071]],1,n,.698)
  armor(helmet,black,[[-.191,0,-.112,.092,.032,.011],[-.176,0,-.11,.115,.048,.014]])
  for(const s of signs){
    helmet.tube(ink,[s*.121,.007,-.039],[s*.156,.007,-.039],.036,12)
    helmet.tube(steel,[s*.156,.007,-.039],[s*.161,.007,-.039],.018,9)
    const racingLine=[]
    for(let i=0;i<=12;i++){
      const a=-.601+i*.204
      racingLine.push([s*(.049+.014*Math.cos(a)),.154*Math.sin(a)-.004,.012+.161*Math.cos(a)])
    }
    strip(helmet,trim,racingLine,.026,8)
    strip(helmet,ink,racingLine.map(p=>add(p,[s*.022,0,0])),.008,6)
    strip(helmet,ink,[[s*.144,.042,.013],[s*.123,.061,.084],[s*.094,.049,.13],[s*.063,.011,.157]],.012,7)
    strip(helmet,trim,[[s*.145,-.057,-.039],[s*.132,-.023,.053],[s*.089,-.038,.141]],.018,6)
    helmet.box(0x181a1b,s*.034,-.064,.156,.051,.012,.022)
  }
  if(offroad){
    armor(helmet,0x333732,[[-.262,0,.082,.236,.014,.005],[-.176,0,.106,.301,.014,.006],[-.052,0,.099,.311,.024,.009]])
    for(const s of signs)helmet.tube(black,[s*.144,.084,-.127],[s*.146,.029,-.044],.011,6)
  }else armor(helmet,ink,[[.126,0,.052,.203,.044,.011],[.185,0,.046,.242,.018,.008]])
  helmet.build(head,alloy(.273,.314,.087,2.08),hero)
  visor.build(head,new THREE.MeshPhysicalMaterial({color:offroad?0x59432b:0x25394a,roughness:.114,metalness:.71,clearcoat:1,clearcoatRoughness:.068,envMapIntensity:1.824}),hero)

  const arms=[]
  for(const s of signs){
    const hand=[s*bar[0],bar[1],bar[2]]
    round(gloves,ink,hand,.055,.049,.067,10)
    const [x,y,z]=hand
    for(let i=0;i<4;i++){
      const d=(i-1.5)*.021
      gloves.tube(0x282b30,[x+d,y+.028,z-.013],[x+d,y-.009,z-.057],.012,7)
      gloves.tube(ink,[x+d,y-.009,z-.057],[x+d,y-.037,z-.033],.011,7)
    }
    gloves.tube(0x1e2025,[x-s*.041,y+.024,z+.021],[x-s*.057,y-.007,z-.026],.017,7)
    gloves.box(trim,x,y+.042,z+.001,.079,.012,.024)
    const bicep=new THREE.Group(),forearm=new THREE.Group()
    hips.add(bicep,forearm)
    const top=batch(hero),bottom=batch(hero)
    const shoulder=[s*.215,shoulders,.009]
    span(top,coat,[0,0,0],[0,.306,0],.077,.059,10)
    top.tube(trim,[0,.081,0],[0,.131,0],.078,12,.073)
    top.tube(stripe,[0,.14,0],[0,.158,0],.072,12,.069)
    round(top,ink,[0,.309,0],.069,.074,.071)
    span(bottom,suit,[0,-.009,0],[0,.279,0],.061,.043,10)
    bottom.tube(trim,[0,.038,0],[0,.146,0],.063,10,.055)
    bottom.tube(0x17191e,[0,.19,0],[0,.273,0],.053,10,.048)
    bottom.tube(stripe,[0,.21,0],[0,.225,0],.055,10)
    top.build(bicep,cloth,hero);bottom.build(forearm,leather,hero)
    arms.push({s,bicep,forearm,shoulder:V(...shoulder),hand:V(...hand)})
  }
  const hands=gloves.build(steering,leather,hero)
  const loose=batch(hero)
  round(loose,ink,[0,.299,0],.053,.074,.054,10)
  const mitten=loose.build(arms[0].forearm,leather,hero),second=mitten.clone()
  arms[1].forearm.add(second)
  const a=V(),b=V(),elbow=V(),dir=V(),pole=V(),delta=V()
  function place(group,start,end,len){
    group.position.copy(start)
    delta.subVectors(end,start)
    group.scale.y=delta.length()/len
    group.quaternion.setFromUnitVectors(up,delta.normalize())
  }
  return function pose(t,speed,steer,lean,transfer,bodyHeight,fall,dead){
    hands.visible=fall===0
    mitten.visible=second.visible=fall>0
    hips.visible=!dead||fall<1.78
    const rise=Math.min(1,fall*2.7),flip=Math.min(1,fall*1.6)
    if(dead){
      // Inverse bike bank keeps the rider on a separate ballistic path, then
      // resting against the road when the wheels roll over onto their side.
      const bank=shell.parent.rotation.z,x=-1.676*flip
      const y=hipsY*(1-flip)+.267*flip+2.03*flip*(1-flip)-shell.parent.position.y
      hips.position.set(x*Math.cos(bank)+y*Math.sin(bank),y*Math.cos(bank)-x*Math.sin(bank)-bodyHeight,hipsZ+.812*flip)
      hips.rotation.set(.237*flip,.433*flip,1.581*flip-bank,'ZYX')
    }else{
      hips.position.set(.643*rise,hipsY+.54*Math.sin(flip*Math.PI)-.098*flip,hipsZ+.812*flip)
      hips.rotation.set(1.05*flip,.671*flip,-1.37*flip)
    }
    const leanForward=(offroad?-.351:-.626)-speed*(offroad?.173:.178)+transfer*.53+Math.sin(t*2.744)*.009
    upper.rotation.set(leanForward,steer*.047,lean*.238,'ZXY')
    head.rotation.set(-leanForward*.851+.032,steer*.347,-lean*.536,'ZYX')
    for(const arm of arms){
      a.copy(arm.shoulder).applyQuaternion(upper.quaternion)
      b.copy(arm.hand).applyQuaternion(steering.quaternion).add(steering.position)
      b.y-=bodyHeight+hipsY;b.z-=hipsZ
      b.lerp(delta.set(arm.s*.532,.108,-.28),rise)
      dir.subVectors(b,a)
      const dist=Math.max(.001,dir.length())
      dir.normalize()
      const along=(.306**2-.279**2+dist*dist)/(2*dist)
      pole.set(.664*arm.s,-.658,.491)
      pole.addScaledVector(dir,-pole.dot(dir)).normalize()
      elbow.copy(a).addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,.306**2-along**2)))
      place(arm.bicep,a,elbow,.306)
      place(arm.forearm,elbow,b,.279)
    }
  }
}

// Engine, swingarm, support frame, front steering assembly and drive train.
function runningGear(v){
  const {offroad,hero,r,wb,bar,k,color,steering,frame,body,trim,tail,light,paint,metal,bright}=v
  const {strip,armor,batch}=k,dy=offroad?.081:0
  const fork=batch(hero),fender=batch(hero),locks=batch(hero)
  const [gx,gy,gz]=bar
  const rr=r+.046
  const wheelArch=[]
  for(let i=0;i<=16;i++){
    const a=offroad?-.783+.393*i/16:-1.044+1.743*i/16
    const width=offroad?.139:.123
    wheelArch.push([[-width,rr*Math.cos(a)-.019,rr*Math.sin(a)],
      [-width*.871,rr*Math.cos(a)+.002,rr*Math.sin(a)],
      [0,rr*Math.cos(a)+.018,rr*Math.sin(a)],[width*.871,rr*Math.cos(a)+.002,rr*Math.sin(a)],
      [width,rr*Math.cos(a)-.019,rr*Math.sin(a)]])
  }
  k.skin(fender,color,wheelArch,Y)
  for(const s of signs){
    const norm=[s,0,0]
    const b=[s*.141,0,0],u=[s*.143,gy-.055,gz-.013]
    const bottom=mix(b,u,.109),top=mix(b,u,.603)
    fork.tube(ink,add(b,[0,-.061,-.013]),top,.049,12,.044)
    locks.tube(0x92979c,bottom,top,.041,12)
    fork.tube(0x282e33,top,u,.049,14,.039)
    locks.tube(offroad?0x797975:0xc79549,mix(b,u,.328),u,.034,12)
    for(const t of [.261,.343,.584,.879,.977]){
      const a=mix(b,u,t)
      fork.tube(t>.6?steel:0x272b2f,a,add(a,[0,.027,.009]),.053,10)
    }
    fork.tube(steel,add(b,[s*.016,0,0]),add(b,[s*.059,0,0]),.038,10)
    fork.tube(ink,add(b,[s*.052,0,0]),add(b,[s*.06,0,0]),.023,8)
    fork.tube(offroad?0x915c35:0xb11e1e,[s*.121,.014,.134],[s*.121,.133,.071],.041,9)
    strip(fork,black,[[s*.127,.113,.144],[s*.143,.291,.156],[s*.166,.406,.119],u],.008,6)
    if(hero){
      fender.face(color,[[s*.142,.169,.049],[s*.145,.231,.117],[s*.123,.373,.122],[s*.121,.353,-.084]],norm)
      for(const z of [.041,.076]){
        fork.tube(steel,[s*.143,.244,z],[s*.154,.245,z],.011,6)
      }
    }
    // Clip-ons or raised bars, clutch levers and separate control housings.
    const handle=[s*gx,gy,gz]
    strip(fork,coal,[u,[s*(gx-.144),gy-.041,gz-.073],[s*(gx-.064),gy,gz-.032],handle],.022,8)
    fork.tube(black,[s*(gx-.081),gy,gz-.009],[s*(gx+.078),gy,gz+.009],.022,10)
    locks.tube(steel,[s*(gx+.078),gy,gz+.009],[s*(gx+.101),gy,gz+.009],.024,9)
    fork.box(ink,s*(gx-.097),gy+.016,gz-.041,.051,.056,.062)
    fork.box(0xb72d1a,s*(gx-.096),gy+.042,gz-.027,.025,.018,.019)
    strip(locks,chrome,[[s*(gx-.088),gy-.009,gz-.054],[s*(gx-.039),gy-.023,gz-.086],[s*(gx+.079),gy-.019,gz-.075]],.008,6)
    if(offroad){
      strip(fork,coal,[[s*(gx+.077),gy,gz],[s*(gx+.103),gy+.012,gz-.13],[s*(gx-.081),gy+.012,gz-.161]],.017,6)
      armor(fender,color,[[gz-.168,s*gx,gy,.218,.088,.021],[gz-.14,s*gx,gy,.235,.079,.026]])
    }
    const mirrorX=offroad?.478:.459
    fork.tube(0x1e2025,[s*(gx-.087),gy+.023,gz-.051],[s*mirrorX,gy+.119,gz-.181],.014,8)
    armor(fork,0x15181c,[[gz-.223,s*mirrorX,gy+.137,.079,.061,.014],[gz-.148,s*mirrorX,gy+.142,.139,.081,.017]])
    locks.box(0x8c979d,s*mirrorX,gy+.142,gz-.144,.108,.063,.01)
    // Rear axle, double-sided swingarm and frame rails.
    const swingA=[s*.159,r+.061,.063],swingB=[s*.164,r,.859+(wb-.859)]
    armor(frame,offroad?0x36393a:0x272b31,[[swingA[2],swingA[0],swingA[1],.094,.139,.023],[.538,s*.173,r+.071,.082,.108,.019],[wb+.068,s*.159,r,.066,.071,.016]])
    locks.tube(steel,[s*.108,.051,0],[s*.133,.051,0],.024,9)
    trim.tube(0x55595e,[s*.167,r,wb],[s*.211,r,wb],.048,10)
    trim.tube(ink,[s*.196,r,wb],[s*.218,r,wb],.027,8)
    const strutA=[s*.146,r+.077,.593],strutB=[s*.146,.776+dy,.258]
    frame.tube(0x25282b,strutA,strutB,.03,10)
    if(hero)forkSpring(frame,strutA,strutB,.046,7)
    else frame.tube(0x937134,mix(strutA,strutB,.32),mix(strutA,strutB,.84),.038,7)
    const rail=offroad?0x736047:0x44484e
    strip(frame,rail,[[s*.141,.767+dy,-.546],[s*.191,.691+dy,-.309],[s*.179,r+.071,.137],[s*.147,.729+dy,.178],[s*.138,.843+dy,.787]],.031,9)
    strip(frame,0x24292c,[[s*.172,r+.063,.116],[s*.167,r+.046,.301],[s*.12,.794+dy,.612]],.024,7)
    frame.tube(0x202327,[s*.164,.722+dy,.014],[s*.169,.669+dy,.346],.027,8)
    const footY=offroad?.423:.378,footZ=offroad?.152:.237
    trim.tube(steel,[s*.131,footY+.03,footZ-.051],[s*.311,footY,footZ],.023,8)
    trim.tube(ink,[s*.201,footY,footZ],[s*.293,footY,footZ],.027,9)
    trim.tube(steel,[s*.201,footY+.01,footZ],[s*.221,footY+.027,footZ-.145],.011,7)
    // Heat-stained headers blend into paired upswept silencers.
    const exX=s*(offroad?.277:.235),exY=offroad?.734:.67,exZ=offroad?1.125:1.008
    const header=[[s*.096,.561+dy,-.328],[s*.139,.406+dy,-.416],[s*.148,.301+dy,-.298],
      [s*.151,.272+dy,-.119],[s*.164,.283+dy,.228],[s*.199,.317+dy,.371],[exX,exY-.127,exZ-.359]]
    strip(trim,0x715b46,header,.031,10)
    const start=[exX,exY-.191,exZ-.496],end=[exX,exY,exZ]
    const can=(g,c,a,b,ra,rb=ra)=>g.tube(c,mix(start,end,a),mix(start,end,b),ra,hero?16:9,rb)
    can(trim,0x535353,0,.112,.049,.079)
    can(frame,offroad?0x454947:0x252a32,.095,.861,.082,.076)
    for(const a of [.123,.694,.842])can(trim,steel,a,a+.043,.084)
    can(trim,0x625e61,.885,.934,.081,.077)
    can(trim,0x464d62,.934,.982,.077,.068)
    can(trim,0x969da4,.982,1,.068,.064)
    can(frame,black,1,1.008,.057)
    can(frame,0x351b14,1.009,1.011,.036)
    if(hero)for(let j=0;j<3;j++){
      const a=mix(start,end,.219+j*.1)
      frame.tube(offroad?bronze:0x8c2121,add(a,[s*.081,-.022,0]),add(a,[s*.081,.027,.012]),.008,5)
    }
  }
  // Chain and sprocket live outside the rear tire with clearance for travel.
  const drive=[-.139,r+.041,.132],back=[-.139,r,wb]
  frame.tube(0x242425,[-.122,drive[1],.132],[-.166,drive[1],.132],.078,12)
  for(const s of signs){
    const a=add(drive,[0,s*.077,0]),b=add(back,[0,s*r*.342,0])
    frame.tube(0x171719,a,b,.018,7)
    if(hero)for(let j=0;j<21;j++){
      const z=mix(a,b,j/21)
      frame.tube(0x656159,z,add(z,[0,0,.019]),.019,6)
    }
  }
  fork.tube(0x36393d,[-.163,gy-.073,gz-.023],[.163,gy-.073,gz-.023],.046,9)
  armor(fork,ink,[[gz-.078,0,gy+.057,.181,.094,.023],[gz-.011,0,gy+.026,.164,.063,.017]])
  fork.box(0x34716f,0,gy+.038,gz-.006,.126,.041,.016)
  fork.build(steering,metal,hero);locks.build(steering,bright,hero);fender.build(steering,paint,hero)

  // Machined engine cases, raised cylinders, cooling fins and skid pan.
  armor(frame,0x24282c,[[-.382,0,.48+dy,.233,.271,.049],[-.147,0,.487+dy,.332,.369,.068],[.167,0,.498+dy,.291,.26,.061]])
  for(const s of signs){
    const x=s*.127
    const a=[x,.487+dy,-.111],b=[x,.742+dy,-.329]
    frame.tube(0x434547,a,b,.086,10)
    for(let i=0;i<7;i++)frame.tube(i%2?steel:0x323336,mix(a,b,.334+i*.084),mix(a,b,.377+i*.084),.096,10)
    const points=[[s*.143,.431+dy,-.025],[s*.168,.431+dy,-.025],[s*.19,.431+dy,-.025],[s*.199,.431+dy,-.025]]
    frame.tube(0x373a40,points[0],points[1],.137,16)
    frame.tube(0x1c1f24,points[1],points[2],.109,16)
    trim.tube(0x515355,points[2],points[3],.066,16)
    if(hero)for(let i=0;i<8;i++){
      const a=tau*i/8,p=[s*.168,.431+dy+.117*Math.cos(a),-.025+.117*Math.sin(a)]
      trim.tube(0x9ea0a1,p,add(p,[s*.011,0,0]),.009,6)
    }
    strip(frame,black,[[s*.153,.487+dy,-.254],[s*.211,.536+dy,-.244],[s*.207,.661+dy,-.313],[s*.137,.705+dy,-.376]],.009,6)
  }
  armor(frame,0x21242a,[[-.459,0,.333+dy,.242,.11,.027],[-.333,0,.266+dy,.291,.071,.024],[.118,0,.238+dy,.38,.064,.021]])
  for(let j=0;j<8;j++){
    const y=.434+dy+j*.029
    frame.box(0x343b3e,0,y,-.449,.324,.011,.036)
  }
}

// Sports fairings are cut around the engine. The trail chassis has a high
// mudguard, luggage frames, bash bars and external utility boxes.
function bodywork(v){
  const {offroad,hero,color,k,frame,body,trim,tail,light,glass,markers}=v
  const {armor,strip,skin}=k,dy=offroad?.081:0
  const rear=offroad?1.11:.997,ty=offroad?.992:.912,n=hero?22:14
  const accent=offroad?0x252a29:0xe9e9e4
  // Tank and saddle. Their profiles follow the rider's planted knees.
  loft(body,color,[[-.624,.0,.778+dy,.106,.088],[-.497,0,.819+dy,.186,.137],
    [-.309,0,.849+dy,.228,.161],[-.191,0,.834+dy,.221,.143],
    [-.069,0,.795+dy,.164,.094],[.077,0,.76+dy,.108,.056]],2,n,.78)
  trim.tube(steel,[0,.991+dy,-.294],[0,1.012+dy,-.294],.067,16)
  frame.tube(0x191c20,[0,1.012+dy,-.294],[0,1.018+dy,-.294],.052,16)
  loft(frame,0x151619,[[-.063,0,.754+dy,.113,.029],[.067,0,.754+dy,.155,.05],[.241,0,.743+dy,.182,.056],
    [.354,0,.766+dy,.184,.073],[.473,0,.823+dy,.161,.079],[.712,0,.86+dy,.144,.054],[.789,0,.863+dy,.131,.039]],2,n,.726)
  if(hero)for(let i=0;i<5;i++){
    const z=.469+i*.057
    frame.tube(0x272829,[-.108,.902+dy,z],[.108,.902+dy,z],.007,6)
  }
  loft(body,color,[[.317,0,.751+dy,.154,.059],[.443,0,.788+dy,.198,.079],
    [.649,0,.822+dy,.221,.095],[rear-.064,0,ty-.017,.181,.074],[rear,0,ty,.149,.038]],2,n,.713)
  armor(frame,black,[[rear-.082,0,ty-.02,.34,.103,.026],[rear+.014,0,ty,.311,.072,.022]])
  if(offroad){
    tail.box(white,0,ty,rear+.023,.217,.044,.017)
    for(let i=-4;i<=4;i++)frame.box(ink,i*.024,ty,rear+.034,.005,.044,.006)
  }else{
    for(const s of signs)strip(tail,white,[[s*.012,ty-.018,rear+.029],[s*.128,ty+.009,rear+.023],[s*.189,ty+.031,rear-.056]],.014,7)
  }
  // Slim mudguard behind the rear tread and split LED indicators.
  const skirt=[]
  for(let i=0;i<=10;i++){
    const a=1.189+i*.174
    const y=v.r-(v.r+.054)*Math.cos(a),z=v.wb+(v.r+.054)*Math.sin(a)
    skirt.push([[-.129,y,z-.011],[0,y+.021,z+.009],[.129,y,z-.011]])
  }
  skin(frame,0x1d2125,skirt,[0,.6,1])
  const pz=v.r+v.wb+.059
  for(const s of signs){
    strip(frame,0x181a1d,[[s*.183,v.r,v.wb],[s*.164,v.r+.111,pz-.123],[s*.108,v.r+.151,pz]],.016,6)
    frame.tube(black,[s*.093,ty-.066,rear-.053],[s*.243,ty-.064,rear-.012],.013,7)
    frame.tube(black,[s*.219,ty-.064,rear-.013],[s*.276,ty-.064,rear],.024,7)
    markers.box(white,s*.25,ty-.064,rear+.019,.049,.016,.009)
  }
  armor(frame,0x191b1d,[[pz-.031,0,v.r+.169,.233,.124,.013],[pz,0,v.r+.16,.23,.118,.016]])
  trim.box(0x777871,0,v.r+.161,pz+.004,.204,.091,.007)
  for(let j=0;j<6;j++)frame.box(black,(j-2.5)*.026,v.r+.157,pz+.011,j%2?.014:.009,.049,.005)
  if(offroad){
    // Bronze tank guards and reinforced radiator shrouds.
    loft(body,color,[[-1.224,0,.96,.092,.03],[-1.119,0,.934,.162,.061],[-.867,0,.911,.196,.046],[-.691,0,.876,.143,.049]],2,n,.69)
    armor(frame,0x242729,[[-1.041,0,1.04,.316,.171,.039],[-.901,0,1.065,.421,.198,.041],[-.667,0,1.034,.374,.192,.041]])
    armor(glass,0x293740,[[-.88,0,1.129,.347,.104,.037],[-.761,0,1.208,.314,.129,.033],[-.602,0,1.311,.298,.05,.024]])
    for(const s of signs){
      const x=s*.104
      trim.tube(0x848682,[x,1.043,-1.021],[x,1.049,-1.079],.091,16)
      frame.tube(black,[x,1.049,-1.079],[x,1.05,-1.087],.082,16)
      light.tube(white,[x,1.05,-1.087],[x,1.05,-1.094],.067,16)
      glass.tube(0x40525c,[x,1.05,-1.094],[x,1.05,-1.097],.048,16)
      light.tube(white,[x,1.05,-1.097],[x,1.05,-1.101],.032,12)
      strip(frame,coal,[[s*.158,.642,-.478],[s*.274,.708,-.447],[s*.292,.854,-.229],[s*.264,.918,-.371],[s*.19,.973,-.499]],.026,9)
      armor(body,color,[[-.643,s*.166,.896,.093,.132,.029],[-.423,s*.212,.828,.087,.248,.041],[-.206,s*.204,.855,.057,.131,.022]])
      for(let j=0;j<4;j++)frame.box(0x14191c,s*.259,.79+.025*j,-.39,.012,.014,.1)
      // Two waterproof cases with buckles, folded roll and side reflectors.
      if(k.id===23)continue
      const ax=s*.293
      armor(frame,0x323635,[[.412,ax,.896,.171,.193,.041],[.468,ax,.907,.215,.247,.037],[.94,ax,.953,.212,.231,.041],[.981,ax,.953,.158,.183,.022]])
      armor(frame,0x4a4b41,[[.451,ax,1.023,.211,.061,.017],[.951,ax,1.064,.212,.075,.016]])
      for(const z of [.512,.883]){
        frame.box(black,ax,.93+(z-.512)*.082,z,.231,.28,.038)
        trim.box(0x7d7a67,ax+s*.118,.976,z,.014,.063,.034)
      }
      markers.box(white,ax,.981,.991,.098,.021,.011)
      frame.box(0x15191a,ax,.926,.989,.106,.044,.018)
      trim.tube(0x5d5c56,[ax-s*.043,.929,.998],[ax+s*.043,.929,.998],.009,6)
      frame.tube(0x34362f,[ax,.997,.39],[ax,.982,.414],.032,8)
    }
    for(let j=0;j<3;j++)frame.tube(0x262925,[-.211,1.002+j*.041,-1.107],[.211,1.002+j*.041,-1.107],.007,5)
    if(k.id!==23){
      frame.tube(0x343a36,[-.222,1.068,.805],[.222,1.068,.805],.078,16)
      for(const s of signs)frame.tube(black,[s*.112,1.068,.805],[s*.149,1.068,.805],.083,12)
      frame.tube(ink,[.375,1.017,.941],[.414,1.526,.993],.006,6,.003)
    }
  }else{
    // A pointed fairing below a smoked bubble and paired asymmetric intakes.
    loft(body,color,[[-1.126,0,.846,.067,.039],[-1.032,0,.856,.222,.082],[-.895,0,.887,.288,.128],[-.709,0,.872,.298,.169],[-.512,0,.79,.217,.154]],2,n,.727)
    loft(glass,0x293843,[[-.918,0,.979,.109,.063],[-.853,0,1.02,.191,.089],[-.711,0,1.081,.21,.103],[-.554,0,1.15,.167,.043]],2,n)
    for(const s of signs){
      strip(frame,0x101419,[[s*.083,.871,-1.106],[s*.177,.9,-1.072],[s*.257,.926,-.976]],.041,8)
      strip(light,white,[[s*.041,.878,-1.132],[s*.176,.905,-1.116],[s*.256,.933,-1.013]],.015,7)
      light.tube(white,[s*.151,.877,-1.09],[s*.15,.88,-1.119],.027,12)
      markers.box(white,s*.271,.918,-.973,.038,.016,.032)
      const wing=[
        [[.245,.931,-.889],[.308,.92,-.766],[.301,.82,-.509],[.201,.826,-.169]],
        [[.2,.833,-.972],[.29,.819,-.771],[.306,.693,-.476],[.229,.73,-.235]],
        [[.185,.795,-.821],[.213,.732,-.634],[.286,.562,-.401],[.218,.612,-.211]],
        [[.146,.741,-.607],[.176,.497,-.502],[.234,.379,-.376],[.203,.387,-.214]],
        [[.152,.421,-.454],[.161,.297,-.422],[.203,.227,-.251],[.183,.214,.109]]
      ].map(row=>row.map(([x,y,z])=>[s*x,y,z]))
      for(let i=1;i<wing.length;i++)skin(i===2?frame:body,i===2?accent:color,[wing[i-1],wing[i]],[s,0,0])
      strip(frame,ink,wing[2],.011,7)
      for(let j=0;j<3;j++){
        const a=[s*.263,.511+j*.051,-.387],b=[s*.216,.545+j*.051,-.237]
        frame.tube(black,a,b,.018,6)
      }
      strip(frame,accent,[[s*.199,.754,.358],[s*.224,.826,.638],[s*.176,.918,.93]],.018,6)
      strip(frame,black,[[s*.122,.269,-.339],[s*.226,.238,-.114],[s*.191,.235,.159]],.021,6)
      strip(frame,accent,[[s*.193,.833,-.413],[s*.221,.876,-.321],[s*.184,.924,-.17]],.012,7)
      // Horizontal aero blade mounted to each side of the nose.
      armor(frame,0x13181c,[[-.926,s*.238,.803,.197,.038,.014],[-.772,s*.294,.789,.261,.046,.017],[-.646,s*.291,.791,.197,.032,.011]])
      body.box(color,s*.404,.802,-.773,.027,.059,.172)
    }
  }
}

function bikeTrim({offroad,hero,k,color,frame,body,trim,tail,light,glass,markers,shell}){
  const {id,kit,armor,strip,batch}=k
  if(id===22){
    // Clip-on roadster with a polished headlamp shell and a single-seat hump.
    loft(trim,chrome,[[-1.211,0,.865,.141,.141],[-1.151,0,.865,.153,.153],[-.985,0,.865,.069,.073]],2,24,1)
    light.tube(white,[0,.865,-1.211],[0,.865,-1.22],.128,24)
    glass.tube(0x424650,[0,.865,-1.22],[0,.865,-1.224],.096,24)
    light.tube(white,[0,.865,-1.224],[0,.865,-1.23],.056,16)
    loft(body,color,[[.418,0,.863,.138,.059],[.562,0,.919,.184,.128],[.73,0,.934,.198,.119],[.907,0,.913,.164,.065]],2,20)
    for(const s of signs){
      trim.tube(bronze,[s*.22,.347,.053],[s*.27,.547,.861],.061,16,.077)
      trim.tube(ink,[s*.27,.547,.861],[s*.272,.552,.88],.066,16)
      body.tube(bone,[s*.207,.736,.544],[s*.229,.736,.544],.123,24)
      frame.box(black,s*.231,.736,.544,.009,.148,.037)
      ring(trim,bronze,[s*.23,.736,.544],.115,.008,20)
    }
  }else if(id===23){
    loft(body,color,[[-1.408,0,.938,.083,.012],[-1.332,0,.96,.127,.025],[-1.07,0,.971,.139,.032],[-.789,0,.898,.104,.024]],2,14,.558)
    for(const s of signs){
      armor(body,bone,[[.382,s*.188,.804,.062,.141,.019],[.572,s*.224,.871,.085,.261,.021],[.997,s*.184,.968,.054,.096,.018]])
      strip(frame,black,[[s*.258,.965,.484],[s*.271,.975,.643],[s*.265,.811,.58]],.023,8)
      strip(frame,color,[[s*.267,.267,-.207],[s*.278,.465,-.478],[s*.189,.806,-.531]],.026,9)
      strip(trim,silver,[[s*.331,1.016,.366],[s*.27,.896,.632],[s*.166,.863,.907]],.013,7)
    }
  }else if(id===24){
    const accent=batch(hero)
    for(const s of signs){
      armor(body,color,[[-1.167,s*.139,.829,.047,.048,.01],[-.807,s*.237,.791,.154,.184,.023],[-.41,s*.285,.643,.118,.332,.021],[.047,s*.243,.387,.08,.102,.018]])
      armor(body,ink,[[.247,s*.205,.674,.06,.154,.015],[.586,s*.262,.805,.091,.215,.014],[1.256,s*.298,1.079,.038,.057,.009]])
      strip(accent,white,[[s*.16,.831,-1.167],[s*.319,.808,-.812],[s*.35,.668,-.415],[s*.29,.413,.023]],.012,8)
      strip(accent,white,[[s*.236,.732,.257],[s*.311,.834,.589],[s*.32,1.074,1.256]],.014,8)
      strip(tail,white,[[s*.22,.815,.817],[s*.288,.949,1.132]],.013,7)
    }
    accent.build(shell,new THREE.MeshBasicMaterial({color:new THREE.Color(.012,2.185,3.8),toneMapped:false}),false)
  }else if(id===25){
    armor(frame,0x434638,[[.637,0,1.106,.371,.181,.036],[.726,0,1.138,.444,.256,.04],[1.066,0,1.144,.418,.263,.034]])
    for(const s of signs){
      frame.box(black,s*.123,1.135,.892,.044,.284,.409)
      trim.box(steel,s*.123,1.172,1.104,.044,.065,.01)
      armor(body,color,[[.508,s*.427,.862,.095,.264,.018],[.945,s*.427,.896,.101,.294,.028]])
      for(const d of signs)frame.tube(coal,[s*.48,.862+d*.098,.551],[s*.482,.883-d*.099,.919],.014,6)
      strip(frame,coal,[[s*.174,.393,-.282],[s*.309,.714,-.646],[s*.249,.955,-1.129],[s*.144,1.164,-1.019]],.027,8)
      frame.tube(black,[s*.254,.914,-.916],[s*.254,.914,-1.103],.078,14)
      markers.tube(white,[s*.254,.914,-1.103],[s*.254,.914,-1.12],.061,14)
    }
    frame.tube(ink,[.186,1.17,1.016],[.249,1.942,1.181],.009,7,.003)
    frame.tube(ink,[-.248,.955,-1.129],[.248,.955,-1.129],.024,7)
  }
  if(kit.exhaust||kit.turbo)for(const s of signs){
    const x=s*(offroad?.277:.235),y=offroad?.734:.67,z=offroad?1.125:1.008
    const r=kit.exhaust===2?.097:.082
    trim.tube(kit.exhaust===1?0x677cbd:ink,[x,y-.091,z-.321],[x,y,z+.046],r,16)
    trim.tube(kit.exhaust===1?silver:bronze,[x,y,z+.032],[x,y+.004,z+.059],r+.004,16)
    frame.tube(black,[x,y+.004,z+.059],[x,y+.005,z+.066],r*.818,16)
    if(kit.exhaust===2)ring(tail,white,[x,y+.005,z+.071],r*.58,.006,16,Z)
  }
}

export function createBike(type,color,hero,k){
  const {batch,alloy,makeAttachment,plating,flareTexture,armor}=k
  const offroad=type===7,r=offroad?.405:.357,wb=offroad?.89:.82
  const root=new THREE.Group(),roll=new THREE.Group(),shell=new THREE.Group(),steering=new THREE.Group(),rear=new THREE.Group()
  root.add(roll);roll.add(shell,steering,rear)
  steering.position.set(0,r,-wb);rear.position.set(0,r,wb)
  const tire=offroad?.253:.235
  const frontRim=wheelAssembly(steering,r,tire*.835,true,offroad,hero,k)
  const backRim=wheelAssembly(rear,r,tire,false,offroad,hero,k)
  const frame=batch(hero),trim=batch(hero),body=batch(hero),glass=batch(hero),light=batch(hero),tail=batch(hero),markers=batch(hero)
  const metal=alloy(.564,.581,.25),bright=alloy(.863,.328,.109)
  const paint=alloy(offroad?.327:.483,offroad?.729:.369,.117)
  paint.envMapIntensity=1.316
  const bar=offroad?[.387,1.124-r,wb-.353]:[.318,.973-r,wb-.468]
  const setup={offroad,hero,r,wb,bar,k,color,steering,frame,body,trim,tail,light,paint,metal,bright,shell,glass,markers}
  runningGear(setup)
  bodywork(setup)
  bikeTrim(setup)
  frame.build(shell,metal,hero);trim.build(shell,bright,hero)
  const bodyMesh=body.build(shell,paint,hero)
  const glassMesh=glass.build(shell,new THREE.MeshPhysicalMaterial({vertexColors:true,metalness:.573,roughness:.141,clearcoat:.872,clearcoatRoughness:.103,envMapIntensity:1.324}),hero)
  const applyWear=wearSystem({root,shell,bodyMesh,glassMesh,hero,bike:true},k)
  const ride=[0,-.045,.074][k.kit.height||0]
  const brakeMat=new THREE.MeshBasicMaterial({toneMapped:false})
  tail.build(shell,brakeMat,false)
  light.build(shell,new THREE.MeshBasicMaterial({color:new THREE.Color(3.616,3.98,4.59),toneMapped:false}),false)
  markers.build(shell,new THREE.MeshBasicMaterial({color:0xff651a,toneMapped:false}),false)
  const rider=makeRider(shell,steering,bar,offroad,hero,color,k)
  const equipArmor=plating(shell,hero,type,{sill:offroad?.378:.298,h:offroad?.969:.883,end:wb+r,wz:wb,r})
  const turret=new THREE.Group(),receiver=batch(hero),rotor=batch(hero),stand=batch(hero)
  shell.add(turret)
  turret.position.set(0,offroad?1.171:1.055,offroad?-.77:-.72)
  turret.position.y+=[0,-.039,.076][k.kit.mount||0]
  turret.scale.setScalar(.548)
  stand.tube(black,[0,turret.position.y-.124,turret.position.z],[0,turret.position.y-.029,turret.position.z],.139,14,.109)
  stand.tube(steel,[0,turret.position.y-.047,turret.position.z],[0,turret.position.y-.024,turret.position.z],.119,14,.11)
  stand.build(shell,metal,hero)
  armor(receiver,0x272d32,[[-.327,0,0,.291,.242,.043],[-.116,0,.006,.437,.257,.063],[.271,0,.017,.333,.218,.048]])
  for(const s of signs){
    // Load-bearing cradle seats both auxiliary pods on the steering head.
    armor(receiver,coal,[[-.313,s*.224,-.088,.151,.093,.025],[-.117,s*.222,-.113,.193,.151,.033],[.078,s*.204,-.099,.137,.103,.015]])
    receiver.tube(black,[s*.211,.008,.181],[s*.202,.008,-.137],.081,12)
    receiver.tube(grey,[s*.201,.008,-.112],[s*.171,.026,-.39],.042,8)
    if(hero)for(let j=0;j<4;j++)receiver.tube(bronze,[s*.186,.069,.101-j*.067],[s*.209,.144,.101-j*.067],.021,6)
  }
  for(const z of [-.261,-.691,-1.132]){
    rotor.tube(ink,[0,0,z],[0,0,z-.071],.127,hero?14:8)
    rotor.tube(steel,[0,0,z-.047],[0,0,z-.064],.131,hero?14:8)
  }
  for(let i=0;i<5;i++){
    const a=tau*i/5,x=.074*Math.cos(a),y=.074*Math.sin(a)
    rotor.tube(0x454a52,[x,y,-.294],[x,y,-1.249],.032,8)
    rotor.tube(black,[x,y,-1.249],[x,y,-1.257],.024,7)
  }
  const gunFinish=alloy(.774,.512,.317)
  receiver.build(turret,gunFinish,hero)
  const barrel=rotor.build(turret,gunFinish,hero)
  const specials=[]
  const map=flareTexture()
  const flare=(group,x,y,z,tint,size,opacity)=>{
    const mat=new THREE.SpriteMaterial({map,color:tint,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false})
    const sprite=new THREE.Sprite(mat)
    sprite.scale.set(size,size,1);sprite.position.set(x,y,z);group.add(sprite)
    return sprite
  }
  const flash=flare(turret,0,0,-1.348,0xff8627,1.826,1)
  const stop=flare(shell,0,offroad?.99:.91,offroad?1.167:1.068,0xff180a,.774,.712)
  stop.scale.y=.386
  const jets=batch(hero),boostFX=new THREE.Group()
  boostFX.position.set(0,offroad?.734:.67,offroad?1.125:1.008)
  shell.add(boostFX)
  for(const s of signs){
    const x=s*(offroad?.277:.235)
    for(const [color,r,length] of [[0x1151ff,.079,.717],[0x23bcff,.068,.546],[0xbff5ff,.049,.309]]){
      jets.tube(color,[x,0,.006],[x,length*.136,length],r,8,.004,false)
    }
    flare(boostFX,x,.017,.103,0x39cfff,.727,.918)
  }
  jets.build(boostFX,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,opacity:.552}),false)
  const clamp=THREE.MathUtils.clamp
  let t=0,last=0,spin=0,lean=0,leanV=0,pitch=0,pitchV=0,gunSpeed=0
  let fall=0
  function update(dt,speed=0,steer=0,slip=0,boost=false,brake=false,damage=0,gunYaw=0,firing=false,weapon=0,charge=1,jammed=false,armor=0,u=null){
    t+=dt
    const velocity=clamp(Math.abs(speed)/25,0,1)
    const acceleration=clamp((speed-last)/Math.max(dt,.001),-29,29)
    last=speed
    spin=(spin-speed*dt/r)%tau
    const targetLean=clamp((steer*.589+slip*.011)*velocity,-.66,.66)
    const targetPitch=clamp(acceleration*.00167+(boost?.02:0)-(brake&&speed>1?.031:0),-.059,.057)
    const n=Math.max(1,Math.ceil(Math.min(dt,.1)*90)),step=Math.min(.1,dt)/n
    for(let i=0;i<n;i++){
      leanV+=((targetLean-lean)*148-leanV*17)*step
      pitchV+=((targetPitch-pitch)*187-pitchV*16)*step
      lean+=leanV*step;pitch+=pitchV*step
    }
    const bob=Math.sin(t*5.61)*.004+velocity*(Math.sin(t*17)*.009+Math.cos(t*23)*.005)
    const dead=u?.hp<=0
    fall=dead||u?.crash>0&&Math.abs(u.roll)>.18?fall+dt:Math.max(0,fall-dt*3)
    const topple=dead?Math.min(1,fall*2.35):0
    roll.rotation.z=lean*(1-topple)+1.454*topple
    roll.position.y=(1-Math.cos(lean))*.063+.297*topple
    shell.position.y=bob+ride+(u?.air?.041:0);shell.rotation.x=pitch
    steering.rotation.y=steer*(.342-.229*velocity)
    frontRim.rotation.x=backRim.rotation.x=spin
    rider(t,velocity,steer,lean,pitch,shell.position.y,fall,dead)
    applyWear(dt,damage,u,t)
    turret.rotation.y=gunYaw
    gunSpeed+=((firing?33:0)-gunSpeed)*(1-Math.exp(-dt*12))
    barrel.rotation.z+=gunSpeed*dt
    barrel.position.z=firing?.037+.025*Math.cos(t*109):0
    flash.visible=!!firing
    if(firing)flash.scale.setScalar(1.364+.475*Math.sin(t*111))
    const slot=specials[weapon]??=makeAttachment(turret,hero,gunFinish,weapon)
    for(const kit of specials)if(kit)kit.holder.visible=kit===slot
    slot.holder.scale.setScalar(weapon===3?.738:weapon===4?.825:.889)
    slot.holder.position.y=weapon===3?-.116:weapon===4?-.058:-.021
    slot.indicator.color.copy(slot.color).multiplyScalar(jammed?.038:charge<1?.095+.52*charge:1.75+Math.sin(t*4)*.36)
    slot.holder.position.z=weapon!==1&&charge<.06?.109*(1-charge/.06):0
    equipArmor(armor,jammed,t)
    brakeMat.color.setRGB(brake?3.9:1.63,brake?.041:.005,.002)
    stop.material.opacity=brake?.993:.64
    boostFX.visible=!!boost;boostFX.scale.z=1.306+.231*Math.sin(t*68)
    paint.color.setScalar(1-.51*clamp(damage,0,1))
    paint.roughness=(offroad?.729:.369)+.252*clamp(damage,0,1)
  }
  update(0)
  return {root,update}
}
