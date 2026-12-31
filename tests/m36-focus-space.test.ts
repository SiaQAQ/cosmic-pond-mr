import {describe,expect,it} from 'vitest'
import {Mesh,PerspectiveCamera,ShaderMaterial,Vector3} from 'three'
import {FishingSession} from '../src/gameplay/FishingSession'
import {Drawing} from '../src/spatial/Drawing'
import {HeldTools} from '../src/assets/Handheld'
import {LivingRoom} from '../src/sim/LivingRoom'
import {PANEL_SIZE} from '../src/interface/SpatialMart'
import {HOME} from '../src/gameplay/Angling'

const setup=()=>{
  const draw=new Drawing(()=>{})
  draw.pond.openOrMovePond([0,0,-1.3],1,HOME)
  draw.pond.update(1)
  const camera=new PerspectiveCamera()
  camera.position.set(0,1.58,.22)
  const game=new FishingSession(draw,new HeldTools(),camera)
  let t=0
  const tick=(n=1,dt=1/90)=>{
    for(let i=0;i<n;i++){
      draw.update(dt)
      game.update(dt,t+=dt)
    }
  }
  return {game,tick,camera,desk:draw.desk,draw,market:game.market}
}

describe('M3.6 shared close-range panel',()=>{
  it.each(['market','dex'] as const)('keeps the entire %s surface clear while opening and at rest',tab=>{
    const {desk,market,camera}=setup()
    const v=new Vector3()
    let nearest=10,nearestEye=10,minBottom=10
    const layouts=new Set()
    for(const eye of [.86,1.16,1.58,1.92])for(const scale of [.82,1,1.30]){
      for(const depth of [.26,.54,.74,1.32])for(const pitch of [0,-.8,-1.56]){
        for(const yaw of [-.9,.45]){
          camera.position.set(.13,eye,.2)
          camera.rotation.set(pitch,yaw,.12,'YXZ')
          desk.place([.13-depth*Math.sin(yaw),.78,.2-depth*Math.cos(yaw)],scale*.28)
          desk.faceViewer(camera.position)
          market.open(tab)
          const mode=market.snapshot()!.placement
          layouts.add(mode)
          for(const dt of [0,.07,.15,1]){
            market.update(dt)
            const m=market.mesh
            expect(m.scale.x).toBeLessThanOrEqual(.60)
            m.updateMatrixWorld()
            // Test the corners, all four edges, centre and interior against
            // the finite solid, using the final, fully opened tank scale.
            for(let i=0;i<=12;i++)for(let j=0;j<=12;j++){
              v.set(i/12-.5,j/12-.5,0).applyMatrix4(m.matrixWorld)
              nearestEye=Math.min(nearestEye,camera.position.distanceTo(v))
              const side=Math.max(0,Math.hypot(v.x-desk.position.x,v.z-desk.position.z)-.28*scale)
              const above=v.y-desk.position.y-.36*scale
              if(mode==='above')minBottom=Math.min(minBottom,above)
              nearest=Math.min(nearest,Math.hypot(side,Math.max(0,above,desk.position.y-v.y)))
            }
          }
          expect(market.mesh.scale.x).toBe(PANEL_SIZE)
          market.close()
        }
      }
    }
    expect(layouts).toEqual(new Set(['near','above','far']))
    expect(nearest).toBeGreaterThanOrEqual(.06)
    expect(nearestEye).toBeGreaterThanOrEqual(.48)
    expect(minBottom).toBeGreaterThanOrEqual(.08)
  })
  it('avoids the tank if moved after opening and keeps tap coordinates aligned',()=>{
    const {game,market,camera,desk}=setup()
    game.recenter(true)
    game.showDesk()
    market.open('dex')
    market.update(.4)
    expect(market.snapshot()?.placement).toBe('above')
    const p=market.mesh.position.clone()
    camera.rotation.set(-1.3,.24,0)
    market.update(.1)
    expect(market.mesh.position).toEqual(p)
    desk.position.y=1.27
    market.update(.05)
    expect(market.snapshot()!.clearance).toBeGreaterThanOrEqual(.06)
    camera.position.copy(market.mesh.position)
    market.update(.04)
    expect(market.mesh.position.distanceTo(camera.position)).toBeGreaterThanOrEqual(.48)
    const b=market.snapshot()!.buttons.find(btn=>btn.key==='dex-3')!
    const point=new Vector3((b.x-256)/512,(256-b.y)/512,0)
    market.mesh.localToWorld(point)
    expect(market.finger(point,true)).toBe(true)
    expect(market.snapshot()?.selected).toBe('dex-3')
    market.tap(point,'right')
    expect(market.snapshot()?.page).toBe(3)
  })
})

describe('M3.6 focus',()=>{
  it('binds only scenery and aquarium to the same dimmer with a single MR quad',()=>{
    const {draw,desk,game}=setup()
    const focus=draw.focus,room=new LivingRoom(focus.uniforms)
    let meshes=0
    for(const root of [desk,room])root.traverse(o=>{
      if(o instanceof Mesh && o.material instanceof ShaderMaterial){
        meshes++
        expect(o.material.uniforms.uFocusDim).toBe(focus.uniforms.uFocusDim)
      }
    })
    expect(meshes).toBe(5)
    for(const root of [game.rig,game.tools.right,game.tools.left,draw.pond,game.body.mesh]){
      root.traverse(o=>{
        if(o instanceof Mesh && o.material instanceof ShaderMaterial)expect(o.material.uniforms.uFocusDim).toBeUndefined()
      })
    }
    expect(focus.curtain.geometry.index!.count).toBe(6)
    expect(focus.curtain.material.transparent).toBe(true)
    expect(focus.curtain.material.depthWrite).toBe(false)
    expect(focus.curtain.material.stencilWriteMask).toBe(0)
    expect(focus.curtain.material.uniforms.uFocusDim).toBe(focus.uniforms.uFocusDim)
  })
  it.each([true,false])('eases through flight, bite, struggle, automatic splash and return (MR %s)',mr=>{
    const {game,draw,tick}=setup()
    game.recenter(true,mr)
    game.charge()
    tick(48)
    expect(game.focusDim).toBe(0)
    game.cast()
    tick(7,.025)
    expect(game.focusDim).toBeCloseTo(.5)
    expect(draw.focus.curtain.visible).toBe(mr)
    expect(draw.focus.uniforms.uPondCenter.value).toEqual(draw.pond.position)
    expect(draw.focus.uniforms.uPondRadius.value).toBeCloseTo(1)
    tick(7,.025)
    expect(game.focusDim).toBeCloseTo(1)
    for(let i=0;i<320 && game.engine.getPhase()!=='bite_window';i++)tick()
    expect(game.hook()).toBe(true)
    game.motorHeld=true
    for(let i=0;i<1200 && game.engine.attached;i++){
      expect(game.focusDim).toBeCloseTo(1)
      tick()
    }
    expect(game.body.phase).toBe('leaping')
    tick(17)
    expect(game.focusDim).toBeCloseTo(.5)
    tick(18)
    expect(game.focusDim).toBeCloseTo(0)
    expect(draw.focus.curtain.visible).toBe(false)
  })
  it('immediately targets daylight after cancellation, store open, or line break',()=>{
    const {game,tick,draw}=setup()
    game.recenter(true)
    game.charge();game.cast();tick(40)
    game.recast();game.openXrMarket('market')
    tick(18)
    expect(game.focusDim).toBeCloseTo(.5)
    tick(18)
    expect(game.focusDim).toBeCloseTo(0)
    game.closeXrMarket()
    game.charge();game.cast()
    for(let i=0;i<320 && game.engine.getPhase()!=='bite_window';i++)tick()
    expect(game.hook()).toBe(true)
    for(let i=0;i<1000&&game.engine.attached;i++){
      game.manualDelta=.21
      tick()
    }
    expect(game.engine.getPhase()).toBe('line_snapped')
    tick(38)
    expect(game.focusDim).toBe(0)
    expect(draw.focus.curtain.visible).toBe(false)
  })
})
