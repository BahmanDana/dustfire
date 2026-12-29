import {Vector3} from 'three'
import {pickColors} from './world.js'
import {specialCooldown} from './battle.js'

export const fa=n=>String(n).replace(/\d/g,v=>'۰۱۲۳۴۵۶۷۸۹'[+v])
export const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t)%60).padStart(2,'0')
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a))
const PI=Math.PI,TAU=PI*2
const white='#fbfcff',gray='#c5d0da',orange='#ff5526',cyan='#51daf7',red='#ff503b',film='rgba(8,13,19,.88)'
export const callSigns=[['VOLT','ولت'],['GHOST','شبح'],['BANDIT','راهزن'],['SCORPION','عقرب'],['STORM','طوفان'],['HYENA','کفتار'],['RAVEN','کلاغ'],['COBRA','کبرا'],['THORN','خار'],['HAWK','باز'],['TIGER','ببر'],['VIPER','افعی']]
const violet='#c28aff',heat='#ff5721'
const ice='#96e8ff',gold='#ffd470',mint='#62f5b2'
const teamColor=i=>i===0?cyan:red
export const weapons=[
  {key:'scatter',name:['SCATTER','ساچمه‌زن'],tint:'#ffa444'},
  {key:'emp',name:['EMP','پالس'],tint:violet},
  {key:'rail',name:['RAILGUN','ریل‌گان'],tint:'#36e4ff'},
  {key:'arc',name:['ARC','صاعقه'],tint:'#5affb6'},
  {key:'flame',name:['FLAME','شعله‌افکن'],tint:heat},
  {key:'swarm',name:['SWARM','رگبار موشکی'],tint:'#ffae44'},
  {key:'plasma',name:['PLASMA','پلاسما'],tint:'#c48aff'},
  {key:'laser',name:['LASER','لیزر'],tint:'#ff4569'},
  {key:'drone',name:['DRONE','پهپاد'],tint:'#57eaff'},
  {key:'airstrike',name:['AIRSTRIKE','حملهٔ هوایی'],tint:'#ff7353'},
  {key:'gatling',name:['GATLING','گاتلینگ'],tint:gold},
  {key:'smart',name:['SMART MINE','مین هوشمند'],tint:'#ff7558'},
  {key:'barrier',name:['BARRIER','سپر انرژی'],tint:cyan},
  {key:'freeze',name:['FREEZE','یخ‌زن'],tint:ice},
  {key:'shockwave',name:['SHOCKWAVE','موج ضربه'],tint:'#ffbb55'},
  {key:'cluster',name:['CLUSTER','بمب خوشه‌ای'],tint:'#ff8635'},
  {key:'leech',name:['LEECH','جذب جان'],tint:mint}
]
export const armors=[
  {icon:'armor',name:['STOCK','استاندارد']},
  {icon:'light',name:['LIGHT','سبک']},
  {icon:'heavy',name:['HEAVY','سنگین']},
  {icon:'reactive',name:['REACTIVE','واکنشی']},
  {icon:'ceramic',name:['CERAMIC','سرامیکی']},
  {icon:'insulated',name:['INSULATED','عایق برق']},
  {icon:'fireproof',name:['FIREPROOF','نسوز']},
  {icon:'spiked',name:['SPIKED','خاردار']},
  {icon:'regen',name:['REGEN','ترمیمی']},
  {icon:'titan',name:['TITAN','تایتان']}
]
const tenths=t=>(Math.ceil(t*10)/10).toFixed(1)
const idOf=v=>typeof v==='number'?v:v?.i
const sameUnit=(a,b)=>a===b||idOf(a)===idOf(b)
const pickups={
 health:['ARMOR REPAIRED','زره ترمیم شد'], shield:['SHIELD ONLINE','سپر فعال شد'],
 rocket:['MISSILES LOADED','موشک دریافت شد'], mine:['MINES LOADED','مین دریافت شد'],
 boost:['SPEED BOOST','افزایش سرعت']
}
const iconData={
 star:'M0-12L3.1-3.9L11.5-3.5L5 2L7 10.4L0 5.7L-7 10.4L-5 2L-11.5-3.5L-3.1-3.9Z',
 hideout:'M-12 0L0-10L12 0V3H9V11H-9V3H-12ZM-5 0V8H5V0ZM-4 1H4V3H-4Z',
 sight:'M-14 0Q0-17 14 0Q0 17-14 0ZM-10 0Q0 11.6 10 0Q0-11.6-10 0ZM-4 0A4 4 0 1 1-3.99 .01Z',
 spikes:'M-12 8L-9-3L-6 7L0-8L6 7L9-3L12 8Z',
 cuffs:'M-12 3A5.5 5.5 0 1 1-12 3.1ZM-9 3A2.5 2.5 0 1 1-9 3.1ZM1 3A5.5 5.5 0 1 1 1 3.1ZM4 3A2.5 2.5 0 1 1 4 3.1ZM-7-4V-7H7V-4Z',
 armor:'M-9-8L0-11L9-8V-2Q9 5 0 11Q-9 5 -9-2ZM-6-6L0-8V7Q-6 2-6-2Z',
 light:'M-10-9L0-4L10-9V-4L0 1L-10-4ZM-10-1L0 4L10-1V4L0 10L-10 4Z',
 heavy:'M-11-8L0-12L11-8V-2Q11 6 0 12Q-11 6-11-2ZM-8-6L0-9L8-6V-2Q8 4 0 9Q-8 4-8-2ZM-5-4L0-6L5-4V-1Q5 2 0 6Q-5 2-5-1Z',
 reactive:'M-10-8L0-11L10-8V-2Q10 5 0 11Q-10 5-10-2ZM2-8L-5 1H-1L-3 7L5-2H1Z',
 nitro:'M1-10L-7 2H-1L-3 10H-1L7-2H1L3-10Z',
 mine:'M-12 6L-8-2H8L12 6V8H-12ZM-5-4V-7H5V-4ZM-1-9V-13H1V-9M7-5L10-10L12-8L9-4M-7-5L-10-10L-12-8L-9-4M-6 2H6V4H-6Z',
 gun:'M-11 5V-5L-8-10L-5-5V5ZM-3 5V-5L0-10L3-5V5ZM5 5V-5L8-10L11-5V5ZM-11 7H-5V10H-11ZM-3 7H3V10H-3ZM5 7H11V10H5Z',
 rocket:'M-13 5L-8 0L-5-1Q1-12 12-12Q12-1 1 5L0 8L-5 13L-5 6L-6 5ZM-8 7L-13 12L-7 10L-5 8M1-4A2.4 2.4 0 1 0 6-4A2.4 2.4 0 1 0 1-4Z',
 scatter:'M-11 2L-3-6L6 3L-2 11ZM-14 4L-12 2L-2 12L-4 14ZM1-10V-13H4V-10ZM4-4V-7H7V-4ZM9-8V-11H12V-8ZM10 0V-3H13V0Z',
 emp:'M-9-10A13 13 0 0 0-9 10L-7 8A10 10 0 0 1-7-8ZM9-10A13 13 0 0 1 9 10L7 8A10 10 0 0 0 7-8ZM2-11L-6 2H-1L-3 11L6-3H1Z',
 rail:'M-13 1L0-12H7L-6 1ZM-2 6L11-7V0L-2 13ZM-13 11L9-11L14-13L12-8L-10 14Z',
 arc:'M2-13L-8 2H-1L-4 14L9-3H2L9-13ZM-6-12L-9-4L-15-9L-11-8L-10-12ZM8 3L15 7L10 7L8 13L7 9L3 11Z',
 flame:'M-1 13C-12 11-13 1-7-6Q-8-1-5 0Q1-6-3-14Q7-10 6-1Q9-2 9-6C15 5 8 13-1 13ZM-1 11C-5 10-6 7-4 3L-2 6Q1 3 1-2Q9 9-1 11Z',
 flag:'M-10 12V-11H-7V12ZM-5-10H11V2H-5ZM-4-9H0V-5H-4ZM3-9H7V-5H3ZM0-5H3V0H0ZM7-5H10V0H7Z',
 cycle:'M-9-1V-6H3V-10L10-5L3 0V-3H-6V-1ZM9 1V6H-3V10L-10 5L-3 0V3H6V1Z',
 cross:'M-7-5L-5-7L0-2L5-7L7-5L2 0L7 5L5 7L0 2L-5 7L-7 5L-2 0Z',
 square:'M-7-7H7V7H-7ZM-5-5H5V5H-5Z',
 triangle:'M0-8L9 7H-9ZM0-4L5 5H-5Z',
 dpad:'M-8 3H-4V8H4V3H8L0-7Z',
 player:'M0-12L8 9L0 5L-8 9Z',
 swarm:'M-10 4L-8-4L-3-7L-4-1L-8 2ZM-3 3L-2-5L7-13L6-5L1-1L-1 5ZM3 8L6 2L13-3L11 4L7 6ZM-11 5L-9 5L-12 11H-14ZM-4 5L-2 6L-7 13H-10ZM2 9L4 10L0 14H-2Z',
 plasma:'M0-8A8 8 0 1 1-.01-8ZM0-4A4 4 0 1 1-.01-4ZM-12-3L-8-11L-3-12L-7-8ZM12 3L8 11L3 12L7 8Z',
 laser:'M-11 2L-5-4L3 4L-3 10ZM-12 7L-7 12L-12 12ZM-3-6L-1-8L7 0L5 2ZM3-6L10-13L12-11L5-4Z',
 drone:'M-12-11H-5V-5H-12ZM5-11H12V-5H5ZM5 5H12V11H5ZM-12 5H-5V11H-12ZM-6-4L-4-6L0-3L4-6L6-4L3 0L6 4L4 6L0 3L-4 6L-6 4L-3 0Z',
 airstrike:'M-12 1L-2-4L-2-10L0-13L2-10L2-4L12 1V4L2 2L1 8L5 10V12L0 11L-5 12V10L-1 8L-2 2L-12 4Z',
 gatling:'M-12 3H1V9H-12ZM-12-1H1V1H-12ZM-12-9H1V-3H-12ZM3-10H7V10H3ZM9-7H12V-4H9ZM9-1H12V2H9ZM9 5H12V8H9Z',
 smart:'M-12 7L-7 1H7L12 7V10H-12ZM-8-3Q0-10 8-3L6-1Q0-6-6-1ZM-12-7Q0-18 12-7L10-5Q0-14-10-5Z',
 barrier:'M-12 0A12 12 0 0 1 12 0H9A9 9 0 0 0-9 0ZM-7-2L0-5L7-2V4L0 11L-7 4ZM-4 0L0-2L4 0V3L0 7L-4 3Z',
 freeze:'M-1-13H1V-8L5-10L6-8L1-5V-2L9-6L10-4L3 0L10 4L9 6L1 2V5L6 8L5 10L1 8V13H-1V8L-5 10L-6 8L-1 5V2L-9 6L-10 4L-3 0L-10-4L-9-6L-1-2V-5L-6-8L-5-10L-1-8Z',
 shockwave:'M0-4A4 4 0 1 1-.01-4ZM-9-1L-5-6L-7-8L-12-1L-7 8L-5 6ZM9-1L5-6L7-8L12-1L7 8L5 6ZM0-12L5-9H-5ZM0 12L5 9H-5Z',
 cluster:'M0-12L5-7L0-2L-5-7ZM-7-2L-2 3L-7 8L-12 3ZM7-2L12 3L7 8L2 3ZM0 6L4 10L0 14L-4 10Z',
 leech:'M0-13Q10-2 10 3A10 10 0 0 1-10 3Q-10-2 0-13ZM-2-3V1H-6V5H-2V9H2V5H6V1H2V-3Z',
 ceramic:'M-10-8H10V2L0 12L-10 2ZM-7-5H-1V0H-7ZM1-5H7V0H1ZM-5 2H5L0 7Z',
 insulated:'M-10-8L0-12L10-8V2L0 12L-10 2ZM-6-6H-3V4H-6ZM-1-8H1V7H-1ZM3-6H6V4H3Z',
 fireproof:'M-11-8L0-12L11-8V2L0 12L-11 2ZM0 7Q-8 2-4-4L-2 0L1-8Q9 1 0 7Z',
 spiked:'M-10 1L-13-9L-4-5L0-13L4-5L13-9L10 1L0 11ZM-5-1L0 5L5-1Z',
 regen:'M-10-8L0-12L10-8V2L0 12L-10 2ZM-2-7V-3H-6V1H-2V5H2V1H6V-3H2V-7Z',
 titan:'M-11-9L0-12L11-9V2L0 12L-11 2ZM-7-7H7V-3H2V6H-2V-3H-7Z'
}
const icons=Object.fromEntries(Object.entries(iconData).map(([k,v])=>[k,new Path2D(v)]))
const projected=new Vector3()
const zero=()=>({blood:0,mark:0,lock:null,lockAge:0,alert:null,drift:0,chain:0,chainEnd:0,watch:-1})
const mission=b=>b.missionText||(typeof b.objective==='string'?b.objective:'')
const teamMode=b=>b.mode===4||b.mode===8
const friendly=(b,p,u)=>teamMode(b)?p.team===u.team:[1,5,7].includes(b.mode)&&u.human&&p.human
const extended=b=>!!mission(b)||b.mode>=3
const outside=(b,p)=>b.mode===3&&Math.hypot(p.x,p.z)>b.zone
function waypoint(b,p){
 if(b.mode===5&&b.boss?.hp>0)return b.boss
 if(b.mode===6&&b.goal)return b.goal
 if(outside(b,p)){
  const scale=Math.max(0,b.zone-5)/Math.max(1,Math.hypot(p.x,p.z))
  return {x:p.x*scale,z:p.z*scale}
 }
 if(b.mode!==8||!b.flags?.length)return null
 const own=b.flags.find(f=>f.team===p.team),other=b.flags.find(f=>f.team!==p.team)
 if(!own||!other)return null
 if(p.flag>=0)return {x:own.homeX,z:own.homeZ}
 if(own.carrier)return own.carrier
 return other.carrier||other
}
function circle(g,x,y,r,color){
 g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
}
function rect(g,x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
function line(g,points,width,color){
 g.strokeStyle=color;g.lineWidth=width;g.beginPath()
 g.moveTo(points[0],points[1])
 for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
 g.stroke()
}
function icon(g,key,x,y,color,size=1,angle=0){
 g.save();g.translate(x,y);if(angle)g.rotate(angle);g.scale(size,size)
 g.fillStyle=color;g.fill(icons[key],'evenodd');g.restore()
}
function text(g,s,x,y,size,c=white,align='center',family='Barlow',slant=0,maxWidth=1000){
 g.save();g.translate(x,y);if(slant)g.transform(1,0,slant,1,0,0)
 g.direction=family==='Vazir'?'rtl':'ltr';g.textAlign=align;g.textBaseline='middle'
 g.font='700 '+size+'px '+family+',Arial,sans-serif';g.fillStyle=c
 g.fillText(s,0,family==='Teko'?size*.076:family==='Vazir'?size*.035:0,maxWidth)
 g.restore()
}
function digits(g,val,x,y,size,c=white,align='center',slant=0){text(g,val,x,y,size,c,align,'Teko',slant)}
function plate(g,x,y,w,h,c=film,cut=6){
 g.fillStyle=c;g.beginPath();g.moveTo(x,y);g.lineTo(x+w,y);g.lineTo(x+w,y+h-cut)
 g.lineTo(x+w-cut,y+h);g.lineTo(x,y+h);g.closePath();g.fill()
}
function gradient(g,x,y,width,height,opacity=.84){
 const m=g.createLinearGradient(x,y,x+width,y)
 m.addColorStop(0,'rgba(6,10,16,'+opacity+')');m.addColorStop(.79,'rgba(6,10,16,'+(opacity-.12)+')')
 m.addColorStop(1,'rgba(6,10,16,0)');rect(g,x,y,width,height,m)
}
function shade(g,x,y,r){
 const v=g.createRadialGradient(x,y,0,x,y,r)
 v.addColorStop(0,'#030912cb');v.addColorStop(.52,'#03091291');v.addColorStop(1,'#03091200')
 rect(g,x-r,y-r,r*2,r*2,v)
}
function prepareTrack(track){
 const pts=track.points
 let x1=Infinity,z1=Infinity,x2=-Infinity,z2=-Infinity
 for(const p of pts){x1=Math.min(x1,p.x);x2=Math.max(x2,p.x);z1=Math.min(z1,p.z);z2=Math.max(z2,p.z)}
 const x=(x1+x2)*.5,z=(z1+z2)*.5,k=168/Math.max(1,x2-x1,z2-z1)
 const route=new Path2D()
 pts.forEach((v,i)=>route[i?'lineTo':'moveTo']((v.x-x)*k,(v.z-z)*k));route.closePath()
 return {x,z,k,route,data:track}
}
// A single set of anchors lets the floating driver tags avoid the driving cues.
function cueLayout(W,H,edge,touch,objective){
 const top=W>930,narrow=touch&&W<720,offset=objective?32:0
 const guideX=top||touch&&!narrow?W/2:edge+68
 const guideY=edge+(top?22:offset+(narrow?(H<660?218:240):92))
 const alertX=W*.5-(narrow?30:0)
 const alertY=edge+(top?79:offset+(narrow?91:145))
 const noticeY=edge+(top?79:98+offset)
 const alertWidth=touch?Math.min(W-378,246):332
 return {narrow,guideX,guideY,alertX,alertY,alertWidth,noticeY}
}
// Keep the pursuit instruments in the upper safe area. On narrow viewports
// the second strip folds under the bounty, leaving both thumb areas free.
function pursuitLayout(cues,W,H,edge,touch){
 const radar=touch?(W<690?.64:W<890?.7:.78):1
 const x=edge+(touch?radar*180+10:0)
 const wide=W-x>=740,f=wide?Math.min(1,(W-x-150)/595):W<670?.8:.93
 const bx=wide?Math.max(W/2-137,x+308*f):x
 const by=wide?edge:edge+85*f
 const bf=wide?f:Math.min(f,(W-edge-x-(touch?202:135))/274)
 const center=wide?W/2:bx+137*bf
 return {...cues,radar,x,f,bx,by,bf,wide,guideX:bx+137*bf,guideY:by+38*bf,
   alertX:center,alertY:by+78*bf+27,alertWidth:wide?302:Math.min(264,278*bf)}
}
function hideout(b,p){
 let best=null,dist=Infinity
 for(const h of b.hideouts||[]){
  const d=Math.hypot(p.x-h.x,p.z-h.z)
  if(d<dist){best=h;dist=d}
 }
 return best
}
function threat(b,p){
 let ahead=Infinity
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw),f=p.speed<-.5?-1:1
 for(const m of b.blocks||[]){
   if(m.life<=0)continue
   const x=m.x-p.x,z=m.z-p.z,dist=-(x*s+z*c)*f
   const cross=Math.abs(x*c-z*s)
   if(dist>0&&dist<Math.max(14,Math.abs(p.speed)*1.7)&&cross<3+m.w*.5*Math.abs(Math.cos(m.yaw-p.yaw)))
     ahead=Math.min(ahead,dist)
 }
 return ahead
}
function xboxLayout(i,pads){
 try{
   const list=Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected&&p.mapping==='standard')
   const id=list[i===1&&!pads[0]?0:i]?.id
   return !!id&&!/054c|dualsense|dualshock|playstation|wireless controller/i.test(id)
 }catch{return false}
}
export class Hud {
 constructor(canvas){
  this.canvas=canvas;this.g=canvas.getContext('2d');this.lang='fa';this.pads=[];this.resize();this.reset()
 }
 reset(){
  this.views=Array.from({length:12},zero);this.track=null;this.countdown=-1;this.view=-1
 }
 resize(){
  this.dpr=Math.min(devicePixelRatio||1,2)
  this.canvas.width=Math.round(innerWidth*this.dpr);this.canvas.height=Math.round(innerHeight*this.dpr)
 }
 tr(en,farsi){return this.lang==='fa'?farsi:en}
 label(s,x,y,size,color=white,align='center',maxWidth){
  const persian=this.lang==='fa'
  text(this.g,s,x,y,persian?size*.94:size,color,align,persian?'Vazir':'Barlow',0,maxWidth)
 }
 name(u){
  const i=idOf(u)??0
  if(u.boss)return this.tr('BOSS','فرمانده')
  if(u.police)return this.tr('PATROL','پلیس')
  if(u.human&&u.name)return String(u.name).slice(0,16)
  if(u.human||i===0)return 'P'+(i+1)
  return this.tr(...callSigns[i%callSigns.length])
 }
 toast(s,t,who=Math.max(0,this.view),color=white,duration=1.55){
   if(this.views[who])this.views[who].alert={s,until:t+duration,color}
 }
 event(n,u,v,battle){
   const t=battle.t,players=battle.players||[battle.p]
   for(let i=0;i<players.length;i++){
    const p=players[i],h=this.views[i]
    if(!h)continue
    if(n==='pickup'&&sameUnit(p,v??battle.p)&&pickups[u.type])
       this.toast(this.tr(...pickups[u.type]),t,i,pickColors[u.type]||cyan)
    if(n==='hit'){
     if(sameUnit(u,p))h.blood=.27
     if(sameUnit(v,p))h.mark=.125
    }
    if(n==='explode'&&sameUnit(v,p)&&!sameUnit(u,p)){
      const name=this.name(u)
      this.toast(this.tr(name+'   ELIMINATED',name+' نابود شد'),t,i,orange)
    }
    if(n==='wave')this.toast(this.tr('WAVE '+u+'   INCOMING','موج '+fa(u)+' در راه است'),t,i,white,2.4)
    if(n==='flag'&&u)this.toast(sameUnit(u,p)?this.tr('FLAG TAKEN','پرچم را برداشتی'):
      friendly(battle,p,u)?this.tr('ALLY HAS THE FLAG','پرچم دست هم‌تیمی است'):this.tr('OUR FLAG WAS TAKEN','پرچم ما را بردند'),t,i,teamColor(u.team))
    if(n==='capture'&&u)this.toast(friendly(battle,p,u)?this.tr('FLAG CAPTURED','یک پرچم گرفتیم'):this.tr('ENEMY SCORED','حریف امتیاز گرفت'),t,i,teamColor(u.team))
    if(n==='goal'&&sameUnit(u,p))this.toast(this.tr('CHECKPOINT','ایستگاه ثبت شد'),t,i,mint)
    if(n==='heat')this.toast(this.tr('HEAT UP   /   '+battle.heat,'سطح تعقیب  '+fa(battle.heat)),t,i,'#ff9877',1.45)
    if(n==='roadblock')this.toast(this.tr('SPIKES DEPLOYED','نوار میخ‌دار در مسیر'),t,i,gold,1.7)
    if(n==='lost'&&sameUnit(u,p))this.toast(this.tr('VISUAL LOST','از دید پلیس خارج شدی'),t,i,mint,1.15)
    if(n==='found'&&sameUnit(u,p))this.toast(this.tr('SPOTTED','پلیس تو را دید'),t,i,'#ff9679',1.05)
    if(n==='roll'&&sameUnit(u,p))this.toast(this.tr('ROLLOVER','واژگونی'),t,i,orange,1.22)
    if(n==='land'&&sameUnit(u,p)&&Math.abs(v)>8)this.toast(this.tr('HEAVY LANDING','فرود سنگین'),t,i,orange,.93)
    if(n==='lap'&&sameUnit(u,p)){
     const last=v===battle.laps
     this.toast(last?this.tr('FINAL LAP','دور آخر'):this.tr('LAP '+v,'دور '+fa(v)),t,i,white,2.1)
    }
   }
 }
 draw(dt,b,w,touch,rear){
   const {g,dpr}=this,sw=innerWidth,sh=innerHeight
   g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,sw,sh)
   if(b.track&&this.track?.data!==b.track)this.track=prepareTrack(b.track)
   const players=b.players||[b.p],split=this.view<0&&players.length===2,side=sw>=sh
   const width=split&&side?sw/2:sw,height=split&&!side?sh/2:sh
   const scale=Math.min(1.65,width/566,height/420,Math.max(.75,Math.min(width/1250,height/730)))
   for(let viewport=0;viewport<(split?2:1);viewport++){
     const i=this.view>=0&&players[this.view]?this.view:viewport
     const cam=w.cameras?.[viewport]||w.cam
     const back=Array.isArray(rear)?rear[viewport]:!!rear
     g.save();g.translate(side?width*viewport:0,side?0:height*viewport)
     g.beginPath();g.rect(0,0,width,height);g.clip();g.scale(scale,scale)
     g.lineCap='butt';g.lineJoin='round'
     const observed=w.spectators?.[viewport]
     this.drawViewport(dt,b,observed||players[i],i,cam,width/scale,height/scale,touch,split,back,!!observed)
     g.restore()
   }
   if(split){
    if(side)rect(g,sw/2-2,0,4,sh,'#090d12')
    else rect(g,0,sh/2-2,sw,4,'#090d12')
   }
 }
 drawViewport(dt,b,p,i,cam,W,H,touch,split,rear,observing){
   const g=this.g,h=this.views[i],race=b.mode===2&&!!b.track,port=W<720
   h.observing=observing
   if(h.watch!==p.i){h.watch=p.i;h.drift=p.drift||0;h.chain=0;h.chainEnd=0}
   if(p.drift>h.drift){
     if(h.chainEnd<=b.t)h.chain=0
     h.chain+=p.drift-h.drift;h.chainEnd=b.t+1.15
   }
   h.drift=p.drift||0
   const tight=touch||port||H<522
   h.blood=Math.max(0,h.blood-dt);h.mark=Math.max(0,h.mark-dt)
   if(idOf(p.lock)!==h.lock){h.lock=idOf(p.lock);h.lockAge=0}
   h.lockAge+=dt
   const accent=teamMode(b)?teamColor(p.team):i===1?cyan:orange
   const edge=port?16:tight?18:30
   const bg=g.createLinearGradient(0,0,0,H)
   bg.addColorStop(0,'#0609125d');bg.addColorStop(.17,'#06091200')
   bg.addColorStop(.70,'#06091200');bg.addColorStop(1,'#050a1288')
   rect(g,0,0,W,H,bg)
   if(h.blood||p.hp/p.max<.23){
     const low=p.hp&&p.hp/p.max<.23?.095*(1+Math.sin(b.t*7)):0
     const grad=g.createRadialGradient(W/2,H/2,Math.min(W,H)*.27,W/2,H/2,Math.min(W,H)*.85)
     grad.addColorStop(0,'#ff310000');grad.addColorStop(1,'rgba(215,27,6,'+Math.min(.62,1.35*h.blood+low)+')')
     rect(g,0,0,W,H,grad)
   }
   if(p.burn>0&&p.hp)this.fireDamage(p.burn,b.t,W,H)
   if(p.jam>0&&p.hp)this.interference(p.jam,W,H)
   if((p.freeze>0||outside(b,p))&&p.hp){
    const color=p.freeze>0?'117,216,255':'255,46,15'
    const amount=p.freeze>0?Math.min(.5,p.freeze):.32+.14*Math.sin(b.t*7)
    const frost=g.createRadialGradient(W/2,H/2,Math.min(W,H)*.24,W/2,H/2,Math.hypot(W,H)*.51)
    frost.addColorStop(0,'rgba('+color+',0)')
    frost.addColorStop(1,'rgba('+color+','+amount+')')
    rect(g,0,0,W,H,frost)
   }
   const base=cueLayout(W,H,edge,touch,extended(b))
   const cues=b.mode===7?pursuitLayout(base,W,H,edge,touch):base
   if(this.countdown<=0&&!p.finished)this.rivals(p,b,cam,h,W,H,tight,rear,touch,cues)
   if(b.mode===7)this.pursuit(b,p,cues,split||this.view>=0,edge,rear)
   else this.status(b,p,race,split||this.view>=0,accent,edge,W)
   if(!observing)this.instruments(p,b,split?i:0,race,touch,tight,port,W,H,edge,accent,cues)
   this.signals(p,b,h,race,W,H,touch,accent,cues,rear)
 }
 fireDamage(time,t,W,H){
   // The edge glow and rising sparks fade with the final quarter-second of burn.
   const g=this.g,depth=Math.min(H*.23,150)
   g.save();g.globalAlpha=Math.min(1,time*4)
   const glow=g.createLinearGradient(0,H,0,H-depth)
   glow.addColorStop(0,'#ff4404b0');glow.addColorStop(.38,'#fe4a043d');glow.addColorStop(1,'#e3310000')
   rect(g,0,H-depth,W,depth,glow)
   for(let i=0;i<32;i++){
     const u=(t*(.86+.13*(i%6))+i*.381)%1
     const x=((i*317)%193)/193*W+Math.sin(i+t*2)*16,y=H-depth*u
     g.globalAlpha=(1-u)*Math.min(1,time*4)
     line(g,[x,y,x+2,y-3-i%7],i%4?1.4:2.4,i%3?'#ffc974':heat)
   }
   g.restore()
 }
 interference(time,W,H){
   // The scan disturbance is limited to this viewport; preserve the road ahead.
   const g=this.g,phase=Math.floor(time*15)
   g.save();g.globalAlpha=Math.min(1,time*4)
   const sides=g.createLinearGradient(0,0,W,0)
   sides.addColorStop(0,'#8122f557');sides.addColorStop(.24,'#6218f000')
   sides.addColorStop(.76,'#6218f000');sides.addColorStop(1,'#8122f557')
   rect(g,0,0,W,H,sides)
   for(let j=0;j<32;j++){
    const seed=(j*371+phase*197)%991
    const len=(.02+(seed%13)*.013)*W,y=seed/991*H
    const x=j%2?W-len:0
    rect(g,x,y,len,1+seed%4,'#c598ff3d')
    if(j%3===0)rect(g,x,y+5,len,1,'#65deff90')
   }
   g.restore()
 }
 taskText(b,p){
   if(mission(b))return mission(b)
   if(b.mode===3)return outside(b,p)?this.tr('RETURN TO THE SAFE ZONE','به منطقهٔ امن برگرد'):
     this.tr('STAY INSIDE THE RING','داخل محدوده بمان')
   if(b.mode===4)return this.tr('FIRST TEAM TO '+b.targetScore+' KILLS','تیمی که زودتر '+fa(b.targetScore)+' حذف بگیرد برنده است')
   if(b.mode===5)return this.tr('DESTROY THE WARLORD','جنگ‌سالار را نابود کن')
   if(b.mode===6)return this.tr('FIND LANDMARKS   /   '+Math.floor(p.drift||0)+' DRIFT PTS',
    'دیدنی‌ها را پیدا کن   •   دریفت '+fa(Math.floor(p.drift||0)))
   if(b.mode===8){
    if(p.flag>=0)return this.tr('TAKE THE FLAG HOME','پرچم را به پایگاه خودی ببر')
    if(b.flags?.some(f=>f.team===p.team&&f.carrier))return this.tr('RECOVER OUR FLAG','پرچم خودی را پس بگیر')
    if(b.flags?.some(f=>f.team!==p.team&&f.carrier))return this.tr('ESCORT YOUR FLAG CARRIER','حامل پرچم را همراهی کن')
    return this.tr('CAPTURE '+b.targetScore+' FLAGS',fa(b.targetScore)+' پرچم بگیر')
   }
   return ''
 }
 status(b,p,race,split,accent,x,W){
   const g=this.g
   const left=b.units.filter(u=>u.hp>0&&!sameUnit(u,p)&&!friendly(b,p,u)).length
   const scored=teamMode(b)
   let count=race?p.rank:b.mode===1?b.wave:p.kills||0
   let title=race?this.tr('POS','رتبه'):b.mode===1?this.tr('WAVE','موج'):this.tr('KILLS','حذف')
   const remaining=b.timeLeft>=0
   const time=race&&p.finished&&p.finishTime>0?p.finishTime:remaining?Math.ceil(b.timeLeft):b.t
   const overtime=race&&b.grace>0
   let section=overtime?this.tr('LEFT','فرصت'):race?this.tr('LAP','دور'):this.tr('RIVALS','رقبا')
   let value=overtime?clock(Math.ceil(b.grace)):race?p.lap+' / '+b.laps:left
   const hint=this.taskText(b,p)
   const hazard=outside(b,p)
   if(scored){
    count=b.teams[p.team]||0;title=this.tr('US','خودی')
    section=this.tr('THEM','حریف');value=b.teams[1-p.team]||0
   }else if(b.mode===3){
    count=left+(p.hp>0?1:0);title=this.tr('ALIVE','زنده')
    section=this.tr('ZONE','محدوده');value=Math.round(b.zone)+' m'
   }else if(b.mode===5){
    section=this.tr('BOSS','فرمانده');value=Math.ceil((b.boss?.hp||0)*100/(b.boss?.max||1))+'%'
   }else if(b.mode===6){
    count=b.reached||0;title=this.tr('FOUND','کشف')
    section=this.tr('DRIFT','دریفت')
    value=Math.floor(p.drift||0)
   }
   g.save();g.translate(x,x)
   if(W<680)g.scale(.88,.88)
   gradient(g,0,0,split?372:334,59)
   rect(g,0,0,4,59,accent)
   if(hint){
     const w=split?325:306
     plate(g,0,63,w,30,hazard?'#802519ef':'#06101bef',5)
     icon(g,'flag',16,78,hazard?white:accent,.7)
     this.label(hint,w*.5+12,78,17,white,'center',w-47)
     if(b.mode===5&&b.boss)rect(g,0,91,w*clamp(b.boss.hp/b.boss.max,0,1),3,red)
   }
   if(split){
    text(g,'P'+(p.i+1),26,29,19,accent)
    line(g,[45,12,45,47],1,'#ffffff3d');g.translate(39,0)
   }
   digits(g,count,35,28,count>99?38:56,scored?accent:white,'center',-.12)
   this.label(title,77,race?16:29,15,gray)
   if(race)digits(g,'/ '+b.units.length,76,39,25,white,'center',-.1)
   line(g,[103,10,103,49],1,'#ffffff49')
   this.label(section,146,16,15,gray)
   text(g,value,146,40,scored?31:26,scored?teamColor(1-p.team):hazard?red:overtime&&!p.finished?orange:white,'center','Teko',-.08,73)
   line(g,[188,10,188,49],1,'#ffffff49')
   this.label(p.finished?this.tr('FINISH','پایان'):remaining?this.tr('LEFT','فرصت'):this.tr('TIME','زمان'),205,16,15,gray,'left')
   digits(g,clock(time),204,41,28,remaining&&time<12?red:white,'left')
   if(race)digits(g,'.'+String(Math.floor(time*100)%100).padStart(2,'0'),257,43,20,gray,'left')
   g.restore()
 }
 pursuit(b,p,cues,split,edge,rear){
   const g=this.g,{x,f,bx,by,bf}=cues
   const heat=clamp(b.heat||b.wave||1,1,5),bounty=Math.floor(b.bounty||0)
   const target=Math.max(1,b.targetScore||1500),ready=bounty>=target
   const evaded=b.chase==='escaped',caught=p.busted||b.chase==='busted'
   const seen=p.spotted??b.chase==='pursuit',progress=clamp(p.escape||0,0,1)
   const cooling=ready&&!seen&&progress>0,held=p.arrest>0&&!caught
   const hot='#ff654e',blue='#67bdff',ink='#06101aee'
   const tint=caught||held?hot:evaded||cooling||p.hidden?mint:seen?'#ff8b67':gold
   const pulse=.5+.5*Math.sin(b.t*8)
   const time=clock(Math.ceil(Math.max(0,b.timeLeft||0)))
   const heading=evaded?this.tr('ESCAPED','فرار موفق'):caught?this.tr('BUSTED','دستگیر شدی'):
    held?this.tr('BREAK FREE','از محاصره خارج شو'):seen?this.tr('IN SIGHT','در دید پلیس'):
    p.hidden?this.tr('IN HIDEOUT','در مخفیگاه'):cooling?this.tr('ESCAPING','در حال فرار'):this.tr('SEARCHING','پلیس در جست‌وجو')
   const job=held?this.tr('ARREST','دستگیری'):!ready?this.tr('SPEED OR DRIFT FOR BOUNTY','با سرعت و دریفت امتیاز بگیر'):
    seen?this.tr('BREAK LINE OF SIGHT','از دید پلیس خارج شو'):
    p.hidden?this.tr('ESCAPE   ×2','فرار دو برابر سریع‌تر'):this.tr('STAY OUT OF SIGHT','از دید پلیس دور بمان')
   g.save();g.translate(x,edge);g.scale(f,f)
   plate(g,0,0,296,78,ink,10)
   rect(g,0,0,4,36,blue);rect(g,0,40,4,38,hot)
   const labelX=split?68:39,starX=split?105:79
   if(split)text(g,'P'+(p.i+1),23,20,16,blue)
   this.label(this.tr('HEAT','تعقیب'),labelX,20,17,white,'center',49)
   for(let j=0;j<5;j++){
    const cx=starX+j*(split?21:25)
    if(j===heat-1&&seen){
     g.save();g.shadowColor=hot;g.shadowBlur=6+3*pulse
     icon(g,'star',cx,20,hot,.88);g.restore()
    }else icon(g,'star',cx,20,j<heat?'#ff7357':'#435466',.84)
   }
   line(g,[210,9,210,61],1,'#ffffff3d')
   this.label(this.tr('BOUNTY','امتیاز'),43,49,17,gray,'center',60)
   text(g,bounty,125,49,30,ready?mint:white,'right','Teko',-.08,54)
   text(g,'/ '+target,135,50,24,ready?mint:gray,'left','Teko',0,62)
   rect(g,15,66,182,4,'#40505e')
   rect(g,15,66,182*clamp(bounty/target,0,1),4,ready?mint:gold)
   this.label(this.tr('TIME','زمان'),253,20,16,gray)
   digits(g,time,253,49,30,b.timeLeft<20?hot:white,'center',-.05)
   g.restore()
   g.save();g.translate(bx,by);g.scale(bf,bf)
   plate(g,0,0,274,78,ink,10)
   // Lightbar reflections switch sides softly, leaving text contrast constant.
   g.save();g.globalAlpha=seen?.42+pulse*.58:1
   rect(g,0,0,136,3,seen?blue:tint)
   g.globalAlpha=seen?1-.58*pulse:1
   rect(g,138,0,136,3,seen?hot:tint)
   g.restore()
   const dest=hideout(b,p),nav=dest&&!caught&&!evaded&&!held
   const cx=nav?93:137
   const key=held||caught?'cuffs':evaded?'flag':p.hidden?'hideout':'sight'
   icon(g,key,20,24,tint,.86)
   if(!seen&&key==='sight'){
     line(g,[11,14,30,34],5,'#060f18')
     line(g,[11,14,30,34],2,tint)
   }
   this.label(heading,cx+15,24,21,tint,'center',nav?139:222)
   if(nav){
    line(g,[187,11,187,59],1,'#ffffff42')
    if(p.hidden)icon(g,'hideout',229,24,mint,.99)
    else {
     const angle=p.yaw-Math.atan2(p.x-dest.x,p.z-dest.z)+(rear?PI:0)
     icon(g,'player',204,24,mint,.8,angle)
     text(g,Math.round(Math.hypot(p.x-dest.x,p.z-dest.z)),235,24,25,white,'center','Teko',-.05,37)
     text(g,'M',260,25,12,gray)
    }
    this.label(this.tr('HIDEOUT','مخفیگاه'),230,49,15,mint,'center',75)
   }
   if(held||cooling){
     this.label(job,cx-18,50,16,white,'center',nav?119:181)
     const ratio=held?p.arrest:progress
     text(g,Math.ceil(ratio*100)+'%',cx*2-12,50,19,tint,'right','Barlow',0,40)
   }else if(!caught&&!evaded)this.label(job,cx,50,17,white,'center',nav?169:248)
   else this.label(this.tr('PURSUIT OVER','پایان تعقیب'),cx,51,17,gray)
   rect(g,11,66,248,4,'#394859')
   rect(g,11,66,248*clamp(held?p.arrest:evaded?1:progress,0,1),4,tint)
   g.restore()
 }
 rivals(p,b,cam,h,W,H,tight,rear,touch,cues){
   const g=this.g,race=b.mode===2,placed=[]
   const {guideX,guideY,alertX,alertY,alertWidth,noticeY}=cues
   const notice=p.jam>0||p.burn>0||p.freeze>0||p.crash>0||p.wrongWay||h.alert?.until>b.t
   const bannerY=p.wrongWay?noticeY:alertY
   for(const u of b.units){
    if(sameUnit(u,p)||u.hp<=0||u.finished)continue
    const d=Math.hypot(u.x-p.x,u.z-p.z),locked=sameUnit(p.lock,u)&&!rear&&p.hp>0
    const rearDistance=(u.z-p.z)*Math.cos(p.yaw)+(u.x-p.x)*Math.sin(p.yaw)
    if(!locked&&rearDistance*(rear?-1:1)>1.65)continue
    if(!locked&&(d>110||b.clear?.(p,u)===false))continue
    projected.set(u.x,1.08+(u.y||0),u.z).project(cam)
    if(projected.z<0||projected.z>=1||Math.abs(projected.x)>1||Math.abs(projected.y)>1)continue
    const x=(projected.x+1)*W*.5,y=(1-projected.y)*H*.5
    const r=clamp(H*1.12*cam.projectionMatrix.elements[5]/(d+7),15,Math.min(126,H*.19))
    const color=teamMode(b)?teamColor(u.team):friendly(b,p,u)?cyan:u.boss?red:u.police?'#678fff':locked?orange:'#e7ecee'
    const title=this.name(u),width=Math.max(race?91:72,Math.min(132,title.length*7+18+(race?24:0)))
    const lx=clamp(x,width/2+6,W-width/2-6)
    let ly=y-r*.85-20
    const floor=b.mode===7&&lx<cues.bx+274*cues.bf+width*.5?cues.alertY+30:extended(b)&&lx<376?146:tight?94:104
    for(let n=0;n<placed.length;n++){
     const other=placed.find(a=>Math.abs(a.x-lx)<width+4&&Math.abs(a.y-ly)<30)
     if(!other)break
     ly=other.y-31
    }
    const nearControls=touch?(lx<191&&ly<(extended(b)?277:238)||lx>W-252&&ly<(W<720||W/H<1.86?303:195)):
      W<720&&lx>W-183&&ly<318
    const nearCue=(race||extended(b))&&Math.abs(lx-guideX)<117&&Math.abs(ly-guideY)<34
    const nearAlert=notice&&Math.abs(lx-alertX)<alertWidth*.5+46&&ly>=bannerY-35&&ly<=bannerY+(p.jam&&p.burn?77:35)
    if(ly>=floor&&!nearControls&&!nearCue&&!nearAlert){
     placed.push({x:lx,y:ly})
     g.save()
     g.globalAlpha=locked?1:clamp(1.09-d*.004,.52,.96)
     const left=lx-width*.5
     rect(g,left,ly-13,width,23,locked?'#11161df7':'#101720c9')
     if(race){
       rect(g,left,ly-13,22,23,color);digits(g,u.rank||'-',left+11,ly-1,21,'#10151c')
     }
     text(g,title,lx+(race?11:0),ly-1,14,u.flag>=0?gold:white,'center',/[\u0600-\u06ff]/.test(title)?'Vazir':'Barlow',0,width-(race?28:10))
     rect(g,left,ly+10,width,3,'#202732')
     rect(g,left,ly+10,width*clamp(u.hp/u.max,0,1),3,u.hit?white:u.burn?heat:u.freeze?ice:u.shield?cyan:color)
     g.restore()
    }
    if(locked){
      g.save();g.translate(x,y)
      const span=r+Math.max(0,.15-h.lockAge)*80,wide=span*(u.spec?.bike ? .72:1.12),high=span*.72
      const length=clamp(span*.29,7,18)
      g.shadowColor='#220800b0';g.shadowBlur=2
      for(const sx of [-1,1])for(const sy of [-1,1]){
        line(g,[sx*(wide-length),sy*high,sx*wide,sy*high,sx*wide,sy*(high-length)],2.2,orange)
        if(h.mark)line(g,[5*sx,5*sy,11*sx,11*sy],2,white)
      }
      circle(g,0,0,2.1,h.mark?white:orange)
      g.restore()
    }
   }
 }
 instruments(p,b,i,race,touch,tight,port,W,H,edge,accent,cues){
   const g=this.g,small=W<840,compact=touch&&small&&H<660
   const pursuit=b.mode===7
   const mapSize=touch&&pursuit?cues.radar:compact?.62:tight?.71:small?.82:1
   const mapX=edge+90*mapSize,mapY=touch?edge+(pursuit?0:extended(b)?108:78)+91*mapSize:H-edge-93*mapSize
   g.save();g.translate(mapX,mapY);g.scale(mapSize,mapSize)
   this.radar(p,b,race,accent);g.restore()
   const mobile=touch||port
   const speed=Math.round(Math.abs(p.speed)*3.6)
   const range=(p.spec?.v||36)*3.6
   const gear=p.speed<-.35?'R':speed<1?'N':clamp(1+Math.floor(speed/(range*.205)),1,6)
   const rpm=gear==='N'?.15:gear==='R'?speed/52:gear===6?speed/(range*1.42):.36+.56*(speed/(range*.205)%1)
   g.save()
   if(mobile){
    const tall=touch&&(pursuit||port||W/H<1.86)
    const cx=tall?W-edge-(compact?84:103):W*.5,cy=tall?edge+(compact?116:127):H-edge-58
    g.translate(cx,cy)
    if(compact)g.scale(.82,.82)
    plate(g,-95,-41,190,103,'#09111ad1')
    digits(g,speed,-12,-12,56,white,'right',-.12)
    if(!p.shield)text(g,'KM/H',3,-11,16,gray,'left')
    rect(g,54,-26,26,27,accent);digits(g,gear,67,-12,25,'#10121a')
    rect(g,-83,9,166,3,'#ffffff3e')
    rect(g,-83,9,166*clamp(rpm,0,1),3,accent)
    this.vitals(p,0,33,.88,true)
   }else{
    const factor=small?.84:1
    g.translate(W-edge-103*factor,H-edge-112*factor)
    g.scale(factor,factor);shade(g,0,0,148)
    circle(g,0,0,100,'#08101b59')
    const start=PI*.84,total=PI*1.32
    g.lineWidth=6
    for(let k=0;k<36;k++){
      const a=start+total*k/36
      g.strokeStyle=k/36<rpm?(k<29?white:orange):(k<29?'#fbffff44':'#ff623f66')
      g.beginPath();g.arc(0,0,94,a,a+total/36-.027);g.stroke()
    }
    g.strokeStyle=p.boost?cyan:accent;g.lineWidth=2;g.beginPath();g.arc(0,0,86,start,start+total*clamp(rpm,0,1));g.stroke()
    const armor=armors[p.armor]||armors[0]
    icon(g,armor.icon,-32,-59,p.shield?cyan:white,.71)
    this.label(this.tr(...armor.name),10,-59,15,white,'center',60)
    digits(g,speed,-3,-12,80,white,'center',-.12)
    text(g,'KM/H',-20,28,16,white)
    rect(g,14,16,24,24,p.boost?cyan:accent);digits(g,gear,26,29,25,'#0e1114')
    plate(g,-105,59,208,51,'#07101cc4',5)
    this.vitals(p,0,74,1)
   }
   g.restore()
   const pad=this.pads[i],keys=pad?['cross','square','triangle']:i===1?['ENTER','/','.']:['SPACE','F','E']
   const ammo=[['gun','∞',p.shot?1:0],['rocket',p.rocket,p.release/1.55],['mine',p.mine,p.drop/1.25]]
   g.save()
   if(touch){
    g.translate(W-edge-(compact?31:38),pursuit||port||W/H<1.86?edge+(compact?188:216):edge+103)
    if(compact)g.scale(.82,.82)
    this.secondary(p,i,-98,19,true,true)
    for(let a=1;a<3;a++){
      const [k,n,cd]=ammo[a],y=(a-1)*38
      plate(g,-32,y-17,69,34,film,4);icon(g,k,-14,y,p.jam?violet:n&&cd<=0?white:gray,.82)
      digits(g,n,16,y,23,n?white:gray)
      if(!p.jam)rect(g,-32,y+15,63*(1-clamp(cd,0,1)),2,n?accent:gray)
    }
   }else{
    const inline=W>=970,xbox=pad&&xboxLayout(i,this.pads)
    if(port)g.translate(W-66,136)
    else g.translate(W*.5,H-edge-20)
    const f=inline?Math.min(1,(W-498)/580):W<840?.86:1;g.scale(f,f)
    if(port)this.secondary(p,i,-25,163,true,false)
    else if(inline)this.secondary(p,i,167,0,false,false)
    else this.secondary(p,i,0,-45,false,false)
    for(let a=0;a<3;a++){
     const [kind,n,cd]=ammo[a]
     const x=port?0:(a-1)*110-(inline?127:0),y=port?a*50:0
     const hot=a===0?p.shot>0:cd>.86&&cd<=1
     plate(g,x-53,y-20,106,40,hot?'#742714e7':film,5)
     const color=p.jam?violet:!n?'#73808c':cd>0&&a!==0?'#99a5af':white
     const keyWidth=a===0?38:22
     rect(g,x-46,y-10,keyWidth,20,'#ffffff20')
     if(xbox)text(g,'AXY'[a],x-46+keyWidth/2,y,17,[mint,ice,gold][a])
     else if(pad)icon(g,keys[a],x-46+keyWidth/2,y,white,.82)
     else text(g,keys[a],x-46+keyWidth/2,y,a===0?12:17,gray)
     icon(g,kind,x+(a===0?6:-4),y-1,color,.82)
     if(a===0)text(g,n,x+34,y,24,color,'center','Arial')
     else digits(g,n,x+30,y,26,color)
     if(a!==0&&cd>0)rect(g,x-53,y+18,100*(1-clamp(cd,0,1)),2,accent)
    }
   }
   g.restore()
 }
 secondary(p,i,x,y,stack,touch){
   const g=this.g,{key,name,tint}=weapons[p.weapon]||weapons[0]
   // Cycling during a reload preserves the cooldown of the shot just fired.
   const wait=Math.max(p.special||0,p.jam||0)
   const total=p.specialTotal||specialCooldown[p.weapon]||1
   const ratio=1-clamp((p.special||0)/total,0,1)
   const color=p.jam?violet:tint
   const w=touch?122:stack?156:246,h=stack?72:40
   const left=-w/2,right=w/2,row=stack?-17:0
   g.save();g.translate(x,y)
   plate(g,left,-h/2,w,h,'#070d15ed',5)
   rect(g,left,-h/2,w,3,'#ffffff38')
   rect(g,left,-h/2,w*ratio,3,color)
   if(ratio>0&&ratio<1)rect(g,left+w*ratio-2,-h/2,2,4,white)
   if(!touch){
     const cy=stack?16:0
     rect(g,left+7,row-10,22,20,color)
     rect(g,right-29,cy-10,22,20,'#ffffff25')
     if(this.pads[i]){
       icon(g,'dpad',left+18,row,'#0c1016',.81)
       icon(g,'dpad',right-18,cy,white,.81,PI)
     }else{
       text(g,i?';':'G',left+18,row,18,'#0c1016')
       text(g,i?"'":"T",right-18,cy,i?22:17,white)
     }
     icon(g,'cycle',right-41,cy,gray,.72)
   }
   const sx=left+(touch?20:47)
   icon(g,key,sx,row,color,.96)
   this.label(this.tr(...name),sx+19,row,17,white,'left',stack?76:65)
   const cx=stack?touch?0:-25:42,cy=stack?16:0
   if(stack)line(g,[left+10,0,right-10,0],1,'#ffffff2c')
   const needTarget=(p.weapon===13||p.weapon===16)&&(!p.lock?.hp||p.lock.shield||
     Math.hypot(p.lock.x-p.x,p.lock.z-p.z)>(p.weapon===13?57:48))
   const state=wait?tenths(wait)+'s':needTarget?this.tr('AIM','هدف'):this.tr('READY','آماده')
   digits(g,wait?'0':'1',cx-21,cy,26,wait?gray:white)
   if(wait)text(g,state,cx+10,cy,stack?20:17,white)
   else this.label(state,cx+10,cy,stack?17:15,needTarget?gold:color,'center',44)
   g.restore()
 }
 vitals(p,x,y,f,mobile=false){
   const g=this.g
   const hp=clamp(p.hp/p.max,0,1)
   const health=p.shield?cyan:p.burn?heat:hp<.25?red:white
   const armor=armors[p.armor]||armors[0]
   const start=mobile?-17:-73,span=58-start
   g.save();g.translate(x,y);g.scale(f,f)
   for(let j=0;j<2;j++){
    const c=j?(p.jam?violet:cyan):health,v=j?clamp(p.nitro/100,0,1):hp,h=j?6:8
    const glyph=j?'nitro':p.burn?'flame':mobile?armor.icon:'armor'
    icon(g,glyph,-90,j*23,c,.77)
    if(mobile)this.label(j?this.tr('NITRO','نیترو'):this.tr(...armor.name),-51,j*23,16,white,'center',53)
    rect(g,start,j*23-h*.5,span,h,'#33414b');rect(g,start,j*23-h*.5,span*v,h,c)
    for(let k=1;k<5;k++)rect(g,start+span*k/5,j*23-h*.5,1.5,h,'#101822b5')
    digits(g,Math.ceil(v*100),97,j*23,22,c,'right')
   }
   if(p.shield>0){
    if(mobile)g.translate(28,-29)
    plate(g,-23,-32,46,21,film,3)
    icon(g,'armor',-11,-22,cyan,.59)
    digits(g,Math.ceil(p.shield),7,-22,18,cyan)
   }
   g.restore()
 }
 radar(p,b,race,accent){
  const g=this.g
  shade(g,0,0,146)
  if(race){
    const {x,z,k,route,data}=this.track,pts=data.points
    g.save();g.lineWidth=9;g.strokeStyle='#071119cc';g.stroke(route)
    g.lineWidth=4.5;g.strokeStyle='#e2e8ebd9';g.stroke(route)
    const index=Math.floor((p.progress||0)/data.step)
    const sample=j=>pts[((j%pts.length)+pts.length)%pts.length]
    if(!p.finished){
      g.lineWidth=5;g.strokeStyle=accent;g.beginPath()
      for(let v=0;v<=Math.round(92/data.step);v++){
        const a=sample(index+v);g.lineTo((a.x-x)*k,(a.z-z)*k)
      }
      g.stroke()
    }
    const start=pts[0]
    g.save();g.translate((start.x-x)*k,(start.z-z)*k);g.rotate(-start.yaw)
    rect(g,-7,-4,14,8,'#0e1117')
    for(let j=0;j<4;j++)rect(g,-6+j*3,-3+(j%2)*3,3,3,white)
    g.restore()
    for(let u of b.units)if(!sameUnit(u,p)&&u.hp>0&&!u.finished){
      const X=(u.x-x)*k,Y=(u.z-z)*k
      circle(g,X,Y,5.4,'#0b1119');circle(g,X,Y,3.8,u.human?(u.i?cyan:orange):white)
    }
    g.translate((p.x-x)*k,(p.z-z)*k)
    icon(g,'player',0,0,'#0a0e14',1.22,-p.yaw);icon(g,'player',0,0,accent,.91,-p.yaw)
    g.restore()
  }else{
    const pursuit=b.mode===7
    circle(g,0,0,88,pursuit?'#071724df':'#10171ac1')
    g.strokeStyle=pursuit?p.spotted?'#ff775dbf':mint:'#cedbe275';g.lineWidth=pursuit?2.3:1.5;g.stroke()
    g.save();g.clip();g.rotate(p.yaw)
    const limit=b.limit||100,scale=pursuit?limit>130?.74:.93:limit>130?.4:.75
    g.save();g.translate(-p.x*scale,-p.z*scale)
    g.strokeStyle='#a5b4bf49';g.lineWidth=7
    if(limit<=130){
      g.beginPath();g.arc(0,0,62*scale,0,TAU);g.stroke()
      line(g,[-74,0,74,0],7,'#a5b4bf49');line(g,[0,-74,0,74],7,'#a5b4bf49')
    }
    if(limit>130||pursuit)for(const obs of b.obs||[])if(!obs.broken&&Math.abs(obs.x-p.x)<96/scale+obs.r&&Math.abs(obs.z-p.z)<96/scale+obs.r&&obs.r>2.3)
       circle(g,obs.x*scale,obs.z*scale,obs.r*scale,pursuit?'#9fb5cb55':'#c7daff30')
    g.strokeStyle='#d3e2ea7a';g.lineWidth=1.8;g.beginPath();g.arc(0,0,limit*scale,0,TAU);g.stroke()
    if(b.mode===3&&b.zone>0){
     g.beginPath();g.arc(0,0,b.zone*scale,0,TAU)
     g.lineWidth=2;g.strokeStyle=outside(b,p)?red:mint;g.stroke()
     g.rect(-200,-200,400,400);g.fillStyle='rgba(255,60,30,.19)';g.fill('evenodd')
    }
    for(let it of b.items)if(it.cool<=0)rect(g,it.x*scale-2.5,it.z*scale-2.5,5,5,pickColors[it.type]||cyan)
    for(const mine of b.ammo)if(mine.type==='mine'&&mine.owner!==p)
     circle(g,mine.x*scale,mine.z*scale,2.7,'#ef4a39')
    g.restore()
    if(pursuit){
      for(const r of [33,61]){
       g.beginPath();g.arc(0,0,r,0,TAU);g.lineWidth=.9;g.strokeStyle='#bbdaff44';g.stroke()
      }
      for(const m of b.blocks||[]){
       const x=(m.x-p.x)*scale,z=(m.z-p.z)*scale
       if(m.life<=0||Math.hypot(x,z)>96)continue
       g.save();g.translate(x,z);g.rotate(-m.yaw)
       const w=Math.max(14,m.w*scale)
       rect(g,-w/2,-3,w,6,'#ff4534')
       for(let j=2;j<w-2;j+=5)line(g,[j-w/2-1,2,j-w/2+1,-2],1.6,white)
       g.restore()
      }
    }
    const mark=(v,key,color,r)=>{
     const dx=v.x-p.x,dz=v.z-p.z,k=Math.min(scale,74/Math.max(.1,Math.hypot(dx,dz)))
     const x=dx*k,y=dz*k
     if(Math.hypot(x,y)<7)return
     circle(g,x,y,r+2,'#0b1821')
     icon(g,key,x,y,color,r/12,-p.yaw)
    }
    for(let u of b.units)if(!sameUnit(u,p)&&u.hp>0){
      const dx=u.x-p.x,dz=u.z-p.z,k=Math.min(scale,79/Math.max(.1,Math.hypot(dx,dz)))
      const x=dx*k,y=dz*k
      const color=teamMode(b)?teamColor(u.team):friendly(b,p,u)?cyan:u.police?'#678fff':u.boss?red:orange
      if(pursuit&&u.police){
       const flip=Math.sin(9*b.t+u.i)>.1
       g.save();g.translate(x,y);g.rotate(-u.yaw)
       circle(g,0,0,8,'#06101b')
       rect(g,-6,-2,6,6,flip?'#ff5546':'#58adff')
       rect(g,0,-2,6,6,flip?'#58adff':'#ff5546')
       line(g,[-4,-4,0,-8,4,-4],2,white);g.restore()
      }else{
       circle(g,x,y,u.boss?8.8:6,'#060912');circle(g,x,y,u.boss?6.6:4.6,color)
      }
      if(sameUnit(u,p.lock)){g.strokeStyle=white;g.lineWidth=1.4;g.beginPath();g.arc(x,y,8,0,TAU);g.stroke()}
    }
    if(b.goal)mark(b.goal,'flag',gold,9)
    if(pursuit)for(const h of b.hideouts||[])mark(h,'hideout',mint,11.5)
    if(b.mode===8)for(const f of b.flags){
     mark({x:f.homeX,z:f.homeZ},'square',teamColor(f.team),8)
     mark(f.carrier||f,'flag',f.carrier?gold:teamColor(f.team),10)
    }
    g.restore()
    if(pursuit)icon(g,'player',0,0,'#030912',1.33)
    icon(g,'player',0,0,white)
  }
 }
 signals(p,b,h,race,W,H,touch,accent,cues,rear=false){
   const g=this.g,center=W*.5
   const go=this.countdown
   const {narrow,guideX,guideY,alertX:anchor,alertY,alertWidth,noticeY}=cues
   const alert=(s,color,y,font=18)=>{
     const width=clamp(s.length*9+38,165,alertWidth)
     plate(g,anchor-width/2,y-19,width,38,film)
     rect(g,anchor-width/2,y-19,3,38,color)
     this.label(s,anchor,y,narrow?Math.min(16,font):font,color,'center',width-18)
   }
   if(go>-.62){
     const n=go>0?Math.ceil(go):this.tr('GO','حرکت')
     const y=H*.37,factor=clamp((go+.62)*4,0,1)
     g.save();g.globalAlpha=factor
     g.translate(center,y);shade(g,0,0,112)
     if(go>0){
      const frac=1-(Math.ceil(go)-go)
      g.strokeStyle='#ffffff4f';g.lineWidth=2;g.beginPath();g.arc(0,0,59,0,TAU);g.stroke()
      g.lineWidth=4;g.strokeStyle=accent;g.beginPath();g.arc(0,0,59,-PI/2,-PI/2+TAU*frac);g.stroke()
      digits(g,n,0,-1,96,white,'center',-.12)
     }else this.label(n,0,0,73,white)
     g.restore();return
   }
   if(h.observing){
     const watch=this.name(p)
     const y=H-(touch?134:42)
     plate(g,center-144,y-18,288,36,film)
     this.label(this.tr('SPECTATING','در حال تماشا'),center-73,y,18,accent,'center',113)
     text(g,watch,center+64,y,18,white,'center',/[\u0600-\u06ff]/.test(watch)?'Vazir':'Barlow',0,145)
     return
   }
   if(!p.hp&&!b.end){
    const y=H*.4
    if(race||p.respawn>0){
     alert(race?this.tr('RETURNING TO TRACK','بازگشت به مسیر'):this.tr('RESPAWNING','بازگشت به نبرد'),accent,y)
     digits(g,Math.max(1,Math.ceil(p.respawn||0)),center,y+58,62)
    }else{
     const s=p.busted?this.tr('BUSTED','دستگیر شدی'):b.mode===1?this.tr('REVIVE NEXT WAVE','بازگشت در موج بعدی'):this.tr('ELIMINATED','حذف شدی')
     alert(s,white,y)
    }
    return
   }
   if(race&&p.finished){
    alert(this.tr('FINISH    /    P'+p.rank,'پایان مسابقه    •    رتبهٔ '+fa(p.rank)),white,noticeY)
    return
   }
   if(race&&p.wrongWay){
    const index=this.view<0?p.i:0
    const key=this.pads[index]?'SELECT':index?'BACKSPACE':'X'
    alert(touch?this.tr('WRONG WAY','جهت اشتباه'):this.tr('WRONG WAY   /   '+key,'جهت اشتباه    '+key),red,noticeY)
    return
   }
   const goal=waypoint(b,p)
   if(goal){
    const hue=outside(b,p)||b.mode===5?red:gold
    const distance=Math.round(Math.hypot(p.x-goal.x,p.z-goal.z))
    const angle=p.yaw-Math.atan2(p.x-goal.x,p.z-goal.z)
    plate(g,guideX-54,guideY-20,108,40,film)
    icon(g,'player',guideX-32,guideY,hue,.98,angle+(rear?PI:0))
    digits(g,distance,guideX+8,guideY,27,white)
    text(g,'M',guideX+35,guideY+2,13,gray)
   }
   if(b.mode===7&&p.hp&&!b.end){
    const distance=threat(b,p)
    if(p.arrest>0){
     const a=clamp(p.arrest,0,1)
     const rim=g.createLinearGradient(0,0,W,0)
     const danger='rgba(255,58,8,'+((.1+.44*a)*(.8+.2*Math.cos(b.t*9)))+')'
     rim.addColorStop(0,danger);rim.addColorStop(.13,'#ff370000')
     rim.addColorStop(.87,'#ff370000');rim.addColorStop(1,danger)
     rect(g,0,0,W,H,rim)
    }
    if(distance<Infinity||p.puncture>0){
     const hit=p.puncture>0,n=hit?tenths(p.puncture):Math.ceil(distance)
     const msg=hit?this.tr('FLAT TIRES   '+n+'s','پنچری   '+fa(n)+' ثانیه'):this.tr('SPIKES   '+n+' M','میخ   '+fa(n)+' متر')
     const w=Math.min(alertWidth,192),left=anchor-w/2
     plate(g,left,alertY-18,w,35,hit?'#762210ed':'#912113ed',6)
     icon(g,'spikes',left+19,alertY,gold,.78)
     this.label(msg,anchor+12,alertY,18,white,'center',w-44)
     return
    }
   }
   if(b.mode!==7&&h.chainEnd>b.t&&h.chain>=1&&p.hp&&(!touch||W>680)){
     const dx=W>900?W-128:W*.5,dy=W>900?116:H-(touch?196:132)
     g.save();g.globalAlpha=clamp((h.chainEnd-b.t)*3,0,1)
     plate(g,dx-68,dy-17,136,35,film)
     this.label(this.tr('DRIFT','دریفت'),dx-29,dy,17,gold,'center',51)
     text(g,'+'+Math.floor(h.chain),dx+28,dy,24,white,'center','Teko',-.08,60)
     g.restore()
   }
   if(race){
     const {points,step}=b.track
     const idx=Math.floor((p.progress||0)/step)
     const heading=m=>points[((idx+Math.round(m/step))%points.length+points.length)%points.length].yaw
     let found=-1,bend=0
     for(let m=0;m<105;m+=5){
       bend=turn(heading(m+26)-heading(m))
       if(Math.abs(bend)>.31){found=m;break}
     }
     if(found>=0){
       const angle=turn(heading(found+42)-heading(found))
       g.save();g.translate(guideX,guideY)
       plate(g,-48,-20,96,40,film,6)
       digits(g,Math.max(5,Math.round((found+10)/5)*5),12,0,25)
       text(g,'M',34,3,13,gray)
       g.translate(-25,0)
       if(bend>0)g.scale(-1,1)
       const sharp=Math.abs(angle)>.94,c=sharp?orange:white
       if(sharp){
         line(g,[-8,12,-8,-4,9,-4],3.7,c)
         line(g,[2,-11,10,-4,2,3],3.7,c)
       }else{
         line(g,[-7,12,-7,4,8,-11],3.7,c)
         line(g,[-3,-11,8,-11,8,0],3.7,c)
       }
       g.restore()
     }
   }
   if(p.crash>0||p.freeze>0||p.burn>0||p.jam>0||h.alert&&h.alert.until>b.t){
    let top=alertY
    if(p.crash>0){
     alert(this.tr('RECOVERING','بازیابی کنترل'),orange,top,17)
     return
    }
    if(p.freeze>0){
     const duration=tenths(p.freeze)
     alert(this.tr('FROZEN    '+duration+'s','یخ‌زدگی   '+fa(duration)+' ثانیه'),ice,top,17)
     return
    }
    if(p.jam>0){
      const duration=tenths(p.jam)
      alert(this.tr('EMP  /  JAMMED    '+duration+'s','اختلال پالس   '+fa(duration)+' ثانیه'),violet,top,17)
      if(!(p.burn>0))return
      top+=42
    }
    if(p.burn>0){
      const duration=tenths(p.burn)
      alert(this.tr('ON FIRE    '+duration+'s','آتش‌سوزی   '+fa(duration)+' ثانیه'),'#ff8356',top,18)
      return
    }
    g.save();g.globalAlpha=clamp((h.alert.until-b.t)*3.2,0,1)
    alert(h.alert.s,h.alert.color,top,17)
    g.restore()
   }
 }
}
