import { Vector3 } from 'three'
import { describe,expect,it } from 'vitest'
import { BAIT_IDS,FISH_CATALOG_SUMMARY,POND_WORLD_IDS,type BaitId,type PondWorldId } from '../src/types/contracts'
import { HOME, chooseSpecies, pondFish } from '../src/gameplay/Angling'
import { HOT_X,HOT_Z,PondGimmicks,SUN_X,SUN_Z,TAPE_X,TAPE_Z } from '../src/gameplay/PondGimmicks'
import { FishingLoopEngine,KING_X,KING_Z } from '../src/gameplay/FishingLoopEngine'
import { MOON,RAMEN,SUN,TAPE,classifyQuirk,sizeClass,stampBits } from '../src/gameplay/Voyage'

const p=new Vector3()
function rig(world:PondWorldId,fps=90,roll=.1){
  const rules=new PondGimmicks(),f=new FishingLoopEngine(()=>roll),dt=1/fps
  rules.reset(world)
  f.setPond(0,0,0,1,world)
  const frame=(motor=false,delta=0)=>{
    rules.update(dt,f,p,1,1.42)
    f.applyReelInput(delta,motor,dt)
    return f.update(dt,rules)
  }
  const run=(seconds:number,motor=false,delta=0)=>{
    for(let i=0;i<Math.round(seconds*fps);i++)frame(motor,delta)
  }
  const cast=(x=0,z=0,bait:BaitId='gummy_worm',orb=-1)=>{
    f.bait=bait
    const sight=orb<0?[x,0,z] as const:rules.orbs[orb]!.center.toArray()
    f.castLine([.14,1.28,.6],sight,world,.5,rules,rules.orbs)
    if(orb>=0)expect(f.orbIndex).toBe(orb)
  }
  const hook=()=>{
    for(let i=0;f.getPhase()!=='bite_window' && i<6*fps;i++)frame()
    expect(f.trySetHook(.56)).toBe(true)
  }
  return {f,rules,frame,run,cast,hook,dt}
}
describe('discoveries and crowns',()=>{
  it('can draw all 25 native fish and 6 wandering toys without P6',()=>{
    const seen=new Set<string>()
    for(const world of POND_WORLD_IDS.slice(0,5)){
      const local=new Set<string>()
      for(let i=0;i<4000;i++){
        const f=chooseSpecies(i/4000,'gummy_worm',1,false,world,false,false,undefined,true)
        expect(f.pond===world||f.pond==='any').toBe(true)
        if(f.pond===world)local.add(f.id)
        seen.add(f.id)
      }
      expect(local).toEqual(new Set(pondFish(world).map(d=>d.id)))
    }
    expect(seen).toEqual(new Set(FISH_CATALOG_SUMMARY.filter(f=>f.pond!==POND_WORLD_IDS[5]).map(f=>f.id)))
  })
  it('assigns both crowns at the inclusive thresholds and all five quirk stamps',()=>{
    expect([.6,.68,.681,1.42,1.43,1.52].map(sizeClass)).toEqual(['mini_gold','mini_gold','none','none','giant_gold','giant_gold'])
    const tags=new Set<string>()
    let bits=0
    for(let i=0;i<1000;i++){
      const quirk=classifyQuirk(i/1000,.018)
      tags.add(quirk)
      bits|=stampBits({instanceId:'a',speciesId:'dew_guppy',weightKg:.3,quirk,crown:sizeClass(.6+.92*i/1000),caughtInPond:HOME})
    }
    expect(tags.size).toBe(6)
    expect(bits).toBe(127)
  })
  it('has a finite roll for every combination of bait and spot',()=>{
    for(const id of POND_WORLD_IDS.slice(0,5))for(const bait of BAIT_IDS){
      for(const value of [-1,0,.046,.999,1,4])expect(chooseSpecies(value,bait,4,true,id,false,false,undefined,true)).toBeDefined()
    }
  })
})
describe('interacting with the pond timer',()=>{
  it('keeps P1 free of timed interference',()=>{
    const {rules,run}=rig(HOME)
    run(60)
    expect(rules).toMatchObject({cue:'none',timeReversed:false,ramenHotBubbleActive:false,sunScreamState:'calm',floatingBubbleCount:0})
  })
  it('P2 limits variant guarantees to the hot spring and active time',()=>{
    const {f,cast,run}=rig(RAMEN)
    cast(HOT_X,HOT_Z)
    expect(f.hotCatch).toBe(true)
    expect(f.fish.rarity).toBe('rare')
    expect(f.quirk).not.toBe('none')
    f.cancel()
    cast(HOT_X,HOT_Z,'noodle_knot')
    expect(f.fish.id).toBe('onsen_eel')
    f.cancel()
    cast(.55,.32)
    expect(f.hotCatch).toBe(false)
    f.cancel()
    run(6)
    cast(HOT_X,HOT_Z)
    expect(f.hotCatch).toBe(false)
    f.cancel()
    run(4.5)
    cast(HOT_X,HOT_Z)
    expect(f.hotCatch).toBe(true)
  })
  it.each([30,60,72,90,120])('P2 has a fair contest and a genuine failure at %i Hz',fps=>{
    const {cast,hook,run,f,rules,frame}=rig(RAMEN,fps)
    cast(HOT_X,HOT_Z,'noodle_knot')
    hook()
    run(3.96)
    expect(f.stolen).toBe(true)
    expect(f.getPhase()).toBe('line_snapped')
    run(1.2)
    expect(f.getPhase()).toBe('idle')
    cast()
    hook()
    run(2.58,true)
    expect(rules.escaped).toBe(true)
    let count=0
    for(let i=0;i<11*fps;i++) if(frame(true))count++
    expect(count).toBe(1)
    expect(f.stolen).toBe(false)
  })
  it('P3 warns for three seconds in an 18-second cycle and triples positive tension',()=>{
    const calm=rig(SUN),active=rig(SUN)
    for(const s of [calm,active]){s.cast();s.hook()}
    active.rules.elapsed=12
    active.frame()
    calm.frame()
    expect(active.rules.sunScreamState).toBe('inhale_warn')
    active.rules.elapsed=14.97
    active.frame()
    calm.frame()
    expect(active.rules.sunScreamState).toBe('inhale_warn')
    active.rules.elapsed=15
    const base=calm.f.getLineTension()
    active.frame(true,.19)
    calm.frame(true,.19)
    expect(active.rules.sunScreamState).toBe('screaming')
    expect(active.f.getLineTension()-base).toBeCloseTo((calm.f.getLineTension()-base)*3,6)
    active.run(.5)
    expect(active.f.getLineTension()).toBe(0)
    active.rules.elapsed=17.999
    active.frame()
    expect(active.rules.sunScreamState).toBe('calm')
    expect(active.rules.sound).toBe('relief')
    active.rules.elapsed=30
    active.frame()
    expect(active.rules.sunScreamState).toBe('inhale_warn')
  })
  it('P3 offers the cheese whale to a well-timed cast, pulling too hard still snaps',()=>{
    const {rules,cast,hook,f,run}=rig(SUN)
    run(13)
    cast(SUN_X,SUN_Z,'cheese_puff')
    expect(f.fish.id).toBe('shy_cheese_whale')
    hook()
    rules.elapsed=15
    run(.32,false,.26)
    expect(f.getPhase()).toBe('reeling_fight')
    for(let i=0;i<450&&f.attached;i++)run(1/90,false,.26)
    expect(f.getPhase()).toBe('line_snapped')
  })
  it('P4 raises real room targets, pops, and refills the pocket after its cooldown',()=>{
    const {rules,run,cast,hook,f}=rig(MOON)
    run(3.9)
    expect(rules.floatingBubbleCount).toBe(2)
    const b=rules.orbs[0]!,eye=new Vector3(0,1.4,1.62)
    const ray=b.center.clone().sub(eye).normalize()
    expect(rules.target(eye,ray)).toBe(0)
    expect(rules.target(eye,ray.negate())).toBe(-1)
    expect(b.center.y).toBeGreaterThan(1)
    cast(b.center.x,b.center.z,'gummy_worm',0)
    b.held=true
    const start=b.center.clone()
    run(.2)
    expect(b.center).toEqual(start)
    hook()
    expect(f.fish.id).toBe('orbit_goldfish')
    expect(f.bobber[1]).toBeGreaterThan(1)
    b.pop()
    run(.4)
    expect(rules.floatingBubbleCount).toBe(1)
    run(7.5)
    expect(rules.floatingBubbleCount).toBe(2)
  })
  it('P4 knocks a drifting toaster off course, sparing the line a collision',()=>{
    const a=rig(MOON),b=rig(MOON)
    for(const s of [a,b]){s.cast();s.hook();s.run(2.70)}
    expect(a.rules.incoming).toBeGreaterThan(.9)
    expect(a.rules.nudge()).toBe(true)
    expect(a.rules.nudge()).toBe(false)
    a.run(.145)
    b.run(.145)
    expect(b.f.getLineTension()).toBeGreaterThan(a.f.getLineTension()+.19)
    expect(a.rules.toaster.distanceTo(b.rules.toaster)).toBeGreaterThan(.06)
  })
  it.each([30,72,90,120])('P4 repels one attack for the full fight, even on a slow reel at %i Hz',fps=>{
    const {cast,hook,run,frame,f,rules}=rig(MOON,fps)
    f.rodTier=3
    run(4.5)
    cast(0,0,'noodle_knot',0)
    hook()
    run(.86)
    expect(rules.incoming).toBeGreaterThan(0)
    expect(rules.nudge()).toBe(true)
    let impact=false
    for(let i=0;i<fps*15 && f.getPhase()==='reeling_fight';i++){
      frame(i>fps*3)
      if(rules.impactTime>0)impact=true
    }
    expect(impact).toBe(false)
    expect(f.getPhase()).toBe('popped_into_room')
    f.cancel()
    frame()
    cast()
    hook()
    run(2.95)
    expect(rules.impactTime).toBeGreaterThan(0)
  })
  it('P5 has an eight second reverse window and a visible target for the ancient fish',()=>{
    const {cast,f,rules,run}=rig(TAPE)
    run(11.9)
    expect(rules.timeReversed).toBe(false)
    cast(TAPE_X,TAPE_Z,'rewind_battery')
    expect(f.bone).toBe(true)
    expect(f.fish.id).toBe('rewind_coelacanth')
    run(.2)
    expect(rules.timeReversed).toBe(true)
    const t=rules.waterTime
    run(7.8)
    expect(rules.timeReversed).toBe(true)
    expect(rules.waterTime).toBeLessThan(t)
    run(.2)
    expect(rules.timeReversed).toBe(false)
    run(12)
    expect(rules.timeReversed).toBe(true)
  })
  it.each([30,72,90,120])('P5 releases or reverses faster than forward at %i Hz',fps=>{
    const fight=(motor:boolean,dir:number)=>{
      const s=rig(TAPE,fps)
      s.cast();s.hook()
      s.run(.75,true)
      const start=s.f.progress
      s.rules.elapsed=12
      s.run(.7,motor,dir*5/fps)
      return s.f.progress-start
    }
    expect(fight(true,0)).toBeLessThan(0)
    expect(fight(false,1)).toBeLessThan(0)
    expect(fight(false,0)).toBeCloseTo(.7*1.01*.97/rig(TAPE,fps).f.requiredTurns,2)
    expect(fight(false,-1)).toBeGreaterThan(fight(false,0)+.03)
  })
})

describe('the route with starter and upgraded equipment',()=>{
  const casts=[
    [HOME,'gummy_worm',KING_X,KING_Z],
    [RAMEN,'noodle_knot',HOT_X,HOT_Z],
    [SUN,'cheese_puff',SUN_X,SUN_Z],
    [MOON,'gummy_worm',0,0],
    [TAPE,'rewind_battery',TAPE_X,TAPE_Z],
  ] as const
  const frames=[1/90,1/72,1/60,1/90,1/72,1/30,1/90,1/120,1/72,1/60]
  it.each([1,2,3,4] as const)('can land every key fish at T%i by hand and with A across uneven frame intervals',tier=>{
    for(const [world,bait,x,z] of casts)for(const motor of [true,false]){
      for(let n=0;n<6;n++){
        const {f,rules,cast,run}=rig(world,72,(n+.43)/6)
        f.rodTier=tier
        f.kingReady=world===HOME
        run(world===SUN?12.04+n*.91:world===TAPE?.1+n*3.4:world===MOON?4.7:n)
        const b=rules.orbs[0]!
        if(world===MOON)cast(b.center.x,b.center.z,bait,0)
        else cast(x,z,bait)
        expect(f.fish.grantsKeyPart).toBe(POND_WORLD_IDS.indexOf(world)+1)
        let landed=0,t=0
        for(let i=0;t<22;i++){
          const dt=frames[(i+n)%frames.length]!
          t+=dt
          rules.update(dt,f,p,1,1.42)
          if(f.getPhase()==='bite_window' && f.phaseTime>.26) f.trySetHook(.65)
          if(rules.incoming>.42)rules.nudge()
          const wind=f.getPhase()==='reeling_fight' && f.phaseTime>.24 &&
            rules.sunScreamState!=='screaming' && !rules.timeReversed && f.getLineTension()<.77
          // 0.9 turn/s by hand. During rewind, alternate a relaxed grip
          // and a backward crank. No manual assistance from the A motor.
          const step=!motor?(wind?5.66*dt:rules.timeReversed&&n%2?-4*dt:0):0
          f.applyReelInput(step,motor&&wind,dt)
          if(f.update(dt,rules))landed++
          if(f.getPhase()==='line_snapped'||landed)break
        }
        expect(landed,world+' '+(motor?'A':'crank')+' '+n).toBe(1)
        expect(f.getPhase()).toBe('popped_into_room')
        expect(f.stolen).toBe(false)
        expect(f.nodes.every(Number.isFinite)).toBe(true)
      }
    }
  })
})
