// Stable public IDs are shared by the garage, simulations and multiplayer.
// chassis identifies the base wheelbase, suspension and effect anchors.
export const extraCars=[
  {name:'شهاب',en:'METEOR',chassis:2,color:0x146983,hp:152,v:45,a:25,turn:2.46,mass:.94,stats:[10,5,8]},
  {name:'توفان شن',en:'DUSTER',chassis:1,color:0xc08228,hp:212,v:35,a:20,turn:2.13,mass:1.26,stats:[7,8,7]},
  {name:'غراب',en:'RAVEN',chassis:0,color:0x581928,hp:187,v:39,a:20,turn:2.16,mass:1.08,stats:[8,7,7]},
  {name:'گشت‌زن',en:'PATROL',chassis:4,color:0xd9dfe4,hp:191,v:40,a:24,turn:2.71,mass:1.07,stats:[9,7,9]},
  {name:'سراب',en:'MIRAGE',chassis:3,color:0xbc976d,hp:172,v:39,a:21,turn:2.56,mass:.96,stats:[8,6,9]},
  {name:'نگهبان',en:'WARDEN',chassis:5,color:0x323d4d,hp:274,v:33,a:17,turn:1.92,mass:1.62,stats:[7,10,6]},
  {name:'گردباد',en:'CYCLONE',chassis:2,color:0x9ca724,hp:147,v:43,a:24,turn:2.89,mass:.89,stats:[9,5,10]},
  {name:'سندان',en:'ANVIL',chassis:1,color:0x76472a,hp:288,v:29,a:16,turn:1.74,mass:1.83,stats:[6,10,5]},
  {name:'دریانورد',en:'CORSAIR',chassis:3,color:0x1b3666,hp:139,v:47,a:24,turn:2.29,mass:.86,stats:[10,4,8]},
  {name:'کبالت',en:'COBALT',chassis:4,color:0x134fa0,hp:154,v:39,a:23,turn:3.03,mass:.82,stats:[8,5,10]},
  {name:'گاومیش',en:'BISON',chassis:5,color:0x8c9899,hp:294,v:28,a:18,turn:1.79,mass:1.86,stats:[6,10,5]},
  {name:'چنگال',en:'TALON',chassis:0,color:0xbc451c,hp:197,v:37,a:24,turn:2.08,mass:1.14,stats:[8,7,7]},
  {name:'سایه',en:'PHANTOM',chassis:2,color:0x4c285a,hp:130,v:48,a:26,turn:2.43,mass:.85,stats:[10,4,8]},
  {name:'جنگ‌سالار',en:'WARLORD',chassis:5,color:0x39362f,hp:318,v:27,a:15,turn:1.67,mass:2,stats:[5,10,5]},
  {name:'شب‌رو',en:'NIGHTFALL',chassis:6,color:0x252731,hp:126,v:44,a:26,turn:2.84,mass:.46,bike:true,stats:[9,4,10]},
  {name:'توفان',en:'TEMPEST',chassis:7,color:0xe07819,hp:109,v:42,a:28,turn:3.19,mass:.4,bike:true,stats:[9,3,10]},
  {name:'سحابی',en:'NEBULA',chassis:6,color:0x1e8193,hp:104,v:50,a:31,turn:2.59,mass:.44,bike:true,stats:[10,3,9]},
  {name:'مرزبان',en:'RANGER',chassis:7,color:0x52613b,hp:155,v:38,a:24,turn:2.79,mass:.59,bike:true,stats:[8,5,9]}
]

export function baseModel(type){
  return type>=8 ? extraCars[type-8]?.chassis??0 : type
}
