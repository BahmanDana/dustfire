import {cars,specialCooldown,specFor} from './battle.js'
import {price,tierPrice} from './career.js'
import {weapons,armors} from './hud.js'
import {btn,icon} from './menu.js'
import {icons} from './icons.js'
import {firePattern} from './arsenal.js'
const $=id=>document.getElementById(id)
const palette=[0,0x191f27,0xd94728,0xff9f19,0xf2e5b7,0xf1f5fa,0x868e97,0x1b638d,0x3fc6ce,0x289253,0x889648,0x733ca3,0xda387c]
export const groups=[[0,1,2,3,4,5],[8,9,10,11,12,13,14],[15,16,17,18,19,20,21],[6,7,22,23,24,25]]
const fields=[
 ['rim','رینگ','Rims',['کارخانه','پنج‌پر','توربینی','آفرود'],['Stock','Split 5','Turbine','Beadlock']],
 ['tire','لاستیک','Tires',['کارخانه','اسپرت','آفرود'],['Stock','Sport','Off-road']],
 ['height','ارتفاع','Ride height',['کارخانه','کم','بلند'],['Stock','Low','High']],
 ['exhaust','اگزوز','Exhaust',['کارخانه','تیتانیوم','پس‌سوز'],['Stock','Titanium','Afterburner']],
 ['mount','پایهٔ سلاح','Gun mount',['کارخانه','کوتاه','برجک'],['Stock','Low rail','Turret']],
 ['engine','موتور','Engine'],['turbo','توربو','Turbo'],
 ['driver','راننده','Driver',['پایه','مسابقه‌ای','تاکتیکی','شب‌رو'],['Stock','Racer','Tactical','Night ops']]
]
export function showCar(ui){
 const p=ui.p,t=ui.tr.bind(ui),idx=p[ui.owner?'type2':'type'],c=cars[idx],d=ui.driver,l=ui.labels
 const group=groups.findIndex(a=>a.includes(idx)),a=p[ui.owner?'armor2':'armor'],kit=p[ui.owner?'kit2':'kit']
 $('garageTitle').textContent=t(c.bike?'موتورسیکلت':'گاراژ','Garage')
 document.querySelector('.heading i').dataset.icon=c.bike?'bike':'car'
 $('carname').textContent=ui.car(idx)
 $('carid').textContent=ui.en?(c.bike?'MOTO':(['MUSCLE','PICKUP','SPORT','GT','RALLY','ARMORED'][c.chassis??idx]||'GT'))+'  /  '+specFor(idx,a).hp+' HP':c.en
 $('carname').classList.toggle('longname',ui.car(idx).length>8)
 $('playerTabs').innerHTML=p.players===1?[0,1].map(i=>'<button data-act="owner" data-val="'+i+'" class="'+(ui.owner===i?'on':'')+'">'+t('بازیکن '+ui.num(i+1),'Player '+(i+1))+'</button>').join(''):''
 $('playerTabs').hidden=p.players!==1
 $('fleetTabs').innerHTML=t(['کلاسیک','اسپرت','ویژه','موتور'],['Classic','Sport','Elite','Bikes']).map((v,i)=>'<button data-act="selectCar" data-val="'+groups[i][0]+'" aria-pressed="'+(i===group)+'">'+v+'</button>').join('')
 $('fleet').style.gridTemplateColumns='repeat('+groups[group].length+',1fr)'
 $('fleet').innerHTML=groups[group].map(i=>'<button data-act="selectCar" data-val="'+i+'" aria-pressed="'+(idx===i)+'" title="'+ui.car(i)+'" aria-label="'+ui.car(i)+'" style="--metal:#'+cars[i].color.toString(16).padStart(6,'0')+'"><span>'+String(i+1).padStart(2,'0')+'</span></button>').join('')
 const sp=specFor(idx,a),stats=[c.stats[0]*sp.v/c.v*(1+.02*kit.engine),c.stats[1]*sp.hp/c.hp,c.stats[2]*sp.turn/c.turn*(kit.height===1?1.06:1)]
 $('stats').innerHTML=t(['سرعت','زره','فرمان‌پذیری'],['Speed','Armor','Handling']).map((v,j)=>'<div class="stat"><b>'+v+'</b><div>'+Array.from({length:10},(_,i)=>'<i class="'+(i<Math.round(stats[j])?'ok':'')+'"></i>').join('')+'</div></div>').join('')
 $('kit').innerHTML=['weapon','armor'].map(k=>'<button data-act="'+k+'">'+icon(k==='weapon'?'arms':'armor')+l[k][p[k+(ui.owner?'2':'')]]+'</button>').join('')
 const own=d.owned[idx]
 $('tuner').innerHTML='<button data-act="tune">'+icon(own?'tuning':'money')+(own?t('شخصی‌سازی و ارتقا','Customize & tune'):t('خرید و ارتقا','Buy & tune'))+'<bdi dir="ltr">'+ui.num(own?d.credits:price(idx))+' CR</bdi></button>'
 $('equip').textContent=own?t('انتخاب و بازگشت','Equip & return'):t('استفادهٔ رایگان','Drive on loan')
 icons($('garage'))
}
export function tune(ui){
 const t=ui.tr.bind(ui),n=ui.num.bind(ui),id=ui.p[ui.owner?'type2':'type'],d=ui.driver,k=d.builds[id],owns=d.owned[id]
 const title=ui.car(id)+'   /   '+n(d.credits)+' CR'
 if(!owns){
  const cash=price(id),enough=d.credits>=cash
  ui.dialog('tune',title,'<p>'+t('هر مدلی را می‌توانی رایگان برانی. برای نگه‌داشتن تغییرات و ارتقای فنی، وسیله را بخر.','Drive any model on loan. Buy it to unlock permanent customization and tuning.')+'</p>'+
   (enough?'<button class="slab go" data-act="buy"><span>'+icon('money')+t('خرید با ','Buy for ')+n(cash)+' CR</span></button>':'<p class="tip">'+t('اعتبار مورد نیاز برای خرید ','Credits still needed ')+n(cash-d.credits)+' CR</p>')+
   btn('close','back',t('بازگشت','Back')))
  return
 }
 const swatches='<div class="paints">'+palette.map((v,i)=>'<button data-act="mod" data-pref="color" data-val="'+v+'" aria-label="'+(i?'#'+v.toString(16):t('رنگ کارخانه','Stock paint'))+'" aria-pressed="'+(k.color===v)+'" style="--paint:#'+(v||cars[id].color).toString(16).padStart(6,'0')+'">'+(i?'':icon('restart'))+'</button>').join('')+'</div>'
 const opts=fields.map(([key,fa,en,faO,enO])=>{
  const upgrade=!faO,owned=d.parts[id][key]
  const labels=upgrade?['0','I','II','III']:t(faO,enO)
  const buttons=labels.map((v,i)=>{
    const buy=upgrade&&i>owned,cost=buy?tierPrice(i):0
    return '<button data-act="mod" data-pref="'+key+'" data-val="'+i+'" aria-pressed="'+(k[key]===i)+'" '+(buy&&(i>owned+1||cost>d.credits)?'disabled':'')+'>'+v+(buy?'<small>'+n(cost)+' CR</small>':'')+'</button>'
  }).join('')
  return '<div class="modrow"><b>'+t(fa,en)+'</b><div>'+buttons+'</div></div>'
 }).join('')
 const note=t('اسپرت روی آسفالت ۱۲٪ و آفرود روی سطح سست ۲۰٪ چسبندگی اضافه می‌کند. ارتفاع کم، فرمان‌پذیری و ارتفاع زیاد، مقاومت در فرود را بهبود می‌دهد.','Sport tires add 12% grip on asphalt, off-road tires add 20% on loose surfaces. Lowering improves turning. Lifting softens landings.')
 const pilot=t(['بدون مزیت اضافی','بازگشت نیترو ۳۵٪ سریع‌تر','زمان شارژ سلاح ۲۰٪ کمتر','هفت ثانیه سپر هنگام شروع'],['Standard driver','35% faster nitro recharge','20% shorter special cooldown','7 seconds of shielding at the start'])[k.driver]
 const expert=t('هر ردهٔ موتور ۶٪ به شتاب و ۲٪ به سرعت می‌افزاید. هر ردهٔ توربو ۱۰٪ نیروی نیترو را بیشتر و ۶٪ مصرف آن را کمتر می‌کند.','Each engine tier adds 6% acceleration and 2% top speed. Each turbo tier adds 10% boost thrust and cuts nitro drain by 6%.')
 const old=ui.key==='tune'?$('content').parentNode.scrollTop:0
 ui.dialog('tune',title,swatches+opts+'<p class="pilot">'+pilot+'</p><p class="upgradeNote">'+expert+' '+note+'</p>'+btn('close','check',t('مشاهدهٔ تغییرات','View changes'),true),true)
 $('content').parentNode.scrollTop=old
}
const ammo=[
 ['چند هدف نزدیک در برد ۲۸ متری','A 28 m blast hitting multiple targets.'],
 ['اختلال در سلاح و سرعت در شعاع ۲۴ متر','Disrupt weapons and speed within 24 m.'],
 ['شلیک نافذ در خط مستقیم تا ۱۶۰ متر','Pierce targets in a 160 m line.'],
 ['پرش جریان برق بین سه هدف تا ۳۸ متر','Chain lightning across three targets, 38 m.'],
 ['آتش مخروطی تا ۱۹ متر، سه ثانیه سوختگی','19 m cone with a three-second burn.'],
 ['سه موشک با هدایت خودکار','Launch three homing rockets.'],
 ['گلولهٔ انفجاری با شعاع آسیب ۹ متر','Explosive plasma with a 9 m blast.'],
 ['پرتو دقیق با برد ۱۱۵ متر','A precision beam reaching 115 m.'],
 ['شش شلیک خودکار طی پنج ثانیه','Six automatic shots over five seconds.'],
 ['بمباران نقطهٔ هدف پس از ۱٫۱۵ ثانیه','Bomb a marked target after 1.15 s.'],
 ['رگبار سریع دوازده گلوله','A rapid twelve-round burst.'],
 ['دو تلهٔ متحرک با شعاع تشخیص ۱۷ متر','Two traps pursue targets within 17 m.'],
 ['مصونیت از ضربه به مدت چهار ثانیه','Block damage for four seconds.'],
 ['کاهش سرعت هدف به مدت ۲٫۵ ثانیه','Slow a target for 2.5 seconds.'],
 ['پرتاب حریفان در شعاع ۲۶ متر','Repel opponents within 26 m.'],
 ['پخش پنج بمب کوچک انفجاری','Scatter five explosive bomblets.'],
 ['جذب حداکثر ۴۴ واحد از جان رقیب','Siphon up to 44 health from a rival.']
]
const defense=[
 ['دوام و سرعت پایه','Factory durability and speed.'],['۱۲٪ چابک‌تر، ۱۰٪ دوام کمتر','12% quicker acceleration and turning, 10% less HP.'],
 ['۲۵٪ دوام بیشتر، ۱۰٪ کندتر','25% more HP, 10% lower acceleration and speed.'],['۴۰٪ آسیب کمتر از انفجار و نصف اثر پالس','40% less missile and mine damage. Half EMP.'],
 ['۴۰٪ آسیب کمتر از مسلسل','40% less machine gun damage.'],['۷۵٪ مقاومت در برابر صاعقه و پالس','75% Arc and EMP resistance.'],
 ['بدون سوختگی، ۶۰٪ آسیب آتش کمتر','No burns. 60% less flame damage.'],['۵۰٪ آسیب بیشتر در برخورد با رقیب','50% more ramming damage.'],
 ['پس از پنج ثانیه دوری از ضربه، ترمیم ۳٪ در ثانیه','Heal 3% per second after five seconds unharmed.'],
 ['۴۰٪ دوام بیشتر، سرعت و چابکی ۱۵٪ کمتر','40% more HP, 15% less speed, acceleration and turning.']
]
export function armory(ui,key='weapon'){
 const p=ui.p,t=ui.tr.bind(ui),l=ui.labels,owner=p.players===1?ui.owner:0
 const gun=key==='weapon',type=p[owner?'type2':'type'],which=p[key+(owner?'2':'')]
 const tabs=p.players===1?'<div class="choice">'+[0,1].map(i=>'<button data-act="gunner" data-val="'+i+'" class="'+(owner===i?'on':'')+'">'+t('بازیکن '+ui.num(i+1),'Player '+(i+1))+'</button>').join('')+'</div>':''
 const cards=l[key].map((name,i)=>{
  const stat=gun?ui.num(+(specialCooldown[i]*(p[owner?'kit2':'kit'].driver===2?.8:1)).toFixed(2))+t(' ث',' s'):ui.num(specFor(type,i).hp)+' HP'
  const color=gun?weapons[i].tint:['#d4dfe8','#71cfff','#ff904d','#69ffcf'][i%4]
  const img=gun&&i<5?firePattern(i):icon((gun?['','','','','','rocket','special','bolt','cam','aim','arms','mine','armor','snow','waves','mine','bolt']:['stock','light','heavy','reactive','armor','bolt','sun','mine','stock','heavy'])[i])
  return '<button class="loadout" data-act="arm" data-val="'+i+'" aria-pressed="'+(i===which)+'" style="--tint:'+color+'"><div class="motif">'+img+'</div><div><strong>'+name+'<bdi dir="ltr">'+stat+'</bdi></strong><span>'+t(...(gun?ammo:defense)[i])+'</span></div></button>'
 }).join('')
 const hint=gun?(owner?t('با کلید ; شلیک کن و با کلید کناری آن سلاح را عوض کن.','Fire with semicolon, switch with apostrophe.'):t('شلیک با G و تعویض با T. همهٔ سلاح‌های ویژه شارژ مشترک دارند.','G fires and T switches. Specials share one timer.')):t('ویژگی‌های زره برای وسیلهٔ انتخابی نمایش داده می‌شود.','Durability reflects the equipped vehicle.')
 const panel=$('content').parentNode,old=key===ui.key?panel.scrollTop:0
 ui.dialog(key,l.names[key]+'   /   '+ui.num(l[key].length),tabs+'<div class="loadHead"><p>'+hint+'</p>'+btn('close','check',t('تأیید','Done'),true)+'</div><div class="loadgrid">'+cards+'</div>',true)
 panel.scrollTop=old
}
