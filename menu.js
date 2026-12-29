import {readRecord,rank,stages,objective} from './career.js'
import {icons} from './icons.js'
import {cars,specialCooldown,specFor} from './battle.js'
import {routeFor} from './routes.js'
import {showCar,armory,tune} from './workshop.js'
import {weapons,armors,callSigns} from './hud.js'
import {cleanName} from './career.js'
const modeIcons=['aim','waves','flag','route','two','armor','map','beacon','flag','trophy']
const atlas=i=>i>=12?'coast ':i>=9?'summit ':i>=6?'frontier ':i>=3?'expansion ':''
import {fa,clock} from './hud.js'
const $=id=>document.getElementById(id)
const icon=k=>'<i data-icon="'+k+'"></i>'
const btn=(a,ic,t,primary=false)=>'<button data-act="'+a+'" class="slab '+(primary?'go':'')+'"><span>'+icon(ic)+t+'</span></button>'
function diagram(id,mode){
 const path=routeFor(id)
 const bounds=(key)=>path.points.map(p=>p[key])
 const xs=bounds('x'),zs=bounds('z')
 const box=mode===2?[Math.min(...xs)-24,Math.min(...zs)-24,Math.max(...xs)-Math.min(...xs)+48,Math.max(...zs)-Math.min(...zs)+48].join(' '):'-98 -212 403 392'
 const points=path.points.filter((p,i)=>!(i%3)).map(p=>p.x.toFixed(1)+','+p.z.toFixed(1)).join(' ')
 return '<svg viewBox="'+box+'" aria-hidden="true"><g fill="none" stroke="#fff" stroke-width="9" stroke-linejoin="round">'+(mode===2?'<polygon points="'+points+'"/><circle cx="0" cy="0" r="13" stroke-width="5" fill="#ff5026"/>':'<circle cx="103" cy="-12" r="150"/><circle cx="103" cy="-12" r="92"/><path d="M-47 -12H253M103 -162V138"/>')+'</g></svg>'
}
export class Menu {
 constructor(prefs){
  this.driver=readRecord();this.p=prefs;this.key='';this.owner=0;this.refresh()
 }
 get en(){return !!this.p.english}
 tr(fa,en){return this.en?en:fa}
 num(n){return this.en?String(n):fa(n)}
 car(n){return this.en?cars[n].en:cars[n].name}
 get labels(){
   const t=(a,b)=>this.tr(a,b)
   return {
    mode:t(['نبرد آزاد','بقا','رالی مسلحانه','بتل رویال','نبرد تیمی','نبرد غول','گردش آزاد','فرار از پلیس','تصاحب پرچم','جام رالی'],['Free-for-all','Survival','Combat rally','Battle royale','Team deathmatch','Boss fight','Free roam','Police escape','Capture the flag','Rally cup']),
    map:t(['بندر بلک‌واتر','گذرگاه خاکستر','گردنهٔ سفید','بندر نئون','ساحل اقیانوس','پایگاه آهنین','کارخانهٔ فولاد','جنگل سرخ','دشت خورشیدی','گردنهٔ اوزاکا','دریاچهٔ یخ','تلماسه','جزیرهٔ گمشده','کلان‌شهر','آتشفشان'],['Blackwater Port','Cinder Pass','White Ridge','Neon Harbor','Pacific Run','Ironfield','Foundry','Redwood','Solar Flats','Osaka Pass','Glacier Lake','Sahara Dunes','Lost Island','Metro','Volcano']),
    weather:t(['صاف','بارانی','مه‌آلود','برفی'],['Clear','Rain','Fog','Snow']),
    players:t(['تک‌نفره','دونفرهٔ محلی','سرور مشترک','آنلاین مستقیم'],['Single player','Split screen','Shared server','Direct online']),
    weapon:weapons.map(w=>w.name[this.en?0:1]),
    night:t(['روز','شب','چرخه'],['Day','Night','Cycle']),
    armor:armors.map(w=>w.name[this.en?0:1]),
    names:t({armor:'زره',mode:'حالت بازی',map:'نقشه',weather:'زمان و هوا',players:'بازیکنان',garage:'گاراژ',weapon:'سلاح ویژه'},{armor:'Armor',mode:'Game mode',map:'Map',weather:'Time & weather',players:'Players',garage:'Garage',weapon:'Special'})
   }
 }
 refresh(){
   const p=this.p,t=(a,b)=>this.tr(a,b),l=this.labels
   document.documentElement.lang=this.en?'en':'fa'
   document.documentElement.dir=this.en?'ltr':'rtl'
   document.title='DUSTFIRE 7 | '+l.mode[p.mode]
   const cfg=[['mode',modeIcons[p.mode]],['players',p.players===0?'one':'two'],['map','map'],['weather',p.night===2?'horizon':p.night?'moon':['sun','rain','fog','snow'][p.weather]],['garage',cars[p.type].bike?'bike':'car'],['weapon','arms'],['armor','armor']]
   $('choices').classList.toggle('duo',p.players===1)
   $('choices').innerHTML=cfg.map(([key,i])=>'<button class="settingLine" data-act="'+key+'">'+icon(i)+'<span>'+l.names[key]+'</span><b>'+(key==='garage'?this.car(p.type)+(p.players===1?' / '+this.car(p.type2):''):key==='weather'?l.night[p.night]+' · '+l.weather[p.weather]:['weapon','armor'].includes(key)&&p.players===1?l[key][p[key]]+' / '+l[key][p[key+'2']]:l[key][p[key]])+'</b>'+icon('left')+'</button>').join('')
   $('career').innerHTML=this.driverBadge(true)
   $('profile').innerHTML=icon('one')+'<b>'+cleanName(p.name)+'</b>'+icon('money')+'<bdi dir="ltr">'+this.num(this.driver.credits)+' CR</bdi>'
   $('playlabel').textContent=p.players>1?t('اتصال به بازی','Multiplayer'):p.mode===7?t('شروع فرار','Start pursuit'):p.mode===6?t('شروع گردش','Start drive'):p.mode===9?t('شروع جام','Start cup'):p.mode===2?t('شروع مسابقه','Start race'):t('شروع نبرد','Start battle')
   const quick=(a,i,n)=>'<button class="icon" data-act="'+a+'" title="'+n+'" aria-label="'+n+'">'+icon(i)+'</button>'
   $('quick').innerHTML='<button data-act="language" class="lang" title="English / فارسی">'+icon('globe')+t('EN','فارسی')+'</button>'+quick('settings','gear',t('تنظیمات','Settings'))+quick('controls','wheel',t('کنترل و فرمان','Driving controls'))+quick('help','pad',t('راهنما','How to play'))+quick('mute',p.sound?'sound':'mute',t('صدا','Sound'))+quick('fullscreen','full',t('تمام‌صفحه','Fullscreen'))
   $('waitText').textContent=t('در حال آماده‌سازی','Preparing event')
   for(const [a,f,e] of [['pause','توقف','Pause'],['cam','تغییر دوربین','Camera'],['close','بستن','Close'],['next','وسیلهٔ بعدی','Next vehicle'],['prev','وسیلهٔ قبلی','Previous vehicle']]){
      document.querySelector('[data-act="'+a+'"]')?.setAttribute('aria-label',t(f,e))
   }
   icons()
 }
 dialog(key,title,html,wide=false){
   this.key=key
   $('modalTitle').textContent=title
   $('shade').hidden=false
   $('content').innerHTML=html;icons($('content'))
   const panel=$('shade').firstElementChild
   panel.classList.toggle('wide',wide);panel.scrollTop=0;panel.dataset.dialog=key
   document.activeElement?.blur()
 }
 hide(){this.key='';$('shade').hidden=true}
 choose(key){
   const t=(a,b)=>this.tr(a,b),l=this.labels,p=this.p
   if(key==='map'){
     const venues=t(['اسکله‌های صنعتی','درهٔ سنگی','جنگل کوهستانی','خیابان‌های شهری','بزرگراه ساحلی','فرودگاه نظامی','کوره‌های ذوب','جادهٔ جنگلی','نمکزار','جادهٔ شکوفه‌ها','یخچال طبیعی','کویر شنی','ویرانه‌های استوایی','بزرگراه شهری','رود گدازه'],['Industrial docks','Desert canyon','Alpine forest','Urban expressway','Coastal highway','Abandoned airbase','Steel mill','Forest road','Salt flats','Cherry road','Ice field','Sand desert','Tropical ruins','Urban highway','Lava river'])
     const content=l.map.map((n,i)=>{
       const km=(routeFor(i).length/1000).toFixed(2)
       const best=this.driver.laps[i]
       const length=[2,9].includes(p.mode)&&best?t('رکورد ','PB ')+this.num(clock(best/1000)+'.'+String(best%1000).padStart(3,'0').slice(0,2)+' · '+km)+t(' کیلومتر',' KM'):[2,9].includes(p.mode)?t(this.num(km)+' کیلومتر  ·  ۳ دور',km+' KM   /   3 LAPS'):l.mode[p.mode]
       return '<button class="venue '+atlas(i)+(i===p.map?'selected':'')+'" style="--position:'+(i%3)*50+'%" data-act="pick" data-val="'+i+'"><span><small>'+venues[i]+'</small><b>'+n+'</b><em>'+length+'</em></span>'+diagram(i,p.mode===9?2:p.mode)+(i===p.map?'<div class="tick">'+icon('check')+'</div>':'')+'</button>'
     }).join('')
     this.dialog(key,t('انتخاب نقشه','Select map'),'<div class="venues">'+content+'</div>',true);return
   }
   const desc={
     mode:t(['آخرین بازمانده باش.','با هر موج دشمنان بیشتری می‌رسند.','سه دور، هشت راننده و سلاح آزاد.','محدودهٔ امن مدام کوچک‌تر می‌شود.','با تیم خود به ۱۵ انهدام برس.','جنگ‌سالار را در سه دقیقه نابود کن.','کلان‌شهر را آزادانه بگرد. تک‌نفره','۱۵۰۰ امتیاز بگیر و از دید پلیس خارج شو.','سه بار پرچم حریف را به پایگاه برگردان.','سه مسابقه با امتیاز تجمعی. محلی'],['Be the last driver standing.','Defend against waves of rivals.','Three laps, eight armed drivers.','Stay inside the shrinking zone.','Reach 15 kills with your team.','Defeat the Warlord in three minutes.','Explore Metro at your own pace. Solo.','Earn 1,500 bounty, then lose the police.','Bring three flags back to base.','Score points across three races. Local.']),
     players:t(['رقابت با رانندگان کامپیوتری','یک دستگاه، دو تصویر مستقل','۲ تا ۸ نفر روی یک سرور مشترک','۲ تا ۸ نفر با کد اتاق اینترنتی'],['Compete against computer drivers.','Two players on one device.','2–8 players on one server.','2–8 drivers with an internet room code.']),
     weather:t(['دید عالی و چسبندگی کامل','آسفالت خیس و لغزنده','دید محدود و هوای مه‌آلود','برف و کاهش چسبندگی لاستیک‌ها'],['Clear skies and full grip.','Rain and slippery asphalt.','Reduced visibility in thick mist.','Falling snow and reduced traction.'])
   }
   const glyph={mode:modeIcons,players:['one','two','pad','globe'],weather:['sun','rain','fog','snow']}
   const content=l[key].map((n,i)=>key==='players'&&i===2&&window.DUSTFIRE_STATIC?'':'<button class="selectItem '+(i===p[key]?'selected':'')+'" data-act="pick" data-val="'+i+'">'+icon(glyph[key][i])+'<div><strong>'+n+'</strong><small>'+desc[key][i]+'</small></div>'+icon('check')+'</button>').join('')
   const times=key==='weather'?'<div class="choice daypick">'+l.night.map((n,i)=>'<button data-act="night" data-val="'+i+'" aria-pressed="'+(p.night===i)+'" class="'+(p.night===i?'on':'')+'">'+icon(['sun','moon','horizon'][i])+n+'</button>').join('')+'</div>':''
   const teams=key==='players'&&[4,8].includes(p.mode)?['team','team2'].map((team,i)=>'<div class="teamPick">'+t('تیم بازیکن '+this.num(i+1),'Team P'+(i+1))+'<div class="choice">'+t(['آبی','قرمز'],['Blue','Red']).map((v,j)=>'<button data-act="team" data-pref="'+team+'" data-val="'+j+'" class="'+(p[team]===j?'on':'')+'">'+v+'</button>').join('')+'</div></div>').join(''):''
   this.dialog(key,l.names[key],teams+times+(times&&p.night===2?'<p class="tip">'+t('در ۱۳۵ ثانیه از طلوع به روز، غروب و شب می‌رسی.','A full sunrise, daylight, sunset and night cycle takes 135 seconds.')+'</p>':'')+'<div class="selection">'+content+'</div>'+(times?btn('close','check',t('تأیید','Done'),true):''),key==='mode')
 }
 showCar(){showCar(this)}
 armory(key){armory(this,key)}
 tune(){tune(this)}
 driverBadge(compact=false){
  const t=(a,b)=>this.tr(a,b),d=this.driver,r=rank(d.xp),n=this.num.bind(this)
  const title=t(['تازه‌کار','راننده','پیشتاز','حرفه‌ای','قهرمان','اسطوره'],['Rookie','Driver','Contender','Pro','Champion','Legend'])[Math.min(5,Math.floor(r.level/17))]
  const xp=r.max?'MAX':n(r.current)+' / '+n(r.span)+' XP'
  const label=t('سطح '+n(r.level),'Level '+r.level)+'  ·  '+title
  const head=compact?t('مسیر قهرمانی','Career'):label
  return '<div class="driver">'+icon('trophy')+'<div><div class="ranktop"><b>'+head+'</b>'+(compact?icon('left'):'<small dir="ltr">'+n(d.xp)+' XP</small>')+'</div><div class="rankline"><span>'+(compact?label:t('پیشرفت سطح','Level progress'))+'</span><bdi dir="ltr">'+xp+'</bdi></div><div class="rankbar"><i style="width:'+r.progress+'%"></i></div></div></div>'
 }
 career(page=Math.min(5,Math.floor(this.driver.cleared/5))){
  const l=this.labels,d=this.driver,t=this.tr.bind(this),n=this.num.bind(this)
  this.chapter=page
  const story=t([
   'پیام رمزی از بندر رسیده. در جنگل خودت را به گروه برسان و مسیر انتقال محموله را پیدا کن.',
   'محموله در کوره‌های فولاد گم شده. رد کاروان را تا گردنهٔ شکوفه‌ها بگیر.',
   'جنگ‌سالار شبکهٔ گشت را در اختیار گرفته. از کمین صحرا بگذر و به آتشفشان برس.',
   'شهر هنوز محاصره است. با تصرف پرچم بندر راه ورود گروه را باز کن.',
   'گشت‌ها تو را شناسایی کرده‌اند. از شهر خارج شو و گروه را در پایگاه آهنین جمع کن.',
   'آخرین کاروان از شهر عبور می‌کند. در دهانهٔ آتشفشان به حکومت جنگ‌سالار پایان بده.'
  ],[
   'A coded message arrives from the port. Reach the crew at Redwood and trace the missing convoy.',
   'The shipment vanished in the steelworks. Track the convoy to the mountain pass.',
   'The Warlord controls the patrols. Evade the desert ambush and reach the volcano.',
   'The city is sealed. Capture the port flag to open a route for the crew.',
   'The patrols have spotted you. Break out of Metro and regroup at Ironfield.',
   'The final convoy is rolling. End the Warlord’s reign at the crater.'
  ])
  const chapters='<div class="choice chapter">'+story.map((_,i)=>'<button data-act="chapter" data-val="'+i+'" class="'+(page===i?'on':'')+'">'+t('فصل ','Act ')+n(i+1)+'</button>').join('')+'</div>'
  const tiles=stages.slice(page*5,page*5+5).map(s=>{
    const i=s.index,done=i<d.cleared,locked=i>d.cleared
    const ic=locked?'lock':done?'check':'play'
    const map=s.map
    return '<button class="venue mission '+atlas(map)+(done?'complete':locked?'':'selected')+'" data-act="stage" data-val="'+i+'" style="--position:'+(map%3)*50+'%" '+(locked?'disabled':'')+'><span><small>'+n(String(i+1).padStart(2,'0'))+'  /  '+l.mode[s.mode]+'  ·  '+l.night[s.night]+'  ·  '+l.weather[s.weather]+'</small><b>'+l.map[map]+'</b><em>'+objective(s,this.en)+'</em></span><div class="tick">'+icon(ic)+'</div></button>'
  }).join('')
  const stats=[['cleared','مرحله','Cleared'],['events','بازی','Events'],['wins','پیروزی','Wins'],['kills','انهدام','Kills']].map(([k,a,b])=>'<div><strong>'+n(d[k])+'</strong><span>'+t(a,b)+'</span></div>').join('')
  const copy=t('هدف هر مرحله را کامل کن تا مرحلهٔ بعد باز شود.','Complete each objective to unlock the next stage.')
  this.dialog('career',t('مسیر قهرمانی  ·  تک‌نفره','Career  /  Solo'),'<div class="record">'+this.driverBadge()+'<div class="counts">'+stats+'</div></div>'+chapters+'<p class="brief">'+story[page]+'</p><div class="venues">'+tiles+'<div class="chapterScore">'+icon('trophy')+'<bdi dir="ltr">'+n(d.cleared)+' / '+n(stages.length)+'</bdi><p>'+copy+'</p></div></div>',true)
 }
 help(){
  const t=(a,b)=>this.tr(a,b)
  const controls=[
   [t('رانندگی','Drive'),'W A S D','↑ ← ↓ →'],[t('مسلسل','Machine gun'),'SPACE','ENTER'],[t('موشک','Missile'),'F','/'],[t('مین','Mine'),'E','.'],[t('شلیک ویژه','Special'),'G',';'],[t('تعویض سلاح ویژه','Switch special'),'T','&#39;'],[t('نیترو','Nitro'),'SHIFT L','SHIFT R'],[t('ترمز دستی','Handbrake'),'Q',','],[t('بازگشت به مسیر','Recover'),'X','BACKSPACE'],[t('دید عقب','Rear view'),'R','L'],[t('تغییر دوربین','Camera'),'C','C'],[t('توقف','Pause'),'ESC','ESC']]
  this.dialog('help',t('راهنمای بازی','How to play'),
  '<div class="chaseTips"><b>'+icon('beacon')+t('فرار از پلیس','Police escape')+'</b><p>'+t('با سرعت، دریفت و از کار انداختن گشت‌ها ۱۵۰۰ امتیاز بگیر. پشت ساختمان‌ها بپیچ تا پلیس تو را گم کند. هشت ثانیه دور از دید بمان یا در مخفیگاه سریع‌تر فرار کن. از میخ‌های جاده دوری کن. اگر پلیس محاصره‌ات کرد، پیش از پر شدن نوار دستگیری حرکت کن.','Earn 1,500 bounty from speed, drifts and disabling patrols. Break line of sight around buildings and stay unseen for eight seconds. Hideouts speed up your escape. Avoid spike strips and keep moving when surrounded to prevent arrest.')+'</p></div>'+
  btn('controls','wheel',t('فرمان گوشی و دستهٔ بازی','Tilt steering & gamepad'))+
  '<p>'+t('کادر نارنجی یعنی موشک روی هدف قفل شده است. از روی نشان‌های جاده بگذر تا مهمات، زره، سپر یا شتاب بگیری. اگر در رالی نابود شوی، دوباره به مسیر برمی‌گردی.','An orange bracket marks a missile lock. Drive through supplies and boost strips. If your car is destroyed in a rally, you return to the track after a short delay.')+'</p>'+
  '<table class="shortcuts"><tr><th>'+t('عملکرد','Action')+'</th><th>'+t('بازیکن ۱','Player 1')+'</th><th>'+t('بازیکن ۲ محلی','Local P2')+'</th></tr>'+controls.map(([n,k,j])=>'<tr><td>'+n+'</td><td><kbd>'+k+'</kbd></td><td><kbd>'+j+'</kbd></td></tr>').join('')+'</table>'+
  '<p class="tip">'+t('در بازی شبکه‌ای هر دو نفر از کلیدهای بازیکن ۱ روی دستگاه خود استفاده می‌کنند. در حالت تک‌نفره، کلیدهای جهت‌دار هم فعال‌اند. کلیک چپ مسلسل و کلیک راست موشک است.','Both network players use the Player 1 controls on their own devices. Arrow keys also work in solo mode. Left click fires the gun, right click launches missiles.')+'</p>'+
  '<p>'+t('دستهٔ استاندارد هم پشتیبانی می‌شود. گاز و ترمز با R2 و L2، مسلسل با ضربدر، موشک با مربع، مین با مثلث، ترمز دستی با دایره و نیترو با R1. دکمهٔ بالای جهت‌نما برای شلیک ویژه و پایین آن برای تعویض سلاح است. در حالت دونفرهٔ محلی اگر یک دسته وصل باشد برای بازیکن دوم است.','Gamepad controls use R2/L2 to drive, Cross for the gun, Square for missiles, Triangle for mines, Circle for the handbrake and R1 for nitro. Use D-pad up to fire a special and down to switch. In split screen, a single connected gamepad controls Player 2.')+'</p>'+btn('close','back',t('بازگشت','Back'),true),true)
 }
 settings(home){
   const p=this.p,t=(a,b)=>this.tr(a,b)
   const row=(k,title,opts)=>'<div class="setting">'+title+'</div><div class="choice">'+opts.map((v,i)=>'<button data-act="set" data-pref="'+k+'" data-val="'+i+'" class="'+(p[k]===i?'on':'')+'">'+v+'</button>').join('')+'</div>'
   const on=t(['خاموش','روشن'],['Off','On'])
   this.dialog('settings',t('تنظیمات','Settings'),
   '<button class="moreFx" data-act="controls">'+icon('wheel')+t('کنترل و فرمان','Driving controls')+icon('left')+'</button>'+
   row('english',t('زبان','Language'),['فارسی','English'])+
   (home?row('level',t('سختی رقبا','Difficulty'),t(['آسان','معمولی','سخت'],['Easy','Normal','Hard'])):'')+
   row('quality',t('کیفیت تصویر','Graphics'),t(['سبک','خودکار','بالا'],['Low','Auto','High']))+
   '<button class="moreFx" data-act="graphics">'+icon('gear')+t('جلوه‌های گرافیکی','Visual effects')+icon('left')+'</button>'+
   row('sound',t('صدا','Audio'),on)+row('music',t('موسیقی','Music'),on)+btn('close','back',t('بازگشت','Back'),true))
 }
 graphics(){
   const t=(a,b)=>this.tr(a,b)
   const list=[['reflect','بازتاب روی آسفالت','Road reflections'],['ao','سایهٔ تماس و فرورفتگی‌ها','Ambient occlusion'],['shafts','نور حجمی','Volumetric light'],['motion','محوشدگی حرکت','Motion blur'],['grade','رنگ‌بندی سینمایی','Color grade']]
   const rows=list.map(([k,a,b])=>'<div class="graphic"><span>'+t(a,b)+'</span><button aria-pressed="'+!!this.p[k]+'" data-act="toggleFx" data-pref="'+k+'" class="toggleFx">'+(this.p[k]?t('روشن','On'):t('خاموش','Off'))+'<i></i></button></div>').join('')
   const note=t('برای همهٔ جلوه‌ها، کیفیت تصویر را روی «بالا» بگذار. اگر بازی کند شد، گزینهٔ «خودکار» را امتحان کن.','Select High to see every effect. If the game slows down, switch to Auto.')
   this.dialog('graphics',t('جلوه‌های گرافیکی','Visual effects'),rows+'<p class="tip">'+note+'</p>'+btn('settings','back',t('بازگشت','Back'),true))
 }
 pause(network,goal,roam=false){
   const t=this.tr.bind(this)
   this.dialog('pause',t('توقف بازی','Paused'),(goal?'<p class="tip">'+goal+'</p>':'')+btn('resume','play',t('ادامه','Resume'),true)+(roam?btn('finishDrive','flag',t('پایان گردش و ثبت امتیاز','End drive & score')):'')+(network?'':btn('play','restart',t('شروع دوباره','Restart')))+btn('help','pad',t('راهنمای بازی','Controls'))+btn('settings','gear',t('تنظیمات','Settings'))+btn('home','home',network?t('خروج از اتاق','Leave room'):t('منوی اصلی','Main menu')))
 }
 results(b,view,online,prizes,cup,standing){
   const t=this.tr.bind(this),n=this.num.bind(this),p=b.players[Math.max(0,view)],win=b.winner
   const name=u=>u?.human?(view>=0?cleanName(u.name):'')||t('بازیکن '+n(u.i+1),'Player '+(u.i+1)):u?.boss?t('جنگ‌سالار','Warlord'):callSigns[u.i%callSigns.length][this.en?0:1]
   const time=s=>clock(s)+'.'+String(Math.floor(100*(s%1))).padStart(2,'0')
   const {stage,success,xp,coins,best,promoted,saved}=prizes
   let title=b.mode===6?t('پایان گردش','Drive complete'):b.won?.(p)?t('پیروز شدی!','Victory!'):this.labels.mode[b.mode]+'  ·  '+t('پایان','Results')
   if(b.mode===7)title=b.chase==='escaped'?t('از دست پلیس فرار کردی','Escaped'):b.timeLeft<=0?t('زمان تمام شد','Time expired'):p.busted?t('دستگیر شدی','Busted'):t('پایان تعقیب','Pursuit ended')
   const list=standing?.order||[...(b.mode===7?b.players:b.units)].sort((a,b)=>a.rank-b.rank||b.score-a.score)
   const result=b.mode===7?t('امتیاز تعقیب ','Bounty ')+n(Math.floor(b.bounty||0))+t('  ·  سطح تعقیب ','  ·  Heat ')+n(b.heat||1):cup?t('دور ','Round ')+n(cup.round+1)+' / '+n(3):b.mode===1?t('موج '+n(b.wave),'Wave '+b.wave):[4,8].includes(b.mode)?b.teams.map(n).join(' – '):win?t('برنده  ·  ','Winner  ·  ')+name(win):''
   const stats='<p class="tip">'+result+' &nbsp; / &nbsp; <bdi dir="ltr">'+n(time(b.t))+'</bdi> &nbsp; / &nbsp; '+t('دریفت ','Drift ')+n(Math.floor(p.drift||0))+'</p>'
   let body='<div class="podium rowHead"><span>#</span><span>'+t('راننده','Driver')+'</span><span>'+t('انهدام','Kills')+'</span><span>'+(cup?t('امتیاز جام','Cup points'):b.mode===2?t('زمان کل','Finish time'):t('امتیاز','Score'))+'</span></div>'
   list.forEach((v,i)=>body+='<div class="podium '+(v.human?'human':'')+'"><span>'+n(i+1)+'</span><b>'+name(v)+'</b><span>'+n(v.kills)+'</span><span dir="ltr">'+(cup?n(cup.points[v.i]):b.mode===2?(v.finished?n(time(v.finishTime)):t('ناتمام','DNF')):n(Math.round(v.score)))+'</span></div>')
   let actions=btn(online?'rematch':'play','restart',t('بازی دوباره','Rematch'),true)
   if(cup){
     title=standing.final?t('قهرمان جام','Cup champion')+'  ·  '+name(list[0]):t('رده‌بندی جام','Cup standings')
     actions=standing.final?btn('newCup','trophy',t('جام تازه','New cup'),true):btn('nextRound','flag',t('مسابقهٔ بعد','Next race'),true)
   }
   if(stage){
    const final=stage.index===stages.length-1
    title=success?(final?t('قهرمان شدی!','Champion!'):t('مرحله را گذراندی','Stage cleared')):t('هدف مرحله محقق نشد','Objective missed')
    actions=success?(final?'':btn('continue','flag',t('مرحلهٔ بعد','Next stage'),true)):btn('play','restart',t('تلاش دوباره','Retry stage'),true)
    actions+=btn('career','trophy',t('مسیر قهرمانی','Career'),final&&success)
   }
   const level=rank(this.driver.xp)
   const lapInfo=b.mode===2&&p.bestLap?'<small>'+(best?t('رکورد تازه','New PB'):t('بهترین دور','Best lap'))+' <bdi dir="ltr">'+n(time(p.bestLap))+'</bdi></small>':''
   const progress='<div class="rewards"><div>'+icon('trophy')+(promoted?t('ارتقا به سطح ','Level up · '):t('سطح ','Level '))+n(level.level)+lapInfo+'<bdi dir="ltr">+'+n(xp)+' XP &nbsp; +'+n(coins)+' CR</bdi></div><div class="rankbar"><i style="width:'+level.progress+'%"></i></div></div>'
   const message=saved?'':'<p role="alert">'+t('مرورگر اجازهٔ ذخیرهٔ پیشرفت را نداد.','Browser storage unavailable. Progress lasts for this session.')+'</p>'
   this.dialog('result',title,progress+message+stats+body+'<div class="endactions">'+actions+btn('home','home',t('منوی اصلی','Main menu'))+'</div>')
 }
}
export {btn,icon}
