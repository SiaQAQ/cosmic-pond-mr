import { Matrix4, Vector3, type XRTargetRaySpace } from 'three'
import { BOT, TANK, FIRST_FISH, type FishingSession } from '../gameplay/FishingSession'
import { LIFT_SPEED, REEL_ATTACH_DISTANCE, crankTurn } from '../gameplay/FishingLoopEngine'

export type TriggerAction='none'|'draw'|'rod'|'interact'
export interface XRHand {
  ray:XRTargetRaySpace
  source?:XRInputSource
  pressed:boolean
  desk:boolean
  action:TriggerAction
  fingertip?:Vector3
  trackedFinger?:boolean
}

const isLeft=(hand:XRHand)=>hand.source?.handedness==='left'
const xKey=(hand:XRHand)=>!!hand.source?.gamepad?.buttons[4]?.pressed

/** The real controller pose is independent of the snapped glove. The crank is
 * measured about the rod's own X axis, even as the right hand turns. */
export class XRFishingInput {
  private game:FishingSession
  private readonly ray=new Vector3()
  private readonly aim=new Vector3()
  private readonly inverse=new Matrix4()
  private readonly lastPos=new Vector3()
  private readonly lastTip=new Vector3()
  private readonly local=new Vector3()
  private previous=0
  private sampled=false
  private turning=false
  private wasA=false
  private wasB=false
  private wasX=false
  private xDrawing=false
  private choosing=false
  private stickLatched=false
  private directionQueued=0
  private boopAim=false
  private readonly changeStation=()=>{
    if(this.game.xr && this.sawLeft && !this.poking) this.game.cycle(this.directionQueued)
    this.directionQueued=0
  }
  private speed=0
  private poking=false
  private panelHit=false
  private sawLeft=false
  private readonly trackingLost=()=>{
    if(!this.sawLeft && this.game.xr) this.game.dropSafely()
  }
  private readonly pokeHand=new Vector3()
  private readonly screenPoint=new Vector3()
  private openPoked=()=>{
    if(this.poking && !this.game.xrMarketOpen && this.game.xr) this.game.openXrMarket()
  }
  get pointing(){return this.game.xrMarketOpen?this.panelHit:this.boopAim || this.game.hover>=0}

  constructor(game:FishingSession) {this.game=game}
  reset(){
    this.sampled=this.turning=this.choosing=this.wasA=this.wasB=this.wasX=this.xDrawing=false
    this.speed=0
    this.sawLeft=this.poking=this.panelHit=this.stickLatched=this.boopAim=false
    this.directionQueued=0
    const g=this.game
    g.clearInput()
    g.closeXrMarket()
    g.setHover(-1)
    g.draw.sound.left=g.draw.sound.right=undefined
  }
  disconnect(hand:XRHand){
    const g=this.game
    if(isLeft(hand)){
      this.sawLeft=this.poking=this.panelHit=this.stickLatched=this.boopAim=false
      this.directionQueued=0
      g.draw.sound.left=undefined
      g.setCranking(false)
      g.setHover(-1)
      g.closeXrMarket()
      this.wasX=this.xDrawing=this.turning=this.choosing=false
      // Cancel an early squeeze too. Tracking loss is never a sale or toss.
      g.dropSafely()
    }else{
      this.speed=0
      this.sampled=this.wasA=this.wasB=false
      g.draw.sound.right=undefined
      g.clearInput()
    }
  }
  private direction(hand:XRHand) {return this.ray.set(0,0,-1).applyQuaternion(hand.ray.quaternion)}
  triggerStart(hand:XRHand):TriggerAction {
    const g=this.game
    if(g.xrMarketOpen){
      if(isLeft(hand)) g.market.press(hand.ray.position,this.direction(hand))
      return 'interact'
    }
    if(g.draw.pond.travelling) return 'interact'
    if(!isLeft(hand)){
      if(!g.draw.pond.visible) return 'draw'
      if(g.catchRecord){
        g.liftCatch()
        return 'interact'
      }
      if(g.engine.getPhase()==='bite_window') g.hook()
      else if(g.charge())g.aimCast(hand.ray.position,this.direction(hand))
      return 'rod'
    }
    const desk=hand.desk || xKey(hand)
    if(!desk&&g.honk())return 'interact'
    if(g.body.phase==='held' || g.body.transferring || g.body.onLine && !xKey(hand)) return 'interact'
    if(!desk && !g.tools.cranking && g.rules.obstacle(hand.ray.position,this.direction(hand),g.engine.tunerTier>=2) && g.nudge()) return 'interact'
    if(g.engine.attached || g.tools.cranking && !desk) return 'interact'
    if(desk){
      this.xDrawing=true
      return 'draw'
    }
    const index=g.pickDesk(hand.ray.position,this.direction(hand))
    if(index>=0){
      if(index===0 || index===2) g.openXrMarket('gear')
      else if(index===1) g.openXrMarket('food',true)
      else if(index===BOT) g.openXrMarket()
      return 'interact'
    }
    return g.catchRecord?'interact':'draw'
  }
  triggerEnd(hand:XRHand) {
    if(hand.action==='rod' && this.game.engine.getPhase()==='charging_cast')
      this.game.cast(hand.ray.position,this.direction(hand),this.speed)
  }
  squeeze(hand:XRHand,start:boolean){
    const g=this.game
    if(!isLeft(hand)){
      g.engine.braced=start
      return
    }
    if(!hand.ray.visible){g.dropSafely();return}
    if(!start){
      g.release()
      return
    }
    if(g.xrMarketOpen || xKey(hand) || hand.pressed || g.engine.attached) return
    if(g.body.onLine) {
      g.requestGrip()
      return
    }
    if(!g.draw.desk.visible || !g.canCast) return
    const d=g.draw.desk
    let index=g.pickDesk(hand.ray.position,this.direction(hand))-FIRST_FISH
    let nearest=.096*d.scale.x
    for(let i=0;i<d.count;i++){
      const gap=d.fishPositions[i]!.distanceTo(g.tools.left.position)
      if(gap<nearest){nearest=gap;index=i}
    }
    if(index>=0){
      g.closeXrMarket()
      g.take(index)
    }
  }
  private sampleRight(right:XRHand,dt:number){
    const g=this.game,t=g.tools,f=g.engine,p=t.right.position
    if(f.getPhase()==='charging_cast')g.aimCast(right.ray.position,this.direction(right))
    const pad=right.source?.gamepad
    const a=!!pad?.buttons[4]?.pressed,b=!!pad?.buttons[5]?.pressed
    if(b && !this.wasB){
      if(g.xrMarketOpen) g.closeXrMarket()
      else g.recast()
    }
    if(a && !this.wasA && !g.xrMarketOpen && g.body.phase==='held') g.send(true)
    this.wasA=a
    this.wasB=b
    g.motorHeld=!g.xrMarketOpen && (a || (pad?.axes[3]??0)>.55)
    f.braced=right.desk
    t.resolveRod()
    if(this.sampled && dt>.001 && dt<.1 && p.distanceToSquared(this.lastPos)<.038){
      const wrist=p.distanceTo(this.lastPos)/dt
      const tip=t.tip.distanceTo(this.lastTip)/dt
      this.speed=Math.max(this.speed*Math.exp(-dt*7),Math.min(3,Math.max(wrist,tip*.55)))
      if(f.getPhase()==='bite_window'){
        const upward=Math.max(p.y-this.lastPos.y,(t.tip.y-this.lastTip.y)*.65)/dt
        g.hook(upward)
      }else if(g.body.phase==='lift_wait'){
        const toward=this.local.subVectors(g.camera.position,p)
        toward.y=0
        toward.normalize()
        const pull=this.aim.subVectors(p,this.lastPos)
        if(Math.max(pull.y,pull.dot(toward))/dt>=LIFT_SPEED) g.liftCatch()
      }
    }else this.speed=0
    this.lastPos.copy(p)
    this.lastTip.copy(t.tip)
    this.sampled=true
  }
  private couple(left:XRHand,near:boolean){
    const g=this.game,t=g.tools
    if(near && !t.cranking) g.draw.sound.pulseHaptic('left',.13,27)
    g.setCranking(near)
    if(!near || !left.pressed || g.engine.getPhase()!=='reeling_fight'){
      this.turning=false
      return
    }
    const p=this.local.copy(t.left.position).applyMatrix4(this.inverse.copy(t.rodPose).invert())
    const y=p.y-.10,z=p.z-.015
    if(y*y+z*z<.000324){this.turning=false;return}
    const angle=Math.atan2(z,y)
    if(this.turning){
      const delta=crankTurn(this.previous,angle)
      if(Math.abs(delta)<1.17) g.manualDelta+=g.rules.timeReversed?delta:Math.abs(delta)
    }
    this.previous=angle
    this.turning=true
  }
  private point(hand:XRHand,index:number){
    const g=this.game,d=g.draw.desk
    if(index<3) d.worldPoint(d.knobs[index]!,this.aim)
    else if(index===BOT) this.aim.copy(g.botPoint)
    else if(index===TANK) this.aim.copy(g.tankPoint)
    else this.aim.copy(d.fishPositions[index-FIRST_FISH]!)
    g.draw.pointAt(this.aim)
    this.aim.set(0,.165,0).applyQuaternion(g.tools.left.quaternion).add(g.tools.left.position)
    g.draw.showRay(this.aim)
    const horizontal=hand.source?.gamepad?.axes[2]??0
    if(index===1 && Math.abs(horizontal)>.64 && !this.choosing){
      g.cycleBait(horizontal>0?1:-1)
      this.choosing=true
      g.draw.sound.pulseHaptic('left',.085,20)
    }
    if(Math.abs(horizontal)<.3) this.choosing=false
  }
  /** Returns true if the left ray may be used for drawing this frame. */
  update(left:XRHand|undefined,right:XRHand|undefined,dt:number) {
    const g=this.game,t=g.tools
    this.boopAim=false
    g.draw.sound.left=left?.source
    g.draw.sound.right=right?.source
    if(right) this.sampleRight(right,dt)
    else {
      this.sampled=false
      g.motorHeld=g.engine.braced=false
    }
    if(!left){
      if(this.sawLeft){
        this.sawLeft=false
        queueMicrotask(this.trackingLost)
      }
      this.turning=this.panelHit=this.poking=false
      g.setCranking(false)
      g.setHover(-1)
      return !g.draw.pond.visible
    }
    this.sawLeft=true
    const stick=left.source?.gamepad?.axes[2]??0
    const flick=Math.abs(stick)>.64 && !this.stickLatched
    if(Math.abs(stick)<.31)this.stickLatched=false
    else if(flick)this.stickLatched=true
    if(g.xrMarketOpen){
      this.panelHit=g.market.aim(left.ray.position,this.direction(left))
      if(this.panelHit) {
        g.draw.pointAt(g.market.point)
        g.draw.showRay(left.ray.position)
      }
      g.setCranking(false)
      g.setHover(-1)
      this.wasX=xKey(left)
      return false
    }
    if(!g.draw.desk.visible || !g.canCast) this.poking=false
    else{
      const screen=g.draw.desk.bot.screen(this.screenPoint)
      const finger=left.trackedFinger && left.fingertip?left.fingertip:
        this.pokeHand.copy(left.ray.position).addScaledVector(this.direction(left),.085)
      const gap=finger.distanceTo(screen)/g.draw.desk.targetScale
      if(gap<.071 && !this.poking && !left.pressed && !left.desk){
        this.poking=true
        queueMicrotask(this.openPoked)
      }else if(gap>.135) this.poking=false
    }
    const x=xKey(left)
    if(x && !this.wasX) this.xDrawing=left.pressed
    if(x && left.pressed) this.xDrawing=true
    if(!x && this.wasX && !this.xDrawing && !g.engine.attached && !g.body.transferring) g.showDesk(true)
    this.wasX=x
    const desk=x || left.desk
    const near=!!right && g.draw.pond.visible && !desk && !g.draw.drawing && !g.catchRecord &&
      t.left.position.distanceToSquared(t.hub)<=REEL_ATTACH_DISTANCE*REEL_ATTACH_DISTANCE
    this.couple(left,near)
    if(!near&&!desk&&!g.draw.drawing&&!g.catchRecord&&g.draw.pond.visible&&!g.draw.pond.travelling
      &&g.rules.obstacle(left.ray.position,this.direction(left),g.engine.tunerTier>=2)){
      this.boopAim=true
      g.draw.pointAt(g.rules.toaster)
      g.draw.showRay(left.ray.position)
      g.setHover(-1)
      if(!g.engine.attached&&flick&&!left.pressed&&g.canTravel){
        this.directionQueued=stick
        queueMicrotask(this.changeStation)
      }
      return false
    }
    if(near || g.engine.attached || g.body.onLine && !x || g.body.phase==='held' || g.body.transferring){
      g.setHover(-1)
      return false
    }
    if(!desk && !g.draw.drawing && left.action!=='draw'){
      const hit=g.pickDesk(left.ray.position,this.direction(left))
      g.setHover(hit)
      if(hit>=0){this.point(left,hit);return false}
      if(flick && !left.pressed && g.canTravel && g.draw.pond.visible){
        this.directionQueued=stick
        queueMicrotask(this.changeStation)
      }
    }else g.setHover(-1)
    return (!g.catchRecord || desk) && (!left.pressed || left.action==='draw')
  }
}
