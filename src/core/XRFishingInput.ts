import { Matrix4, Vector3, type XRTargetRaySpace } from 'three'
import { BOT, TANK, FIRST_FISH, type FishingSession } from '../gameplay/FishingSession'
import { REEL_ATTACH_DISTANCE, crankTurn } from '../gameplay/FishingLoopEngine'

export type TriggerAction='none'|'draw'|'rod'|'interact'
export interface XRHand {
  ray:XRTargetRaySpace
  source?:XRInputSource
  pressed:boolean
  desk:boolean
  action:TriggerAction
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
  private speed=0
  get pointing(){return this.game.hover>=0}

  constructor(game:FishingSession) {this.game=game}
  reset(){
    this.sampled=this.turning=this.choosing=this.wasA=this.wasB=this.wasX=this.xDrawing=false
    this.speed=0
    const g=this.game
    g.clearInput()
    g.setHover(-1)
    g.draw.sound.left=g.draw.sound.right=undefined
  }
  disconnect(hand:XRHand){
    const g=this.game
    if(isLeft(hand)){
      g.draw.sound.left=undefined
      g.setCranking(false)
      g.setHover(-1)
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
    if(!isLeft(hand)){
      if(!g.draw.pond.visible) return 'draw'
      if(g.body.phase==='held'){
        g.send(false)
        return 'interact'
      }
      if(g.engine.getPhase()==='bite_window') g.hook()
      else g.charge()
      return 'rod'
    }
    const desk=hand.desk || xKey(hand)
    if(g.body.phase==='held' || g.body.transferring) return 'interact'
    if(g.engine.attached || g.tools.cranking && !desk) return 'interact'
    if(desk){
      this.xDrawing=true
      return 'draw'
    }
    const index=g.pickDesk(hand.ray.position,this.direction(hand))
    if(index>=0){
      if(index===0) g.upgrade('rod')
      else if(index===2) g.upgrade('tuner')
      else if(index===1) g.equip(g.baitPreview)
      else if(index===BOT) g.chat()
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
    if(!start){
      g.release()
      return
    }
    if(xKey(hand) || hand.pressed || g.engine.attached) return
    if(g.body.canGrab || g.body.phase==='leaping') {
      // Grip can call the only loose catch into the palm from a seated pose.
      g.grab()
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
    if(index>=0) g.take(index)
  }
  private sampleRight(right:XRHand,dt:number){
    const g=this.game,t=g.tools,f=g.engine,p=t.right.position
    const pad=right.source?.gamepad
    const a=!!pad?.buttons[4]?.pressed,b=!!pad?.buttons[5]?.pressed
    if(b && !this.wasB) g.recast()
    if(a && !this.wasA && g.catchRecord && !g.body.transferring) g.send(true)
    this.wasA=a
    this.wasB=b
    g.motorHeld=a || (pad?.axes[3]??0)>.55
    f.braced=right.desk
    t.resolveRod()
    if(this.sampled && dt>.001 && dt<.1 && p.distanceToSquared(this.lastPos)<.038){
      const wrist=p.distanceTo(this.lastPos)/dt
      const tip=t.tip.distanceTo(this.lastTip)/dt
      this.speed=Math.max(this.speed*Math.exp(-dt*7),Math.min(3,Math.max(wrist,tip*.55)))
      if(f.getPhase()==='bite_window'){
        const upward=Math.max(p.y-this.lastPos.y,(t.tip.y-this.lastTip.y)*.65)/dt
        g.hook(upward)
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
      if(Math.abs(delta)<1.17) g.manualDelta+=Math.abs(delta)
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
    g.draw.sound.left=left?.source
    g.draw.sound.right=right?.source
    if(right) this.sampleRight(right,dt)
    else {
      this.sampled=false
      g.motorHeld=g.engine.braced=false
    }
    if(!left){
      this.turning=false
      g.setCranking(false)
      g.setHover(-1)
      return !g.draw.pond.visible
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
    if(near || g.engine.attached || g.body.phase==='held' || g.body.transferring){
      g.setHover(-1)
      return false
    }
    if(!desk && !g.draw.drawing && left.action!=='draw'){
      const hit=g.pickDesk(left.ray.position,this.direction(left))
      g.setHover(hit)
      if(hit>=0){this.point(left,hit);return false}
    }else g.setHover(-1)
    return (!g.catchRecord || desk) && (!left.pressed || left.action==='draw')
  }
}
