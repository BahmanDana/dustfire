// Schematic previews of the five area-of-effect patterns, viewed from above.
export function firePattern(index){
 const c=['#ff9137','#c08dff','#42def8','#68ffd1','#ff6744'][index]
 const ids=['scatter-shot','electro','pierce','arcs','flame'][index]
 const target=(x,y,r=0)=>'<g transform="translate('+x+' '+y+') rotate('+r+')"><rect x="-5" y="-10" width="10" height="20" rx="3" fill="#121921" stroke="#ffd8d2" stroke-width="1"/><path d="M-4 -5H4L3 -1H-3ZM-3 5H3V7H-3Z" fill="#dedede"/><path d="M-8 -7V-13H-2M8 -7V-13H2M-8 7V13H-2M8 7V13H2" stroke="#fc6444" fill="none"/></g>'
 const car=y=>'<g transform="translate(125 '+y+')"><path d="M-8 -7L-5 -14H5L8 -7V13H-8Z" fill="#ecf1f5"/><path d="M-6 -5H6L4 -1H-4ZM-5 5H5V9H-5Z" fill="#212b35"/><path d="M-5 -21L0 -26L5 -21" stroke="#fff" stroke-width="2" fill="none"/></g>'
 let s='<svg viewBox="0 0 250 157" aria-hidden="true"><defs><pattern id="grid'+ids+'" width="19" height="19" patternUnits="userSpaceOnUse"><path d="M19 0H0V19" stroke="#c6defd" stroke-opacity=".14" fill="none"/></pattern><linearGradient id="'+ids+'" x2="0" y2="1"><stop stop-color="'+c+'" stop-opacity=".04"/><stop offset="1" stop-color="'+c+'" stop-opacity=".72"/></linearGradient></defs><rect width="250" height="157" fill="url(#grid'+ids+')"/><g stroke="'+c+'" fill="none">'
 if(index===0){
   s+='<path d="M125 110L87 20Q125 4 163 20Z" fill="url(#'+ids+')"/>'
   for(let j=0;j<10;j++)s+='<path d="M125 110L'+(92+j*7.3)+' '+(21+j%3*13)+'" stroke-dasharray="3 '+(j%3+4)+'"/>'
   s+='</g>'+target(111,38,12)+target(141,27,-16)+car(130)
 }else if(index===1){
   for(const radius of [18,31,46,61])s+='<circle cx="125" cy="79" r="'+radius+'" fill="'+c+'" fill-opacity=".08" stroke-opacity=".87" stroke-width="'+(radius===46?2:.8)+'"/>'
   s+='<path d="M101 61L94 68L100 67L91 79M143 103L150 96L146 96L155 85" stroke-width="2"/></g>'+target(78,56,17)+target(158,43,-16)+target(153,114,42)+car(79)
 }else if(index===3){
   s+='<path d="M125 108L112 91L120 89L96 72L100 67L90 58L114 52L112 47L144 34L140 49L149 48L149 62L166 75" stroke-width="8" opacity=".21"/><path d="M125 108L112 91L120 89L96 72L100 67L90 58L114 52L112 47L144 34L140 49L149 48L149 62L166 75" stroke-width="3"/><path d="M112 47L103 38L108 38L98 28M149 62L161 58L159 64L180 61"/></g>'+target(90,58,14)+target(144,34,-8)+target(166,75,27)+car(130)
 }else if(index===4){
   s+='<path d="M125 110Q75 79 82 43L97 55Q94 39 111 27L113 48Q134 41 133 16Q162 25 153 50L168 34Q178 70 125 110Z" fill="url(#flame)"/><path d="M125 109Q91 62 108 57L115 65L131 41L139 64L151 58Q152 70 125 109Z" fill="#ffb02c"/><path d="M125 109L116 72L126 82L134 64Z" fill="#fff"/></g>'+target(102,45,19)+target(147,42,-8)+car(130)
 }else s+='<path d="M125 4V108" stroke-width="15" opacity=".17"/><path d="M125 4V108" stroke-width="5"/><path d="M125 4V108" stroke="#fff" stroke-width="2"/></g>'+target(124,29,-5)+target(128,70,12)+car(130)
 return s+'</svg>'
}
