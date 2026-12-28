import { Group, Object3D, type Vector3 } from 'three'
import { CREAM, INK, Parts, Paint } from './Parts'
import { ToyBatch } from './ToyBatch'
import { fishGeometry } from './ProceduralToyFishBuilder'
import { HOME, SPECIES } from '../gameplay/Angling'
import { chopstickHeight,HOT_X,HOT_Z,SUN_X,SUN_Z,type PondGimmicks } from '../gameplay/PondGimmicks'
import { RAMEN, SUN, MOON, TAPE } from '../gameplay/Voyage'
import type { FishingLoopEngine } from '../gameplay/FishingLoopEngine'
import type { ComicBubblePopFX } from '../shaders/ComicBubblePopFX'
import type { PondWorldId } from '../types/contracts'

function chopstick(c:number){
  const b=new Parts(true)
  b.stick(0xebaf68,0,0,0,0,.601,0,.019,.041,10)
  b.ball(0xe4a258,0,0,0,.019,.019,.019,7,3)
  b.stick(c,0,.473,0,0,.681,0,.041,.048,10)
  b.ball(c,0,.681,0,.048,.03,.048,8,4)
  for(let i=0;i<3;i++){
    const y=.454+i*.025
    b.stick(i===1?CREAM:0xffcb53,0,y,0,0,y+.012,0,.041,.042,10,false)
  }
  for(let i=-1;i<=1;i+=2){
    b.ball(INK,.017*i,.603,.043,.008,.012,.006,5,3)
    b.ball(0xffaf9a,.030*i,.581,.037,.011,.006,.006,5,3)
  }
  b.ball(INK,0,.573,.045,.0095,.009,.006,6,3)
  b.ball(0xffdb65,0,.653,.046,.017,.017,.007,6,3,Paint.star)
  return b.geometry()
}

function littleSun(){
  const b=new Parts(true)
  b.ball(0xffcd48,0,0,0,1,.985,.955,13,7,15)
  for(let i=0;i<12;i++){
    const a=2*Math.PI*i/12
    const l=i%2?1.115:1.168
    b.ball(i%2?0xffba39:0xff9239,l*Math.sin(a),l*Math.cos(a),0,.136,i%2?.222:.284,.126,6,4,0,0,0,-a)
  }
  b.ball(0xffb52b,-.693,-.457,.674,.137,.191,.164,7,4,0,0,0,.47)
  b.ball(0xffb52b,.693,-.457,.674,.137,.191,.164,7,4,0,0,0,-.47)
  return b.geometry()
}

function toy(id:string){return fishGeometry(SPECIES.get(id)!)}
const TAU=Math.PI*2

/** One unmasked batch per active pond. Nothing below the floor can leak
 * through the stencil. The room-space bodies share the game's hit centres. */
export class PondActors extends Group {
  private readonly m=new Object3D()
  private readonly sticks=new ToyBatch([chopstick(0xf07563),chopstick(0x54bdad)],false,false)
  private readonly sun=new ToyBatch([littleSun()],false,false)
  private readonly orbit=new ToyBatch([toy('orbit_goldfish'),toy('toast_squid'),toy('pink_toaster'),toy('lonely_sock')],true,false)
  private station:PondWorldId=HOME
  constructor(){
    super()
    this.sun.material.defines.SUN_FACE=1
    this.sun.material.uniforms.uGasp={value:0}
    this.name='Above the portal'
  }
  setWorld(id:PondWorldId){
    if(id===this.station)return
    this.clear()
    this.station=id
    if(id===RAMEN)this.add(this.sticks)
    if(id===SUN)this.add(this.sun)
    if(id===MOON)this.add(this.orbit)
  }

  private aim(eye:Vector3,offset=0){
    const m=this.m,p=m.position
    const x=eye.x-p.x,z=eye.z-p.z
    m.rotation.set(-Math.atan2(eye.y-p.y,Math.sqrt(x*x+z*z)),Math.atan2(x,z),offset,'YXZ')
  }
  private noodles(q:PondGimmicks,f:FishingLoopEngine,p:Vector3,r:number,eye:Vector3,fx:ComicBubblePopFX){
    const t=q.elapsed,m=this.m
    if(q.ramenHotBubbleActive){
      for(let i=0;i<13;i++){
        const a=i*2.4,u=(t*(.68+.26*Math.cos(i))+i*.443)%1,spread=.14*r*(1.15-.7*u)
        const x=p.x+(HOT_X*r+spread*Math.cos(a+t*.72)),z=p.z+(HOT_Z*r+spread*Math.sin(a+t*.72))
        const size=.037+.043*(.5+.5*Math.sin(i*12.32))
        fx.mote(x,p.y+.008+u*(.24+.07*Math.sin(a)),z,size,i%3?10:11,i%2?0xffec8f:0xffb93c,
          Math.min(1,Math.sin(u*Math.PI)*1.5),a+t)
      }
    }
    const threat=q.ramenChopstickThreat
    this.sticks.visible=threat>0
    if(threat<=0)return
    const y=p.y+chopstickHeight(threat)
    for(let i=0;i<2;i++){
      const side=i*2-1,gap=f.stolen?.046:.046+.127*(1-threat)
      m.position.set(f.bobber[0]+side*gap,y,f.bobber[2]-.034)
      const yaw=Math.atan2(eye.x-m.position.x,eye.z-m.position.z)
      m.rotation.set(.195+.036*Math.sin(t*7),yaw,-.53-side*(.14+.16*(1-threat)),'YXZ')
      m.scale.setScalar(Math.min(1,threat*7.5))
      m.updateMatrix()
      this.sticks.pose(i,m.matrix)
    }
  }
  private sunshine(q:PondGimmicks,p:Vector3,r:number,eye:Vector3,fx:ComicBubblePopFX){
    const t=q.elapsed,m=this.m,clock=t%18
    const gasp=clock<12?0:clock<15?.47+.53*(clock-12)/3:2
    const size=Math.max(.107,Math.min(.163,r*.198))*(1+.042*gasp+.02*Math.sin(t*5))
    this.sun.material.uniforms.uGasp!.value=gasp
    m.position.set(p.x+r*SUN_X+.013*gasp*Math.sin(t*64),p.y+.33+.034*Math.sin(t*1.72)+.012*gasp*Math.sin(52*t),
      p.z+r*SUN_Z-.039*Math.cos(.82*t))
    this.aim(eye,.07*Math.cos(2*t)+.06*gasp*Math.sin(33*t))
    m.scale.setScalar(size)
    m.updateMatrix()
    this.sun.pose(0,m.matrix)
    if(gasp>0){
      const x=m.position.x,y=m.position.y,z=m.position.z
      for(let i=0;i<7;i++){
        const a=TAU*i/7+t*.62,h=size*(1.69+.38*Math.sin(t*14.34+i))
        fx.mote(x+h*Math.sin(a),y+h*Math.cos(a),z,.041+(gasp===2?.06:0),i%2?11:12,0xff784d,.91,-a)
      }
    }
  }
  private floaters(q:PondGimmicks,eye:Vector3,fx:ComicBubblePopFX){
    const t=q.elapsed,m=this.m
    for(let i=0;i<2;i++){
      const b=q.orbs[i]!,c=b.center
      if(!b.visible){this.orbit.hide(i);continue}
      fx.mote(c.x,c.y,c.z,2*b.radius,13,0x71ffff,1)
      m.position.copy(c)
      this.aim(eye,.126*Math.sin(t*2.7+i))
      m.rotation.y+=.618*Math.sin(t*1.52+1+i)
      m.scale.setScalar(b.radius*(i?.484:.461))
      m.updateMatrix()
      this.orbit.pose(i,m.matrix,t*3)
    }
    const jump=4.8-q.deflectTime
    m.position.copy(q.toaster)
    this.aim(eye,.23*Math.sin(t*2.1)-TAU*Math.min(1,jump/.7))
    m.rotation.y+=.5*Math.sin(.82*t)
    m.scale.setScalar(.119)
    m.updateMatrix()
    this.orbit.pose(2,m.matrix)
    if(q.incoming>.01){
      const o=q.toaster
      fx.mote(o.x,o.y,o.z,.446+.039*Math.cos(t*16),8,0xff754f,.94)
    }
    if(jump<.72){
      const o=q.toaster
      fx.mote(o.x,o.y,o.z,.386+.647*jump,8,0x83ffde,1-jump/.72)
    }
    m.position.copy(q.sock)
    this.aim(eye,-.47+.31*Math.cos(t*1.82))
    m.rotation.y-=.53*Math.cos(.92*t)
    m.scale.setScalar(.109)
    m.updateMatrix()
    this.orbit.pose(3,m.matrix)
  }
  update(q:PondGimmicks,f:FishingLoopEngine,p:Vector3,r:number,eye:Vector3,fx:ComicBubblePopFX){
    switch(this.station){
      case RAMEN:this.noodles(q,f,p,r,eye,fx);break
      case SUN:this.sunshine(q,p,r,eye,fx);break
      case MOON:this.floaters(q,eye,fx);break
      case TAPE:{
        for(let i=0;i<16;i++){
          const a=i*2.4+q.waterTime*.17,rho=r*(.48+.384*Math.sin(i*9.1))
          const h=(81+q.waterTime*.42+i*.377)%1
          fx.mote(p.x+rho*Math.cos(a),p.y+.023+.36*h,p.z+rho*Math.sin(a),.045+.023*Math.sin(i),
            i%3?12:11,i%2?0xff94b0:0x91ffef,Math.sin(h*Math.PI)*(q.timeReversed?.93:.54),a)
        }
      }
    }
  }
}
