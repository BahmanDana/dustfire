import {RGBELoader} from 'three/addons/loaders/RGBELoader.js'
import {FloatType} from 'three'
// The release build replaces these tokens with offline imagery.
export let roadBase=null,roadNormal=null,roadRough=null,rockBase=null
let sky=null,loading
export function skyPhoto(){return sky}
async function decode(src){
 if(!src.startsWith('data:')&&!src.startsWith('./hd/')&&!src.startsWith('./assets/'))return null
 if(src.startsWith('./hd/')){
   const chunk=document.createElement('script')
   chunk.src=src
   src=await new Promise(resolve=>{
    chunk.onload=()=>resolve(chunk.materialData)
    chunk.onerror=()=>resolve(null)
    document.head.appendChild(chunk)
   })
   chunk.remove();delete chunk.materialData
   if(!src){console.warn('Missing HD texture, using procedurally generated surface');return null}
 }
 const picture=new Image()
 picture.src=src
 try{await picture.decode();return picture}catch{return null}
}
// Prepare a filmic daylight reference for the dynamic weather shader.
// The HDR loader returns linear RGB with the top scanline first.
function decodeSky(source){
 if(!source.startsWith('data:'))return null
 const binary=atob(source.slice(source.indexOf(',')+1))
 const data=new Uint8Array(binary.length)
 for(let i=0;i<binary.length;i++)data[i]=binary.charCodeAt(i)
 const skyMap=new RGBELoader().setDataType(FloatType).parse(data.buffer)
 const c=document.createElement('canvas'),g=c.getContext('2d')
 c.width=skyMap.width;c.height=skyMap.height
 const pixels=g.createImageData(c.width,c.height),p=pixels.data
 const rgb=skyMap.data
 const curve=new Uint8ClampedArray(32768)
 for(let i=0;i<curve.length;i++){
    const x=i/2048
    curve[i]=Math.round(255*Math.pow(x/(1+x),1/2.2))
 }
 const offset=(v)=>Math.min(32767,Math.max(0,Math.floor(v*2048)))
 for(let i=0;i<p.length;i+=4){
   p[i]=curve[offset(rgb[i])];p[i+1]=curve[offset(rgb[i+1])];p[i+2]=curve[offset(rgb[i+2])];p[i+3]=255
 }
 g.putImageData(pixels,0,0)
 return c
}
let current=''
export function preloadTextures(quality=1){
 const files=['PBR_ASPHALT_BASE','PBR_ASPHALT_NORMAL','PBR_ASPHALT_ROUGH','PBR_ROCK_BASE']
 const folder=quality===2&&files[0].startsWith('./assets/')?'hi-':''
 if(loading&&folder===current)return loading
 current=folder
 const texture=src=>decode(src.replace('./assets/road','./assets/'+folder+'road').replace('./assets/rock','./assets/'+folder+'rock'))
 return loading=Promise.all(files.map(texture))
 .then(async images=>{
    [roadBase,roadNormal,roadRough,rockBase]=images
    try{const ref='PBR_CLOUDS_HDR';sky=ref.startsWith('./assets/')?await decode(ref):decodeSky(ref)}catch(e){console.warn('Sky fallback',e)}
 })
}
