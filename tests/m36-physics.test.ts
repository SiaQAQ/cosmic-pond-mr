import {describe,expect,it} from 'vitest'
import {Mesh,Vector3} from 'three'
import {HeldTools,ROD_LENGTH,ROD_PITCH} from '../src/assets/Handheld'
import {CastMotion} from '../src/core/CastMotion'
import {HookPendulum} from '../src/gameplay/HookPendulum'
import {CatchBody} from '../src/gameplay/CatchBody'
import {Slingshot,castSight,swingSight} from '../src/gameplay/Slingshot'
import {FISH_CATALOG_SUMMARY} from '../src/types/contracts'
import type {Point} from '../src/types/contracts-m35'

const pond:Point=[0,0,-1.62]
function stroke(hz:number,speed:number,angle=0,wrist=.018){
  const c=new CastMotion(),hand=new Vector3(0,1.1,0)
  const ray=new Vector3(0,wrist,-1).normalize()
  const step=new Vector3(Math.sin(angle),0,-Math.cos(angle)).multiplyScalar(speed/hz)
  c.begin(hand,ray)
  for(let i=0;i<hz/3;i++)c.sample(hand,ray,1/hz)
  let fire=false
  for(let i=0;i<Math.ceil(.105*hz)&&!fire;i++)fire=c.sample(hand.add(step),ray,1/hz)
  const target:Point=[0,0,0],at:Point=[0,0,0]
  swingSight(target,pond,1,hand,c.heading,c.power)
  const shot=new Slingshot()
  const start:Point=[0,1,-.60]
  shot.solve(start,target,pond,1,c.power,undefined,true)
  shot.sample(at,.5)
  return {c,fire,shot,at}
}
describe('M3.6 rod model, ballistic heading and measured power',()=>{
  it('uses the visual centre of the last eyelet and a calibrated horizontal grip',()=>{
    const t=new HeldTools()
    t.right.position.set(.13,1.1,-.34)
    t.right.rotation.set(-ROD_PITCH,.175,0,'YXZ')
    t.update(1)
    const from=t.right.position
    const to=new Vector3(0,0,-ROD_LENGTH).applyAxisAngle(new Vector3(0,1,0),.175).add(from)
    expect(to.distanceTo(t.tip)).toBeLessThan(1e-6)
    const attr=(t.rod.root.children[0] as Mesh).geometry.getAttribute('position')
    let count=0,x=0
    for(let i=0;i<attr.count;i++)if(attr.getZ(i)<-.465){
      expect(Math.abs(attr.getX(i))).toBeLessThan(.017)
      x+=attr.getX(i)
      count++
    }
    expect(count).toBeGreaterThan(16)
    expect(Math.abs(x/count)).toBeLessThan(.003)
    for(const flex of [-.11,0,.13,.21]){
      t.flex.set(.009,flex)
      t.resolveRod()
      expect(new Vector3(.009,.612-flex,-.477).applyMatrix4(t.rodPose).distanceTo(t.tip)).toBeLessThan(1e-7)
    }
  })
  it.each([45,60,72,90,120,144])('uses actual arm azimuth, ignores tiny wrist pitch and maps speed monotonically at %i Hz',hz=>{
    const l=stroke(hz,1.5,-.32),m=stroke(hz,1.5),r=stroke(hz,1.5,.32)
    expect(l.shot.end[0]).toBeLessThan(-.3)
    expect(m.shot.end[0]).toBeCloseTo(0)
    expect(r.shot.end[0]).toBeGreaterThan(.3)
    expect(l.shot.end[0]).toBeCloseTo(-r.shot.end[0],5)
    expect(stroke(hz,1.5,0,-.013).shot.end).toEqual(m.shot.end)
    const light=stroke(hz,.68),heavy=stroke(hz,2.38)
    expect(light.c.ready).toBe(true)
    expect(light.fire).toBe(false)
    expect(heavy.fire).toBe(true)
    expect(m.fire).toBe(true)
    expect(light.shot.end[2]).toBeGreaterThan(pond[2]+.42)
    expect(Math.abs(m.shot.end[2]-pond[2])).toBeLessThan(.10)
    expect(heavy.shot.end[2]).toBeLessThan(pond[2]-.46)
    expect(light.at[1]).toBeLessThan(m.at[1])
    expect(m.at[1]).toBeLessThan(heavy.at[1])
    for(const s of [l,m,r,heavy,light])expect(s.shot.rim).toBe(false)
    expect(stroke(hz,3.8).shot.rim).toBe(true)
  })
  it('picks up a wrist flick through guide velocity even with a stationary grip',()=>{
    const c=new CastMotion(),grip=new Vector3(.22,1.15,.12),dir=new Vector3()
    const pose=(a:number)=>dir.set(0,Math.sin(a),-Math.cos(a))
    c.begin(grip,pose(1.02))
    let fire=false
    for(let i=1;i<=9&&!fire;i++)fire=c.sample(grip,pose(1.02-.10*i),1/90)
    expect(fire).toBe(true)
    expect(c.heading.z).toBeCloseTo(-1)
    expect(c.peak).toBeGreaterThan(1)
  })
  it('rejects reverse sweeps, tracking jumps, stale speed and small shakes',()=>{
    const c=new CastMotion(),ray=new Vector3(0,0,-1),hand=new Vector3()
    c.begin(hand,ray)
    for(let i=0;i<30;i++)expect(c.sample(hand.set(0,0,i*.022),ray,1/90)).toBe(false)
    expect(c.ready).toBe(false)
    expect(c.sample(hand.set(0,0,-1),ray,1/90)).toBe(false)
    for(let i=0;i<90;i++)expect(c.sample(hand.set(.005*Math.sin(i),0,-1),ray,1/90)).toBe(false)
    expect(c.ready).toBe(false)
    for(let i=0;i<9;i++)c.sample(hand.set(0,0,-1-i*.007),ray,1/90)
    expect(c.ready).toBe(true)
    for(let i=0;i<23;i++)c.sample(hand,ray,1/90)
    expect(c.ready).toBe(false)
  })
  it('keeps a neutral sight continuous on both sides of the horizon',()=>{
    const sight:Point=[0,0,0],hand=new Vector3(0,1.13,.14)
    for(const y of [-.02,-.0011,-.0009,0,.025]){
      castSight(sight,pond,1,hand,new Vector3(0,y,-1).normalize(),false,.5)
      expect(pond[2]-sight[2]).toBeCloseTo(.49,5)
    }
  })
})

describe('M3.6 constrained catch',()=>{
  it.each([30,60,72,90,120])('swings past a moving guide, damps and respects the floor at %i Hz',hz=>{
    const swing=new HookPendulum(),guide=new Vector3(.4,1.3,0)
    swing.reset(guide,.19)
    let lag=0,overshoot=0
    for(let i=0;i<4*hz;i++){
      guide.x=.4-Math.min(.39,i/hz*1.35)
      swing.step(guide,.19,1/hz)
      lag=Math.max(lag,swing.hook.x-guide.x)
      overshoot=Math.max(overshoot,guide.x-swing.hook.x)
      expect(swing.hook.distanceTo(guide)).toBeCloseTo(.28,6)
    }
    expect(lag).toBeGreaterThan(.125)
    expect(overshoot).toBeGreaterThan(.063)
    expect(Math.abs(swing.hook.x-guide.x)).toBeLessThan(.009)
    for(let i=0;i<hz;i++){
      guide.y=Math.max(.08,1.3-i/hz*1.5)
      swing.step(guide,.19,1/hz)
      expect(swing.hook.y).toBeGreaterThanOrEqual(.19-1e-8)
      expect(swing.hook.distanceTo(guide)).toBeCloseTo(.28,6)
    }
    guide.set(4,1.5,-4)
    swing.step(guide,.19,1/hz)
    expect(swing.velocity.length()).toBe(0)
  })
  it('keeps the bone and revived fish on the very same moving line after reload',()=>{
    const b=new CatchBody(),eye=new Vector3(0,1.62,0),tip=new Vector3(.3,1.15,-.6)
    const bone=FISH_CATALOG_SUMMARY.find(f=>f.id==='rewind_coelacanth')!
    b.recover(bone,new Vector3(),1,eye,tip,true,1,'none',true)
    let events=0
    for(let i=0;i<130;i++){
      tip.x-=.004
      b.followTip(eye,tip)
      b.update(1/90)
      if(b.revive(1/90,i>=36))events++
      expect(b.hookPoint(new Vector3()).distanceTo(tip)).toBeCloseTo(.28,6)
      expect(b.canGrab).toBe(!b.fossil)
    }
    expect(events).toBe(1)
    expect(b.mesh.geometry.name).toBe(bone.id)
    expect(b.position.x).toBeLessThan(-.12)
  })
})
