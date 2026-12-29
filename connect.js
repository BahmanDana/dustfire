// Both transports use a host-centred star. Only the host accepts connections.
// The transport's connection id is independent of the racer's position on the grid.
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const prefix='dustfire-v7-room-',protocol='dustfire-game-7'
const maxBytes=64*1024,capacity=8
const encoder=new TextEncoder()
const errors=new Set(['invalid','busy','missing','full','locked','timeout'])
const object=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)
const validSize=(s,max=maxBytes)=>typeof s==='string'&&s.length<=max&&encoder.encode(s).length<=max
const validId=n=>Number.isSafeInteger(n)&&n>0
function decode(s,max){
 if(!validSize(s,max))return null
 try{const msg=JSON.parse(s);return object(msg)?msg:null}catch{return null}
}
export function makeCode(){
 const bytes=crypto.getRandomValues(new Uint8Array(7))
 return Array.from(bytes,byte=>alphabet[byte&31]).join('')
}
// A site operator may provide a dedicated HTTPS signaling service and ICE
// servers. Invitations never control any of the network destinations.
function peerOptions(){
 const cfg=globalThis.DUSTFIRE_PEER
 const options={secure:true,debug:0}
 if(!object(cfg))return options
 if(typeof cfg.host==='string'&&/^[a-z0-9.-]{1,253}$/i.test(cfg.host)){
  options.host=cfg.host
  options.port=Number.isInteger(cfg.port)&&cfg.port>0&&cfg.port<=65535?cfg.port:443
  options.path=typeof cfg.path==='string'&&/^\/(?:[a-z0-9_-]+\/)*$/i.test(cfg.path)?cfg.path:'/'
 }
 if(Array.isArray(cfg.iceServers)&&cfg.iceServers.length){
  options.config={iceServers:cfg.iceServers,sdpSemantics:'unified-plan'}
 }
 return options
}
export class Link{
 constructor(kind,host,code,callbacks={}){
  this.kind=kind;this.host=!!host;this.callbacks=callbacks
  this.code=typeof code==='string'?code.trim().toUpperCase():''
  this.state='idle';this.retries=0;this.nextId=1;this.peers=new Map()
 }
 open(){
  if(this.state!=='idle')return
  this.state='opening'
  if(!/^[A-HJ-NP-Z2-9]{7}$/.test(this.code)||!['online','lan'].includes(this.kind))return this.fail('invalid')
  this.deadline(25000)
  if(this.kind==='lan')this.lan()
  else this.online()
 }
 deadline(ms){
  clearTimeout(this.timer)
  if(ms)this.timer=setTimeout(()=>this.fail('timeout'),ms)
 }
 waiting(){
  this.deadline(0);this.state='waiting'
  this.callbacks.waiting?.()
 }
 accepted(id){
  if(!validId(id))return this.fail('invalid')
  this.deadline(0);this.state='connected'
  if(!this.host)this.id=id
  this.callbacks.connected?.(id)
 }
 lan(){
  const {protocol,host}=location
  if(!host||!['https:','http:'].includes(protocol))return this.fail('unavailable')
  let ws
  try{
   const url=new URL('./room',location.href)
   url.protocol=protocol==='https:'?'wss:':'ws:'
   ws=this.socket=new WebSocket(url.href)
  }
  catch{return this.fail('unavailable')}
  ws.onopen=()=>this.write(JSON.stringify({type:this.host?'host':'join',code:this.code,v:7}))
  ws.onmessage=e=>{
   const m=decode(e.data)
   if(!m)return this.fail('invalid')
   if(m.type==='error')return this.fail(errors.has(m.reason)?m.reason:'invalid')
   if(m.type==='waiting'&&this.host&&this.state==='opening'&&m.code===this.code)return this.waiting()
   if(m.type==='connected'&&validId(m.id)){
    if(this.host){
     if(this.locked)return this.drop(m.id,'locked')
     this.peers.set(m.id,{active:true})
    }
    return this.accepted(m.id)
   }
   if(m.type==='left'){
    if(!this.host)return this.fail('left')
    return this.depart(m.id)
   }
   if(m.type==='data'&&object(m.value)){
    if(!this.host||this.peers.has(m.from))this.callbacks.data?.(m.value,this.host?m.from:0)
    return
   }
   this.fail('invalid')
  }
  ws.onerror=()=>this.fail('offline')
  ws.onclose=()=>this.fail(this.state==='connected'?'left':'offline')
 }
 async online(){
  let Peer
  try{({Peer}=await import('peerjs'))}catch{return this.fail('unavailable')}
  if(this.state==='closed')return
  if(!globalThis.RTCPeerConnection||!globalThis.WebSocket)return this.fail('unavailable')
  const id=this.host?prefix+this.code:'dustfire-player-'+makeCode()+makeCode()
  let peer
  try{peer=this.peer=new Peer(id,peerOptions())}
  catch{return this.fail('unavailable')}
  peer.on('open',()=>{
   if(this.peer!==peer||this.state!=='opening')return
   if(this.host)this.waiting()
   else{
    try{
     const channel=peer.connect(prefix+this.code,{label:protocol,serialization:'raw',reliable:true})
     if(channel)this.bind(channel,0)
     else this.retry('offline')
    }catch{this.fail('unavailable')}
   }
  })
  peer.on('call',call=>call.close())
  peer.on('connection',channel=>{
   if(this.peer!==peer||!this.host||channel.serialization!=='raw'||channel.label!==protocol){
    channel.close();return
   }
   if(this.locked||this.peers.size>=capacity-1){
    const reason=this.locked?'locked':'full'
    const expiry=setTimeout(()=>channel.close(),12000)
    channel.on('error',()=>channel.close())
    channel.on('close',()=>clearTimeout(expiry))
    channel.on('open',()=>{
     clearTimeout(expiry)
     try{channel.send(JSON.stringify({type:'error',reason}))}catch{}
     setTimeout(()=>channel.close(),500)
    })
    return
   }
   this.bind(channel,this.nextId++)
  })
  peer.on('error',error=>{
   // Channel failures are isolated. A signaling outage need not end a live race.
   if(this.peer!==peer||this.state==='connected')return
   if(this.host&&this.state==='waiting'&&['webrtc','peer-unavailable'].includes(error.type))return
   switch(error.type){
    case 'unavailable-id':return this.fail('busy')
    case 'invalid-id':return this.fail('invalid')
    case 'peer-unavailable':return this.retry('missing')
    case 'browser-incompatible':
    case 'invalid-key':
    case 'ssl-unavailable':
    case 'webrtc':return this.fail('unavailable')
    default:return this.retry('offline')
   }
  })
  peer.on('disconnected',()=>{
   if(this.peer!==peer)return
   if(this.state!=='connected')this.retry('offline')
   else if(this.host&&!this.locked){
    clearTimeout(this.again)
    this.again=setTimeout(()=>{if(this.peer===peer&&peer.disconnected)try{peer.reconnect()}catch{}},1200)
   }
  })
  peer.on('close',()=>{if(this.peer===peer)this.fail(this.state==='connected'?'left':'offline')})
 }
 retry(reason){
  if(this.state==='closed'||this.state==='connected'||!this.peer)return
  if(this.retries++>=1)return this.fail(reason)
  this.state='opening';this.releasePeer();this.deadline(25000)
  this.again=setTimeout(()=>this.online(),800)
 }
 bind(channel,id){
  const entry={channel,active:false,last:Date.now(),credits:160}
  this.peers.set(id,entry)
  const current=()=>this.peers.get(id)===entry
  const stop=reason=>{if(current())this.host?this.depart(id):this.fail(reason)}
  entry.expiry=setTimeout(()=>stop('timeout'),22000)
  channel.on('close',()=>stop('left'))
  channel.on('error',()=>stop('unavailable'))
  channel.on('data',data=>{
   if(!current())return
   const m=decode(data,this.host?4096:maxBytes)
   if(!m)return stop('invalid')
   const now=Date.now()
   entry.credits=Math.min(160,entry.credits+Math.max(0,now-entry.last)*.1)-1
   entry.last=now
   if(entry.credits<0)return stop('invalid')
   if(!this.host&&m.type==='error')return this.fail(errors.has(m.reason)?m.reason:'invalid')
   if(!entry.active){
    if(!this.host&&m.type==='connected'&&validId(m.id)){
     this.activate(id,entry);this.accepted(m.id)
    }else stop('invalid')
    return
   }
   if(m.type==='ping')return this.write('{"type":"pong"}',id)
   if(m.type==='pong')return
   if(m.type!=='data'||!object(m.value))return stop('invalid')
   this.callbacks.data?.(m.value,id)
  })
  const opened=()=>{
   if(!current()||!this.host||entry.active)return
   if(this.locked)return this.drop(id,'locked')
   if(!this.write(JSON.stringify({type:'connected',id}),id))return stop('left')
   this.activate(id,entry);this.accepted(id)
  }
  channel.on('open',opened)
  if(channel.open)opened()
 }
 activate(id,entry){
  clearTimeout(entry.expiry)
  entry.active=true;entry.last=Date.now()
  entry.pulse=setInterval(()=>{
   if(Date.now()-entry.last>40000)this.host?this.depart(id):this.fail('timeout')
   else this.write('{"type":"ping"}',id)
  },5500)
 }
 lock(){
  this.locked=true
  if(this.host&&this.socket)this.write('{"type":"lock"}')
 }
 drop(id,reason='invalid'){
  if(!this.host)return
  if(this.socket)this.write(JSON.stringify({type:'drop',id,reason}))
  else{
   const channel=this.peers.get(id)?.channel
   if(channel?.open)try{channel.send(JSON.stringify({type:'error',reason}))}catch{}
  }
  this.depart(id,true)
 }
 depart(id,delay=false){
  const e=this.peers.get(id)
  if(!e)return
  this.peers.delete(id)
  clearTimeout(e.expiry);clearInterval(e.pulse)
  if(e.channel){
   const close=()=>{try{e.channel.close()}catch{}}
   if(delay)setTimeout(close,300)
   else close()
  }
  if(e.active)this.callbacks.left?.(id)
 }
 write(text,id=0,transient=false){
  const channel=this.peers.get(id)?.channel,buffer=this.socket||channel?.dataChannel
  // During congestion drop old snapshots first. Critical phase changes stay ordered.
  if(transient&&(buffer?.bufferedAmount>32768||channel?.bufferSize>3))return false
  try{
   if(buffer?.bufferedAmount>maxBytes*16||channel?.bufferSize>128)throw Error('queue')
   if(this.socket?.readyState===1)this.socket.send(text)
   else if(channel?.open)channel.send(text)
   else return false
   return true
  }catch{
   if(!this.socket&&this.host)this.depart(id)
   else this.fail('left')
   return false
  }
 }
 send(value,to){
  if(this.state!=='connected'||!object(value))return false
  const envelope={type:'data',value}
  if(this.socket&&this.host&&to!==undefined)envelope.to=to
  let text
  try{text=JSON.stringify(envelope)}catch{return false}
  if(!validSize(text))return false
  const transient=value.k==='input'&&!value.edge||value.k==='state'&&!value.final
  if(this.socket||!this.host)return this.write(text,0,transient)
  if(to!==undefined)return this.write(text,to,transient)
  let delivered=false
  for(const [id,e] of this.peers)if(e.active&&this.write(text,id,transient))delivered=true
  return delivered
 }
 releasePeer(){
  const peer=this.peer;this.peer=null
  for(const [id,e] of this.peers){e.active=false;this.depart(id)}
  try{peer?.destroy()}catch{}
 }
 fail(reason){
  if(this.state==='closed')return
  const report=this.callbacks.closed
  this.close();report?.(reason)
 }
 close(){
  if(this.state==='closed')return
  this.state='closed'
  clearTimeout(this.timer);clearTimeout(this.again)
  if(this.socket){
   const socket=this.socket;this.socket=null
   socket.onopen=socket.onmessage=socket.onerror=socket.onclose=null
   try{socket.close()}catch{}
  }
  this.callbacks={};this.releasePeer()
 }
}
