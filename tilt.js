// Project world up onto the screen's horizontal axis. Using the last row of
// the Z-X-Y orientation matrix avoids the ±90° gamma discontinuity when the
// player holds the device nearly upright. Positive steering means left.
const rad=Math.PI/180
const clamp=x=>Math.max(-1,Math.min(1,x))
const now=()=>performance.now()
const angle=()=>((Math.round((screen.orientation?.angle??window.orientation??0)/90)%4)+4)%4
const project=(x,y,q)=>q===0?x:q===1?-y:q===2?-x:y
const lock=[39,27,17]

export class TiltSteering {
 constructor(change){
  this.changed=change
  this.state='off'
  this.active=false
  this.sensitivity=1
  this.reverse=false
  this.token=0
  this.steer=0
  this.orientation=e=>{
   const {beta,gamma}=e
   if(!Number.isFinite(beta)||!Number.isFinite(gamma))return
   const b=beta*rad
   this.sample(-Math.cos(b)*Math.sin(gamma*rad),Math.sin(b),true)
  }
  this.motion=e=>{
   const g=e.accelerationIncludingGravity
   if(!g||![g.x,g.y,g.z].every(Number.isFinite))return
   const length=Math.hypot(g.x,g.y,g.z)
   // Reject hard linear acceleration. Some older devices report gravity
   // instead of proper acceleration. Identify the sign in the neutral pose.
   if(length<6||length>14)return
   if(!this.polarity){
    const vertical=project(g.y,-g.x,angle())
    this.polarity=(Math.abs(g.z)>Math.abs(vertical)?g.z:vertical)<0?-1:1
   }
   this.sample(this.polarity*g.x/length,this.polarity*g.y/length,false)
  }
  this.changedAngle=()=>{
   if(this.active&&this.q!==angle())this.center(true)
  }
  this.visibility=()=>{
   if(document.hidden)this.steer=0
   else this.changedAngle()
  }
 }
 status(state){
  if(this.state===state)return
  this.state=state
  this.changed(state)
 }
 async start(){
  if(this.active||this.state==='request')return
  const O=window.DeviceOrientationEvent,M=window.DeviceMotionEvent
  if(window.isSecureContext===false)return this.status('insecure')
  if(!O&&!M&&!('ondeviceorientation' in window)&&!('ondevicemotion' in window))return this.status('unsupported')
  const token=++this.token
  // iOS requires the permission request in the original button handler.
  const api=typeof O?.requestPermission==='function'?O:typeof M?.requestPermission==='function'?M:null
  if(api){
   this.status('request')
   let answer
   try{answer=await api.requestPermission()}catch{}
   if(token!==this.token)return
   if(answer!=='granted')return this.status('denied')
  }
  this.active=true
  this.lastOrientation=-Infinity
  this.polarity=0
  this.source=null
  this.center()
  window.addEventListener('deviceorientation',this.orientation)
  window.addEventListener('devicemotion',this.motion)
  window.addEventListener('orientationchange',this.changedAngle)
  screen.orientation?.addEventListener?.('change',this.changedAngle)
  document.addEventListener('visibilitychange',this.visibility)
 }
 stop(state='off'){
  this.token++
  this.active=false
  this.steer=0
  window.removeEventListener('deviceorientation',this.orientation)
  window.removeEventListener('devicemotion',this.motion)
  window.removeEventListener('orientationchange',this.changedAngle)
  screen.orientation?.removeEventListener?.('change',this.changedAngle)
  document.removeEventListener('visibilitychange',this.visibility)
  this.status(state)
 }
 center(rotated=false){
  if(!this.active)return
  this.q=angle()
  this.steer=0
  this.zero=0
  this.count=0
  this.since=now()
  this.readyAt=this.since+(rotated?640:405)
  if(rotated)this.polarity=0
  // Reuse a fresh reading if the phone is held still and the browser has
  // stopped dispatching unchanged values.
  if(!rotated&&this.source!==null&&this.since-this.last<700){
   this.zero=this.degrees
   this.count=1
  }
  this.status('centering')
 }
 sample(x,y,orientation){
  if(!this.active||document.hidden)return
  const t=now()
  if(orientation)this.lastOrientation=t
  else if(t-this.lastOrientation<550||this.source===null&&t-this.since<180)return
  this.changedAngle()
  const degrees=Math.asin(clamp(project(x,y,this.q)))/rad
  if(!Number.isFinite(degrees))return
  if(this.source!==null&&this.source!==orientation&&this.state==='centering')this.count=0
  this.source=orientation
  this.last=t
  this.degrees=degrees
  if(this.state==='centering'){
   if(t<this.readyAt-425)return
   this.zero+=(degrees-this.zero)/++this.count
  }
  if(this.state==='stale')this.status('ready')
 }
 update(t=now()){
  if(!this.active||document.hidden)return 0
  this.changedAngle()
  if(this.state==='centering'){
   if(t-this.since>2700&&!this.count)this.stop('missing')
   else if(this.count&&t>=this.readyAt){
    this.tick=t
    this.status('ready')
   }
   return 0
  }
  if(t-this.last>1800){
   this.steer=0
   this.status('stale')
   return 0
  }
  const d=(this.degrees-this.zero)*(this.reverse?-1:1)
  const threshold=2.2
  const target=Math.sign(d)*Math.min(1,Math.max(0,Math.abs(d)-threshold)/(lock[this.sensitivity]-threshold))
  const elapsed=Math.max(0,Math.min(165,t-this.tick))
  this.tick=t
  const damping=this.source?41:85
  this.steer+=(target-this.steer)*(1-Math.exp(-elapsed/damping))
  if(Math.abs(this.steer)<.004)this.steer=0
  return this.steer
 }
}
