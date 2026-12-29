import fs from 'node:fs'
import { join } from 'node:path'
import { isBuiltin } from 'node:module'
import { buildSync } from 'esbuild'

const utf = file => fs.readFileSync(file, 'utf8')
const b64 = file => fs.readFileSync(file).toString('base64')
const font = (name, lang, weight) => b64(
  'node_modules/@fontsource/' + name + '/files/' + name + '-' + lang + '-' + weight + '-normal.woff2'
)
const folder = process.env.DUSTFIRE_DIST || 'dist'
const { packages } = JSON.parse(utf('package-lock.json'))

// Use the full locked runtime tree, including transitive PeerJS dependencies.
// Retain license text as HTML text so links and literal delimiters are inert.
function licenseFor(dir) {
  const pkg = packages[dir]
  if (dir === 'node_modules/ws' && !fs.existsSync(dir)) return utf('ws-LICENSE.txt')
  const files = fs.readdirSync(dir).filter(name => /^(?:licen[cs]e|notice)(?:\.(?:txt|md))?$/i.test(name))
  if (!files.length) throw Error('Missing license for ' + dir + '@' + pkg.version)
  return files.map(file => utf(join(dir, file))).join('\n')
}

function creditsMarkup() {
  const text = Object.entries(packages)
    .filter(([dir, pkg]) => dir && !pkg.dev)
    .map(([dir, pkg]) => {
      const name = dir.split('node_modules/').pop()
      return name + ' ' + pkg.version + ' (' + pkg.license + ')\n' + licenseFor(dir)
    })
    .join('\n\n')
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return '<template id="dustfire-third-party-notices"><pre>' + escaped + '</pre></template>'
}

async function buildGame() {
  const style = (utf('style.css')+'\n'+utf('controls.css'))
    .replace('FONTBARLOW', font('barlow-condensed', 'latin', 700))
    .replace('MAP_TILE', () => b64('locations.png'))
    .replace('NEW_CIRCUITS', () => b64('locations2.png'))
    .replace('FRONTIER_MAPS', () => b64('locations3.png'))
    .replace('HIGH_PASSES', () => b64('locations4.png'))
    .replace('COAST_ROADS', () => b64('locations5.png'))
    .replace('FONT700', font('vazirmatn', 'arabic', 700))
    .replace('FONT900', font('vazirmatn', 'arabic', 900))
    .replace('FONTNUM', font('teko', 'latin', 600))
  const credits = creditsMarkup()
  const template = utf('index.html').replace('</body>', () => credits + '\n</body>')
  const cover = b64('keyart7.png')
  for (const debug of process.argv.includes('--debug') ? [false, true] : [false]) {
    const bundle = buildSync({
      entryPoints: ['main.js'], bundle: true, platform: 'browser', format: 'iife',
      target: 'es2021', define: { DEBUG_GAME: String(debug) },
      minify: !debug, legalComments: 'inline', write: false
    })
    // An embedded library may contain a script terminator inside a JS string.
    // Escape the slash while preserving the original string and letter case.
    const code = bundle.outputFiles[0].text.replace(/<\/script/gi, match => '<\\/' + match.slice(2))
    const files = {
      PBR_ASPHALT_BASE: 'road.jpg',
      PBR_ASPHALT_NORMAL: 'road-normal.jpg',
      PBR_ASPHALT_ROUGH: 'road-rough.jpg',
      PBR_ROCK_BASE: 'rock.jpg',
      PBR_CLOUDS_HDR: 'clouds.hdr'
    }
    const baseCode=code.replaceAll('BODYKIT_GLB',()=>b64('bodykits.glb'))
    const offline = baseCode.replace(/PBR_[A-Z_]+/g, key => {
      if (!files[key]) return key
      const type = files[key].endsWith('hdr') ? 'application/octet-stream' : 'image/jpeg'
      return 'data:' + type + ';base64,' + b64(files[key])
    })
    const html = template.replace('COVER_ART', () => cover)
      .replace('/*STYLE*/', () => style)
      .replace('/*CODE*/', () => offline)
    const target = debug ? 'test.html' : join(folder, 'Dustfire.html')
    if(!debug&&(process.argv.includes('--all')||process.argv.includes('--web'))){
      const {buildWeb}=await import('./webbuild.mjs')
      await buildWeb({folder,template,baseCode,files,style})
    }
    if(!debug&&process.argv.includes('--all')){
      const targetHD=join(folder,'HD')
      fs.mkdirSync(join(targetHD,'hd'),{recursive:true})
      for(const file of Object.values(files)){
        if(file.endsWith('jpg')){
          // A self-contained, lazily loaded script also works on file:// without an HTTP origin.
          const payload="document.currentScript.materialData='data:image/jpeg;base64,"+b64(join('hd',file))+"'"
          fs.writeFileSync(join(targetHD,'hd',file+'.js'),payload)
        }
      }
      const hd=baseCode.replace(/PBR_[A-Z_]+/g,key=>{
        if(!files[key])return key
        if(files[key].endsWith('hdr'))return 'data:application/octet-stream;base64,'+b64(files[key])
        return './hd/'+files[key]+'.js'
      })
      const split=template.replace('COVER_ART',()=>cover).replace('/*STYLE*/',()=>style).replace('/*CODE*/',()=>hd)
      fs.writeFileSync(join(targetHD,'Dustfire.html'),split)
    }
    fs.writeFileSync(target, html)
    console.log(target, Buffer.byteLength(html), 'bytes')
  }
}

function buildRelay() {
  const ws = packages['node_modules/ws']
  const license = licenseFor('node_modules/ws')
  const bundle = buildSync({
    entryPoints: ['relay.mjs'], bundle: true, format: 'cjs',
    platform: 'node', target: 'node18', treeShaking: true,
    minifySyntax: true, legalComments: 'inline', write: false, metafile: true,
    banner: { js: '/* Dustfire relay. Bundled ws ' + ws.version + ' under MIT.\n' + license + '\n*/' },
    define: {
      'process.env.WS_NO_BUFFER_UTIL': '"1"',
      'process.env.WS_NO_UTF_8_VALIDATE': '"1"'
    }
  })
  for (const output of Object.values(bundle.metafile.outputs)) {
    for (const dependency of output.imports) {
      if (!isBuiltin(dependency.path)) throw Error('Unbundled relay import: ' + dependency.path)
    }
  }
  fs.writeFileSync(join(folder, 'relay.cjs'), bundle.outputFiles[0].contents)
  fs.writeFileSync(join(folder, 'ws-LICENSE.txt'), license)
  if (fs.existsSync('Start-LAN.cmd')) fs.copyFileSync('Start-LAN.cmd', join(folder, 'Start-LAN.cmd'))
  for (const name of ['relay.cjs','ws-LICENSE.txt','LAN.txt','Start-LAN.cmd']){
    if(name==='LAN.txt')fs.copyFileSync(name,join(folder,name))
    if(fs.existsSync(join(folder,'HD')))fs.copyFileSync(join(folder,name),join(folder,'HD',name))
  }
  console.log(join(folder, 'relay.cjs'), bundle.outputFiles[0].contents.length, 'bytes')
}

fs.mkdirSync(folder, { recursive: true })
if (!process.argv.includes('--relay')) await buildGame()
if (process.argv.includes('--relay') || process.argv.includes('--all')) buildRelay()
