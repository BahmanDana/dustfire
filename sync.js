import {cars,clamp,wrap,specFor,specialCooldown} from './battle.js'
import {extraEvents} from './weapons.js'
import {unitCount} from './simulation-rules.js'
import {pursuitPhases} from './pursuit.js'

// Wire format v5: positional arrays of bounded integers. No network-supplied keys,
// object references, callback names or class instances are copied into the game.
const version=5, outcomes=['','win','lose']
const events=['gun','rocket','mine','boom','hit','explode','crash','pickup','lock','wave','lap','respawn','scatter','emp','rail','arc','flame',
 'land','roll','break','capture','flag','goal',...extraEvents,
 'heat','lost','found','cooldown','busted','escape','spikes','roadblock']
const cm=x=>Math.round(x*100), milli=x=>Math.round(x*1000)
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max
const array=(x,min,max=min)=>Array.isArray(x)&&x.length>=min&&x.length<=max
const coord=x=>integer(x,-100000,100000)
const id=u=>u?.i??-1
const mapId=b=>b.map
const itemCount=48, maxEvents=128, maxAmmo=240

// The first ten fields can blend between updates, with yaw on the shortest arc.
function writeCar(u){
 return [cm(u.x),cm(u.z),milli(wrap(u.yaw)),milli(wrap(u.gunYaw)),cm(u.speed),cm(u.slip),
  cm(u.vx),cm(u.vz),milli(u.steer),u.hp>0?Math.max(1,cm(u.hp)):0,
  u.type,u.max,cm(u.nitro),id(u.lock),u.score,u.kills,u.hits,u.rocket,u.mine,
  (u.boost?1:0)|(u.braking?2:0)|(u.wrongWay?4:0),milli(u.shot),milli(u.hit),milli(u.shield),
  milli(u.gun),milli(u.release),milli(u.drop),milli(u.boostTime),milli(u.resetTime),milli(u.respawn),
  u.lap,u.rank,cm(u.progress),milli(u.lapTime),milli(u.bestLap),cm(u.offset),u.checkpoint,
  u.weapon,milli(u.special),milli(u.specialTotal),milli(u.jam),
  u.armor,milli(u.burn),milli(u.finishTime),cm(u.y),milli(u.pitch),milli(u.roll),milli(u.crash),
  u.air?1:0,u.drift,milli(u.freeze),u.team,u.flag,u.captures,u.deaths]
}
function validCar(row,count){
 if(!array(row,54))return false
 for(let i=0;i<row.length;i++)if(!integer(row[i],i<=8||i===13||i===31||i===34||i===44||i===45||i===50||i===51?-1e8:0,1e9))return false
 if(!coord(row[0])||!coord(row[1])||Math.abs(row[2])>3142||Math.abs(row[3])>3142)return false
 for(let i=4;i<=7;i++)if(Math.abs(row[i])>30000)return false
 if(Math.abs(row[8])>1000||row[10]>=cars.length||row[11]<1||row[11]>9000||row[9]>row[11]*100)return false
 if(row[12]>10000||!integer(row[13],-1,count-1)||row[17]>12||row[18]>8||row[19]>7)return false
 for(let i=20;i<=28;i++)if(row[i]>32000)return false
 if(row[36]>=specialCooldown.length||row[37]>row[38]||row[38]<1||row[38]>60000||row[39]>1650)return false
 if(row[40]>9||row[41]>3000||(row[42]>0&&row[35]!==24))return false
 if(row[43]>3000||Math.abs(row[44])>3142||Math.abs(row[45])>6284||row[46]>2500||row[47]>1||row[49]>5000)return false
 if(!integer(row[50],-1,1)||!integer(row[51],-1,1))return false
 return integer(row[29],1,3)&&integer(row[30],1,count)&&Math.abs(row[34])<=1000&&row[35]<=24
}
function readCar(u,r,units){
 u.type=r[10];u.armor=r[40];u.spec=specFor(u.type,u.armor);u.max=r[11];u.nitro=r[12]/100;u.lock=units[r[13]]??null
 u.score=r[14];u.kills=r[15];u.hits=r[16];u.rocket=r[17];u.mine=r[18]
 u.boost=!!(r[19]&1);u.braking=!!(r[19]&2);u.wrongWay=!!(r[19]&4)
 u.shot=r[20]/1000;u.hit=r[21]/1000;u.shield=r[22]/1000;u.gun=r[23]/1000
 u.release=r[24]/1000;u.drop=r[25]/1000;u.boostTime=r[26]/1000;u.resetTime=r[27]/1000
 u.respawn=r[28]/1000;u.lap=r[29];u.rank=r[30];u.progress=r[31]/100
 u.lapTime=r[32]/1000;u.bestLap=r[33]/1000;u.offset=r[34]/100;u.checkpoint=r[35]
 u.weapon=r[36];u.special=r[37]/1000;u.specialTotal=r[38]/1000;u.jam=r[39]/1000
 u.burn=r[41]/1000;u.finishTime=r[42]/1000;u.finished=u.finishTime>0
 u.crash=r[46]/1000;u.air=!!r[47];u.drift=r[48];u.freeze=r[49]/1000
 u.team=r[50];u.flag=r[51];u.captures=r[52];u.deaths=r[53]
}
function validEvent(e,n,items,breakables){
 if(!array(e,2,6)||!integer(e[0],0,events.length-1))return false
 const unit=x=>integer(x,0,n-1)
 if(extraEvents.includes(events[e[0]]))return e.length===5&&unit(e[1])&&coord(e[2])&&coord(e[3])&&integer(e[4],0,500)
 switch(events[e[0]]){
  case 'wave':return e.length===2&&integer(e[1],1,100000)
  case 'boom':return e.length===5&&coord(e[1])&&coord(e[2])&&integer(e[3],0,1)&&unit(e[4])
  case 'pickup':return e.length===3&&integer(e[1],0,items-1)&&unit(e[2])
  case 'lock':return e.length===3&&unit(e[1])&&unit(e[2])
  case 'hit':case 'explode':return e.length===3&&unit(e[1])&&integer(e[2],-1,n-1)
  case 'break':return e.length===3&&integer(e[1],0,breakables-1)&&unit(e[2])
  case 'land':case 'crash':return e.length===3&&unit(e[1])&&integer(e[2],0,60000)
  case 'lap':return e.length===3&&unit(e[1])&&integer(e[2],1,3)
  case 'gun':case 'scatter':case 'rail':case 'arc':case 'flame':return e.length===5&&unit(e[1])&&coord(e[2])&&coord(e[3])&&integer(e[4],0,500)
  default:return e.length===2&&unit(e[1])
 }
}
function dispatch(b,e,callback){
 const name=events[e[0]],v=b.units
 if(extraEvents.includes(name))return callback(name,v[e[1]],{x:e[2]/100,z:e[3]/100,y:e[4]/100})
 switch(name){
  case 'wave':return callback(name,e[1])
  case 'boom':return callback(name,{x:e[1]/100,z:e[2]/100,type:e[3]?'mine':'rocket',owner:v[e[4]]})
  case 'pickup':return callback(name,b.items[e[1]],v[e[2]])
  case 'lock':case 'hit':case 'explode':return callback(name,v[e[1]],v[e[2]]??null)
  case 'break':return callback(name,b.breakables[e[1]],v[e[2]])
  case 'land':case 'crash':return callback(name,v[e[1]],e[2]/100)
  case 'lap':return callback(name,v[e[1]],e[2])
  case 'gun':case 'scatter':case 'rail':case 'arc':case 'flame':return callback(name,v[e[1]],{x:e[2]/100,z:e[3]/100,y:e[4]/100})
  default:return callback(name,v[e[1]])
 }
}
function writeChase(b){
 if(b.mode!==7)return []
 return [pursuitPhases.indexOf(b.chase),cm(b.lastSeen.x),cm(b.lastSeen.z),
  b.players.map(u=>[milli(u.arrest),milli(u.escape),milli(u.puncture),
   (u.spotted?1:0)|(u.hidden?2:0)|(u.busted?4:0)]),
  b.blocks.map(o=>[cm(o.x),cm(o.z),milli(o.yaw),cm(o.w),milli(o.life)])]
}
function validChase(b,r){
 if(b.mode!==7)return array(r,0)
 if(!array(r,5)||!integer(r[0],0,pursuitPhases.length-1)||!coord(r[1])||!coord(r[2]))return false
 if(!array(r[3],b.players.length)||!array(r[4],0,3))return false
 for(const p of r[3]){
  if(!array(p,4)||!integer(p[0],0,1000)||!integer(p[1],0,1000)||!integer(p[2],0,3100)||!integer(p[3],0,7))return false
 }
 for(const o of r[4]){
  if(!array(o,5)||!coord(o[0])||!coord(o[1])||!integer(o[2],-3142,3142)||!integer(o[3],200,1200)||!integer(o[4],0,22000))return false
 }
 return true
}
function readChase(b,r){
 b.heat=b.wave;b.bounty=b.reached;b.chase=pursuitPhases[r[0]]
 b.lastSeen.x=r[1]/100;b.lastSeen.z=r[2]/100
 for(const u of b.players){
  const p=r[3][u.i]
  u.arrest=p[0]/1000;u.escape=p[1]/1000;u.puncture=p[2]/1000
  u.spotted=!!(p[3]&1);u.hidden=!!(p[3]&2);u.busted=!!(p[3]&4)
 }
 b.blocks.length=r[4].length
 for(let i=0;i<r[4].length;i++){
  const o=r[4][i],m=b.blocks[i]??={}
  m.x=o[0]/100;m.z=o[1]/100;m.yaw=o[2]/1000;m.w=o[3]/100;m.life=o[4]/1000
 }
}
function writeMatch(b){
 return [milli(b.timeLeft),cm(b.zone),b.teams[0],b.teams[1],b.winningTeam,b.reached,
  b.goal?[cm(b.goal.x),cm(b.goal.z)]:[],
  b.flags.map(f=>[cm(f.x),cm(f.z),id(f.carrier),milli(f.returnTime)]),
  b.breakables.map(o=>o.broken?0:Math.max(1,Math.round(o.hp))),writeChase(b)]
}
function validMatch(b,r,n){
 if(!array(r,10)||!validChase(b,r[9])||!integer(r[0],-1000,300000)||!integer(r[1],0,50000))return false
 if(!integer(r[2],0,1e6)||!integer(r[3],0,1e6)||!integer(r[4],-1,1)||!integer(r[5],0,1e6))return false
 if(!array(r[6],b.goal?2:0)||(b.goal&&(!coord(r[6][0])||!coord(r[6][1]))))return false
 if(!array(r[7],b.flags.length)||!array(r[8],b.breakables.length))return false
 for(const f of r[7])if(!array(f,4)||!coord(f[0])||!coord(f[1])||!integer(f[2],-1,n-1)||!integer(f[3],0,12000))return false
 for(const hp of r[8])if(!integer(hp,0,5000))return false
 return true
}
function readMatch(b,r){
 b.timeLeft=r[0]/1000;b.zone=r[1]/100;b.teams[0]=r[2];b.teams[1]=r[3];b.winningTeam=r[4];b.reached=r[5]
 if(b.mode===7)readChase(b,r[9])
 if(b.goal){b.goal.x=r[6][0]/100;b.goal.z=r[6][1]/100}
 for(let i=0;i<b.flags.length;i++){
  const f=b.flags[i],data=r[7][i]
  f.x=data[0]/100;f.z=data[1]/100;f.carrier=b.units[data[2]]??null;f.returnTime=data[3]/1000
 }
 for(let i=0;i<b.breakables.length;i++){
  const o=b.breakables[i];o.hp=r[8][i];o.broken=o.hp===0
 }
 b.podium=[...b.units].sort((a,b)=>a.rank-b.rank).slice(0,3)
}
function valid(p,b,seq,stamp){
 if(!array(p,15)||p[0]!==version||!integer(p[1],seq+1,2e9)||!integer(p[2],stamp,1e9))return false
 if(p[3]!==b.mode||p[4]!==mapId(b)||p[5]!==b.players.length)return false
 const wave=p[6],cars=p[10],items=p[11],ammo=p[12],ev=p[13]
 if(!integer(wave,b.wave,b.mode===1?100000:b.mode===5?3:b.mode===7?5:1)||!integer(p[7],0,b.track?30000:3500)||!integer(p[8],0,2))return false
 const n=unitCount(b.mode,b.players.length,wave)
 if(!integer(p[9],-1,n-1)||(!p[8]&&!b.track&&p[9]!==-1)||!validMatch(b,p[14],n))return false
 if(!array(cars,n)||!array(items,b.items.length)||items.length>itemCount||!array(ammo,0,maxAmmo)||!array(ev,0,maxEvents))return false
 for(let i=0;i<n;i++){
  if(!validCar(cars[i],n)||cars[i][42]>p[2]||(!b.track&&cars[i][42]))return false
  if(i<p[5]&&cars[i][10]!==b.players[i].type)return false
 }
 if(b.track){
  if((p[9]!==-1)!==!!(p[7]||p[8]))return false
  if(p[9]!==-1&&(!cars[p[9]][42]||cars[p[9]][30]!==1))return false
 }
 for(const r of items)if(!array(r,3)||!coord(r[0])||!coord(r[1])||!integer(r[2],0,23000))return false
 const ids=new Set()
 for(const r of ammo){
  if(!array(r,8)||!integer(r[0],1,2e9)||ids.has(r[0])||!integer(r[1],0,1)||!coord(r[2])||!coord(r[3])||
    !integer(r[4],-3142,3142)||!integer(r[5],0,32000)||!integer(r[6],0,n-1)||!integer(r[7],-1,n-1))return false
  ids.add(r[0])
 }
 for(const e of ev)if(!validEvent(e,n,items.length,b.breakables.length))return false
 return true
}

export class MatchSync{
 constructor(battle){
  this.b=battle;this.seq=0;this.stamp=-1;this.events=[]
  this.nextId=0;this.ids=new WeakMap();this.missiles=new Map()
  this.cars=[];this.elapsed=0;this.duration=0
 }
 event(name,u,arg){
  const code=events.indexOf(name)
  if(code<0||this.events.length>=maxEvents)return
  let e
  if(extraEvents.includes(name))e=[code,u.i,cm(arg.x),cm(arg.z),cm(arg.y)]
  else switch(name){
   case 'wave':e=[code,u];break
   case 'boom':e=[code,cm(u.x),cm(u.z),u.type==='mine'?1:0,id(u.owner)];break
   case 'pickup':e=[code,this.b.items.indexOf(u),id(arg)];break
   case 'lock':case 'hit':case 'explode':e=[code,u.i,id(arg)];break
   case 'break':e=[code,this.b.breakables.indexOf(u),id(arg)];break
   case 'land':case 'crash':e=[code,u.i,cm(arg)];break
   case 'lap':e=[code,u.i,arg];break
   case 'gun':case 'scatter':case 'rail':case 'arc':case 'flame':e=[code,u.i,cm(arg.x),cm(arg.z),cm(arg.y)];break
   default:e=[code,u.i]
  }
  this.events.push(e)
 }
 packet(){
  const b=this.b,ev=this.events;this.events=[]
  const ammo=b.ammo.map(m=>{
   if(!this.ids.has(m))this.ids.set(m,++this.nextId)
   return [this.ids.get(m),m.type==='mine'?1:0,cm(m.x),cm(m.z),milli(wrap(m.a||0)),milli(m.life),id(m.owner),id(m.t)]
  })
  const timer=b.track?(b.grace>0?Math.max(1,milli(b.grace)):0):milli(Math.max(0,b.between))
  return [version,++this.seq,milli(b.t),b.mode,mapId(b),b.players.length,b.wave,timer,
   outcomes.indexOf(b.end),id(b.winner),b.units.map(writeCar),b.items.map(it=>[cm(it.x),cm(it.z),milli(Math.max(0,it.cool))]),ammo,ev,writeMatch(b)]
 }
 receive(p,onEvent){
  const b=this.b
  if(b.end||!valid(p,b,this.seq,this.stamp))return false
  const gap=(p[2]-this.stamp)/1000,newWave=p[6]!==b.wave
  const snap=this.stamp<0||newWave||gap>.25||!!p[8]
  this.duration=snap?0:clamp(gap,.025,.075);this.elapsed=0
  this.seq=p[1];this.stamp=p[2]
  if(newWave){b.wave=p[6];if(b.mode===1)b.spawn()}
  b.t=p[2]/1000;b.between=b.track?0:p[7]/1000;b.grace=b.track?p[7]/1000:0
  b.end=outcomes[p[8]];b.winner=b.units[p[9]]??null
  this.cars=p[10]
  for(let i=0;i<this.cars.length;i++){
   const r=this.cars[i],u=b.units[i]
   // Death, respawn, resets and discontinuous movement take effect immediately.
   const jump=snap||!u.hp||!r[9]||r[27]/1000>u.resetTime+.1||
    Math.abs(u.x-r[0]/100)>15||Math.abs(u.z-r[1]/100)>15
   readCar(u,r,b.units)
   if(jump)this.move(u,r,1)
  }
  readMatch(b,p[14])
  for(let i=0;i<b.items.length;i++){
   const it=b.items[i],r=p[11][i]
   it.x=r[0]/100;it.z=r[1]/100;it.cool=r[2]/1000
  }
  b.ammo.length=0
  for(const r of p[12]){
   let m=this.missiles.get(r[0])
   if(!m){m={};this.missiles.set(r[0],m)}
   if(snap||m.x===undefined){m.x=r[2]/100;m.z=r[3]/100;m.a=r[4]/1000}
   m.type=r[1]?'mine':'rocket';m.life=r[5]/1000;m.owner=b.units[r[6]];m.t=b.units[r[7]]??null
   m.frame=this.seq;m.row=r;b.ammo.push(m)
  }
  for(const [key,m] of this.missiles)if(m.frame!==this.seq)this.missiles.delete(key)
  if(typeof onEvent==='function')for(const e of p[13])dispatch(b,e,onEvent)
  return true
 }
 move(u,r,f){
  u.x+=(r[0]/100-u.x)*f;u.z+=(r[1]/100-u.z)*f
  u.yaw=wrap(u.yaw+wrap(r[2]/1000-u.yaw)*f)
  u.gunYaw=wrap(u.gunYaw+wrap(r[3]/1000-u.gunYaw)*f)
  u.speed+=(r[4]/100-u.speed)*f;u.slip+=(r[5]/100-u.slip)*f
  u.vx+=(r[6]/100-u.vx)*f;u.vz+=(r[7]/100-u.vz)*f
  u.steer+=(r[8]/1000-u.steer)*f;u.hp+=(r[9]/100-u.hp)*f
  u.y+=(r[43]/100-u.y)*f;u.pitch+=(r[44]/1000-u.pitch)*f;u.roll=wrap(u.roll+wrap(r[45]/1000-u.roll)*f)
 }
 advance(dt){
  if(!Number.isFinite(dt)||dt<=0||this.duration<=this.elapsed)return
  const f=Math.min(1,dt/(this.duration-this.elapsed))
  this.elapsed+=dt
  for(let i=0;i<this.cars.length;i++)this.move(this.b.units[i],this.cars[i],f)
  for(const m of this.b.ammo){
   const r=m.row
   m.x+=(r[2]/100-m.x)*f;m.z+=(r[3]/100-m.z)*f
   m.a=wrap(m.a+wrap(r[4]/1000-m.a)*f)
  }
 }
}
