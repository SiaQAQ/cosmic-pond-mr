import {
  CircleGeometry, Group, InstancedMesh, LatheGeometry, Mesh, Object3D, Vector2, Vector4,
} from 'three'
import { CREAM, GOLD, MINT, Parts, Paint } from './Parts'
import { ToyBatch } from './ToyBatch'
import { fishGeometry, FIRST_CATCH } from './ProceduralToyFishBuilder'
import { ToyFlatCelShader, clockTime } from '../shaders/ToyFlatCelShader'
import { BasinShader, insidePond, lightShafts, airPearls, StylizedPondWaterShader } from '../shaders/PondShaders'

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
  // species, x, height, z, size, lateral excursion, heading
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
  private fish=new ToyBatch(cast.map(row=>fishGeometry(FIRST_CATCH[row[0]]!)),true,true)
  private hooked=-1
  hideHooked(speciesId:string|null) {
    this.hooked=-1
    for(let i=0;i<5;i++){
      if(FIRST_CATCH[i]!.id===speciesId) this.hooked=i
    }
  }
  private readonly matrixSource=new Object3D()
  private readonly water = StylizedPondWaterShader()
  private rippleSlot=0
  constructor(){
    super()
    this.name='Shroomlight reef'
    insidePond(this.fish.material)
    const wall=new LatheGeometry([new Vector2(0,-2.2),new Vector2(.998,-2.2),new Vector2(1,0)],128)
    const water=new Mesh(new CircleGeometry(1,128).rotateX(-Math.PI/2),this.water)
    water.position.y=-.09
    const {g,material}=airPearls()
    const pearls=new InstancedMesh(g,material,62)
    pearls.frustumCulled=false
    this.add(new Mesh(wall,BasinShader()),new Mesh(reefGeometry(),insidePond(ToyFlatCelShader(true))),
      this.fish, lightShafts(),pearls,water)
    for(const child of this.children) child.renderOrder=2
    this.update(0)
  }

  sonar(tier:number) {
    this.water.uniforms.uSonar!.value=tier===4?.36:tier===3?.225:0
  }

  ripple(x:number,z:number){
    const slots=this.water.uniforms.uRippleCenters!.value as Vector4[]
    slots[this.rippleSlot]!.set(x,z,clockTime.value,1)
    this.rippleSlot=(this.rippleSlot+1)%4
  }

  update(t:number) {
    const m=this.matrixSource
    for(let i=0;i<cast.length;i++){
      const row=cast[i]!, k=row[0]
      if(i===this.hooked){
        this.fish.hide(i)
        continue
      }
      const phase=t*(i===0?.71:1.02)+i*2.39
      m.position.set(row[1]+Math.sin(phase)*row[5],row[2]+.041*Math.sin(phase*1.38),row[3]+.074*Math.cos(phase))
      m.rotation.set((i===0?-.782:-.58)+.12*Math.sin(phase),row[6]+.46*Math.cos(phase),.115*Math.sin(phase*1.64),'YXZ')
      m.scale.setScalar(row[4])
      m.updateMatrix()
      this.fish.pose(i,m.matrix,t*5.3+k)
    }
  }
}
