// Optional server-local profiles. Only explicitly uploaded records enter the standings.
// A private random restore code allows access. Public friend IDs never authorize writes.
import {dirname,join,resolve,relative,isAbsolute} from 'node:path'
import fs from 'node:fs'
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto'
import {cleanName,normalRecord} from './career.js'
const here=dirname(process.argv[1])
const dir=resolve(here,process.env.DUSTFIRE_DATA||'driver-data')
if(process.env.DUSTFIRE_PUBLIC){
 const publicRoot=resolve(here,process.env.DUSTFIRE_PUBLIC)
 const rel=relative(publicRoot,dir)
 if(!isAbsolute(rel)&&!/^\.\.(?:[\\/]|$)/.test(rel))throw Error('Keep DUSTFIRE_DATA outside DUSTFIRE_PUBLIC.')
}
const path=()=>join(dir,'profiles.json')
const id=()=>randomBytes(5).toString('hex').toUpperCase()
const hash=token=>createHash('sha256').update(token).digest()
let db
function read(){
 if(!db)db=fs.existsSync(path())?JSON.parse(fs.readFileSync(path(),'utf8')):{}
 return db
}
function commit(){
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 const tmp=path()+'.next'
 try{
  fs.writeFileSync(tmp,JSON.stringify(db),{mode:0o600})
  fs.renameSync(tmp,path())
 }catch(e){db=null;throw e}
}
const status=u=>({id:u.id,name:u.name,xp:u.data.xp,wins:u.data.wins,events:u.data.events,cleared:u.data.cleared,cups:u.data.cups})
export async function cloud(req,res,publicOrigin=''){
 const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))}
 const fail=(code=400)=>send(code,{error:code})
 // The relay already restricted the route to <base>/api/drivers.
 if(req.method!=='POST'||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return fail()
 if(req.headers.origin){
   if(publicOrigin?req.headers.origin!==publicOrigin:new URL(req.headers.origin).host!==req.headers.host)return fail(403)
 }
 if(Number(req.headers['content-length'])>32768)return fail(413)
 let msg,body='',size=0
 try{
  req.setEncoding('utf8')
  for await(const part of req){size+=Buffer.byteLength(part);if(size>32768)return fail(413);body+=part}
  msg=JSON.parse(body)
 }catch{return fail()}
 if(!msg||typeof msg!=='object')return fail()
 const users=read()
 const board=()=>Object.values(users).sort((a,b)=>b.data.xp-a.data.xp||b.data.wins-a.data.wins).slice(0,40).map(status)
 const {action,token,friend,data}=msg
 if(action==='board')return send(200,{board:board()})
 let u,restore
 if(action==='new'){
   if(!data||Object.keys(users).length>=4096)return fail(409)
   const key=id()
   if(users[key])return fail(409)
   restore=key+'-'+randomBytes(18).toString('hex')
   u=users[key]={id:key,digest:hash(restore).toString('hex'),name:cleanName(msg.name)||'Racer',rev:1,data:normalRecord(data),friends:[],pending:[]}
   commit()
 }else{
   if(typeof token!=='string'||!/^([0-9A-F]{10})-[a-f0-9]{36}$/.test(token))return fail(401)
   u=users[token.slice(0,10)]
   if(!u||!timingSafeEqual(hash(token),Buffer.from(u.digest,'hex')))return fail(401)
   if(action==='save'){
     if(u.rev!==msg.rev)return fail(409)
     if(!data)return fail()
     u.name=cleanName(msg.name)||u.name;u.data=normalRecord(data);u.rev++;commit()
   }else if(['add','accept','remove'].includes(action)){
     const f=typeof friend==='string'&&/^[0-9A-F]{10}$/.test(friend)&&users[friend]
     if(!f||f===u)return fail(404)
     if(action==='add'){
       if(!f.pending.includes(u.id)&&!u.friends.includes(f.id)&&f.pending.length<50)f.pending.push(u.id)
     }else if(action==='accept'){
       if(!u.pending.includes(f.id)||u.friends.length>=50||f.friends.length>=50)return fail()
       u.pending=u.pending.filter(i=>i!==f.id);f.pending=f.pending.filter(i=>i!==u.id)
       u.friends.push(f.id);f.friends.push(u.id)
     }else for(const k of ['friends','pending']){
       u[k]=u[k].filter(i=>i!==f.id);f[k]=f[k].filter(i=>i!==u.id)
     }
     commit()
   }else if(action!=='load'&&action!=='view')return fail()
 }
 const list=ids=>ids.filter(i=>users[i]).map(i=>status(users[i]))
 return send(200,{name:u.name,id:u.id,rev:u.rev,restore,board:board(),friends:list(u.friends),pending:list(u.pending),data:action==='load'?u.data:undefined})
}
