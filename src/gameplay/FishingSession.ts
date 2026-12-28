import { Group, Vector3, type PerspectiveCamera } from 'three'
import { PondActors } from '../assets/PondActors'
import { PondGimmicks,rayGap,HOT_X,HOT_Z,SUN_X,SUN_Z,TAPE_X,TAPE_Z } from './PondGimmicks'
import { RAMEN,SUN,MOON,TAPE,PARTS,QUIPS,scaleFor } from './Voyage'
import { FishingRig } from '../assets/FishingRig'
import type { HeldTools } from '../assets/Handheld'
import type { Mood } from '../assets/BoopBot'
import type { Drawing } from '../spatial/Drawing'
import { ComicBubblePopFX } from '../shaders/ComicBubblePopFX'
import { BAIT_IDS, POND_WORLD_IDS, PERF_BUDGETS, type BaitId, type CaughtFishInstance, type PondWorldId } from '../types/contracts'
import {
  BAITS, HOME, STAGE_BY_ID, SPECIAL_FOODS, SPECIES, baitNumber,
  tensionLevel, tensionState, lineShake, type FoodId,
} from './Angling'
import { FishingLoopEngine, castScale, FLICK_SPEED, KING_X, KING_Z, type Point } from './FishingLoopEngine'
import { CatchBody } from './CatchBody'
import { WorkshopManager, type Purchase, type Track } from './WorkshopManager'

import { STAR_PASS_IDS, CHUM_IDS, type CatchPresentationState, type ChumId, type ShopTab, type StarPassId } from '../types/contracts-shop'
import { CHUM, kingClue, visitor } from './BoopMart'
import { SpatialMart } from '../interface/SpatialMart'

const FISH_LINES:Record<string,string>={
  dew_guppy:'放我下来，还差八百步！', mint_moon:'我是满月，没加糖。',
  orchid_octo:'等一下，我在解鞋带！', comet_loach:'别碰刘海，那是氧气！',
  crooked_king:'护驾！朕的皇冠歪了！', onsen_eel:'温泉水还没放好呢！',
  shy_cheese_whale:'别看我，我要拉丝了！', orbit_goldfish:'放手，我要飘去天花板！',
  rewind_coelacanth:'倒带中，请勿揉捏。', ducky_leviathan:'救生圈归我了！',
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
  readonly rules=new PondGimmicks()
  readonly actors=new PondActors()
  private travelStarted=false
  private lunarHeight=0
  private revived=false
  private newPart=0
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
  private readonly hookAnchor=new Vector3()
  private readonly side=new Vector3()
  private readonly rayDelta=new Vector3()
  private readonly waveOrigin=new Vector3()
  private readonly waveTarget=new Vector3()
  private waveTime=1
  private squeakCooldown=0
  private readonly aimOrigin=new Vector3()
  private readonly aimDirection=new Vector3()
  private aimed=-1
  private aimTime=0
  private hasRay=false
  get aimedOrb(){return this.engine.getPhase()==='charging_cast'?this.aimed:-1}
  private readonly origin:Point=[0,0,0]
  private readonly target:Point=[0,0,0]
  private readonly desktop:Point=[0,.78,0]
  private queued=false
  private caught:CaughtFishInstance|null=null
  private ambient=0
  private drops=0
  private warning=0
  private ticks=0
  private pulse=0
  private speechTime=0
  private tankTime=0
  private lift=0
  private whipTime=0
  private assistTime=0
  private highPose=.26
  private liftQueued=false
  private lastStrainLevel:0|1|2|3=0
  private shot=false
  private gripRequested=false
  private earlyGrab=false
  private wasNear=false
  private wasAtTank=false
  private overflow=false
  presentation:CatchPresentationState|null=null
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
  readonly market=new SpatialMart(this)
  get xrMarketOpen(){return this.market.mesh.visible}
  onChange?:()=>void

  constructor(draw:Drawing,tools:HeldTools,camera:PerspectiveCamera,workshop=new WorkshopManager()){
    this.draw=draw
    this.tools=tools
    this.camera=camera
    this.workshop=workshop
    this.world.add(this.rig,this.body.mesh,this.fx.mesh,this.market.mesh,this.actors)
    this.world.name='Fishing and catches'
    this.syncGear()
    this.fill()
    draw.onPlaced=desk=>this.placed(desk)
    draw.onRejected=message=>{
      if(this.xr) this.say(message,'worry')
    }
    this.recenter(false)
  }
  get available(){return this.draw.pond.visible && !this.draw.pond.travelling && !this.workshop.pending && !this.caught && !this.draw.drawing}
  get canCast(){return this.available && this.engine.getPhase()==='idle'}
  get full(){return this.workshop.tank.length>=MAX_FISH}
  get auto(){return this.workshop.state.reelMode==='comfort_auto_motor'}
  get baitPreview(){return BAIT_IDS[this.baitIndex]!}
  get autoPlaced(){return this.autoDesk}
  get catchRecord(){return this.draw.pond.visible?this.workshop.pending??this.caught:null}
  get transferValue(){const f=this.catchRecord;return f?this.workshop.fishValue(f):0}
  get strainLevel():0|1|2|3{return tensionLevel(this.engine.getLineTension())}
  get hot(){return this.engine.getLineTension()>=.55}
  get visual(){return tensionState(this.engine.getLineTension())}
  get flavour(){
    const active=this.engine.attached?this.engine.chum:this.workshop.shop.activeChum?.id
    return active?CHUM_IDS.indexOf(active)+1:0
  }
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
    const w=this.workshop, state=w.state, f=this.engine, buffs=w.foodBuffs
    this.draw.maxRadius=w.maxRadius
    this.draw.worldId=state.selectedPond
    this.draw.pond.switchPondWorld(state.selectedPond)
    if(this.rules.worldId!==state.selectedPond){
      this.rules.reset(state.selectedPond)
      this.lunarHeight=0
      this.actors.setWorld(state.selectedPond)
      this.actors.visible=false
      this.tools.station=POND_WORLD_IDS.indexOf(state.selectedPond)+1
      this.travelStarted=this.draw.pond.travelling
    }
    this.tools.rodTier=f.rodTier=state.rodTier
    this.tools.tunerTier=f.tunerTier=state.tunerTier
    f.worldId=state.selectedPond
    f.bait=state.equippedBait
    f.frenzyActive=buffs.frenzy>0
    f.legendActive=buffs.legend>0
    f.oddityActive=buffs.oddity>0
    f.kingReady=state.selectedPond===HOME && kingClue(state)
    f.clueMisses=w.shop.clueMisses
    f.visitor=visitor(state)
    this.baitIndex=baitNumber(f.bait)
    this.draw.pond.reef.sonar(state.tunerTier)
  }
  private fill(){
    this.draw.desk.fill(this.workshop.tank,this.workshop.fedIds)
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
    const w=this.workshop,b=this.body
    if(this.caught) {
      // Record the catch before the user reaches for it. Reloading mid-swing
      // or during a transfer re-presents exactly this instance.
      if(b.fossil) w.suspendBone(this.caught)
      else w.register(this.caught)
      this.caught=null
      w.consumePondFood()
      this.syncGear()
    }
    if(this.revived){
      this.revived=false
      if(w.revive()){
        this.syncGear()
        this.say(this.newPart?'复活啦！找到零件 ⑤ 倒转小发条！':'倒带成功，我又活过来啦！','star',false,true)
      }
    }
    if(b.arrived && b.transferring){
      const tank=b.phase==='to_tank' && w.addToTank()
      if(!tank && !w.addToBasket()) {
        this.restore()
        return
      }
      this.presentation=tank?'in_aquarium':'in_basket'
      this.fx.burst(b.position,tank,10,.64)
      if(tank){
        this.fill()
        this.draw.sound.playSplash()
        this.say(this.full?'满房啦！下条鱼可以先放鱼篓。':'新住客报到！点我逛逛商店。','happy',true)
      }else if(b.diving){
        this.fx.burst(b.position,false,24,1.3)
        this.draw.pond.reef.ripple(0,0)
        this.draw.sound.playSplash()
        this.say('小钓手跳回家了，纪念手办已入篓！','hello')
      }else{
        this.draw.sound.playBounce()
        this.say(this.overflow?'鱼缸已满，替你收进鱼篓啦！':'收进鱼篓啦，点我卖鱼！','hello')
      }
      b.hide()
      this.engine.cancel()
      this.draw.pond.reef.hideHooked(null)
      this.clearInput()
    }
    if(this.xrMarketOpen) this.market.sync()
    this.onChange?.()
  }
  clearInput(){
    this.gripRequested=this.earlyGrab=false
    this.motorHeld=this.engine.braced=this.tools.cranking=false
    this.manualDelta=0
    if(this.engine.getPhase()==='charging_cast') this.engine.cancel()
    this.change()
  }
  private say(line:string,mood:Mood,voice=false,fish=false){
    this.speech=line
    this.speakingFish=fish
    this.speechTime=fish?3.8:3.1
    this.draw.desk.bot.emote(mood,this.speechTime)
    if(voice) this.draw.sound.playBoopBotGibberish(this.rules.timeReversed)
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
    this.body.recover(fish,this.point.fromArray(state.center),state.radius,this.camera.position,this.camera.quaternion,this.xr)
    this.body.use(fish,scaleFor(pending),pending.quirk,this.workshop.sleepingBone)
    const part=fish.grantsKeyPart
    this.newPart=part&&!this.workshop.state.keyPartsCollected.includes(part)?part:0
    this.highPose=this.xr?this.tools.presentationPitch(this.camera.position.y+.105):.222
    this.presentation='on_hook_swinging'
    this.say(this.body.fossil?'等到倒放，鱼骨就能复活！':'这条鱼还挂在面前等你抓呢！','hello',false,true)
  }
  recenter(xr:boolean){
    this.xr=xr
    this.market.close()
    if(!this.draw.desk.visible) this.autoDesk=false
    this.dragging=false
    this.presentation=null
    this.hover=-1
    this.whipTime=this.assistTime=0
    this.liftQueued=false
    this.clearInput()
    this.engine.cancel()
    this.rules.reset(this.workshop.state.selectedPond)
    this.lunarHeight=0
    this.waveTime=1
    this.draw.pond.reef.hideHooked(null)
    this.actors.visible=false
    this.body.hide()
    this.fx.clear()
    this.silence()
    this.restore()
  }
  private placed(desk:boolean){
    if(desk){
      this.autoDesk=false
      this.deskFacing()
      this.say('水族台就位！点小电脑可进鱼获商店。','hello',true)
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
    const range=this.xr?.72:Math.max(.64,(c.position.y-.977)*1.1)
    this.point.multiplyScalar(range).addScaledVector(this.side,this.xr?-.24:c.aspect<1?.135:.157).add(c.position)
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
    this.market.close()
    this.hover=-1
    this.silence()
  }
  charge(){
    if(!this.canCast) return false
    this.market.close()
    if(!this.xr && this.autoDesk) this.hideDesk()
    this.silence()
    this.presentation=null
    this.aimed=-1
    this.hasRay=false
    this.aimTime=0
    const charging=this.engine.chargeCast()
    this.change()
    return charging
  }
  aimCast(origin:Vector3,direction:Vector3){
    if(this.engine.getPhase()!=='charging_cast')return
    this.hasRay=true
    this.aimOrigin.copy(origin)
    this.aimDirection.copy(direction)
  }
  /** Use exactly the same aiming rule while holding and releasing. Near the
   * rim of a moving bubble, tolerate a small wrist flick for up to 180 ms. */
  private landing(x:number,y:number,z:number,r:number,origin?:Vector3,dir?:Vector3){
    const q=this.rules,f=this.engine
    let orb=origin&&dir?q.target(origin,dir):-1
    if(orb>=0)this.aimTime=.18
    else if(origin&&dir&&this.aimed>=0&&this.aimTime>0){
      const b=q.orbs[this.aimed]!
      if(b.visible && rayGap(origin,dir,b.center)<b.radius+.17) orb=this.aimed
    }
    if(!origin && q.worldId===MOON && !this.workshop.state.keyPartsCollected.includes(4) && q.orbs[0]!.radius>=.08)orb=0
    const t=origin&&dir?(y-origin.y)/dir.y:-1
    if(orb>=0) assign(this.target,q.orbs[orb]!.center)
    else if(origin && dir && t>0 && t<8) assign(this.target,this.point.copy(origin).addScaledVector(dir,t))
    else{
      const ramen=q.worldId===RAMEN&&q.ramenHotBubbleActive&&!this.workshop.state.keyPartsCollected.includes(2)
      const sun=q.worldId===SUN&&q.sunScreamState!=='calm'&&f.bait==='cheese_puff'
      const tape=q.worldId===TAPE&&f.bait==='rewind_battery'
      this.target[0]=x+(f.kingReady?KING_X:ramen?HOT_X:sun?SUN_X:tape?TAPE_X:-.12)*r
      this.target[1]=y
      this.target[2]=z+(f.kingReady?KING_Z:ramen?HOT_Z:sun?SUN_Z:tape?TAPE_Z:.16)*r
    }
    return orb
  }
  private preview(dt:number,time:number){
    const pond=this.draw.pond,p=pond.position,r=pond.scale.x
    this.aimTime=Math.max(0,this.aimTime-dt)
    const orb=this.landing(p.x,p.y,p.z,r,this.hasRay?this.aimOrigin:undefined,this.hasRay?this.aimDirection:undefined)
    if(orb!==this.aimed){
      this.aimed=orb
      if(orb>=0 && this.xr)this.draw.sound.pulseHaptic('right',.074,22)
      this.change()
    }
    if(orb>=0){
      const b=this.rules.orbs[orb]!,c=b.center
      this.fx.mote(c.x,c.y,c.z,b.radius*(2.84+.073*Math.cos(time*7)),8,0xffd654,1)
    }else{
      const dx=this.target[0]-p.x,dz=this.target[2]-p.z
      const k=castScale(r,this.engine.rodTier,dx,dz),x=p.x+k*dx,z=p.z+k*dz
      this.fx.mote(x,p.y+.006,z,.183+.012*Math.sin(6*time),9,0xffffff,1)
      this.fx.mote(x,p.y+.016,z,.059,11,0xffce44,1,time)
    }
  }
  cast(origin?:Vector3,dir?:Vector3,speed=FLICK_SPEED){
    const f=this.engine
    if(!this.available || f.getPhase()!=='charging_cast'){
      if(f.getPhase()==='charging_cast') this.clearInput()
      return false
    }
    const pond=this.draw.pond.getState()!
    const p=pond.center
    f.setPond(p[0],p[1],p[2],pond.radius,pond.worldId)
    assign(this.origin,this.tools.tip)
    const q=this.rules,orb=this.landing(p[0],p[1],p[2],pond.radius,origin,dir)
    if(orb>=0)q.orbs[orb]!.held=true
    f.chum=this.workshop.shop.activeChum?.id
    f.castLine(this.origin,this.target,pond.worldId,speed,q,orb)
    this.workshop.consumeCast()
    this.draw.sound.playCastWhistle()
    this.draw.sound.pulseHaptic('right',.11,36)
    this.change()
    return true
  }
  hook(speed=FLICK_SPEED){
    const f=this.engine
    if(!f.trySetHook(speed)) return false
    this.silence()
    this.liftQueued=false
    this.lastStrainLevel=tensionLevel(f.getLineTension())
    if(f.orbIndex<0) this.draw.pond.reef.hideHooked(f.fish.id)
    if(this.body.phase!=='hooked') this.body.hook(f,this.camera.position)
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
    this.whipTime=0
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
      if(f.orbIndex>=0){
        const orb=this.rules.orbs[f.orbIndex]!
        if(orb.visible)this.rules.floatingBubbleCount--
        orb.pop()
        // The occupant stays in the room between the pop and the hook.
        this.body.hook(f,this.camera.position)
        this.fx.burst(this.point,true,23,1.31)
      }else this.ripple()
      this.fx.burst(this.point)
      this.fx.say(f.orbIndex>=0?'POP!':'SPLASH!',this.point,.337)
      audio.playSplash()
    }else if(phase==='bite_window'){
      this.ripple()
      this.fx.say('BOOP!',this.point,.394)
      audio.playBiteAlert()
      this.draw.desk.bot.emote('bite')
    }else if(phase==='line_snapped' || (phase==='idle' && f.missed)){
      this.fx.say('?!',this.point)
      if(!f.stolen)this.draw.pond.reef.hideHooked(null)
      if(f.stolen){
        this.body.snatch(f,this.rules.ramenChopstickThreat)
        this.fx.burst(this.point,false,11,.62)
      }else this.body.hide()
      this.clearInput()
      audio.playMiss()
      this.say(f.stolen?'筷子夹走了鱼！上钩后快收线。':f.missed?'鱼说谢谢款待！':'鱼线绷断啦！红线发抖时记得松手。',f.missed?'smug':'cry',this.draw.desk.visible)
    }
    this.change()
  }
  private fightFeedback(dt:number){
    const f=this.engine, sound=this.draw.sound
    if(this.body.phase==='hooked') this.body.track(f,this.camera.position)
    if(f.getPhase()!=='reeling_fight') return
    const tension=f.getLineTension(), lvl=tensionLevel(tension)
    this.ticks+=f.reelSpeed*dt*9
    this.pulse-=dt
    this.warning-=dt
    if(this.ticks>=1){
      this.ticks%=1
      sound.playReelClick(Math.min(1,f.reelSpeed*.74))
      if(this.tools.cranking) sound.pulseHaptic('left',.08,22)
    }
    if(lvl!==this.lastStrainLevel){
      this.lastStrainLevel=lvl
      this.pulse=0
      if(lvl===3) this.warning=0
      this.change()
    }
    if(lvl===3 && this.warning<=0){
      this.warning=.53
      sound.playLineStrain()
    }
    if(this.pulse<=0 && lvl>=2){
      this.pulse=lvl===3?.094:.127
      sound.pulseHaptic('right',lvl===3?.63:.11+(tension-.55)*.76,lvl===3?47:112)
    }
  }
  private pop(record:CaughtFishInstance){
    this.caught=record
    const part=this.engine.fish.grantsKeyPart
    this.newPart=part&&!this.workshop.state.keyPartsCollected.includes(part)?part:0
    this.presentation='presenting_on_hook'
    this.body.restOnHook(this.engine,this.camera.position)
    this.clearInput()
    this.shot=false
    this.assistTime=0
    if(!this.xr && this.liftQueued) this.liftCatch()
    if(this.xr) this.draw.sound.pulseHaptic('right',.25,44)
  }
  liftCatch(){
    if(!this.xr && this.engine.getPhase()==='reeling_fight' && this.engine.progress>=.8){
      this.liftQueued=true
      return true
    }
    if(this.body.phase!=='lift_wait') return false
    this.liftQueued=false
    const f=this.engine
    this.whipTime=.45
    this.highPose=this.xr?this.tools.presentationPitch(this.camera.position.y+.105):.222
    this.body.launch(f,this.camera.position,this.camera.quaternion,this.xr)
    this.point.fromArray(f.bobber)
    this.fx.burst(this.point,false,18,1.31)
    this.fx.burst(this.point,true,12,1.5)
    this.ripple()
    this.draw.sound.playFishPopOut(f.fish.rarity)
    this.say(this.body.fossil?'等到倒放，鱼骨就能复活！':this.partLine()||f.fish.boopBotQuipZh,f.fish.rarity==='legendary'?'star':'happy',false,true)
    return true
  }
  private partLine(){
    return this.newPart?'找到零件 '+this.newPart+' · '+PARTS[this.newPart-1]+'！':''
  }
  get nearFish(){
    return !this.body.fossil && this.body.phase==='dangling' && (!this.xr || this.tools.left.visible) && this.tools.left.position.distanceToSquared(this.body.position)<=.24*.24
  }
  get atTank(){
    if(!this.draw.desk.visible || this.body.phase!=='held') return false
    const p=this.body.position,scale=this.draw.desk.targetScale
    const gap=Math.hypot(p.x-this.tankPoint.x,p.z-this.tankPoint.z)/scale
    const height=(p.y-this.tankPoint.y)/scale
    return gap<=.235 && height>=-.11 && height<=.39+.08/scale
  }
  requestGrip(){
    if(!this.body.onLine) return false
    this.gripRequested=true
    return this.grab()
  }
  honk(){
    if(this.body.phase!=='held'||this.catchRecord?.speciesId!=='rubber_carp'||this.squeakCooldown>0)return false
    this.body.honk()
    this.squeakCooldown=.42
    this.draw.sound.playChicken()
    return true
  }
  grab(){
    if(this.honk())return true
    if(this.body.fossil || !this.catchRecord || this.xr && !this.nearFish) return false
    if(!this.body.canGrab){
      if(this.xr || this.body.phase!=='leaping') return false
      this.earlyGrab=true
      return true
    }
    return this.holdFish()
  }
  private holdFish(){
    const fish=this.catchRecord
    if(!fish||this.body.fossil) return false
    this.whipTime=0
    this.gripRequested=this.earlyGrab=false
    this.presentation='held_in_left_hand'
    this.body.grab(this.xr?this.tools.left.quaternion:undefined)
    if(fish.speciesId==='rubber_carp') this.honk()
    else this.draw.sound.playSqueak()
    if(!this.draw.desk.visible) this.showDesk()
    this.say(QUIPS[fish.quirk]||FISH_LINES[fish.speciesId]||SPECIES.get(fish.speciesId)!.boopBotQuipZh,'bite',false,true)
    return true
  }
  take(index:number){
    if(!this.canCast || !this.workshop.takeFromTank(index)) return false
    this.fill()
    this.restore()
    return this.holdFish()
  }
  moveToTank(id:string){
    if(!this.canCast || this.full || !this.workshop.takeFromBasket(id)) return false
    this.restore()
    this.holdFish()
    return this.send(true)
  }
  send(tank:boolean){
    if(!this.catchRecord || this.body.phase!=='held') return false
    this.overflow=tank && this.full
    this.dragging=false
    this.whipTime=0
    if(tank && !this.full) {
      this.showDesk()
      this.body.deliver(true,this.tankPoint)
    }else if(this.catchRecord.speciesId==='mini_angler_toy'){
      // The tiny angler gets its return dive, while the actual collectible
      // still goes to the basket selected by the player. Reload-safe.
      this.body.deliver(false,this.draw.pond.position,true)
    }else{
      // The basket travels with the angler, below the left elbow.
      this.side.set(1,0,0).applyQuaternion(this.camera.quaternion)
      this.side.y=0
      this.side.normalize()
      this.point.crossVectors(UP,this.side).multiplyScalar(.26).addScaledVector(this.side,-.32)
      this.point.add(this.camera.position)
      this.point.y=Math.max(.31,this.camera.position.y-.75)
      this.body.deliver(false,this.point)
    }
    this.silence()
    this.draw.sound.pulseHaptic('left',.13,30)
    return true
  }
  dropSafely(){
    this.gripRequested=this.earlyGrab=false
    if(this.body.phase!=='held') return
    this.dragging=false
    this.restore()
  }
  release(){
    this.gripRequested=this.earlyGrab=false
    if(this.body.phase==='held') this.send(this.atTank)
  }
  sale(id?:string){
    const result=this.workshop.sell(id)
    if(!result.count) return result
    this.fill()
    if(this.draw.desk.visible) this.fx.burst(this.botPoint,true,16,.91)
    this.draw.sound.playCoin()
    this.say('搞定！星币 +'+result.coins+(result.dust?'，星尘 +'+result.dust:'，替你数过啦！'),'star',true)
    return result
  }
  lock(id:string){
    if(!this.workshop.toggleLock(id)) return false
    this.draw.sound.playReelClick(.58)
    this.change()
    return true
  }
  scatter(id:ChumId,withDust=false):Purchase {
    if(!this.canCast) return 'locked'
    const result=this.workshop.scatter(id,withDust)
    if(result==='unlocked'){
      const pond=this.draw.pond
      this.point.copy(pond.position)
      this.fx.sprinkle(this.point,CHUM_IDS.indexOf(id)+1,pond.scale.x)
      pond.reef.ripple(0,0)
      this.draw.sound.playSprinkle()
      this.say(CHUM[id].name+'撒好了！接下来 3 竿生效。','happy')
    }
    return result
  }
  issue(id:StarPassId){
    const result=this.workshop.issuePass(id)
    if(result==='unlocked'){
      this.draw.sound.playStamp()
      if(this.draw.desk.visible) this.fx.sprinkle(this.botPoint,4,.65)
      this.say(id==='pass_p2'?'拉面池开航！星湖卖鱼多赚 10%！':STAGE_BY_ID.get(this.workshop.passProgress(id).world)!.name+'开航啦！','star')
    }
    return result
  }
  get canTravel(){
    return !this.draw.drawing && !this.draw.pond.travelling && !this.workshop.pending && !this.caught
      && this.engine.getPhase()==='idle' && this.body.phase==='hidden' && !this.tools.cranking
  }
  travel(id:PondWorldId){
    if(!this.canTravel || id===POND_WORLD_IDS[5] || id===this.rules.worldId || !this.workshop.selectPond(id)) return false
    this.market.close()
    if(this.autoDesk&&!this.xr)this.hideDesk()
    this.fx.clear()
    this.waveTime=1
    this.syncGear()
    this.draw.sound.playPortalBubbleOpen()
    this.say('P'+this.tools.station+' · '+STAGE_BY_ID.get(id)!.name,'star')
    this.speechTime=1.35
    this.change()
    return true
  }
  cycle(step:number){
    if(!this.canTravel || this.xrMarketOpen || !step)return false
    const s=this.workshop.state,from=POND_WORLD_IDS.indexOf(s.selectedPond)
    for(let i=1;i<=5;i++){
      const index=(from+(step<0?-i:i)+5)%5,id=POND_WORLD_IDS[index]!
      if(id!==s.selectedPond && s.unlockedPonds.includes(id))return this.travel(id)
    }
    this.say('点小电脑的「通行证」，解锁下一站！','hello')
    return false
  }
  nudge(){
    if(!this.draw.pond.visible||this.draw.pond.travelling||this.xrMarketOpen||this.draw.drawing||this.catchRecord||!this.rules.nudge())return false
    this.waveOrigin.set(0,.17,0).applyQuaternion(this.tools.left.quaternion).add(this.tools.left.position)
    this.waveTarget.copy(this.rules.toaster)
    this.waveTime=0
    this.fx.burst(this.rules.toaster,true,16,.91)
    this.fx.say('BOOP!',this.rules.toaster)
    this.draw.sound.playDeflect()
    this.change()
    return true
  }
  buyFood(id:FoodId):Purchase {
    const result=this.workshop.buyFood(id)
    if(result==='insufficient') this.say('星币不够，先在商店卖几条鱼吧！','worry',true)
    else if(result==='empty_tank') this.say('鱼缸里还没有鱼，先钓一条放进去吧！','worry',true)
    else if(result==='max') this.say('缸里的鱼都吃饱到上限啦，现在卖最划算！','smug',true)
    else if(result==='unlocked'){
      this.syncGear()
      if(id==='star_pellets'){
        this.fill()
        if(this.draw.desk.visible) this.fx.burst(this.tankPoint,true,16,.85)
        this.draw.sound.playSplash()
        this.draw.sound.playCoin()
        this.say('撒下星光成长颗粒！缸内全员体重 +25%、身价 +35%！','star',true)
      }else{
        const food=SPECIAL_FOODS[id]
        const st=this.draw.pond.getState()
        if(st){
          this.point.fromArray(st.center)
          this.fx.burst(this.point,true,14,.95)
          this.draw.pond.reef.ripple(0,0)
        }
        this.draw.sound.playPortalBubbleOpen()
        this.draw.sound.playCoin()
        this.say('已撒入'+food.name+'（'+food.short+'）！','star',true)
      }
    }
    return result
  }
  openXrMarket(tab:ShopTab='market',baits=false){
    if(this.engine.attached || this.body.transferring || this.catchRecord || this.draw.drawing) return
    this.market.open(tab,baits)
    this.draw.desk.bot.emote('hello',3)
    this.draw.sound.playBoopBotGibberish(this.rules.timeReversed)
    this.change()
  }
  closeXrMarket(){
    if(!this.xrMarketOpen) return
    this.market.close()
    this.change()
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
    if(bot<.156*scale) return BOT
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
    this.say(this.workshop.pending?'点我打开啵啵鱼获商店就能卖鱼、买鱼食和星际通行证！':'欢迎光临啵啵电脑商店！','smug',true)
  }
  cycleBait(step:number){
    this.baitIndex=(this.baitIndex+step+BAIT_IDS.length)%BAIT_IDS.length
    this.change()
  }
  private purchase(result:Purchase,label:string) {
    if(result==='insufficient') this.say('星币不够，先去小电脑卖几条鱼吧！','worry',true)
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
    const f=this.engine,w=this.workshop,b=this.body,s=w.state,q=this.rules
    return structuredClone({
      gimmick:{
        worldId:q.worldId,elapsed:q.elapsed,flow:q.waterTime,cue:q.cue,ramenHotBubbleActive:q.ramenHotBubbleActive,
        ramenChopstickThreat:q.ramenChopstickThreat,sunScreamState:q.sunScreamState,floatingBubbleCount:q.floatingBubbleCount,
        timeReversed:q.timeReversed,bossPhase:0,deflectTime:q.deflectTime,bumps:q.bumps,incoming:q.incoming,
        impact:q.impactTime,orbs:q.orbs.map(o=>({center:o.center.toArray(),radius:o.radius,visible:o.visible,held:o.held})),
        aimedOrb:this.aimedOrb,toaster:q.toaster.toArray(),sock:q.sock.toArray(),orbIndex:f.orbIndex,stolen:f.stolen,escaped:q.escaped,
        hotCatch:f.hotCatch,sunCatch:f.sunCatch,fossil:b.fossil,growing:b.growing,
      },
      station:this.tools.station,scenery:this.draw.pond.reef.worldId,travelling:this.draw.pond.travelling,
      sleepingBone:w.sleepingBone,passes:STAR_PASS_IDS.map(id=>w.passProgress(id)),voyage:s.voyage,
      pendingFish:w.pending,dex:s.dexCatchCounts,
      phase:f.getPhase(),body:b.phase,attached:f.attached || b.onLine,tension:f.getLineTension(),
      tensionLevel:this.strainLevel,visual:this.visual,flex:this.tools.flex.toArray(),presentation:this.presentation,
      nearFish:this.nearFish,atTank:this.atTank,kingReady:f.kingReady,kingStrike:f.kingStrike,
      wait:f.waitForBite,shiny:f.shiny,shop:w.shop,pass:w.passProgress('pass_p2'),
      basket:w.basket.length,tankFish:w.tank,order:w.order,quote:w.quote(),chum:f.chum??null,
      market:this.market.snapshot(),
      progress:f.progress,charge:f.charge,missed:f.missed,crank:this.tools.cranking,
      braced:f.braced,reelSpeed:f.reelSpeed,stencilClipped:b.mesh.material.stencilWrite,
      position:b.position.toArray(),bodyTime:b.time,deskCount:this.draw.desk.count,autoDesk:this.autoDesk,
      tip:f.tip.slice(),bobber:f.bobber.slice(),crankHub:this.tools.hub.toArray(),
      pending:w.pending?.instanceId??null,species:w.pending?.speciesId??null,
      coins:s.starCoins,rod:s.rodTier,tuner:s.tunerTier,bait:s.equippedBait,
      worldId:s.selectedPond,unlockedPonds:s.unlockedPonds.slice(),keyParts:s.keyPartsCollected.slice(),
      foodBuffs:{...w.foodBuffs},xrMarketOpen:this.xrMarketOpen,
      auto:this.auto,audio:this.draw.sound.enabled,storage:w.storageStatus,
      tank:this.tankPoint.toArray(),bot:this.botPoint.toArray(),speech:this.speech,
      screen:this.draw.desk.bot.screen(new Vector3()).toArray(),
    })
  }
  private updatePond(dt:number){
    const q=this.rules,p=this.draw.pond,f=this.engine,a=this.draw.sound
    this.tools.morphProgress=p.morph.progress
    this.actors.visible=p.visible&&!p.travelling&&p.scale.x>.11
    if(!p.visible||p.travelling)return
    if(this.travelStarted){
      this.travelStarted=false
      this.change()
    }
    const last=q.cue,second=q.second
    // Sample the height once when the pond opens. A small lift above
    // eye level gives a seated player the same overhead cast as a tall one.
    if(!this.lunarHeight) this.lunarHeight=this.xr?Math.max(.94,Math.min(2.36,(this.camera.position.y-p.position.y+.16)/.89)):.93
    q.update(dt,f,p.position,p.scale.x,this.lunarHeight)
    if(q.cue!==last || second!==q.second && (q.worldId===TAPE||q.worldId===SUN)) this.change()
    switch(q.sound){
      case 'inhale':a.playGasp();this.draw.desk.bot.emote('worry',3);break
      case 'scream':a.playScream();this.draw.desk.bot.emote('cry',3);break
      case 'relief':a.playBounce();break
      case 'hot':a.playBounce();p.reef.ripple(HOT_X,HOT_Z);break
      case 'escaped':a.playSqueak();break
      case 'reverse':a.playRewind();this.draw.desk.bot.emote('bite',2);p.reef.ripple(0,0);break
      case 'normal':a.playBoopBotGibberish(false);break
      case 'impact':
        a.playBounce()
        a.pulseHaptic('right',.31,55)
        this.fx.say('?!',q.toaster)
        this.fx.burst(q.toaster,true,7,.6)
        break
    }
  }
  private details(dt:number){
    const b=this.body,p=b.position,t=b.time
    if(b.fossil){
      if(this.workshop.sleepingBone&&b.revive(dt,this.rules.timeReversed)){
        this.revived=true
        this.fx.burst(p,true,29,1.24)
        this.draw.sound.playFishPopOut('legendary')
        this.change()
      }else if(b.onLine){
        for(let i=0;i<9;i++){
          const a=i*2.39-t*2.91,r=b.mesh.scale.x*(1.09+.33*Math.sin(t*5+i))
          this.fx.mote(p.x+Math.sin(a)*r,p.y+Math.cos(a)*r*.73,p.z+.05*Math.sin(i),.041,11,
            i%2?0xa9ffff:0xffe6a3,.67+.28*Math.sin(t*4.76+i),a)
        }
      }
    }else if(b.phase==='held'||b.phase==='dangling'){
      const shine=b.quirk==='shiny_pastel'
      if(shine||b.quirk==='static_fuzzy'){
        for(let i=0;i<6;i++){
          const a=t*(shine?1.4:3.71)+i*2.39996,r=b.mesh.scale.x*(1.21+.23*Math.sin(t*8+i))
          this.fx.mote(p.x+r*Math.sin(a),p.y+r*Math.cos(a),p.z+.05,.043,shine?11:12,
            shine?i%2?0xffcc66:0xffffff:0x9beeff,.52+.48*Math.cos(t*18+i),a)
        }
      }
    }
  }
  update(dt:number,time:number){
    const f=this.engine,b=this.body,a=this.draw.sound,tools=this.tools
    const phase=f.getPhase()
    if(this.squeakCooldown>0)this.squeakCooldown-=dt
    this.updatePond(dt)
    if(phase==='charging_cast') this.preview(dt,time)
    if(this.waveTime<.44){
      this.waveTime+=dt
      for(let i=0;i<3;i++){
        const u=(this.waveTime-.062*i)/.31
        if(u<=0||u>=1)continue
        const v=this.point.lerpVectors(this.waveOrigin,this.waveTarget,u)
        this.fx.mote(v.x,v.y,v.z,.059+u*.285,8,i===1?0xffef99:0x84ffde,Math.sin(Math.PI*u)*.94)
      }
    }
    if(this.whipTime>0) this.whipTime=Math.max(0,this.whipTime-dt)
    let pose=0
    if(this.whipTime>0){
      const u=1-this.whipTime/.45
      const peak=this.highPose+(this.xr?.116:.302)
      pose=u<.43?u/.43*peak:peak+(this.highPose-peak)*(u-.43)/.57
    }else if(b.phase==='dangling'){
      if(this.xr) this.highPose=Math.max(this.highPose,this.tools.presentationPitch(this.camera.position.y+.045))
      pose=this.highPose+.016*Math.sin(time*2.2)
    }else if(phase==='charging_cast'){
      pose=.19*f.charge
    }else if(phase==='bobber_flying'){
      pose=-.19*Math.sin(f.phaseTime*5)
    }else if(phase==='reeling_fight'){
      const t=f.getLineTension()
      pose=-.055-.10*t+.013*Math.sin(time*11)
    }
    this.lift+=(pose-this.lift)*(1-Math.exp(-dt*(this.whipTime>0?22:12)))
    const load=f.getLineTension()
    const bend=phase==='reeling_fight'?.009+.122*load*load:b.onLine?.024:0
    tools.flex.x=lineShake(load)*Math.sin(time*(41+load*34))
    tools.flex.y+=(bend-tools.flex.y)*(1-Math.exp(-dt*17))
    if(!tools.busy && tools.flex.y<.0002) tools.flex.y=0
    tools.lift=this.lift
    tools.wind=f.rotation
    tools.busy=f.attached || b.onLine
    tools.holding=b.phase==='held' || this.xr && (this.nearFish || this.xrMarketOpen)
    tools.update(time)
    assign(f.tip,tools.tip)
    const safe=this.rules.sunScreamState!=='screaming'&&!this.rules.timeReversed
    f.applyReelInput(this.manualDelta,this.motorHeld||this.auto&&safe,dt)
    this.manualDelta=0
    const landed=f.update(dt,this.rules)
    this.phaseEvents()
    if(landed) this.pop(landed)
    if(b.phase==='lift_wait'){
      this.assistTime=this.motorHeld || this.auto?this.assistTime+dt:0
      if(this.xr?this.assistTime>=.35:b.time>=.11) this.liftCatch()
    }
    if(f.stolen && b.phase==='snatched'){
      b.snatch(f,this.rules.ramenChopstickThreat)
      if(!b.mesh.visible)this.draw.pond.reef.hideHooked(null)
    }
    this.fightFeedback(dt)
    if(!this.dragging) b.hold(this.xr?tools.left.position:this.camera.position,
      this.xr?tools.left.quaternion:this.camera.quaternion,dt,this.xr,this.draw.desk.visible)
    if(b.onLine) b.followFront(this.camera.position,this.camera.quaternion,this.xr,tools.tip,dt)
    b.update(dt)
    if(b.mesh.visible)this.details(dt)
    if(b.onLine){
      b.hookPoint(this.hookAnchor)
      f.solveDangle(this.hookAnchor.x,this.hookAnchor.y,this.hookAnchor.z,b.phase==='leaping'?.018:.04)
    }
    this.rig.update(time,this.camera.position,b.onLine)
    if(b.phase==='leaping' && !this.shot && !b.mesh.material.stencilWrite){
      this.shot=true
      this.fx.say('POP!',b.position,.362)
    }
    if(b.phase==='dangling'){
      this.presentation='on_hook_swinging'
      if(this.earlyGrab || (this.gripRequested && this.nearFish)) this.grab()
      if((this.drops-=dt)<=0){
        this.fx.drip(b.position)
        this.drops=.166+Math.random()*.25
      }
    }
    const near=this.xr && this.nearFish, at=this.atTank
    if(near) this.fx.halo(b.position,b.mesh.scale.x*3.35,false)
    if(at) this.fx.halo(this.tankPoint,this.draw.desk.targetScale*.662,true,this.full)
    if(near!==this.wasNear || at!==this.wasAtTank){
      this.wasNear=near
      this.wasAtTank=at
      if(at || near) a.pulseHaptic('left',.086,23)
      this.change()
    }
    const pond=this.draw.pond, flavour=this.flavour
    pond.reef.effects(flavour,f.kingReady && !f.attached,
      phase==='waiting_bite'||phase==='bite_window',(f.bobber[0]-f.pond[0])/f.radius,(f.bobber[2]-f.pond[2])/f.radius)
    pond.reef.tide(this.rules,!f.attached&&!b.onLine,f.bait==='rewind_battery')
    if(this.actors.visible)this.actors.update(this.rules,f,pond.position,pond.scale.x,this.camera.position,this.fx)
    if(pond.visible && flavour && (this.ambient-=dt)<=0){
      this.point.copy(pond.position)
      this.fx.sprinkle(this.point,flavour,pond.scale.x,1)
      this.ambient=flavour===1?.085:.15
    }
    this.market.update(dt)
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
