import {Link,makeCode} from './connect.js'
import {MatchSync} from './sync.js'
import {waiting,rosterPanel,shareRoom} from './roomUI.js'
export {roomPanel,openInvite} from './roomUI.js'

const capacity=8
const ok=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max
const configLimits={map:14,level:2,weather:3,night:2}
const features={color:0xffffff,rim:3,tire:2,height:2,engine:3,turbo:3,exhaust:2,mount:2,driver:3}
const modes=new Set([0,1,2,3,4,5,7,8])
const teamMode=mode=>mode===4||mode===8
const ctrlKeys=['fire','rocket','mine','boost','brake','reset','rear','special','cycle']
const axis=n=>Number.isFinite(n)?Math.round(1000*Math.min(1,Math.max(-1,n))):0
const idOk=n=>Number.isSafeInteger(n)&&n>=0
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
function encodeInput(c){
 let keys=0
 for(let i=0;i<ctrlKeys.length;i++)if(c?.[ctrlKeys[i]]===true)keys|=1<<i
 return [axis(c?.gas),axis(c?.steer),keys]
}
function controls(frame=[0,0,0]){
 if(!Array.isArray(frame)||frame.length!==3||!ok(frame[2],(1<<ctrlKeys.length)-1)||
   !Number.isInteger(frame[0])||!Number.isInteger(frame[1])||
   Math.abs(frame[0])>1000||Math.abs(frame[1])>1000)return null
 const out={gas:frame[0]/1000,steer:frame[1]/1000}
 for(let i=0;i<ctrlKeys.length;i++)out[ctrlKeys[i]]=!!(frame[2]&(1<<i))
 return out
}
function nickname(s){
 if(typeof s!=='string')return ''
 return Array.from(s.trim().slice(0,64).replace(/[^\p{L}\p{M}\p{N} _.\-\u200c]/gu,'').replace(/ +/g,' ').trim()).slice(0,16).join('')
}
function profile(p,local=false){
 if(!object(p)||!ok(p.type,25)||!ok(p.weapon,16)||!ok(p.armor,9))return null
 const name=nickname(p.name)
 if(!local&&(!object(p.kit)||!ok(p.team,1)||!name))return null
 const kit={}
 for(const [k,max] of Object.entries(features)){
  if(!local&&!ok(p.kit[k],max))return null
  kit[k]=ok(p.kit?.[k],max)?p.kit[k]:0
 }
 return {name:name||'DRIVER',type:p.type,weapon:p.weapon,armor:p.armor,team:p.team===1?1:0,kit}
}
function settings(p){
 if(!object(p)||!modes.has(p.mode))return null
 const cfg={mode:p.mode}
 for(const [k,max] of Object.entries(configLimits)){
  if(!ok(p[k],max))return null
  cfg[k]=p[k]
 }
 return cfg
}
function matchConfig(rules,roster){
 const a=roster[0],b=roster[1]||a
 return {...rules,...a,players:roster.length,roster,type2:b.type,weapon2:b.weapon,armor2:b.armor,kit2:b.kit,team2:b.team}
}
function roomData(m,id){
 const rules=settings(m.cfg),ids=m.ids,drivers=m.cfg?.roster
 if(!rules||!Array.isArray(ids)||ids[0]!==0||ids.length<2||ids.length>capacity||
    !ids.every(idOk)||new Set(ids).size!==ids.length||!ids.includes(id)||
    !Array.isArray(drivers)||drivers.length!==ids.length)return null
 const roster=drivers.map(p=>profile(p))
 if(roster.some(v=>!v))return null
 if(teamMode(rules.mode)&&[0,1].some(t=>roster.filter(p=>p.team===t).length>4))return null
 return matchConfig(rules,roster)
}
function distinct(name,drivers){
 const names=new Set(Array.from(drivers.values(),p=>p.name.toLowerCase()))
 if(!names.has(name.toLowerCase()))return name
 const root=Array.from(name).slice(0,13).join('')
 for(let i=2;i<=capacity;i++){
  const n=root+' '+i
  if(!names.has(n.toLowerCase()))return n
 }
 return name
}

export class Session{
 constructor(ui,host,hooks){
  this.ui=ui;this.host=!!host;this.hooks=hooks;this.view=host?0:1;this.id=host?0:null
  this.code=host?makeCode():document.getElementById('roomCode')?.value.trim().toUpperCase().replace(/[۰-۹٠-٩]/g,d=>String(d.charCodeAt(0)&15))||''
  this.kind=ui.p.players===3?'online':'lan'
  this.rules=settings(ui.p)
  this.profile=profile({...ui.p,name:document.getElementById('roomName')?.value||ui.p.name},true)
  this.members=new Map();this.joinTimers=new Map()
  this.voters=new Set();this.readyIds=new Set()
  this.votes=0;this.total=1;this.round=0;this.remote=new Map();this.pending={}
  this.link=new Link(this.kind,host,this.code,{
   waiting:()=>{this.members.set(0,this.profile);this.previewRoom()},
   connected:id=>this.connect(id),
   data:(m,id)=>this.data(m,id),left:id=>this.left(id),closed:r=>this.fail(r)
  })
 }
 open(){
  if(!this.profile||this.host&&!this.rules)return this.fail('invalid')
  waiting(this.ui,false);this.link.open()
 }
 invite(native=false){
  if(this.closed||this.cfg||!this.preview)return
  return shareRoom(this,native)
 }
 connect(id){
  if(this.host){
   if(this.cfg)return this.link.drop(id,'locked')
   const timer=setTimeout(()=>this.link.drop(id,'timeout'),15000)
   this.joinTimers.set(id,timer)
  }else{
   this.id=id
   this.guard=setTimeout(()=>this.fail('timeout'),18000)
   this.send({k:'hello',v:7,profile:this.profile})
  }
 }
 send(m,id){return this.link.send(m,id)}
 fail(reason){if(!this.closed){this.close();this.hooks.closed(reason)}}
 close(){
  this.closed=true;clearTimeout(this.guard)
  for(const timer of this.joinTimers.values())clearTimeout(timer)
  this.joinTimers.clear()
  this.link.close()
 }
 hello(m,id){
  clearTimeout(this.joinTimers.get(id));this.joinTimers.delete(id)
  if(this.cfg)return this.link.drop(id,'locked')
  const p=profile(m.profile)
  if(!p||m.v!==7||!id||this.members.has(id)||this.members.size>=capacity)return this.link.drop(id)
  p.name=distinct(p.name,this.members)
  if(teamMode(this.rules.mode)&&this.teamCount(p.team)>=4)p.team=1-p.team
  this.members.set(id,p);this.previewRoom()
 }
 teamCount(team){return Array.from(this.members.values()).filter(v=>v.team===team).length}
 switchTeam(id=0){
  if(this.cfg||this.closed)return
  if(!this.host)return this.send({k:'team'})
  const p=this.members.get(id)
  if(!p||!teamMode(this.rules.mode)||this.teamCount(1-p.team)>=4)return
  p.team=1-p.team
  this.previewRoom()
 }
 previewRoom(){
  this.total=this.members.size
  this.preview=matchConfig(this.rules,Array.from(this.members.values()))
  this.send({k:'room',ids:Array.from(this.members.keys()),cfg:this.preview})
  rosterPanel(this)
 }
 left(id){
  clearTimeout(this.joinTimers.get(id));this.joinTimers.delete(id)
  if(!this.members.delete(id)||this.closed)return
  this.remote.delete(id);delete this.pending[id];this.voters.delete(id)
  if(!this.cfg)return this.previewRoom()
  // Keep the existing car and position until the next round. null input hands it to AI.
  this.total=this.members.size
  this.send({k:'count',n:this.total})
  if(this.sync?.b.end)this.reportVotes()
  else this.start()
 }
 launch(){
  if(!this.host||this.cfg||this.closed||this.members.size<2)return
  this.link.lock()
  for(const id of this.joinTimers.keys())this.link.drop(id,'locked')
  this.configure()
 }
 configure(){
  this.ids=Array.from(this.members.keys())
  const cfg=matchConfig(this.rules,Array.from(this.members.values()))
  this.send({k:'config',ids:this.ids,cfg,round:this.round+1})
  this.load(cfg)
 }
 load(cfg){
  if(this.round)this.hooks.restart()
  this.round++
  this.cfg=cfg;this.total=cfg.roster.length
  this.sync=null;this.elapsed=0;this.lastCycle=false;this.paused=false;this.lastInput=null
  this.agreed=this.requested=this.started=false;this.votes=0;this.voters.clear()
  this.readyIds.clear();this.remote.clear();this.pending={}
  waiting(this.ui,true)
  clearTimeout(this.guard)
  this.guard=setTimeout(()=>{
   if(!this.host||!this.sync)return this.fail('timeout')
   for(const id of this.members.keys())if(id&&!this.readyIds.has(id))this.link.drop(id,'timeout')
   this.start()
  },this.host?70000:80000)
  this.hooks.prepare(cfg,this)
 }
 ready(b){
  if(this.closed)return
  this.sync=new MatchSync(b)
  if(this.host)this.start()
  else if(!this.send({k:'ready',round:this.round}))this.fail('left')
 }
 start(){
  if(!this.host||this.closed||!this.sync||this.started)return
  for(const id of this.members.keys())if(id&&!this.readyIds.has(id))return
  this.send({k:'begin',round:this.round})
  this.begin()
  this.update(0,3,true)
 }
 begin(){
  if(!this.sync||this.started||this.closed)return
  this.started=true;clearTimeout(this.guard)
  this.hooks.begin()
 }
 data(m,id){
  if(this.closed||!object(m))return
  if(this.host){
   if(m.k==='hello')return this.hello(m,id)
   if(!this.members.has(id)||!id)return
   if(m.k==='team')return this.switchTeam(id)
   if(!this.cfg||m.round!==this.round)return
   if(m.k==='ready'){this.readyIds.add(id);return this.start()}
   if(!this.started)return
   if(m.k==='rematch'&&this.sync.b.end){
    this.voters.add(id);return this.reportVotes()
   }
   if(m.k==='input'&&!this.paused&&Array.isArray(m.ctrl)){
    const c=controls(m.ctrl)
    if(!c)return
    const pending=this.pending[id]??={}
    for(const k of ['fire','rocket','mine','reset','cycle','special'])if(c[k])pending[k]=true
    this.remote.set(id,{stamp:performance.now(),ctrl:c})
   }
   if(m.k==='pause'&&typeof m.value==='boolean'&&!this.sync.b.end)this.pause(m.value)
   return
  }
  if(m.k==='room'||m.k==='config'){
   if(this.cfg&&(m.k==='room'||!this.sync?.b.end))return
   const cfg=roomData(m,this.id)
   if(!cfg)return this.fail('invalid')
   this.ids=m.ids;this.view=m.ids.indexOf(this.id);this.total=m.ids.length
   clearTimeout(this.guard)
   if(m.k==='room'){this.preview=cfg;return rosterPanel(this)}
   if(m.round!==this.round+1)return this.fail('invalid')
   this.load(cfg);return
  }
  if(!this.cfg)return
  if(m.k==='count'&&ok(m.n,capacity)&&m.n>=2){this.total=m.n;this.hooks.vote();return}
  if(m.round!==this.round)return
  if(m.k==='begin')return this.begin()
  if(!this.started)return
  if(m.k==='state'&&Number.isFinite(m.c)){
   if(this.sync.receive(m.p,this.hooks.event))this.hooks.count(Math.max(-1,Math.min(3,m.c)))
   else if(m.final&&!this.sync.b.end)this.fail('invalid')
  }else if(m.k==='pause'&&typeof m.value==='boolean'){
   this.paused=m.value;this.lastInput=null;this.hooks.pause(m.value)
  }else if(m.k==='votes'&&ok(m.n,this.total)){
   this.votes=m.n;this.agreed=this.votes>Number(this.requested);this.hooks.vote()
  }
 }
 pause(value){
  if(!this.started||this.closed||this.sync?.b.end)return
  this.send({k:'pause',round:this.round,value})
  if(this.host){
   this.paused=value;this.pending={};this.remote.clear()
   this.hooks.pause(value)
  }
 }
 inputs(ctrl){
  const now=performance.now()
  return this.ids.map(id=>{
   if(id===0)return ctrl
   if(!this.members.has(id))return null
   const input=this.remote.get(id)
   return input&&now-input.stamp<650?{...input.ctrl,...this.pending[id]}:controls()
  })
 }
 vote(){
  if(this.closed||!this.sync?.b.end||this.requested||this.total<2)return
  this.requested=true
  if(this.host){this.voters.add(0);this.reportVotes()}
  else if(!this.send({k:'rematch',round:this.round}))this.fail('left')
  else this.hooks.vote()
 }
 reportVotes(){
  this.votes=this.voters.size;this.agreed=this.votes>Number(this.requested)
  this.send({k:'votes',round:this.round,n:this.votes})
  this.hooks.vote()
  if(this.votes===this.total&&this.total>1)this.configure()
 }
 update(dt,c,force=false,ctrl=null){
  if(!this.started||this.closed)return
  this.elapsed+=dt
  if(this.host){
   const rate=this.total<=4?1/25:1/20
   if(this.elapsed<rate&&!force)return
   this.elapsed%=rate
   const final=!!this.sync.b.end
   if(this.total>1)this.send({k:'state',round:this.round,p:this.sync.packet(),c,final})
   return
  }
  // Immediate steering changes, presses and releases. Repeating an unchanged
  // frame serves as a keepalive without filling the mobile uplink.
  const frame=encodeInput(ctrl),last=this.lastInput
  const edge=force||!last||last[2]!==frame[2]||
    Math.sign(frame[0])!==Math.sign(last[0])||Math.sign(frame[1])!==Math.sign(last[1])
  const changed=!last||last[0]!==frame[0]||last[1]!==frame[1]
  if(!edge&&this.elapsed<(changed?1/30:.14))return
  if(this.send({k:'input',round:this.round,ctrl:frame,edge})){
   this.elapsed=0;this.lastInput=frame
  }
 }
}
