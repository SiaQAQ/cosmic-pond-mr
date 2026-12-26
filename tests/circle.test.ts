import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { FloorDeskCircleRecognizer, surfaceAt } from '../src/spatial/FloorDeskCircleRecognizer'
import { insidePolygon, PlaneAim } from '../src/spatial/PlaneAim'

function stroke(r: number, y=0, arc=2*Math.PI, samples=108, wobble=0) {
  const recognizer = new FloorDeskCircleRecognizer()
  recognizer.beginStroke([1+r,y,-2],surfaceAt(y))
  for (let i=1;i<=samples;i++) {
    const a=i/samples*arc
    const radius=r+Math.sin(7*a)*wobble
    recognizer.appendPoint([1+radius*Math.cos(a),y+.09,-2+radius*Math.sin(a)])
  }
  return recognizer.finishStroke(y!==0)
}
describe('floor and desk gestures', () => {
  it.each([[.22,.48],[.35,.48],[.72,.72],[1.35,1.35],[2,1.35]])('fits radius %s into %s', (r,want) => {
    const s=stroke(r)
    expect(s.accepted).toBe(true)
    expect(s.center[0]).toBeCloseTo(1)
    expect(s.center[2]).toBeCloseTo(-2)
    expect(s.radius).toBeCloseTo(want)
    expect(s.snappedToXRPlane).toBe(false)
  })
  it('accepts a gap of half a diameter, rejects larger gaps', () => {
    expect(stroke(.64,0,Math.PI*5/3).accepted).toBe(true)
    expect(stroke(.64,0,Math.PI*1.6).reason).toBe('not_closed')
    expect(stroke(.219).reason).toBe('too_small')
  })
  it('preserves long noisy strokes within the bounded buffer', () => {
    const s=stroke(.85,.08,Math.PI*1.93,2400,.04)
    expect(s.accepted).toBe(true)
    expect(s.radius).toBeCloseTo(.85,1)
    expect(s.center[1]).toBe(.08)
  })
  it('ignores a tap, invalid samples and collinear swipes', () => {
    const r=new FloorDeskCircleRecognizer()
    r.beginStroke([0,0,0],'floor_pond')
    r.appendPoint([NaN,0,0])
    expect(r.finishStroke(false).reason).toBe('too_small')
    r.appendPoint([3,0,0])
    r.appendPoint([0,0,0])
    expect(r.finishStroke(false).accepted).toBe(false)
  })
  it('locks the initial height and separates surfaces at the stated limits', () => {
    for (const y of [.45,.78,1.3]) {
      const result = stroke(.3,y)
      expect(result.surface).toBe('desk_aquarium')
      expect(result.center[1]).toBe(y)
      expect(result.radius).toBeCloseTo(.3)
    }
    expect(surfaceAt(.449)).toBe('floor_pond')
    expect(surfaceAt(1.301)).toBe('floor_pond')
  })
  it('uses the virtual planes without scanning', () => {
    const aim=new PlaneAim(), o=new Vector3(1,1,-1), d=new Vector3(0,-1,-1).normalize()
    expect(aim.resolve(o,d,false)).toBe(true)
    expect(aim.point).toEqual([1,0,-2])
    aim.resolve(o,d,true)
    expect(aim.point[1]).toBe(.78)
    expect(aim.project(o,new Vector3(1,0,0),0)).toBe(false)
  })
  it('snaps only within a horizontal polygon, else falls back to local-floor', () => {
    const polygon=[{x:-1,z:-1},{x:1,z:-1},{x:1,z:1},{x:-1,z:1}]
    expect(insidePolygon(1.01,0,polygon)).toBe(false)
    const aim=new PlaneAim(), o=new Vector3(0,1,0), d=new Vector3(0,-1,0)
    const plane={orientation:'horizontal',polygon}
    let y=.15
    const frame={detectedPlanes:new Set([plane]),getPose:()=>({transform:{
      position:{y},inverse:{matrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,-y,0,1]}}})} as unknown as XRFrame
    aim.resolve(o,d,false,frame,{} as XRReferenceSpace)
    expect(aim.snapped).toBe(true)
    expect(aim.point[1]).toBe(.15)
    y=.23
    aim.resolve(o,d,false,frame,{} as XRReferenceSpace)
    expect(aim.snapped).toBe(false)
    expect(aim.point[1]).toBe(0)
    y=.85
    aim.resolve(o,d,false,frame,{} as XRReferenceSpace)
    expect(aim.point[1]).toBe(.85)
    o.x=2
    aim.resolve(o,d,false,frame,{} as XRReferenceSpace)
    expect(aim.point[1]).toBe(0)
  })
})
