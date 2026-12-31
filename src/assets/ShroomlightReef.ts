import {
  CircleGeometry, Group, LatheGeometry, Mesh, Object3D, Vector2, Vector4, type BufferGeometry,
} from 'three'
import type { PondWorldId } from '../types/contracts'
import { HOME, pondFish, STAGE_BY_ID } from '../gameplay/Angling'
import { diorama } from './Dioramas'
import { KING_X,KING_Z,KING_ZONE } from '../gameplay/FishingLoopEngine'
import { HOT_X,HOT_Z,HOT_RADIUS,SUN_X,SUN_Z,SUN_RADIUS,TAPE_X,TAPE_Z,TAPE_RADIUS,type PondGimmicks } from '../gameplay/PondGimmicks'
import { RAMEN,SUN,TAPE } from '../gameplay/Voyage'
import { CREAM, GOLD, MINT, Parts, Paint } from './Parts'
import { ToyBatch } from './ToyBatch'
import { fishGeometry, FIRST_CATCH } from './ProceduralToyFishBuilder'
import { ToyFlatCelShader, clockTime } from '../shaders/ToyFlatCelShader'
import { BasinShader, insidePond, airAndLight, StylizedPondWaterShader } from '../shaders/PondShaders'

function shroom(b:Parts,x:number,y:number,z:number,r:number,color:number) {
  b.stick(CREAM,x,y,z,x,y+r*1.14,z,.31*r,.20*r,8)
  b.ball(0xffdbac,x,y+r*1.14,z,r*.87,r*.30,r*.87,9,4)
  b.ball(color,x,y+r*1.31,z,r,r*.75,r,13,7,Paint.mushroom,0,0,-.12)
}

function grass(b:Parts,x:number,y:number,z:number,h:number) {
  for(let i=-1;i<=1;i++) {
    b.ball(i===0?0x42c8ac:0x9fe48c,x+i*h*.32,y+h*(i?.7:.95),z,h*.215,h,h*.097,6,4,Paint.leaf,
      .1*i,.25,-i*.48)
  }
}

function coral(b:Parts,x:number,y:number,z:number,r:number,c:number) {
  for(let i=-1;i<=1;i++){
    const dx=x+i*r*.63, dy=y+(i===0?1.7:1.04)*r
    b.stick(c,x,y,z,dx,dy,z,r*.17,r*.203,6,false)
    b.ball(c,dx,dy,z,r*.224,r*.225,r*.22,6,3)
  }
}

function island(b:Parts,x:number,y:number,z:number,r:number,cap:number,odd:boolean) {
  const offset=x>0?-r*.32:r*.32
  const rock=odd?0x8c9ecd:0x739abf
  b.ball(0x447fa7,x,y-.7,z,r*.99,.69,r*.87,8,5)
  b.ball(rock,x-r*.09,y-.26,z,r*1.11,.22,r*.89,9,5,0,0,.4,.05)
  b.ball(odd?0xcfabe9:0x87cecb,x,y-.133,z,r,.125,r*.94,10,5)
  b.ball(0xbde99b,x,y-.035,z,r,.08,r*.97,11,5)
  b.ball(0xc8ed95,x+offset,y-.013,z+r*.61,r*.53,.056,r*.43,8,4)
  shroom(b,x-offset*.43,y+.03,z,r*.54,cap)
  shroom(b,x+offset*1.55,y+.029,z+r*.24,r*.28,odd?0xffba57:0xb997ea)
  grass(b,x-offset*1.8,y+.01,z+r*.2,r*.46)
  b.ball(0xff987f,x+offset*.18,y+.044,z+r*.63,.036,.045,.045,7,4)
  b.ball(CREAM,x-offset*.48,y+.036,z+r*.58,.033,.026,.031,6,3)
}

export function reefGeometry(){
  const b=new Parts()
  island(b,-.625,-.44,-.15,.269,0xff89af,true)
  island(b,.642,-.505,-.18,.268,0xc994ef,false)
  island(b,.47,-.81,.61,.298,0xff967e,true)
  island(b,-.38,-1.05,.65,.25,0xfca65e,false)
  island(b,.01,-.92,-.71,.211,0xff9f9e,true)
  for(let i=0;i<12;i++){
    const a=2*Math.PI*i/12+.1
    const x=Math.sin(a),z=Math.cos(a),y=-1.38+Math.sin(i*9.21)*.35
    b.ball(i%2?0x5395ae:0x998dcc,.89*x,y,.89*z,.22,.46,.23,7,4)
    b.ball(0x63acb3,.81*x,y+.26,.81*z,.19,.108,.19,7,4)
    if(i%2) grass(b,.72*x,y+.28,.72*z,.135)
    else coral(b,.72*x,y+.29,.72*z,.128,i%3?0xffab8c:0xf5b3e4)
    b.ball(i%3?0x5599aa:0x759eb5,.59*x,-2.16,.59*z,.23,.15,.25,7,4)
  }
  coral(b,-.75,-.53,.28,.138,0xff966c)
  grass(b,-.63,-.69,.41,.18)
  coral(b,.59,-.41,.03,.106,0xffaa9f)
  grass(b,.728,-.56,.31,.145)
  coral(b,.24,-.855,.64,.115,0xffbd9e)
  b.ball(MINT,-.38,-.282,.19,.079,.079,.079,10,5,Paint.planet)
  b.ring(0xfff0a3,-.38,-.282,.19,.127,.006,1.31,.21,.08,18,4)
  b.ball(GOLD,-.26,-.27,.15,.018,.018,.018,6,3)
  return b.geometry()
}

const cast = [
  // order: [legendary, rare1, rare2, common2, common1] to match FIRST_CATCH[0..4]
  [0,.018,-.291,.013,.201,.105,.36],
  [1,.41,-.32,.404,.088,.068,-.58],
  [2,.31,-.362,-.478,.078,.115,-.83],
  [3,-.17,-.569,.529,.092,.17,.89],
  [4,-.296,-.313,-.427,.075,.123,.69],
  [3,.185,-.93,.035,.064,.23,-1.1],
  [4,-.114,-1.24,.32,.067,.24,-.45],
  [4,-.36,-.77,.163,.052,.082,.65],
] as const

export class ShroomlightReef extends Group {
  private fish=new ToyBatch([],true,true,8)
  private hooked=-1
  private castIds:string[]=FIRST_CATCH.slice(0,5).map(f=>f.id)
  private readonly basin=BasinShader()
  private readonly beams=airAndLight()
  private readonly home=reefGeometry()
  private readonly terrain=new Mesh(this.home,insidePond(ToyFlatCelShader(true)))
  private next:{id:PondWorldId,islands:BufferGeometry,cast:BufferGeometry[],ids:string[]}|null=null
  private readonly matrixSource=new Object3D()
  private readonly water = StylizedPondWaterShader()
  private rippleSlot=0
  private gather=0
  private lureX=0
  private lureZ=0
  private lastTime=0
  private feeding=false
  worldId:PondWorldId=HOME
  constructor(){
    super()
    this.name='Shroomlight reef'
    this.fish.pack(cast.map(row=>fishGeometry(FIRST_CATCH[row[0]]!)))
    insidePond(this.fish.material)
    const wall=new LatheGeometry([new Vector2(0,-2.2),new Vector2(.998,-2.2),new Vector2(1,0)],128)
    const water=new Mesh(new CircleGeometry(1,128).rotateX(-Math.PI/2),this.water)
    water.position.y=-.09
    this.terrain.material.defines.SEASCAPE=1
    this.terrain.material.uniforms.uTime={value:0}
    this.add(new Mesh(wall,this.basin),this.terrain,this.fish,this.beams,water)
    for(const child of this.children) child.renderOrder=2
    this.update(0)
  }

  hideHooked(speciesId:string|null) {
    this.hooked=-1
    for(let i=0;i<5;i++){
      if(this.castIds[i]===speciesId) this.hooked=i
    }
  }

  /** Build the miniature and collect the next school only on a travel event.
   * The actual mid-ripple swap never allocates or adds a second scene. */
  prepare(worldId:PondWorldId){
    const pool=pondFish(worldId)
    const ordered=[pool[4]!,pool[2]!,pool[3]!,pool[1]!,pool[0]!]
    this.next={id:worldId,islands:diorama(worldId,this.home),
      cast:cast.map(row=>fishGeometry(ordered[row[0]]!)),ids:ordered.map(f=>f.id)}
  }
  arrive(){
    const next=this.next
    if(!next)return
    this.worldId=next.id
    this.next=null
    const stage=STAGE_BY_ID.get(this.worldId)!
    this.basin.uniforms.uStation!.value=stage.stage
    this.basin.uniforms.uShallow!.value.fromArray(stage.shallow)
    this.basin.uniforms.uMid!.value.fromArray(stage.mid)
    this.basin.uniforms.uDeep!.value.fromArray(stage.deep)
    this.water.uniforms.uWater!.value.fromArray(stage.water)
    this.beams.material.uniforms.uBeam!.value.fromArray(stage.beam)
    this.terrain.material.uniforms.uVeil!.value.fromArray(stage.mid)
    this.fish.material.uniforms.uVeil!.value.fromArray(stage.mid)
    this.terrain.geometry=next.islands
    this.castIds=next.ids
    this.fish.pack(next.cast)
    this.hooked=-1
    this.gather=0
    this.feeding=false
    this.ripple(0,0)
  }
  wash(progress:number){
    this.water.uniforms.uTravel!.value=progress
  }
  tide(rules:PondGimmicks,aim:boolean,battery:boolean){
    const flow=rules.waterTime
    this.water.uniforms.uFlow!.value=flow
    this.water.uniforms.uReverse!.value=rules.timeReversed?1:0
    this.basin.uniforms.uTime!.value=flow
    this.beams.material.uniforms.uFlow!.value=flow
    this.terrain.material.uniforms.uTime!.value=flow
    const c=this.water.uniforms.uCrown!.value as Vector4
    switch(this.worldId){
      case RAMEN:c.set(HOT_X,HOT_Z,HOT_RADIUS,rules.ramenHotBubbleActive&&aim?1:0);break
      case SUN:c.set(SUN_X,SUN_Z,SUN_RADIUS,rules.sunScreamState!=='calm'&&aim?1:0);break
      case TAPE:c.set(TAPE_X,TAPE_Z,TAPE_RADIUS,battery&&aim?1:0);break
      case HOME:c.set(KING_X,KING_Z,KING_ZONE,c.w);break
      default:c.set(0,0,.2,0)
    }
  }

  effects(flavour:number,king:boolean,bobber:boolean,x:number,z:number){
    this.water.uniforms.uChum!.value=flavour
    const crown=this.water.uniforms.uCrown!.value as Vector4
    crown.w=king?1:0
    this.feeding=flavour===1 && bobber
    if(this.feeding){this.lureX=x;this.lureZ=z}
  }
  sonar(tier:number) {
    this.water.uniforms.uSonar!.value=tier===4?.36:tier===3?.225:0
  }

  settleWake(){
    const slots=this.water.uniforms.uRippleCenters!.value as Vector4[]
    for(let i=0;i<slots.length;i++)slots[i]!.w=0
  }
  ripple(x:number,z:number){
    const slots=this.water.uniforms.uRippleCenters!.value as Vector4[]
    slots[this.rippleSlot]!.set(x,z,clockTime.value,1)
    this.rippleSlot=(this.rippleSlot+1)%4
  }

  update(t:number) {
    const m=this.matrixSource
    const h=Math.min(.05,Math.max(0,t-this.lastTime))
    this.lastTime=t
    this.gather+=((this.feeding?1:0)-this.gather)*(1-Math.exp(-h*4))
    for(let i=0;i<cast.length;i++){
      const row=cast[i]!, k=row[0]
      if(i===this.hooked){
        this.fish.hide(i)
        continue
      }
      const phase=t*(i===0?.71:1.02)+i*2.39
      m.position.set(row[1]+Math.sin(phase)*row[5],row[2]+.041*Math.sin(phase*1.38),row[3]+.074*Math.cos(phase))
      if(i>0 && this.gather>.001){
        const angle=i*2.4+t*.81, r=.14+.083*(i%3)
        m.position.x+=(this.lureX*.76+Math.cos(angle)*r-m.position.x)*this.gather
        m.position.z+=(this.lureZ*.76+Math.sin(angle)*r-m.position.z)*this.gather
        m.position.y+=(-.22-.046*i-m.position.y)*this.gather
      }
      m.rotation.set((i===0?-.782:-.58)+.12*Math.sin(phase),row[6]+.46*Math.cos(phase),.115*Math.sin(phase*1.64),'YXZ')
      m.scale.setScalar(row[4])
      m.updateMatrix()
      this.fish.pose(i,m.matrix,t*5.3+k)
    }
  }
}
