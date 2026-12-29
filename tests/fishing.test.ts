import { describe,it,expect } from 'vitest'
import { FishingLoopEngine, FLICK_SPEED, NODES, crankTurn } from '../src/gameplay/FishingLoopEngine'
import { HOME, OPEN_WATER, chooseSpecies, tensionLevel } from '../src/gameplay/Angling'

const e=()=>new FishingLoopEngine(()=>.99)
const cast=(f:FishingLoopEngine)=>{
  f.setPond(0,0,-1,.88)
  f.chargeCast()
  f.update(.6,OPEN_WATER)
  f.castLine([.2,1.4,0],[.4,0,-.8],HOME,FLICK_SPEED)
}
const tick=(f:FishingLoopEngine,seconds:number,fps=90)=>{
  for(let i=0;i<Math.round(seconds*fps);i++) f.update(1/fps,OPEN_WATER)
}
const wait=(f:FishingLoopEngine)=>{cast(f);tick(f,2.1)}
const hooked=(f:FishingLoopEngine)=>{wait(f); expect(f.trySetHook(.51)).toBe(true)}
describe('M2 casting and catching',()=>{
  it('starts idle and follows the ballistic arc with twelve stable nodes',()=>{
    const f=e(),buffer=f.nodes
    expect(f.getPhase()).toBe('idle')
    cast(f)
    expect(f.getPhase()).toBe('bobber_flying')
    expect(f.castPower).toBe(.5)
    expect(f.nodes).toHaveLength(NODES*3)
    const y=f.bobber[1]
    tick(f,.27)
    expect(f.bobber[1]).toBeGreaterThan(y*.65)
    tick(f,.49)
    expect(f.getPhase()).toBe('waiting_bite')
    expect(f.nodes).toBe(buffer)
    expect(f.nodes[0]).toBeCloseTo(.2)
    expect(f.nodes[1]).toBeCloseTo(1.4)
    expect(f.nodes[NODES*3-1]).toBeCloseTo(-.8)
    expect(f.nodes[NODES*3-2]).toBeCloseTo(f.bobber[1])
    expect(f.nodes[16]).toBeLessThan(y*6/11)
  })
  it('rebounds a sweep of 1000 off-centre casts, including a parallel ray',()=>{
    const f=e()
    f.setPond(-.56,.1,-.38,.48)
    for(let i=0;i<=1000;i++){
      f.castLine([0,1.23,0],[i===0?Infinity:Math.cos(i)*8,10,Math.sin(i)*10],HOME)
      expect(Math.hypot(f.target[0]+.56,f.target[2]+.38)).toBeLessThan(.48)
      expect(f.target[1]).toBeCloseTo(.01)
      f.cancel()
    }
  })
  it('ignores early, weak or missed hooks, and can retry',()=>{
    const f=e()
    cast(f)
    expect(f.trySetHook(2)).toBe(false)
    tick(f,2.1)
    expect(f.getPhase()).toBe('bite_window')
    expect(f.trySetHook(.499)).toBe(false)
    tick(f,4)
    expect(f.getPhase()).toBe('idle')
    expect(f.missed).toBe(true)
    wait(f)
    expect(f.trySetHook(.5)).toBe(true)
    expect(f.trySetHook(.8)).toBe(false)
    f.cancel()
    expect(f.attached).toBe(false)
  })
  it.each([30,60,72,90,120])('lands one fish at %i FPS with the motor',fps=>{
    const f=e()
    hooked(f)
    let n=0
    for(let i=0;i<fps*12;i++){
      f.applyReelInput(0,true,1/fps)
      const fish=f.update(1/fps,OPEN_WATER)
      if(fish){
        n++
        expect(fish.speciesId).toBe('crooked_king')
        expect(fish.weightKg).toBeGreaterThan(0)
        expect(i/fps).toBeGreaterThan(8)
      }
      expect(f.getLineTension()).toBeLessThan(1)
    }
    expect(n).toBe(1)
    expect(f.getPhase()).toBe('popped_into_room')
    expect(f.chargeCast()).toBe(false)
  })
  it('distinguishes circular input in both directions across the seam',()=>{
    expect(crankTurn(3.12,-3.12)).toBeCloseTo(.04318)
    expect(crankTurn(-3.12,3.12)).toBeCloseTo(-.04318)
    for(const dir of [-1,1]){
      const f=new FishingLoopEngine(()=>0)
      hooked(f)
      for(let i=0;i<555;i++){
        f.applyReelInput(dir*.091,false,1/60)
        f.update(1/60,OPEN_WATER)
      }
      expect(f.getPhase()).toBe(dir===1?'popped_into_room':'reeling_fight')
      if(dir<0)expect(f.getLineTension()).toBe(0)
    }
  })
  it('relaxes when stopped and breaks under excessive crank input',()=>{
    const f=e()
    hooked(f)
    f.applyReelInput(.7,false,.04)
    f.update(.04,OPEN_WATER)
    const high=f.getLineTension()
    tick(f,.2)
    expect(f.getLineTension()).toBeLessThan(high)
    for(let i=0;i<6*60 && f.attached;i++) {
      f.applyReelInput(1,false,1/60)
      expect(f.update(1/60,OPEN_WATER)).toBeNull()
    }
    expect(f.getPhase()).toBe('line_snapped')
    expect(f.getLineTension()).toBe(1)
    tick(f,1.2)
    expect(f.getPhase()).toBe('idle')
    expect(f.getLineTension()).toBe(0)
  })
  it('changes bite odds at sonar and never selects a different world',()=>{
    const ordinary=new Set<string>()
    let basic=0,boosted=0
    for(let i=0;i<1000;i++){
      const a=chooseSpecies(i/1000,'gummy_worm',1,false)
      const b=chooseSpecies(i/1000,'mini_duck_lure',4,true)
      ordinary.add(a.id)
      if(a.rarity==='legendary') basic++
      if(b.rarity==='legendary') boosted++
      expect(b.pond).toBe(HOME)
    }
    expect(ordinary.size).toBe(5)
    expect(boosted).toBeGreaterThan(4*basic)
  })
  it('classifies diegetic line tension cues, solves dangling line, and supports multi-stage & food buffs',()=>{
    expect(tensionLevel(0.1)).toBe(0)
    expect(tensionLevel(0.4)).toBe(1)
    expect(tensionLevel(0.5)).toBe(2)
    expect(tensionLevel(0.75)).toBe(2)
    expect(tensionLevel(0.9)).toBe(3)
    const f=new FishingLoopEngine(()=>.12)
    f.setPond(0,0,-1,.9,'cosmic_ramen_bowl')
    f.frenzyActive=true
    f.oddityActive=true
    f.castLine([.2,1.4,0],[.1,0,-1],'cosmic_ramen_bowl',FLICK_SPEED)
    expect(f.fish.rarity).toBe('cosmic_oddity')
    f.solveDangle(0,1.2,-.5)
    expect(f.nodes[0]).toBeCloseTo(.2)
    expect(f.nodes[NODES*3-3]).toBeCloseTo(0)
    expect(f.nodes[NODES*3-2]).toBeCloseTo(1.2)
    expect(f.nodes[NODES*3-1]).toBeCloseTo(-.5)
  })
})
