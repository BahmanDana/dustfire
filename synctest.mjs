import assert from 'node:assert/strict'
import {Battle,wrap} from './battle.js'
import {MatchSync} from './sync.js'
import {routeFor} from './routes.js'

let seed=728
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const same=(x,y)=>assert.ok(Math.abs(x-y)<.011,`${x} != ${y}`)
const counts=new Map()
let n=0,bytes=0,peak=0
function pair(mode,map=0){
 let sender
 const opts={players:2,type2:7,weapon:3,weapon2:4,armor:1,armor2:3,track:mode===2?routeFor(map):null,weather:map%4}
 const host=new Battle([], (...e)=>sender.event(...e),6,mode,1,opts)
 const guest=new Battle([],()=>assert.fail('Guest must not simulate'),6,mode,1,{...opts,armor:0,armor2:0})
 sender=new MatchSync(host)
 const receiver=new MatchSync(guest),[p1,p2]=guest.players
 function update(){
  const json=JSON.stringify(sender.packet())
  peak=Math.max(peak,json.length);bytes+=json.length;n++
  const p=JSON.parse(json)
  assert.ok(receiver.receive(p,(name,a,b)=>{
   counts.set(name,(counts.get(name)||0)+1)
   if(name==='pickup'){assert.ok(guest.items.includes(a));assert.ok(guest.units.includes(b))}
   else if(name==='boom'){assert.ok(guest.units.includes(a.owner));assert.ok(Number.isFinite(a.x+a.z))}
   else if(name!=='wave')assert.ok(guest.units.includes(a))
   if(name==='lock')assert.ok(guest.units.includes(b))
   if(['gun','scatter','rail','arc','flame'].includes(name))assert.ok(Number.isFinite(b.x+b.y+b.z))
  }),'Rejected valid snapshot at '+host.t+' in mode '+mode)
  assert.equal(receiver.receive(p),false)
  for(let i=0;i<4;i++)receiver.advance(1/60)
  assert.equal(guest.players[0],p1);assert.equal(guest.players[1],p2)
  assert.equal(guest.p,p1);assert.equal(guest.wave,host.wave)
  assert.equal(guest.end,host.end);assert.equal(guest.winner?.i,host.winner?.i)
  same(guest.grace,host.grace)
  assert.equal(guest.ammo.length,host.ammo.length);assert.equal(guest.units.length,host.units.length)
  for(const u of host.units){
   const v=guest.units[u.i]
   for(const k of ['x','z','hp','progress','shield','respawn','speed','score','kills','type','rank','lap','bestLap','lapTime','weapon','special','specialTotal','jam','armor','burn','finishTime'])same(u[k],v[k])
   assert.equal(u.finished,v.finished);assert.equal(u.spec,v.spec)
   same(wrap(v.yaw-u.yaw),0);assert.equal(u.lock?.i,v.lock?.i)
  }
  host.ammo.forEach((m,i)=>{
   const v=guest.ammo[i];same(m.x,v.x);same(m.z,v.z);assert.equal(v.owner.i,m.owner.i);assert.equal(v.type,m.type)
  })
 }
 return {host,guest,sender,receiver,update}
}
{
 const {sender,receiver,host,guest}=pair(0)
 host.p.yaw=3.12
 const good=sender.packet()
 for(const p of [null,{},[],[1,2],JSON.parse('{"__proto__":{"bad":true}}'),false,3,'packet'])assert.equal(receiver.receive(p),false)
 for(const edit of [p=>p[10][0][0]=NaN,p=>p[10][1][2]=Infinity,p=>p[10][1][12]=1e10,
  p=>p[10][1][10]=9,p=>p[10][0][13]=9,p=>p[10].pop(),p=>p[10][2]=null,p=>p[13]=[[7,9,90]],
  p=>p[10][1][36]=17,p=>p[10][1][37]=22000,p=>p[10][1][38]=60001,p=>p[10][1][39]=1700,
  p=>p[10][0][40]=10,p=>p[10][1][41]=3001,p=>p[10][1][42]=2000,p=>p[0]=3,
  p=>p[10][0][50]=2,p=>p[10][1][49]=NaN,p=>p[14][4]=2,p=>p[14][5]=-1,p=>p[14][8]=[12],
  p=>p[13]=[[15,1,NaN,0,1]],p=>p[13]=[[16,1,0,1,-1]],
  p=>p[13]=[[12,1,1,1,NaN]],p=>p[13]=[[13,9]],p=>p[13]=[[14,0,1e9,0,0]],
  p=>p[13]=[['__proto__',1]],p=>p[13]=[[0,0,0,0,{}]],p=>p[12]=[[1,0,0,0,0,1,9,7]],
  p=>p[11][0][2]='0',p=>p[11]=Array(1000).fill(0),p=>p[13]=Array(1000).fill([1,1]),p=>p[6]=0]){
  const p=structuredClone(good);edit(p);assert.equal(receiver.receive(p),false)
 }
 assert.equal(guest.p.yaw,0);assert.ok(receiver.receive(good))
 host.p.x=2;host.p.yaw=-3.12;host.t=.05
 assert.ok(receiver.receive(sender.packet()))
 receiver.advance(.025);same(guest.p.x,1);assert.ok(Math.abs(guest.p.yaw)>3.13)
 receiver.advance(.025);same(guest.p.x,2)
}
{
 const {host,update}=pair(1)
 update()
 for(let i=0;i<4;i++){
  host.damage(host.players[0],999,host.units.at(-1))
  for(const u of host.units.slice(2))host.damage(u,999,host.players[1])
  for(let j=0;j<71;j++){host.step(.05);update()}
 }
 for(const u of host.players){u.shield=0;host.damage(u,999,null)}
 host.step(.05);update();assert.equal(host.end,'lose')
}
{
 const {host,guest,update}=pair(2,7)
 const [one,two,ai]=host.units
 update()
 function cross(u){
  const s=host.track.length*3+.25
  Object.assign(u,host.road(s),{progress:s,lap:3,checkpoint:23})
  host.t+=1;host.raceStep(u,.05);host.raceOrder(.05);update()
 }
 cross(ai);assert.equal(guest.grace,30)
 cross(two);assert.equal(guest.end,'')
 cross(one);assert.equal(guest.end,'lose')
}
for(const mode of [0,1,2]){
 const {host,update}=pair(mode,mode===2?8:2)
 update()
 for(let frame=0;frame<(mode===2?6200:600)&&!host.end;frame++){
  for(let tick=0;tick<3;tick++)host.step(1/60,
   {gas:1,fire:true,rocket:true,mine:true,special:true,cycle:frame%120===110,steer:mode===2?0:Math.sin(frame*.05)},
   {gas:1,fire:true,rocket:true,mine:frame%28===0,special:true,cycle:frame%160===120,steer:mode===2?0:-.5})
  update()
 }
 if(mode!==2&&!host.end){
  if(mode===0)for(const u of host.units.slice(1)){u.shield=0;host.damage(u,999,host.p)}
  else for(const u of host.players){u.shield=0;host.damage(u,999,null)}
  host.step(.01);update()
 }
 assert.ok(host.end,'No winner in mode '+mode)
}
for(const name of ['gun','rocket','mine','boom','hit','explode','crash','pickup','lock','wave','lap','respawn','scatter','rail','emp','arc','flame'])assert.ok(counts.has(name),name)
// Twelve simulated participants at most, including eight independent human inputs.
for(const mode of [0,1,2,3,4,5,6,7,8]){
 const roster=Array.from({length:8},(_,i)=>({name:'Pilot '+i,type:18+i,team:i%2,armor:i+2,
  weapon:(5+i+mode)%17,kit:{color:0xb29000+i,driver:i%4,engine:2,turbo:1}}))
 const opts={roster,map:mode===6?13:10,track:mode===2?routeFor(10):null}
 const make=emit=>new Battle([{x:15,z:-27,r:1,hp:40,maxHp:40,breakable:true,kind:'crate'}],emit,0,mode,1,opts)
 const host=make((...e)=>sender.event(...e)),guest=make(()=>assert.fail('Guest must not simulate'))
 const sender=new MatchSync(host),receiver=new MatchSync(guest)
 const actors=[...guest.players]
 assert.equal(actors.length,mode===6?1:8)
 host.strike(host.breakables[0],100,host.p)
 for(let frame=0;frame<320&&!host.end;frame++){
  const keys=roster.map((_,i)=>frame>=180&&i===5?null:{gas:.65+i*.04,fire:true,
    rocket:i%2===0,mine:i%2===1,steer:Math.sin(frame*.016+i),special:true,boost:frame<24})
  for(let tick=0;tick<3;tick++)host.step(1/60,{},{},keys)
  const json=JSON.stringify(sender.packet())
  peak=Math.max(peak,json.length);bytes+=json.length;n++
  const packet=JSON.parse(json)
  assert.ok(receiver.receive(packet,(name,a,arg)=>{
   if(name==='break'){assert.equal(a,guest.breakables[0]);assert.equal(arg,guest.p)}
  }),'failed mode '+mode+' frame '+frame)
  receiver.advance(.1)
  for(const u of host.units){
   const v=guest.units[u.i]
   if(u.human)assert.equal(v,actors[u.i])
   if(u.human&&mode===7){
    for(const k of ['arrest','puncture','escape'])same(u[k],v[k])
    for(const k of ['spotted','hidden','busted'])assert.equal(v[k],u[k])
   }
   for(const k of ['y','pitch','hp','drift','freeze','team','flag','deaths','captures','crash','score'])same(u[k],v[k])
   same(wrap(u.roll-v.roll),0);assert.equal(v.color,u.color)
  }
  assert.equal(guest.breakables[0].broken,true)
  if(mode===7){
   assert.equal(host.bounty,guest.bounty);assert.equal(host.heat,guest.heat)
   assert.equal(host.chase,guest.chase);assert.equal(host.blocks.length,guest.blocks.length)
  }
  assert.equal(host.winningTeam,guest.winningTeam);assert.equal(host.reached,guest.reached)
  assert.deepEqual(host.teams,guest.teams);same(host.zone,guest.zone)
  assert.deepEqual(guest.flags.map(f=>f.carrier?.i),host.flags.map(f=>f.carrier?.i))
 }
}
assert.ok(peak<8192)
console.log(`Sync tests passed. ${n} packets, mean ${Math.round(bytes/n)} bytes, max ${peak} bytes.`)
