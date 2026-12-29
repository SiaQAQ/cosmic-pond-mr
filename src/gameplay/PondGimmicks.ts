import { Vector3 } from 'three'
import type { PondGimmickSnapshot, PondWorldId } from '../types/contracts'
import { HOME } from './Angling'
import { MOON, RAMEN, SUN, TAPE } from './Voyage'
import type { FishingLoopEngine } from './FishingLoopEngine'

// The chopsticks test the first 1–2 turns. The longer M3.5 fight
// should not require a sprint or an upgrade to beat the opening move.
export const ESCAPE_AT=.18
export const HOT_X=-.43,HOT_Z=-.245,HOT_RADIUS=.24
export const SUN_X=-.43,SUN_Z=-.34,SUN_RADIUS=.245
export const TAPE_X=-.405,TAPE_Z=-.19,TAPE_RADIUS=.245
const clip=(x:number)=>Math.max(0,Math.min(1,x))
const smooth=(t:number)=>t*t*(3-2*t)
export const chopstickHeight=(threat:number)=>.032+.96*(1-threat)**3.62

/** Motion in room metres, shared by drawing, hit tests and the cast solver.
 * Latch only the bubble that the line is flying towards. */
export class AirPocket {
  readonly center=new Vector3()
  radius=0
  cooldown=0
  age=0
  held=false
  reset(age:number){
    this.radius=this.cooldown=0
    this.age=age
    this.held=false
  }
  get visible(){return this.radius>.008}
  pop(){
    this.held=false
    this.cooldown=6.8
    this.radius=this.age=0
  }
  move(index:number,origin:Vector3,r:number,height:number,t:number,dt:number){
    if(this.held) return
    if(this.cooldown>0){
      this.cooldown=Math.max(0,this.cooldown-dt)
      return
    }
    this.age+=dt
    const lift=smooth(clip(this.age/3.5))
    const cycle=t*.65+index*2.7
    this.radius=(index?.173:.208)*Math.min(1,r*1.35)*smooth(clip(this.age/.68))
    const h=lift*(height*(index?.56:.89)+.096*Math.sin(cycle))+.056
    this.center.set(origin.x+((index?.41:-.31)+.115*Math.sin(cycle*.78))*r,
      origin.y+Math.max(this.radius*.83,h),
      origin.z+((index?.14:-.095)+.108*Math.cos(cycle))*r)
  }
}

export function rayGap(o:Vector3,d:Vector3,p:Vector3){
  const x=p.x-o.x,y=p.y-o.y,z=p.z-o.z
  const proj=d.x*x+d.y*y+d.z*z
  if(proj<=0) return Infinity
  return Math.sqrt(Math.max(0,x*x+y*y+z*z-proj*proj))
}

export type PondCue='hot'|'contest'|'escaped'|'inhale'|'scream'|'relief'|'floating'|'incoming'|'repelled'|'impact'|'reverse'|'normal'|'bone'|'none'

/** One clock per visit. All visual and physical timers use the very same
 * snapshot. Migration, transactions and HUD text stay outside the hot path. */
export class PondGimmicks implements PondGimmickSnapshot {
  worldId:PondWorldId=HOME
  elapsed=0
  waterTime=0
  ramenHotBubbleActive=false
  ramenChopstickThreat=0
  escaped=false
  sunScreamState:PondGimmickSnapshot['sunScreamState']='calm'
  floatingBubbleCount=0
  readonly orbs=[new AirPocket(),new AirPocket()]
  readonly toaster=new Vector3()
  readonly sock=new Vector3()
  private readonly kick=new Vector3()
  private readonly resting=new Vector3()
  private repelledThisFight=false
  deflectTime=0
  impactTime=0
  bumps=0
  incoming=0
  timeReversed=false
  readonly bossPhase=0
  cue:PondCue='none'
  sound: PondCue='none'
  second=0
  get nextReverse(){
    return this.timeReversed?0:Math.ceil(12-this.elapsed%20)
  }
  reset(id:PondWorldId){
    this.worldId=id
    this.elapsed=this.waterTime=this.ramenChopstickThreat=this.floatingBubbleCount=0
    this.escaped=this.timeReversed=this.repelledThisFight=false
    this.ramenHotBubbleActive=id===RAMEN
    this.sunScreamState='calm'
    this.orbs[0]!.reset(0)
    this.orbs[1]!.reset(0)
    this.orbs[1]!.cooldown=.66
    this.incoming=this.bumps=this.impactTime=this.deflectTime=this.second=0
    this.cue=this.sound='none'
  }
  target(o:Vector3,d:Vector3){
    if(this.worldId!==MOON) return -1
    let pick=-1,closest=Infinity
    for(let i=0;i<2;i++){
      const b=this.orbs[i]!
      if(!b.visible || b.radius<.08) continue
      const gap=rayGap(o,d,b.center)
      if(gap<b.radius+.065 && gap<closest){closest=gap;pick=i}
    }
    return pick
  }
  get canNudge(){return this.worldId===MOON && this.deflectTime<=0 && !this.repelledThisFight && !this.impactTime}
  obstacle(o:Vector3,d:Vector3,wide=false){
    return this.canNudge && rayGap(o,d,this.toaster)<(wide?.34:.209)
  }
  nudge(){
    if(!this.canNudge)return false
    this.kick.copy(this.toaster)
    this.deflectTime=4.8
    this.incoming=this.impactTime=0
    this.bumps++
    return true
  }
  private lunar(dt:number,f:FishingLoopEngine,p:Vector3,r:number,height:number){
    const t=this.elapsed,fight=f.getPhase()==='reeling_fight'
    this.floatingBubbleCount=0
    for(let i=0;i<2;i++){
      const orb=this.orbs[i]!
      if(orb.held && (f.getPhase()!=='bobber_flying' || f.orbIndex!==i)) orb.held=false
      orb.move(i,p,r,height,t,dt)
      if(orb.visible) this.floatingBubbleCount++
    }
    this.sock.set(p.x-(.665+.06*Math.sin(t*.51))*r,p.y+.33+.089*Math.cos(t*1.2),p.z+.165*r)
    this.resting.set(p.x+(.622+.054*Math.sin(t*.89))*r,p.y+.716*height+.063*Math.sin(t*1.43),p.z-.59*r)
    // The flight back to the resting point ends after 4.8 s. The attack
    // stays spent until the next hook, even if a player takes breaks.
    if(!fight){
      this.impactTime=0
      this.repelledThisFight=false
    }else if(this.deflectTime>0)this.repelledThisFight=true
    if(this.impactTime>0) this.impactTime=Math.max(.001,this.impactTime-dt)
    this.incoming=fight && !this.impactTime && !this.repelledThisFight?clip((f.phaseTime-.35)/2.45):0
    if(this.deflectTime>0){
      const age=4.8-this.deflectTime
      const u=smooth(clip(age/.61)),back=smooth(clip((age-3.5)/1.3))
      this.toaster.set(p.x+.89*r,p.y+height*.81,p.z-.46*r)
      this.toaster.lerpVectors(this.kick,this.toaster,u).lerp(this.resting,back)
      this.toaster.y+=.21*Math.sin(Math.PI*u)
      this.deflectTime=Math.max(0,this.deflectTime-dt)
    }else{
      const k=this.impactTime?smooth(clip(this.impactTime/.62)):smooth(this.incoming)
      this.toaster.set(f.bobber[0]*.78+f.tip[0]*.22,Math.max(p.y+.12,f.bobber[1]*.78+f.tip[1]*.22),
        f.bobber[2]*.78+f.tip[2]*.22)
      this.toaster.lerpVectors(this.resting,this.toaster,k)
    }
    if(this.incoming>=1){
      this.impactTime=.62
      this.incoming=0
      f.bumpLine()
      this.sound='impact'
    }
    this.cue=this.deflectTime>3?'repelled':this.impactTime>.04?'impact':
      this.incoming>.015?'incoming':this.floatingBubbleCount?'floating':'none'
  }
  update(dt:number,f:FishingLoopEngine,p:Vector3,r:number,height:number){
    this.elapsed+=dt
    const t=this.elapsed
    this.second=Math.floor(t)
    this.sound=this.cue='none'
    switch(this.worldId){
      case RAMEN:{
        const hot=t%10<5.4
        if(hot && !this.ramenHotBubbleActive) this.sound='hot'
        this.ramenHotBubbleActive=hot
        if(f.getPhase()==='reeling_fight'){
          if(!this.escaped && f.progress>=ESCAPE_AT){
            this.escaped=true
            this.sound='escaped'
          }
          this.ramenChopstickThreat=this.escaped?Math.max(0,this.ramenChopstickThreat-dt*1.95):clip((f.phaseTime-.5)/3.35)
          this.cue=this.escaped?'escaped':'contest'
        }else if(!f.stolen || f.getPhase()!=='line_snapped'){
          this.escaped=false
          this.ramenChopstickThreat=0
          if(hot) this.cue='hot'
        }else this.ramenChopstickThreat=Math.max(0,this.ramenChopstickThreat-dt*1.45)
        break
      }
      case SUN:{
        const cycle=t%18
        const state=cycle>=15?'screaming':cycle>=12?'inhale_warn':'calm'
        if(state!==this.sunScreamState) this.sound=state==='screaming'?'scream':state==='calm'?'relief':'inhale'
        this.sunScreamState=state
        this.cue=state==='screaming'?'scream':state==='inhale_warn'?'inhale':cycle<2 && t>=18?'relief':'none'
        break
      }
      case MOON:this.lunar(dt,f,p,r,height);break
      case TAPE:{
        const reverse=t%20>=12
        if(reverse!==this.timeReversed) this.sound=reverse?'reverse':'normal'
        this.timeReversed=reverse
        this.cue=reverse?'reverse':'normal'
        break
      }
    }
    this.waterTime+=this.timeReversed?-dt*1.32:dt
  }
}
