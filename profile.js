import {cleanName,rank,normalRecord,saveRecord} from './career.js'
import {btn,icon} from './menu.js'
const $=id=>document.getElementById(id)
const account='dustfire.identity.6'
function stored(){try{return JSON.parse(localStorage.getItem(account))||{}}catch{return {}}}
let online={},message='',progress=false,showCode=false
const safe=s=>String(s??'').replace(/[<>"'&]/g,'')
const available=!window.DUSTFIRE_STATIC&&/^https?:$/.test(location.protocol)
export function profile(ui,tab=0){
 const t=ui.tr.bind(ui),d=ui.driver,n=ui.num.bind(ui),me=stored()
 ui.tab=tab
 const tabs='<div class="choice">'+t(['راننده','رتبه‌بندی','دوستان','ذخیرهٔ سرور'],['Driver','Rankings','Friends','Server save']).map((v,i)=>'<button data-act="profileTab" data-val="'+i+'" class="'+(tab===i?'on':'')+'">'+v+'</button>').join('')+'</div>'
 const action=(a,text,go=false)=>'<button class="slab '+(go?'go':'')+'" data-act="server" data-pref="'+a+'"><span>'+icon('globe')+text+'</span></button>'
 const tip=window.DUSTFIRE_STATIC?'<p class="tip">'+t('پیشرفت راننده روی همین دستگاه ذخیره می‌شود. بازی آنلاین از راه لینک دعوت فعال است. این میزبان سرور ذخیرهٔ پرونده و رتبه‌بندی ندارد.','Your progress saves to this device. Play online using an invite link. This host has no server rankings or cloud saves.')+'</p>':'<p class="tip">'+t('برای استفاده از جدول، دوستان و ذخیرهٔ سرور، بستهٔ شبکه را از حالت فشرده خارج کن و Start-LAN.cmd را اجرا کن. بازی را از نشانی همان سرور باز کن.','To use rankings, friends and server saves, extract the LAN package, run Start-LAN.cmd and open the server address.')+'</p>'
 const row=(v,idx,cmd='')=>'<div class="racer"><bdi>'+n(idx+1)+'</bdi><b>'+safe(v.name)+'</b><span>'+t('سطح ','Level ')+n(rank(v.xp).level)+'</span><bdi dir="ltr">'+n(v.xp)+' XP</bdi>'+cmd+'</div>'
 const friendBtn=(v,a,k)=>'<button data-act="server" data-pref="'+a+'" data-id="'+safe(v.id)+'" aria-label="'+a+'">'+icon(k)+'</button>'
 let html=''
 if(!tab){
  html=ui.driverBadge()+'<div class="recordLine">'+[['wins','برد','Wins'],['kills','انهدام','Kills'],['drift','دریفت','Drift'],['cups','جام','Cups']].map(([k,a,b])=>'<span>'+t(a,b)+'<b>'+n(d[k])+'</b></span>').join('')+'</div>'+
  '<p>'+t('نام راننده در اتاق و جدول رتبه‌بندی','Name in rooms and standings')+'</p><input id="pilotName" maxlength="16" dir="auto" value="'+safe(ui.p.name)+'">'+btn('rename','check',t('ثبت نام راننده','Save name'),true)+
  '<p class="tip">'+t('پیشرفت به‌صورت خودکار در همین مرورگر ذخیره می‌شود. در صفحهٔ تقسیم‌شده، پروندهٔ راننده متعلق به بازیکن اول است.','Progress saves locally. In split screen, this profile belongs to Player 1.')+'</p>'
 }else if(!available)html=tip
 else if(tab===1){
  html='<p>'+t('رتبهٔ رانندگان این سرور بر اساس تجربهٔ ذخیره‌شده','Drivers on this server by uploaded XP')+'</p>'+(online.board?.map((v,i)=>row(v,i)).join('')||'<p class="tip">'+t('هنوز راننده‌ای ثبت نشده است.','No drivers yet.')+'</p>')+action('board',t('به‌روزرسانی','Refresh'))
 }else if(tab===2&&me.token){
  html='<p>'+t('کد عمومی دوستی','Public friend ID')+'</p><input readonly value="'+safe(me.token.slice(0,10))+'" dir="ltr">'+
    '<div class="friendControls"><input id="friendCode" dir="ltr" maxlength="10" placeholder="'+t('کد دوست','Friend ID')+'">'+action('add',t('درخواست','Request'),true)+'</div>'+
    (online.pending?.length?'<p>'+t('درخواست‌ها','Requests')+'</p>'+online.pending.map((v,i)=>row(v,i,friendBtn(v,'accept','check')+friendBtn(v,'remove','x'))).join(''):'')+
    (online.friends?.length?'<p>'+t('دوستان من','My friends')+'</p>'+online.friends.map((v,i)=>row(v,i,friendBtn(v,'remove','x'))).join(''):'')+
    action('view',t('به‌روزرسانی','Refresh'))
 }else{
  html='<p>'+t('ذخیرهٔ دستی روی همین سرور، نام و آمار تو را در جدول عمومی آن ثبت می‌کند. فقط از سرور مورداعتماد استفاده کن.','Manual server saves list your name and stats in its standings. Use a trusted server.')+'</p>'+
   (me.token?action('save',t('ذخیرهٔ پیشرفت روی سرور','Upload progress'),true)+action('reveal',t('نمایش کد بازیابی من','Show my restore code'))+(showCode?'<input id="privateCode" dir="ltr" readonly value="'+safe(me.token)+'">':''):action('new',t('ساخت پرونده روی سرور','Create server profile'),true))+
   '<p class="tip">'+t('کد بازیابی محرمانه است. با بازیابی، پیشرفت محلی با نسخهٔ روی سرور جایگزین می‌شود.','Keep your restore code private. Restoring replaces local progress with the server copy.')+'</p>'+
   '<input id="serverCode" type="password" dir="ltr" autocomplete="off" placeholder="'+t('کد بازیابی','Restore code')+'">'+action('load',t('جایگزینی پیشرفت محلی','Replace local progress'))
 }
 ui.dialog('profile',t('پروندهٔ راننده','Driver profile'),tabs+(progress?'<p>…</p>':message?'<p class="serverMessage">'+message+'</p>':'')+html,true)
}
export async function server(ui,cmd,friend,save){
 if(progress)return
 const t=ui.tr.bind(ui),session=stored()
 const token=cmd==='load'?$('serverCode')?.value.trim():session.token
 if(cmd==='reveal'){showCode=!showCode;profile(ui,3);return}
 showCode=false
 if(cmd==='add')friend=$('friendCode')?.value.trim().toUpperCase()
 if(cmd==='load'&&!token){message=t('کد بازیابی را وارد کن.','Enter a restore code.');profile(ui,3);return}
 const tab=ui.tab
 progress=true;message='';profile(ui,tab)
 try{
   const response=await fetch('./api/drivers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:cmd,friend,token,name:ui.p.name,rev:session.rev,data:['new','save'].includes(cmd)?ui.driver:undefined}),signal:AbortSignal.timeout(9000)})
   if(response.status===409)throw Error('conflict')
   if(!response.ok)throw Error('bad')
   const info=await response.json()
   if(cmd==='board'){online.board=info.board}
   else{
    online=info
    if(cmd==='load'){ui.driver=normalRecord(info.data);ui.p.name=cleanName(info.name);saveRecord(ui.driver);save()}
    if(['new','load','save'].includes(cmd)){
     localStorage.setItem(account,JSON.stringify({token:info.restore||token,rev:info.rev}))
     message=t('پرونده ثبت شد. کد بازیابی را خصوصی نگه دار.','Saved. Keep the restore code private.')
     showCode=cmd==='new'
    }
    if(cmd==='add')message=t('درخواست ثبت شد.','Request sent.')
   }
 }catch(e){message=e.message==='conflict'?t('نسخهٔ جدیدتری روی سرور هست. پیش از ذخیره دوباره بازیابی کن.','The server has a newer copy. Restore it first.'):t('سرور یا کد در دسترس نیست. نشانی و کد را بررسی کن.','Server or code unavailable. Check the address and code.')}
 finally{progress=false;if(ui.key==='profile'&&ui.tab===tab)profile(ui,tab)}
}
export function openProfile(ui,n,save){
 message='';showCode=false;profile(ui,n)
 if(available&&(n===1||n===2&&stored().token))server(ui,n===1?'board':'view',null,save)
}
