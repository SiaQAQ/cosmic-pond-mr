import { Group, Vector3, type PerspectiveCamera } from 'three'
import { FishingRig } from '../assets/FishingRig'
import type { HeldTools } from '../assets/Handheld'
import type { Mood } from '../assets/BoopBot'
import type { Drawing } from '../spatial/Drawing'
import { ComicBubblePopFX } from '../shaders/ComicBubblePopFX'
import { BAIT_IDS, PERF_BUDGETS, type BaitId, type CaughtFishInstance } from '../types/contracts'
import { BAITS, HOME, OPEN_WATER, SPECIES, baitNumber, reward } from './Angling'
import { FishingLoopEngine, FLICK_SPEED, type Point } from './FishingLoopEngine'
import { CatchBody } from './CatchBody'
import { WorkshopManager, type Purchase, type Track } from './WorkshopManager'

const FISH_LINES:Record<string,string>={
  dew_guppy:'放我下来，还差八百步！', mint_moon:'我是满月，没加糖。',
  orchid_octo:'等一下，我在解鞋带！', comet_loach:'别碰刘海，那是氧气！',
  crooked_king:'护驾！朕的皇冠歪了！',
}
const MAX_FISH=PERF_BUDGETS.MAX_AQUARIUM_LIVE_FISH
export const BOT=3, TANK=4, FIRST_FISH=5
export const TANK_CENTRE=new Vector3(0,.248,0)
const UP=new Vector3(0,1,0)

function assign(out:Point,v:Vector3) {
  out[0]=v.x
  out[1]=v.y
  out[2]=v.z
}

/** One source of truth for the headset and simulator. Discrete inventory and
 * caption changes are committed between frames, never in the line solver. */
export class FishingSession {
  readonly world=new Group()
  readonly engine=new FishingLoopEngine()
  readonly rig=new FishingRig(this.engine)
  readonly body=new CatchBody()
  readonly fx=new ComicBubblePopFX()
  readonly workshop:WorkshopManager
  readonly draw:Drawing
  readonly tools:HeldTools
  readonly camera:PerspectiveCamera
  readonly tankPoint=new Vector3()
  readonly botPoint=new Vector3()
  private readonly point=new Vector3()
  private readonly side=new Vector3()
  private readonly rayDelta=new Vector3()
  private readonly origin:Point=[0,0,0]
  private readonly target:Point=[0,0,0]
  private readonly desktop:Point=[0,.78,0]
  private queued=false
  private caught:CaughtFishInstance|null=null
  private ticks=0
  private pulse=0
  private speechTime=0
  private tankTime=0
  private lift=0
  private fromThrow=false
  private wasHot=false
  private shot=false
  // The result UI can appear a few frames before the mesh clears the rim.
  // Remember the first action, but never detach a submerged fish.
  private surfaceAction:'grab'|'tank'|'bot'|null=null
  private autoDesk=false
  private lastPhase=this.engine.getPhase()
  private lastBody=this.body.phase
  motorHeld=false
  manualDelta=0
  xr=false
  dragging=false
  speech=''
  speakingFish=false
  hover=-1
  baitIndex=0
  onChange?:()=>void

  constructor(draw:Drawing,tools:HeldTools,camera:PerspectiveCamera,workshop=new WorkshopManager()){
    this.draw=draw
    this.tools=tools
    this.camera=camera
    this.workshop=workshop
    this.world.add(this.rig,this.body.mesh,this.fx.mesh)
    this.world.name='Fishing and catches'
    this.syncGear()
    this.fill()
    draw.onPlaced=desk=>this.placed(desk)
    draw.onRejected=message=>{
      if(this.xr) this.say(message,'worry')
    }
    this.recenter(false)
  }
  get available(){return this.draw.pond.visible && !this.workshop.pending && !this.caught && !this.draw.drawing}
  get canCast(){return this.available && this.engine.getPhase()==='idle'}
  get full(){return this.workshop.tank.length>=MAX_FISH}
  get auto(){return this.workshop.state.reelMode==='comfort_auto_motor'}
  get baitPreview(){return BAIT_IDS[this.baitIndex]!}
  get autoPlaced(){return this.autoDesk}
  get catchRecord(){return this.draw.pond.visible?this.workshop.pending??this.caught:null}
  get transferValue(){const f=this.catchRecord;return f?reward(f):0}
  get hot(){return this.engine.getLineTension()>=.73}
  setHover(index:number){
    if(this.hover===index) return
    this.hover=index
    this.change()
  }
  setCranking(active:boolean){
    if(this.tools.cranking===active) return
    this.tools.cranking=active
    this.change()
  }
  private syncGear(){
    const w=this.workshop, state=w.state, f=this.engine
    this.draw.maxRadius=w.maxRadius
    this.tools.rodTier=f.rodTier=state.rodTier
    this.tools.tunerTier=f.tunerTier=state.tunerTier
    f.bait=state.equippedBait
    this.baitIndex=baitNumber(f.bait)
    this.draw.pond.reef.sonar(state.tunerTier)
  }
  private fill(){
    this.draw.desk.fill(this.workshop.tank)
    this.draw.desk.update(0)
  }
  private change(){
    if(!this.queued){
      this.queued=true
      queueMicrotask(this.flush)
    }
  }
  private flush=()=>{
    this.queued=false
    if(this.caught) {
      this.workshop.register(this.caught)
      this.caught=null
    }
    if(this.body.arrived && this.body.transferring){
      const tank=this.body.phase==='to_tank'
      const value=tank?0:this.workshop.settle()
      if(tank && !this.workshop.addToTank()){
        this.body.grab()
        this.say('满员了，先腾个床位！','worry')
        return
      }
      this.fx.burst(this.body.position,true,14,.62)
      if(tank){
        this.fill()
        this.draw.sound.playSplash()
        this.say(this.full?'八位住客！满房啦！':'包吃包住，不包早起。','happy',true)
      } else {
        this.draw.sound.playCoin()
        this.say('星币 +'+value+'，鱼去上班啦！','star',true)
      }
      this.body.hide()
      this.engine.cancel()
      this.draw.pond.reef.hideHooked(null)
      this.clearInput()
    }
    this.onChange?.()
  }
  clearInput(){
    this.surfaceAction=null
    this.motorHeld=this.engine.braced=this.tools.cranking=false
    this.manualDelta=0
    if(this.engine.getPhase()==='charging_cast') this.engine.cancel()
    this.change()
  }
  private say(line:string,mood:Mood,voice=false,fish=false){
    this.speech=line
    this.speakingFish=fish
    this.speechTime=fish?3.6:2.9
    this.draw.desk.bot.emote(mood,this.speechTime)
    if(voice) this.draw.sound.playBoopBotGibberish(false)
    this.change()
  }
  private silence(){
    this.speech=''
    this.speechTime=0
    this.speakingFish=false
    this.change()
  }
  private restore(){
    const pending=this.workshop.pending
    if(!pending || !this.draw.pond.visible) return
    const fish=SPECIES.get(pending.speciesId)!
    const state=this.draw.pond.getState()!
    this.engine.handBack()
    this.engine.fish=fish
    this.body.recover(fish,this.point.fromArray(state.center),state.radius,this.camera.position)
    this.say('这条鱼还在等你呢！','hello')
  }
  recenter(xr:boolean){
    this.xr=xr
    if(!this.draw.desk.visible) this.autoDesk=false
    this.dragging=this.fromThrow=false
    this.hover=-1
    this.clearInput()
    this.engine.cancel()
    this.draw.pond.reef.hideHooked(null)
    this.body.hide()
    this.fx.clear()
    this.silence()
    this.restore()
  }
  private placed(desk:boolean){
    if(desk){
      this.autoDesk=false
      this.deskFacing()
      this.say('水族台就位，谁来住？','hello',true)
    }else if(!this.body.transferring){
      if(this.body.phase!=='held') this.recenter(this.xr)
    }
    this.change()
  }
  private deskFacing(){
    const d=this.draw.desk, c=this.camera
    this.side.set(1,0,0).applyQuaternion(c.quaternion)
    const right=this.point.subVectors(d.position,c.position).dot(this.side)>0
    d.faceViewer(c.position,this.xr?right:!right)
    d.update(0)
    this.targets()
  }
  private targets(){
    const d=this.draw.desk
    // Use the final scale even during opening, so a first toss arrives inside.
    this.tankPoint.copy(TANK_CENTRE).multiplyScalar(d.targetScale).applyQuaternion(d.quaternion).add(d.position)
    this.botPoint.copy(d.bot.position).multiplyScalar(d.targetScale).applyQuaternion(d.quaternion).add(d.position)
  }
  showDesk(reposition=false){
    const d=this.draw.desk,c=this.camera
    if(this.body.transferring || d.visible && !reposition) return
    this.point.set(0,0,-1).applyQuaternion(c.quaternion)
    this.point.y=0
    if(this.point.lengthSq()<.001) this.point.set(0,0,-1)
    this.point.normalize()
    this.side.crossVectors(this.point,UP)
    const range=this.xr?.87:Math.max(.64,(c.position.y-.977)*1.1)
    this.point.multiplyScalar(range).addScaledVector(this.side,this.xr?-.32:c.aspect<1?.135:.157).add(c.position)
    this.desktop[0]=this.point.x
    this.desktop[1]=this.xr?Math.max(.50,Math.min(.82,c.position.y-.58)):.78
    this.desktop[2]=this.point.z
    d.place(this.desktop,this.xr?.247:.231)
    this.autoDesk=true
    this.deskFacing()
    this.draw.sound.playPortalBubbleOpen()
    this.change()
  }
  hideDesk(){
    if(this.body.transferring) return
    this.draw.desk.visible=this.autoDesk=false
    this.hover=-1
    this.silence()
  }
  charge(){
    if(!this.canCast) return false
    if(!this.xr && this.autoDesk) this.hideDesk()
    this.silence()
    return this.engine.chargeCast()
  }
  cast(origin?:Vector3,dir?:Vector3,speed=FLICK_SPEED){
    const f=this.engine
    if(!this.available || f.getPhase()!=='charging_cast'){
      if(f.getPhase()==='charging_cast') this.clearInput()
      return false
    }
    const pond=this.draw.pond.getState()!
    const p=pond.center
    f.setPond(p[0],p[1],p[2],pond.radius)
    assign(this.origin,this.tools.tip)
    const t=origin && dir?(p[1]-origin.y)/dir.y:-1
    if(origin && dir && t>0 && t<8) assign(this.target,this.point.copy(origin).addScaledVector(dir,t))
    else{
      this.target[0]=p[0]-.12*pond.radius
      this.target[1]=p[1]
      this.target[2]=p[2]+.16*pond.radius
    }
    f.castLine(this.origin,this.target,HOME,speed)
    this.draw.sound.playCastWhistle()
    this.draw.sound.pulseHaptic('right',.11,36)
    this.change()
    return true
  }
  hook(speed=FLICK_SPEED){
    const f=this.engine
    if(!f.trySetHook(speed)) return false
    this.silence()
    this.draw.pond.reef.hideHooked(f.fish.id)
    this.body.hook(f)
    this.draw.sound.playHook()
    this.point.fromArray(f.bobber)
    this.fx.say('YOINK!',this.point,.405)
    this.fx.burst(this.point,true,9,.78)
    this.ripple()
    this.ticks=this.pulse=0
    this.lift=.21
    this.change()
    return true
  }
  recast(){
    if(this.catchRecord) return false
    this.engine.cancel()
    this.draw.pond.reef.hideHooked(null)
    this.body.hide()
    this.clearInput()
    this.fx.clear()
    this.silence()
    return true
  }
  private ripple(){
    const f=this.engine
    this.draw.pond.reef.ripple((f.bobber[0]-f.pond[0])/f.radius,(f.bobber[2]-f.pond[2])/f.radius)
  }
  private phaseEvents(){
    const f=this.engine,phase=f.getPhase(),audio=this.draw.sound
    if(phase===this.lastPhase) return
    this.lastPhase=phase
    this.point.fromArray(f.bobber)
    if(phase==='waiting_bite'){
      this.ripple()
      this.fx.burst(this.point)
      this.fx.say('SPLASH!',this.point,.337)
      audio.playSplash()
    }else if(phase==='bite_window'){
      this.ripple()
      this.fx.say('BOOP!',this.point,.394)
      audio.playBiteAlert()
      this.draw.desk.bot.emote('bite')
    }else if(phase==='line_snapped' || (phase==='idle' && f.missed)){
      this.fx.say('?!',this.point)
      this.draw.pond.reef.hideHooked(null)
      this.body.hide()
      this.clearInput()
      audio.playMiss()
      this.say(f.missed?'鱼说谢谢款待！':'线先下班了！松一松。',f.missed?'smug':'cry',this.draw.desk.visible)
    }
    this.change()
  }
  private fightFeedback(dt:number){
    const f=this.engine
    if(f.getPhase()!=='reeling_fight') return
    this.body.track(f)
    this.ticks+=f.reelSpeed*dt*9
    this.pulse-=dt
    if(this.ticks>=1){
      this.ticks%=1
      this.draw.sound.playReelClick(Math.min(1,f.reelSpeed*.74))
      if(this.pulse<=0){
        this.pulse=.115
        this.draw.sound.pulseHaptic(this.tools.cranking?'left':'right',.052+.19*f.getLineTension(),22)
      }
    }
    if(this.hot!==this.wasHot){
      this.wasHot=this.hot
      if(this.hot) this.draw.sound.pulseHaptic('right',.32,54)
      this.change()
    }
  }
  private pop(record:CaughtFishInstance){
    const f=this.engine
    this.caught=record
    this.body.launch(f,this.camera.position)
    this.point.fromArray(f.bobber)
    this.fx.burst(this.point,false,18,1.31)
    this.fx.burst(this.point,true,12,1.5)
    this.ripple()
    this.draw.sound.playFishPopOut(f.fish.rarity)
    this.clearInput()
    this.shot=false
    this.say(f.fish.boopBotQuipZh,f.fish.rarity==='legendary'?'star':'happy',this.draw.desk.visible)
  }
  grab(){
    const fish=this.catchRecord
    if(!fish || this.surfaceAction) return false
    if(!this.body.canGrab){
      if(this.body.phase!=='leaping') return false
      this.surfaceAction='grab'
      return true
    }
    this.body.grab()
    this.fromThrow=false
    this.draw.sound.playSqueak()
    this.say(FISH_LINES[fish.speciesId]??'你好，陆地人！','bite',true,true)
    return true
  }
  take(index:number){
    if(!this.canCast) return false
    const record=this.workshop.takeFromTank(index)
    if(!record) return false
    this.fill()
    this.restore()
    return this.grab()
  }
  send(tank:boolean){
    if(!this.catchRecord || this.surfaceAction || this.body.transferring || this.body.phase==='hidden') return false
    if(tank && this.full){
      this.say('满员啦！还能交给我结算。','worry',true)
      return false
    }
    if(this.body.phase==='leaping' && !this.body.canGrab){
      this.surfaceAction=tank?'tank':'bot'
      return true
    }
    this.showDesk()
    this.fromThrow=this.dragging=false
    this.body.deliver(tank,tank?this.tankPoint:this.botPoint)
    this.silence()
    this.draw.sound.pulseHaptic('left',.13,30)
    return true
  }
  dropSafely(){
    if(this.surfaceAction==='grab') this.surfaceAction=null
    if(this.body.phase!=='held') return
    this.fromThrow=this.dragging=false
    this.silence()
    this.body.velocity.setScalar(0)
    this.body.toss(this.body.velocity)
  }
  release(){
    if(this.surfaceAction==='grab') this.surfaceAction=null
    if(this.body.phase!=='held') return
    this.dragging=false
    this.silence()
    this.fromThrow=true
    this.body.toss(this.body.velocity)
    this.checkThrow()
  }
  private checkThrow(){
    if(!this.draw.desk.visible || !this.fromThrow || this.body.phase!=='thrown') return
    const p=this.body.position,scale=this.draw.desk.targetScale
    const bot=p.distanceTo(this.botPoint)/scale
    const tank=Math.hypot(p.x-this.tankPoint.x,p.z-this.tankPoint.z)/scale
    const height=(p.y-this.tankPoint.y)/scale
    if(bot<.187 && bot<tank) this.send(false)
    else if(tank<.237 && height>=-.12 && height<=.25){
      this.fromThrow=false
      this.send(true)
    }
  }
  /** Ray-disk tests in world metres, with a small tolerance for hand tremor. */
  offset(o:Vector3,d:Vector3,p:Vector3){
    const v=this.rayDelta.subVectors(p,o),along=v.dot(d)
    return along<0?Infinity:v.addScaledVector(d,-along).length()
  }
  pickDesk(o:Vector3,d:Vector3,includeFish=true){
    const desk=this.draw.desk
    if(!desk.visible || desk.scale.x<.34) return -1
    const scale=desk.scale.x
    let best=.043*scale,index=-1
    for(let i=0;i<3;i++){
      const gap=this.offset(o,d,desk.worldPoint(desk.knobs[i]!,this.point))
      if(gap<best){best=gap;index=i}
    }
    if(index>=0) return index
    const bot=this.offset(o,d,this.botPoint)
    if(bot<.146*scale) return BOT
    if(includeFish && !this.catchRecord){
      best=.074*scale
      for(let i=0;i<desk.count;i++){
        const gap=this.offset(o,d,desk.fishPositions[i]!)
        if(gap<best){best=gap;index=FIRST_FISH+i}
      }
    }
    if(index>=0) return index
    return this.offset(o,d,this.tankPoint)<.245*scale?TANK:-1
  }
  chat(){
    this.say(this.workshop.pending?'包吃包住，还是换星币？':'别看我，我又不是鱼饵。','smug',true)
  }
  cycleBait(step:number){
    this.baitIndex=(this.baitIndex+step+BAIT_IDS.length)%BAIT_IDS.length
    this.change()
  }
  private purchase(result:Purchase,label:string) {
    if(result==='insufficient') this.say('星币不够，我先记个账？','worry',true)
    else if(result==='max') this.say('满级啦，再拧就掉了！','smug',true)
    else if(result!=='invalid'){
      this.syncGear()
      this.say(label,'star',true)
      this.draw.sound.playCoin()
      if(this.draw.desk.visible) this.fx.burst(this.tankPoint,true,10,.75)
    }
    return result
  }
  equip(bait:BaitId){
    return this.purchase(this.workshop.equip(bait),'换上了'+BAITS[bait].name+'！')
  }
  upgrade(track:Track){
    return this.purchase(this.workshop.upgrade(track),track==='rod'?'钓竿升级，鱼要紧张了！':'调频仪又长大了一点！')
  }
  resetSave(){
    this.workshop.reset()
    this.syncGear()
    this.engine.firstCast=true
    this.fill()
    this.recenter(this.xr)
  }
  snapshot(){
    const f=this.engine,w=this.workshop,b=this.body
    return {
      phase:f.getPhase(),body:b.phase,attached:f.attached,tension:f.getLineTension(),
      progress:f.progress,charge:f.charge,missed:f.missed,crank:this.tools.cranking,
      braced:f.braced,reelSpeed:f.reelSpeed,stencilClipped:b.mesh.material.stencilWrite,
      position:b.position.toArray(),bodyTime:b.time,deskCount:this.draw.desk.count,autoDesk:this.autoDesk,
      tip:f.tip.slice(),bobber:f.bobber.slice(),crankHub:this.tools.hub.toArray(),
      pending:w.pending?.instanceId??null,species:w.pending?.speciesId??null,
      coins:w.state.starCoins,rod:w.state.rodTier,tuner:w.state.tunerTier,bait:w.state.equippedBait,
      auto:this.auto,audio:this.draw.sound.enabled,storage:w.storageStatus,
      tank:this.tankPoint.toArray(),bot:this.botPoint.toArray(),speech:this.speech,
    }
  }
  update(dt:number,time:number){
    const f=this.engine,b=this.body,a=this.draw.sound,tools=this.tools
    const phase=f.getPhase()
    const pose=phase==='charging_cast'?.19*f.charge:phase==='bobber_flying'?-.19*Math.sin(f.phaseTime*5):
      phase==='reeling_fight'?-.052*f.getLineTension()+.018*Math.sin(time*11):0
    this.lift+=(pose-this.lift)*(1-Math.exp(-dt*12))
    tools.lift=this.lift
    tools.wind=f.rotation
    tools.busy=f.attached
    tools.holding=b.phase==='held'
    tools.update(time)
    assign(f.tip,tools.tip)
    f.applyReelInput(this.manualDelta,this.motorHeld||this.auto,dt)
    this.manualDelta=0
    const landed=f.update(dt,OPEN_WATER)
    this.phaseEvents()
    if(landed) this.pop(landed)
    this.fightFeedback(dt)
    this.rig.update(time,this.camera.position)
    if(!this.dragging) b.hold(this.xr?tools.left.position:this.camera.position,
      this.xr?tools.left.quaternion:this.camera.quaternion,dt,this.xr,this.draw.desk.visible)
    b.update(dt)
    if(b.phase==='leaping' && !this.shot && !b.mesh.material.stencilWrite){
      this.shot=true
      this.fx.say('POP!',b.position,.362)
      const action=this.surfaceAction
      this.surfaceAction=null
      if(action==='grab') this.grab()
      else if(action) this.send(action==='tank')
    }
    if(b.landed){
      this.fromThrow=false
      a.playBounce()
      if(b.time===0) this.fx.burst(b.position,true,7,.6)
    }
    this.checkThrow()
    if(b.arrived || b.phase!==this.lastBody){
      this.lastBody=b.phase
      this.change()
    }
    if(this.speechTime>0 && (this.speechTime-=dt)<=0) this.silence()
    if(this.draw.desk.visible && this.draw.desk.count>0 && (this.tankTime-=dt)<=0){
      this.tankTime=.76+Math.random()*.93
      this.fx.burst(this.draw.desk.fishPositions[Math.floor(Math.random()*this.draw.desk.count)]!,false,3,.43)
    }
    this.fx.update(dt)
  }
}
