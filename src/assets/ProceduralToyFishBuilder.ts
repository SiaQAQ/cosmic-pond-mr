import { BufferGeometry, Float32BufferAttribute } from 'three'
import { FISH_CATALOG_SUMMARY, type FishSpeciesDef } from '../types/contracts'
import { CREAM, GOLD, INK, Paint, Parts, PINE, ROSE } from './Parts'

export const FIRST_CATCH = [
  FISH_CATALOG_SUMMARY[4], FISH_CATALOG_SUMMARY[2], FISH_CATALOG_SUMMARY[3],
  FISH_CATALOG_SUMMARY[1], FISH_CATALOG_SUMMARY[0],
  FISH_CATALOG_SUMMARY[9], FISH_CATALOG_SUMMARY[30],
] as const

function crown(b:Parts) {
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
  b.part(shape,0xffcb43,-.138,.772,.049,1,1,1,.04,.05,.27)
  b.ball(0xff675c,-.186,.904,.377,.076,.084,.05,5,3)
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

function octo(b:Parts,c:number,a:number) {
  b.ball(c,0,.09,0,.91,.89,.83,10,6)
  for(let i=0;i<8;i++){
    const angle=Math.PI*i/4
    b.ball(i%2?c:a,.68*Math.sin(angle),-.55,.68*Math.cos(angle),.255,.29,.45,6,3,0,-.35,angle)
  }
  face(b,.39,.2,.77)
  b.ball(INK,0,-.085,.84,.105,.15,.06,6,3)
  b.ball(CREAM,.05,.94,0,.61,.151,.57,9,4)
  b.ball(GOLD,.065,1.034,.04,.34,.27,.325,7,4)
}

function swimmer(b:Parts,f:FishSpeciesDef,c:number,a:number) {
  const king=f.accessory==='crooked_crown'
  const flat=f.bodyArchetype==='flat_pancake'
  const eel=f.bodyArchetype==='capsule_eel'
  const w=flat?1.06:eel?.6:.83, h=flat?.55:eel?.59:.88, l=f.accessory==='egg_hat'?1.83:eel?1.57:1.04
  b.ball(c,0,0,0,w,h,l,10,6,Paint.belly)
  for (const i of [-1,1]) {
    b.ball(a,0,i*.219,-l-.16,.16,.346,.41,6,3,0,i*.76)
    b.ball(a,i*w,-.142,.019,flat?.49:.36,.159,.416,6,3,0,-.35,-i*.58,.15*i)
    if (king || f.accessory==='tiny_feet') {
      b.stick(c,i*.32,-.69,.06,i*.36,-1.054,.16,.081,.072,5,false)
      b.ball(c,i*.332,-1.08,.228,.128,.10,.245,6,3,0,-.2,.26*i)
    }
  }
  face(b,flat?.47:eel?.32:.405, h*.35, l*.804,flat)
  if (king) {
    crown(b)
    b.ball(0xffc257,0,-.037,1.043,.258,.212,.118,7,4,Paint.lips)
    for(const i of [-1,1]) b.ball(c,.43*i,-1.088,.276,.124,.086,.18,5,3)
  } else {
    b.ball(INK,0,-h*.16,l+.005,.102,.127,.046,6,3)
    b.ball(a,0,h,-.33,.115,.23,.35,7,4,0,-.55)
    if(f.accessory==='egg_hat') {
      // A soft-boiled egg sits on the forehead, with a folded white rim.
      b.ball(CREAM,0,.62,.483,.557,.131,.592,9,4,0,.14)
      b.ball(0xff9543,0,.718,.522,.311,.235,.329,8,4,Paint.glass)
      for(const i of [-1,1]) b.ball(0xff8a78,.492*i,.065,.767,.086,.055,.15,6,3)
    }
    if (f.accessory==='space_bubble') {
      b.stick(a,0,.49,.35,0,.86,.54,.04,.027,6)
      b.ball(0x90f4ff,0,.94,.55,.219,.219,.219,8,5,Paint.glass)
      b.ring(CREAM,0,.94,.55,.272,.024,1.14,0,.3,9,3)
    }
    if(flat) for (const i of [-1,1]) b.ball(a,i*.73,.31,-.27,.14,.08,.23,6,3)
  }
}

export function ProceduralToyFishBuilder(f:FishSpeciesDef) {
  const b = new Parts(true)
  const c=parseInt(f.primaryColorHex.slice(1),16), a=parseInt(f.accentColorHex.slice(1),16)
  if (f.id==='pink_toaster') toaster(b,c)
  else if (f.bodyArchetype==='octo_blob') octo(b,c,a)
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
