import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// A repeatable brushed epoxy finish with fine aggregate, pitting and long
// trowel marks. Mipmaps keep the surface quiet during a camera orbit.
function enamel(){
 let s=543217
 const rand=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
 const size=512,field=new Uint8Array(size*size)
 for(let i=0;i<field.length;i++)field[i]=rand()*255
 const tex=new T.DataTexture(field,size,size,T.RedFormat)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true
 tex.repeat.set(28,28);tex.anisotropy=4;tex.needsUpdate=true
 return tex
}
// A separate enclosed vehicle bay. Geometry stays still while the orbit camera moves.
export function buildStudio(scene) {
 const paint = (color,roughness=.54,metalness=.46)=>new T.MeshStandardMaterial({color,roughness,metalness})
 const luminous=(color,f)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(f)})
 const shell=paint(0x1d2126,.6,.36),frame=paint(0x5b636b,.34,.8),black=paint(0x090c13,.53),stripe=paint(0xc3491a),lit=luminous(0xd0eaff,4.8),hot=luminous(0xff490f,5.1)
 const soft=luminous(0xe1edff,5.7),pearl=luminous(0xfff0d8,4.4),alloy=paint(0x8c949b,.34,.75)
 const batches=new Map()
 const inspection=luminous(0x9abdec,2.52)
 function box(mat,x,y,z,w,h,d,yaw=0) {
   const shape=new T.BoxGeometry(w,h,d)
   shape.rotateY(yaw);shape.translate(x,y,z)
   if(!batches.has(mat))batches.set(mat,[])
   batches.get(mat).push(shape)
 }
 const floor=paint(0x4c5052,.368,.29)
 const noise=enamel()
 floor.bumpMap=noise;floor.bumpScale=.00089
 shell.bumpMap=noise;shell.bumpScale=.004
 floor.onBeforeCompile=shader=>{
   shader.uniforms.aggregate={value:noise}
   shader.vertexShader='varying vec2 worldXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nworldXZ=(modelMatrix*vec4(position,1.)).xz;')
   shader.fragmentShader='varying vec2 worldXZ;uniform sampler2D aggregate;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
     float grain=texture2D(aggregate,worldXZ*.32).r;
     float coarse=texture2D(aggregate,worldXZ*.014).r;
     float streak=texture2D(aggregate,worldXZ*vec2(.119,.0017)).r;
     float joint=texture2D(aggregate,worldXZ*.0018).r;
     float roadWet=.53+.13*grain+.094*coarse+.067*streak;
     float r=length(worldXZ);
     vec2 grid=abs(fract(worldXZ*.25)-.5);
     float cut=smoothstep(.0007,.003,min(grid.x,grid.y));
     float spot=1.-smoothstep(3.71,3.76,r);
     float track=abs(abs(worldXZ.x)-.924)+(coarse-.5)*.032;
     float rubber=(1.-smoothstep(.096,.178,track))*smoothstep(.33,.86,streak)*smoothstep(.67,1.3,abs(worldXZ.y));
     diffuseColor.rgb*=mix(vec3(.23,.275,.315),vec3(.87,.914,.98),spot);
     diffuseColor.rgb*=(.62+.23*grain+.21*coarse+.16*streak+.16*joint-.29*rubber)*mix(.39,1.,cut);
     roadWet*=mix(.3,1.,cut)*(1.-.44*rubber);
     float gap=1.-smoothstep(.014,.028,abs(r-3.76));
     diffuseColor.rgb*=1.-.88*gap;roadWet*=1.-gap;
     if(abs(r-3.85)<.016)diffuseColor.rgb=vec3(.35,.38,.41);
     if(abs(r-3.96)<.032&&fract(atan(worldXZ.x,worldXZ.y)*8.276)<.62)diffuseColor.rgb=vec3(.48,.137,.031);
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=clamp(.27+.099*coarse+.054*grain+.047*joint+.12*rubber-.07*spot,.23,.68);
   `)
 }
 const ground=new T.Mesh(new T.PlaneGeometry(60,60),floor)
 ground.rotation.x=-Math.PI*.5;ground.position.y=-.018;ground.receiveShadow=true;scene.add(ground)
 for(let s of [-1,1]){
    box(shell,0,4,12.5*s,29,8,.35)
    box(shell,14*s,4,0,.4,8,25)
    for(let i=-6;i<=6;i++){
      const x=i*2.15
      box(black,x,3.91,s*12.23,.04,7.9,.13)
      box(frame,x,4,s*12.09,.12,7.9,.17)
      if(i%3===0){
        box(frame,x,1.77,s*11.74,.19,3.54,.18)
        box(hot,x,1.95,s*11.62,.055,2.7,.04)
      }
    }
    for(let i=-5;i<=5;i++){
      box(black,s*13.4,4,i*2.29,.6,8,.28)
      box(frame,s*13,4,i*2.29,.15,8,.33)
      box(lit,s*12.88,3.8,i*2.29,.04,1.2,.073)
    }
    for(let j=0;j<20;j++){
      box(j%4===0?frame:black,0,.53+j*.185,s*12.11,26,.058,.15)
      box(black,s*13.51,1.1+j*.14,0,.19,.076,26)
    }
    for(let i=-3;i<=3;i++){
      box(frame,i*3.86,5.08,s*11.7,3.74,.41,.42)
      box(lit,i*3.86,4.98,s*11.43,3.46,.08,.08)
      box(black,s*5.2,5.86,i*3.1,.71,.24,2.92)
      box(lit,s*5.2,5.71,i*3.1,.49,.09,2.71)
      box(black,0,6.65,i*3.1,28,.32,.28)
      box(black,s*13.23,1.07,i*3.2,.41,.4,3.15)
      box(hot,s*12.87,1.13,i*3.2,.076,.056,3.12)
    }
    box(stripe,0,1.01,s*11.99,27,.19,.09)
    box(black,0,.41,s*11.98,27,.8,.2)
    box(black,0,4.34,s*11.92,27,.3,.36)
    box(black,s*13,4.34,0,.39,.33,24)
    box(black,s*4.8,0,0,.17,.008,24)
    box(frame,s*4.94,0,0,.053,.012,24)
    for(let z=-30;z<=30;z++)box(frame,s*4.8,.01,z*.38,.17,.01,.042)
 }
 box(black,0,7.5,0,28,.4,25)
 // Baffled ceiling panels and long rim lights draw continuous highlights
 // over the bonnet and fenders as the car turns relative to the camera.
 for(const side of [-1,1]){
   for(let j=-1;j<=1;j++){
    const z=j*2.52
    box(black,side*1.42,5.95,z,2.68,.22,2.49)
    box(side<0?soft:pearl,side*1.42,5.83,z,2.56,.058,2.38)
    box(frame,side*2.87,5.94,z,.086,.36,2.5)
    for(let i=0;i<3;i++)box(frame,side*(.91+i*.49),6.31,z,.04,.68,.04)
   }
   box(black,side*3.59,5.12,0,.66,.42,7.44)
   box(soft,side*3.59,4.89,0,.51,.063,7.25)
   // Suspended power rails and fluorescent service strips.
   for(let a=-3;a<=3;a++){
     box(frame,side*6.37,5.61,a*2.82,.095,1.98,.095)
     box(black,side*6.37,4.64,a*2.82,.38,.21,2.68)
     box(a%2===0?pearl:lit,side*6.37,4.527,a*2.82,.286,.041,2.57)
   }
   for(let j=0;j<4;j++){
     box(alloy,side*(7.26+j*.38),6.06,0,.2,.24,24)
     box(black,0,6.91,side*(8.4+j*.48),27,.22,.21)
   }
   for(let x=-5;x<=5;x++){
     box(frame,x*2,4.02,side*11.83,.078,.34,.13)
     box(black,x*2,.68,side*11.71,1.98,.16,.28)
     for(let k=0;k<4;k++)box(alloy,x*2-.65+k*.45,.67,side*11.56,.032,.032,.022)
   }
   // Set the far inspection hatches into broad brushed metal surrounds.
   for(const z of [-6.6,6.6]){
     box(frame,side*12.61,1.88,z,.29,3.78,4.42)
     box(black,side*12.34,1.79,z,.34,3.58,4.22)
     for(let a=0;a<15;a++)box(shell,side*12.12,.14+a*.219,z,.18,.197,3.93)
     box(hot,side*12.11,3.55,z,.05,.058,4.07)
     box(lit,side*12.11,3.81,z,.05,.107,2.64)
   }
   for(const z of [-2.75,2.75]){
     box(black,side*11.72,2.15,z,.26,4.3,1.99)
     box(inspection,side*11.57,2.19,z,.026,3.71,1.62)
     for(let i=0;i<15;i++)box(black,side*11.49,.427+i*.252,z,.13,.076,1.66)
     for(let j of [-1,1])box(frame,side*11.42,2.19,z+j*.835,.11,3.93,.038)
   }
 }
 for(let side of [-1,1]){
   const x=side*6.66,z=side*6.66
   box(black,x,1.89,z,3.86,3.75,.34,.7854)
   for(let i=-4;i<=4;i++){
     box(i===-4||i===4?hot:inspection,x+i*.272,1.91,z-i*.272,.088,3.17,.41,.7854)
     box(frame,x+i*.272,.287,z-i*.272,.17,.139,.45,.7854)
   }
   for(let i=0;i<7;i++)box(black,x,.47+i*.485,z,3.73,.049,.46,.7854)
 }
 for(let [material,parts] of batches){
   const mesh=new T.Mesh(mergeGeometries(parts),material);scene.add(mesh)
   for(let g of parts)g.dispose()
 }
 function lamp(x,y,z,color,intensity,reach){
   const light=new T.PointLight(color,intensity,reach,2);light.position.set(x,y,z);scene.add(light)
 }
 lamp(-3.4,4.2,-3.4,0xe5f1ff,68,16)
 lamp(3.6,4.6,1.9,0xaccfff,101,19)
 lamp(-3.8,1.9,4.8,0xff541c,64,14)
 lamp(3,2,-5,0xffc297,41,15)
 // Full-power softboxes in the environment capture make clean paint glints.
 // Their louvres cut direct light at the lower driver-level camera height.
 return {ground,obstacles:[],update(){
   inspection.color.setHex(0x9abdec).multiplyScalar(.66)
 }}
}
