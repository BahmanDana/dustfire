// Dustfire private rooms. The host owns the simulation and clients send only inputs.
// Build with esbuild --bundle --platform=node --format=cjs --target=node18.
import { createServer } from 'node:http'
import { createReadStream, realpathSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { dirname, extname, resolve } from 'node:path'
import { realpath, stat } from 'node:fs/promises'
import { isIP } from 'node:net'
import { WebSocket, WebSocketServer } from 'ws'
import { cloud } from './cloud.mjs'

const port = Number(process.env.PORT ?? 8787)
const bind = process.env.DUSTFIRE_HOST || '0.0.0.0'
const publicOrigin = process.env.PUBLIC_ORIGIN || ''
const here = dirname(process.argv[1])
const publicRoot = process.env.DUSTFIRE_PUBLIC
  ? realpathSync(resolve(here, process.env.DUSTFIRE_PUBLIC)) : null
const dir = publicRoot || realpathSync(here)
const entry = publicRoot ? 'index.html' : 'Dustfire.html'
const base = (process.env.DUSTFIRE_BASE || '/').replace(/\/+$/, '')
if (!/^(?:\/[a-zA-Z0-9_-]+)*$/.test(base)) {
  console.error('DUSTFIRE_BASE must be / or a path such as /games/dustfire.')
  process.exit(1)
}
const MAX_PAYLOAD = 64 * 1024
const MAX_QUEUE = 2 * 1024 * 1024
const MAX_ROOMS = 128
const CAPACITY = 8
const rooms = new Map()

function parseOrigin(raw) {
  if (typeof raw !== 'string' || raw.length > 512) return null
  try {
    const url = new URL(raw)
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== raw) return null
    return url
  } catch {
    return null
  }
}
if (!Number.isInteger(port) || port < 1 || port > 65535 || !isIP(bind)) {
  console.error('Use a numeric address in DUSTFIRE_HOST and a port from 1 to 65535 in PORT.')
  process.exit(1)
}
if (publicOrigin && parseOrigin(publicOrigin)?.protocol !== 'https:') {
  console.error('PUBLIC_ORIGIN must be an HTTPS origin such as https://game.example.org with no path.')
  process.exit(1)
}

function localName(name) {
  if (name === 'localhost' || name === '[::1]') return true
  if (name.startsWith('[') && isIP(name.slice(1, -1)) === 6) {
    return /^\[(?:f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]):/.test(name)
  }
  if (isIP(name) !== 4) return false
  const [a, b] = name.split('.').map(Number)
  return a === 10 || a === 127 || (a === 192 && b === 168) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254)
}

// Prefer an explicit public origin when a reverse proxy rewrites Host.
function originAllowed(req) {
  const origin = parseOrigin(req.headers.origin)
  if (!origin) return false
  if (publicOrigin) return origin.origin === publicOrigin
  const host = req.headers.host
  if (!host || !/^[a-z0-9.\[\]:-]+$/i.test(host)) return false
  try {
    const target = new URL(origin.protocol + '//' + host)
    return origin.host === target.host && (localName(origin.hostname) || origin.protocol === 'https:')
  } catch {
    return false
  }
}

const assetTypes = new Map([
  ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'], ['.png', 'image/png'], ['.webp', 'image/webp'],
  ['.hdr', 'image/vnd.radiance'], ['.glb', 'model/gltf-binary'], ['.ktx2', 'image/ktx2'],
  ['.js', 'text/javascript; charset=utf-8'], ['.wasm', 'application/wasm'],
  ['.css','text/css; charset=utf-8'], ['.txt','text/plain; charset=utf-8'],
  ['.woff2','font/woff2'], ['.ico','image/x-icon'], ['.svg','image/svg+xml']
])
function applicationPath(req){
  const raw=req.url.split('?',1)[0]
  return raw.startsWith(base+'/') ? raw.slice(base.length) : null
}
async function serve(req,res) {
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('X-Frame-Options','SAMEORIGIN')
  if(base && req.url.split('?',1)[0]===base){
    res.writeHead(308,{Location:base+'/'}).end()
    return
  }
  const path=applicationPath(req)
  if(!path)return res.writeHead(404).end()
  if(path==='/api/drivers') {
    if(req.headers.origin && !originAllowed(req)) return res.writeHead(403).end()
    return cloud(req,res,publicOrigin)
  }
  if(!['GET','HEAD'].includes(req.method))return res.writeHead(405,{Allow:'GET, HEAD'}).end()
  const html=path==='/'||path==='/'+entry
  const manifest=!!publicRoot&&path==='/manifest.webmanifest'
  const asset=publicRoot ? /^\/assets\/[a-z0-9_-][a-z0-9_.-]*\.(?:js|css|jpg|webp|png|woff2|hdr|glb|svg|ico|txt)$/i.test(path)
    : /^\/hd\/(?:[a-z0-9_-]+\/)*[a-z0-9_-][a-z0-9_.-]*$/i.test(path)
  const mime=html?'text/html; charset=utf-8':manifest?'application/manifest+json':
    asset?assetTypes.get(extname(path).toLowerCase()):null
  if(!mime)return res.writeHead(404).end()
  const fileName=resolve(dir,html?entry:path.slice(1))
  const actual=await realpath(fileName).catch(()=>null)
  if(!actual||actual!==fileName)return res.writeHead(404).end()
  const info=await stat(actual)
  if(!info.isFile())return res.writeHead(404).end()
  const etag='W/"'+info.size.toString(16)+'-'+Math.floor(info.mtimeMs).toString(16)+'"'
  res.setHeader('ETag',etag)
  res.setHeader('Cache-Control',asset?'public, max-age=3600':'no-cache')
  if(req.headers['if-none-match']===etag)return res.writeHead(304).end()
  res.setHeader('Content-Type',mime)
  res.setHeader('Content-Length',info.size)
  if(req.method==='HEAD')return res.writeHead(200).end()
  const file = createReadStream(fileName)
  file.once('open', () => {
    res.writeHead(200)
    file.pipe(res)
  })
  file.once('error', () => {
    if (res.headersSent) res.destroy()
    else { res.removeHeader('Content-Length');res.writeHead(503).end() }
  })
  res.once('close', () => file.destroy())
}
const server = createServer((req,res)=>{
  serve(req,res).catch(()=>{
    if(res.headersSent)res.destroy()
    else res.writeHead(500).end()
  })
})
server.headersTimeout = 12_000
server.requestTimeout = 25_000
server.maxConnections = MAX_ROOMS * CAPACITY + 128
server.on('clientError', (_err, socket) => socket.destroy())

const relay = new WebSocketServer({
  noServer: true, perMessageDeflate: false, maxPayload: MAX_PAYLOAD
})
server.on('upgrade', (req, socket, head) => {
  socket.on('error', () => socket.destroy())
  if (req.method !== 'GET' || applicationPath(req) !== '/room' || !originAllowed(req)) {
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
    return
  }
  if (relay.clients.size >= MAX_ROOMS * CAPACITY + 32) {
    socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
    return
  }
  socket.setNoDelay(true)
  relay.handleUpgrade(req, socket, head, client => relay.emit('connection', client))
})

function send(socket, value, transient=false) {
  if (socket.readyState !== WebSocket.OPEN) return
  if (socket.bufferedAmount > MAX_QUEUE) {
    socket.terminate()
    return
  }
  if(transient&&socket.bufferedAmount>32768)return
  socket.send(typeof value === 'string' ? value : JSON.stringify(value))
}

function detach(socket) {
  const room = socket.room
  if (!room) return
  socket.room = null
  if(socket===room.host){
    rooms.delete(room.code)
    for (const guest of room.guests.values()) {
      guest.room = null
      send(guest, {type:'left'})
      guest.close(1000)
    }
    room.guests.clear()
  }else if(room.guests.delete(socket.seat)){
    send(room.host,{type:'left',id:socket.seat})
  }
}
function fail(socket, reason) {
  send(socket, { type: 'error', reason })
  detach(socket)
  socket.close(1008)
}

function enter(socket, message) {
  const { type, code } = message
  if (typeof code !== 'string' || !/^[A-HJ-NP-Z2-9]{7}$/.test(code) || message.v!==7) return fail(socket, 'invalid')
  const room = rooms.get(code)
  if (type === 'host') {
    if (room || rooms.size >= MAX_ROOMS) return fail(socket, 'busy')
    socket.room = { code, host: socket, guests:new Map(), nextId:1, locked:false }
    rooms.set(code, socket.room)
    send(socket, { type: 'waiting', code })
  } else if (type === 'join') {
    if (!room || room.host.readyState !== WebSocket.OPEN) return fail(socket, 'missing')
    if (room.locked) return fail(socket, 'locked')
    if (room.guests.size>=CAPACITY-1) return fail(socket, 'full')
    socket.seat=room.nextId++
    room.guests.set(socket.seat,socket)
    socket.room = room
    send(room.host, { type: 'connected',id:socket.seat })
    send(socket, { type: 'connected',id:socket.seat })
  } else fail(socket, 'invalid')
}

relay.on('connection', socket => {
  socket.alive = true
  socket.room = null
  // Token buckets allow a short burst of snapshots after joining a game.
  let credits = 160, bytes = MAX_QUEUE, last = performance.now()
  const deadline = setTimeout(() => fail(socket, 'invalid'), 12_000)
  socket.on('pong', () => { socket.alive = true })
  socket.on('error', () => socket.terminate())
  socket.on('close', () => {
    clearTimeout(deadline)
    detach(socket)
  })
  socket.on('message', (data, binary) => {
    if (socket.readyState !== WebSocket.OPEN) return
    const now = performance.now(), dt = (now - last) / 1000
    last = now
    credits = Math.min(160, credits + dt * 100) - 1
    bytes = Math.min(MAX_QUEUE, bytes + dt * MAX_QUEUE) - data.byteLength
    if (credits < 0 || bytes < 0) return fail(socket, 'busy')
    if (binary) return fail(socket, 'invalid')
    const raw = data.toString('utf8')
    let message
    try { message = JSON.parse(raw) } catch { return fail(socket, 'invalid') }
    if (!message || typeof message !== 'object' || Array.isArray(message)) return fail(socket, 'invalid')
    if (!socket.room) {
      clearTimeout(deadline)
      enter(socket, message)
      return
    }
    const room=socket.room
    const { host, guests } = room
    if(socket===host){
      if(message.type==='lock'){room.locked=true;return}
      if(message.type==='drop'){
        const peer=guests.get(message.id)
        if(peer)fail(peer,message.reason==='locked'?'locked':'invalid')
        return
      }
    }
    if (message.type !== 'data' || !message.value || typeof message.value !== 'object' ||
        Array.isArray(message.value)) return fail(socket, 'invalid')
    if(socket===host){
      if(message.to===undefined){
        const transient=message.value.k==='state'&&!message.value.final
        for(const peer of guests.values())send(peer,raw,transient)
      }else{
        const peer=guests.get(message.to)
        if(peer)send(peer,raw)
      }
    }else{
      // Transport identity is assigned here, never read from a guest's message.
      if(data.byteLength>4096)return fail(socket,'invalid')
      send(host,{type:'data',from:socket.seat,value:message.value},message.value.k==='input'&&!message.value.edge)
    }
  })
})

setInterval(() => {
  for (const socket of relay.clients) {
    if (!socket.alive) {
      socket.terminate()
      continue
    }
    socket.alive = false
    if (socket.readyState === WebSocket.OPEN) socket.ping()
  }
}, 20_000).unref()

server.once('error', err => {
  console.error(err.code === 'EADDRINUSE' ? 'Port already in use. Set PORT to a free port.' : 'Unable to start Dustfire. Check DUSTFIRE_HOST and PORT.')
  process.exitCode = 1
})
server.listen(port, bind, () => {
  console.log('Dustfire is running. Keep this window open during play. Press Ctrl+C to stop.')
  if (publicOrigin) {
    console.log('Open the configured reverse proxy on every device: ' + publicOrigin + base + '/')
    return
  }
  const all = bind === '0.0.0.0' || bind === '::'
  if (all || bind === '127.0.0.1' || bind === '::1') {
    console.log('This computer: http://' + (bind === '::1' ? '[::1]' : '127.0.0.1') + ':' + port + base + '/')
  }
  const addresses = all ? Object.values(networkInterfaces()).flat()
    .filter(n => n.family === 'IPv4' && !n.internal && localName(n.address)).map(n => n.address)
    : bind === '127.0.0.1' || bind === '::1' ? [] : [bind]
  for (const address of new Set(addresses)) {
    const name = isIP(address) === 6 ? '[' + address + ']' : address
    console.log('Other device:  http://' + name + ':' + port + base + '/')
  }
  if (all && addresses.length === 0) console.log('No private IPv4 address detected. Connect to a local network and restart.')
})
