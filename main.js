import {preloadTextures} from './sceneryTextures.js'
import {Battle,clamp,cars} from './battle.js'
import {Controller,driving} from './controller.js'
import {World} from './world.js'
import {GameAudio} from './audio.js'
import {Hud} from './hud.js'
import {Menu,icon,btn} from './menu.js'
import {routeFor} from './routes.js'
import {roomPanel,Session,openInvite} from './lobby.js'
import {openProfile,server} from './profile.js'
import {stages,checkObjective,objective,reward,championship,cupRound,cleanKit,install,purchase,cleanName} from './career.js'
import {icons} from './icons.js'
const $=id=>document.getElementById(id)
const audio=new GameAudio(),hud=new Hud($('hud'))
let touch=matchMedia('(pointer:coarse)').matches
const prefs={english:0,type:8,type2:22,weapon:5,weapon2:6,armor:4,armor2:2,players:0,mode:7,map:13,night:1,weather:0,team:0,team2:1,name:'RACER',level:1,quality:touch?0:1,music:1,sound:1,cam:0,reflect:1,ao:1,shafts:1,motion:1,grade:1}
const storeKey='dustfire.save.7'
try{
 const data=JSON.parse(localStorage.getItem(storeKey)||localStorage.getItem('dustfire.save.6')||localStorage.getItem('dustfire.save.5')||localStorage.getItem('dustfire.save.4')||'{}')
 if(data.night===undefined&&Number.isInteger(data.map))data.night=Number(data.map===3)
 for(const k in prefs){
  if(k==='name'){prefs.name=cleanName(data.name)||'RACER';continue}
  const max=['weather','players'].includes(k)?3:['type','type2'].includes(k)?cars.length-1:k==='map'?14:['weapon','weapon2'].includes(k)?16:['armor','armor2','mode'].includes(k)?9:['night','quality','level'].includes(k)?2:1
  if(Number.isInteger(data[k])&&data[k]>=0&&data[k]<=max)prefs[k]=data[k]
 }
}catch{}
const requestedLanguage=new URLSearchParams(location.search).get('lang')
if(requestedLanguage==='en'||requestedLanguage==='fa')prefs.english=Number(requestedLanguage==='en')
if(window.DUSTFIRE_STATIC&&prefs.players===2)prefs.players=3
function loadKits(){
  for(const key of ['','2']){
   const i=prefs['type'+key]
   prefs['kit'+key]=cleanKit(ui.driver.owned[i]?ui.driver.builds[i]:{})
  }
}
function save(){
 loadKits()
 try{localStorage.setItem(storeKey,JSON.stringify(prefs))}catch{}
}
const ui=new Menu(prefs),t=(f,e)=>ui.tr(f,e)
let stage=null,cup=null,controlsFrom=''
let state='home',busy=false,world,battle,net=null,view=-1,prev=0,finish=0,drag=null,acc=0,lag=0,slow=0,countdown=-1
const keys=new Set(),pointers=new Map(),tap=new Set()
function refresh(){
 loadKits();ui.refresh();hud.lang=ui.en?'en':'fa'
 document.body.classList.toggle('touch',touch)
 document.body.classList.toggle('multi',!stage&&prefs.players===1)
 audio.mute(!prefs.sound);audio.music(!!prefs.music)
 if(world){
  for(const k of ['reflect','ao','shafts','motion','grade'])world[k]=!!prefs[k]
  world.camStyle=prefs.cam
  if(world.quality!==prefs.quality)world.setQuality(prefs.quality)
 }
}
function release(){
 keys.clear();tap.clear();pointers.clear();drag=null
 for(const b of document.querySelectorAll('.down'))b.classList.remove('down')
}
function setState(next){
 state=next;document.body.dataset.state=next;ui.hide();release()
 document.activeElement?.blur();audio.pause(next!=='play')
 prev=performance.now();acc=0
}
function home(){
 net?.close();net=null;view=-1;battle=null;stage=null;cup=null
 $('loading').hidden=true;setState('home');refresh()
}
function trouble(e){
 console.error(e);home()
 ui.dialog('error',t('خطا در اجرای بازی','Rendering error'),'<p>'+t('صفحه را در آخرین نسخهٔ Chrome یا Edge با شتاب سخت‌افزاری و WebGL 2 باز کن. در تنظیمات بازی هم می‌توانی کیفیت «سبک» را انتخاب کنی.','Open the game in Chrome or Edge with hardware acceleration and WebGL 2. Try Low graphics in Settings.')+'</p>'+btn('settings','gear',t('تنظیمات','Settings'),true))
}
function event(n,u,v){
 if(net?.host)net.sync?.event(n,u,v)
 world.event(n,u,v);hud.event(n,u,v,battle)
 if(n==='wave'||!u||!Number.isFinite(u.x+u.z))return
 const p=battle.players[Math.max(0,view)]
 if(n==='lap'){if(u===p)audio.play('start',.65);return}
 if(n==='lock'&&v!==p&&!world.split)return
 const d=Math.hypot(u.x-p.x,u.z-p.z)
 const pan=clamp(((u.x-p.x)*Math.cos(p.yaw)-(u.z-p.z)*Math.sin(p.yaw))/(d+3),-1,1)
 const loud=n==='boom'||n==='explode'
 audio.play(loud?'explosion':n,Math.min(1,(loud?27:13)/(d+10))*(n==='hit'?.58:1),pan*.83)
}
function showCar(delta=0){
 const k=ui.owner?'type2':'type'
 prefs[k]=(prefs[k]+delta+cars.length)%cars.length;save();ui.showCar();world.garage(prefs[k],prefs[ui.owner?"weapon2":"weapon"],prefs[ui.owner?"armor2":"armor"],prefs[ui.owner?"kit2":"kit"])
}
function count(v){
 if(Math.ceil(countdown)!==Math.ceil(v)&&v>-1)audio.play(v>0?'lock':'start',.84)
 hud.countdown=countdown=v
}
function begin(){
 setState('play');countdown=-1;count(3);finish=0;slow=lag=0
}
function startStage(n){
 if(!stages[n]||n>ui.driver.cleared||net)return
 stage=stages[n]
 prepare(false,{...prefs,...stage,players:0})
}
function startCup(reset=false){
 if(reset||!cup)cup=championship(prefs.map)
 prepare(false,{...prefs,map:cup.maps[cup.round],mode:2})
}
function updateObjective(){
 if(battle&&cup)battle.objective=t('جام رالی  ·  مسابقهٔ '+ui.num(cup.round+1)+' از ۳','Rally cup  ·  Race '+(cup.round+1)+' / 3')
 if(battle&&stage)battle.objective=t('مرحلهٔ '+ui.num(stage.index+1),'Stage '+(stage.index+1))+'  ·  '+objective(stage,ui.en)
}
async function prepare(garage,cfg=prefs,session=null){
 if(busy)return
 busy=true;$('loading').hidden=false;release()
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
 try{
  if(!garage)await preloadTextures(prefs.quality)
  if(net!==session)return
  const map=garage?-1:cfg.map,weather=garage?0:cfg.weather
  const track=!garage&&cfg.mode===2?routeFor(map):null
  const night=garage?0:cfg.night
  if(world)world.configure(map,weather,track,night,cfg.mode)
  else world=new World($('scene'),prefs.quality,map,weather,track,night,cfg.mode)
  refresh()
  if(garage){ui.owner=0;setState('garage');showCar()}
  else{
   view=net?net.view:-1
   battle=new Battle(world.arena.obstacles,event,cfg.type,cfg.mode,cfg.level,{map,ramps:world.arena.ramps,limit:world.arena.limit,roster:cfg.roster,kit:cfg.kit,kit2:cfg.kit2,team:cfg.team,team2:cfg.team2,track,players:net?cfg.roster.length:cfg.players===1?2:1,type2:cfg.type2,weapon:cfg.weapon,weapon2:cfg.weapon2,armor:cfg.armor,armor2:cfg.armor2,weather})
   updateObjective()
   hud.reset();hud.view=view
   world.start(battle,view);touchKeys()
  }
  world.render(.001);prev=performance.now()
  if(!garage){
   if(net)net.ready(battle)
   else begin()
  }
 }catch(e){trouble(e)}
 finally{busy=false;$('loading').hidden=true}
}
function changePause(value){
 if(!battle||battle.end)return
 if(value&&state==='play'){if(net)net.pending={};setState('paused');ui.pause(!!net,battle?.objective,battle?.mode===6)}
 else if(!value&&state==='paused')setState('play')
}
function pause(value){
 if(net)net.pause(value)
 else changePause(value)
}
function result(){
 setState('end')
 const standing=cup?cupRound(cup,battle):null
 const prizes=reward(ui.driver,battle,Math.max(0,view),stage,world.map,standing?.champ)
 const win=stage?prizes.success:standing?.final?standing.champ:battle.won(battle.players[Math.max(0,view)])
 audio.play(win?'win':'lose')
 ui.results(battle,view,!!net,prizes,cup,standing);vote()
}
function vote(){
 if(!net||state!=='end')return
 const b=$('content').querySelector('[data-act=rematch]')
 if(!b)return
 if(net.closed||net.total<2){b.textContent=t('هم‌بازی از اتاق خارج شد','Player disconnected');b.disabled=true}
 else if(net.requested){b.textContent=t('منتظر بازیکنان ','Waiting for votes ')+ui.num(net.votes)+' / '+ui.num(net.total);b.disabled=true}
 else if(net.agreed)b.textContent=t('پذیرش درخواست بازی دوباره','Accept rematch')
}
function connect(host){
 if(net||ui.key!=='net')return
 net=new Session(ui,host,{
  prepare:(cfg,session)=>prepare(false,cfg,session),begin,count,event,pause:changePause,
  vote,restart:()=>{setState('home');battle=null},
  closed:reason=>{
   if(battle?.end){vote();return}
   home();roomPanel(ui,reason)
  }
 })
 net.open()
}
function back(){
 if(net&&state==='home'||ui.key==='waiting'){home();roomPanel(ui);return}
 if(ui.key==='controls'&&controlsFrom!=='settings'){
  if(controlsFrom==='help')ui.help()
  else if(state==='paused')ui.pause(!!net,battle?.objective,battle?.mode===6)
  else ui.hide()
  return
 }
 if(ui.key==='graphics'||ui.key==='controls'){ui.settings(state==='home');return}
 if(state==='garage'&&ui.key){ui.hide();showCar();return}
 if(state==='end'||state==='garage'){home();return}
 if(state==='paused'){
  if(ui.key==='pause')pause(false)
  else ui.pause(!!net,battle?.objective,battle?.mode===6)
 }else if(state==='play')pause(true)
 else ui.hide()
}
async function copyCode(el){
 const input=$('invite');if(!input)return
 input.select()
 try{
  if(navigator.clipboard)await navigator.clipboard.writeText(input.value)
  else if(!document.execCommand('copy'))throw Error()
  el.textContent=t('کد کپی شد','Copied')
 }catch{el.textContent=t('کد را با Ctrl+C کپی کن','Press Ctrl+C to copy')}
}
function action(a,el){
 if(busy)return
 const k=el?.dataset.pref,n=Number(el?.dataset.val)
 switch(a){
  case 'controls':controlsFrom=ui.key;driving.open(ui);break
  case 'copyLink':net?.invite(false);break
  case 'shareLink':net?.invite(true);break
  case 'garage':prepare(true);break
  case 'profile':openProfile(ui,0,save);break
  case 'profileTab':openProfile(ui,n,save);break
  case 'server':server(ui,k,el.dataset.id,()=>{save();refresh()});break
  case 'rename':prefs.name=cleanName($('pilotName').value)||'RACER';save();refresh();ui.hide();break
  case 'tune':ui.tune();break
  case 'buy':purchase(ui.driver,prefs[ui.owner?'type2':'type']);showCar();ui.tune();break
  case 'mod':install(ui.driver,prefs[ui.owner?'type2':'type'],k,n);showCar();ui.tune();break
  case 'switchTeam':net?.switchTeam();break
  case 'launchRoom':net?.launch();break
  case 'chapter':ui.career(n);break
  case 'finishDrive':if(battle?.mode===6&&state==='paused'){battle.end='win';battle.winner=battle.p;result()}break
  case 'nextRound':if(cup&&cup.round<2){cup.round++;startCup()}break
  case 'newCup':startCup(true);break
  case 'team':prefs[k]=n;save();ui.choose('players');break
  case 'career':if(state==='end')home();ui.career();break
  case 'stage':startStage(n);break
  case 'continue':if(stage)startStage(stage.index+1);break
  case 'play':if(stage)startStage(stage.index);else if(prefs.mode===9)startCup();else if(prefs.players>1)roomPanel(ui);else prepare(false);break
  case 'home':home();break
  case 'close':back();break
  case 'help':ui.help();break
  case 'mode':case 'weather':case 'map':case 'players':ui.choose(a);break
  case 'night':prefs.night=n;save();refresh();ui.choose('weather');break
  case 'weapon':case 'armor':if(state!=='garage')ui.owner=0;ui.armory(a);break
  case 'gunner':ui.owner=n;ui.armory(ui.key);break
  case 'arm':prefs[ui.key+(ui.owner?'2':'')]=n;save();refresh();ui.armory(ui.key);break
  case 'selectCar':prefs[ui.owner?'type2':'type']=n;showCar();break
  case 'pick':{
   const kind=ui.key;prefs[kind]=n
   if(kind==='mode'&&n===7)prefs.map=13
   if(prefs.mode===6){
    if(kind==='mode'){prefs.map=13;prefs.players=0}
    else if(prefs.map!==13||prefs.players!==0)prefs.mode=2
   }
   if(prefs.mode===9&&prefs.players>1){if(kind==='mode')prefs.players=0;else prefs.mode=2}
   ui.hide();save();refresh()
   if(kind==='players'&&n>1)roomPanel(ui)
   break
  }
  case 'rematch':net?.vote();break
  case 'host':case 'join':connect(a==='host');break
  case 'copy':copyCode(el);break
  case 'owner':ui.owner=n;showCar();break
  case 'next':case 'prev':showCar(a==='next'?1:-1);break
  case 'settings':ui.settings(state==='home');break
  case 'graphics':ui.graphics();break
  case 'language':prefs.english^=1;refresh();save();break
  case 'mute':prefs.sound^=1;refresh();if(ui.key==='settings')ui.settings(state==='home');save();break
  case 'fullscreen':
   if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})
   else document.documentElement.requestFullscreen?.().catch(()=>{})
   break
  case 'set':prefs[k]=n;save();refresh();updateObjective();ui.settings(state==='home');break
  case 'toggleFx':prefs[k]^=1;save();refresh();ui.graphics();break
  case 'pause':pause(true);break
  case 'resume':pause(false);break
  case 'cam':prefs.cam^=1;world.camStyle=prefs.cam;world.post.reset();save();break
 }
}
const bindings=[
 {gas:'KeyW',rev:'KeyS',left:'KeyA',right:'KeyD',fire:'Space',rocket:'KeyF',mine:'KeyE',hand:'KeyQ',boost:'ShiftLeft',rear:'KeyR',reset:'KeyX',special:'KeyG',cycle:'KeyT'},
 {gas:'ArrowUp',rev:'ArrowDown',left:'ArrowLeft',right:'ArrowRight',fire:'Enter',rocket:'Slash',mine:'Period',hand:'Comma',boost:'ShiftRight',rear:'KeyL',reset:'Backspace',special:'Semicolon',cycle:'Quote'}
]
function touchKeys(){
 const sets=[]
 for(let i=0;i<(world.split?2:1);i++){
  const control=(name,kind)=>'<button data-ctrl="'+bindings[i][name]+'" class="'+name+'" aria-label="'+name+'">'+icon(kind)+'</button>'
  sets.push('<div class="hands"><div class="steer">'+control('left','left')+control('right','right')+'</div>'+
    control('hand','brake')+control('boost','bolt')+control('reset','restart')+control('gas','up')+control('rev','down')+
    control('special','special')+control('cycle','cycle')+control('rocket','rocket')+control('mine','mine')+control('fire','aim')+'</div>')
 }
 $('touch').innerHTML=sets.join('');icons($('touch'))
}
function navigation(){
 return [...document.querySelectorAll(ui.key?'#content button,#content input':state==='garage'?'#garage button':'#home button,#career,#profile,#quick button')].filter(a=>a.offsetWidth&&!a.disabled)
}
function moveFocus(d){
 document.body.classList.add('pad')
 if(busy)return
 if(state==='garage'&&!ui.key&&(d==='left'||d==='right')){showCar(d==='left'?-1:1);return}
 const items=navigation(),i=items.indexOf(document.activeElement)
 const k=d==='down'||(d===(ui.en?'right':'left'))?1:-1
 items[i<0?0:(i+k+items.length)%items.length]?.focus()
}
function padAction(cmd){
 if(busy)return
 if(cmd==='cam')action('cam')
 else if(cmd==='start'){
   if(state==='play')pause(true)
   else if(state==='paused')pause(false)
   else if(!ui.key)action(state==='garage'?'home':'play')
 }else if(cmd==='back')back()
 else if(cmd==='accept'){
   const all=navigation(),idx=Math.max(0,all.indexOf(document.activeElement))
   const b=all[idx];b?.click()
   if(['set','arm','night','gunner','selectCar','owner','toggleFx'].includes(b?.dataset.act))navigation()[idx]?.focus()
 }
}
const pads=[0,1].map(n=>new Controller(padAction,moveFocus,()=>{if(state==='play')pause(true)},n))
driving.install(pads,()=>!!ui.en)
document.addEventListener('click',e=>{
 if(busy)return
 if(e.target===$('shade'))return back()
 const el=e.target.closest('button[data-act]')
 if(!el)return
 audio.unlock();audio.play('click',.65);action(el.dataset.act,el)
})
const drive=new Set(bindings.flatMap(b=>Object.values(b)))
addEventListener('keydown',e=>{
 if(busy||e.metaKey||e.ctrlKey||e.altKey)return
 if(ui.key&&e.code==='Tab'){
   e.preventDefault()
   const items=[...navigation(),document.querySelector('.head [data-act=close]')]
   const i=items.indexOf(document.activeElement)
   items[i<0?0:(i+items.length+(e.shiftKey?-1:1))%items.length]?.focus()
   return
 }
 const k=e.code
 if(k==='Escape'){e.preventDefault();if(!e.repeat)back();return}
 if(e.target.tagName==='INPUT'){
  if(k==='Enter'&&e.target.id==='roomCode'){e.preventDefault();action('join')}
  return
 }
 if(state!=='play'&&k.startsWith('Arrow')){e.preventDefault();moveFocus(k.slice(5).toLowerCase());return}
 if(state==='play'&&(drive.has(k)||k==='Tab'))e.preventDefault()
 if(e.repeat)return
 if(e.isTrusted)audio.unlock()
 if(k==='KeyM'){action('mute');return}
 if(k==='KeyP'&&(state==='paused'||state==='play')){pause(state==='play');return}
 if(ui.key)return
 if(state==='play'){
   if(k==='KeyC')action('cam')
   if(drive.has(k)){keys.add(k);tap.add(k)}
 }else if(k==='Enter'&&document.activeElement===document.body){
   e.preventDefault();action(state==='garage'?'home':'play')
 }
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('pointerdown',e=>{
 if(busy)return
 document.body.classList.remove('pad')
 if(e.pointerType==='touch'&&!touch){touch=true;document.body.classList.add('touch')}
 if(e.isTrusted&&audio.ctx?.state==='suspended')audio.unlock()
 if(e.target===$('turntable')){drag=e.clientX;e.target.setPointerCapture(e.pointerId)}
 if(state!=='play')return
 const b=e.target.closest('[data-ctrl]')
 const k=b?.dataset.ctrl||(e.target===$('scene')&&e.pointerType==='mouse'?(e.button===2?'KeyF':'Space'):null)
 if(k){
  e.preventDefault();pointers.set(e.pointerId,k);tap.add(k)
  if(b){b.classList.add('down');b.setPointerCapture(e.pointerId)}
 }
})
addEventListener('pointermove',e=>{
 if(drag===null||state!=='garage')return
 world.rotate+=(e.clientX-drag)*.011;drag=e.clientX
})
for(const type of ['pointerup','pointercancel','lostpointercapture'])addEventListener(type,e=>{
 drag=null;pointers.delete(e.pointerId);e.target.closest?.('[data-ctrl]')?.classList.remove('down')
})
addEventListener('contextmenu',e=>{if(state==='play')e.preventDefault()})
function blur(){
 release()
 if(state==='play'&&!net)pause(true)
}
addEventListener('blur',blur)
document.addEventListener('visibilitychange',()=>{if(document.hidden){blur();if(net&&state==='play'&&!battle.end)pause(true)}})
addEventListener('pagehide',()=>{net?.close()})
addEventListener('resize',()=>{hud.resize();world?.resize()})
function input(i){
 const b=bindings[i],alias=!world.split
 const pad=world.split&&pads[1].index===-1?(i?pads[0].controls:{}):pads[i].controls
 const held=k=>keys.has(k)||tap.has(k)||[...pointers.values()].includes(k)
 const down=n=>held(b[n])||alias&&['left','right','gas','rev','boost'].includes(n)&&held(bindings[1][n])
 const gas=Number(down('gas'))-Number(down('rev')),steer=Number(down('left'))-Number(down('right'))
 return {special:pad.special||down('special'),cycle:pad.cycle||down('cycle'),gas:gas||pad.gas||0,steer:steer||pad.steer||(i===0?driving.tilt():0),boost:pad.boost||down('boost'),fire:pad.fire||down('fire'),rocket:pad.rocket||down('rocket'),mine:pad.mine||down('mine'),brake:pad.brake||down('hand'),rear:pad.rear||down('rear'),reset:pad.reset||down('reset')}
}
function adapt(elapsed){
 if(prefs.quality!==1||elapsed<=0)return
 lag+=Math.min(.08,elapsed);slow++
 if(slow>=40){
   if(lag>1.3&&world.scale>.64){world.scale=Math.max(.62,world.scale*.87);world.resize()}
   else if(lag<.79&&world.scale<1){world.scale=Math.min(1,world.scale+.08);world.resize()}
   lag=slow=0
 }
}
function tick(time){
 requestAnimationFrame(tick)
 if(busy||document.hidden)return
 for(const pad of pads)pad.read(state==='play')
 if(busy||state!=='play'&&state!=='garage')return
 const elapsed=Math.max(0,(time-prev)*.001),dt=Math.min(.125,elapsed)
 prev=time
 try{
  if(state==='garage'){world.render(dt);return}
  const ctrl=input(0),other=world.split?input(1):undefined
  const p=battle.players[Math.max(0,view)],guest=net&&!net.host
  if(!battle.end){
   if(guest){
     net.sync.advance(dt)
     net.update(dt,countdown,tap.size>0||ctrl.cycle!==net.lastCycle,ctrl);net.lastCycle=ctrl.cycle;tap.clear()
   }else{
     if(countdown>-1)count(Math.max(-1,countdown-Math.min(elapsed,.38)))
     if(countdown<=0){
      acc+=dt
      while(acc>=1/90&&!battle.end){
       battle.step(1/90,ctrl,other,net?.inputs(ctrl));if(stage)checkObjective(battle,stage);acc-=1/90;tap.clear();if(net)net.pending={}
      }
     }else{tap.clear();if(net)net.pending={}}
     net?.update(dt,countdown,!!battle.end)
   }
  }else if((finish+=dt)>1.3){result();return}
  world.render(dt,ctrl.rear,other?.rear)
  hud.pads=world.split&&pads[1].index===-1?[false,pads[0].index>=0]:pads.map(p=>p.index>=0)
  hud.draw(dt,battle,world,touch,[ctrl.rear,other?.rear])
  audio.update(dt,{battle,listener:p,type:p.type,kit:p.kit,weather:battle.weather,speed:p.speed,throttle:Math.abs(ctrl.gas),skid:clamp(Math.abs(p.slip)/12,0,1),boost:p.boost,hp:p.hp/p.max,playing:!battle.end})
  adapt(elapsed)
 }catch(e){trouble(e)}
}
refresh();document.getElementById('startup')?.remove();openInvite(ui,refresh);audio.pause(true);requestAnimationFrame(tick)
if(DEBUG_GAME)window.testGame={get w(){return world},get b(){return battle},get s(){return state},get net(){return net},get countdown(){return countdown},get busy(){return busy},prefs,ui,hud,action,event,tick,input,pads,driving}

