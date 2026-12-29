// Only the transport and a generated room code belong in the fragment.
// Do not forward page parameters, credentials or profile data to another device.
const codePattern=/^[A-HJ-NP-Z2-9]{7}$/
const web=url=>url.protocol==='https:'||url.protocol==='http:'
export function readInvitation(hash){
 const result=/^#join=7\.(online|lan)\.([A-HJ-NP-Z2-9]{7})$/i.exec(hash)
 if(!result)return null
 return {players:result[1].toLowerCase()==='online'?3:2,code:result[2].toUpperCase()}
}
export function inviteURL(session){
 if(!web(location)||!codePattern.test(session.code)||!['online','lan'].includes(session.kind))return ''
 const url=new URL(location.href)
 url.username=url.password=url.search=''
 url.hash='join=7.'+session.kind+'.'+session.code
 return url.href
}
export async function shareRoom(session,native){
 const url=inviteURL(session)
 if(!url)return
 const u=session.ui,t=(fa,en)=>u.tr(fa,en)
 const feedback=document.getElementById('inviteFeedback')
 const announce=message=>{if(feedback)feedback.textContent=message}
 if(native&&typeof navigator.share==='function'){
  try{
   await navigator.share({title:'DUSTFIRE 7',text:t('بیا توی اتاق بازی من','Join my private race'),url})
   return
  }catch(e){if(e.name==='AbortError')return}
 }
 const copied=t('لینک دعوت کپی شد.','Invite link copied.')
 if(navigator.clipboard?.writeText){
  try{await navigator.clipboard.writeText(url);announce(copied);return}catch{}
 }
 // On plain HTTP LAN pages a selectable link also works with a long press.
 const input=document.getElementById('inviteURL')
 if(!input)return
 input.hidden=false;input.value=url;input.focus();input.select()
 input.setSelectionRange(0,url.length)
 try{
  if(document.execCommand('copy')){input.hidden=true;input.blur();announce(copied);return}
 }catch{}
 announce(t('لینک را انتخاب و کپی کن.','Select and copy the link.'))
}
