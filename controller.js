import { TiltSteering } from './tilt.js'

export const playStation=id=>/054c|dualsense|dualshock|playstation|wireless controller/i.test(id||'')
const bound=v=>Number.isFinite(v)?Math.max(-1,Math.min(1,v)):0
const clampAxis=(value,dz)=>Math.sign(value)*Math.max(0,Math.abs(value)-dz)/(1-dz)
const deadzones=[.08,.15,.24]
const storageKey='dustfire.controls.7'
const prefs={sensitivity:1,reverse:0,deadzone:1}
const by=id=>document.getElementById(id)
const text=(el,label)=>{if(el&&el.textContent!==label)el.textContent=label}
const wheel='<svg class="driveWheel" viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2.7" aria-hidden="true"><circle cx="16" cy="16" r="13"/><path d="M3 14c8-3 18-3 26 0M16 19v10M4 16l9 3 2 10m13-13-9 3-2 10"/><circle cx="16" cy="16" r="2" fill="currentColor"/></svg>'
const padIcon='<svg viewBox="0 0 36 28" width="36" height="28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M10 5h16c4 0 5 3 6 8l2 8q-1 6-5 3l-6-5H13l-6 5q-5 3-5-3l2-8q1-8 6-8Z"/><path d="M8 12h6m-3-3v6m12-2v.1m3-3v.1"/></svg>'
const meter='<div class="driveMeter" dir="ltr"><span></span></div>'
const rail=(el,value)=>{
 const n=String(Math.round(value*100))
 if(el&&el.dataset.position!==n){
  el.dataset.position=n
  el.style.setProperty('--tilt',n)
 }
}
function padsNow(){
 try{
  return Array.from(navigator.getGamepads?.()||[]).filter(p=>
   p&&p.connected!==false&&p.mapping!=='xr-standard'&&p.axes?.length>=1&&p.buttons?.length>=4)
 }catch{return []}
}

// Standard Xbox/PlayStation layout. Generic USB pads with digital triggers
// can use the same positions. Older Linux drivers expose LT and RT as axes.
export class Controller {
 constructor(button,move,disconnected,number=0){
  Object.assign(this,{number,button,move,disconnected})
  this.clear()
 }
 clear(){
  this.last=[]
  this.index=-1
  this.controls={}
  this.repeat=''
  this.id=''
  this.triggers=[0,0]
  this.taps={}
  this.axisTriggers=false
 }
 read(play){
  const t=performance.now()
  const pads=this.number===0?driving.poll(t):driving.installed?driving.devices:padsNow()
  const pad=pads[this.number]
  if(!pad){
   if(this.index!==-1){
    this.clear()
    if(play)this.disconnected()
   }
   return
  }
  const changed=this.index!==pad.index||this.id!==pad.id
  if(changed)this.clear()
  this.index=pad.index
  this.id=pad.id
  const axes=pad.axes,buttons=pad.buttons
  const value=i=>{
   const b=buttons[i]
   if(typeof b==='number')return Math.max(0,bound(b))
   return b?.value>0?bound(b.value):b?.pressed?1:0
  }
  const down=i=>!!buttons[i]?.pressed||value(i)>.52
  const x=bound(axes[0]),y=bound(axes[1])
  const standard=pad.mapping==='standard'
  if(!standard&&axes.length>=6&&buttons.length<16&&axes[2]<-.8&&axes[5]<-.8)this.axisTriggers=true
  const rawLX=!standard&&axes.length>=8?bound(axes[6]):0
  const rawLY=!standard&&axes.length>=8?bound(axes[7]):0
  const left=down(14)||rawLX<-.6,right=down(15)||rawLX>.6
  const up=down(12)||rawLY<-.6,lower=down(13)||rawLY>.6
  const d=Array.from({length:16},(_,i)=>down(i))
  // Hysteresis prevents accidental duplicate input near a menu threshold.
  d[12]=up||y<-(this.last[12]?.39:.65)
  d[13]=lower||y>(this.last[13]?.39:.65)
  d[14]=left||x<-(this.last[14]?.39:.65)
  d[15]=right||x>(this.last[15]?.39:.65)
  const edge=i=>d[i]&&!this.last[i]
  let lt=this.axisTriggers?(bound(axes[2])+1)*.5:value(6)
  let rt=this.axisTriggers?(bound(axes[5])+1)*.5:value(7)
  if(lt<.03)lt=0
  if(rt<.03)rt=0
  this.triggers=[lt,rt]
  const throttle=buttons.length<8&&axes.length>1?-clampAxis(y,.16):rt-lt
  const axis=clampAxis(x,deadzones[prefs.deadzone])
  // Brief taps must survive high-refresh rendering, 90 Hz physics and
  // a network send between two input snapshots.
  const held=(name,on)=>{
   if(play&&on)this.taps[name]=t+54
   return !!on||play&&t<this.taps[name]
  }
  this.controls={gas:bound(throttle),steer:left?1:right?-1:-axis,
   fire:held('fire',d[0]),rocket:held('rocket',d[2]),mine:held('mine',d[3]),
   boost:d[5],brake:d[1],rear:d[4],reset:held('reset',d[8]),
   special:held('special',up),cycle:held('cycle',lower)}
  if(edge(9))this.button('start')
  else if(play){
   if(edge(10)||edge(11))this.button('cam')
   this.repeat=''
  }else if(edge(1))this.button('back')
  else if(edge(0))this.button('accept')
  else {
   const dir=d[12]?'up':d[13]?'down':d[14]?'left':d[15]?'right':''
   if(dir&&(dir!==this.repeat||t>=this.again)){
    this.move(dir)
    this.again=t+(dir===this.repeat?150:410)
   }
   this.repeat=dir
  }
  this.last=d
 }
}

const messages={
 off:['گوشی را در حالت رانندگی بگیر و فرمان را روشن کن.','Hold your phone in driving position and turn on tilt.'],
 request:['اجازهٔ دسترسی به حسگر حرکت را بده.','Allow motion access in the browser prompt.'],
 centering:['گوشی را یک لحظه ثابت نگه دار.','Hold steady for a moment.'],
 ready:['گوشی را مثل فرمان بچرخان. برای تنظیم دوباره، «تراز» را بزن.','Turn the phone like a wheel. Tap Center to set a new neutral angle.'],
 stale:['دادهٔ حسگر قطع شد. گوشی را تکان بده یا از فلش‌ها استفاده کن.','No signal. Move the phone or steer with the arrows.'],
 missing:['حسگر پاسخ نداد. مجوز حرکت را بررسی کن یا با فلش‌ها بران.','No sensor data. Check motion access or use the arrows.'],
 denied:['مجوز حرکت داده نشد. در تنظیمات مرورگر اجازه بده یا با فلش‌ها بران.','Motion access denied. Allow it in your browser or use the arrows.'],
 unsupported:['حسگر حرکت در این مرورگر در دسترس نیست. از فلش‌ها استفاده کن.','Motion sensors unavailable. Use the arrows to steer.'],
 insecure:['برای حسگر حرکت بازی را با HTTPS باز کن. فلش‌ها فعال‌اند.','Open the game over HTTPS to use motion sensors. The arrows still work.']
}
const sensor=new TiltSteering(state=>{
 if(driving.installed){
  driving.draw()
  if(document.body.dataset.state==='play'&&state!=='off'&&state!=='request')
   driving.notify(state==='ready'?driving.t('فرمان تراز شد','Tilt centered'):driving.t(...messages[state]))
 }
})
export const driving={
 installed:false,devices:[],en:()=>false,tilt:()=>sensor.steer,
 t(fa,en){return this.en()?en:fa},
 install(pads,english){
  if(this.installed)return
  this.installed=true
  this.en=english
  this.players=pads
  try{
   const saved=JSON.parse(localStorage.getItem(storageKey)||'{}')
   for(const name in prefs){
    if(Number.isInteger(saved[name])&&saved[name]>=0&&saved[name]<=(name==='reverse'?1:2))prefs[name]=saved[name]
   }
  }catch{}
  this.configure()
  this.toast=document.createElement('div')
  this.toast.id='driveNotice';this.toast.role='status';this.toast.hidden=true
  document.body.appendChild(this.toast)
  const touch=by('touch')
  if(touch)new MutationObserver(()=>this.attachTouch()).observe(touch,{childList:true})
  this.attachTouch()
 },
 configure(){
  sensor.sensitivity=prefs.sensitivity
  sensor.reverse=!!prefs.reverse
 },
 notify(label){
  clearTimeout(this.timer)
  this.toast.textContent=label
  this.toast.hidden=false
  this.timer=setTimeout(()=>{this.toast.hidden=true},2900)
 },
 poll(t){
  const devices=padsNow()
  const before=this.devices
  this.devices=devices
  if(!this.installed)return devices
  if(devices.length!==before.length||devices.some((d,i)=>d.index!==before[i]?.index||d.id!==before[i]?.id)){
   this.notify(devices.length<before.length?this.t('ارتباط دسته قطع شد','Gamepad disconnected'):
    this.t('دسته وصل شد  •  Start برای توقف','Gamepad connected  •  Start to pause'))
   this.draw()
  }
  if(sensor.active)sensor.update(t)
  if(this.touch?.isConnected&&sensor.active)rail(this.touch,sensor.steer)
  if(this.ui?.key==='controls'&&this.panel?.isConnected&&(!this.paintAt||t>=this.paintAt)){
   this.paintAt=t+40
   this.meters()
  }
  return devices
 },
 attachTouch(){
  const controls=document.querySelector('#touch .hands')
  if(!controls||controls.querySelector('#tiltCommand'))return
  const b=document.createElement('button')
  b.id='tiltCommand'
  b.type='button'
  b.innerHTML=wheel+'<span></span>'+meter
  b.addEventListener('click',()=>sensor.active?sensor.center():sensor.start())
  controls.appendChild(b)
  this.touch=b
  this.draw()
 },
 draw(){
  const active=sensor.active,working=sensor.state==='centering'
  const t=this.t.bind(this)
  if(this.touch){
   const b=this.touch
   text(b.querySelector('span'),working?t('ثابت','Hold'):active?t('تراز','Center'):t('فرمان','Tilt'))
   b.setAttribute('aria-label',active?t('تراز کردن فرمان','Recenter tilt steering'):t('فعال کردن فرمان حرکتی','Enable tilt steering'))
   b.dataset.active=active?'yes':'no'
   b.disabled=sensor.state==='request'
   rail(b,sensor.steer)
  }
  const panel=this.panel
  if(!panel?.isConnected||this.ui.key!=='controls')return
  text(by('motionHint'),t(...messages[sensor.state]))
  by('motionHint').dataset.error=String(!active&&!['off','request'].includes(sensor.state))
  by('tiltCenter').disabled=!active||working
  text(by('tiltToggle'),active?t('خاموش کردن','Turn off'):t('روشن کردن','Enable tilt'))
  by('tiltToggle').setAttribute('aria-pressed',String(active))
  by('tiltToggle').disabled=sensor.state==='request'
  for(const b of panel.querySelectorAll('[data-tune]')){
   b.setAttribute('aria-pressed',String(prefs[b.dataset.tune]===+b.dataset.n))
  }
  const connected=this.devices.length>0,ps=playStation(this.devices[0]?.id)
  const padTitle=connected?(ps?'PlayStation':'Gamepad')+' × '+Math.min(2,this.devices.length):t('بدون اتصال','Offline')
  text(by('padTitle'),padTitle)
  by('padTitle').dataset.live=String(connected)
  text(by('padHint'),connected?t('با یک دسته در بازی دونفرهٔ محلی، بازیکن دوم را کنترل می‌کنی.','A single pad controls P2 in split screen.'):
   typeof navigator.getGamepads==='function'?t('دسته را وصل کن و یکی از دکمه‌هایش را فشار بده.','Connect a controller and press a button to wake it.'):
   t('دسته در دسترس نیست. از مرورگری با پشتیبانی دسته روی HTTPS استفاده کن.','Gamepad access unavailable. Try a supported browser over HTTPS.'))
  for(const b of panel.querySelectorAll('[data-xbox]'))text(b,ps?b.dataset.sony:b.dataset.xbox)
  this.meters()
 },
 meters(){
  rail(by('motionGauge'),sensor.steer)
  const controller=this.players.find(p=>p.index>=0&&(p.controls.steer||p.triggers.some(Boolean)))||this.players[0]
  rail(by('padGauge'),controller?.controls.steer||0)
  for(let i=0;i<2;i++){
   const trigger=by(i?'driveRT':'driveLT')
   if(trigger)trigger.style.setProperty('--pressure',String(controller?.triggers[i]||0))
  }
 },
 open(ui){
  this.ui=ui
  const t=this.t.bind(this)
  const choice=(key,values)=>'<div class="driveChoice">'+values.map((v,n)=>'<button data-tune="'+key+'" data-n="'+n+'">'+v+'</button>').join('')+'</div>'
  const labels=[
   ['RT / LT','R2 / L2','گاز و ترمز','Gas / brake'],
   ['A','×','مسلسل','Fire'],
   ['X','□','موشک','Missile'],
   ['Y','△','مین','Mine'],
   ['B','○','ترمز دستی','Handbrake'],
   ['RB','R1','نیترو','Boost'],
   ['LB','L1','دید عقب','Rear view'],
   ['↑ / ↓','↑ / ↓','ویژه و تعویض','Special / swap'],
   ['LS / RS','L3 / R3','دوربین','Camera'],
   ['View','Share','بازگشت به مسیر','Recover'],
   ['Start','Options','توقف','Pause']
  ]
  const key=(a,b)=>'<kbd dir="ltr" data-xbox="'+a+'" data-sony="'+b+'">'+a+'</kbd>'
  ui.dialog('controls',t('کنترل و فرمان','Driving controls'),
   '<div id="drivePanel"><section><header>'+wheel+'<b>'+t('فرمان حرکتی','Tilt steering')+'</b></header>'+
   '<div class="driveGauges" id="motionGauge">'+wheel+meter+'</div>'+
   '<div class="drivePower"><button id="tiltToggle"></button><button id="tiltCenter">'+t('تراز','Center')+'</button></div>'+
   '<p role="status" id="motionHint"></p>'+
   '<strong>'+t('حساسیت چرخش','Tilt sensitivity')+'</strong>'+
   choice('sensitivity',t(['کم','متوسط','زیاد'],['Low','Medium','High']))+
   '<strong>'+t('جهت چرخش','Steering direction')+'</strong>'+choice('reverse',t(['عادی','وارونه'],['Normal','Inverted']))+
   '<p>'+t('در حالت افقی یا عمودی گوشی را بچرخان. برای گاز و شلیک از دکمه‌های لمسی استفاده کن. فلش‌ها همیشه اولویت دارند.','Use either landscape orientation or portrait. Touch the pedals and weapons as usual. The arrows override tilt.')+'</p></section>'+
   '<section><header>'+padIcon+'<b>'+t('دستهٔ بازی','Gamepad')+'</b><small id="padTitle" dir="auto"></small></header>'+
   '<div id="padGauge" dir="ltr"><div id="driveLT">'+key('LT','L2')+'</div>'+meter+'<div id="driveRT">'+key('RT','R2')+'</div></div>'+
   '<strong>'+t('ناحیهٔ بی‌اثر آنالوگ چپ','Left stick deadzone')+'</strong>'+
   choice('deadzone',t(['۸٪','۱۵٪','۲۴٪'],['8%','15%','24%']))+
   '<p id="padHint"></p><div class="driveMap">'+labels.map(([x,ps,fa,en])=>'<div>'+key(x,ps)+t(fa,en)+'</div>').join('')+'</div></section></div>'+
   '<button class="slab go" data-act="close"><span><i data-icon="check"></i>'+t('تأیید','Done')+'</span></button>',true)
  this.panel=by('drivePanel')
  by('tiltToggle').onclick=()=>sensor.active?sensor.stop():sensor.start()
  by('tiltCenter').onclick=()=>sensor.center()
  this.panel.addEventListener('click',e=>{
   const b=e.target.closest('[data-tune]')
   if(!b)return
   prefs[b.dataset.tune]=+b.dataset.n
   this.configure()
   try{localStorage.setItem(storageKey,JSON.stringify(prefs))}catch{}
   this.draw()
  })
  this.draw()
 }
}
