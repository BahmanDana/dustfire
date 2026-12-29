import {strict as assert} from 'node:assert'
import {readRecord,rank,passed,stages,checkObjective,objective,reward,install,purchase,championship,cupRound} from './career.js'
import {Battle} from './battle.js'
import {routeFor} from './routes.js'
let saved='{'
globalThis.localStorage={getItem:()=>saved,setItem:(k,v)=>{saved=v}}
const record=readRecord()
assert.equal(record.xp,0)
assert.equal(rank(199).level,1)
assert.equal(rank(200).level,2)
assert.equal(rank(450).level,3)
assert.equal(rank(300000).level,100)
assert.equal(rank(300000).progress,100)
assert.equal(new Set(stages.map(s=>s.map)).size,15)
for(const s of stages){
 assert.ok(objective(s,true))
 assert.ok(objective(s,false))
 const options={map:s.map,track:routeFor(s.map),weapon:3,armor:2,weather:s.weather}
 const b=new Battle([],()=>{},6,s.mode,s.level,options)
 const p=b.p
 assert.equal(reward(record,b,0,s,s.map),undefined)
 assert.equal(passed(b,s),false)
 assert.equal(record.cleared,s.index)
 if(s.mode===2){
  p.rank=s.goal;p.finished=false
  assert.ok(!passed(b,s),'require an actual finish')
  p.finished=true;p.rank=s.goal+1
  assert.ok(!passed(b,s))
  p.rank=s.goal;p.bestLap=49.69;b.winner=p.rank===1?p:b.units[1];b.end=p.rank===1?'win':'lose'
 }else if(s.mode===1)b.wave=s.goal+1
 else if(s.goal)p.kills=s.goal
 else {b.winner=p;b.end='win';if(b.teamMode)b.winningTeam=p.team}
 checkObjective(b,s)
 assert.ok(b.end)
 assert.ok(passed(b,s))
 const prizes=reward(record,b,0,s,s.map)
 assert.ok(prizes.success&&prizes.xp>=200)
 assert.equal(record.cleared,s.index+1)
 assert.equal(reward(record,b,0,s,s.map),undefined)
 assert.deepEqual(readRecord(),record)
 if(s.mode===2)assert.equal(record.laps[s.map],49690)
}
const extra=new Battle([],()=>{},7,0,1,{players:2,type2:4,armor:2,armor2:3})
extra.winner=extra.players[1];extra.end='win'
assert.equal(reward(record,extra,1,null,7).xp,160)
assert.equal(record.events,31)
assert.equal(record.cleared,30)
const replay=new Battle([],()=>{},7,0,1,{})
replay.winner=replay.p;replay.end='win'
assert.equal(reward(record,replay,0,stages[5],6).xp,160)
assert.equal(record.cleared,30)
saved='{"xp":-1,"cleared":100,"kills":false,"laps":["50"]}'
assert.equal(readRecord().cleared,0)
assert.equal(readRecord().xp,0)
globalThis.localStorage={setItem(){throw Error('disabled')},getItem(){throw Error('disabled')}}
const another=new Battle([],()=>{},1,1,1,{})
another.end='lose'
assert.equal(reward(record,another,0,null,0).saved,false)
const d=readRecord()
assert.equal(install(d,9,'turbo',1),false)
assert.ok(purchase(d,9));assert.ok(!purchase(d,9))
const balance=d.credits
assert.ok(!install(d,9,'engine',2))
assert.ok(install(d,9,'engine',1))
assert.equal(d.credits,balance-450)
assert.ok(install(d,9,'engine',0));assert.ok(install(d,9,'engine',1))
assert.equal(d.credits,balance-450)
const cup=championship(13)
assert.equal(new Set(cup.maps).size,3)
for(let r=0;r<3;r++){
 cup.round=r
 const b={units:Array.from({length:8},(_,i)=>({i,rank:i+1,finished:i<7}))}
 assert.equal(cupRound(cup,b).champ,r===2)
}
assert.equal(cup.points[0],48);assert.equal(cup.points[7],0)
console.log('Thirty objectives, cup, purchases, tier boundaries, DNF, guest wins, replay, storage and save validation OK')
