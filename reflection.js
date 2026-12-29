import * as T from 'three'

// A reflected camera sees geometry above the horizontal road plane. Its buffer
// is projected in world space, including on frames that reuse the previous pass.
const roadHeight=-.018
const up=new T.Vector3(0,1,0),look=new T.Vector3()
export class RoadReflection {
 constructor(world){
   this.world=world
   this.camera=new T.PerspectiveCamera()
   this.target=new T.WebGLRenderTarget(1,1,{
     type:world.floatColor?T.HalfFloatType:T.UnsignedByteType,
     colorSpace:T.LinearSRGBColorSpace,depthBuffer:true
   })
   this.target.texture.name='Wet asphalt • planar radiance'
   this.frame=0
   this.matrix=new T.Matrix4()
   this.sample={value:this.target.texture}
   this.projections=[new T.Matrix4(),new T.Matrix4()]
   this.facings=[new T.Vector3(),new T.Vector3()]
   this.hidden=[]
   this.strength={value:0}
   this.clock={value:0}
   this.darkness={value:0};this.detail={value:false}
   const mesh=this.mesh=world.arena.ground
   if(!mesh)return
   const mat=mesh.material,compile=mat.onBeforeCompile
   this.compile=compile
   mat.onBeforeCompile=(shader,renderer)=>{
     compile.call(mat,shader,renderer)
     Object.assign(shader.uniforms,{
       mirrorVP:{value:this.matrix},reflectionColor:this.sample,
       mirrorAmount:this.strength,mirrorClock:this.clock,wetNight:this.darkness,wetDetail:this.detail,
       fallingRain:{value:world.weather===1},studioFloor:{value:world.map===-1}
     })
     shader.fragmentShader='uniform mat4 mirrorVP; uniform sampler2D reflectionColor; uniform float mirrorAmount,mirrorClock,wetNight;uniform bool fallingRain,studioFloor,wetDetail;\n'+shader.fragmentShader
     shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       if(roadWet>.006 && mirrorAmount>.0) {
         vec3 flatPoint=vec3(worldXZ.x,-.018,worldXZ.y);
         vec4 projected=mirrorVP*vec4(flatPoint,1.);
         vec2 mirrorUV=projected.xy/max(.01,projected.w)*.5+.5;
         vec3 wn=inverseTransformDirection(normal,viewMatrix);
         float fresnel=pow(1.-clamp(dot(normalize(cameraPosition-flatPoint),wn),0.,1.),4.);
         vec2 margin=min(mirrorUV,1.-mirrorUV);
         float fade=smoothstep(.002,.047,min(margin.x,margin.y));
         vec2 uv=mirrorUV+wn.xz*vec2(.020,.036);
         if(fallingRain){
           // Expanding rings in puddles break up wet reflections near the wheels.
           vec2 cell=worldXZ*2.7;
           float seed=fract(dot(floor(cell),vec2(.51291,.31771)));
           vec2 local=fract(cell)-.5+vec2(.22,-.29)*(seed-.5);
           float age=fract(mirrorClock*2.16+seed*3.13);
           float radius=length(local);
           float wave=sin(62.*(radius-age*.48))*exp(-abs(radius-age*.48)*23.);
           uv+=local*wave*(1.-age)*.046*(1.-smoothstep(8.,25.,distance(flatPoint,cameraPosition)));
         }
         float blur=.001+roughnessFactor*.006;
         if(studioFloor)blur*=1.33;
         if(!studioFloor){
           // Broken films of standing water retain long vertical lights.
           float puddle=sin(dot(worldXZ,vec2(4.79,1.63))+.9*sin(worldXZ.y*5.7));
           float facet=sin(9.2*worldXZ.x+27.*worldXZ.y+3.1*puddle);
           uv.y+=puddle*.00092+facet*.00061;
           blur*=1.12+.79*wetNight+.093*facet;
         }
         vec3 bounced=texture2D(reflectionColor,uv).rgb*.5;
         bounced+=.25*(texture2D(reflectionColor,uv+vec2(.3,1.)*blur).rgb+
                       texture2D(reflectionColor,uv-vec2(.3,1.)*blur).rgb);
         if(studioFloor){
           vec2 offset=vec2(1.34,.42)*blur;
           bounced=.62*bounced+.19*(texture2D(reflectionColor,uv+offset).rgb+texture2D(reflectionColor,uv-offset).rgb);
         }else if(wetDetail){
           vec2 axis=vec2(.136,2.77)*blur;
           vec3 farTaps=texture2D(reflectionColor,uv+axis).rgb+texture2D(reflectionColor,uv-axis).rgb;
           bounced=mix(bounced,farTaps*.5,.221);
         }
         float factor=roadWet*fade*mirrorAmount*(.21+.53*fresnel);
         if(!studioFloor){
           float bright=smoothstep(.31,1.18,max(bounced.r,max(bounced.g,bounced.b)));
           factor*=1.+wetNight*(.18+.36*bright);
           factor=min(.82,factor);
         }
         outgoingLight=mix(outgoingLight,min(bounced,vec3(3.2))*vec3(.87,.94,1.),factor);
       }
       #include <opaque_fragment>`)
   }
   mat.needsUpdate=true
 }
 dispose(){
   if(this.mesh)this.mesh.material.onBeforeCompile=this.compile
   this.second?.dispose()
   this.target.dispose()
 }
 resize(){
   const w=this.world,q=w.quality
   const x=w.bufferWidth||1,y=w.bufferHeight||1
   const f=Math.min(q===2?.52:w.split?.3:.36,(q===2?1024:585)/Math.max(x,y))
   this.target.setSize(q>0?Math.round(x*f)||1:1,q>0?Math.round(y*f)||1:1)
   // On automatic quality, keep independent mirror buffers so one of the
   // two split-screen views can reuse its last projected image each frame.
   if(w.split&&q===1){
     this.second??=this.target.clone()
     this.second.setSize(this.target.width,this.target.height)
   }else{
     this.second?.dispose()
     this.second=null
   }
   this.sample.value=this.target.texture
   this.frame=0
 }
 render(cam=this.world.cam,index=0){
   const {renderer,scene,sky,quality,mode,spots,scale,split,views,climate}=this.world
   this.clock.value=this.world.t
   this.darkness.value=this.world.darkness
   this.detail.value=quality===2||quality===1&&!split&&scale>.91
   if(!this.mesh||quality===0||!this.world.reflect||quality===1&&scale<(split?.86:.68)){
     this.strength.value=0;this.frame=0;return
   }
   const target=index&&this.second?this.second:this.target
   const frame=this.frame
   if(!split||index===1)this.frame++
   this.sample.value=target.texture
   cam.getWorldDirection(look)
   const facing=this.facings[index]
   if(frame>0&&frame%2!==index&&quality===1&&mode==='game'&&facing.dot(look)>.945){
     this.matrix.copy(this.projections[index])
     return
   }
   facing.copy(look)
   const mirror=this.camera
   mirror.position.copy(cam.position);mirror.position.y=2*roadHeight-cam.position.y
   mirror.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(up).negate()
   look.reflect(up).add(mirror.position)
   mirror.lookAt(look)
   mirror.projectionMatrix.copy(cam.projectionMatrix)
   // View offsets used by the garage are horizontal and vertical.
   mirror.projectionMatrix.elements[9]*=-1
   mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
   mirror.near=cam.near;mirror.far=cam.far;mirror.updateMatrixWorld()
   this.matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   this.projections[index].copy(this.matrix)
   const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate
   const hidden=this.hidden
   const hide=g=>{if(g?.visible){g.visible=false;hidden.push(g)}}
   try{
     hide(this.mesh)
     hide(climate?.group)
     for(const g of spots)hide(g)
     if(quality===1)for(const {group} of views){
       if(group.position.distanceToSquared(cam.position)>85**2)hide(group)
     }
     sky?.position.copy(mirror.position)
     renderer.shadowMap.autoUpdate=false
     renderer.setRenderTarget(target)
     renderer.render(scene,mirror)
     this.strength.value=1
   }finally{
     renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=auto
     sky?.position.copy(cam.position)
     for(const g of hidden)g.visible=true
     hidden.length=0
   }
 }
}
