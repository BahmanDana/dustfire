import {writeFileSync} from "node:fs"
import * as T from "three"
// Authored METEOR GT widebody panels for the v6 V-platform, glTF 2.0.
// The part origins, fender clearances and wing mounts follow the simulation's metre grid.
const materials = [
  ["Polyurethane paint",[.026,.156,.205,1],.54,.21],
  ["Satin composite",[.014,.016,.019,1],.25,.36],
  ["Signal orange",[1,.095,.006,1],.29,.21],
  ["Brushed leading edge",[.161,.171,.179,1],.87,.251]
].map(([name,baseColorFactor,metallicFactor,roughnessFactor])=>({name,doubleSided:true,pbrMetallicRoughness:{baseColorFactor,metallicFactor,roughnessFactor}}))
const doc={asset:{version:"2.0",generator:"Dustfire coachworks"},scene:0,scenes:[{nodes:[]}],materials,
  nodes:[],meshes:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]}
let data=Buffer.alloc(0)
function accessor(a,type,target){
  const n=type==="VEC3"?3:1
  const p={buffer:0,byteOffset:data.length,byteLength:a.byteLength,target}
  const index=doc.bufferViews.push(p)-1
  data=Buffer.concat([data,Buffer.from(a.buffer,a.byteOffset,a.byteLength),Buffer.alloc((4-a.byteLength%4)%4)])
  const lo=Array(n).fill(Infinity),hi=Array(n).fill(-Infinity)
  for(let i=0;i<a.length;i++){
    lo[i%n]=Math.min(lo[i%n],a[i]);hi[i%n]=Math.max(hi[i%n],a[i])
    if(!Number.isFinite(a[i]))throw Error("Nonfinite surface")
  }
  return doc.accessors.push({bufferView:index,count:a.length/n,type,componentType:a instanceof Float32Array?5126:5123,min:lo,max:hi})-1
}
const panels=new Map()
function patch(name,material,across,along,surface,hint){
  const key=name+material
  if(!panels.has(key))panels.set(key,{name,material,p:[],ix:[]})
  const {p,ix}=panels.get(key),first=p.length/3
  const P=(u,v)=>new T.Vector3(...surface(u,v))
  const n=P(.501,.5).sub(P(.499,.5)).cross(P(.5,.501).sub(P(.5,.499)))
  const neg=n.dot(new T.Vector3(...hint))<0
  for(let i=0;i<=across;i++)for(let j=0;j<=along;j++){
    const u=i/across,v=j/along
    p.push(...surface(u,v))
    if(i&&j){
      const a=first+i*(along+1)+j,b=a-1,c=a-along-1,d=c-1
      ix.push(...(neg?[d,c,b,b,c,a]:[d,b,c,b,a,c]))
    }
  }
}
const pi=Math.PI
for(const s of [-1,1]){
  for(const end of [-1,1]){
    const fender=(u,v)=>{
      const angle=-.25+u*(pi+.5),reach=.451+v*.214
      const x=1.251+.048*Math.sin(v*pi)-.277*v**2+.024*Math.sin(u*pi)
      return [s*x,.392+Math.sin(angle)*reach,1.448*end+Math.cos(angle)*reach]
    }
    patch("Widebody",0,46,8,fender,[s,1,0])
    patch("Widebody",1,46,2,(u,v)=>{const [x,y,z]=fender(u,.001);return [x-s*.101*v,y-.005,z]},[0,-1,0])
    patch("Widebody",2,46,1,(u,v)=>{const [x,y,z]=fender(u,.067+v*.077);return [x+s*.003,y,z]},[s,0,0])
    for(let i=0;i<4;i++){
      patch("Widebody",1,8,2,(u,v)=>{
        const [x,y,z]=fender(.295+i*.045+v*.021,.28+u*.449)
        return [x+s*.012,y+.019+v*.004,z]
      },[s,1,0])
    }
  }
  // Ram air ducts scoop air over the integrated rear wheel skirt.
  patch("Side tunnels",0,12,11,(u,v)=>{
    const x=1.047+.137*u+.156*Math.sin(v*pi)*Math.sin(u*pi)
    const y=.272+u*.022+v*(.154+u*.532)
    return [s*x,y,-.643+1.549*u-.21*u*v]
  },[s,0,0])
  patch("Side tunnels",1,12,10,(u,v)=>[s*(1.145+.088*Math.sin(v*pi)+.122*u),.296+.093*u+v*(.117+.338*u),-.49+u*1.202-.172*v*u],[s,0,0])
  patch("Side tunnels",0,17,5,(u,v)=>[s*(1.105+.14*v+.051*Math.sin(u*pi)),.203+.084*u**4+.032*Math.sin(pi*v),-1.024+2.057*u],[0,1,0])
  patch("Side tunnels",2,17,1,(u,v)=>[s*(1.245+.051*Math.sin(u*pi)),.185+.084*u**4+.021*v,-1.024+2.057*u],[s,0,0])
  for(let j=0;j<2;j++){
    patch("Canards",1,12,5,(u,v)=>[s*(.821+.39*u-.091*v),.261+.216*u**3+.094*j+.105*v**2,-2.62+.332*u*u+.315*v],[0,1,0])
    patch("Canards",2,12,1,(u,v)=>[s*(.821+.39*u),.261+.216*u**3+.094*j-.021*v,-2.62+.332*u*u],[0,0,-1])
  }
  patch("Air dam",0,19,6,(u,v)=>[s*(.855+u*.277+.016*Math.sin(pi*v)),.253+.437*v-.085*u*u,-2.54+.282*u*u+.074*Math.sin(v*pi)],[s,0,-1])
  patch("Tunnel supports",3,6,6,(u,v)=>[s*(.687+.093*v+.029*Math.sin(u*pi)),.876+.564*u,1.938+.308*u+.143*v],[s,0,0])
  patch("Tailplane",0,8,8,(u,v)=>[s*(1.226+.041*v),1.229+.346*v-.069*(1-u)**2,1.887+.572*u+.081*v],[s,0,0])
}
for(const j of [0,1]){
  const wing=(u,v)=>{
    const x=(u-.5)*2.507
    return [x,1.409-.155*j+.047*Math.sin(v*pi)+v*.057+.073*x*x,1.987+.561*v-.085*x*x-.041*j]
  }
  patch("Tailplane",1,32,8,wing,[0,1,0])
  patch("Tailplane",2,32,1,(u,v)=>{const [x,y,z]=wing(u,1);return [x,y-.026*v,z]},[0,0,1])
}
patch("Splitter",1,32,7,(u,v)=>{
  const x=(u-.5)*2.44
  return [x,.144+.066*x**4+.018*Math.sin(pi*v),-2.754+.212*x*x+.456*v]
},[0,1,0])
patch("Splitter",2,32,1,(u,v)=>{
  const x=(u-.5)*2.44
  return [x,.144+.066*x**4-.017*v,-2.754+.212*x*x]
},[0,0,-1])
for(const {name,material,p,ix} of panels.values()){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute("position",new T.Float32BufferAttribute(p,3))
  geometry.setIndex(ix)
  geometry.computeVertexNormals()
  const attributes={POSITION:accessor(geometry.attributes.position.array,"VEC3",34962),NORMAL:accessor(geometry.attributes.normal.array,"VEC3",34962)}
  const indices=accessor(new Uint16Array(ix),"SCALAR",34963)
  const id=doc.meshes.push({name,primitives:[{attributes,indices,material}]})-1
  doc.scenes[0].nodes.push(doc.nodes.push({name,mesh:id})-1)
}
doc.buffers[0].byteLength=data.length
let json=Buffer.from(JSON.stringify(doc),"utf8")
json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
const total=28+json.length+data.length
const word=n=>{const f=Buffer.alloc(4);f.writeUInt32LE(n);return f}
const result=Buffer.concat([word(0x46546c67),word(2),word(total),word(json.length),word(0x4e4f534a),json,word(data.length),word(0x004e4942),data])
writeFileSync(new URL("./bodykits.glb",import.meta.url),result)
console.log(result.length,doc.meshes.length,"meshes")
