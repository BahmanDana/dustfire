import {btn} from './menu.js'
import {inviteURL,readInvitation} from './invite.js'
export {shareRoom} from './invite.js'

const sheet=`<style>
#content .roomBox{--muted:#becad5;--line:#ffffff21;color:#f5f8fc}
#content .roomBox p{font-size:14px;line-height:1.55;margin:9px 0}
#content .roomBox .failure{border-inline-start:3px solid #ff6632;color:#ffaf95}
.roomBox .summary{font-size:14px;color:#cfdae3;border-block:1px solid var(--line);padding:10px 0;line-height:1.65}
.roomBox .summary strong{color:#ff7849}
.roomBox .entry{display:flex;align-items:center;justify-content:space-between;font-size:15px;gap:12px}
#content .roomBox .entry input{margin:8px 0;letter-spacing:normal;font:700 17px Vazir,Arial;text-transform:none;padding:8px;max-width:62%}
.roomBox .splitRow{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:center;margin:10px 0}
#content .roomBox .splitRow input,#content .roomBox .splitRow button{margin:0;height:44px}
#content .roomBox .splitRow #invite,#content .roomBox .splitRow #roomCode{font:700 clamp(16px,5vw,25px) Barlow,monospace;letter-spacing:.08em;padding:3px;min-width:0}
#content .roomBox button span{justify-content:center;gap:8px}
.panel:has(.roomBox .roomActions){padding-bottom:0}
#content .roomBox .roomActions{position:sticky;bottom:0;z-index:2;background:#0d141c;border-top:1px solid var(--line);padding:6px 0 clamp(10px,2vh,20px)}
#content .roomActions .splitRow{margin:4px 0}
#content .roomBox #inviteURL{font:500 16px Arial;letter-spacing:normal;text-transform:none;text-align:left;margin:6px 0}
#content .roomBox #inviteFeedback:not(:empty){color:#71e1f4;font-size:14px;text-align:center;margin:5px 0}
#content .roomBox .inviteCard{border-inline-start:3px solid #ff6738;padding:10px 12px;background:#ff571017;color:#ffe9e2}
#content .roomBox .links,#content .roomBox .links button{margin:0}
#content .roomBox .links button{height:42px}
#content .roomBox .links:has(>button:only-child){grid-template-columns:1fr}
.roomBox .drivers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;margin:12px 0}
.roomBox .driver{display:grid;grid-template-columns:minmax(0,1fr);gap:2px;border:1px solid var(--line);border-inline-start:3px solid var(--driver,#8fa2b4);padding:7px 10px;min-width:0;background:#ffffff04}
.roomBox .driver.self{background:#ffffff0b}
.roomBox .driver header{display:flex;gap:8px;align-items:center;line-height:1.65;font-size:16px}
.roomBox .driver b,.roomBox .driver small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.roomBox .driver i{font:700 15px Barlow,Arial;color:var(--driver,#9eadbb)}
.roomBox .driver em{font-size:13px;font-style:normal;color:var(--driver,#9eadbb);margin-inline-start:auto;white-space:nowrap}
.roomBox .driver small{font-size:13px;color:var(--muted)}
.roomBox .occupancy{display:flex;justify-content:space-between;align-items:center;font-size:15px;margin-top:8px}
.roomBox .occupancy strong{font:700 22px Barlow;color:#f5f8fc}
.roomBox .hint{text-align:center;color:var(--muted)}
@media(max-width:520px){
 .roomBox .drivers{grid-template-columns:1fr}
 #content .roomBox .splitRow{gap:6px}
 #content .roomBox button span{font-size:14px;gap:4px;padding-inline:4px}
 #content .roomBox .driver{padding:5px 8px}
 #content .roomBox .driver header{font-size:15px}
 #content .roomBox .driver small{font-size:12px}
 #content .roomBox .summary{padding:7px 0}
}
@media(max-height:520px){
 #content .roomBox .splitRow input,#content .roomBox .splitRow button{height:40px}
 #content .roomBox p{margin:5px 0}
 .roomBox .driver,.roomBox .summary{padding-block:4px}
 #content .roomBox .roomActions{position:static}
}
</style>`
const escape=s=>String(s??'').replace(/[<>&"']/g,x=>'&#'+x.charCodeAt(0)+';')
const wrap=html=>sheet+'<section class="roomBox">'+html+'</section>'
function summary(u,p){
 const l=u.labels
 return '<div class="summary"><strong>'+escape(l.mode[p.mode])+'</strong>   ·   '+[l.map[p.map],l.weather[p.weather],l.night[p.night]].map(escape).join('   /   ')+'</div>'
}
export function openInvite(ui,refresh){
 const invitation=readInvitation(location.hash)
 if(!invitation||!/^https?:$/.test(location.protocol))return false
 const disabled=globalThis.DUSTFIRE_STATIC===true&&invitation.players===2
 ui.invitation=disabled?null:invitation
 ui.p.players=disabled?3:invitation.players
 refresh?.()
 roomPanel(ui,disabled?'static':'')
 return true
}
export function roomPanel(ui,reason){
 const directOnly=globalThis.DUSTFIRE_STATIC===true
 if(directOnly)ui.p.players=3
 const p=ui.p,t=(a,b)=>ui.tr(a,b),l=ui.labels,online=p.players===3
 const code=ui.invitation?.players===p.players?ui.invitation.code:''
 ui.invitation=null
 const message={
  static:t('این دعوت برای سرور مشترک است. در این نسخه فقط اتصال مستقیم در دسترس است.','This invitation needs a room server. This site only supports direct online play.'),
  invalid:t('کد یا نسخهٔ بازی معتبر نیست. همه باید همین نسخه را اجرا کنند.','Check the code and make sure everyone has the same version.'),
  busy:t('این کد در حال استفاده است. یک اتاق تازه بساز.','Code already in use. Create a new room.'),
  missing:t('اتاق پیدا نشد. کد و نوع اتصال را بررسی کن.','Room not found. Check the code and connection type.'),
  full:t('ظرفیت هشت‌نفرهٔ اتاق تکمیل است.','All eight places are taken.'),
  locked:t('بازی شروع شده است. یک اتاق جدید بساز.','The match has already started. Create a new room.'),
  left:t('میزبان از اتاق خارج شد یا ارتباط قطع شد.','The host left or the connection closed.'),
  offline:online?t('ارتباط با سرویس آنلاین برقرار نشد. اتصال اینترنت را بررسی کن.','Could not reach online signaling. Check your internet connection.'):t('ارتباط با سرور برقرار نشد. بازی را از نشانی سرور باز کن.','Server unavailable. Open the game from the server address.'),
  timeout:t('مهلت اتصال تمام شد. دوباره تلاش کن.','Connection timed out. Please try again.'),
  unavailable:online?t('اتصال مستقیم برقرار نشد. شبکه یا مرورگر دیگری را امتحان کن.','Could not establish a direct connection. Try another network or browser.'):t('سرور در دسترس نیست.','Could not reach the server.')
 }
 if(!online&&!/^https?:$/.test(location.protocol)){
  ui.dialog('net',l.players[2],wrap('<p>'+t('روی یک رایانه با Node.js نسخهٔ شبکه را از حالت فشرده خارج کن و Start-LAN.cmd را اجرا کن. پنجرهٔ سرور باید باز بماند.','On one PC with Node.js, extract the network edition and run Start-LAN.cmd. Keep its window open.')+'</p><p>'+t('نشانی سرور را روی همهٔ دستگاه‌ها باز کنید. شبکهٔ محلی را انتخاب کنید و با کد اتاق به هم وصل شوید.','Open the displayed address on every device. Choose Local network and join using the room code.')+'</p>'+btn('players','two',t('تغییر روش بازی','Change player mode'),true)))
  return
 }
 const info=directOnly?t('اتصال مستقیم موبایل و کامپیوتر با WebRTC. این سایت سرور اتاق ندارد.','Phones and computers connect directly using WebRTC. This site has no room server.'):
  online?t('موبایل و کامپیوتر از طریق WebRTC به هم متصل می‌شوند.','Phones and computers connect directly via WebRTC.'):
  t('روی موبایل و کامپیوتر همین نشانی را باز کنید.','Open this same server address on your phone and computer.')
 const hostable=p.mode!==6&&p.mode!==9
 const host=hostable?btn('host','flag',t('ساخت اتاق خصوصی','Create private room'),true):
  btn('mode','flag',t('برای میزبانی حالت چندنفره انتخاب کن','Choose a multiplayer mode to host'))
 ui.dialog('net',l.players[p.players]+'   ·   '+t('۲ تا ۸ نفر','2–8 players'),wrap(
  (reason?'<p role="alert" class="failure">'+(message[reason]||message.offline)+'</p>':'')+
  (code?'<p class="inviteCard">'+t('به یک اتاق خصوصی دعوت شدی. نامت را بررسی کن و «پیوستن» را بزن.','You’re invited to a private room. Check your name and tap Join room.')+'</p>':'<p>'+info+'</p>'+summary(ui,p))+
  '<label class="entry">'+t('نام راننده','Driver name')+'<input autocomplete="off" dir="auto" maxlength="16" spellcheck="false" id="roomName" value="'+escape(p.name)+'" placeholder="'+t('راننده','Driver')+'"></label>'+
  (code?'':host+'<div class="divider">'+t('یا ورود با کد میزبان','Or enter the host’s room code')+'</div>')+
  '<div class="splitRow"><input id="roomCode" dir="ltr" value="'+escape(code)+'" spellcheck="false" autocapitalize="characters" autocorrect="off" maxlength="7" enterkeyhint="go" autocomplete="off" placeholder="– – – – – – –" aria-label="'+t('کد اتاق','Room code')+'">'+btn('join','two',t('پیوستن','Join room'),!!code)+'</div>'+
  '<p class="roomnote">'+(code?info:t('پیش از ورود وسیله، سلاح و زرهت را انتخاب کن. لینک دعوت را فقط برای هم‌بازی‌ها بفرست.','Choose your vehicle, weapon and armor before joining. Only share invitations with your group.'))+'</p>'))
}
export function waiting(u,loading){
 const t=(a,b)=>u.tr(a,b)
 u.dialog('waiting',loading?t('آماده‌سازی بازی','Setting up game'):t('در حال اتصال','Connecting'),
  wrap('<p role="status">'+(loading?t('در انتظار آماده شدن راننده‌ها…','Waiting for drivers to load…'):t('لطفاً منتظر بمان…','Please wait…'))+'</p>'+btn('close','back',t('لغو','Cancel'))))
}
export function rosterPanel(session){
 const u=session.ui,t=(a,b)=>u.tr(a,b),l=u.labels,p=session.preview
 const teams=p.mode===4||p.mode===8
 const roster=p.roster
 const html=roster.map((driver,i)=>{
  const mine=i===session.view
  const shade=teams?(driver.team?'#ff7850':'#51daf7'):mine?'#ff7849':'#acbbc9'
  const role=[!i?t('میزبان','Host'):null,mine?t('من','You'):null,teams?(driver.team?t('قرمز','Red'):t('آبی','Blue')):null].filter(Boolean).join(' · ')
  return '<article class="driver '+(mine?'self':'')+'" style="--driver:'+shade+'"><header><i dir="ltr">P'+(i+1)+'</i><b dir="auto">'+escape(driver.name)+'</b><em>'+role+'</em></header>'+
   '<small>'+[u.car(driver.type),l.weapon[driver.weapon],l.armor[driver.armor]].map(escape).join(' · ')+'</small></article>'
 }).join('')
 const change=teams&&roster.filter(r=>r.team!==roster[session.view].team).length<4
 const launch=session.host?btn('launchRoom','play',t('شروع بازی','Start match'),true):''
 const leave=btn('close','back',t('خروج از اتاق','Leave room'))
 const status=session.host?(roster.length<2?t('برای شروع حداقل یک هم‌بازی لازم است.','Invite at least one other driver to start.'):t('همه آماده‌اند. می‌توانی شروع کنی یا منتظر بقیه بمانی.','Ready to start. You can wait for more drivers.')):t('منتظر شروع بازی توسط میزبان…','Waiting for the host to start…')
 const focus=document.activeElement?.dataset?.act
 const link=inviteURL(session)
 const native=typeof navigator.share==='function'
 const links=link?'<div class="splitRow links">'+btn('copyLink','globe',t('کپی لینک دعوت','Copy invite link'),roster.length===1)+
  (native?btn('shareLink','two',t('اشتراک‌گذاری','Share'),true):'')+'</div>'+
  '<input id="inviteURL" dir="ltr" readonly hidden aria-label="'+t('لینک دعوت','Invite link')+'"><div id="inviteFeedback" role="status"></div>':''
 const local=link&&/^(localhost|127(?:\.\d+){3}|\[::1\]|0\.0\.0\.0)$/.test(location.hostname)
 u.dialog('waiting',t('اتاق خصوصی','Private room'),wrap(
  summary(u,p)+'<div class="splitRow"><input aria-label="'+t('کد اتاق','Room code')+'" id="invite" readonly dir="ltr" value="'+escape(session.code)+'">'+btn('copy','two',t('کپی کد','Copy code'))+'</div>'+links+
  (local?'<p class="hint">'+t('این لینک فقط روی همین دستگاه باز می‌شود. برای دعوت موبایل از نشانی شبکه یا دامنهٔ سایت استفاده کن.','This link only opens on your own device. Use the network address or your domain to invite phones.')+'</p>':'')+
  '<div class="occupancy"><span>'+l.players[u.p.players]+'  ·  '+t('راننده‌ها','Drivers')+'</span><strong dir="ltr">'+u.num(roster.length)+' / '+u.num(8)+'</strong></div>'+
  '<div class="drivers" aria-live="polite">'+html+'</div><p class="hint" role="status">'+status+'</p>'+
  (change?btn('switchTeam','two',t('تغییر تیم','Switch team')):'')+
  '<div class="roomActions">'+(launch?'<div class="splitRow">'+launch+leave+'</div>':leave)+'</div>'),true)
 const launchButton=document.querySelector('[data-act=launchRoom]')
 if(launchButton)launchButton.disabled=roster.length<2
 if(focus)Array.from(document.querySelectorAll('#content button')).find(el=>el.dataset.act===focus)?.focus({preventScroll:true})
}
