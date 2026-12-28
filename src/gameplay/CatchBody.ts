import { AlwaysStencilFunc, EqualStencilFunc, Matrix4, Mesh, Quaternion, Vector3 } from 'three'
import { ToyFlatCelShader } from '../shaders/ToyFlatCelShader'
import { fishGeometry } from '../assets/ProceduralToyFishBuilder'
import { chopstickHeight } from './PondGimmicks'
import { clockworkFossil } from '../assets/ClockworkFossil'
import { HOME_FISH } from './Angling'
import { clamp, type FishingLoopEngine } from './FishingLoopEngine'
import { FISH_CATALOG_SUMMARY, type FishQuirkTag, type FishSpeciesDef } from '../types/contracts'

export const FOSSIL=clockworkFossil()
const models=new Map<string,ReturnType<typeof fishGeometry>>(FISH_CATALOG_SUMMARY.map(f=>[f.id,fishGeometry(f)]))
export type BodyPhase='hidden'|'hooked'|'snatched'|'lift_wait'|'leaping'|'dangling'|'bouncing'|'held'|'thrown'|'to_tank'|'to_basket'
export class CatchBody {
  readonly mesh=new Mesh(fishGeometry(HOME_FISH[0]!),ToyFlatCelShader(false,true))
  readonly velocity=new Vector3()
  readonly target=new Vector3()
  private readonly origin=new Vector3()
  private readonly restingTip=new Vector3()
  private readonly tug=new Vector3()
  private readonly driftSpeed=new Vector3()
  private readonly headAtLift=new Vector3()
  private readonly drift=new Vector3()
  private landingTime=0
  private readonly front=new Vector3()
  private readonly side=new Vector3()
  private readonly player=new Vector3()
  private readonly rotation=new Quaternion()
  private readonly palmBasis=new Matrix4()
  private readonly initialGrip=new Quaternion()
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
  private xrMode=false
  private rhythm=10
  quirk:FishQuirkTag='none'
  diving=false
  fossil=false
  growing=0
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
  get transferring(){return this.phase==='to_tank' || this.phase==='to_basket'}
  get onLine(){return this.phase==='lift_wait' || this.phase==='leaping' || this.phase==='dangling'}
  get canGrab(){return !this.fossil&&(this.phase==='dangling' || this.phase==='bouncing' || this.phase==='thrown')}
  set shiny(enabled:boolean){this.mesh.material.uniforms.uShiny!.value=enabled?1:0}
  restOnHook(f:FishingLoopEngine,eye?:Vector3){
    this.track(f,eye)
    this.enter('lift_wait')
    this.origin.copy(this.position)
  }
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
  use(fish:FishSpeciesDef,scale=1,quirk:FishQuirkTag='none',fossil=false) {
    this.diving=false
    this.fossil=fossil
    this.growing=0
    this.quirk=quirk
    this.rhythm=quirk==='monday_blues'?4:quirk==='socially_anxious'?27:
      quirk==='just_woke_up'?2.8:quirk==='static_fuzzy'?19:quirk==='shiny_pastel'?13:10
    this.mesh.geometry=fossil?FOSSIL:models.get(fish.id)!
    this.shiny=!fossil&&quirk==='shiny_pastel'
    this.mesh.material.uniforms.uFossil!.value=fossil?1:0
    this.size=scale*(fish.bodyArchetype==='capsule_eel'?.112:fish.rarity==='legendary'?.166:.137)
    this.mesh.scale.setScalar(this.size)
  }
  hook(f:FishingLoopEngine,eye?:Vector3){
    this.use(f.fish,f.bodyScale,f.quirk,f.bone)
    this.enter('hooked')
    this.centre.fromArray(f.pond)
    this.radius=f.radius
    this.floor=this.centre.y
    this.mesh.material.stencilWrite=true
    this.mesh.material.stencilFunc=EqualStencilFunc
    this.mesh.material.stencilRef=1
    this.mesh.material.stencilWriteMask=0
    this.mesh.renderOrder=2
    if(f.orbIndex>=0) this.freeStencil()
    this.track(f,eye)
  }
  snatch(f:FishingLoopEngine,threat:number) {
    if(this.phase!=='snatched'){
      this.enter('snatched')
      this.freeStencil()
    }
    const p=f.bobber
    this.position.set(p[0],this.floor+chopstickHeight(threat)+.019,p[2]-.034)
    this.mesh.rotation.set(-.49,.38+.92*(1-threat),.214*Math.sin(this.time*25),'YXZ')
    this.mesh.scale.setScalar(this.size*.59*Math.min(1,threat*7.5))
    if(threat<=0)this.hide()
  }
  track(f:FishingLoopEngine,eye?:Vector3) {
    const scale=this.size*(.62+.38*f.progress)
    this.position.fromArray(f.bobber)
    // Keep the red float above the space helmet, and keep a very early
    // catch inside the room even if the bubble has barely left the water.
    if(f.orbIndex>=0)this.position.y=Math.max(this.floor+scale*.91,this.position.y-.087-scale*.83)
    else this.position.y-=f.hotCatch?.054:.21-.11*f.progress
    this.position.x+=Math.cos(f.phaseTime*6.4)*.038
    this.mesh.scale.setScalar(scale)
    // A water fish is viewed from above. In the room the player may be
    // seated below the catch, or be looking in from any side of the pond.
    if(f.orbIndex>=0 && eye){
      const x=eye.x-this.position.x,z=eye.z-this.position.z
      const pitch=-Math.atan2(eye.y-this.position.y,Math.sqrt(x*x+z*z))
      this.mesh.rotation.set(pitch+.096*Math.sin(5*this.time),Math.atan2(x,z)+.39*Math.cos(this.time*6),.36*Math.sin(this.time*7),'YXZ')
    }else this.mesh.rotation.set(-1.09,.39*Math.cos(f.phaseTime*6),.48*Math.sin(f.phaseTime*7),'YXZ')
  }
  /** Computes where the rod whips the landed fish right in front of the player. */
  private aimFront(camera:Vector3,cameraQuat?:Quaternion,xr=false){
    this.headAtLift.copy(camera)
    this.drift.setScalar(0)
    this.driftSpeed.setScalar(0)
    this.restingTip.setScalar(0)
    if(cameraQuat && xr){
      // A downward gaze is common when fishing. Only yaw defines "forward".
      this.front.set(0,0,1).applyQuaternion(cameraQuat)
      this.front.y=0
      if(this.front.lengthSq()<.001) this.front.set(0,0,1)
      this.front.normalize()
      this.side.set(-this.front.z,0,this.front.x)
      this.target.copy(camera).addScaledVector(this.front,-.545).addScaledVector(this.side,.066)
      this.target.y=Math.max(this.floor+.30,camera.y-.20)
    }else if(cameraQuat){
      this.target.set(-.106,-.015,-.868).applyQuaternion(cameraQuat).add(camera)
      this.target.y=Math.max(this.floor+.27,this.target.y)
    }else{
      this.target.copy(this.centre).addScaledVector(this.front,this.radius+.18)
      this.target.y=Math.max(this.floor+.62,camera.y-.35)
    }
  }
  /** Whip the landed fish up out of the pond and swing it right in front of the player on the line. */
  launch(f:FishingLoopEngine,camera:Vector3,cameraQuat?:Quaternion,xr=false){
    this.enter('leaping')
    this.xrMode=xr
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
    this.aimFront(camera,cameraQuat,xr)
    this.apex=clamp((this.target.y-this.origin.y)*.24,.16,.34)
    this.lift=clamp(this.player.distanceTo(this.centre)*.052,.05,.11)
    this.facing=Math.atan2(camera.x-this.target.x,camera.z-this.target.z)
    this.bounces=0
  }
  /** World-anchored on Quest so looking at the fish never pushes it away.
   * Small tugs on the line drive a damped pendulum. A step moves the anchor. */
  followFront(camera:Vector3,cameraQuat:Quaternion,xr:boolean,tip:Vector3,dt:number){
    if(this.phase!=='dangling' && this.phase!=='leaping') return
    this.player.copy(camera)
    if(!xr) {
      this.target.set(-.106,-.015,-.868).applyQuaternion(cameraQuat).add(camera)
      this.target.y=Math.max(this.floor+.27,this.target.y)
    }else{
      this.tug.subVectors(camera,this.headAtLift)
      if(this.tug.lengthSq()>.0064){
        this.tug.multiplyScalar(1-Math.exp(-dt*12))
        this.target.add(this.tug)
        this.headAtLift.add(this.tug)
      }
    }
    this.facing=Math.atan2(camera.x-this.target.x,camera.z-this.target.z)
    if(this.phase==='leaping' || !this.restingTip.lengthSq()) this.restingTip.copy(tip)
    const h=Math.min(.04,dt)
    this.tug.subVectors(tip,this.restingTip)
    this.tug.y*=.46
    this.tug.multiplyScalar(.32).clampLength(0,xr?.063:.081)
    this.driftSpeed.addScaledVector(this.tug.sub(this.drift),h*99).multiplyScalar(Math.exp(-h*9.7))
    this.drift.addScaledVector(this.driftSpeed,h).clampLength(0,.068)
    this.drift.y=clamp(this.drift.y,-.028,.028)
  }
  /** World-space point where the fishing line attaches to the swinging/dangling fish. */
  hookPoint(out:Vector3){
    // Aim inside the upper body, including the thin moonfish, so its
    // surface occludes the last millimetres and the line never floats free.
    return out.copy(this.position).addScaledVector(this.up,this.mesh.scale.x*.24)
  }
  /** Restoring a saved catch presents it dangling in front so the player can grab it right away. */
  recover(fish:FishSpeciesDef,centre:Vector3,radius:number,viewer:Vector3,viewerQuat?:Quaternion,xr=false) {
    this.use(fish)
    this.freeStencil()
    this.xrMode=xr
    this.centre.copy(centre)
    this.radius=radius
    this.floor=centre.y
    this.player.copy(viewer)
    this.front.subVectors(viewer,centre)
    this.front.y=0
    if(this.front.lengthSq()<.0025) this.front.set(0,0,1)
    this.front.normalize()
    this.side.set(-this.front.z,0,this.front.x)
    this.aimFront(viewer,viewerQuat,xr)
    this.facing=Math.atan2(viewer.x-this.target.x,viewer.z-this.target.z)
    this.position.copy(this.target)
    this.enter('dangling')
  }
  grab(grip?:Quaternion){
    // Present the face to the angler on first contact. The relative rotation
    // then follows the actual wrist, so the fish can be turned all the way.
    if(grip){
      this.mesh.quaternion.setFromRotationMatrix(this.palmBasis.lookAt(this.player,this.position,this.up))
      this.initialGrip.copy(grip).invert().multiply(this.mesh.quaternion)
    }else this.initialGrip.identity()
    this.origin.copy(this.position)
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
    const blend=clamp(this.time/(xr?.075:.18))
    this.position.lerpVectors(this.origin,this.localOffset,blend*blend*(3-2*blend))
    this.mesh.quaternion.copy(q)
    if(xr) this.mesh.quaternion.multiply(this.initialGrip)
    this.rotation.setFromAxisAngle(this.up,this.spin)
    this.mesh.quaternion.multiply(this.rotation)
    const flick=this.quirk==='just_woke_up'?-.19:this.quirk==='monday_blues'?.185:0
    this.mesh.rotateX(this.tilt+flick+.046*Math.sin(this.time*this.rhythm*.5))
    this.mesh.rotateZ(.082*Math.sin(this.time*this.rhythm*.6))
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
  honk(){
    if(this.phase==='held')this.shock=1
  }
  deliver(tank:boolean,target:Vector3,dive=false){
    this.diving=dive
    this.enter(tank?'to_tank':'to_basket')
    this.freeStencil()
    this.origin.copy(this.position)
    this.target.copy(target)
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
  /** Only a hooked, stationary fossil may rewind. Saving is deferred until
   * the living body has finished the one-shot growth animation. */
  revive(dt:number,reversed:boolean){
    if(!this.fossil||this.phase!=='dangling'||(!reversed&&!this.growing))return false
    this.growing+=dt
    const u=clamp(this.growing/.76)
    if(u<.36){
      this.mesh.scale.multiplyScalar(1-.76*Math.pow(u/.36,2))
    }else{
      const k=(u-.36)/.64
      this.mesh.geometry=models.get('rewind_coelacanth')!
      this.mesh.scale.multiplyScalar(.24+.76*k+.43*Math.sin(Math.PI*k))
    }
    this.mesh.rotateZ(Math.PI*2*u)
    this.mesh.material.uniforms.uFossil!.value=1-u
    if(u<1) return false
    this.shiny=this.quirk==='shiny_pastel'
    this.fossil=false
    this.growing=0
    return true
  }
  update(dt:number){
    if(this.phase==='hidden') return
    this.time+=dt
    const t=this.time
    this.landed=false
    this.shock*=Math.exp(-14*dt)
    let squash=.03*Math.sin(t*10)+(this.phase==='held'?.32*this.shock:0)
    switch(this.phase){
      case 'hooked':
        break
      case 'lift_wait':
        this.position.copy(this.origin)
        this.position.y+=.009*Math.sin(t*12)
        break
      case 'leaping':{
        const u=clamp(t/.45), lift=Math.sin(u*Math.PI), ease=u*u*(3-2*u)
        this.position.lerpVectors(this.origin,this.target,ease).addScaledVector(this.front,this.lift*lift)
        this.position.y=this.origin.y*(1-ease)+this.target.y*ease+this.apex*4*u*(1-u)
        if(this.mesh.material.stencilWrite && this.position.y>this.floor-.05) this.freeStencil()
        this.mesh.rotation.set(-.58+.36*lift,this.facing+.42*Math.sin(u*6.28),.24*Math.sin(u*9.4),'YXZ')
        this.mesh.scale.setScalar(this.size*(this.xrMode?.78:.92)*(1+.12*lift))
        squash=-.11*Math.sin(2*u*Math.PI)
        if(u>=1){
          this.enter('dangling')
          this.position.copy(this.target)
        }
        break
      }
      case 'dangling':{
        const swing=Math.sin(t*5.7)*Math.exp(-t*1.65)*(this.xrMode?.065:.105)+Math.sin(t*2.1)*.019
        const bob=.016*Math.sin(t*6.8)*Math.exp(-t*.8)+.009*Math.sin(t*3.3)
        this.position.copy(this.target).addScaledVector(this.side,swing).add(this.drift)
        this.position.y+=bob
        this.mesh.rotation.set((this.xrMode?-.27:-.58)+.11*Math.sin(t*5.4),this.facing+.26*Math.sin(t*2.4),swing*1.85,'YXZ')
        this.mesh.scale.setScalar(this.size*(this.xrMode?.76:.92))
        squash=.05*Math.sin(t*11)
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
      case 'to_tank': case 'to_basket':{
        const u=clamp(t/(this.diving?.89:this.phase==='to_tank'?.58:.34))
        this.position.lerpVectors(this.origin,this.target,u)
        this.position.y+=(this.diving?.421:.21)*Math.sin(Math.PI*u)
        if(this.diving){
          this.mesh.scale.setScalar(this.size*(.74+.18*Math.sin(u*Math.PI))*(1-clamp((u-.83)/.17)))
          this.mesh.rotation.set(-.37+u*5.81,this.facing,.24*Math.sin(u*11),'YXZ')
        }else{
          this.mesh.scale.setScalar(this.size*(1-(this.phase==='to_tank'?.75:1)*u))
          this.mesh.rotateY(6*dt)
        }
        this.arrived=u===1
        break
      }
    }
    this.mesh.material.uniforms.uWigglePhase!.value=t*(this.fossil?0:this.phase==='held'?this.rhythm:this.phase==='dangling'?13:15)
    this.mesh.material.uniforms.uSquash!.value=squash
  }
}
