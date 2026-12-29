// Host-authoritative pursuit simulation. Patrols navigate to sightings and projected
// intercepts. Once contact is lost they search the remembered route, not the driver.
const {hypot,sin,cos,atan2,abs,min,max,round,PI}=Math
const clamp=(x,lo,hi)=>min(hi,max(lo,x))
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const bearing=(a,b)=>atan2(a.x-b.x,a.z-b.z)
const angle=a=>atan2(sin(a),cos(a))
const heading=(p,yaw,d,side=0)=>({x:p.x-d*sin(yaw)+side*cos(yaw),z:p.z-d*cos(yaw)-side*sin(yaw)})
const heatBands=[0,320,720,1110,1450]
export const pursuitPhases=['pursuit','search','cooldown','escaped','busted']

// Reusable routing scratch space for urban intersections and obstructed alleys.
// Only solid obstacles affect the grid. Breakable barricades can be smashed through.
class StreetGrid{
 constructor(b){
  this.cell=b.limit>=200?6:4
  const n=this.n=Math.ceil(b.limit/this.cell)*2+1
  const count=n*n
  this.directions=[1,-1,n,-n,n+1,n-1,-n+1,-n-1]
  this.prev=new Int32Array(count)
  this.queue=new Int32Array(count)
  this.open=new Uint8Array(count)
  this.points=Array.from({length:count},(_,i)=>{
   const x=(i%n-(n-1)/2)*this.cell,z=(Math.floor(i/n)-(n-1)/2)*this.cell
   if(hypot(x,z)<b.limit-4)this.open[i]=1
   return {x,z}
  })
  for(const o of b.obs)if(!o.breakable){
   const radius=o.r+2.35,steps=Math.ceil(radius/this.cell)+1,mid=this.index(o)
   for(let x=-steps;x<=steps;x++)for(let z=-steps;z<=steps;z++){
    const i=mid+x+z*n
    if(this.open[i]&&dist(o,this.points[i])<radius)this.open[i]=0
   }
  }
 }
 index(p){
  const n=this.n
  return (n*n-1)/2+round(p.x/this.cell)+n*round(p.z/this.cell)
 }
 nearest(p){
  const mid=this.index(p)
  if(this.open[mid])return mid
  let best=Infinity,at=-1
  for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++){
   const j=mid+x+z*this.n
   if(!this.open[j])continue
   const d=dist(this.points[j],p)
   if(d<best){best=d;at=j}
  }
  return at
 }
 route(start,dest,path){
  path.length=0
  const from=this.nearest(start),to=this.nearest(dest)
  if(from<0||to<0||from===to)return
  const {prev,queue,open}=this
  prev.fill(-1);prev[to]=to;queue[0]=to
  let head=0,end=1
  while(head<end&&prev[from]===-1){
   const i=queue[head++]
   for(let j=0;j<8;j++){
    const k=i+this.directions[j]
    if(!open[k]||prev[k]!==-1)continue
    if(j>=4&&(!open[i+(j%2?-1:1)]||!open[i+(j<6?this.n:-this.n)]))continue
    queue[end++]=k;prev[k]=i
   }
  }
  if(prev[from]<0)return
  for(let k=from;k!==to&&path.length<100;){k=prev[k];path.push(this.points[k])}
 }
}

function laneClear(b,from,to,pad=1.55){
 const dx=to.x-from.x,dz=to.z-from.z,den=dx*dx+dz*dz||1
 for(const o of b.obs){
  if(o.breakable||o.broken)continue
  const x=o.x-from.x,z=o.z-from.z
  const t=clamp((x*dx+z*dz)/den,0,1)
  if((x-t*dx)**2+(z-t*dz)**2<(o.r+pad)**2)return false
 }
 return true
}

function routeTarget(b,u,dest){
 if(!b.obs.length||laneClear(b,u,dest))return dest
 const path=u.path??=[]
 if(!u.newPath||b.t>u.newPath){
  b.streets??=new StreetGrid(b)
  b.streets.route(u,dest,path);u.newPath=b.t+.65+u.i*.031
 }
 while(path.length>1&&dist(u,path[0])<6)path.shift()
 for(let j=min(8,path.length-1);j>=1;j--)if(laneClear(b,u,path[j],1.3))return path[j]
 return path[0]||dest
}

function steerTo(b,u,dest,desired,dt){
 let target=routeTarget(b,u,dest)
 if(hypot(u.x,u.z)>b.limit-9&&abs(angle(atan2(u.x,u.z)-u.yaw))>1.3)target={x:0,z:0}
 const delta=angle(bearing(u,target)-u.yaw),error=abs(delta)
 let steer=clamp(delta*2.35,-1,1)
 const speed=abs(u.speed)
 if(error>.32)desired=min(desired,max(8,29-error*16))
 if(u.path?.length&&target!==dest)desired=min(desired,26)
 let gas=clamp(.17+(desired-u.speed)*.34,-.9,1)
 if(speed<2.8&&desired>3)u.block+=dt
 else u.block=0
 if(u.block>.65){u.reverse=.68;u.block=0;u.newPath=0}
 u.reverse-=dt
 if(u.reverse>0){gas=-1;steer=-steer}
 return {steer,gas,brake:false,boost:desired>u.spec.v+1&&error<.18&&speed>11&&u.nitro>17}
}

export function startChase(b){
 const L=b.limit,big=L>=200
 b.chase='pursuit';b.heat=1;b.bounty=0;b.reached=0;b.targetScore=1500;b.timeLeft=240
 b.blocks=[];b.nextTrap=9;b.lastSight=0;b.bountyRaw=0;b.reinforce=9;b.goal=null
 const paths=big&&b.map===13?[[-189,-189],[-135,135],[-81,-135],[27,-81],[81,243],[135,-27],[243,27]]:null
 b.hideouts=Array.from({length:paths?paths.length:4},(_,i)=>{
  const a=PI*.25+i*PI*.5
  const [x,z]=paths?paths[i]:[L*.72*cos(a),L*.72*sin(a)]
  return {...b.spot(x,z),r:big?9:7}
 })
 for(const p of b.players){
  const row=Math.floor(p.i/2),x=b.players.length===1?0:(p.i%2?3:-3)
  Object.assign(p,b.spot(x,L*.31+row*7,p),{yaw:0,speed:14,vx:0,vz:-14,
   arrest:0,escape:0,spotted:true,busted:false,hidden:false,puncture:0,sight:0,
   mark:{x:0,z:0},priorScore:0,priorDrift:0,priorKills:0,alert:0})
  p.mark.x=p.x;p.mark.z=p.z
 }
 b.lastSeen={x:b.p.x,z:b.p.z}
 b.patrols=b.units.slice(b.players.length)
 for(const [j,u] of b.patrols.entries()){
  u.police=true;u.patrol=j;u.name=['گشت','رهگیر','یگان ویژه','سدشکن'][j]
  u.color=j===2?0x27354a:0xe9ebed;u.rocket=0;u.weapon=1;u.shield=1.5
  u.hp=u.max=Math.round(u.spec.hp*(j===3?.95:.72))
  const spawn=b.spot((j%2?1:-1)*3,max(...b.players.map(p=>p.z))+15+(j%2)*7,u)
  Object.assign(u,spawn,{yaw:0,speed:17,vz:-17,vx:0})
  if(j>=2){u.hp=0;u.reserve=true;u.respawn=0}
 }
}

function closest(b,u){
 let best=Infinity,target=null
 for(const p of b.players)if(p.hp>0){
  const d=dist(p,u)+(p.spotted?0:85)-(u.target===p?13:0)
  if(d<best){best=d;target=p}
 }
 return target
}

export function placePatrol(b,u){
 const target=b.players.find(p=>p.spotted&&p.hp)||b.players.find(p=>p.hp)||b.p
 const big=b.limit>=200,side=(u.patrol%2?1:-1)
 let best=-Infinity,place
 for(let j=0;j<14;j++){
  const a=target.yaw+side*(j<2?j*.48:j*2.4)
  const cand=heading(target,a,(big?86:46)+j*1.6)
  if(hypot(cand.x,cand.z)>b.limit-7)continue
  const p=b.spot(cand.x,cand.z,u,8)
  const d=min(...b.players.filter(v=>v.hp).map(v=>dist(v,p)))
  if(d<26||b.blocked(p.x,p.z,2))continue
  const score=min(100,d)-(b.clear(target,p)?18:0)-j*2
  if(score>best){best=score;place=p}
 }
 if(!place)place=b.spot(0,0,u)
 u.target=target;u.newPath=0;u.reserve=false;u.lastDeploy=b.t;u.commitUntil=0
 return {...place,yaw:bearing(place,target)}
}

export function pursuitInput(b,u,dt){
 if(!u.police){
  // A disconnected teammate keeps driving toward cover rather than idling.
  const canHide=b.bounty>=b.targetScore
  if(canHide&&u.hidden&&u.arrest<.15)return {gas:0,steer:0,brake:true}
  if(!u.runTo||dist(u,u.runTo)<5||b.t>=u.reroute||canHide!==u.cover){
   u.reroute=b.t+9;u.cover=canHide
   u.runTo=b.hideouts.reduce((best,p)=>{
    const score=q=>{
     const gap=min(120,...b.patrols.map(c=>c.hp?dist(c,q):Infinity))
     return canHide?gap*.55-dist(q,u)-(u.arrest>.05&&dist(q,u)<30?240:0)
      :dist(q,u)+gap*.4
    }
    return score(p)>score(best)?p:best
   })
  }
  let destination=u.runTo
  for(const block of b.blocks){
   const dx=block.x-u.x,dz=block.z-u.z
   const forward=-dx*sin(u.yaw)-dz*cos(u.yaw),side=dx*cos(u.yaw)-dz*sin(u.yaw)
   if(forward>3&&forward<35&&abs(side)<block.w/2+1.6){
    const bypass=heading(block,u.yaw,0,(side<0?1:-1)*(block.w/2+3.8))
    if(laneClear(b,u,bypass))destination=bypass
   }
  }
  const keys=steerTo(b,u,destination,u.spec.v+6,dt)
  const threatened=b.patrols.some(c=>c.hp&&dist(c,u)<14)
  keys.mine=threatened&&u.spotted;keys.special=u.spotted&&threatened&&u.weapon===1
  keys.fire=u.spotted&&b.bounty<b.targetScore
  if(canHide&&dist(u,u.runTo)<max(6,u.speed*.5)){keys.gas=0;keys.brake=true}
  return keys
 }
 const player=closest(b,u)
 if(!player)return {gas:0,steer:0,brake:true}
 u.target=player
 const d=dist(player,u),seen=player.spotted,slot=u.patrol
 let destination,desired=0
 if(seen){
  // The tail car closes on the rear bumper. Other units peel off to cut corners
  // or intercept at the next intersection, with the truck attempting a box-in.
  const predictive=slot===0?.14:slot===1?1.13:slot===2?1.62:.77
  const lead=min(predictive,d/max(10,abs(player.speed)+u.spec.v*.5)+slot*.19)
  const flank=slot===0?0:slot===1?2.45:slot===2?-2.45:1.55
  const lane=heading(player,player.yaw,0,d<9?flank*.6:flank)
  destination={x:lane.x+lead*player.vx,z:lane.z+lead*player.vz}
  // An interceptor commits to its predicted junction. A hard turn by the driver
  // can send it down the wrong alley, even while the tail still has contact.
  if(slot&&d>8&&abs(player.speed)>10){
   if(u.commitUntil>b.t&&dist(u,u.intercept)>6)destination=u.intercept
   else{
    u.intercept=destination
    u.commitUntil=b.t+(slot===1?1.58:slot===2?2.16:1.75)
   }
  }else u.commitUntil=0
  desired=min(u.spec.v*1.27,abs(player.speed)+clamp((d-4)*.36,3,17))
  const driverPace=player.spec.v*(1+.02*player.kit.engine)
  const cap=driverPace*(.64+b.heat*.043+(b.level-1)*.19)
  desired=min(desired,clamp(cap,20,37)*(slot===2?1.06:slot===3?.85:1))
  if(d<9)desired=min(desired,max(2.6,abs(player.speed)+1))
  if(d<5&&abs(player.speed)<4)desired=0
 }else{
  u.commitUntil=0
  const mark=player.mark
  const age=b.t-player.sight
  const r=min(b.limit*.37,max(0,age-.55)*(slot===0?7:13))
  destination=heading(mark,slot*PI*.5+Math.floor(age/3)*1.24,r)
  if(hypot(destination.x,destination.z)>b.limit-6)destination=b.lastSeen
  desired=age<1.3?24:12+b.heat*1.35
 }
 const keys=steerTo(b,u,destination,desired,dt)
 if(seen&&d<5&&abs(player.speed)<4){keys.gas=0;keys.brake=true}
 u.lock=seen&&d<41&&abs(angle(bearing(u,player)-u.yaw))<.8&&b.clear(u,player)?player:null
 keys.fire=b.heat>=4&&u.lock&&d>11&&((b.t+slot*1.83)%5)<.44
 return keys
}

function deployStrip(b,p){
 const L=b.limit,speed=abs(p.speed),w=L>180?7.2:5.7
 if(speed<13||p.air||p.puncture>0)return false
 const side=(b.heat%2?1:-1)*.92
 for(const delay of [2.4,2.1,1.8,1.55]){
  const travel=clamp(speed*delay,L>180?46:32,L>180?102:69)
  const dest=heading(p,p.yaw,travel,side)
  if(hypot(dest.x,dest.z)>L-8||b.blocked(dest.x,dest.z,w*.55))continue
  if(!laneClear(b,p,dest,.25)||b.players.some(u=>u.hp&&dist(dest,u)<25))continue
  if(b.blocks.some(m=>dist(m,dest)<26))continue
  if(b.blocks.length===3)b.blocks.shift()
  b.blocks.push({...dest,yaw:angle(p.yaw),w,life:22})
  b.emit('roadblock',p)
  return true
 }
 return false
}

function spikeHazards(b,dt){
 for(let i=b.blocks.length-1;i>=0;i--){
  const m=b.blocks[i]
  m.life-=dt
  if(m.life<=0){b.blocks.splice(i,1);continue}
  const c=cos(m.yaw),s=sin(m.yaw)
  for(const p of b.players){
   if(!p.hp||p.y>.34||p.shield>0||p.puncture>0||m.life>21.35)continue
   const x=p.x-m.x,z=p.z-m.z
   if(abs(c*x-s*z)>m.w*.5+(p.spec.bike?.35:.85)||abs(s*x+c*z)>1.65)continue
   p.puncture=3.1;p.boostTime=0;p.boost=false
   p.vx*=.56;p.vz*=.56;p.speed*=.56
   b.emit('spikes',p);b.blocks.splice(i,1);break
  }
 }
 if(b.heat>=2&&(b.nextTrap-=dt)<=0){
  const target=b.players.find(p=>p.hp&&p.spotted&&abs(p.speed)>13)
  b.nextTrap=target&&deployStrip(b,target)?max(6,16-b.heat*1.7):.8
 }
}

function updateDriver(b,p,dt){
 const speed=hypot(p.vx,p.vz)
 p.puncture=max(0,p.puncture-dt)
 p.hidden=speed<14&&b.hideouts.some(h=>dist(p,h)<=h.r)
 const city=b.limit>=200
 const range=(city?43:30)+b.heat*(city?2.9:2.2)
 let seen=false,close=0
 if(p.shot>.01)p.alert=.75
 else p.alert=max(0,p.alert-dt)
 for(const u of b.patrols){
  if(!u.hp||u.crash>0||u.jam>0)continue
  const d=dist(u,p)
  const reach=p.hidden&&!p.alert?9:p.alert>0?range*1.35:p.spotted?range:range*.72
  if(d>reach)continue
  const ahead=abs(angle(bearing(u,p)-u.yaw))
  if(d>(p.hidden?8:10)&&ahead>(p.spotted?1.15:.94)&&!p.alert)continue
  if(!b.clear(u,p))continue
  seen=true
  if(d<8.5)close++
 }
 if(seen){
  p.sight=b.t
  p.mark.x=p.x+p.vx*.48;p.mark.z=p.z+p.vz*.48
  b.lastSeen.x=p.x;b.lastSeen.z=p.z;b.lastSight=b.t
 }
 const contact=seen||b.t-p.sight<.28
 if(contact!==p.spotted){
  if(contact){if(b.t-p.lostAt>.72)b.emit('found',p)}
  else{p.lostAt=b.t;b.emit('lost',p)}
  p.spotted=contact
 }
 if(close&&speed<5.8&&b.t>4&&!p.air&&!p.shield){
  const rise=(.21+.047*(close-1)+.014*b.heat)*(.78+.22*b.level)
  p.arrest=min(1,p.arrest+dt*rise*(speed<3?1:.52))
 }else p.arrest=max(0,p.arrest-dt*(speed>12?.58:.27))
 if(p.arrest>=1){
  p.busted=true;p.hp=0;p.lock=null;p.vx=p.vz=p.speed=0;p.boost=false;p.died=b.t
  b.emit('busted',p);return 0
 }
 const drift=max(0,p.drift-p.priorDrift)
 const score=max(0,p.score-p.priorScore-drift)
 const kills=max(0,p.kills-p.priorKills)
 p.priorScore=p.score;p.priorDrift=p.drift;p.priorKills=p.kills
 // Car damage, takedowns and drift already earn match points. Add a speed reward
 // without feeding that same score back into the bounty on the next step.
 const drive=speed>7?(min(speed,54)*.98+(p.spotted?10:1))*dt:0
 p.driveBank=(p.driveBank||0)+drive
 const points=Math.floor(p.driveBank)
 p.score+=points;p.priorScore+=points;p.driveBank-=points
 return drive+drift*.75+score*.45+55*kills
}

export function tickChase(b,dt){
 spikeHazards(b,dt)
 let earning=0,n=0,leader=null
 for(const p of b.players)if(p.hp>0){
  const gain=updateDriver(b,p,dt)
  if(!p.hp)continue
  earning+=gain;n++
  if(!leader||p.score>leader.score)leader=p
 }
 if(!n||b.timeLeft===0){
  b.chase='busted'
  b.finish(b.patrols.find(u=>u.hp)||null,-1,false)
  return
 }
 b.bountyRaw+=earning/(1+.70*(n-1))
 b.reached=b.bounty=Math.floor(b.bountyRaw)
 const heat=heatBands.reduce((sum,k)=>sum+Number(k<=b.bounty),0)
 if(heat>b.heat){
  b.heat=b.wave=heat;b.emit('heat',leader)
  for(const u of b.patrols)if(u.reserve&&heat>=u.patrol){
   u.reserve=false;u.respawn=.4+(u.patrol-2)*.7
  }
  if(heat===2)b.nextTrap=1.5
 }
 let best=null,visible=false
 for(const p of b.players)if(p.hp){
  visible=visible||p.spotted
  const prior=p.escape
  if(p.spotted||b.bounty<b.targetScore)p.escape=0
  else{
   p.escape=min(1,p.escape+dt*(p.hidden?2:1)/8)
   if(prior<.2&&p.escape>=.2)b.emit('cooldown',p)
  }
  if(!best||best.escape<p.escape)best=p
 }
 if(best.escape>=1){
  b.chase='escaped';b.emit('escape',best);b.finish(best);return
 }
 b.chase=best.escape>=.2?'cooldown':best.escape>0||!visible?'search':'pursuit'
 // Distant reserves may intercept along a new street. During cooldown reinforcements
 // are held back so a successful evasion is never undone by a spawn on the driver.
 if((b.reinforce-=dt)<=0&&best.escape===0){
  const far=b.patrols.find(u=>u.hp&&(b.t-(u.lastDeploy||0))>10&&
   b.players.every(p=>!p.hp||dist(p,u)>min(175,b.limit*.84)))
  if(far&&(visible||b.t-b.lastSight>4)){
   const loc=placePatrol(b,far)
   Object.assign(far,loc,{vx:0,vz:0,speed:0,steer:0})
   b.reinforce=9
  }else b.reinforce=1.3
 }
}
