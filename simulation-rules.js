import {startChase,tickChase} from './pursuit.js'
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const alive=u=>u.hp>0
const bounds={color:0xffffff,rim:3,tire:2,height:2,engine:3,turbo:3,exhaust:2,mount:2,driver:3}
export function normalizeKit(kit){
 const result={}
 for(const key in bounds){
  const n=kit?.[key]
  result[key]=Number.isInteger(n)&&n>=0&&n<=bounds[key]?n:0
 }
 return result
}
export function unitCount(mode,h,wave){
 switch(mode){
  case 0:return Math.max(6,h)
  case 1:return Math.min(Math.max(6,h+4),h*2+1+Math.floor(wave/2))
  case 3:return 12
  case 5:return h+1+Math.min(3,Math.floor(h/2))
  case 6:return h
  case 7:return h+4
  default:return 8
 }
}
export class ArenaRules {
 setup(options){
  this.map=options.map??this.track?.map??0
  this.limit=options.limit||(this.map===13&&!this.track?300:100)
  this.ramps=options.ramps||[];this.breakables=this.obs.filter(o=>o.breakable)
  for(const o of this.breakables){o.hp=o.maxHp;o.broken=false}
  this.surface=({10:'ice',11:'sand',12:'dirt',14:'dirt',7:'dirt'})[this.map]||'asphalt'
  this.grip*=({ice:.58,sand:.81,dirt:.88,asphalt:1})[this.surface]
  this.teams=[0,0];this.winningTeam=-1;this.flags=[];this.goal=null;this.boss=null
  this.reached=0;this.targetScore=({4:15,7:1500,8:3})[this.mode]||0
  this.timeLeft=({3:165,4:240,5:180,7:240,8:300})[this.mode]??-1
  this.zone=this.limit;this.zoneTick=1;this.specialQueue=[];this.podium=[]
  this.teamMode=this.mode===4||this.mode===8
  this.coop=this.mode===1||this.mode===5||this.mode===7
 }
 hostile(a,b){
  if(!a||!b||a===b||a.finished||b.finished)return false
  if(this.teamMode)return a.team!==b.team
  if(this.coop)return a.human!==b.human
  return true
 }
 won(u){
  if(!this.end||!u)return false
  if(this.teamMode)return this.winningTeam===u.team
  if(this.coop||this.mode===6)return this.end==='win'&&u.human
  return this.winner===u
 }
 finish(winner,team=-1,success=!!winner?.human){
  if(this.end)return
  this.winningTeam=team;this.winner=winner
  if(this.teamMode)success=this.players.some(p=>p.team===team)
  this.end=success?'win':'lose'
  for(const p of this.players)if(this.won(p))p.score+=1000
  this.rankArena()
 }
 rankArena(){
  const order=[...this.units].sort((a,b)=>{
   if(this.mode===0||this.mode===3){
    const c=Number(alive(b))-Number(alive(a))||b.died-a.died
    if(c)return c
   }
   if(this.coop&&a.human!==b.human)return a.human?-1:1
   if(this.winningTeam>=0&&a.team!==b.team)return a.team===this.winningTeam?-1:1
   return b.captures-a.captures||b.score-a.score||b.hp-a.hp||a.i-b.i
  })
  if(this.winner&&!this.coop&&order[0]!==this.winner){
   order.splice(order.indexOf(this.winner),1);order.unshift(this.winner)
  }
  order.forEach((v,i)=>v.rank=i+1)
  this.podium=order.slice(0,3)
 }
 spot(x,z,except=null,spacing=5){
  for(let n=0;n<100;n++){
   const r=3.1*Math.sqrt(n),a=n*2.3999632
   const dest={x:x+Math.sin(a)*r,z:z+Math.cos(a)*r}
   if(Math.hypot(dest.x,dest.z)>this.limit-4||this.blocked(dest.x,dest.z,3.2))continue
   if(!except||this.units.every(v=>v===except||!v.hp||dist(dest,v)>spacing))return dest
  }
  return {x,z}
 }
 arenaStart(){
  const h=this.players.length,L=this.limit
  if(this.teamMode){
   const counts=[0,0]
   for(const u of this.units){
    let team=u.team
    if(team!==0&&team!==1)team=Number(counts[0]>counts[1])
    if(counts[team]>=4)team=1-team
    u.team=team
    const n=counts[team]++,sign=team===0?1:-1
    u.home=this.spot((n%2?1:-1)*(3+Math.floor(n/2)*4),sign*(L*.65-Math.floor(n/2)*9),u)
    Object.assign(u,u.home);u.yaw=team?Math.PI:0
    if(!u.human)u.color=team?0xbd3235:0x138fca
    u.attack=n%2===0
   }
   if(this.mode===8)for(let team=0;team<=1;team++){
    const {x,z}=this.spot(0,(team?-1:1)*L*.74)
    this.flags.push({team,x,z,homeX:x,homeZ:z,carrier:null,returnTime:0})
   }
   return
  }
  if(this.mode===6){
   Object.assign(this.p,this.spot(0,44))
   this.nextGoal();return
  }
  if(this.mode===0&&h<=2)return
  if(this.mode===1&&h<=2)return
  if(this.mode===7){startChase(this);return}
  if(this.mode===5||this.mode===1){
   if(this.wave===1)for(const u of this.players){
    Object.assign(u,this.spot((u.i%4-1.5)*6.5,(L*.42)+Math.floor(u.i/4)*9,u));u.yaw=0
   }
   if(this.mode===1)return
   if(this.mode===5){
    const boss=this.boss=this.units[h]
    boss.boss=true;boss.name='فرمانده';boss.color=0x6f1422
    boss.hp=boss.max=Math.round((630+450*(h-1))*(.5+.5*this.level))
    boss.rocket=12;boss.weapon=5;boss.special=4;boss.specialTotal=4
    Object.assign(boss,this.spot(0,-Math.min(62,L*.46),boss));boss.yaw=Math.PI
   }
   return
  }
  for(const u of this.units){
   const a=2*Math.PI*u.i/this.units.length,r=L*(this.mode===3?.79:.65)
   Object.assign(u,this.spot(Math.sin(a)*r,Math.cos(a)*r,u));u.yaw=Math.atan2(u.x,u.z)
  }
 }
 nextGoal(){
  const a=Math.PI+this.reached*2.31,r=this.limit*(this.reached===0?.34:.67)
  this.goal=this.spot(r*Math.sin(a),r*Math.cos(a))
 }
 reachGoal(u){
  this.reached++;u.score+=350;u.hp=Math.min(u.max,u.hp+u.max*.25)
  u.nitro=100;u.rocket=Math.min(12,u.rocket+2)
  this.emit('goal',u)
  this.nextGoal()
 }
 homeFlag(f){
  if(f.carrier)f.carrier.flag=-1
  f.x=f.homeX;f.z=f.homeZ;f.carrier=null;f.returnTime=0
 }
 dropFlag(u){
  if(u.flag<0)return
  const f=this.flags[u.flag]
  f.x=u.x;f.z=u.z;f.carrier=null;f.returnTime=12;u.flag=-1
 }
 flagRules(dt){
  for(const f of this.flags){
   if(f.carrier){
    const u=f.carrier
    if(!u.hp){this.dropFlag(u);continue}
    f.x=u.x;f.z=u.z
    const base=this.flags[u.team]
    if(Math.hypot(u.x-base.homeX,u.z-base.homeZ)<5){
     this.homeFlag(f);this.teams[u.team]++;u.score+=900;u.captures++;this.emit('capture',u)
    }
   }else{
    if(f.returnTime>0&&(f.returnTime-=dt)<=0)this.homeFlag(f)
    for(const u of this.units){
     if(!u.hp||u.air||dist(u,f)>4.4)continue
     if(u.team===f.team){
      if(f.returnTime>0){this.homeFlag(f);u.score+=120}
      continue
     }
     u.flag=f.team;f.carrier=u;f.returnTime=0;u.score+=100;this.emit('flag',u);break
    }
   }
  }
 }
 aiDestination(u){
  if(this.mode===3&&Math.hypot(u.x,u.z)>this.zone*.72)return {x:0,z:0}
  if(this.mode===6&&u.human)return this.goal
  if(this.mode!==8)return null
  const own=this.flags[u.team],other=this.flags[1-u.team]
  if(u.flag>=0)return {x:own.homeX,z:own.homeZ}
  if(!u.attack&&(own.carrier||own.returnTime))return own
  if(!other.carrier)return other
  if(own.carrier)return own
  return {x:other.x+(u.i%2?6:-6),z:other.z}
 }
 onDeath(u,by){
  u.died=this.t;u.deaths++;u.crash=0;u.roll=0
  if(this.track)u.respawn=2.2
  if(this.teamMode){
   this.dropFlag(u);u.respawn=3.2
   if(by&&this.mode===4)this.teams[by.team]++
  }
  if(this.mode===6)u.respawn=1.6
  if(u.police)u.respawn=Math.max(6,13-this.wave)
 }
 objectives(dt){
  const m=this.mode
  if(this.timeLeft>=0)this.timeLeft=Math.max(0,this.timeLeft-dt)
  if(this.teamMode){
   if(m===8)this.flagRules(dt)
   if(this.timeLeft<=0||Math.max(...this.teams)>=this.targetScore){
    const points=[0,0]
    for(const u of this.units)points[u.team]+=u.score
    const best=this.teams[0]===this.teams[1]?Number(points[1]>points[0]):Number(this.teams[1]>this.teams[0])
    const leader=this.units.filter(u=>u.team===best).sort((a,b)=>b.captures-a.captures||b.score-a.score)[0]
    this.finish(leader,best)
   }
   return
  }
  if(m===3){
   this.zone=Math.max(3,this.limit*(1-Math.max(0,this.t-4)/82))
   if((this.zoneTick-=dt)<=0){
    this.zoneTick+=.5
    for(const u of this.units)if(u.hp&&Math.hypot(u.x,u.z)>this.zone)this.damage(u,this.t>100?16:7,null,'zone')
   }
  }
  const survivor=this.players.find(alive)
  if(m===0||m===3){
   const left=this.units.filter(alive)
   if(left.length<=1||!survivor||this.timeLeft===0){
    const leader=left.sort((a,b)=>b.hp-a.hp||b.score-a.score)[0]??null
    this.finish(leader)
   }
   return
  }
  if(m===7){tickChase(this,dt);return}
  if(m===6){
   for(const u of this.players)if(u.hp&&dist(u,this.goal)<6.5){this.reachGoal(u);break}
   return
  }
  if(m===5&&!this.boss.hp){
   this.finish(this.players.reduce((best,p)=>p.score>best.score?p:best));return
  }
  if(!survivor||this.timeLeft===0){this.finish(this.boss||this.units.find(u=>!u.human&&u.hp)||null,-1,false);return}
  if(m===5){
   const phase=1+Math.min(2,Math.floor(3*(1-this.boss.hp/this.boss.max)))
   if(phase>this.wave){
    this.wave=phase;this.boss.weapon=phase===2?14:15;this.boss.special=.2
    this.boss.rocket=12;this.boss.nitro=100;this.emit('wave',phase)
   }
  }
 }
}
