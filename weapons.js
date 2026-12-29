// Host-side simulation. Every damaging effect goes through Battle.damage so
// the same team, difficulty, armor and kill-credit rules apply online.
export const extraCooldown=[8,5,4,12,12,6,8,12,8,7,9,8]
export const extraEvents=['swarm','plasma','laser','drone','airstrike','gatling','smart','barrier','freeze','shockwave','cluster','leech']
const {min,max,sin,cos,hypot,atan2,PI}=Math
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const bearing=(a,b)=>atan2(a.x-b.x,a.z-b.z)
const wrap=a=>atan2(sin(a),cos(a))
const viable=(b,u,v)=>v!==u&&v.hp>0&&!v.finished&&!v.shield&&b.hostile(u,v)
const aim=(u,target)=>{u.shot=.1;u.gunYaw=wrap(bearing(u,target)-u.yaw)}
const point=(p,y=1.04)=>({x:p.x,y,z:p.z})
const damage=(u,amount)=>u.human?amount:amount*.43

function seek(b,u,range,halfAngle,origin=u){
 let target=null,best=Infinity
 for(const v of b.units){
  if(!viable(b,u,v))continue
  const d=dist(origin,v)
  if(d>range)continue
  const turn=halfAngle===PI?0:Math.abs(wrap(bearing(origin,v)-u.yaw))
  if(turn>halfAngle)continue
  const cost=d+turn*24-(v===u.lock&&origin===u?60:0)
  if(cost<best&&b.clear(origin,v)){best=cost;target=v}
 }
 return target
}
function forward(u,range,angle=u.yaw){
 return {x:u.x-range*sin(angle),z:u.z-range*cos(angle)}
}
// The projectile and its visible trajectory stop at the same solid surface.
function clipShot(b,u,point){
 const len=dist(u,point)||1,x=(point.x-u.x)/len,z=(point.z-u.z)/len
 let reach=len
 for(const o of b.obs||[]){
  if(o.broken)continue
  const dx=o.x-u.x,dz=o.z-u.z,q=dx*x+dz*z,offset=dx*z-dz*x
  if(q>0&&q<reach+o.r&&Math.abs(offset)<o.r)
   reach=min(reach,max(.25,q-Math.sqrt(o.r*o.r-offset*offset)))
 }
 return {x:u.x+x*reach,z:u.z+z*reach}
}
function prediction(u,v,range,delay){
 if(!v)return forward(u,range)
 const p={x:v.x+(v.vx||0)*delay,z:v.z+(v.vz||0)*delay}
 return dist(p,u)>range?forward(u,range,bearing(u,p)):p
}
function send(b,u,weapon,target=u,height=1.04){
 b.emit(extraEvents[weapon-5],u,point(target,height))
}
function schedule(b,entry){(b.specialQueue??=[]).push(entry)}
function blast(b,job){
 const {u,p,radius,power,kind}=job
 b.emit('boom',{x:p.x,z:p.z,type:'rocket',owner:u})
 for(const o of b.obs||[])if(!o.broken&&o.breakable&&dist(o,p)<o.r+radius)b.strike?.(o,power,u)
 for(const v of b.units){
  if(!viable(b,u,v))continue
  const d=dist(v,p)
  if(d>radius||!b.clear(p,v))continue
  const hit=damage(u,power*min(1,(radius-d)/(.72*radius)))
  b.damage(v,hit,u,kind)
  if(v.hp>0){
   const push=hit*.088/(max(.65,d)*max(.8,v.spec.mass))
   v.vx+=(v.x-p.x)*push;v.vz+=(v.z-p.z)*push
  }
 }
}
function detonate(b,u,p,delay,radius,power,kind='explosive'){
 schedule(b,{type:'blast',u,p,time:delay,radius,power,kind})
}
function seeker(b,u,index){
 const v=seek(b,u,96,1.25)
 const yaw=(v?bearing(u,v):u.yaw)+index*.27
 const tip=forward(u,2.38,yaw)
 b.ammo.push({type:'rocket',x:tip.x,z:tip.z,a:yaw,owner:u,life:2.55,t:v,power:u.human?26:11})
 u.shot=.097
 if(v)aim(u,v)
 send(b,u,5,tip)
}
function automatic(b,u,drone){
 const v=seek(b,u,drone?48:79,drone?PI:.82)
 if(!v&&drone)return
 if(!drone)aim(u,v||forward(u,30))
 send(b,u,drone?8:10,v||clipShot(b,u,forward(u,79)))
 if(v)b.damage(v,damage(u,drone?12:6),u,'gun')
}
function deployMines(b,u){
 for(const side of [-1,1]){
  const m=forward(u,-3.15,u.yaw+side*.49)
  if(b.blocked?.(m.x,m.z,.44))Object.assign(m,forward(u,-1.7))
  Object.assign(m,{type:'mine',owner:u,t:null,life:14})
  b.ammo.push(m)
  schedule(b,{type:'trap',u,m,time:.24})
  send(b,u,11,m)
 }
}

export function extraSpecial(b,u){
 const id=u.weapon
 if(id<5||id>16||u.hp<=0||u.finished||u.jam>0)return false
 switch(id){
  case 5:{
   seeker(b,u,-1)
   schedule(b,{type:'swarm',u,time:.135,count:2,period:.135})
   break
  }
  case 6:{
   const target=seek(b,u,88,.87)
   const delay=target?dist(u,target)/86:0
   const dest=clipShot(b,u,prediction(u,target,88,delay))
   aim(u,dest);send(b,u,id,dest)
   detonate(b,u,dest,max(.12,dist(u,dest)/86),9,62,'electric')
   break
  }
  case 7:{
   const target=seek(b,u,115,.56)
   const dest=target||clipShot(b,u,forward(u,115))
   aim(u,dest);send(b,u,id,dest)
   if(target)b.damage(target,damage(u,48),u,'electric')
   break
  }
  case 8:{
   if(!u.human&&!seek(b,u,48,PI))return false
   send(b,u,id,u,0)
   schedule(b,{type:'drone',u,time:.38,count:6,period:.82})
   break
  }
  case 9:{
   const target=seek(b,u,118,1.08)
   const dest=target?prediction(u,target,118,.57):forward(u,41)
   send(b,u,id,dest)
   detonate(b,u,dest,1.15,14,96)
   break
  }
  case 10:{
   automatic(b,u,false)
   schedule(b,{type:'gatling',u,time:.083,count:11,period:.083})
   break
  }
  case 11:{
   deployMines(b,u)
   break
  }
  case 12:{
   if(u.shield>=4)return false
   u.shield=4;u.burn=0;u.burnOwner=null;u.freeze=0
   send(b,u,id)
   break
  }
  case 13:{
   const v=seek(b,u,57,.95)
   if(!v)return false
   aim(u,v);send(b,u,id,v)
   b.damage(v,damage(u,22),u,'electric')
   if(v.hp>0){
    v.freeze=max(v.freeze||0,u.human?2.5:1.55)
    v.boost=false;v.boostTime=0
   }
   break
  }
  case 14:{
   if(!u.human&&!seek(b,u,26,PI))return false
   send(b,u,id)
   for(const v of b.units){
    if(!viable(b,u,v))continue
    const d=dist(v,u)
    if(d>26||!b.clear(u,v))continue
    const strength=1-.71*d/26
    b.damage(v,damage(u,42*strength),u,'explosive')
    if(v.hp>0){
     const thrust=(u.human?24:15)*strength/(max(.67,v.spec.mass)*max(.18,d))
     v.vx+=(v.x-u.x)*thrust;v.vz+=(v.z-u.z)*thrust
    }
   }
   break
  }
  case 15:{
   const target=seek(b,u,75,1.04)
   const center=target?prediction(u,target,75,.44):forward(u,28)
   aim(u,center)
   for(let j=0;j<5;j++){
    const p=j===0?center:forward(center,5.4,u.yaw+j*PI*.5)
    const delay=.51+j*.048
    send(b,u,id,p,delay)
    detonate(b,u,p,delay,7.8,28)
   }
   break
  }
  case 16:{
   const target=seek(b,u,48,.94)
   if(!target)return false
   aim(u,target);send(b,u,id,target)
   const before=target.hp
   b.damage(target,damage(u,44),u,'electric')
   u.hp=min(u.max,u.hp+max(0,before-target.hp))
   break
  }
 }
 return true
}

export function tickSpecials(b,dt){
 const queue=b.specialQueue
 if(!queue?.length||!(dt>0)||b.end)return
 for(let i=queue.length-1;i>=0;i--){
  const job=queue[i],u=job.u
  const active=b.units.includes(u)&&(job.type==='blast'||job.type==='trap'||(u.hp>0&&!u.finished))
  if(!active){queue.splice(i,1);continue}
  job.time-=dt
  if(job.time>1e-8)continue
  if(job.type==='trap'){
   const m=job.m
   if(m.life<=0||!b.ammo.includes(m)){queue.splice(i,1);continue}
   m.t=seek(b,u,17,PI,m)
   if(m.t){
    const step=min(1,11*dt/max(.001,dist(m,m.t)))
    m.x+=(m.t.x-m.x)*step;m.z+=(m.t.z-m.z)*step
   }
   continue
  }
  if(job.type==='blast')blast(b,job)
  else{
   while(job.count>0&&job.time<1e-8){
    if(!u.jam){
     if(job.type==='swarm')seeker(b,u,2-job.count)
     else automatic(b,u,job.type==='drone')
    }
    job.time+=job.period;job.count--
   }
   if(job.count>0)continue
  }
  queue.splice(i,1)
 }
}
