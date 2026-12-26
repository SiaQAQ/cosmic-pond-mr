import { AlwaysStencilFunc, EqualStencilFunc, Mesh, Quaternion, Vector3 } from 'three'
import { ToyFlatCelShader } from '../shaders/ToyFlatCelShader'
import { fishGeometry } from '../assets/ProceduralToyFishBuilder'
import { HOME_FISH } from './Angling'
import { clamp, type FishingLoopEngine } from './FishingLoopEngine'
import type { FishSpeciesDef } from '../types/contracts'

const models=new Map(HOME_FISH.map(f=>[f.id,fishGeometry(f)]))
export type BodyPhase='hidden'|'hooked'|'leaping'|'bouncing'|'held'|'thrown'|'to_tank'|'to_bot'
export class CatchBody {
  readonly mesh=new Mesh(fishGeometry(HOME_FISH[0]!),ToyFlatCelShader(false,true))
  readonly velocity=new Vector3()
  readonly target=new Vector3()
  private readonly origin=new Vector3()
  private readonly drift=new Vector3()
  private landingTime=0
  private readonly front=new Vector3()
  private readonly side=new Vector3()
  private readonly player=new Vector3()
  private readonly rotation=new Quaternion()
  private readonly localOffset=new Vector3()
  private readonly centre=new Vector3()
  private readonly up=new Vector3(0,1,0)
  private radius=1
  private facing=0
  private size=.14
  private floor=0
  private apex=0
  private lift=0
  private tilt=0
  private spin=0
  private handSize=1
  private bounces=0
  private shock=0
  phase:BodyPhase='hidden'
  time=0
  landed=false
  arrived=false
  constructor(){
    this.mesh.name='One physical catch'
    this.mesh.visible=false
    this.mesh.frustumCulled=false
    this.freeStencil()
  }
  get position(){return this.mesh.position}
  get transferring(){return this.phase==='to_tank' || this.phase==='to_bot'}
  get canGrab(){return this.phase==='leaping' && !this.mesh.material.stencilWrite ||this.phase==='bouncing'||this.phase==='thrown'}
  private freeStencil() {
    this.mesh.material.stencilFunc=AlwaysStencilFunc
    this.mesh.material.stencilWrite=false
    this.mesh.renderOrder=3
  }
  private enter(phase:BodyPhase) {
    this.phase=phase
    this.time=0
    this.arrived=this.landed=false
    this.shock=0
    this.mesh.visible=phase!=='hidden'
  }
  hide(){
    this.enter('hidden')
    this.freeStencil()
  }
  use(fish:FishSpeciesDef) {
    this.mesh.geometry=models.get(fish.id)!
    this.size=fish.bodyArchetype==='capsule_eel'?.112:fish.rarity==='legendary'?.166:.137
    this.mesh.scale.setScalar(this.size)
  }
  hook(f:FishingLoopEngine){
    this.use(f.fish)
    this.enter('hooked')
    this.centre.fromArray(f.pond)
    this.radius=f.radius
    this.floor=this.centre.y
    this.mesh.material.stencilWrite=true
    this.mesh.material.stencilFunc=EqualStencilFunc
    this.mesh.material.stencilRef=1
    this.mesh.material.stencilWriteMask=0
    this.mesh.renderOrder=2
    this.track(f)
  }
  track(f:FishingLoopEngine) {
    this.position.fromArray(f.bobber)
    this.position.y-=.21-.11*f.progress
    this.position.x+=Math.cos(f.phaseTime*6.4)*.038
    this.mesh.scale.setScalar(this.size*(.62+.38*f.progress))
    this.mesh.rotation.set(-1.09,.39*Math.cos(f.phaseTime*6),.48*Math.sin(f.phaseTime*7),'YXZ')
  }
  launch(f:FishingLoopEngine,camera:Vector3){
    this.enter('leaping')
    this.player.copy(camera)
    this.centre.fromArray(f.pond)
    this.radius=f.radius
    this.floor=this.centre.y
    this.origin.copy(this.position)
    this.front.subVectors(camera,this.centre)
    this.front.y=0
    if(this.front.lengthSq()<.0025) this.front.set(0,0,1)
    this.front.normalize()
    this.side.set(-this.front.z,0,this.front.x)
    this.target.copy(this.centre).addScaledVector(this.side,(this.radius+.19)*.986)
      .addScaledVector(this.front,(this.radius+.19)*.167)
    this.target.y=this.floor+this.size*1.03
    this.apex=clamp((camera.y-this.floor)*.48,.46,.91)
    this.lift=clamp(this.player.distanceTo(this.centre)*.277,.21,.76)
    this.facing=Math.atan2(this.front.x,this.front.z)
    this.bounces=0
  }
  /** Restoring a saved catch does not invent a second fishing event. */
  recover(fish:FishSpeciesDef,centre:Vector3,radius:number,viewer:Vector3) {
    // A compatible contract-only save may contain another display specimen.
    if(!models.has(fish.id)) models.set(fish.id,fishGeometry(fish))
    this.use(fish)
    this.freeStencil()
    this.centre.copy(centre)
    this.radius=radius
    this.floor=centre.y
    this.player.copy(viewer)
    this.front.subVectors(viewer,centre)
    this.front.y=0
    if(this.front.lengthSq()<.0025) this.front.set(0,0,1)
    this.front.normalize()
    this.side.set(-this.front.z,0,this.front.x)
    this.position.copy(centre).addScaledVector(this.side,radius+.19)
    this.facing=Math.atan2(this.front.x,this.front.z)
    this.position.y=this.floor+.42
    this.startDrop()
  }
  grab(){
    this.enter('held')
    this.freeStencil()
    this.spin=this.tilt=0
    this.handSize=1
    this.velocity.setScalar(0)
  }
  rotate(dx:number,dy:number){
    this.spin+=dx
    this.tilt=clamp(this.tilt+dy,-1.5,1.5)
  }
  zoom(amount:number){this.handSize=clamp(this.handSize*amount,.64,1.33)}
  hold(pos:Vector3,q:Quaternion,dt:number,xr:boolean,atDesk=false) {
    if(this.phase!=='held') return
    if(xr) this.localOffset.set(.012,.139,-.047)
    else this.localOffset.set(atDesk?-.227:0,.012,-.822)
    this.localOffset.applyQuaternion(q).add(pos)
    if(dt>.0001 && this.time>.061){
      this.side.subVectors(this.localOffset,this.position).multiplyScalar(1/dt)
      this.velocity.lerp(this.side,.29).clampLength(0,3.8)
    }
    this.position.copy(this.localOffset)
    this.mesh.quaternion.copy(q)
    if(xr) this.mesh.rotateX(.77)
    this.rotation.setFromAxisAngle(this.up,this.spin)
    this.mesh.quaternion.multiply(this.rotation)
    this.mesh.rotateX(this.tilt+.046*Math.sin(this.time*5))
    this.mesh.rotateZ(.082*Math.sin(this.time*6))
    this.mesh.scale.setScalar(this.size*(xr?.71:atDesk?.74:.88)*this.handSize)
  }
  /** The simulator drags on a plane passing through the desk. */
  dragTo(point:Vector3) {
    this.position.copy(point)
    this.mesh.scale.setScalar(this.size*.79)
  }
  toss(vel:Vector3){
    this.enter('thrown')
    this.velocity.copy(vel).clampLength(0,3.8)
    this.origin.copy(this.position)
    this.bounces=0
    this.facing=Math.atan2(this.player.x-this.position.x,this.player.z-this.position.z)
    // A missed toss aimed straight through the hole is deflected by the rim
    // before contact. Do not teleport from the centre to the floor edge.
    const v=this.velocity
    const height=Math.max(0,this.position.y-this.floor-this.size*1.025)
    this.landingTime=Math.max(.08,(v.y+Math.sqrt(v.y*v.y+16.6*height))/8.3)
    this.side.copy(this.origin).addScaledVector(v,this.landingTime).sub(this.centre)
    this.side.y=0
    const r=this.side.length()
    this.drift.setScalar(0)
    if(r<this.radius+.11){
      if(r<.012) this.side.set(-1,0,0)
      this.drift.copy(this.side).setLength(this.radius+.14-r)
    }
  }
  deliver(tank:boolean,target:Vector3){
    this.enter(tank?'to_tank':'to_bot')
    this.freeStencil()
    this.origin.copy(this.position)
    this.target.copy(target)
  }
  private startDrop(){
    this.velocity.setScalar(0)
    this.toss(this.velocity)
  }
  private touchFloor() {
    this.enter('bouncing')
    this.position.y=this.floor+this.size*1.025
    this.side.subVectors(this.position,this.centre)
    this.side.y=0
    if(this.side.length()<this.radius+.11) {
      if(this.side.lengthSq()<.001) this.side.set(-1,0,0)
      this.side.setLength(this.radius+.14)
      this.position.x=this.centre.x+this.side.x
      this.position.z=this.centre.z+this.side.z
    }
    this.facing=Math.atan2(this.player.x-this.position.x,this.player.z-this.position.z)
    this.shock=1
    this.landed=true
    this.velocity.set(0,this.bounces===0?1.52:1,0)
    this.bounces++
  }
  update(dt:number){
    if(this.phase==='hidden') return
    this.time+=dt
    const t=this.time
    this.landed=false
    this.shock*=Math.exp(-14*dt)
    let squash=.03*Math.sin(t*10)
    switch(this.phase){
      case 'hooked':
        break
      case 'leaping':{
        const u=clamp(t/1.26), lift=Math.sin(u*Math.PI)
        this.position.lerpVectors(this.origin,this.target,u*u).addScaledVector(this.front,this.lift*lift)
        this.position.y=this.origin.y*(1-u)+this.target.y*u+this.apex*4*u*(1-u)
        if(this.mesh.material.stencilWrite && this.position.y>this.floor-.05) this.freeStencil()
        this.mesh.rotation.set(-.86+.44*Math.sin(u*Math.PI),this.facing+.51*Math.sin(u*6.28),.25*Math.sin(u*9.4),'YXZ')
        this.mesh.scale.setScalar(this.size*(1+.14*lift))
        squash=-.11*Math.sin(2*u*Math.PI)
        if(u>=1) this.touchFloor()
        break
      }
      case 'thrown':
        this.position.copy(this.origin).addScaledVector(this.velocity,t)
        this.position.y-=4.15*t*t
        const glide=clamp((t/this.landingTime-.52)/.48)
        this.position.addScaledVector(this.drift,glide*glide*(3-2*glide))
        this.mesh.rotation.set(-.53,this.facing+t*2,t*3,'YXZ')
        if(this.position.y<=this.floor+this.size*1.025) this.touchFloor()
        break
      case 'bouncing':{
        this.velocity.y-=dt*7.7
        this.position.y+=dt*this.velocity.y
        if(this.position.y<=this.floor+this.size*1.025 && this.velocity.y<0){
          this.position.y=this.floor+this.size*1.025
          this.velocity.y=this.bounces<3?1.05:1.04+.23*Math.cos(t*2.7)
          this.landed=this.bounces<3 || this.bounces%5===0
          this.bounces++
          this.shock=.71
        }
        this.mesh.rotation.set(-.57+.12*Math.sin(t*6),this.facing+.41*Math.sin(t*4.8),.284*Math.sin(t*8),'YXZ')
        this.mesh.scale.setScalar(this.size)
        squash+=.31*this.shock-.056*Math.max(0,this.velocity.y)
        break
      }
      case 'to_tank': case 'to_bot':{
        const u=clamp(t/.58)
        this.position.lerpVectors(this.origin,this.target,u)
        this.position.y+=.21*Math.sin(Math.PI*u)
        this.mesh.scale.setScalar(this.size*(1-(this.phase==='to_tank'?.75:1)*u))
        this.mesh.rotateY(6*dt)
        this.arrived=u===1
        break
      }
    }
    this.mesh.material.uniforms.uWigglePhase!.value=t*(this.phase==='held'?10:15)
    this.mesh.material.uniforms.uSquash!.value=squash
  }
}
