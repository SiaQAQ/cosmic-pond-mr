import { Matrix4, Vector3, type XRTargetRaySpace } from 'three'
import type { PointingHand } from '../types/contracts-m35'
import { BOT, TANK, DEX, FIRST_FISH, type FishingSession } from '../gameplay/FishingSession'
import { CastMotion } from './CastMotion'
import { ROD_PITCH } from '../assets/Handheld'
import { REEL_ATTACH_DISTANCE } from '../gameplay/FishingLoopEngine'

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

/** Per-hand, allocation-free probe. Keep the two hits separate until
 * the hand with the most recent deliberate movement has been chosen. */
class UIPointer {
  readonly origin=new Vector3()
  readonly dir=new Vector3()
  readonly tip=new Vector3()
  readonly side:PointingHand
  private readonly lastDir=new Vector3()
  private readonly lastOrigin=new Vector3()
  private readonly point=new Vector3()
  moved=false
  fresh=false
  hit=false
  contact=false
  latched=false
  sector=false
  near=false
  desk=-1
  constructor(side:PointingHand){this.side=side}
  reset(){
    this.hit=this.sector=this.near=this.contact=this.latched=this.moved=this.fresh=false
    this.desk=-1
    this.lastDir.setScalar(0)
  }
  sample(h:XRHand|undefined,g:FishingSession){
    if(!h){this.reset();return}
    const wasHit=this.hit,previous=this.desk
    this.origin.copy(h.ray.position)
    this.dir.set(0,0,-1).applyQuaternion(h.ray.quaternion)
    if(h.trackedFinger && h.fingertip)this.tip.copy(h.fingertip)
    else this.tip.copy(this.origin).addScaledVector(this.dir,.085)
    this.moved=this.lastDir.distanceToSquared(this.dir)>.00010 || this.lastOrigin.distanceToSquared(this.origin)>.000045
    if(this.moved){
      this.lastDir.copy(this.dir)
      this.lastOrigin.copy(this.origin)
    }
    const market=g.market,table=g.draw.desk
    const down=h.pressed || this.side==='left' && (h.desk||xKey(h))
    this.hit=this.sector=this.contact=this.near=false
    this.desk=-1
    if(g.xrMarketOpen){
      this.near=market.finger(this.tip,false,.065)
      this.hit=this.near || market.aim(this.origin,this.dir,false)
      const touch=market.finger(this.tip)
      this.contact=touch && !this.latched && !down && market.ready
      if(touch)this.latched=true
      else if(!market.finger(this.tip,false,.105))this.latched=false
    }else if(table.visible && table.scale.x>.34 && !g.draw.drawing && !g.catchRecord &&
        g.engine.getPhase()==='idle' && !g.draw.pond.travelling && h.action!=='draw'){
      const scale=table.targetScale
      const a=this.tip.distanceTo(table.bot.screen(this.point))/scale
      const b=this.tip.distanceTo(table.readerScreen(this.point))/scale
      const tank=this.tip.distanceTo(g.tankPoint)/scale
      let nearest=Math.min(a,b),index=a<=b?BOT:DEX
      for(let i=0;i<3;i++){
        const d=this.tip.distanceTo(table.worldPoint(table.knobs[i]!,this.point))/scale
        if(d<nearest && d<.076){nearest=d;index=i}
      }
      this.near=nearest<(index<3?.060:.115)
      this.desk=this.near?index:g.pickDesk(this.origin,this.dir)
      this.hit=this.desk>=0
      // The soft sector controls stowing only. Never activate a purchase
      // from its generous margin, or steal a cast just outside a button.
      this.sector=this.hit || tank<.356 || Math.min(a,b)<.208 || nearest<.076 ||
        g.offset(this.origin,this.dir,g.tankPoint)<.308*scale ||
        g.offset(this.origin,this.dir,g.botPoint)<.199*scale ||
        g.offset(this.origin,this.dir,g.readerPoint)<.199*scale
      if(nearest<(index<3?.033:.071)){
        this.contact=!this.latched&&!down
        this.latched=true
      }else if(nearest>(index<3?.067:.135))this.latched=false
    }else this.latched=false
    this.fresh=this.hit && (!wasHit || previous!==this.desk)
  }
}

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
  private readonly axis=new Vector3()
  private lastTurn=0
  private previousY=0
  private previousZ=0
  private sampled=false
  private turning=false
  private wasA=false
  private wasB=false
  private wasX=false
  private xDrawing=false
  private stickLatched=false
  private directionQueued=0
  private boopAim=false
  private readonly changeStation=()=>{
    if(this.game.xr && this.sawLeft && !this.poking) this.game.cycle(this.directionQueued)
    this.directionQueued=0
  }
  private readonly motion=new CastMotion()
  private triggerGrip=false
  private firing=false
  private readonly releaseFlick=()=>{
    if(this.firing && this.game.xr && this.game.engine.getPhase()==='charging_cast')this.game.cast()
    this.firing=false
  }
  private poking=false
  private panelHit=false
  private sawLeft=false
  private readonly trackingLost=()=>{
    if(!this.sawLeft && this.game.xr) this.game.dropSafely()
  }
  private readonly leftUI=new UIPointer('left')
  private readonly rightUI=new UIPointer('right')
  private lastHand:PointingHand='left'
  private pressTarget=-1
  private tapHand:PointingHand='left'
  private readonly tapTip=new Vector3()
  private readonly tapped=()=>{
    if(!this.poking)return
    this.poking=false
    const g=this.game
    if(!g.xr)return
    if(this.pressTarget===-1){
      if(g.xrMarketOpen)g.market.tap(this.tapTip,this.tapHand)
    }else if(!g.xrMarketOpen && g.draw.desk.visible && !g.catchRecord){
      this.openTerminal(this.pressTarget,this.tapHand)
    }
  }
  private openTerminal(index:number,hand:PointingHand){
    const g=this.game
    this.lastHand=hand
    g.pointingHand=hand
    if(index===DEX)g.openXrMarket('dex')
    else if(index===BOT || index===TANK || index>=FIRST_FISH)g.openXrMarket()
    else if(index===1)g.openXrMarket('food',true)
    else if(index===0||index===2)g.openXrMarket('gear')
    if(g.xrMarketOpen){
      g.draw.sound.pulseHaptic(hand,.12,29)
    }
  }
  private winner(){
    const a=this.leftUI,b=this.rightUI
    if(!a.hit)return b.hit?b:null
    if(!b.hit)return a
    if(a.contact!==b.contact)return b.contact?b:a
    if(a.near!==b.near)return b.near?b:a
    if(a.fresh!==b.fresh)return b.fresh?b:a
    if(a.moved!==b.moved)return b.moved?b:a
    return this.lastHand==='right'?b:a
  }
  private showPointer(p:UIPointer){
    const g=this.game,m=g.market
    this.lastHand=g.pointingHand=p.side
    if(g.xrMarketOpen){
      this.panelHit=p.near?m.finger(p.tip,true,.065):m.aim(p.origin,p.dir)
      if(this.panelHit){
        g.draw.pointAt(m.point)
        g.draw.showRay(p.origin,true)
      }
    }else{
      g.setHover(p.desk)
      this.point(p,p.desk)
    }
    if(p.contact && !this.poking){
      this.tapTip.copy(p.tip)
      this.tapHand=p.side
      this.pressTarget=g.xrMarketOpen?-1:p.desk
      this.poking=true
      queueMicrotask(this.tapped)
    }
  }
  private aimingAtWater(hand:XRHand){
    const dir=this.direction(hand),o=hand.ray.position,p=this.game.draw.pond
    if(dir.y>-.16 || !p.visible || o.y<p.position.y)return false
    const k=(p.position.y-o.y)/dir.y
    return Math.hypot(o.x+dir.x*k-p.position.x,o.z+dir.z*k-p.position.z)<p.scale.x*.94
  }
  get pointing(){return this.game.xrMarketOpen?this.panelHit:this.boopAim || this.game.hover>=0}

  constructor(game:FishingSession) {this.game=game}
  reset(){
    this.leftUI.reset()
    this.rightUI.reset()
    this.game.toasterAim=this.game.rightOver=this.triggerGrip=false
    this.game.pointingHand=null
    this.sampled=this.turning=this.wasA=this.wasB=this.wasX=this.xDrawing=false
    this.firing=false
    this.motion.reset()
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
    this.poking=false
    if(isLeft(hand)){
      this.leftUI.reset()
      this.triggerGrip=false
      this.sawLeft=this.poking=this.panelHit=this.stickLatched=this.boopAim=false
      this.directionQueued=0
      g.draw.sound.left=undefined
      g.setCranking(false)
      g.setHover(-1)
      this.wasX=this.xDrawing=this.turning=false
      // Cancel an early squeeze too. Tracking loss is never a sale or toss.
      g.dropSafely()
    }else{
      this.rightUI.reset()
      g.rightOver=false
      this.firing=false
      this.motion.reset()
      this.sampled=this.wasA=this.wasB=false
      g.draw.sound.right=undefined
      g.clearInput()
    }
  }
  private direction(hand:XRHand) {return this.ray.set(0,0,-1).applyQuaternion(hand.ray.quaternion)}
  triggerStart(hand:XRHand):TriggerAction {
    const g=this.game
    const side=isLeft(hand)?'left':'right'
    this.lastHand=side
    const pointer=isLeft(hand)?this.leftUI:this.rightUI
    let water=false
    if(g.xrMarketOpen){
      if(!g.market.ready)return 'interact'
      g.pointingHand=side
      if(pointer.near && g.market.finger(pointer.tip)){
        g.market.tap(pointer.tip,side)
        return 'interact'
      }
      water=side==='right' && !g.market.aim(hand.ray.position,this.direction(hand),false) && this.aimingAtWater(hand)
      if(!water){
        g.market.press(hand.ray.position,this.direction(hand),side)
        return 'interact'
      }
      g.closeXrMarket()
    }
    if(g.draw.pond.travelling)return 'interact'
    const desk=isLeft(hand) && (hand.desk || xKey(hand))
    if(!water && !desk && g.engine.getPhase()==='idle' && !g.catchRecord && !g.draw.drawing){
      const index=pointer.near?pointer.desk:g.pickDesk(hand.ray.position,this.direction(hand))
      // A resident crossing the tank must not change a water cast into
      // a shop click. Intentional near touches, knobs and screens win.
      const throughTank=side==='right' && !pointer.near && (index===TANK || index>=FIRST_FISH) && this.aimingAtWater(hand)
      if(index>=0 && !throughTank){
        this.openTerminal(index,side)
        return 'interact'
      }
    }
    if(!isLeft(hand)){
      g.rightOver=false
      if(!g.draw.pond.visible) return 'draw'
      if(g.catchRecord)return 'interact'
      if(g.engine.getPhase()==='bite_window') g.hook()
      else if(g.charge()){
        // An intentional cast restores the guide now, even mid spring.
        const tools=g.tools
        tools.right.quaternion.copy(hand.ray.quaternion)
        tools.right.rotateX(-ROD_PITCH)
        tools.restoreRod()
        g.aimCast(hand.ray.position,this.direction(hand))
        this.motion.begin(tools.right.position,this.ray)
        this.firing=false
      }
      return 'rod'
    }
    if(!desk && g.body.onLine){
      this.triggerGrip=true
      g.requestGrip()
      return 'interact'
    }
    if(!desk&&g.honk())return 'interact'
    if(g.body.phase==='held' || g.body.transferring || g.body.onLine && !xKey(hand)) return 'interact'
    if(!desk && !g.tools.cranking && g.rules.obstacle(hand.ray.position,this.direction(hand),g.engine.tunerTier>=2) && g.nudge()) return 'interact'
    if(g.engine.attached || g.tools.cranking && !desk) return 'interact'
    if(desk){
      this.xDrawing=true
      return 'draw'
    }
    return g.catchRecord?'interact':'draw'
  }
  triggerEnd(hand:XRHand) {
    if(isLeft(hand) && this.triggerGrip){
      this.triggerGrip=false
      if(!hand.desk)this.game.release()
    }
    if(hand.action==='rod' && this.game.engine.getPhase()==='charging_cast'){
      const m=this.motion
      if(m.ready)this.game.swing(m.heading,m.peak,m.power)
      this.game.cast(hand.ray.position,this.direction(hand))
      this.firing=false
    }
  }
  squeeze(hand:XRHand,start:boolean){
    const g=this.game
    if(!isLeft(hand)){
      g.engine.braced=start
      return
    }
    if(!hand.ray.visible){g.dropSafely();return}
    if(!start){
      if(!this.triggerGrip)g.release()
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
    if(f.getPhase()==='charging_cast' && right.action==='rod' && !this.firing){
      const m=this.motion,fire=m.sample(p,this.direction(right),dt)
      f.drawBack=m.draw
      if(fire){
        g.swing(m.heading,m.peak,m.power)
        this.firing=true
        queueMicrotask(this.releaseFlick)
      }
    }
    if(this.sampled && dt>.001 && dt<.1 && p.distanceToSquared(this.lastPos)<.038 && f.getPhase()==='bite_window'){
      const upward=Math.max(p.y-this.lastPos.y,(t.tip.y-this.lastTip.y)*.65)/dt
      g.hook(upward)
    }
    this.lastPos.copy(p)
    this.lastTip.copy(t.tip)
    this.sampled=true
  }
  private couple(left:XRHand,near:boolean){
    const g=this.game,t=g.tools
    if(near && !t.cranking) g.draw.sound.pulseHaptic('left',.13,27)
    g.setCranking(near,near && left.pressed)
    if(!near || !left.pressed || g.engine.getPhase()!=='reeling_fight'){
      this.turning=false
      return
    }
    // Measure both samples around the *same* centre in the physical right
    // grip frame. Load-induced pitch moves the model's axle every frame,
    // even if neither player hand moves. It must not turn the handle.
    this.inverse.copy(t.right.matrix).invert()
    const p=this.local.copy(t.left.position).applyMatrix4(this.inverse)
    const hub=this.axis.copy(t.hub).applyMatrix4(this.inverse)
    const y=p.y-hub.y,z=p.z-hub.z,r2=y*y+z*z
    if(r2<.000064){this.turning=false;return}
    if(this.turning){
      const a=this.previousY-hub.y,b=this.previousZ-hub.z
      const delta=Math.atan2(a*z-b*y,a*y+b*z)
      // Accumulate 1.5 mm of arc (at most .04 rad) when starting or
      // reversing. Once moving, follow slow continuous turns frame for
      // frame. A stationary sample stops immediately, with no tail.
      const threshold=this.lastTurn*delta>0?.0002:.0015
      if(delta*delta<.04*.04 && delta*delta*r2<threshold*threshold){
        this.lastTurn=0
        return
      }
      this.lastTurn=delta> -1.32 && delta<1.32?delta:0
      g.manualDelta+=this.lastTurn
    }else this.lastTurn=0
    this.previousY=p.y
    this.previousZ=p.z
    this.turning=true
  }
  private point(hand:UIPointer,index:number){
    const g=this.game,d=g.draw.desk
    if(index<3) d.worldPoint(d.knobs[index]!,this.aim)
    else if(index===BOT) this.aim.copy(g.botPoint)
    else if(index===DEX)this.aim.copy(g.readerPoint)
    else if(index===TANK) this.aim.copy(g.tankPoint)
    else this.aim.copy(d.fishPositions[index-FIRST_FISH]!)
    g.draw.pointAt(this.aim)
    g.draw.showRay(hand.origin,true)
  }
  /** Returns true if the left ray may be used for drawing this frame. */
  update(left:XRHand|undefined,right:XRHand|undefined,dt:number) {
    const g=this.game,t=g.tools
    this.boopAim=g.toasterAim=false
    g.draw.sound.left=left?.source
    g.draw.sound.right=right?.source
    if(right) this.sampleRight(right,dt)
    else {
      this.firing=false
      this.sampled=false
      g.motorHeld=g.engine.braced=false
    }
    if(!left && this.sawLeft){this.triggerGrip=false;queueMicrotask(this.trackingLost)}
    this.sawLeft=!!left
    this.leftUI.sample(left,g)
    this.rightUI.sample(right,g)
    g.rightOver=this.rightUI.sector && !g.xrMarketOpen
    g.pointingHand=null
    this.panelHit=false
    const pointer=this.winner()
    if(g.xrMarketOpen){
      if(pointer)this.showPointer(pointer)
      else g.market.unpoint()
      this.turning=false
      g.setCranking(false)
      g.setHover(-1)
      this.wasX=!!left&&xKey(left)
      this.stickLatched=Math.abs(left?.source?.gamepad?.axes[2]??0)>.31
      return false
    }
    if(!left){
      this.turning=false
      g.setCranking(false)
      if(pointer){this.showPointer(pointer);return false}
      g.setHover(-1)
      return !g.draw.pond.visible
    }
    const stick=left.source?.gamepad?.axes[2]??0
    const flick=Math.abs(stick)>.64 && !this.stickLatched
    if(Math.abs(stick)<.31)this.stickLatched=false
    else if(flick)this.stickLatched=true
    const x=xKey(left)
    if(x && !this.wasX) this.xDrawing=left.pressed
    if(x && left.pressed) this.xDrawing=true
    if(!x && this.wasX && !this.xDrawing && !g.engine.attached && !g.body.transferring) g.showDesk(true)
    this.wasX=x
    const desk=x || left.desk
    const near=!!right && !g.rightOver && !this.leftUI.near && g.draw.pond.visible && !desk && !g.draw.drawing && !g.catchRecord &&
      t.left.position.distanceToSquared(t.hub)<=REEL_ATTACH_DISTANCE*REEL_ATTACH_DISTANCE
    this.couple(left,near)
    // An idle ray on the new reader must never swallow the other hand's
    // stick. Reserve the bait knob for its original tune-bait gesture.
    if(flick && !left.pressed && !desk && left.action!=='draw' && !pointer?.contact && g.canTravel && g.draw.pond.visible){
      if(this.leftUI.desk===1){
        g.cycleBait(stick>0?1:-1)
        g.draw.sound.pulseHaptic('left',.085,20)
      }else{
        this.directionQueued=stick
        queueMicrotask(this.changeStation)
      }
    }
    if(pointer && !near && !desk && !g.draw.drawing){this.showPointer(pointer);return false}
    if(!near&&!desk&&!g.draw.drawing&&!g.catchRecord&&g.draw.pond.visible&&!g.draw.pond.travelling
      &&g.rules.obstacle(left.ray.position,this.direction(left),g.engine.tunerTier>=2)){
      this.boopAim=g.toasterAim=true
      g.draw.pointAt(g.rules.toaster)
      g.draw.showRay(left.ray.position)
      g.setHover(-1)
      return false
    }
    if(near || g.engine.attached || g.engine.getPhase()==='charging_cast' || g.body.onLine && !x || g.body.phase==='held' || g.body.transferring){
      g.setHover(-1)
      return false
    }
    g.setHover(-1)
    return (!g.catchRecord || desk) && (!left.pressed || left.action==='draw')
  }
}
