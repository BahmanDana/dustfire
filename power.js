const white=0xffffff,black=0x0b0e11,gunmetal=0x272d34,titanium=0x6a7074,chrome=0x9ca5ab
const signs=[-1,1],tau=Math.PI*2
const paint=[0xd86a25,0x765084,0x315e6d,0x1e6858,0xa23418,0x9c6a37,0x3f5069,0xa02739,0x635e36,0x505562,0x514b43,0x996227,0x284fa0,0x7f93a0,0x67479a,0x9b4726,0x507330]
const power=[0xff731c,0xbd62ff,0x26dcff,0x55ffe0,0xff3d0c,0xffae35,0x578eff,0xff233a,0x9ffc4e,0xffd261,0xff8736,0xffbe38,0x498aff,0x8febff,0xd78fff,0xff5634,0xa9ff41]
export const finishFor=index=>paint[index]??paint[0]
export const glowFor=index=>power[index]??power[0]

export function accessory(kind,hero,casing,lit,strip,armor){
  const n=hero?14:7,accent=finishFor(kind)
  const tube=(layer,color,x,y,a,b,r,R=r)=>layer.tube(color,[x,y,a],[x,y,b],r,n,R)
  function collar(x,y,z,r){
    tube(casing,titanium,x,y,z+.03,z,r)
    tube(lit,white,x,y,z,z-.021,r*.941)
    tube(casing,black,x,y,z-.021,z-.029,r*.751)
  }
  function hoop(layer,color,x,y,z,r,d,vertical=false){
    const p=(j,a=tau*j/n)=>[x+r*Math.cos(a),y+(vertical?r*Math.sin(a):0),z+(vertical?0:r*Math.sin(a))]
    for(let i=0;i<n;i++)layer.tube(color,p(i),p(i+1),d,5,d,false)
  }
  for(const s of signs){
    const x=s*.367
    armor(casing,gunmetal,[[.274,x,.033,.171,.144,.034],[-.117,x,.049,.189,.232,.054],[-.363,x,.046,.131,.163,.027]])
    lit.box(white,x,.054,.286,.107,.041,.013)
  }
  if(kind===5||kind===15){
    // Guided tubes use a staggered honeycomb, cluster pods use a square rack.
    for(const s of signs){
      const x=s*.407
      armor(casing,accent,[[-.527,x,.109,.339,.329,.082],[.224,x,.104,.334,.331,.089]])
      armor(casing,black,[[-.551,x,.106,.315,.312,.046],[-.506,x,.107,.301,.303,.037]])
      const slots=kind===5?7:4
      for(let j=0;j<slots;j++){
        const a=j*(kind===5?tau/6:tau/4)+.785,d=j===6?0:.094
        const u=x+Math.sin(a)*d,v=.111+Math.cos(a)*d,r=kind===5?.041:.061
        tube(casing,titanium,u,v,-.511,-.624,r)
        tube(lit,white,u,v,-.624,-.641,r*.94)
        tube(casing,0x15191d,u,v,-.641,-.646,r*.85)
        if(kind===5)tube(casing,0xc58245,u,v,-.646,-.756,r*.748,.009)
        else tube(casing,0x863125,u,v,-.646,-.682,r*.73,.029)
        tube(casing,gunmetal,u,v,.219,.242,r)
      }
      for(let i=0;i<5;i++)casing.box(0x1a2027,x,.28,-.401+i*.106,.184,.023,.042)
    }
  }else if(kind===6||kind===13){
    // Pressure vessel and ceramic baffles, with visible coolant between them.
    for(const s of signs){
      const x=.295*s
      tube(lit,white,x,.132,.179,-.963,.097)
      for(let i=0;i<7;i++){
        const z=.139-i*.164
        tube(casing,i%2?titanium:accent,x,.132,z,z-.104,.128)
        tube(casing,black,x,.132,z-.077,z-.095,.137)
      }
      collar(x,.132,-.993,.131)
      if(kind===6){
        tube(lit,white,x,.132,-1.024,-1.157,.054,.083)
        tube(casing,titanium,x,.132,-1.151,-1.259,.107,.128)
        collar(x,.132,-1.271,.131)
      }else{
        for(let j=0;j<6;j++){
          const a=tau*j/6
          const p=[x+.088*Math.cos(a),.132+.088*Math.sin(a),-1.024]
          const q=[x+.148*Math.cos(a),.132+.148*Math.sin(a),-1.212-(j%2)*.104]
          casing.tube(chrome,p,q,.029,5,.014)
          lit.tube(white,q,[q[0],q[1],q[2]-.069],.019,5,.002)
        }
      }
    }
  }else if(kind===7){
    const y=.223
    tube(casing,black,0,y,.181,-1.351,.09)
    for(let j=0;j<5;j++)tube(casing,j===2?accent:titanium,0,y,-.211-.218*j,-.291-.218*j,.128)
    tube(casing,gunmetal,0,y,-1.197,-1.489,.117,.148)
    collar(0,y,-1.494,.147)
    tube(lit,white,0,y,-1.529,-1.543,.076)
    for(const s of signs){
      casing.box(accent,s*.158,.247,-.511,.067,.111,1.176)
      lit.box(white,s*.158,.309,-.536,.028,.017,1.153)
    }
  }else if(kind===8){
    armor(casing,accent,[[-.27,0,.307,.236,.127,.046],[.219,0,.307,.311,.147,.05]])
    casing.box(black,0,.222,0,.117,.181,.172)
    for(const s of signs)for(const e of signs){
      const x=.401*s,z=e*.293
      casing.tube(black,[0,.299,0],[x,.302,z],.033,7)
      hoop(casing,gunmetal,x,.338,z,.169,.018)
      casing.tube(chrome,[x,.279,z],[x,.359,z],.037,7)
      casing.box(black,x,.363,z,.289,.011,.036)
      lit.tube(white,[x,.36,z],[x,.382,z],.034,7)
    }
  }else if(kind===9){
    casing.tube(black,[0,.124,.023],[0,.302,.023],.09,12)
    hoop(casing,titanium,0,.359,.081,.224,.031,true)
    hoop(lit,white,0,.359,.072,.149,.014,true)
    for(let j=0;j<8;j++){
      const a=j*tau/8
      casing.tube(gunmetal,[0,.367,.209],[Math.cos(a)*.227,.359+Math.sin(a)*.227,.077],.022,5)
    }
    lit.tube(white,[0,.359,-.121],[0,.359,.246],.035,9)
    for(const s of signs)casing.tube(black,[s*.319,.133,.178],[s*.404,.609,.302],.021,5,.009)
  }else if(kind===10){
    for(const s of signs){
      const x=s*.326
      for(let j=0;j<6;j++){
        const a=tau*j/6,u=x+.078*Math.cos(a),v=.05+.078*Math.sin(a)
        tube(casing,titanium,u,v,-.342,-1.239,.031)
        tube(casing,black,u,v,-1.239,-1.25,.023)
      }
      for(const z of [-.409,-.818,-1.113]){
        tube(casing,gunmetal,x,.05,z,z-.071,.131)
        tube(lit,white,x,.05,z-.058,z-.073,.137)
      }
      tube(casing,accent,x,.05,-.332,.251,.161)
    }
  }else if(kind===11){
    for(const s of signs){
      const x=s*.367
      for(let j=0;j<4;j++){
        const y=.004+j*.071
        casing.tube(j%2?accent:gunmetal,[x,y,-.031],[x,y+.055,-.031],.153,n)
        lit.tube(white,[x,y+.055,-.031],[x,y+.066,-.031],.124,n)
      }
      casing.tube(black,[x,.278,-.031],[x,.319,-.031],.109,n)
    }
  }else if(kind===12||kind===14){
    for(const s of signs){
      const x=.321*s
      const rings=kind===12?3:2
      for(let j=0;j<rings;j++){
        if(kind===12){
          hoop(casing,accent,x,.162+j*.079,-.139,.183-j*.014,.031)
          hoop(lit,white,x,.164+j*.079,-.14,.161-j*.014,.014)
        }else{
          hoop(casing,gunmetal,x,.125,-.369-.117*j,.193+j*.019,.035,true)
          hoop(lit,white,x,.125,-.399-.116*j,.18+j*.019,.018,true)
        }
      }
      tube(casing,accent,x,.126,.249,-.511,.092)
      collar(x,.126,-.517,.088)
    }
  }else{
    for(const s of signs){
      tube(casing,accent,s*.324,.053,.147,-.565,.117)
      for(const e of signs){
        const points=[[s*.284,.07+e*.055,-.411],[s*.451,.104+e*.124,-.609],[s*.433,.12+e*.173,-.879],[s*.234,.072+e*.132,-1.137]]
        strip(casing,gunmetal,points,.051,8)
        strip(lit,white,points.map(p=>[p[0],p[1]+e*.038,p[2]]),.016,6)
        casing.tube(chrome,points[3],[s*.136,.083+e*.089,-1.344],.047,7,.003)
      }
    }
  }
}

export function extendedPlates(level,bike,x,y,len,z0,s,panel,light,trim){
  const xx=s*(x+.175),span=len*1.786,d=bike?.086:.148
  if(level===4){
    for(let i=0;i<5;i++){
      const z=z0+span*(i-2)/5
      panel.box(i%2?0xa9a59a:0xc2bdb2,xx,y,z,.041,d*1.28,span*.177)
    }
  }else if(level===5){
    panel.tube(0x132627,[xx,y-.04,z0-len],[xx,y-.04,z0+len],.039,8)
    for(let i=0;i<8;i++){
      const z=z0+span*(i-3.5)/8
      panel.tube(0x397275,[xx,y-.04,z],[xx,y-.04,z+.039],.064,8)
    }
  }else if(level===6){
    for(const v of [-1,0,1])panel.tube(0x966247,[xx,y+d*v*.48,z0-len],[xx,y+d*v*.48,z0+len],.023,8)
  }else if(level===7){
    const n=bike?3:7
    for(let i=0;i<n;i++){
      const z=z0+span*(i-(n-1)*.5)/n
      panel.tube(0x9d9890,[xx,y,z],[xx+s*(bike?.119:.241),y+.013,z-.043],bike?.039:.078,6,.007)
    }
  }else if(level===8){
    for(let i=0;i<5;i++){
      const z=z0+span*(i-2)/5
      panel.tube(0x1e3e30,[xx,y-d*.686,z],[xx,y+d*.686,z],.039,8)
      light.tube(white,[xx,y-d*.34,z],[xx,y+d*.34,z],.043,8)
    }
  }else if(level===9){
    panel.box(0x332917,xx,y,z0,.073,d*1.663,span)
    for(const e of signs)panel.box(0xab844b,xx+s*.046,y+e*d*.668,z0,.035,.038,span)
    for(let i=0;i<4;i++)panel.box(trim,xx+s*.052,y,z0+span*(i-1.5)/4,.049,d*.93,span*.16)
  }
}
