import * as T from 'three';

const {sin,cos,hypot,PI,abs,min,max}=Math;
const steel=0x46525b,iron=0x20272a,orange=0xe98022;
const profiles={
  crate:{r:1.04,hp:31,c:0x9b6739},
  wall:{r:1.82,hp:65,c:0xb8a084},
  barrel:{r:.64,hp:22,c:0xb24b28},
  tree:{r:.81,hp:39,c:0x5c773b}
};

function installRamps(a){
  const {ramps,map,track,limit,obstacles,begin,box,rod,X,Z,batch,triangle,lights,painted}=a;
  const add=(x,z,yaw,w=5.8,len=9.6,h=2.41)=>ramps.push({x,z,yaw,w,len,h});
  if(track){
    // Choose a strip whose tangent stays straight through the take-off and
    // landing zones, leaving a clear lane beside it at all times.
    const p=track.points,n=p.length,slot=[];
    for(let i=14;i<n-30;i++){
      const {x,z,yaw}=p[i],u=cos(yaw),v=sin(yaw);
      let bend=0;
      for(let j=-5;j<=35;j+=2){
        const q=p[(i+j+n)%n];
        const delta=abs((q.x-x)*u-(q.z-z)*v);
        bend=max(bend,delta/(j<=9?1:j<=24?3:12));
      }
      if(bend<1.6)slot.push({i,bend});
    }
    const winners=[];
    for(let {i} of slot.sort((x,y)=>x.bend-y.bend)){
      if(winners.some(j=>min(abs(j-i),n-abs(j-i))<n*.28))continue;
      const q=p[i],k=(winners.length?1:-1)*3.81;
      add(q.x+k*cos(q.yaw),q.z-k*sin(q.yaw),q.yaw,4.35,9.3,1.76);
      winners.push(i);if(winners.length===2)break;
    }
  }else if(map===13){
    for(const [x,z,r] of [[-54,83,0],[54,-84,PI],[-83,-54,-PI/2],[85,54,PI/2],
      [216,46,0],[-162,-92,PI],[108,-166,0],[-82,162,PI/2],[166,-108,-PI/2],[54,185,0]]){
      add(x,z,r,7.81,12.41,3.54);
    }
  }else{
    const candidates=[[-5.8,20,0],[5.8,-20,PI],[29,5.67,PI/2],[-29,-5.67,-PI/2],
      [-31,37,-.73],[30,-31,2.38],[37,32,1.06],[-30,-33,-2.36],
      [-53.7,-26,-.95],[52.6,26,2.15],[22,52,.37],[-20,-51,-2.83]];
    for(let [x,z,yaw] of candidates){
      if(ramps.length>=5||ramps.some(r=>hypot(r.x-x,r.z-z)<22))continue;
      let clear=true;
      for(let s=-10;s<=25&&clear;s+=3){
        const px=x-s*sin(yaw),pz=z-s*cos(yaw);
        if(hypot(px,pz)>limit-4||obstacles.some(o=>hypot(o.x-px,o.z-pz)<o.r+3.46))clear=false;
      }
      if(clear)add(x,z,yaw,5.3,9.41,2.22);
    }
  }
  if(!ramps.length)return;
  for(let {x,z,yaw,w,len,h} of ramps){
    begin(x,z,yaw);
    const radius=w/2,l=len/2,pitch=Math.atan2(h,len),slope=hypot(len,h);
    const at=(u,v,d=.042)=>[X(u,v),h*(.5-v/len)+d,Z(u,v)];
    box(0,h/2-.078,0,slope,.145,w,steel,PI/2,pitch);
    for(let i=1;i<=15;i++){
      const q=i/16;
      box(0,h*q,l-len*q,w-.19,.033,.052,0x69757a);
    }
    for(let k of [-1,1]){
      box(k*(radius-.19),h/2,.01,slope,.135,.29,orange,PI/2,pitch);
      box(k*(radius-.44),h/2,0,slope,.093,.13,iron,PI/2,pitch);
      for(let j=1;j<=6;j++){
        const q=j/6;
        box(k*(radius-.08),q*h/2,l-len*q,.14,h*q,.16,iron);
      }
      const top=at(k*radius,-l,0),foot=[X(k*radius,-l),0,Z(k*radius,-l)],base=at(k*radius,l,0);
      if(k>0)triangle(base,top,foot,0x303c44);else triangle(base,foot,top,0x303c44);
    }
    box(0,h*.48,-l+.05,w,.96*h,.119,iron);
    for(let j=-2;j<=2;j++)box(j*w*.17,h*.45,-l-.03,.21,h*.72,.041,orange,0,-.52);
    for(let j=-1;j<2;j++)for(let k of [-1,1]){
      const z=j*len*.248,from=at(0,z-.74,.089),to=at(k*w*.344,z+.26,.089);
      const middle=at(0,z+.022,.089),end=at(k*w*.344,z+1.013,.089);
      const c=j===1?0xffbe38:0xffe6a1;
      if(k>0){triangle(from,middle,end,c);triangle(from,end,to,c)}
      else{triangle(from,end,middle,c);triangle(from,to,end,c)}
    }
    lights.spill(x,z,7.4,0xff9837,.6);
  }
  const material=painted.clone();material.onBeforeCompile=painted.onBeforeCompile;
  material.side=T.DoubleSide;
  const mesh=batch(material);mesh.name='Launch decks';
}

// Keep the obstacle list as plain simulation data. Per-instance transforms,
// animation clocks and fragments stay on the rendering side of the boundary.
export function dynamicStage(a){
  const {map,track,limit,scene,obstacles,breakables,ramps,begin,rod,box,batch,painted,boulder}=a;
  installRamps(a);
  if(track)return ()=>{};
  let state=48271+map*26701;
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const items=[],group={};
  function add(x,z,kind,yaw=0){
    const {r,hp}=profiles[kind];
    if(hypot(x,z)>limit-3||hypot(x,z)<18||abs(x)<6.31||abs(z)<6.31)return;
    if(obstacles.some(o=>hypot(o.x-x,o.z-z)<o.r+r+1.5))return;
    if(ramps.some(t=>hypot(t.x-x,t.z-z)<t.len+3.12))return;
    const o={x,z,kind,r,hp,maxHp:hp,breakable:true,broken:false};
    const entry={index:obstacles.length,kind,x,z,yaw,start:null,instance:0};
    obstacles.push(o);items.push(entry);(group[kind]??=[]).push(entry);
  }
  for(const [x,z,kind,yaw] of breakables)add(x,z,kind,yaw);
  if(map===13){
    for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
      if(items.length>=73)continue;
      const kind=['tree','barrel','wall','crate'][(i*3+j*5+52)%4];
      add(54*i+10.47,54*j+19,kind,PI/2);
    }
  }else{
    const kinds=map===14?['crate','barrel','wall']:map===11?['tree','crate','wall','barrel']:['tree','barrel','crate','wall','tree'];
    for(let i=0;i<190&&items.length<27;i++){
      const t=random()*PI*2,r=23+random()*70,x=sin(t)*r,z=cos(t)*r;
      if(abs(r-62)<7||min(abs(x),abs(z))<9.5)continue;
      add(x,z,kinds[i%kinds.length],Math.round(t/(PI*.25))*PI*.25);
    }
  }
  const tmp=new T.Object3D(),zero=new T.Matrix4().makeScale(0,0,0);
  const instances={};
  for(const [kind,parts] of Object.entries(group)){
    begin();
    if(kind==='crate'){
      box(0,.82,0,1.62,1.61,1.62,0x9c6a42);
      for(let s of [-1,1]){
        box(s*.58,.82,0,.115,1.72,1.72,0x524234);
        box(0,.82,s*.58,1.69,1.72,.121,0x544235);
        box(0,.82,s*.845,1.47,.112,.085,0xd7ae71,0,.65*s);
        box(0,.83,s*.853,.51,.38,.032,0xf5c354);
      }
    }else if(kind==='barrel'){
      rod(0,0,0,0,1.21,0,.492,0xa73519,12);
      for(let h of [.031,.37,.81,1.16])rod(0,h,0,0,h+.062,0,.51,iron,12);
      rod(0,.46,0,0,.71,0,.5,0xfeb836,12);
      box(0,.59,.488,.3,.43,.048,0x201f20,0,.73);
    }else if(kind==='wall'){
      // Single-storey masonry section, lintel and two boarded openings.
      box(0,.55,0,3.68,1.1,.69,0x856353);
      box(0,2.95,0,3.74,.64,.73,0x9c775e);
      for(let k of [-1,0,1])box(k*1.58,1.93,0,.46,1.99,.62,0x906953);
      for(let k of [-1,1]){
        box(k*.788,1.87,0,1.23,1.59,.22,0x233440);
        box(k*.788,1.91,0,1.27,.14,.29,0x8e613b,0,k*.3);
      }
      box(0,3.4,0,3.96,.28,.97,0x625747);
      for(let k of [.31,.72,2.86,3.18])box(0,k,0,3.76,.045,.749,0x493a31);
    }else if(map===1||map===8){
      rod(0,-.04,0,0,4.71,0,.392,0x597346,9,.71);
      rod(0,4.71,0,0,4.97,0,.287,0x758047,9,.26);
      for(let k of [-1,1]){
        let y=1.89+.44*k;
        rod(0,y,0,k*.73,y,0,.22,0x687c42,7);
        rod(k*.73,y,0,k*.93,y+.38,0,.22,0x687c42,7);
        rod(k*.93,y+.37,0,k*.93,y+1.43,0,.22,0x647639,7,.81);
        rod(k*.93,y+1.43,0,k*.93,y+1.6,0,.18,0x809747,7,.32);
      }
    }else if(map===11||map===12||map===4){
      for(let i=0;i<8;i++){
        rod(i*i*.013,i*.91,0,(i+1)**2*.013,(i+1)*.91,0,.41-i*.021,i%2?0x65523b:0x796142,7,.91);
      }
      boulder(.79,7.13,0,.64,.59,.63,0x735124);
      for(let i=0;i<14;i++){
        const t=i*2.39,c=[0x4d691e,0x637b28,0x586629][i%3];
        const pt=(d,v,h)=>[.79+sin(t)*d+cos(t)*v,h,cos(t)*d-sin(t)*v];
        const base=pt(0,0,7.14),b=pt(1.34,0,8.36-i*.073),tip=pt(2.42+i*.04,0,8.23-i*.226);
        for(let s of [-1,1]){
          const end=pt(1.59,s*.43,8.07-i*.073);
          const u=s>0?b:end,v=s>0?end:b;
          a.triangle(base,u,v,c);a.triangle(tip,v,u,c);
          a.triangle(base,v,u,c,.68,.77,.89);a.triangle(tip,u,v,c,.98,.89,.77);
        }
      }
    }else{
      rod(0,-.04,0,0,6.42,0,.462,0x563725,8,.35);
      for(let i=0;i<8;i++){
        const t=i*2.39,y=3.71+i*.37;
        rod(0,y-.61,0,sin(t)*1.12,y+.61,cos(t)*1.12,.132,0x623720,4,.35);
        const leaf=map===9?[0xef8f9e,0xffb8cb,0xdf9297]:map===10?[0x72857a,0x99acaa,0xcbdbd6]:
          [0x385827,0x5f742c,0x44622a];
        boulder(sin(t)*1.11,y+.52,cos(t)*1.11,1.61,1.21,1.72,leaf[i%3]);
      }
    }
    const template=batch(painted);scene.remove(template);
    const mesh=new T.InstancedMesh(template.geometry,painted,parts.length);
    mesh.castShadow=mesh.receiveShadow=true;mesh.name='Breakable '+kind;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parts.forEach((v,i)=>{
      v.instance=i;tmp.position.set(v.x,0,v.z);tmp.rotation.set(0,v.yaw,0);
      tmp.scale.setScalar(1);tmp.updateMatrix();v.rest=tmp.matrix.clone();mesh.setMatrixAt(i,tmp.matrix);
    });
    instances[kind]=mesh;scene.add(mesh);
  }
  const fragments=8,poolSize=24;
  const debris=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.89}),poolSize*fragments);
  debris.name='Impact fragments';debris.frustumCulled=false;debris.castShadow=true;
  const chunks=new Array(poolSize).fill(null),tint=new T.Color();
  for(let k=0;k<poolSize*fragments;k++){debris.setMatrixAt(k,zero);debris.setColorAt(k,tint)}
  debris.visible=false;scene.add(debris);
  let next=0,last=-1,previous;
  return function updateDamage(time,battle){
    const list=battle?.obs||obstacles;
    const reset=time<last||previous!==list;
    if(reset){chunks.fill(null);debris.visible=false;for(let i=0;i<poolSize*fragments;i++)debris.setMatrixAt(i,zero)}
    previous=list;last=time;
    for(const entry of items){
      const {index,kind,instance,x,z,yaw}=entry,m=instances[kind],o=list[index];
      const broken=!!o&&(o.broken||o.hp<=0);
      if(!broken||reset){
        if(entry.start!==null){m.setMatrixAt(instance,entry.rest);m.instanceMatrix.needsUpdate=true}
        entry.start=null;if(!broken)continue;
      }
      if(entry.start===null){
        entry.start=reset?time-2:time;
        if(!reset){
          const id=next++%poolSize;chunks[id]={x,z,kind,start:time};
          for(let k=0;k<fragments;k++)debris.setColorAt(id*fragments+k,tint.set(profiles[kind].c).multiplyScalar(.42+.1*k));
          debris.instanceColor.needsUpdate=true;
        }
      }
      if(entry.start===-Infinity)continue;
      const t=time-entry.start;
      if(kind==='tree'&&t<.67){
        tmp.position.set(x,-t*t*3,z);
        tmp.rotation.set(0,yaw,Math.min(1.59,t*t*6.4),'YXZ');
        tmp.scale.setScalar(max(.04,1-max(0,t-.42)*3.84));tmp.updateMatrix();
        m.setMatrixAt(instance,tmp.matrix);
      }else{
        m.setMatrixAt(instance,zero);entry.start=-Infinity;
      }
      m.instanceMatrix.needsUpdate=true;
    }
    let active=false;
    for(let i=0;i<poolSize;i++){
      const p=chunks[i];if(!p)continue;
      const t=time-p.start;
      if(t>1.91){
        chunks[i]=null;
        for(let k=0;k<fragments;k++)debris.setMatrixAt(i*fragments+k,zero);
        continue;
      }
      active=true;
      for(let k=0;k<fragments;k++){
        const angle=2.4*k+i*1.26,d=(1-Math.exp(-t*2.93))*(1.9+.43*k);
        const h=max(.083,.65+t*(3.28+k*.71)-10.36*t*t);
        tmp.position.set(p.x+d*sin(angle),h,p.z+d*cos(angle));
        tmp.rotation.set(angle+t*6,angle,k+t*5);
        const s=(.23+.052*(k%4))*min(1,(1.92-t)*2.8);
        tmp.scale.set(s,s*.53,s*1.84);tmp.updateMatrix();debris.setMatrixAt(i*fragments+k,tmp.matrix);
      }
    }
    debris.visible=active;if(active)debris.instanceMatrix.needsUpdate=true;
  };
}
