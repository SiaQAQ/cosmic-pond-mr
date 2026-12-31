import { AlwaysStencilFunc, EqualStencilFunc, Mesh, PerspectiveCamera, Vector3 } from 'three'
import { describe,expect,it } from 'vitest'
import { HeldTools } from '../src/assets/Handheld'
import { HOME, HOME_FISH, OPEN_WATER } from '../src/gameplay/Angling'
import { CatchBody } from '../src/gameplay/CatchBody'
import { FishingSession } from '../src/gameplay/FishingSession'
import { FishingLoopEngine } from '../src/gameplay/FishingLoopEngine'
import { Drawing } from '../src/spatial/Drawing'
import { DrawGuide } from '../src/spatial/DrawGuide'
import { FloorDeskCircleRecognizer, STROKE_CAPACITY } from '../src/spatial/FloorDeskCircleRecognizer'
import type { CaughtFishInstance } from '../src/types/contracts'

const record=(i:number):CaughtFishInstance=>({
  instanceId:'tank-test-'+i,speciesId:HOME_FISH[i%5]!.id,weightKg:.73,
  crown:'none',quirk:'none',caughtInPond:HOME,
})
function play(){
  const draw=new Drawing(()=>{})
  const camera=new PerspectiveCamera()
  camera.position.set(0,1.58,1.86)
  camera.rotation.x=-.8
  draw.pond.openOrMovePond([0,.07,0],.93,HOME)
  const g=new FishingSession(draw,new HeldTools(),camera)
  let time=0
  const frames=(n:number)=>{
    for(let i=0;i<n;i++){
      draw.update(1/72)
      g.update(1/72,time+=1/72)
    }
  }
  frames(45)
  return {draw,g,frames}
}
describe('moving catches and safe transfers',()=>{
  it.each([-.17,0,.135])('releases the stencil exactly at the local opening height on floor %f',floor=>{
    const f=new FishingLoopEngine(()=>.03)
    f.setPond(0,floor,-1,.89)
    f.castLine([.24,1.32,-.4],[.3,floor,-1.2],HOME)
    for(let i=0;i<148;i++) f.update(1/72,OPEN_WATER)
    expect(f.trySetHook(.51)).toBe(true)
    const b=new CatchBody()
    b.hook(f)
    expect(b.mesh.material.stencilFunc).toBe(EqualStencilFunc)
    expect(b.mesh.material.stencilWriteMask).toBe(0)
    b.launch(f,new Vector3(0,1.5,.4),new Vector3(.2,1.4,-.23))
    const cut=floor-.05
    let previous=b.position.y
    expect(previous).toBeLessThan(cut)
    for(let i=0;i<480;i++){
      b.update(1/240)
      if(b.position.y<=cut) {
        expect(b.canGrab).toBe(false)
        expect(b.mesh.material.stencilWrite).toBe(true)
      }else if(previous<=cut){
        expect(b.mesh.material.stencilWrite).toBe(false)
        expect(b.mesh.material.stencilFunc).toBe(AlwaysStencilFunc)
        expect(b.mesh.renderOrder).toBe(3)
      }
      previous=b.position.y
    }
    expect(b.phase).toBe('dangling')
    expect(b.onLine).toBe(true)
    expect(b.canGrab).toBe(true)
    expect(b.position.y).toBeGreaterThan(floor+.3)
    expect(b.mesh.material.stencilWrite).toBe(false)
  })

  it('lets a loose fish settle outside the rim without a horizontal jump',()=>{
    const b=new CatchBody()
    b.recover(HOME_FISH[0]!,new Vector3(),1,new Vector3(0,1.6,1.8),new Vector3(.2,1.5,.9))
    b.grab()
    b.position.set(0,1,0)
    b.toss(new Vector3())
    const last=b.position.clone()
    let maxStep=0
    for(let i=0;i<90;i++){
      b.update(1/72)
      maxStep=Math.max(maxStep,last.distanceTo(b.position))
      last.copy(b.position)
    }
    expect(maxStep).toBeLessThan(.145)
    expect(b.phase).toBe('bouncing')
    expect(b.position.x).toBeLessThan(-1.1)
  })
  it('registers physical release into the tank and sells via the BoopBot computer store instead of throwing at BoopBot',async()=>{
    const {g,draw,frames}=play()
    const value=record(0)
    g.workshop.register(value)
    g.recenter(false)
    g.showDesk()
    frames(36)
    expect(g.body.phase).toBe('dangling')
    expect(g.grab()).toBe(true)
    g.body.position.copy(g.tankPoint)
    g.body.position.y+=.36
    g.body.velocity.set(0,-.8,0)
    g.release()
    frames(65)
    await Promise.resolve()
    expect(draw.desk.count).toBe(1)
    expect(g.workshop.tank[0]).toBe(value)
    expect(g.take(0)).toBe(true)
    g.body.position.copy(g.botPoint)
    g.body.velocity.setScalar(0)
    const payout=g.workshop.unitPrice(value)
    g.release()
    frames(65)
    await Promise.resolve()
    // Throwing a fish at the computer no longer auto-sells it; sell via computer shop UI instead.
    expect(g.workshop.state.starCoins).toBe(0)
    expect(g.workshop.pending).toBeNull()
    expect(g.workshop.basket).toEqual([value])
    expect(g.sale(value.instanceId).coins).toBe(payout)
    expect(g.sale(value.instanceId).coins).toBe(0)
    await Promise.resolve()
    expect(g.workshop.state.starCoins).toBe(payout)
    expect(g.workshop.pending).toBe(null)
    expect(g.workshop.tank).toHaveLength(0)
    expect(g.workshop.state.dexCatchCounts[value.speciesId]).toBe(1)
  })

  it('updates eight poses in a single packed mesh without reallocating its buffer or changing the stencil',()=>{
    const {g,draw,frames}=play()
    const d=draw.desk
    const fish=Array.from({length:8},(_,i)=>record(i))
    const positions=d.school.geometry.getAttribute('position').array
    d.fill(fish)
    g.showDesk()
    frames(45)
    const old=d.fishPositions.map(p=>p.clone())
    frames(188)
    for(let i=0;i<d.count;i++){
      const p=d.fishPositions[i]!
      expect(p.distanceTo(old[i]!)).toBeGreaterThan(.05)
      expect(p.distanceTo(g.tankPoint)).toBeLessThan(.17*d.scale.x)
    }
    expect(d.school.geometry.drawRange.count/3).toBeLessThanOrEqual(8*550)
    d.fill(fish.slice(1))
    expect(d.school.geometry.getAttribute('position').array).toBe(positions)
    d.traverse(obj=>{if(obj instanceof Mesh) expect(obj.material.stencilWrite).toBe(false)})
  })
})

it('preserves both ends of a 512-point stroke while bounding the stereo strip cost',()=>{
  const stroke=new FloorDeskCircleRecognizer()
  stroke.beginStroke([1,0,0],'floor_pond')
  for(let i=1;i<STROKE_CAPACITY;i++){
    const a=2*Math.PI*i/STROKE_CAPACITY
    stroke.appendPoint([Math.cos(a),0,Math.sin(a)])
  }
  const guide=new DrawGuide(),end=(STROKE_CAPACITY-1)*3
  const target=[stroke.points[end]!,0,stroke.points[end+2]!] as const
  guide.update(new Vector3(.3,1.1,1.5),target,stroke)
  expect(stroke.count).toBe(STROKE_CAPACITY)
  const g=(guide.children[0] as Mesh).geometry
  const pos=g.getAttribute('position'),n=g.drawRange.count
  expect(n).toBeLessThanOrEqual(pos.count)
  const first=n-192*6
  expect((pos.getX(first)+pos.getX(first+4))/2).toBeCloseTo(1)
  expect((pos.getX(n-5)+pos.getX(n-4))/2).toBeCloseTo(target[0])
  expect((pos.getZ(n-5)+pos.getZ(n-4))/2).toBeCloseTo(target[2])
  expect(stroke.finishStroke(false).accepted).toBe(true)
})
