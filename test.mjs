import {Battle,cars,specialCooldown} from './battle.js'
import {Controller} from './controller.js'
import {routeFor} from './routes.js'
import assert from 'node:assert/strict'
let seed=938
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const none={gas:0,steer:0},dt=1/90
for(let type=0;type<cars.length;type++)for(let mode=0;mode<2;mode++)for(let level=0;level<3;level++){
 const b=new Battle([{x:12,z:25,r:4},{x:48,z:-34,r:5}],()=>{},type,mode,level)
 assert.equal(b.units.length,mode?3:6)
 if(mode===0)assert.equal(new Set(b.units.map(v=>v.type)).size,6)
 for(let i=0;i<900&&!b.end;i++){
   b.step(dt,{gas:Math.sin(i/245),steer:Math.cos(i/131),boost:i%300<50,fire:true,rocket:true,mine:true,special:true,cycle:i%460===0})
   for(let v of b.units){
    assert.ok(Number.isFinite(v.hp+v.speed+v.yaw+v.x+v.z))
    assert.ok(v.hp>=0&&v.hp<=v.max&&v.rocket>=0&&v.mine>=0&&v.nitro>=0&&v.nitro<=100)
    assert.ok(v.special>=0&&v.special<=v.specialTotal&&v.jam>=0&&v.jam<=1.65)
    assert.ok(Math.hypot(v.x,v.z)<101)
   }
 }
}
for(let mode of [0,1]){
 const b=new Battle([],()=>{},1,mode,1)
 b.step(dt,{...none,fire:true,mine:true,rocket:true})
 assert.equal(b.ammo.length,2)
 assert.equal(b.p.mine,3)
 assert.equal(b.p.rocket,5)
 for(let u of b.units.slice(1))b.damage(u,999,b.p)
 b.step(dt,none)
 if(!mode){assert.equal(b.end,'win');assert.equal(b.kills,5)}
 else{
  for(let i=0;i<330;i++)b.step(dt,none)
  assert.equal(b.wave,2);assert.equal(b.units.length,4)
  b.damage(b.p,999,null);b.step(dt,none);assert.equal(b.end,'lose')
 }
}
let b=new Battle([],()=>{},0,0,1)
let p=b.p,h=b.items.find(it=>it.type==='health')
p.x=h.x;p.z=h.z;b.damage(p,50,null);b.step(dt,none);assert.equal(p.hp,p.max)
const input={connected:true,mapping:'standard',index:0,axes:[.88,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===7||i===0,value:i===7?.86:0}))}
Object.defineProperty(globalThis.navigator,'getGamepads',{value:()=>[input],configurable:true})
let cmd='',controller=new Controller(a=>cmd=a,()=>{},()=>cmd='disconnected')
controller.read(true);assert.ok(controller.controls.fire&&controller.controls.gas===.86&&controller.controls.steer<-.8)
input.buttons[9].pressed=true;controller.read(true);assert.equal(cmd,'start')
input.connected=false;controller.read(true);assert.equal(cmd,'disconnected')

// A second player must drive independently and receive their own lock/score events.
{
 const events=[]
 const game=new Battle([], (...e)=>events.push(e), 0,0,1,{players:2,type2:2})
 const [one,two]=game.players
 assert.equal(game.units.length,6);assert.equal(two.spec,cars[2])
 game.step(dt,none,{gas:1,fire:true})
 assert.ok(two.speed>0&&one.speed===0)
 assert.ok(events.some(([k,v,shooter])=>k==='lock'&&shooter===two))
 const item=game.items.find(o=>o.type==='health')
 game.damage(two,10,one);two.x=item.x;two.z=item.z
 game.step(dt)
 assert.ok(events.some(([k,v,who])=>k==='pickup'&&v===item&&who===two))
 game.damage(one,999,two);game.step(dt)
 assert.equal(game.end,'');assert.equal(two.kills,1);assert.equal(one.kills,0)
 for(const enemy of game.units.slice(2))game.damage(enemy,999,two)
 game.step(dt)
 assert.equal(game.winner,two);assert.equal(game.end,'win');assert.equal(two.kills,5)
}
{
 const game=new Battle([],()=>{},1,1,1,{players:2})
 const [one,two]=game.players
 game.damage(one,999,two);assert.equal(one.hp,one.max)
 game.damage(one,999,null)
 for(const enemy of game.units.slice(2))game.damage(enemy,999,two)
 for(let i=0;i<330;i++)game.step(dt)
 assert.equal(game.wave,2);assert.equal(game.units.length,6)
 assert.ok(one.hp>0&&two.hp>0&&!game.end)
 for(const u of game.players){u.shield=0;game.damage(u,999,null)}
 game.step(dt);assert.equal(game.end,'lose')
}
// Check gear adjustments without mutating globally shared vehicle specifications.
{
 const game=new Battle([],()=>{},6,0,1,{players:2,type2:7,armor:1,armor2:2})
 const [a,b]=game.players
 assert.equal(a.max,Math.round(cars[6].hp*.9))
 assert.equal(a.spec.a,cars[6].a*1.12);assert.equal(a.spec.turn,cars[6].turn*1.12)
 assert.equal(b.max,Math.round(cars[7].hp*1.25));assert.equal(b.spec.v,cars[7].v*.9)
 assert.equal(cars[6].hp,112);assert.ok(a.spec.bike&&b.spec.bike)
 Object.assign(a,{x:0,z:0});Object.assign(b,{x:1.04,z:0})
 game.collide(a,b);assert.equal(a.x,0)
 const [owner,stock,armored]=game.units.slice(2)
 armored.armor=3
 Object.assign(owner,{weapon:1,x:0,z:0});Object.assign(stock,{x:4,z:0});Object.assign(armored,{x:-4,z:0})
 game.useSpecial(owner)
 assert.equal(armored.jam,stock.jam*.5)
 assert.equal(100-armored.nitro,(100-stock.nitro)*.5)
 game.ammo.push({type:'mine',life:2,x:0,z:0,owner})
 game.projectiles(dt)
 assert.ok(Math.abs((armored.max-armored.hp)-.6*(stock.max-stock.hp))<.001)
}
{
 const arcs=[]
 const game=new Battle([], (n,u,arg)=>{if(n==='arc')arcs.push([u,arg])},0,0,1,{weapon:3})
 const [u,a,b,c,d,e]=game.units
 for(const [v,x,z] of [[u,0,0],[a,0,-12],[b,14,-12],[c,28,-12],[d,41,-12],[e,0,10]])Object.assign(v,{x,z,yaw:0})
 game.fire(u,{special:true},dt)
 assert.deepEqual(arcs.map(([v])=>v.i),[u.i,a.i,b.i])
 assert.ok(a.hp<a.max&&b.hp<b.max&&c.hp<c.max&&d.hp===d.max&&e.hp===e.max)
 u.special=0;game.fire(u,{special:true,cycle:true},dt)
 assert.equal(u.weapon,4);assert.equal(a.burn,3);assert.equal(b.burn,0)
 const before=a.hp
 for(let i=0;i<180;i++)game.tickBurn(a,1/60)
 assert.equal(a.burn,0);assert.equal(before-a.hp,42)
 u.special=0;game.fire(u,{},dt);game.fire(u,{cycle:true},dt)
 assert.equal(u.weapon,5)
}
// Test area, cone, piercing, cooldown and team rules independently from random driving.
{
 const game=new Battle([],()=>{},3,0,1,{players:2,type2:4,weapon:0,weapon2:1})
 const [u,a,b,c,d,e]=game.units
 for(const [v,x,z] of [[u,0,0],[a,0,-6],[b,2,-15],[c,12,-10],[d,0,-32],[e,0,9]])Object.assign(v,{x,z,yaw:0})
 game.fire(u,{special:true},dt)
 assert.ok(a.hp<b.hp/b.max*a.max&&b.hp<b.max)
 for(const v of [c,d,e])assert.equal(v.hp,v.max)
 assert.equal(u.special,specialCooldown[0])
 for(let i=0;i<5;i++)game.fire(u,{cycle:true,special:true},dt)
 assert.equal(u.weapon,1);assert.equal(u.special,specialCooldown[0]);assert.equal(a.jam,0)
 game.fire(u,{},dt);game.fire(u,{cycle:true},dt)
 assert.equal(u.weapon,2);assert.equal(u.specialTotal,specialCooldown[0])
 b.x=0;game.obs=[{x:0,z:-25,r:3}]
 const health=[a.hp,b.hp,c.hp,d.hp]
 u.special=0;game.fire(u,{special:true},dt)
 assert.ok(a.hp<health[0]&&b.hp<health[1])
 assert.equal(c.hp,health[2]);assert.equal(d.hp,health[3])
 c.shield=2
 game.fire(a,{special:true},dt)
 assert.ok(u.jam>0&&e.jam>0&&u.nitro<100)
 assert.equal(c.jam,0);assert.equal(d.jam,0)
 u.special=0
 const keys={boost:true,fire:true,mine:true,special:true,rocket:true}
 game.drive(u,keys,dt);game.fire(u,keys,dt)
 assert.equal(u.boost,false);assert.equal(game.ammo.length,0);assert.equal(u.special,0);assert.equal(u.gun,0)
 for(let i=0;i<155;i++)game.step(dt)
 assert.equal(u.jam,0);game.fire(u,{rocket:true},dt);assert.equal(game.ammo.length,1)
 const coop=new Battle([],()=>{},5,1,1,{players:2,weapon:1})
 coop.fire(coop.p,{special:true},dt);assert.equal(coop.players[1].jam,0)
}
for(const map of Array.from({length:15},(_,i)=>i)){
 const track=routeFor(map)
 const game=new Battle([],()=>{},map%cars.length,2,1,{players:2,track,weather:map%4})
 const [one,two]=game.players
 assert.equal(game.units.length,8)
 // Repeated crossings at the start without visiting the rest of the track never earn a lap.
 for(const m of [-4,0,4,0,-4,0,4]){
  Object.assign(one,game.road(m))
  game.raceStep(one,dt)
  assert.equal(one.lap,1)
 }
 one.yaw=Math.PI;game.step(dt);assert.ok(one.wrongWay)
 game.step(dt,{reset:true});assert.equal(one.wrongWay,false)
 game.damage(two,999,one);assert.ok(two.respawn>0)
 for(let i=0;i<215;i++)game.step(dt)
 assert.ok(two.hp>0&&two.respawn===0&&two.shield>0)
 const marks=new Set()
 for(let i=0;i<180&&!game.end;i++){
  game.step(1/60,{gas:1},{gas:1,fire:true,rocket:true})
  for(const u of game.units){
   assert.ok(Number.isFinite(u.progress+u.offset+u.yaw+u.vx+u.vz))
   assert.ok(Math.abs(u.offset)<=track.width/2)
   marks.add(u.rank)
  }
 }
 assert.equal(marks.size,8)
}
// AI and human finishers keep their places while the remaining drivers continue.
{
 const track=routeFor(0),game=new Battle([],()=>{},6,2,1,{track,players:2,type2:7})
 const [one,two,ai]=game.units
 function cross(u){
  const s=track.length*3+.25
  Object.assign(u,game.road(s),{progress:s,lap:3,checkpoint:23})
  game.t+=1;game.raceStep(u,dt);game.raceOrder(dt)
 }
 cross(ai);assert.equal(game.grace,30);assert.equal(game.end,'')
 assert.equal(game.winner,ai);assert.equal(ai.rank,1)
 const time=ai.finishTime
 for(let i=0;i<65;i++)game.step(dt)
 assert.ok(game.grace<30&&game.grace>29);assert.equal(ai.finishTime,time)
 cross(two);assert.equal(two.rank,2);assert.equal(game.end,'')
 cross(one);assert.equal(one.rank,3);assert.equal(game.end,'lose');assert.equal(game.grace,0)
 assert.equal(ai.rank,1);assert.equal(two.rank,2)
}
// Every circuit must finish three full laps with combat enabled and no human input.
const podium=new Set()
for(const map of Array.from({length:15},(_,i)=>i)){
 const track=routeFor(map),game=new Battle([],()=>{},map%cars.length,2,1,{track,weather:map%4})
 for(let n=0;n<14400&&!game.end;n++)game.step(1/30)
 assert.equal(game.end,'lose')
 assert.equal(game.winner.rank,1)
 assert.equal(game.winner.checkpoint,24)
 assert.ok(game.winner.progress>=track.length*3&&game.winner.bestLap>0)
 assert.ok(Math.abs(game.t-game.winner.finishTime-30)<.1)
 podium.add(game.winner.type)
 console.log('Circuit',map+1,'completed by',game.winner.spec.en,'in',game.winner.finishTime.toFixed(1),'s')
}
assert.ok(podium.size>=3)
// Combat objectives and respawns, checked independently of bot steering.
{
 const team=new Battle([],()=>{},0,4,1,{players:2,team:0,team2:0})
 const enemy=team.units.find(v=>v.team===1)
 const friend=team.players[1]
 const hp=friend.hp
 team.damage(friend,999,team.p);assert.equal(friend.hp,hp)
 team.teams[0]=14;team.damage(enemy,999,team.p);team.step(dt)
 assert.equal(team.winningTeam,0);assert.ok(team.won(friend));assert.ok(!team.won(enemy))
 assert.equal(team.podium.length,3)
 const flag=new Battle([],()=>{},2,8,1,{team:0})
 const f=flag.flags[1]
 for(let i=0;i<3;i++){
  Object.assign(flag.p,{x:f.homeX,z:f.homeZ})
  flag.objectives(dt);assert.equal(f.carrier,flag.p)
  Object.assign(flag.p,{x:flag.flags[0].homeX,z:flag.flags[0].homeZ})
  flag.objectives(dt);assert.equal(f.carrier,null)
 }
 assert.equal(flag.teams[0],3);assert.ok(flag.won(flag.p))
 const br=new Battle([],()=>{},0,3,1)
 br.t=78;br.p.z=60;br.objectives(1)
 assert.ok(br.zone<35&&br.p.hp<br.p.max)
 for(const rival of br.units.slice(1))br.damage(rival,999,br.p)
 br.step(dt);assert.ok(br.won(br.p));assert.equal(br.p.rank,1)
 const boss=new Battle([],()=>{},1,5,1)
 boss.damage(boss.boss,280,boss.p);boss.step(dt);assert.equal(boss.wave,2)
 boss.damage(boss.boss,170,boss.p);boss.step(dt);assert.equal(boss.wave,3)
 boss.damage(boss.boss,999,boss.p);boss.step(dt);assert.ok(boss.won(boss.p))
 const chase=new Battle([],()=>{},0,7,1)
 for(let i=0;i<450&&!chase.end;i++)chase.step(1/30)
 assert.equal(chase.chase,'busted');assert.equal(chase.p.arrest,1)
 assert.ok(chase.p.busted&&!chase.won(chase.p))
 const events=[]
 const run=new Battle([],name=>events.push(name),0,7,1,{map:13})
 const driver=run.p
 const advance=n=>{while(n--&&!run.end){run.t+=.05;run.objectives(.05)}}
 Object.assign(driver,{x:0,z:0,speed:0,vz:0,vx:0,shield:0})
 for(const cop of run.patrols)Object.assign(cop,{x:0,z:24,yaw:0,hp:cop.max,reserve:false})
 run.blocks.push({x:0,z:0,w:7.2,yaw:0,life:18})
 advance(1)
 assert.ok(driver.puncture>3&&events.includes('spikes'))
 run.obs.push({x:0,z:12,r:4})
 advance(180)
 assert.equal(driver.spotted,false);assert.equal(driver.escape,0)
 assert.equal(run.end,'');assert.equal(driver.puncture,0)
 run.bountyRaw=run.targetScore
 advance(50)
 assert.equal(run.heat,5);assert.equal(run.chase,'cooldown')
 assert.ok(driver.escape>.2&&driver.escape<.5)
 run.obs.pop();advance(3)
 assert.equal(run.chase,'pursuit');assert.ok(events.includes('found'))
 assert.equal(driver.escape,0)
 Object.assign(driver,{x:run.hideouts[0].x,z:run.hideouts[0].z})
 advance(100)
 assert.equal(run.chase,'escaped');assert.equal(driver.escape,1)
 assert.ok(run.won(driver)&&events.includes('escape'))
}
{
 const events=[]
 const obs={x:0,z:30,r:1,hp:30,maxHp:30,breakable:true,kind:'crate'}
 const game=new Battle([obs],name=>events.push(name),6,6,1,{map:13,ramps:[{x:0,z:17,w:5,len:10,h:2.5,yaw:0}],kit:{driver:1,turbo:3,engine:2}})
 const rider=game.p
 let height=0
 for(let k=0;k<200;k++){game.step(1/60,{gas:1,boost:true});height=Math.max(height,rider.y)}
 assert.ok(events.includes('break')&&obs.broken)
 assert.ok(events.includes('land')&&height>2.5)
 assert.equal(game.limit,300);assert.equal(game.end,'')
 game.wreck(rider,42,1);game.step(dt)
 assert.ok(rider.crash>0&&events.includes('roll'))
 for(let i=0;i<90;i++)game.step(1/60)
 assert.equal(rider.crash,0);assert.equal(rider.roll,0)
 const grips=[0,10,11,12].map(map=>new Battle([],()=>{},0,6,1,{map}).grip)
 assert.equal(new Set(grips).size,4)
 const regen=new Battle([],()=>{},0,6,1,{armor:8})
 regen.damage(regen.p,25,null)
 for(let i=0;i<360;i++)regen.step(1/60)
 assert.ok(regen.p.hp>regen.p.max-25&&regen.p.hp<regen.p.max)
 const plate=new Battle([],()=>{},1,0,1,{armor:4,kit:{driver:2}})
 plate.damage(plate.p,10,null,'gun');assert.equal(plate.p.hp,plate.p.max-6)
 plate.fire(plate.p,{special:true},dt);assert.equal(plate.p.special,specialCooldown[0]*.8)
 const spike=new Battle([],()=>{},0,0,1,{armor:7})
 const enemy=spike.units[1];spike.damage(enemy,10,spike.p,'ram');assert.equal(enemy.hp,enemy.max-15)
}
console.log('Single-player, competitive, cooperative, racing and controller checks passed.')
