import type { BaitId, CaughtFishInstance, FishingPhase, FishSpeciesDef, IFishingLoopEngine,
  PondGimmickSnapshot, PondWorldId, UpgradeTier, Vec3Tuple } from '../types/contracts'
import { BAITS, HOME, HOME_FISH, chooseSpecies } from './Angling'

const TAU=Math.PI*2
export const WATER_DEPTH=.09
export const FLICK_SPEED=.5
export const REEL_ATTACH_DISTANCE=.25
export const NODES=12
export const SONAR_X=-.39, SONAR_Z=-.245
export type Point=[number,number,number]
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
  private readonly origin:Point=[0,0,0]
  private readonly random:()=>number
  private phase:FishingPhase='idle'
  private tension=0
  private chargeTime=0
  private delta=0
  private motor=false
  private elapsed=0
  private lineBow=0
  private lineSpeed=0
  private flightDuration=.56
  private biteAt=0
  private candidate:CaughtFishInstance|null=null
  private serial=0
  private readonly prefix=Date.now().toString(36)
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
  get charge(){return clamp(this.chargeTime/.86)}
  get biteRemaining(){return this.phase==='bite_window'?clamp(1-this.phaseTime/this.biteDuration):0}
  get attached(){return this.phase==='bobber_flying'||this.phase==='waiting_bite'||this.phase==='bite_window'||this.phase==='reeling_fight'}
  private moveTo(next:FishingPhase) {
    this.phase=next
    this.phaseTime=0
  }
  setPond(x:number,y:number,z:number,radius:number) {
    this.pond[0]=x
    this.pond[1]=y
    this.pond[2]=z
    this.radius=radius
  }
  chargeCast() {
    if(this.phase!=='idle') return false
    this.chargeTime=0
    this.missed=false
    this.moveTo('charging_cast')
    return true
  }
  cancel(){
    this.candidate=null
    this.motor=this.missed=this.braced=false
    this.chargeTime=this.tension=this.progress=this.delta=this.reelSpeed=this.castPower=0
    this.moveTo('idle')
  }
  /** The line always lands inside the pond, including when aiming at the
   * horizon or when the hand barely moves. Motion controls the arc. */
  castLine(rodTipPos:Vec3Tuple,targetWaterPos:Vec3Tuple,worldId:PondWorldId,flickSpeed=0) {
    if((this.phase!=='charging_cast' && this.phase!=='idle') || worldId!==HOME) return
    this.castPower=clamp(.24+this.charge*.5+.35*clamp(flickSpeed/FLICK_SPEED))
    const dx=targetWaterPos[0]-this.pond[0], dz=targetWaterPos[2]-this.pond[2]
    const range=Math.hypot(dx,dz)
    const limit=this.radius*(this.rodTier>=2?.846:.78)
    const s=range>limit?limit/range:1
    this.target[0]=this.pond[0]+(Number.isFinite(range)?dx*s:0)
    this.target[1]=this.pond[1]-WATER_DEPTH
    this.target[2]=this.pond[2]+(Number.isFinite(range)?dz*s:0)
    this.precise=Math.hypot((this.target[0]-this.pond[0])/this.radius-SONAR_X,
      (this.target[2]-this.pond[2])/this.radius-SONAR_Z)<(this.tunerTier===4?.36:.225)
    for(let i=0;i<3;i++) this.origin[i]=this.tip[i]=this.bobber[i]=rodTipPos[i]!
    this.fish=chooseSpecies(this.random(),this.bait,this.tunerTier,this.precise)
    const mass=Math.max(.01,Math.round(this.fish.baseWeightKg*(.6+.92*this.random())*100)/100)
    this.candidate={
      instanceId:this.prefix+'-'+(++this.serial).toString(36),speciesId:this.fish.id,weightKg:mass,
      crown:'none',quirk:'none',caughtInPond:worldId,
    }
    this.flightDuration=.46+this.castPower*.23
    this.biteAt=(this.firstCast?1.22:1.52+this.random()*1.97)*BAITS[this.bait].wait
    this.biteDuration=(this.firstCast?3.65:2.55)+(this.bait==='noodle_knot'?1.2:0)
    this.lineBow=this.lineSpeed=this.progress=this.tension=this.reelSpeed=this.delta=0
    this.motor=this.missed=false
    this.moveTo('bobber_flying')
    this.solveLine(0)
  }

  trySetHook(upwardPullSpeed:number) {
    if(this.phase!=='bite_window' || !(upwardPullSpeed>=FLICK_SPEED)) return false
    this.tension=.19
    this.progress=.03
    this.moveTo('reeling_fight')
    return true
  }

  applyReelInput(crankDeltaRad:number,comfortAutoMotor:boolean,dt:number) {
    if(this.phase!=='reeling_fight'||dt<=0) return
    if(Number.isFinite(crankDeltaRad)) this.delta+=Math.abs(crankDeltaRad)
    this.motor=comfortAutoMotor
  }

  private fight(dt:number) {
    const strength=this.fish.fightStrength
    const boost=this.rodTier===4?1.5:this.rodTier===3?1.35:1
    const motorRate=this.motor && this.tension<.76?.82*boost:0
    const manual=clamp(this.delta/(TAU*dt),0,3.8)
    const drive=Math.max(motorRate,manual)
    this.rotation=(this.rotation+drive*dt*TAU)%TAU
    this.reelSpeed=drive
    const pull=clamp((Math.sin(this.phaseTime*3.47)+.32)*.85)
    const load=.096+strength*(.12+.35*pull)
    // The comfort motor eases off at .76. Overdriving by hand can still
    // snap the line. Letting go rapidly restores headroom.
    const strain=Math.max(0,drive-1.11)*.65+(drive>.05?load:0)
    const relief=drive<.05?.74:.135
    const damp=(this.braced?.62:1)*(this.rodTier===4?.57:this.rodTier>=2?.79:1)
    this.tension=clamp(this.tension+dt*(strain*damp-relief))
    this.delta=0
    this.motor=false
    if(this.tension>=1){
      this.candidate=null
      this.moveTo('line_snapped')
      return null
    }
    const gain=clamp(drive,0,1.55)*(this.rodTier===4?1.17:1)/(2.32+strength*2.15)
    this.progress=clamp(this.progress+dt*(gain-(drive<.04?.014*strength:0)))
    const distance=1-.66*this.progress
    this.bobber[0]=this.pond[0]+(this.target[0]-this.pond[0])*distance+Math.sin(this.phaseTime*5)*.043
    this.bobber[1]=this.target[1]+.028+.02*Math.sin(this.phaseTime*8)+.072*this.progress
    this.bobber[2]=this.pond[2]+(this.target[2]-this.pond[2])*distance+Math.cos(this.phaseTime*3.3)*.035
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

  private solveLine(dt:number) {
    const t=this.tip, b=this.bobber
    const dx=b[0]-t[0],dy=b[1]-t[1],dz=b[2]-t[2]
    const bend=(this.phase==='reeling_fight'?.054*(1-this.tension):.105)*Math.min(1.6,Math.hypot(dx,dz)+.18)
    const h=Math.min(.04,dt)
    this.lineSpeed+=(bend-this.lineBow)*97*h
    this.lineSpeed*=Math.exp(-12*h)
    this.lineBow+=this.lineSpeed*h
    for(let i=0;i<NODES;i++){
      const u=i/(NODES-1),curve=u*(1-u)*4
      this.nodes[i*3]=t[0]+dx*u+Math.sin(this.elapsed*6+u*5)*.008*curve
      this.nodes[i*3+1]=t[1]+dy*u-this.lineBow*curve
      this.nodes[i*3+2]=t[2]+dz*u
    }
  }

  update(dt:number,_gimmick:PondGimmickSnapshot):CaughtFishInstance|null {
    if(!(dt>0) || !Number.isFinite(dt)) return null
    this.elapsed+=dt
    this.phaseTime+=dt
    let caught:CaughtFishInstance|null=null
    switch(this.phase){
      case 'charging_cast': this.chargeTime+=dt; break
      case 'bobber_flying': {
        const u=clamp(this.phaseTime/this.flightDuration)
        for(let i=0;i<3;i++) this.bobber[i]=this.origin[i]!+(this.target[i]!-this.origin[i]!)*u
        this.bobber[1]+=(.14+.49*this.castPower)*4*u*(1-u)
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
      case 'reeling_fight': caught=this.fight(dt); break
      case 'line_snapped': if(this.phaseTime>=1.12) this.cancel(); break
    }
    if(this.attached) this.solveLine(dt)
    return caught
  }
}
