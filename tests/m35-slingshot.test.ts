import {describe,expect,it} from 'vitest'
import {Vector3} from 'three'
import {HOME,OPEN_WATER} from '../src/gameplay/Angling'
import {FishingLoopEngine} from '../src/gameplay/FishingLoopEngine'
import {AirPocket} from '../src/gameplay/PondGimmicks'
import {Slingshot,castSight,drawPower,WATER_DEPTH} from '../src/gameplay/Slingshot'
import type {Point} from '../src/types/contracts-m35'

const pond:Point=[0,0,0],tip:Point=[0,1.04,1.23]
describe('M3.5 free slingshot',()=>{
  it('holds a physical draw indefinitely and caps desktop power without cycling',()=>{
    for(const seconds of [.34,1.44,2.48,3.2,45,300]){
      expect(drawPower(seconds,0,true)).toBe(.5)
      expect(drawPower(seconds,.14,true)).toBeGreaterThan(.75)
      expect(drawPower(seconds,.31,true)).toBe(1)
      if(seconds>1.4)expect(drawPower(seconds,0)).toBe(1)
    }
    for(let i=0;i<500;i++)expect(drawPower(i/72,0)).toBeLessThanOrEqual(drawPower((i+1)/72,0))
  })
  it('changes the actual landing from near shore through centre to far shore at fixed aim',()=>{
    const f=new FishingLoopEngine()
    for(const duration of [.16,.65,1.1]){
      expect(f.chargeCast()).toBe(true)
      f.update(duration,OPEN_WATER)
      const power=f.charge
      f.castLine(tip,pond,HOME)
      expect(f.castPower).toBeCloseTo(power)
      expect(f.flight.rim).toBe(false)
      if(duration===.16)expect(f.target[2]).toBeGreaterThan(.78)
      if(duration===.65)expect(Math.abs(f.target[2])).toBeLessThan(.025)
      if(duration===1.1)expect(f.target[2]).toBeLessThan(-.68)
      f.cancel()
    }
  })
  it('respects direction without snapping to a ring, and supports a horizontal ray',()=>{
    const a:Point=[0,0,0],o=new Vector3(0,1,1.5)
    castSight(a,pond,1,o,new Vector3(-.2,-1,-1.5).normalize(),false,.5)
    expect(a[0]).toBeCloseTo(-.2)
    castSight(a,pond,1,o,new Vector3(.21,-1,-1.5).normalize(),false,.5)
    expect(a[0]).toBeCloseTo(.21)
    castSight(a,pond,1,o,new Vector3(0,0,-1),false,.5)
    expect(a.every(Number.isFinite)).toBe(true)
    expect(a[2]).toBeCloseTo(-.49)
  })
  it.each([30,72,90,120])('uses the preview in flight and has exactly one damped lip return at %i Hz',hz=>{
    const f=new FishingLoopEngine(),preview=new Slingshot(),sample:Point=[0,0,0]
    const destination:Point=[.42,0,-.61]
    preview.solve(tip,destination,pond,1,.95)
    expect(preview.rim).toBe(true)
    expect(preview.raw[2]).toBeLessThan(-1.4)
    preview.sample(sample,preview.rimAt)
    expect(Math.hypot(sample[0],sample[2])).toBeCloseTo(.967)
    expect(sample[1]).toBeGreaterThan(0)
    f.castLine(tip,destination,HOME,.95)
    let bumps=0,rose=false
    for(let i=0;i<2*hz&&f.getPhase()==='bobber_flying';i++){
      const before=f.bumpedRim
      f.update(1/hz,OPEN_WATER)
      if(!before && f.bumpedRim)bumps++
      if(f.bumpedRim && f.bobber[1]>.075)rose=true
      preview.sample(sample,Math.min(1,(i+1)/hz/preview.duration))
      for(let j=0;j<3;j++)expect(f.bobber[j]).toBeCloseTo(sample[j]!,6)
    }
    expect(bumps).toBe(1)
    expect(rose).toBe(true)
    expect(f.getPhase()).toBe('waiting_bite')
    expect(Math.hypot(f.bobber[0],f.bobber[2])).toBeCloseTo(.809)
    expect(f.bobber[1]).toBeCloseTo(-WATER_DEPTH)
    expect(f.target).toEqual(preview.end)
  })
  it('hits the first sphere along the curve without teleporting or accepting a ray-only hit',()=>{
    const shot=new Slingshot(),p:Point=[0,0,0],first=new AirPocket(),second=new AirPocket()
    const sight:Point=[-.32,1.24,0]
    const pockets=[second,first]
    shot.solve(tip,sight,pond,1,.5,pockets)
    // An air shot may itself miss the lip. Sample the same free parabola.
    shot.sample(p,.32*shot.rimAt)
    first.center.fromArray(p)
    first.radius=.115
    shot.sample(p,.53*shot.rimAt)
    second.center.fromArray(p)
    second.radius=.118
    shot.solve(tip,sight,pond,1,.5,pockets)
    expect(shot.orb).toBe(1)
    expect(first.center.distanceTo(new Vector3(...shot.end))).toBeCloseTo(first.radius+.022,4)
    first.center.set(.63,1.3,0)
    second.center.set(...sight)
    shot.solve(tip,sight,pond,1,.5,pockets)
    expect(shot.orb).toBe(0)
    shot.solve(tip,sight,pond,1,.09,pockets)
    expect(shot.orb).toBe(-1)
    expect(shot.end[1]).toBeCloseTo(-WATER_DEPTH)
  })
})
