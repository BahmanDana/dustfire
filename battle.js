import {extraCars} from './fleet.js'
import {extraCooldown,extraSpecial,tickSpecials} from './weapons.js'
import {ArenaRules,unitCount,normalizeKit} from './simulation-rules.js'
import {placePatrol,pursuitInput} from './pursuit.js'

export const cars = [
  {name:'تندر',en:'THUNDER',color:0x303743,hp:175,v:36,a:19,turn:2.27,mass:1,stats:[8,7,8]},
  {name:'کرگدن',en:'RHINO',color:0x20495b,hp:235,v:31,a:17,turn:1.96,mass:1.42,stats:[6,9,6]},
  {name:'افعی',en:'VIPER',color:0xae1c20,hp:145,v:41,a:23,turn:2.54,mass:.88,stats:[9,5,9]},
  {name:'شبح نقره‌ای',en:'SPECTRE',color:0xa9b3bf,hp:138,v:46,a:25,turn:2.18,mass:.92,stats:[10,4,7]},
  {name:'سیاه‌گوش',en:'LYNX',color:0xe7e4dc,hp:160,v:37,a:22,turn:2.90,mass:.83,stats:[8,6,10]},
  {name:'دژ',en:'BASTION',color:0x596040,hp:280,v:30,a:16,turn:1.86,mass:1.72,stats:[6,10,5]},
  {name:'شاهین',en:'FALCON',color:0xc92424,hp:112,v:48,a:29,turn:2.68,mass:.43,bike:true,stats:[10,3,9]},
  {name:'کوچ‌نشین',en:'NOMAD',color:0xa56840,hp:135,v:40,a:25,turn:2.98,mass:.52,bike:true,stats:[9,5,10]},
  ...extraCars
]
export const names=['شبح','راهزن','عقرب','طوفان','کفتار','شکارچی','گرگ','کبریت','صاعقه','طاعون','رعد']
export const specialCooldown=[3.5,9,6,6.5,4,...extraCooldown]
const armorId=n=>Number.isInteger(n)&&n>=0&&n<=9?n:0
const lightweight=cars.map(s=>({...s,hp:Math.round(s.hp*.9),a:s.a*1.12,turn:s.turn*1.12}))
const heavy=cars.map(s=>({...s,hp:Math.round(s.hp*1.25),a:s.a*.9,v:s.v*.9}))
const titan=cars.map(s=>({...s,hp:Math.round(s.hp*1.4),a:s.a*.85,v:s.v*.85,turn:s.turn*.85}))
export const specFor=(type,armor=0)=>(armor===1?lightweight:armor===2?heavy:armor===9?titan:cars)[type]
const gear=n=>Number.isInteger(n)&&n>=0&&n<specialCooldown.length?n:0
export const clamp=(a,b,c)=>Math.min(c,Math.max(b,a)), rnd=(a,b)=>a+Math.random()*(b-a)
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z), aim=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z)
const difficulty=[.68,1,1.35], colors=[0x933e28,0xc39a45,0x276068,0x842832,0x4a5d48,0x6a6279,0x7991a7]
const mod=(n,m)=>((n%m)+m)%m
function unit(i,type,x,z,yaw,level=1,human=false,armor=0){
 const spec=specFor(type,armor), max=human?spec.hp:Math.round(spec.hp*.90*level)
 return {i,type,human,x,z,yaw,spec,max,hp:max,armor,color:human?spec.color:colors[(i-1)%colors.length],
  name:human?'بازیکن '+(i+1):names[i-1],team:-1,boss:false,police:false,flag:-1,captures:0,kit:normalizeKit(),
  y:0,vy:0,pitch:0,roll:0,air:false,crash:0,freeze:0,drift:0,driftPool:0,died:0,deaths:0,recover:0,
  vx:0,vz:0,speed:0,slip:0,steer:0,gunYaw:0,shot:0,hit:0,boost:false,nitro:100,rocket:6,mine:4,
  gun:0,release:0,drop:0,block:0,reverse:0,phase:0,brain:0,load:rnd(2,5),cool:rnd(1,3),
  target:null,lock:null,score:0,kills:0,hits:0,shield:0,regen:0,boostTime:0,resetTime:0,
  weapon:i%specialCooldown.length,special:human?0:4.5+i*.88,specialTotal:human?specialCooldown[0]:4.5+i*.88,jam:0,cycleHeld:false,
  burn:0,burnOwner:null,finished:false,finishTime:0,
  lap:1,rank:i+1,progress:0,checkpoint:0,wrongWay:false,respawn:0,offset:0,lapTime:0,bestLap:0}
}
export class Battle extends ArenaRules{
 constructor(obstacles,emit,type,mode,level,options={}){
  super()
  this.obs=obstacles;this.emit=emit;this.mode=mode;this.level=difficulty[level]??1
  this.track=mode===2?options.track:null;this.laps=3
  this.weather=options.weather??0;this.grip=[1,.82,.97,.72][this.weather]??1
  this.t=0;this.wave=1;this.between=0;this.end='';this.winner=null;this.grace=0
  this.setup(options)
  const roster=options.roster?.length?options.roster.slice(0,8):[{...options,type}]
  if(roster.length===1&&options.players===2)roster.push({type:options.type2??1,armor:options.armor2,
    weapon:options.weapon2,team:options.team2??1,kit:options.kit2})
  if(mode===6)roster.length=1
  this.players=roster.map((p,i)=>{
   const u=unit(i,Number.isInteger(p.type)&&cars[p.type]?p.type:0,0,i?-44:44,i?Math.PI:0,1,true,armorId(p.armor))
   u.weapon=gear(p.weapon);u.specialTotal=specialCooldown[u.weapon];u.kit=normalizeKit(p.kit)
   if(u.kit.driver===3)u.shield=7
   if(typeof p.name==='string'&&p.name)u.name=p.name.slice(0,24)
   u.color=u.kit.color||(i&&u.type===roster[0].type?0xc4ad8e:u.spec.color)
   if(this.teamMode)u.team=p.team??-1
   if(mode===1&&roster.length===2){u.x=i?3:-3;u.z=44;u.yaw=0}
   return u
  })
  this.p=this.players[0]
  this.ammo=[];this.items=[]
  if(mode===2){
   // Match the field to the entrants' class, preserving the manual difficulty adjustment.
   this.packScale=(Math.max(...this.players.map(p=>p.spec.v))-36)*.012
   this.grid();return
  }
  this.spawn()
  this.arenaStart()
  let types=['health','rocket','shield','mine','rocket','health','rocket','shield','mine','health','rocket','mine']
  types.forEach((type,i)=>{
   let a=(i%8)*Math.PI/4+(i>=8?Math.PI/4:0),r=i<8?this.limit*.62:this.limit*.28
   if(i>=8)a=(i-8)*Math.PI*.5+Math.PI*.25
   let x=Math.sin(a)*r,z=Math.cos(a)*r
   for(let j=0;j<20&&this.blocked(x,z,3);j++){a+=.13;x=Math.sin(a)*r;z=Math.cos(a)*r}
   this.items.push({x,z,type,cool:0})
  })
  this.items.push({x:2.9,z:16,type:'rocket',cool:0},{x:-3.35,z:-16,type:'health',cool:0})
 }
 get score(){return this.p.score}
 get kills(){return this.p.kills}
 get hits(){return this.p.hits}
 spawn(){
  const humans=this.players.length
  const count=unitCount(this.mode,humans,this.wave)-humans
  const rivals=cars.map((_,i)=>(i*7+1+this.map*3)%cars.length).filter(i=>!this.players.some(p=>p.type===i))
  let starts=[[-1,-17],[42,0],[-42,0],[0,86],[-4,-87]]
  this.units=[...this.players]
  for(let i=humans;i<count+humans;i++){
   let [x,z]=starts[(i-humans)%starts.length]
   if(humans===2&&!this.mode&&i===2){x=0;z=0}
   if(this.wave>1){
    for(let n=0;n<40;n++){
      const a=rnd(0,6.283),r=rnd(.6,.92)*this.limit;x=Math.sin(a)*r;z=Math.cos(a)*r
      if(!this.blocked(x,z,4)&&this.units.every(u=>dist(u,{x,z})>(u.human?50:22)))break
    }
   }
   const type=this.mode===1?(i+this.wave-1)%cars.length:this.mode===5&&i===humans?21:this.mode===7?[11,11,25,13][i-humans]:rivals[i-humans]
   const u=unit(i,type,x,z,aim({x,z},this.p),(.74+.26*this.level)*(this.mode===1?Math.min(1.7,.76+this.wave*.095):1))
   u.weapon=(i+this.map*3+this.wave-1)%specialCooldown.length
   if(this.blocked(x,z,2))Object.assign(u,this.spot(x,z,u))
   this.units.push(u)
  }
 }
 blocked(x,z,r){return this.obs.some(o=>!o.broken&&(x-o.x)**2+(z-o.z)**2<(o.r+r)**2)}
 clear(a,b){
  const dx=b.x-a.x,dz=b.z-a.z,dd=dx*dx+dz*dz||1
  for(const o of this.obs){
   if(o.broken)continue
   let t=((o.x-a.x)*dx+(o.z-a.z)*dz)/dd
   if(t>.02&&t<.98&&(a.x+t*dx-o.x)**2+(a.z+t*dz-o.z)**2<o.r*o.r*.83)return false
  }
  return true
 }
 target(u){
  let target=null,best=1e5
  for(let v of this.units)if(v.hp>0&&this.hostile(u,v)){
   let d=dist(u,v),angle=Math.abs(wrap(aim(u,v)-u.yaw))
   if(this.track){
    const length=this.track.length
    const gap=Math.abs(mod(v.progress-u.progress+length*.5,length)-length*.5)
    if(gap>d*1.25+8)continue
   }
   let cost=d+angle*47-(u.lock===v?10:0)
   const range=u.weapon===2&&angle<.22&&u.special<=0?160:this.track?85:125
   if(angle<(d<13?1.26:.79)+(u.lock===v?.15:0)&&d<range&&cost<best&&this.clear(u,v)){target=v;best=cost}
  }
  return target
 }
 ai(u,dt){
  if(this.mode===7)return pursuitInput(this,u,dt)
  u.brain-=dt;u.cool-=dt;u.load-=dt;u.reverse-=dt
  if(u.brain<=0||!u.target?.hp){
   u.brain=rnd(1.3,3.8)
   let best=1e5
   for(let v of this.units)if(v.hp>0&&this.hostile(u,v)){
    let cost=(dist(u,v)+rnd(0,22))*(v.flag>=0?.42:v.human?1:1.15)+(this.clear(u,v)?0:26)
    if(cost<best){best=cost;u.target=v}
   }
  }
  let v=u.target||this.p,d=dist(u,v),a=aim(u,v),look=a,angle=wrap(a-u.yaw)
  const orbit=Math.sin(this.t*.47+u.i*11)>0?-1:1
  if(d<20&&u.i!==1)look+=orbit*(1.9-d*.075)
  if(d<9)look+=orbit*.7
  const destination=this.aiDestination(u)
  if(destination)look=aim(u,destination)
  let avoid=0
  for(let o of this.obs){
    if(o.broken||Math.abs(o.x-u.x)>o.r+24||Math.abs(o.z-u.z)>o.r+24)continue
    let delta=wrap(aim(u,o)-u.yaw),distance=dist(u,o)
    let lat=Math.sin(delta)*distance, rect=o.r+2.55
    if(Math.cos(delta)>0&&Math.abs(lat)<rect&&distance-o.r<7+Math.abs(u.speed)*.36){
     avoid=(lat>0?-1:1)*(1.55-Math.abs(lat)*.45/rect);break
    }
  }
  if(Math.hypot(u.x,u.z)>this.limit-12&&Math.abs(wrap(Math.atan2(u.x,u.z)-u.yaw))>1.45){look=Math.atan2(u.x,u.z);avoid=0}
  let steer=clamp(wrap(look+avoid-u.yaw)*1.8,-1,1)
  let gas=d>31?.91:d<11?.76:.59
  if(destination)gas=dist(u,destination)>14?1:.5
  if(Math.abs(steer)>.95&&u.speed>13)gas=.03
  if(Math.abs(u.speed)<2.8)u.block+=dt;else u.block=0
  if(u.block>1.05){u.reverse=.92;u.block=0}
  if(u.reverse>0){steer=-steer;gas=-1}
  if(u.cool<0){u.cool=rnd(2.4,4.2)/this.level;u.phase=rnd(.55,1.17)}
  u.phase-=dt
  let can=v.hp>0&&this.hostile(u,v)&&d<91&&Math.abs(angle)<(d<28?2.12:1)&&this.t>2.1&&this.clear(u,v)
  u.lock=can?v:null
  let rocket=can&&u.load<0&&d>11&&Math.abs(angle)<.8
  if(rocket)u.load=rnd(6.75,10.5)/this.level
  const boost=destination?dist(u,destination)>42&&Math.abs(steer)<.22:d>63&&Math.abs(angle)<.28
  return {steer,gas,fire:can&&u.phase>0,rocket,boost:boost&&u.nitro>42,brake:false}
 }
 // Distances are unwrapped across the finish line, preserving signed reverse progress.
 road(s,offset=0){
  const {length,points}=this.track,n=points.length,index=mod(s,length)*n/length
  const j=Math.floor(index),t=index-j,a=points[j%n],b=points[(j+1)%n]
  const yaw=a.yaw+wrap(b.yaw-a.yaw)*t
  return {x:a.x+(b.x-a.x)*t+Math.cos(yaw)*offset,z:a.z+(b.z-a.z)*t-Math.sin(yaw)*offset,yaw}
 }
 grid(){
  const {length,width}=this.track
  this.units=[...this.players]
  const rivals=cars.map((_,i)=>(i+3*(this.track.map||0))%cars.length).filter(i=>!this.players.some(p=>p.type===i))
  for(let i=this.units.length;i<8;i++)this.units.push(unit(i,rivals[i-this.players.length],0,0,0))
  for(const u of this.units){
   // Players line up side by side in the middle row.
   const pos=[2,3,0,1,4,5,6,7][u.i]
   u.progress=-3-9*Math.floor(pos/2)-(pos%2)*1.1
   u.offset=(pos%2?1:-1)*Math.min(3,width*.18)
   Object.assign(u,this.road(u.progress,u.offset))
   u.rank=pos+1;u.lane=u.offset;u.laneTimer=rnd(2.4,4.2)
   u.paceBias=.04*Math.sin(1.9*u.i+(this.track.map||0)*2.5)
   u.rocket=3;u.mine=2;u.drop=5+u.i*.7;u.load=3+u.i*.68
  }
  const count=clamp(Math.round(length/47),9,24)
  const kinds=['boost','rocket','health','mine','boost','shield','rocket','health']
  for(let k=0;k<count;k++){
   const progress=(k+.6)*length/count
   const offset=(k%3-1)*width*.19
   this.items.push({...this.road(progress,offset),progress,offset,type:kinds[k%kinds.length],cool:0})
  }
 }
 // Only match nearby segments. This prevents shortcuts on adjacent bends.
 project(u){
  const {points,length}=this.track,n=points.length,step=length/n
  const center=Math.floor(u.progress/step),reach=Math.ceil(7/step)+1
  let best=Infinity,at=u.progress
  for(let k=center-reach;k<=center+reach;k++){
   const a=points[mod(k,n)],b=points[mod(k+1,n)]
   const dx=b.x-a.x,dz=b.z-a.z,x=u.x-a.x,z=u.z-a.z
   const t=clamp((x*dx+z*dz)/(dx*dx+dz*dz||1),0,1)
   const d=(x-t*dx)**2+(z-t*dz)**2
   if(d<best){best=d;at=(k+t)*step}
  }
  u.progress=at
  const ref=this.road(at)
  u.offset=(u.x-ref.x)*Math.cos(ref.yaw)-(u.z-ref.z)*Math.sin(ref.yaw)
  return ref
 }
 reset(u,revive=false){
  let place
  if(this.track){
   const lanes=[0,-3.7,3.7]
   for(const offset of lanes){
    u.offset=offset;place=this.road(u.progress,offset)
    if(this.units.every(v=>v===u||!v.hp||dist(v,place)>3.9))break
   }
  }else if(revive&&u.home){
   place={...this.spot(u.home.x,u.home.z,u),yaw:u.team?Math.PI:0}
  }else if(revive&&u.police){
   place=placePatrol(this,u)
  }else if(revive){
   const friend=this.players.find(v=>v!==u&&v.hp)
   place={x:0,z:44,yaw:0}
   if(friend)for(let i=0;i<8;i++){
    const x=friend.x+Math.sin(i*Math.PI/4)*6,z=friend.z+Math.cos(i*Math.PI/4)*6
    if(Math.hypot(x,z)<this.limit-6&&!this.blocked(x,z,3)){place={x,z,yaw:friend.yaw};break}
   }
  }else{
   const r=Math.hypot(u.x,u.z)
   place={x:u.x,z:u.z,yaw:r>12?Math.atan2(u.x,u.z):u.yaw}
   for(let i=0;i<8;i++){
    const a=place.yaw+i*Math.PI/4
    if(!this.blocked(u.x-4*Math.sin(a),u.z-4*Math.cos(a),2)){place.yaw=a;break}
   }
  }
  Object.assign(u,place,{vx:0,vz:0,speed:0,slip:0,steer:0,gunYaw:0,wrongWay:false,boost:false,
   boostTime:0,block:0,resetTime:2.5,lock:null,respawn:0,y:0,vy:0,pitch:0,roll:0,air:false,crash:0,ramp:null})
  if(revive){
   u.hp=u.max;u.shield=u.police?.6:2.3;u.jam=0;u.freeze=0;u.burn=0;u.burnOwner=null
   u.rocket=Math.max(u.rocket,2);u.mine=Math.max(1,u.mine);u.nitro=100
   this.emit('respawn',u)
  }
 }
 raceAI(u,dt){
  // Follow the racing line with a variable preview horizon. Look further ahead to brake.
  const s=u.progress,speed=Math.max(0,u.speed),look=clamp(7+speed*.32,7,21)
  const ref=this.road(s),near=this.road(s+look),far=this.road(s+look*2.15)
  const bend=wrap(near.yaw-ref.yaw),next=wrap(far.yaw-near.yaw)
  const curvature=Math.max(Math.abs(bend),Math.abs(next)*.87)/look
  if((u.laneTimer-=dt)<=0){
   u.laneTimer=rnd(1.7,3.8);u.lane=rnd(-2.6,2.6)
   for(const it of this.items){
    const gap=mod(it.progress-s,this.track.length)
    if(gap>12&&gap<54&&!it.cool&&(it.type==='boost'||(it.type==='health'&&u.hp<u.max*.7)))u.lane=it.offset
   }
  }
  let lane=u.lane,tail=false,safeSpeed=Infinity
  for(const v of this.units)if(v!==u&&v.hp>0&&!v.finished){
   const gap=mod(v.progress-s+this.track.length/2,this.track.length)-this.track.length/2
   if(gap>0&&gap<15&&Math.abs(v.offset-u.offset)<2.5){
    // At launch stay in separate files. Pass slower traffic once the field has stretched.
    if(this.t<1.6||gap<7)safeSpeed=Math.min(safeSpeed,Math.max(3,v.speed+(gap-6)*1.8))
    if(this.t>=1.6&&Math.abs(v.offset-lane)<2.8)lane=v.offset<0?3.2:-3.2
   }
   if(gap<0&&gap>-19&&Math.abs(v.offset-u.offset)<4)tail=true
  }
  const target=this.road(s+look,lane*clamp(1-curvature*8,.42,1))
  const delta=wrap(aim(u,target)-u.yaw)
  let steer=clamp(delta*2.55+bend*.55,-1,1)
  const leader=this.players.reduce((s,p)=>Math.max(s,p.progress),-Infinity)
  const pace=clamp((leader-s)/170,-.13,.13)
  const aggression=.91+this.packScale+(this.level-1)*.42+pace+u.paceBias
  const straight=(35+(u.spec.v-36)*.12)*aggression
  const corner=Math.sqrt(34*this.grip/Math.max(.0005,curvature))*(.91+aggression*.13)*clamp(u.spec.turn/2.35,.94,1.055)
  const goal=Math.min(straight,corner,safeSpeed,Math.abs(delta)>.82?14:60)
  let gas=clamp(.17+(goal-speed)*.42,-.8,1)
  if(speed<Math.min(7,safeSpeed))gas=1
  const boost=this.t>2.6&&safeSpeed===Infinity&&curvature<.014&&Math.abs(delta)<.20&&speed>15&&speed<straight*1.27&&u.nitro>26&&pace>-.065&&this.level>.8
  if((speed<3||u.wrongWay)&&this.t>1)u.block+=dt
  else u.block=0
  if(u.block>1.25)this.reset(u)
  u.lock=this.target(u)
  u.cool-=dt;u.phase-=dt;u.load-=dt
  if(u.lock&&u.cool<=0&&this.t>1.8){u.phase=rnd(.6,1.05);u.cool=rnd(2.4,4.6)/this.level}
  const rocket=u.lock&&u.load<=0&&dist(u,u.lock)>6
  if(rocket)u.load=rnd(5,9)/this.level
  const mine=tail&&u.drop<=0&&u.mine>0
  return {steer,gas,boost,brake:false,rocket,mine,fire:u.lock&&u.phase>0}
 }
 raceStep(u,dt){
  const {length,width}=this.track
  const ref=this.project(u),x=Math.cos(ref.yaw),z=-Math.sin(ref.yaw)
  const limit=width*.5-(u.spec.bike?.55:1.18)
  if(Math.abs(u.offset)>limit){
   const side=Math.sign(u.offset)
   this.wall(u,-side*x,-side*z,Math.abs(u.offset)-limit)
   u.offset=side*limit
   // Glancing collisions guide the nose back down the road instead of pinning it.
   const error=wrap(ref.yaw-u.yaw)
   if(Math.abs(error)<1.64&&error*side>0)u.yaw=wrap(u.yaw+error*(1-Math.exp(-7*dt)))
  }
  const along=-u.vx*Math.sin(ref.yaw)-u.vz*Math.cos(ref.yaw)
  u.wrongWay=along<-3||Math.abs(wrap(ref.yaw-u.yaw))>1.88
  const mark=Math.floor(u.progress/length*8)
  if(mark===u.checkpoint+1){
   u.checkpoint=mark
   if(mark%8===0){
    u.bestLap=u.bestLap?Math.min(u.bestLap,u.lapTime):u.lapTime
    if(mark===this.laps*8){
     const extra=Math.max(0,u.progress-this.laps*length)
     u.finishTime=Math.max(.001,this.t-clamp(extra/Math.max(.1,along),0,dt))
     u.finished=true;u.lock=null;u.boost=false;u.shot=0;u.burn=0;u.jam=0
     u.coast=u.progress;u.wrongWay=false
    }else{
     u.lap++;u.lapTime=0;u.score+=250;u.rocket=Math.min(12,u.rocket+2);u.mine=Math.min(8,u.mine+1)
     this.emit('lap',u,u.lap)
    }
   }
  }
 }
 // Keep finishers moving in a non-colliding lane, leaving their scored distance unchanged.
 coast(u,dt){
  u.speed=Math.max(11,u.speed*Math.exp(-dt*.48))
  u.coast+=dt*u.speed
  u.offset+=((u.rank%2?1:-1)*this.track.width*.35-u.offset)*(1-Math.exp(-dt*1.4))
  const ref=this.road(u.coast,u.offset)
  u.vx=(ref.x-u.x)/dt;u.vz=(ref.z-u.z)/dt
  Object.assign(u,ref);u.slip=0;u.steer=0;u.hit=0;u.shield=0
 }
 raceOrder(dt){
  const order=[...this.units].sort((a,b)=>a.finished&&b.finished?a.finishTime-b.finishTime||a.rank-b.rank:
   Number(b.finished)-Number(a.finished)||b.progress-a.progress||a.rank-b.rank)
  order.forEach((v,i)=>v.rank=i+1)
  this.podium=order.slice(0,3)
  if(!order[0].finished)return
  if(!this.winner){
   this.winner=order[0];this.winner.score+=1000;this.grace=30
  }else this.grace=Math.max(0,this.grace-dt)
  if(!this.grace||this.players.every(p=>p.finished)){
   this.end=this.winner.human?'win':'lose'
   this.grace=0
  }
 }
 wreck(u,strength,side){
  if(u.crash||u.shield||u.air||strength<(u.spec.bike?26:42))return
  u.crash=u.spec.bike?.94:1.13;u.tumble=u.crash;u.side=side>=0?1:-1
  u.boost=false;u.boostTime=0;u.vx*=.55;u.vz*=.55
  this.emit('roll',u)
 }
 altitude(u,dt){
  if(u.air){
   u.vy-=17.5*dt;u.y+=u.vy*dt
   u.pitch+=(Math.atan2(u.vy,Math.max(14,Math.abs(u.speed)))-u.pitch)*Math.min(1,dt*4)
   if(u.y<=0){
    const impact=-u.vy
    u.y=0;u.vy=0;u.air=false;u.pitch=0
    this.emit('land',u,impact)
    if(impact>14)this.damage(u,(impact-14)*2,null,'crash')
    if(impact>8)u.score+=Math.round(impact*1.5)
   }
   return
  }
  if(u.crash>0){
   const phase=1-u.crash/u.tumble
   u.roll=u.side*(u.spec.bike?1.47*Math.sin(Math.PI*phase):Math.PI*2*phase)
   u.y=u.spec.bike?0:.65*Math.sin(Math.PI*phase);u.pitch=0;u.ramp=null
   return
  }
  u.roll=0
  for(const ramp of this.ramps){
   const x=u.x-ramp.x,z=u.z-ramp.z
   if(Math.abs(x)>ramp.len+ramp.w||Math.abs(z)>ramp.len+ramp.w)continue
   const s=Math.sin(ramp.yaw),c=Math.cos(ramp.yaw)
   const length=-s*x-c*z+ramp.len*.5
   if(length<0||length>ramp.len||Math.abs(x*c-z*s)>ramp.w*.5)continue
   const forward=-s*u.vx-c*u.vz
   if(u.ramp!==ramp&&(forward<0||length>ramp.len*.65))continue
   u.ramp=ramp;u.y=ramp.h*length/ramp.len;u.vy=clamp(forward*ramp.h/ramp.len,0,13)
   u.pitch=Math.atan2(ramp.h,ramp.len)*Math.cos(ramp.yaw-u.yaw)
   return
  }
  if(u.ramp&&u.y>.08){
   u.air=true
   if(u.y>u.ramp.h*.74&&u.vy>1)u.vy=Math.min(13,u.vy*1.2+1.6)
   else u.vy=0
  }else{u.y=0;u.pitch=0}
  u.ramp=null
 }
 strike(o,power,u){
  if(!o?.breakable||o.broken)return
  o.hp=Math.max(0,o.hp-power)
  if(o.hp>0)return
  o.broken=true;u.score+=25;this.emit('break',o,u)
  if(o.kind==='barrel'){
   this.emit('boom',{x:o.x,z:o.z,type:'rocket',owner:u})
   for(const v of this.units)if(v.hp&&dist(o,v)<11)this.damage(v,(11-dist(o,v))*4,v===u?null:u,'explosive')
  }
 }
 drive(u,input,dt){
  let {steer=0,gas=0,boost,brake}=input
  let {a,v,turn}=u.spec
  const kit=u.kit
  a*=1+.06*kit.engine;v*=1+.02*kit.engine
  if(kit.height===1)turn*=1.06
  if(u.freeze){a*=.35;v*=.35;turn*=.55;boost=false}
  if(u.puncture>0){a*=.47;v*=.52;turn*=.68;boost=false}
  if(u.police){a*=.84+.045*this.heat;turn*=1.08;v*=.91+.031*this.heat}
  if(u.crash){gas=0;steer=0;boost=false;brake=true;turn=0}
  if(u.air){turn*=.1;gas=0;brake=false;boost=false}
  if(!u.human&&!this.track&&!u.police){
   v*=this.teamMode?.89:.75;a*=.86
  }
  if(this.track&&u.human&&Math.abs(steer)<.06&&u.speed>6){
   const ref=this.road(u.progress+6)
   const err=wrap(ref.yaw-u.yaw)
   if(Math.abs(err)<.75)steer=clamp(err*.8+u.offset*.014,-.2,.2)
  }
  let s=Math.sin(u.yaw),c=Math.cos(u.yaw)
  let along=-s*u.vx-c*u.vz
  u.braking=brake||gas<0
  const steeringRate=u.spec.bike?14:11/Math.sqrt(u.spec.mass)
  const fast=clamp((Math.abs(along)-23)/27,0,1)
  if(u.human&&!brake)steer*=1-fast*(u.spec.bike?.24:.13)
  // Return to centre more quickly when the driver lets go or reverses lock.
  u.steer+=(steer-u.steer)*(1-Math.exp(-steeringRate*dt*(u.steer*steer<=0?1.38:1)))
  u.yaw=wrap(u.yaw+u.steer*turn*(brake?1.5:1)*clamp((Math.abs(along)+2)*.155,0,1)*(along<-1?-1:1)*dt/(1+.012*Math.abs(along)))
  s=Math.sin(u.yaw);c=Math.cos(u.yaw)
  let sp=-s*u.vx-c*u.vz
  u.boost=!!(!u.jam&&!u.air&&!u.freeze&&!u.puncture&&(u.boostTime>0||(boost&&u.nitro>0&&u.regen<=0))&&gas>=0&&!brake)
  if(u.boost&&u.boostTime<=0){u.nitro=Math.max(0,u.nitro-34*(1-.06*kit.turbo)*dt);if(!u.nitro)u.regen=1.6}
  else if(!u.jam){u.regen-=dt;u.nitro=Math.min(100,u.nitro+14*(kit.driver===1?1.35:1)*dt)}
  if(u.jam)a*=.48
  let thrust=u.boost?1:(Math.abs(gas)<.045?0:gas)
  if(thrust)sp+=thrust*dt*(sp*thrust<0?35:a+(u.boost?22*(1+kit.turbo*.1):0))
  const max=sp<0?13:v*(u.boost?1.48:1)
  const drag=this.surface==='sand'?.16:this.surface==='dirt'?.12:.083
  sp*=Math.exp(-dt*(u.air?.035:(brake?1.42:!thrust?.55:drag)+(Math.abs(sp)>max?1.13:0)))
  const model=u.spec.chassis??u.type
  const tire=kit.tire===1&&this.surface==='asphalt'?1.12:kit.tire===2&&this.surface!=='asphalt'?1.2:1
  const traction=u.air?0:tire*([4,5,7].includes(model)?.55+.45*this.grip:this.grip)
  let slip=(u.vx*c-u.vz*s)*Math.exp(-dt*(brake?2.45:8.8)*traction)
  if(!u.air&&!u.crash&&Math.abs(slip)>4&&sp>8){
   u.driftPool+=dt*Math.min(60,Math.abs(slip)*2)
   const points=Math.floor(u.driftPool)
   u.drift+=points;u.score+=points;u.driftPool-=points
  }
  u.vx=-s*sp+c*slip;u.vz=-c*sp-s*slip;u.slip=slip;u.speed=sp
  u.x+=dt*u.vx;u.z+=dt*u.vz
  this.altitude(u,dt)
  let radius=Math.hypot(u.x,u.z)
  const boundary=this.limit-(u.spec.bike?1.5:2.6)
  if(!this.track&&radius>boundary)this.wall(u,-u.x/radius,-u.z/radius,radius-boundary)
  for(const o of this.obs){
    if(o.broken||Math.abs(o.x-u.x)>o.r+2||Math.abs(o.z-u.z)>o.r+2||(o.breakable&&u.y>1.6))continue
    let d=dist(u,o)
    const minDistance=o.r+(u.spec.bike?.85:1.65)
    if(d<minDistance){
     const nx=(u.x-o.x)/(d||1),nz=(u.z-o.z)/(d||1)
     const speed=-(nx*u.vx+nz*u.vz)
     if(o.breakable&&speed>5)this.strike(o,speed*(u.boost?6:3)*Math.max(.7,u.spec.mass),u)
     if(o.broken){u.vx*=.82;u.vz*=.82}
     else this.wall(u,nx,nz,minDistance-d)
    }
  }
 }
 wall(u,x,z,depth){
   u.x+=x*depth;u.z+=z*depth
   let dot=u.vx*x+u.vz*z
   if(dot>=0)return
   const impact=dot*(this.track?1.19:1.52)
   u.vx-=x*impact;u.vz-=z*impact
   if(this.track&&dot< -7){
    const friction=clamp(1+dot*.014,.70,.90)
    u.vx*=friction;u.vz*=friction
   }
   if(dot<-7)this.emit('crash',u,-dot)
   this.wreck(u,-dot,u.vx*z-u.vz*x)
   if(dot<-29)this.damage(u,3,null,'crash')
 }
 collide(a,b){
   if(a.finished||b.finished||Math.abs(a.y-b.y)>1.65)return
   let d=dist(a,b);if(d>4.65)return
   let x=(a.x-b.x)/(d||1),z=(a.z-b.z)/(d||1)
   let k=Math.abs(x*Math.sin(a.yaw)+z*Math.cos(a.yaw)),l=Math.abs(x*Math.sin(b.yaw)+z*Math.cos(b.yaw))
   let overlap=(a.spec.bike?.48+.82*k*k:1.14+1.17*k*k)+(b.spec.bike?.48+.82*l*l:1.14+1.17*l*l)-d
   if(overlap<0)return
   const share=b.spec.mass/(a.spec.mass+b.spec.mass)
   a.x+=x*overlap*share;a.z+=z*overlap*share;b.x-=x*overlap*(1-share);b.z-=z*overlap*(1-share)
   let da=-(x*a.vx+z*a.vz),db=(x*b.vx+z*b.vz),speed=da+db
   if(speed<=0)return
   let impulse=speed*1.58/(a.spec.mass+b.spec.mass)
   a.vx+=x*impulse*b.spec.mass;a.vz+=z*impulse*b.spec.mass
   b.vx-=x*impulse*a.spec.mass;b.vz-=z*impulse*a.spec.mass
   if(speed>7)this.emit('crash',a,speed)
   if(speed>11){
     if(this.hostile(a,b)){
      this.wreck(a,speed*share*1.23,a.vx*z-a.vz*x)
      this.wreck(b,speed*(1-share)*1.23,b.vz*x-b.vx*z)
     }
     this.damage(a,(b.boost?1.1:.63)*speed*b.spec.mass*(db>da?1:.36),b,'ram')
     this.damage(b,(a.boost?1.1:.63)*speed*a.spec.mass*(da>db?1:.36),a,'ram')
   }
 }
 damage(u,n,by,kind=''){
   if(u.hp<=0||(u.shield>0&&kind!=='zone')||u.finished)return
   if(by&&!this.hostile(u,by))return
   if(kind==='gun'&&u.armor===4||kind==='explosive'&&u.armor===3)n*=.6
   if(kind==='electric'&&u.armor===5)n*=.25
   if(kind==='fire'&&u.armor===6)n*=.4
   if(kind==='ram'&&by?.armor===7)n*=1.5
   if((kind==='ram'||kind==='crash')&&u.kit.height===2)n*=.65
   if(by?.boss)n*=1.12+this.wave*.08
   if(by?.police)n*=.19+this.heat*.037
   u.recover=5
   if(this.track&&by&&!by.human&&!u.human)n*=.48
   if(by&&!by.human&&u.human)n*=this.level*(this.mode===1?.76:1)
   n=Math.min(n,u.hp);u.hp=Math.max(0,u.hp-n);u.hit=.14
   if(by){by.score+=Math.round(n);by.hits++}
   this.emit('hit',u,by)
   if(!u.hp){
     u.boost=false;u.lock=null;u.burn=0;u.burnOwner=null
     this.onDeath(u,by)
     if(by){by.score+=400;by.kills++}
     this.emit('explode',u,by)
   }
 }
 arc(u){
   const hit=new Set()
   let source=u
   for(let jump=0;jump<3;jump++){
    let target=null,best=Infinity
    for(const v of this.units){
     if(!v.hp||v.shield||hit.has(v)||!this.hostile(u,v))continue
     const d=dist(source,v)
     if(d>(jump?16:38)||!this.clear(source,v))continue
     const angle=jump?0:Math.abs(wrap(aim(source,v)-u.yaw))
     if(angle>.95)continue
     const cost=d+angle*10-(jump===0&&v===u.lock?20:0)
     if(cost<best){best=cost;target=v}
    }
    if(!target){
     if(!jump)this.emit('arc',u,{x:u.x-Math.sin(u.yaw)*11,y:1.04,z:u.z-Math.cos(u.yaw)*11})
     break
    }
    hit.add(target)
    if(!jump)u.gunYaw=wrap(aim(u,target)-u.yaw)
    this.emit('arc',source,{x:target.x,y:1.04,z:target.z})
    this.damage(target,(u.human?50:20)*.77**jump,u,'electric')
    source=target
   }
 }
 flame(u,bearing){
   const a=u.yaw+(Math.abs(bearing)<.83?bearing:0)
   u.gunYaw=wrap(a-u.yaw)
   this.emit('flame',u,{x:u.x-19*Math.sin(a),y:1.04,z:u.z-19*Math.cos(a)})
   for(const v of this.units){
    if(!v.hp||v.shield||!this.hostile(u,v)||dist(u,v)>19)continue
    if(Math.abs(wrap(aim(u,v)-a))>.42||!this.clear(u,v))continue
    this.damage(v,u.human?26:12,u,'fire')
    if(v.hp&&v.armor!==6){v.burn=3;v.burnOwner=u}
   }
 }
 tickBurn(u,dt){
   // Six half-second ticks, independent of the physics update frequency.
   const owner=u.burnOwner
   const ticks=Math.ceil(u.burn*2-1e-8)
   u.burn=Math.max(0,u.burn-dt)
   const due=ticks-Math.ceil(u.burn*2-1e-8)
   if(due&&owner)this.damage(u,(owner.human?7:3)*due,owner,'fire')
   if(u.burn<1e-8||u.shield){u.burn=0;u.burnOwner=null}
 }
 useSpecial(u){
   const weapon=u.weapon,t=u.lock
   const bearing=t?wrap(aim(u,t)-u.yaw):0
   // The pulse needs no lock. Bots wait for a valid shot instead of blindly firing.
   if(!u.human||u.bot){
    if(weapon===1){
     if(!this.units.some(v=>v.hp&&!v.shield&&!v.jam&&this.hostile(u,v)&&dist(u,v)<18))return
    }else if(!t?.hp||t.shield||Math.abs(bearing)>(weapon===2?.22:.81)||dist(u,t)>([20,0,160,38,19][weapon]??90))return
   }
   u.specialTotal=specialCooldown[weapon]*(u.human?(u.kit.driver===2?.8:1):(this.track?2.45:u.boss?.72:1.9)/this.level)
   u.special=u.specialTotal
   if(weapon>=5){if(extraSpecial(this,u)===false)u.special=0;return}
   if(weapon===3){u.shot=.1;this.arc(u);return}
   if(weapon===4){u.shot=.15;this.flame(u,bearing);return}
   if(weapon===1){
    this.emit('emp',u)
    for(const v of this.units){
     if(!v.hp||v.shield||!this.hostile(u,v)||dist(u,v)>24)continue
     const strength=v.armor===5?.25:v.armor===3?.5:1
     if(!v.jam){
      const factor=1-.42*strength
      v.vx*=factor;v.vz*=factor;v.speed*=factor;v.slip*=factor
      v.nitro=Math.max(0,v.nitro-70*strength)
     }
     v.jam=1.65*strength;v.boostTime=0;v.boost=false;v.shot=0
    }
    return
   }
   const rail=weapon===2
   // Short-range spread tracks the turret. The rail only assists near the centre line.
   const a=u.yaw+(Math.abs(bearing)<=(rail?.22:.81)?bearing:0)
   const dx=-Math.sin(a),dz=-Math.cos(a)
   let range=rail?160:28
   if(rail)for(const o of this.obs){
    if(o.broken)continue
    const x=o.x-u.x,z=o.z-u.z,forward=x*dx+z*dz,side=x*dz-z*dx
    if(forward>0&&Math.abs(side)<o.r)range=Math.min(range,Math.max(0,forward-Math.sqrt(o.r*o.r-side*side)))
   }
   u.shot=.1;u.gunYaw=wrap(a-u.yaw)
   this.emit(rail?'rail':'scatter',u,{x:u.x+dx*range,y:1.05,z:u.z+dz*range})
   // Recoil is a velocity impulse. A heavy chassis is less affected.
   const recoil=(rail?1.8:1.15)/u.spec.mass
   u.vx-=dx*recoil;u.vz-=dz*recoil
   for(const v of this.units){
    if(!v.hp||!this.hostile(u,v)||v.shield)continue
    const x=v.x-u.x,z=v.z-u.z,d=dist(u,v)
    const forward=x*dx+z*dz,side=Math.abs(x*dz-z*dx)
    if(forward<=0||d>range)continue
    if(rail){
     if(side>(v.spec.bike?.65:1.28))continue
     this.damage(v,u.human?64:24,u)
    }else{
     if(side>forward*Math.tan(.34)||!this.clear(u,v))continue
     const power=(u.human?78:35)*(1-.73*d/28)
     this.damage(v,power,u)
     const impulse=power*.062/v.spec.mass
     v.vx+=dx*impulse;v.vz+=dz*impulse
    }
   }
 }
 fire(u,input,dt){
   if(input.cycle&&!u.cycleHeld){
    u.weapon=(u.weapon+1)%specialCooldown.length
    if(!u.special)u.specialTotal=specialCooldown[u.weapon]
   }
   u.cycleHeld=!!input.cycle
   if(u.jam>0||u.crash>0)return
   if((input.special||!u.human||u.bot)&&u.special<=0&&(!u.police||this.heat>=4&&u.patrol===2&&u.lock))this.useSpecial(u)
   const t=u.lock
   let yaw=t?wrap(aim(u,t)-u.yaw):0
   u.gunYaw+=wrap(yaw-u.gunYaw)*(1-Math.exp(-17*dt))
   let a=u.yaw+u.gunYaw
   if(input.fire&&u.gun<=0){
     u.gun=u.human?.098:.166;u.shot=.06
     let hit=t&&t.hp>0&&Math.abs(wrap(yaw-u.gunYaw))<.17&&(u.human||Math.random()>Math.min(.75,.12+Math.abs(t.speed)*(this.track?.011:.018)))
     let end=hit?{x:t.x+rnd(-.7,.7),z:t.z+rnd(-.7,.7),y:rnd(.44,1.52)}:{x:u.x-Math.sin(a)*107+rnd(-5,5),z:u.z-Math.cos(a)*107+rnd(-5,5),y:1}
     this.emit('gun',u,end)
     if(hit)this.damage(t,u.human?3:3.8,u,'gun')
     else if(u.human){
      let nearest=null,reach=105
      for(const o of this.breakables)if(!o.broken){
       const x=u.x-o.x,z=u.z-o.z,f=x*Math.sin(a)+z*Math.cos(a)
       if(f>0&&f<reach&&Math.abs(x*Math.cos(a)-z*Math.sin(a))<o.r+.3){reach=f;nearest=o}
      }
      if(nearest&&this.clear(u,nearest))this.strike(nearest,11,u)
     }
   }
   if(input.rocket&&u.rocket&&u.release<=0){
    u.release=u.human?1.55:4;u.rocket--
    const angle=t?aim(u,t):u.yaw
    this.ammo.push({type:'rocket',x:u.x-Math.sin(angle)*2.5,z:u.z-Math.cos(angle)*2.5,a:angle,life:2.7,owner:u,t})
    this.emit('rocket',u)
   }
   if(input.mine&&u.mine&&u.drop<=0){
    u.drop=u.human?1.25:rnd(8,15);u.mine--
    this.ammo.push({type:'mine',x:u.x+Math.sin(u.yaw)*3,z:u.z+Math.cos(u.yaw)*3,life:32,owner:u})
    this.emit('mine',u)
   }
 }
 projectiles(dt){
   for(let j=this.ammo.length-1;j>=0;j--){
     let m=this.ammo[j];m.life-=dt
     let mine=m.type==='mine'
     if(!mine){
       if(m.t?.hp>0)m.a+=clamp(wrap(aim(m,m.t)-m.a),-3.85*dt,3.85*dt)
       let v=this.track?(m.owner.human?86:71):(m.owner.human?68:46)
       m.x-=Math.sin(m.a)*v*dt;m.z-=Math.cos(m.a)*v*dt
     }
     let detonate=!mine&&((!this.track&&Math.hypot(m.x,m.z)>this.limit-1)||this.blocked(m.x,m.z,.07))
     for(let v of this.units)if(v.hp>0&&this.hostile(v,m.owner)){
      const radius=mine?(this.track?2.45:3.65):(v.spec.bike?1.64:2.38)
      if(dist(v,m)<radius&&(!mine||v.y<1.6)){detonate=true;break}
     }
     if(detonate){
       this.emit('boom',m)
       for(const o of this.breakables)if(!o.broken&&dist(m,o)<o.r+6)this.strike(o,90,m.owner)
       for(let v of this.units)if(v.hp>0&&this.hostile(v,m.owner)){
         let d=dist(v,m)
         if(d>10)continue
         let hit=(m.power??(mine?(this.track?50:78):m.owner.human?42:this.track?32:18))*clamp((10-d)/6,0,1)
         this.damage(v,hit,m.owner,'explosive')
         if(v.shield<=0){v.vx+=(v.x-m.x)*hit*.1/(d||1);v.vz+=(v.z-m.z)*hit*.1/(d||1)}
       }
     }
     if(detonate||m.life<=0)this.ammo.splice(j,1)
   }
 }
 collect(dt){
  for(const it of this.items){
    it.cool-=dt
    if(it.cool>0)continue
    for(let p of this.track?this.units:this.players){
     if(!p.hp||p.finished||dist(it,p)>(this.track?2.85:3.6))continue
     if(it.type==='boost'){
      if(!p.jam&&p.boostTime<=0&&p.speed>3&&p.lastBoost!==it){
       p.nitro=Math.min(100,p.nitro+22);p.boostTime=.85;p.lastBoost=it
       this.emit('pickup',it,p)
      }
      continue
     }
     if(it.type==='health'){if(p.hp>=p.max)continue;p.hp=Math.min(p.max,p.hp+p.max*.35)}
     if(it.type==='rocket'){if(p.rocket>=12)continue;p.rocket=Math.min(12,p.rocket+4)}
     if(it.type==='mine'){if(p.mine>=8)continue;p.mine=Math.min(8,p.mine+3)}
     if(it.type==='shield'){p.shield=this.track?4:7;p.burn=0;p.burnOwner=null}
     it.cool=this.track?3:it.type==='health'?23:16
     this.emit('pickup',it,p);break
    }
  }
 }
 step(dt,input={},input2={},allInputs){
   if(this.end||!Number.isFinite(dt)||dt<=0)return
   this.t+=dt
   for(const u of this.units){
     if(this.track){
       if(u.finished){this.coast(u,dt);continue}
       u.lapTime+=dt
       if(u.lastBoost&&dist(u,u.lastBoost)>16)u.lastBoost=null
     }
     if(!u.hp&&u.respawn>0&&(!u.police||!this.players.some(p=>p.escape>0))&&(u.respawn-=dt)<=0)this.reset(u,true)
     if(u.burn>0)this.tickBurn(u,dt)
     if(u.hp<=0)continue
     for(let k of ['shot','hit','release','drop','gun','shield','boostTime','resetTime','special','jam','recover','freeze','crash'])u[k]=Math.max(0,u[k]-dt)
     if(u.armor===8&&!u.recover)u.hp=Math.min(u.max,u.hp+u.max*.03*dt)
     u.bot=allInputs?.[u.i]===null
     const keys=u.human&&!u.bot?(allInputs?.[u.i]??(u.i?input2:input)):this.track?this.raceAI(u,dt):this.ai(u,dt)
     if(keys.reset&&u.resetTime<=0)this.reset(u)
     this.drive(u,keys,dt)
     if(!u.hp)continue
     if(u.human&&!u.bot){
        const t=this.target(u)
        if(t!==u.lock&&t)this.emit('lock',t,u)
        u.lock=t
     }
     this.fire(u,keys,dt)
     for(let v of this.units)if(v.i<u.i&&v.hp>0&&u.hp>0)this.collide(u,v)
   }
   tickSpecials(this,dt);this.projectiles(dt)
   if(this.track){
     for(const u of this.units)if(u.hp&&!u.finished)this.raceStep(u,dt)
     this.raceOrder(dt)
     this.collect(dt);return
   }
   this.collect(dt)
   this.objectives(dt)
   if(this.end)return
   this.rankArena()
   if(this.mode!==1)return
   if(!this.units.some(u=>!u.human&&u.hp)){
     if(!this.between){this.between=3.5;this.emit('wave',this.wave+1)}
     this.between-=dt
     if(this.between<=0){
       for(const p of this.players){
         if(!p.hp){this.reset(p,true);p.hp=p.max*.55}
         else p.hp=Math.min(p.max,p.hp+p.max*.3)
         p.score+=500;p.rocket=Math.min(p.rocket+4,12);p.mine=Math.min(8,p.mine+2)
       }
       this.wave++;this.between=0;this.spawn()
     }
   }
 }
}
