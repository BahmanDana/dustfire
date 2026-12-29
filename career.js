// Sequential campaign. A stage is map, mode, weather, light, difficulty, target.
// Campaign progress from v5 maps to the first nine events, preserving earned clears.
export const stages=[
 [7,2,0,0,0,5],[0,1,1,1,0,1],[1,0,0,0,0,2],[5,2,2,0,0,4],[2,1,3,0,0,2],
 [6,0,0,1,0,0],[4,2,0,0,1,3],[8,1,2,1,1,3],[3,2,1,1,1,2],[9,4,0,2,0,0],
 [12,2,0,0,1,3],[11,3,2,0,0,0],[13,7,0,1,0,0],[10,8,3,0,0,0],[14,5,0,1,0,0],
 [9,2,1,2,1,2],[8,4,2,2,1,0],[6,3,1,1,1,0],[10,2,3,0,1,3],[0,8,1,1,1,0],
 [13,7,1,2,1,0],[12,5,0,0,1,0],[11,2,0,2,2,2],[5,1,2,1,2,4],[2,4,3,1,2,0],
 [7,8,2,2,2,0],[1,3,0,2,2,0],[3,7,1,1,2,0],[13,2,0,2,2,1],[14,5,0,2,2,0]
].map(([map,mode,weather,night,level,goal],index)=>({map,mode,weather,night,level,goal,index}))
export const storageKey='dustfire.career.6'
export const cleanName=v=>(typeof v==='string'?v:'').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _\-\u200c]/gu,'').trim().slice(0,16)
export const valid=(n,max=1e9)=>Number.isInteger(n)&&n>=0&&n<=max?n:0
export const kitBounds={color:0xffffff,rim:3,tire:2,height:2,engine:3,turbo:3,exhaust:2,mount:2,driver:3}
export const cleanKit=k=>Object.fromEntries(Object.entries(kitBounds).map(([v,n])=>[v,valid(k?.[v],n)]))
export const price=i=>i<=8?0:1000+250*((i*7)%10)+(i===21?1800:0)
export const tierPrice=n=>[0,450,950,1600][n]
export function normalRecord(raw){
 const d=raw||{},list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
 return {xp:valid(d.xp),cleared:valid(d.cleared,stages.length),events:valid(d.events),wins:valid(d.wins),kills:valid(d.kills),drift:valid(d.drift),cups:valid(d.cups),
  laps:list(15,i=>valid(d.laps?.[i],3600000)),credits:d.credits===undefined?3500:valid(d.credits),
  owned:list(26,i=>!price(i)||d.owned?.[i]===true),
  builds:list(26,i=>cleanKit(d.builds?.[i])),parts:list(26,i=>({engine:valid(d.parts?.[i]?.engine,3),turbo:valid(d.parts?.[i]?.turbo,3)}))}
}
export function readRecord(){
 try{return normalRecord(JSON.parse(localStorage.getItem(storageKey)||localStorage.getItem('dustfire.career.5')||'{}'))}catch{return normalRecord()}
}
export function saveRecord(d){
 try{localStorage.setItem(storageKey,JSON.stringify(d));return true}catch{return false}
}
export function install(d,i,k,n){
 if(!d.owned[i]||!Object.hasOwn(kitBounds,k)||n!==valid(n,kitBounds[k]))return false
 if(k==='engine'||k==='turbo'){
  const old=d.parts[i][k]
  if(n>old){
   if(n!==old+1||d.credits<tierPrice(n))return false
   d.credits-=tierPrice(n);d.parts[i][k]=n
  }
 }
 d.builds[i][k]=n;saveRecord(d);return true
}
export function purchase(d,i){
 if(!Number.isInteger(i)||i<0||i>25||d.owned[i]||d.credits<price(i))return false
 d.credits-=price(i);d.owned[i]=true;saveRecord(d);return true
}
export function rank(xp){
 let level=1,span=200
 while(xp>=span&&level<100){xp-=span;level++;span+=level<=20?50:10}
 const max=level===100
 return {level,span,current:max?span:xp,max,progress:max?100:Math.floor(100*xp/span)}
}
export function objective(s,en){
 const {mode,goal}=s
 if(mode===2){
  if(goal===1)return en?'Win the race':'مسابقه را ببر'
  return en?'Finish in the top '+goal:'بین '+['','','دو','سه','چهار','پنج'][goal]+' نفر اول باش'
 }
 if(mode===1)return en?'Clear '+goal+' wave'+(goal===1?'':'s'):['','یک موج','دو موج','سه موج','چهار موج'][goal]+' را دفع کن'
 if(mode===0&&goal)return en?'Destroy two rivals':'دو رقیب را نابود کن'
 return (en?['Be the last survivor','','','Survive the shrinking zone','Win the team fight','Defeat the Warlord','Explore Metro','Escape the patrols','Win the flag match']:['آخرین بازمانده باش','','','از محاصره جان سالم ببر','نبرد تیمی را ببر','جنگ‌سالار را شکست بده','شهر را بگرد','از دست گشت فرار کن','نبرد پرچم را ببر'])[mode]
}
export function passed(b,s){
 if(!s)return false
 if(s.mode===2)return !!b.p.finished&&b.p.rank<=s.goal
 if(s.mode===1)return b.wave>s.goal
 if(s.mode===0&&s.goal)return b.p.kills>=s.goal
 return b.won?.(b.p)??b.winner===b.p
}
export function checkObjective(b,s){
 if(!s||s.mode===2||!s.goal||!passed(b,s))return
 b.winner=b.p;b.end='win'
}
const handled=new WeakSet()
export function reward(record,b,index,stage,map,cupChampion=false){
 if(!b.end||handled.has(b))return
 handled.add(b)
 const p=b.players[index],success=passed(b,stage)
 const won=b.mode!==6&&(b.won?.(p)??b.winner===p)
 const fresh=success&&stage.index===record.cleared
 if(fresh)record.cleared++
 const old=rank(record.xp)
 const drift=valid(Math.floor(p.drift||0))
 let xp=40+Math.min(p.kills,15)*24+(won?120:0)+(fresh?160:0)+Math.min(150,Math.floor(drift/12))
 if(b.mode===2)xp+=p.finished?(9-p.rank)*12:0
 if(b.mode===1)xp+=Math.min(10,b.wave-1)*35
 if(b.mode===6)xp=Math.min(350,Math.floor(b.t/10)*5+(b.reached||0)*20+Math.min(100,Math.floor(drift/20)))
 if(cupChampion){xp+=500;record.cups++}
 const lap=Math.round(p.bestLap*1000)
 const best=b.mode===2&&lap>0&&(!record.laps[map]||lap<record.laps[map])
 if(best){record.laps[map]=lap;xp+=25}
 const coins=xp*2+(fresh?750:0)+(cupChampion?1600:0)
 record.credits+=coins;record.xp+=xp;record.events++;record.kills+=p.kills;record.drift+=drift
 if(won)record.wins++
 return {xp,coins,success,stage,best,saved:saveRecord(record),promoted:old.level<rank(record.xp).level}
}
export function championship(map){return {maps:[map,(map+5)%15,(map+10)%15],round:0,points:Array(8).fill(0)}}
export function cupRound(cup,b){
 for(const u of b.units)if(u.finished)cup.points[u.i]+=[16,12,10,8,6,4,2,1][u.rank-1]||0
 const order=[...b.units].sort((a,b)=>cup.points[b.i]-cup.points[a.i]||a.rank-b.rank)
 return {order,final:cup.round===cup.maps.length-1,champ:cup.round===cup.maps.length-1&&order[0].i===0&&cup.points[0]>0}
}
