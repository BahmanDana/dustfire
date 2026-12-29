import fs from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js'
import {FloatType} from 'three'

const digest=data=>createHash('sha256').update(data).digest('hex').slice(0,10)
const webp=(file,quality=87)=>sharp(file).webp({quality,effort:3}).toBuffer()
// Precompute the same display transform as the client so mobile devices can
// skip the floating-point environment decode and its intermediate buffers.
async function environment(){
 const {data,width,height}=new RGBELoader().setDataType(FloatType).parse(fs.readFileSync('clouds.hdr').buffer)
 const out=Buffer.alloc(width*height*3)
 const lut=new Uint8ClampedArray(32768)
 for(let i=0;i<lut.length;i++){
   const x=i/2048
   lut[i]=Math.round(255*Math.pow(x/(1+x),1/2.2))
 }
 for(let i=0,j=0;i<data.length;i+=4)for(let k=0;k<3;k++)out[j++]=lut[Math.min(32767,Math.max(0,Math.floor(data[i+k]*2048)))]
 return sharp(out,{raw:{width,height,channels:3}}).webp({quality:92,effort:3}).toBuffer()
}
export async function buildWeb({folder,template,baseCode,files,style}){
 const assets=new Map()
 const add=(name,data)=>{
   assets.set(name,data)
   return './assets/'+name+'?v='+digest(data)
 }
 const cover=add('pursuit.webp',await webp('keyart7.png',90))
 let index=1
 const atlas=[]
 for(let i=1;i<=5;i++)atlas.push(await webp('locations'+(i===1?'':i)+'.png',84))
 // The CSS rules are added in map order, with one atlas per group of three.
 let css=style.replace(/data:image\/png;base64,[A-Za-z0-9+/=]{10000,}/g,()=>{
    const k=index++
    return add('maps-'+k+'.webp',atlas[k-1]).replace('./assets/','./')
 })
 if(index!==6)throw Error('Missing map previews')
 const sheets=add('race.css',css)
 const urls={}
 for(const [key,f] of Object.entries(files)){
   if(f.endsWith('.hdr'))urls[key]=add('skylight.webp',await environment())
   else{
     const lo=fs.readFileSync(f),hi=fs.readFileSync(join('hd',f))
     const low=add(f,lo)
     add('hi-'+f,hi)
     urls[key]=low+'-'+digest(hi)
   }
 }
 const code=baseCode.replace(/PBR_[A-Z_]+/g,key=>urls[key]||key)
 const script=add('dustfire.js',code)
 const icon='<svg viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg"><rect fill="#111922" width="128" height="128"/><path fill="#ff5329" fill-rule="evenodd" d="M37 24H92L109 45L95 92L76 104H15ZM56 44L45 84H68L80 44Z"/></svg>'
 for(const size of [192,512])add('app-'+size+'.png',await sharp(Buffer.from(icon)).resize(size,size).png().toBuffer())
 const manifest=JSON.stringify({
  name:'Dustfire 7 | فرار از پلیس',short_name:'Dustfire',lang:'fa',id:'./',start_url:'./',scope:'./',display:'standalone',
  background_color:'#0a1016',theme_color:'#0a1016',icons:[192,512].map(size=>({src:'./assets/app-'+size+'.png',sizes:size+'x'+size,type:'image/png'}))
 })
 for(const variant of ['web','static']){
   const dir=join(folder,variant)
   fs.mkdirSync(join(dir,'assets'),{recursive:true})
   for(const [file,data] of assets)fs.writeFileSync(join(dir,'assets',file),data)
   const ready='<div id="startup" dir="rtl" role="status"><div dir="ltr">DUST<span>FIRE</span></div><b>در حال بارگیری بازی</b><i></i><a href="./" hidden>تلاش دوباره</a></div>'
   const html=template.replace('data:image/png;base64,COVER_ART',cover)
    .replace('<style>/*STYLE*/</style>','<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./assets/app-192.png"><link rel="stylesheet" href="'+sheets+'"><link rel="preload" href="'+script+'" as="script">')
    .replace('<script>/*CODE*/</script>',ready+'<script>window.DUSTFIRE_STATIC='+(variant==='static')+'<\/script><script src="'+script+'" onerror="document.querySelector(\'#startup b\').textContent=\'اتصال را بررسی کن\';document.querySelector(\'#startup a\').hidden=false"><\/script>')
   fs.writeFileSync(join(dir,'index.html'),html)
   fs.writeFileSync(join(dir,'manifest.webmanifest'),manifest)
   console.log('Web',dir,Buffer.byteLength(html),'HTML bytes,',assets.size,'assets')
 }
}
