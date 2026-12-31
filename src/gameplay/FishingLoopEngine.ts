import type { BaitId, CaughtFishInstance, FishingPhase, FishSpeciesDef, IFishingLoopEngine,
  PondGimmickSnapshot, PondWorldId, UpgradeTier, Vec3Tuple } from '../types/contracts'
import { BAITS, HOME, HOME_FISH, chooseSpecies, lineShake, pondFish } from './Angling'
import { MOON, RAMEN, SUN, TAPE, classifyQuirk, sizeClass, scaleFor } from './Voyage'
import { type AirPocket, ESCAPE_AT, HOT_RADIUS, HOT_X, HOT_Z, SUN_RADIUS, SUN_X, SUN_Z, TAPE_RADIUS, TAPE_X, TAPE_Z } from './PondGimmicks'
import type { ChumId } from '../types/contracts-shop'

import type { Point } from '../types/contracts-m35'
import { Slingshot, drawPower } from './Slingshot'
export { WATER_DEPTH } from './Slingshot'
export type { Point } from '../types/contracts-m35'
const TAU=Math.PI*2
export const FLICK_SPEED=.5
export const REEL_ATTACH_DISTANCE=.28
export const NODES=12
export const KING_X=.57, KING_Z=-.19, KING_ZONE=.235
export const SONAR_X=-.39, SONAR_Z=-.245
export function clamp(n:number,min=0,max=1) {return Math.max(min,Math.min(max,n))}
export function crankTurn(previous:number,now:number) {
  return Math.atan2(Math.sin(now-previous),Math.cos(now-previous))
}

/** The state machine accepts both real hands and the simulator. Every point
 * used by the line solver and flight path is allocated once per engine. */
export class FishingLoopEngine implements IFishingLoopEngine {
  readonly nodes=new Float32Array(NODES*3)
  readonly bobber:Point=[0,0,0]
  readonly target:Point=[0,0,0]
  readonly pond:Point=[0,0,0]
  readonly tip:Point=[0,0,0]
  readonly flight=new Slingshot()
  drawBack=0
  bumpedRim=false
  get flightFraction(){return clamp(this.phaseTime/this.flight.duration)}
  private readonly random:()=>number
  private phase:FishingPhase='idle'
  private tension=0
  private physical=false
  private chargeTime=0
  private delta=0
  private clutch=false
  private brake=0
  signedTurns=0
  struggling=false
  payingOut=false
  get period(){return this.pullSeconds+clamp(2.94-.61*this.fish.fightStrength,2.06,2.94)}
  get pullSeconds(){return clamp(1.54+.26*this.fish.fightStrength,1.55,1.97)}
  get requiredTurns(){
    const f=this.fish,strong=f.fightStrength
    const base=f.rarity==='legendary'?9.08+.74*strong:f.rarity==='rare'?8.55+.72*strong:6.78+.78*strong
    return base*(this.rodTier===4?.974:1)*(this.chum==='calm_mint_drops'?.976:1)
  }
  orbIndex=-1
  hotCatch=false
  sunCatch=false
  bone=false
  stolen=false
  lastReverse=false
  get quirk(){return this.candidate?.quirk??'none'}
  get bodyScale(){return this.candidate?scaleFor(this.candidate):1}
  private motor=false
  private elapsed=0
  private lineBow=0
  private lineSpeed=0
  private biteAt=0
  get waitForBite(){return this.biteAt}
  chum?:ChumId
  kingReady=false
  kingStrike=false
  clueMisses=0
  shiny=false
  visitor?:FishSpeciesDef
  private candidate:CaughtFishInstance|null=null
  private serial=0
  private readonly prefix=Date.now().toString(36)
  worldId:PondWorldId=HOME
  radius=1
  progress=0
  rotation=0
  phaseTime=0
  biteDuration=0
  castPower=0
  reelSpeed=0
  braced=false
  missed=false
  precise=false
  frenzyActive=false
  legendActive=false
  oddityActive=false
  rodTier:UpgradeTier=1
  tunerTier:UpgradeTier=1
  bait:BaitId='gummy_worm'
  fish:FishSpeciesDef=HOME_FISH[0]!
  firstCast=true
  constructor(random:()=>number=Math.random){ this.random=random }

  getPhase(){ return this.phase }
  getLineTension(){ return this.tension }
  handBack(){
    this.cancel()
    this.moveTo('popped_into_room')
  }
  get charge(){return this.phase==='charging_cast'?drawPower(this.chargeTime,this.drawBack,this.physical):this.castPower}
  get biteRemaining(){return this.phase==='bite_window'?clamp(1-this.phaseTime/this.biteDuration):0}
  get attached(){return this.phase==='bobber_flying'||this.phase==='waiting_bite'||this.phase==='bite_window'||this.phase==='reeling_fight'}
  private moveTo(next:FishingPhase) {
    this.phase=next
    this.phaseTime=0
  }
  setPond(x:number,y:number,z:number,radius:number,worldId?:PondWorldId) {
    this.pond[0]=x
    this.pond[1]=y
    this.pond[2]=z
    this.radius=radius
    if(worldId) this.worldId=worldId
  }
  chargeCast(physical=false) {
    if(this.phase!=='idle') return false
    this.physical=physical
    this.chargeTime=this.drawBack=0
    this.missed=this.bumpedRim=false
    this.moveTo('charging_cast')
    return true
  }
  cancel(){
    this.candidate=null
    this.kingStrike=this.shiny=this.stolen=this.hotCatch=this.bone=this.sunCatch=this.lastReverse=false
    this.resetReel()
    this.orbIndex=-1
    this.chum=undefined
    this.motor=this.missed=this.braced=false
    this.bumpedRim=false
    this.drawBack=this.chargeTime=this.tension=this.progress=this.delta=this.reelSpeed=this.castPower=0
    this.moveTo('idle')
  }
  /** targetWaterPos is a neutral sight, not a prescribed endpoint. The
   * same solve is used at release as when displaying the previous frame. */
  castLine(rodTipPos:Vec3Tuple,targetWaterPos:Vec3Tuple,worldId:PondWorldId,
    power=this.phase==='charging_cast'?this.charge:.5,rules?:PondGimmickSnapshot,pockets?:AirPocket[],swing=false){
    if(this.phase!=='charging_cast' && this.phase!=='idle') return
    this.worldId=worldId
    this.castPower=Number.isFinite(power)?clamp(power):.5
    this.bumpedRim=false
    this.flight.solve(rodTipPos,targetWaterPos,this.pond,this.radius,this.castPower,worldId===MOON?pockets:undefined,swing)
    this.orbIndex=this.flight.orb
    for(let i=0;i<3;i++) this.target[i]=this.flight.end[i]!
    this.precise=Math.hypot((this.target[0]-this.pond[0])/this.radius-SONAR_X,
      (this.target[2]-this.pond[2])/this.radius-SONAR_Z)<(this.tunerTier===4?.36:.225)
    for(let i=0;i<3;i++) this.tip[i]=this.bobber[i]=rodTipPos[i]!
    const nearKing=Math.hypot((this.target[0]-this.pond[0])/this.radius-KING_X,
      (this.target[2]-this.pond[2])/this.radius-KING_Z)<=KING_ZONE
    this.kingStrike=worldId===HOME && this.kingReady && (nearKing || this.bait==='mini_duck_lure' || this.clueMisses>=3)
    const x=(this.target[0]-this.pond[0])/this.radius,z=(this.target[2]-this.pond[2])/this.radius
    this.hotCatch=worldId===RAMEN && !!rules?.ramenHotBubbleActive && Math.hypot(x-HOT_X,z-HOT_Z)<=HOT_RADIUS
    this.sunCatch=worldId===SUN && !!rules && rules.sunScreamState!=='calm' &&
      this.bait==='cheese_puff' && Math.hypot(x-SUN_X,z-SUN_Z)<=SUN_RADIUS
    const relic=worldId===TAPE && Math.hypot(x-TAPE_X,z-TAPE_Z)<=TAPE_RADIUS && this.bait==='rewind_battery'
    const pool=pondFish(worldId), pick=this.random()
    if(this.kingStrike || this.sunCatch || relic || this.orbIndex===0) this.fish=pool[4]!
    else if(this.orbIndex===1) this.fish=pool[2]!
    else if(this.hotCatch) this.fish=pool[this.bait==='noodle_knot'||pick>.84?4:pick>.42?3:2]!
    else this.fish=(this.visitor?.pond===worldId?this.visitor:undefined)??chooseSpecies(pick,this.bait,this.tunerTier,
      this.precise,worldId,this.legendActive,this.oddityActive,this.chum,!this.firstCast || worldId!==HOME)
    this.bone=this.fish.id==='rewind_coelacanth'
    const roll=this.chum==='giant_puff_treat'?Math.max(this.random(),this.random()):this.random()
    const ratio=.6+.92*roll
    const mass=Math.max(.01,Math.round(this.fish.baseWeightKg*ratio*100)/100)
    const quirk=classifyQuirk(this.random(),this.chum==='rainbow_shiny_flakes'?.48:
      this.bait==='mini_duck_lure'?.12:this.hotCatch?.09:.018,this.hotCatch)
    this.shiny=quirk==='shiny_pastel'
    this.candidate={
      instanceId:this.prefix+'-'+(++this.serial).toString(36),speciesId:this.fish.id,weightKg:mass,
      crown:sizeClass(ratio),quirk,caughtInPond:worldId,
    }
    const waitScale=BAITS[this.bait].wait*(this.frenzyActive || this.chum==='bubble_chum'?.5:1)
    this.biteAt=(this.orbIndex>=0?.39:this.hotCatch?.68:this.firstCast?1.22:1.52+this.random()*1.97)*waitScale
    this.biteDuration=(this.firstCast?3.65:2.55)+(this.bait==='noodle_knot'?1.2:0)+(this.frenzyActive?1.0:0)
    this.lineBow=this.lineSpeed=this.progress=this.tension=this.reelSpeed=this.delta=0
    this.motor=this.missed=false
    this.moveTo('bobber_flying')
    this.solveLine(0)
  }

  private resetReel(){
    this.signedTurns=this.brake=this.reelSpeed=this.delta=0
    this.clutch=this.payingOut=this.struggling=this.motor=false
  }

  trySetHook(upwardPullSpeed:number) {
    if(this.phase!=='bite_window' || !(upwardPullSpeed>=FLICK_SPEED)) return false
    this.resetReel()
    this.struggling=true
    this.tension=.19
    this.progress=.03
    this.moveTo('reeling_fight')
    return true
  }

  applyReelInput(crankDeltaRad:number,comfortAutoMotor:boolean,dt:number) {
    if(this.phase!=='reeling_fight'||dt<=0) return
    if(Number.isFinite(crankDeltaRad)) this.delta+=crankDeltaRad
    this.motor=comfortAutoMotor
  }

  bumpLine(){
    if(this.phase!=='reeling_fight') return
    // A hit can start the warning, never skip the yellow response window.
    if(this.tension<.48)this.tension=Math.min(.48,this.tension+.29)
    this.brake=1.1
    this.progress=Math.max(0,this.progress-.068)
  }
  private fight(dt:number,rules:PondGimmickSnapshot) {
    if(this.worldId===RAMEN && rules.ramenChopstickThreat>=1 && this.progress<ESCAPE_AT){
      this.stolen=true
      this.candidate=null
      this.resetReel()
      this.tension=0
      this.moveTo('line_snapped')
      return null
    }
    const scream=this.worldId===SUN && rules.sunScreamState==='screaming'
    const reverse=this.worldId===TAPE && rules.timeReversed
    this.lastReverse=reverse
    const calm=this.chum==='calm_mint_drops'?.65:1
    const strength=this.fish.fightStrength
    this.struggling=this.phaseTime%this.period<this.pullSeconds
    // A mechanic's clutch on A prevents oscillation at the warning edge.
    // Hand winding always takes priority. No filter tail after releasing.
    if(this.tension<.39 || !this.motor)this.clutch=false
    else if(this.tension>=.74)this.clutch=true
    const speed=this.rodTier===4?1.12:this.rodTier===3?1.09:1.04
    const motor=this.motor && (reverse||scream||!this.clutch)?speed:0
    const manual=clamp(this.delta/(TAU*dt),-4,4)
    const forward=manual<-.013?0:Math.max(manual>.013?manual:0,motor)
    const backward=manual<-.013?-manual:0
    this.payingOut=backward>0 && !reverse
    const drive=reverse?(backward>0?Math.min(1.52,1+backward*.47):forward>0?0:1.01):forward
    this.signedTurns=dt*(reverse?-drive:this.payingOut?-backward:drive)
    this.rotation=(this.rotation+this.signedTurns*TAU)%TAU
    this.reelSpeed=drive
    const over=clamp((forward-1.10)/.60)
    const strain=(this.struggling?.115+.038*strength:.017+.020*strength)*Math.min(1,drive*1.25)
    const drag=this.brake>0?.08:0
    this.brake=Math.max(0,this.brake-dt)
    const gear=this.rodTier===4?.68:this.rodTier>=2?.82:1
    const guard=calm*gear*(this.braced?.42:1)
    // Pull, rest and surge affect the load, but even a scream cannot burn
    // through the .30-wide amber window in under 1.8 seconds.
    const threat=reverse?.19:(strain+.20*over+drag)*(scream?3:1)
    const amber=this.tension>=.48 && this.tension<.78
    const pressure=amber?clamp(threat,.129,.158):threat
    const unwind=.69
    const relaxing=reverse?drive>0:drive===0
    const rate=relaxing?-unwind*(this.payingOut?1.8:1):pressure*guard
    const next=clamp(this.tension+dt*rate)
    this.tension=this.tension<.48 && next>.48?.48:next
    this.delta=0
    this.motor=false
    if(this.tension>=1){
      this.candidate=null
      this.resetReel()
      this.moveTo('line_snapped')
      return null
    }
    // A slipping clutch at excessive speed prevents a burst of wheel
    // events from skipping a fight. Normal hand turns have 1:1 travel.
    const gain=(reverse?drive:Math.min(1.25,drive)*(1-.52*over))*.97/this.requiredTurns
    this.progress=clamp(this.progress+dt*(gain-(drive===0 && reverse?.054:0)))
    const distance=1-.66*this.progress
    // Ease out over a few frames at a phase boundary. Prevent a thrash at
    // the outer rim from dragging the hook out of a small pond.
    const beat=this.phaseTime%this.period
    const force=this.struggling?clamp(Math.min(beat,this.pullSeconds-beat)*14):0
    const t=this.phaseTime
    let x=(this.target[0]-this.pond[0])*distance+(.014*Math.sin(t*3)+.121*force*Math.sin(t*10.4))*calm
    let z=(this.target[2]-this.pond[2])*distance+(.011*Math.cos(t*2.7)+.073*force*Math.cos(t*8.6))*calm
    if(this.orbIndex<0){
      const k=Math.min(1,this.radius*.95/Math.max(.001,Math.hypot(x,z)))
      x*=k
      z*=k
    }
    this.bobber[0]=this.pond[0]+x
    this.bobber[2]=this.pond[2]+z
    this.bobber[1]=this.target[1]+.019+.007*Math.sin(t*5)+.028*force*Math.sin(t*19)*calm+.036*this.progress
    if(this.orbIndex>=0)this.bobber[1]=this.target[1]+(.026+.065*force)*Math.sin(t*7.5)+.1*this.progress
    if(this.progress>=1){
      const fish=this.candidate
      this.candidate=null
      this.tension=this.reelSpeed=0
      this.firstCast=false
      this.moveTo('popped_into_room')
      return fish
    }
    return null
  }

  /** Connects the lifted rod tip directly to a fish swinging/dangling in front of the player. */
  solveDangle(endX:number,endY:number,endZ:number,sag=.035) {
    const t=this.tip
    const dx=endX-t[0],dy=endY-t[1],dz=endZ-t[2]
    for(let i=0;i<NODES;i++){
      const u=i/(NODES-1),curve=u*(1-u)*4
      this.nodes[i*3]=t[0]+dx*u+Math.sin(this.elapsed*7.5+u*4.2)*sag*.15*curve
      this.nodes[i*3+1]=t[1]+dy*u-sag*curve
      this.nodes[i*3+2]=t[2]+dz*u
    }
  }

  private solveLine(dt:number) {
    const t=this.tip, b=this.bobber
    const dx=b[0]-t[0],dy=b[1]-t[1],dz=b[2]-t[2]
    // Relaxed line hangs with a visible U-sag; high tension pulls razor straight and vibrates.
    const taut=this.phase==='reeling_fight'?this.tension:0
    const bend=(this.phase==='reeling_fight'?.16*Math.pow(Math.max(0,1-taut/.53),1.26):.115)*Math.min(1.6,Math.hypot(dx,dz)+.18)
    const h=Math.min(.04,dt)
    this.lineSpeed+=(bend-this.lineBow)*97*h
    this.lineSpeed*=Math.exp(-12*h)
    this.lineBow+=this.lineSpeed*h
    const shake=lineShake(taut)
    const freq=30+38*taut
    for(let i=0;i<NODES;i++){
      const u=i/(NODES-1),curve=u*(1-u)*4
      const sway=Math.sin(this.elapsed*6+u*5)*.009*Math.max(0,1-taut/.55)
      const jitter=shake*.84*Math.sin(this.elapsed*freq+u*16)
      this.nodes[i*3]=t[0]+dx*u+(sway+jitter)*curve
      this.nodes[i*3+1]=t[1]+dy*u-this.lineBow*curve
      this.nodes[i*3+2]=t[2]+dz*u+jitter*.65*curve
    }
  }

  update(dt:number,gimmick:PondGimmickSnapshot):CaughtFishInstance|null {
    if(!(dt>0) || !Number.isFinite(dt)) return null
    this.elapsed+=dt
    this.phaseTime+=dt
    let caught:CaughtFishInstance|null=null
    switch(this.phase){
      case 'charging_cast': this.chargeTime+=dt; break
      case 'bobber_flying': {
        const u=this.flightFraction
        this.flight.sample(this.bobber,u)
        this.bumpedRim=this.flight.rim && u>=this.flight.rimAt
        if(u>=1) this.moveTo('waiting_bite')
        break
      }
      case 'waiting_bite':
        this.bobber[1]=this.target[1]+.011+.012*Math.sin(this.phaseTime*5)
        if(this.phaseTime>=this.biteAt) this.moveTo('bite_window')
        break
      case 'bite_window':
        this.bobber[1]=this.target[1]-.021+.021*Math.sin(this.phaseTime*16)
        this.bobber[0]=this.target[0]+.018*Math.sin(this.phaseTime*12)
        if(this.phaseTime>=this.biteDuration) {
          this.cancel()
          this.missed=true
        }
        break
      case 'reeling_fight': caught=this.fight(dt,gimmick); break
      case 'line_snapped': if(this.phaseTime>=1.12) this.cancel(); break
    }
    if(this.attached) this.solveLine(dt)
    return caught
  }
}
