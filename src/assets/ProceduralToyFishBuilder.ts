import { BufferGeometry, Float32BufferAttribute } from 'three'
import { FISH_CATALOG_SUMMARY, type FishSpeciesDef } from '../types/contracts'
import { CREAM, GOLD, INK, Paint, Parts, PINE, ROSE } from './Parts'

export const FIRST_CATCH = [
  FISH_CATALOG_SUMMARY[4], FISH_CATALOG_SUMMARY[2], FISH_CATALOG_SUMMARY[3],
  FISH_CATALOG_SUMMARY[1], FISH_CATALOG_SUMMARY[0],
  FISH_CATALOG_SUMMARY[9], FISH_CATALOG_SUMMARY[30],
] as const

function crown(b:Parts,dy=0) {
  const shape=new BufferGeometry(), coords:number[]=[], indices:number[]=[]
  for(let i=0;i<10;i++){
    const a=2*Math.PI*i/10, x=Math.sin(a),z=Math.cos(a)
    const r=i%2 ? .35 : .435
    coords.push(.29*x,0,.29*z,r*x,i%2 ? .205 : .474,r*z)
    const j=i*2,k=(j+2)%20
    indices.push(j,k,j+1,j+1,k,k+1,j+1,k+1,20)
  }
  coords.push(0,.15,0)
  shape.setAttribute('position',new Float32BufferAttribute(coords,3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  b.part(shape,0xffcb43,-.138,.772+dy,.049,1,1,1,.04,.05,.27)
  b.ball(0xff675c,-.186,.904+dy,.377,.076,.084,.05,5,3)
}

function face(b:Parts,w:number,h:number,z:number,bean=false) {
  for (const i of [-1,1]) {
    const eye=bean?.102:.265
    b.ball(bean?INK:0xfffef9,i*w,h,z,eye,eye*1.08,eye*.94,bean?6:8,bean?4:5,bean?Paint.bean:Paint.eye,-.17,i*.19)
  }
}

function toaster(b:Parts,c:number) {
  b.box(c,0,0,0,1.9,1.36,1.15,.26)
  b.box(0xd36184,0,-.55,0,1.77,.32,1.06,.12)
  b.box(INK,0,.685,0,1.52,.04,.54)
  for(const i of [-1,1]) {
    b.box(INK,.61*i,-.78,0,.21,.23,.7)
    b.ball(ROSE,.65*i,-.13,.575,.136,.075,.025,6,3)
    b.ball(0xffdb8b,.34*i,.87,.08*i,.448,.495,.153,8,4,Paint.toast,0,0,-i*.18)
  }
  b.stick(PINE,.93,.12,0,1.18,.12,0,.07)
  b.ball(0x71d2c4,1.17,.12,0,.16,.13,.21,6,3)
  face(b,.4,.09,.58,true)
  b.ball(INK,0,-.07,.59,.092,.098,.035,6,3)
}

function angler(b:Parts,c:number,a:number){
  b.ball(c,0,-.254,0,.43,.472,.365,8,4)
  b.ball(0xffcf9a,0,.37,0,.538,.525,.493,9,5)
  b.ball(PINE,0,.688,-.02,.593,.364,.566,8,4)
  b.ball(c,.012,.671,.44,.594,.086,.284,8,3)
  b.ball(GOLD,0,.877,.423,.139,.129,.075,6,3,Paint.star)
  for(const s of [-1,1]){
    b.ball(INK,s*.198,.378,.451,.065,.09,.056,5,3,Paint.bean)
    b.ball(PINE,s*.187,-.758,.143,.19,.174,.26,6,3)
    b.stick(INK,s*.174,-.479,0,s*.188,-.753,0,.117,.123,6,false)
  }
  b.ball(INK,0,.193,.467,.064,.043,.039,5,3)
  b.box(a,0,-.333,.357,.33,.182,.062)
  // Wave with the free hand. The other hand really holds a rod, line and float.
  b.stick(c,-.297,-.21,0,-.712,.136,0,.151,.093,6,false,15)
  b.ball(CREAM,-.722,.174,0,.149,.143,.136,6,3,15)
  b.stick(c,.319,-.189,0,.627,-.263,.328,.14,.12,6,false)
  b.ball(CREAM,.627,-.26,.322,.127,.122,.129,6,3)
  b.stick(0xeb695e,.516,-.554,.318,1.08,.901,.268,.062,.025,7)
  b.stick(INK,1.08,.901,.268,1.204,.019,.283,.012,.011,4,false)
  b.ball(0xff625a,1.21,.004,.283,.106,.133,.105,6,3,Paint.float)
}

function oddity(b:Parts,f:FishSpeciesDef,c:number,a:number) {
  if(f.id==='pink_toaster') return toaster(b,c)
  if(f.id==='mini_angler_toy') return angler(b,c,a)
  if(f.id==='lonely_sock') {
    b.stick(c,0,.85,0,0,-.28,0,.44,.42,10)
    for(let i=0;i<3;i++){
      const y=.867-.379*i
      b.stick(a,0,y,0,0,y-.167,0,.448,.448,10)
    }
    b.ring(c,0,.89,0,.414,.075,Math.PI/2,0,0,12,4)
    b.ball(c,0,-.34,.42,.44,.38,.78,8,5)
    b.ball(a,0,-.34,.96,.381,.33,.349,6,4)
    face(b,.20,.14,.42,true)
    return
  }
  if(f.id==='tiny_ufo_mug') {
    b.stick(c,0,-.62,0,0,.62,0,.66,.70,16,true,14)
    b.stick(0x905140,0,.612,0,0,.635,0,.682,.676,16)
    b.ring(a,0,.628,0,.69,.057,Math.PI/2,0,0,16,4)
    b.ring(a,.76,0,0,.36,.113,0,0,0,12,5)
    b.ring(PINE,0,-.592,0,.622,.052,Math.PI/2,0,0,10,4)
    face(b,.28,.293,.647,true)
    b.ball(INK,0,.17,.69,.067,.071,.04,5,3)
    return
  }
  if(f.id==='expired_ticket') {
    b.box(c,0,0,0,1.866,1.141,.163,.077,0,0,0,16)
    b.box(a,-.762,0,0,.204,1.129,.176)
    b.box(a,.762,0,0,.204,1.129,.176)
    for(let i=0;i<4;i++) for(const s of [-1,1])
      b.box(CREAM,.678*s,-.369+i*.236,.091,.028,.112,.026)
    face(b,.332,-.334,.112,true)
    b.ball(INK,0,-.368,.116,.067,.071,.04,5,3)
    return
  }
  // The Koi insists this comb is a dorsal fin.
  b.ball(c,0,-.28,0,.648,.62,.65,9,5)
  b.ball(c,0,.424,.183,.504,.524,.489,8,5)
  for(let i=-1;i<=1;i++)
    b.ball(0xf56053,0,.897+.054*i,.143+.144*i,.104,.206,.111,5,3,0,.24)
  b.ball(a,0,.314,.643,.278,.175,.217,7,4,Paint.lips)
  b.ball(0xf76350,0,.091,.608,.095,.152,.073,5,3)
  face(b,.227,.528,.59,true)
  for(let s=-1;s<=1;s+=2){
    b.ball(0xffc33e,s*.58,-.267,.046,.202,.32,.346,6,3,0,-.23,-s*.13,s*.39)
    b.ball(a,s*.269,-.896,.197,.238,.084,.257,6,3)
    b.ball(c,s*.178,-.038,-.549,.161,.247,.305,5,3,0,.62)
  }
}

function octo(b:Parts,c:number,a:number,id:string) {
  b.ball(c,0,.09,0,.91,.89,.83,10,6)
  for(let i=0;i<8;i++){
    const angle=Math.PI*i/4
    b.ball(i%2?c:a,.68*Math.sin(angle),-.55,.68*Math.cos(angle),.255,.29,.45,6,3,0,-.35,angle)
  }
  face(b,.39,.2,.77)
  b.ball(INK,0,-.085,.84,.105,.15,.06,6,3)
  if(id==='noodle_octo'){
    for(let i=0;i<3;i++)b.ring(i%2?a:GOLD,0,.88+i*.115,0,.53-.082*i,.073,1.48,0,.088,i===2?5:6,3)
  }else if(id==='toast_squid'){
    b.ball(0xffcf84,0,.969,0,.613,.454,.13,7,4,Paint.toast,.16,0,.245)
    b.ring(0x7ae7f2,0,.81,.065,.663,.067,1.477,0,.07,9,3)
  }else if(id==='cassette_octo'){
    b.box(a,0,1.026,0,1.031,.454,.414)
    b.box(INK,0,1.065,.205,.835,.251,.069)
    for(const s of [-1,1]) b.stick(CREAM,.24*s,1.06,.227,.24*s,1.06,.262,.094,.094,6)
    b.stick(GOLD,0,1.23,0,0,1.398,0,.043,.043,5,false)
    b.stick(GOLD,-.183,1.41,0,.183,1.41,0,.061,.061,5)
  }else{
    b.ball(CREAM,.05,.94,0,.61,.151,.57,9,4)
    b.ball(GOLD,.065,1.034,.04,.34,.27,.325,7,4)
  }
}

function swimmer(b:Parts,f:FishSpeciesDef,c:number,a:number) {
  const king=f.accessory==='crooked_crown'
  const flat=f.bodyArchetype==='flat_pancake'
  const eel=f.bodyArchetype==='capsule_eel'
  const id=f.id,whale=id==='shy_cheese_whale',orbit=id==='orbit_goldfish',relic=id==='rewind_coelacanth'
  const w=whale?1.027:flat?1.06:eel?.6:.83,h=whale?.95:flat?.55:eel?.59:.88
  const l=whale?1.21:f.accessory==='egg_hat'?1.83:eel?1.57:1.04
  const paint=id==='pixel_perch'?19:id==='meatball_skipper'||relic||orbit?18:Paint.belly
  b.ball(c,0,0,0,w,h,l,10,6,paint)
  for (const i of [-1,1]) {
    b.ball(a,0,i*.219,-l-.16,.16,.346,.41,6,3,0,i*.76)
    b.ball(a,i*w,-.142,.019,flat?.49:.36,.159,.416,6,3,0,-.35,-i*.58,.15*i)
    if (king&&!flat || f.accessory==='tiny_feet') {
      b.stick(c,i*.32,-h*.64,.06,i*.36,-1.054,.16,.081,.072,5,false)
      b.ball(c,i*.332,-1.08,.228,.128,.10,.245,6,3,0,-.2,.26*i)
    }
  }
  face(b,flat?.47:eel?.32:.405, h*.35, l*.804,flat)
  if (king) {
    crown(b,h-.88)
    b.ball(0xffc257,0,-.037,1.043,.258,.212,.118,7,4,Paint.lips)
    if(flat){
      for(const s of [-1,1]) b.ball(0xffc64b,.748*s,-.013,-.373,.814,.174,.893,6,3,0,.479,s*.156)
    }else for(const i of [-1,1]) b.ball(c,.43*i,-1.088,.276,.124,.086,.18,5,3)
  } else {
    b.ball(INK,0,-h*.16,l+.005,.102,.127,.046,6,3)
    b.ball(a,0,h,-.33,.115,.23,.35,7,4,0,-.55)
    if(f.accessory==='egg_hat') {
      // A soft-boiled egg sits on the forehead, with a folded white rim.
      b.ball(CREAM,0,h+.029,.421,.557,.131,.592,9,4,0,.14)
      b.ball(0xff9543,0,h+.128,.467,.311,.235,.329,8,4,Paint.glass)
      for(const i of [-1,1]) b.ball(0xff8a78,w*.719*i,.065,l*.71,.127,.072,.15,6,3)
    }
    if (f.accessory==='space_bubble') {
      b.stick(a,0,h*.733,.35,0,h+.302,.485,.04,.027,6)
      b.ball(0x90f4ff,0,h+.349,.509,.219,.219,.219,8,5,Paint.glass)
      b.ring(CREAM,0,h+.349,.509,.272,.024,1.14,0,.3,9,3)
    }
    if(f.accessory==='clockwork_key'){
      b.stick(GOLD,0,h*.7,.176,0,h+0.44,.176,.06,.05,6)
      b.ring(GOLD,relic?-.183:0,h+.62,.176,.22,.05,0,0,0,8,3)
      if(relic){
        b.ring(GOLD,.183,h+.62,.176,.22,.05,0,0,0,8,3)
        for(const s of [-1,1])b.stick(GOLD,s*.29,-.174,1.396,s*.334,-.203,1.45,.077,.077,5)
      }
    }
    if(f.accessory==='rubber_ducky'){
      b.ball(GOLD,0,h+.32,.18,.34,.28,.38,7,4)
      b.ball(0xff8b47,0,h+.32,.56,.14,.08,.16,5,3)
    }
    if(id==='scallion_fry'){
      for(const s of [-1,1]){
        b.stick(0x53bd71,0,.518,.19,.276*s,1.033,.209,.101,.101,8)
        b.stick(CREAM,.276*s,1.033,.209,.296*s,1.082,.211,.098,.098,8)
      }
    }else if(id==='sesame_puff'){
      for(let j=0;j<4;j++) b.ball(0x855047,.493*Math.sin(j*1.7),.733,.383*Math.cos(j*1.7),.068,.086,.093,5,3)
    }else if(id==='naruto_disc'){
      b.ball(CREAM,0,.528,.116,.519,.111,.544,9,4,17,.703)
      b.ring(a,0,.542,.119,.469,.074,.867,0,0,9,3)
    }else if(id==='crumb_carp'){
      b.box(0xffd184,0,.94,.166,.72,.125,.568,.061,.33,.173,.047)
      for(let i=0;i<3;i++) b.box(0xa85939,-.169+.165*i,1.019,.13,.057,.024,.049,0,.33)
    }else if(id==='lunar_ribbon'){
      for(const s of [-1,1]) b.ball(a,s*.495,-.27,-1.28,.162,.11,.866,7,4,0,.398,-s*.286)
    }else if(id==='second_hand'){
      b.stick(INK,.193,.781,.483,.656,1.105,.409,.043,.035,6)
      b.ball(0xee5776,.652,1.103,.412,.101,.094,.104,6,3)
    }else if(id==='pager_eel'){
      b.box(INK,0,.671,.32,.71,.318,.266)
      b.box(0x83f0d7,-.043,.671,.427,.43,.196,.086)
      for(let j=0;j<3;j++) b.box(0x309c99,-.151+.102*j,.671,.47,.057,.069,.023)
    }
    if(flat) for (const i of [-1,1]) b.ball(a,i*.73,.31,-.27,.14,.08,.23,6,3)
  }
}

export function ProceduralToyFishBuilder(f:FishSpeciesDef) {
  const b = new Parts(true)
  const c=parseInt(f.primaryColorHex.slice(1),16), a=parseInt(f.accentColorHex.slice(1),16)
  if (f.bodyArchetype==='oddity_prop') oddity(b,f,c,a)
  else if (f.bodyArchetype==='octo_blob') octo(b,c,a,f.id)
  else swimmer(b,f,c,a)
  const g=b.geometry()
  g.name=f.id
  return g
}

// Immutable source geometry is shared by the swimming school, the hooked
// fish and the aquarium. Batches own their independent packed GPU buffers.
const originals=new Map<string,BufferGeometry>()
export function fishGeometry(def:FishSpeciesDef) {
  let g=originals.get(def.id)
  if(!g){
    g=ProceduralToyFishBuilder(def)
    originals.set(def.id,g)
  }
  return g
}
