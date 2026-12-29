import * as T from 'three'
import {sun} from './sky.js'

// Three's PCF-soft kernel stays in use on auto. High uses blocker search and
// a contact-hardening spiral filter for the single orthographic key light.
const kernel=`
 vec2 disk=vec2(1.,0.);
 mat2 rotateDisk=mat2(-.73737,.67549,-.67549,-.73737);
 float average=0.,blockers=0.;
 for(int i=0;i<8;i++){
   vec2 offset=disk*(sqrt(float(i)+.5)*1.62)/shadowMapSize;
   float sampleZ=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+offset));
   if(sampleZ<shadowCoord.z-.004){blockers+=1.;average+=sampleZ;}
   disk=rotateDisk*disk;
 }
 float gap=blockers<.5?0.:max(0.,shadowCoord.z-average/blockers);
 float radius=min(5.2,1.14+gap*71.);
 float visibility=0.;
 for(int i=0;i<16;i++){
   float scale=sqrt((float(i)+.5)/16.);
   vec2 off=disk*(radius*scale)/shadowMapSize;
   visibility+=texture2DCompare(shadowMap,shadowCoord.xy+off,shadowCoord.z-.00029*radius*scale);
   disk=rotateDisk*disk;
 }
 shadow=visibility/16.;
 float border=max(abs(shadowCoord.x-.5),abs(shadowCoord.y-.5));
 shadow=mix(shadow,1.,smoothstep(.45,.5,border));
`
export function installShadows(){
 const src=T.ShaderChunk.shadowmap_pars_fragment
 const start='#if defined( SHADOWMAP_TYPE_PCF )',end='#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'
 if(src.indexOf(start)>=0&&src.indexOf(end)>src.indexOf(start)){
    T.ShaderChunk.shadowmap_pars_fragment=src.slice(0,src.indexOf(start)+start.length)+kernel+src.slice(src.indexOf(end))
 }
}
const vertical=new T.Vector3(0,1,0),right=new T.Vector3(),up=new T.Vector3()
export function aimLight(light,x,z,direction=sun){
 right.crossVectors(vertical,direction).normalize()
 up.crossVectors(direction,right)
 const t=light.target.position.set(x,0,z)
 const step=2*light.shadow.camera.right/light.shadow.mapSize.x
 for(const axis of [right,up]){
    const a=axis.dot(t)
    t.addScaledVector(axis,Math.round(a/step)*step-a)
 }
 light.position.copy(t).addScaledVector(direction,110)
}
