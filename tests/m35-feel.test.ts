import {describe,expect,it} from 'vitest'
import {PerspectiveCamera} from 'three'
import {Drawing} from '../src/spatial/Drawing'
import {HeldTools} from '../src/assets/Handheld'
import {FishingSession} from '../src/gameplay/FishingSession'
import {FishingLoopEngine,REEL_ATTACH_DISTANCE} from '../src/gameplay/FishingLoopEngine'
import {HOME,OPEN_WATER,tensionState} from '../src/gameplay/Angling'
import {POND_WORLD_IDS,FISH_CATALOG_SUMMARY,type PondWorldId} from '../src/types/contracts'
import {SUN,TAPE} from '../src/gameplay/Voyage'

const worlds=POND_WORLD_IDS.slice(0,5)
const tau=2*Math.PI
function fight(world:PondWorldId=HOME,roll=.1){
  const f=new FishingLoopEngine(()=>roll)
  const rules={...OPEN_WATER,worldId:world}
  f.setPond(0,0,0,1,world)
  f.castLine([.2,1.3,1],[0,0,0],world)
  for(let i=0;i<400 && f.getPhase()!=='bite_window';i++)f.update(1/72,rules)
  expect(f.trySetHook(.6)).toBe(true)
  return {f,rules,step:(turnsPerSecond=0,hz=72,motor=false)=>{
    f.applyReelInput(turnsPerSecond*tau/hz,motor,1/hz)
    return f.update(1/hz,rules)
  }}
}
describe('M3.5 paced fights',()=>{
  it('uses the 28 cm approach radius and unambiguous colour thresholds',()=>{
    expect(REEL_ATTACH_DISTANCE).toBe(.28)
    expect([.47999,.48,.7799,.78].map(tensionState)).toEqual(['relaxed','taut','taut','danger'])
  })
  it.each([30,60,72,90,120])('keeps a meaningful warning even on overload at %i Hz',hz=>{
    for(const world of worlds){
      const {f,step,rules}=fight(world,.98)
      if(world===SUN)rules.sunScreamState='screaming'
      let yellow=-1,red=-1
      for(let i=0;i<8*hz&&f.attached;i++){
        step(2.4,hz)
        if(f.getLineTension()>=.48 && yellow<0)yellow=i
        if(f.getLineTension()>=.78 && red<0)red=i
      }
      expect(yellow).toBeGreaterThan(0)
      expect((red-yellow)/hz).toBeGreaterThanOrEqual(1.8)
      expect((red-yellow)/hz).toBeLessThanOrEqual(2.5)
      expect(f.getPhase()).toBe('line_snapped')
    }
  })
  it.each(worlds)('releases immediately, turns backwards at 1.8× and braces in %s',world=>{
    const a=fight(world),b=fight(world),c=fight(world)
    c.f.braced=true
    for(let i=0;i<72;i++){a.step(1);b.step(1);c.step(1)}
    const pressure=a.f.getLineTension(),progress=b.f.progress
    expect(c.f.getLineTension()-.19).toBeLessThan((pressure-.19)*.5)
    a.step()
    b.step(-.15)
    expect(b.f.payingOut).toBe(true)
    expect(b.f.progress).toBe(progress)
    expect(pressure-a.f.getLineTension()).toBeGreaterThan(0)
    expect((pressure-b.f.getLineTension())/(pressure-a.f.getLineTension())).toBeCloseTo(1.8,8)
    expect(b.f.signedTurns).toBeLessThan(0)
    if(world===TAPE){
      b.rules.timeReversed=true
      b.step(-.15)
      expect(b.f.payingOut).toBe(false)
      expect(b.f.progress).toBeGreaterThan(progress)
    }
  })
  it('returns to slack when releasing A and keeps a visible U-bow',()=>{
    const {f,step}=fight()
    for(let i=0;i<70;i++)step(0,72,true)
    const pressure=f.getLineTension()
    step()
    expect(f.reelSpeed).toBe(0)
    expect(f.getLineTension()).toBeLessThan(pressure)
    for(let i=0;i<56;i++)step()
    expect(f.getLineTension()).toBe(0)
    expect(f.nodes[16]).toBeLessThan(f.tip[1]+(f.bobber[1]-f.tip[1])*5/11-.08)
  })
  it('lands all native fish in the prescribed turns and time with a steady hand or the motor',()=>{
    for(const def of FISH_CATALOG_SUMMARY){
      if(def.pond==='any'||!worlds.includes(def.pond))continue
      for(const mode of ['crank','motor']){
        const {f,step}=fight(def.pond)
        f.fish=def
        const base=def.rarity==='common'?6:8
        expect(f.period).toBeGreaterThanOrEqual(3.5)
        expect(f.period).toBeLessThanOrEqual(5)
        expect(f.pullSeconds).toBeGreaterThanOrEqual(1.5)
        expect(f.pullSeconds).toBeLessThanOrEqual(2)
        expect(f.period-f.pullSeconds).toBeGreaterThanOrEqual(2)
        expect(f.period-f.pullSeconds).toBeLessThanOrEqual(3)
        let n=0,turns=0
        while(f.attached&&n<72*13){
          const drive=mode==='crank' && f.getLineTension()<.73?1:0
          step(drive,72,mode==='motor')
          n++
          turns+=f.signedTurns
        }
        const label=def.id+' '+mode
        expect(f.getPhase(),label).toBe('popped_into_room')
        expect(turns,label).toBeGreaterThanOrEqual(base)
        expect(turns,label).toBeLessThanOrEqual(base===6?8:12)
        expect(n/72,label).toBeGreaterThanOrEqual(6)
        expect(n/72,label).toBeLessThanOrEqual(12)
      }
    }
  })
})

function pointerRig(hz:number){
  const draw=new Drawing(()=>{})
  draw.pond.openOrMovePond([0,0,-1],.91,HOME)
  const camera=new PerspectiveCamera()
  camera.position.set(0,1.52,.52)
  const g=new FishingSession(draw,new HeldTools(),camera)
  let t=0
  const frames=(n:number)=>{
    for(let i=0;i<n;i++){
      draw.update(1/hz)
      g.update(1/hz,t+=1/hz)
    }
  }
  frames(hz)
  g.charge()
  g.cast()
  frames(2*hz)
  expect(g.hook()).toBe(true)
  return {g,f:g.engine,frames}
}

describe('M3.5 desktop and touch winding',()=>{
  it.each([[30,60],[30,90],[20,120],[60,60]])('spreads %i Hz samples over %i Hz frames without losing the turn',(rate,hz)=>{
    const {g,f,frames}=pointerRig(hz)
    g.setCranking(true,true)
    for(let i=0;i<rate;i++){
      g.pointerTurn(1.02*tau/rate,1/rate)
      frames(hz/rate)
    }
    expect(f.progress).toBeCloseTo(.03+.97*1.02/f.requiredTurns,6)
    expect(g.ratchets).toBe(4)
    const pressure=f.getLineTension()
    frames(1)
    expect(f.reelSpeed).toBe(0)
    expect(f.getLineTension()).toBeLessThan(pressure)
  })
  it('immediately clears pending drag when changing direction or releasing the pointer',()=>{
    const {g,f,frames}=pointerRig(90)
    g.setCranking(true,true)
    g.pointerTurn(.35,.05)
    frames(1)
    const pressure=f.getLineTension(),at=f.progress
    g.pointerTurn(-.21,.04)
    frames(1)
    expect(f.payingOut).toBe(true)
    expect(f.getLineTension()).toBeCloseTo(pressure-.69*1.8/90,6)
    expect(f.progress).toBe(at)
    g.pointerTurn(.31,.05)
    g.setCranking(false)
    frames(8)
    expect(f.progress).toBe(at)
    expect(f.reelSpeed).toBe(0)
    expect(g.reelState).toBe('away')
  })
  it('switches wheel direction instantly even with multiple forward notches queued',()=>{
    const {g,f,frames}=pointerRig(60)
    for(let n=0;n<12;n++)g.wheelTurn(1.4)
    frames(3)
    const pressure=f.getLineTension(),at=f.progress
    g.wheelTurn(-.06)
    frames(1)
    expect(g.reelState).toBe('release')
    expect(f.getLineTension()).toBeCloseTo(pressure-.69*1.8/60,6)
    expect(f.progress).toBe(at)
    frames(22)
    expect(f.getLineTension()).toBe(0)
    expect(f.progress).toBe(at)
  })
})
