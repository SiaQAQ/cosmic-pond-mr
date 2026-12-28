import { SAVE_KEY,freshSave } from '../src/core/SaveStorage'
import { POND_WORLD_IDS } from '../src/types/contracts'
import { STAR_PASS_IDS } from '../src/types/contracts-shop'
import { HOME } from '../src/gameplay/Angling'
import { RAMEN,MOON,SUN } from '../src/gameplay/Voyage'
import { Group, PerspectiveCamera, Vector3, type WebGLRenderer } from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HeldTools } from '../src/assets/Handheld'
import { WebXRSessionManager } from '../src/core/WebXRSessionManager'
import { Drawing } from '../src/spatial/Drawing'
import { FishingSession } from '../src/gameplay/FishingSession'
import { SpatialUI } from '../src/interface/SpatialUI'
import { REEL_ATTACH_DISTANCE } from '../src/gameplay/FishingLoopEngine'

afterEach(()=>vi.unstubAllGlobals())

/** Use Three controller events, not direct calls to the game. The two
 * synthetic poses have different ray and grip origins, as on a controller. */
function rig(){
  vi.stubGlobal('navigator',{})
  const controller=()=>({ray:new Group(),grip:new Group(),axes:[0,0,0,0],
    buttons:Array.from({length:6},()=>({pressed:false})),pulse:vi.fn(async()=>true)})
  const left=controller(),right=controller()
  const hands=[right,left]
  const xr={
    getController:(i:number)=>hands[i]!.ray,getControllerGrip:(i:number)=>hands[i]!.grip,
    getReferenceSpace:()=>({}),setReferenceSpaceType:()=>{},addEventListener:()=>{},
  }
  const renderer={xr} as unknown as WebGLRenderer
  const camera=new PerspectiveCamera()
  camera.position.set(0,1.58,.4)
  const draw=new Drawing(vi.fn()),tools=new HeldTools(),g=new FishingSession(draw,tools,camera)
  const hud=new SpatialUI(g)
  g.onChange=()=>hud.refresh()
  g.recenter(true)
  const manager=new WebXRSessionManager(renderer,tools,draw,{} as HTMLButtonElement,vi.fn(),vi.fn(),g)
  function send(hand:typeof left,type:string){
    const data={handedness:hand===left?'left':'right',gripSpace:{},gamepad:{
      axes:hand.axes,buttons:hand.buttons,hapticActuators:[{pulse:hand.pulse}],
    }}
    hand.ray.dispatchEvent({type,data} as never)
  }
  const aim=(hand:typeof left,point:Vector3)=>{
    hand.ray.quaternion.setFromUnitVectors(new Vector3(0,0,-1),point.clone().sub(hand.ray.position).normalize())
  }
  for(const hand of hands){
    send(hand,'connected')
    hand.grip.position.set(hand===left?-.27:.25,1.12,.11)
    hand.ray.position.copy(hand.grip.position).addScalar(.02)
    aim(hand,new Vector3(0,0,-1))
  }
  let now=0
  const step=(frames=1,dt=1/72)=>{
    for(let i=0;i<frames;i++){
      now+=dt
      manager.update({} as XRFrame,dt)
      draw.update(dt)
      g.update(dt,now)
      hud.update(dt)
    }
  }
  const circle=(y:number,r:number)=>{
    send(left,'selectstart')
    for(let i=0;i<=72;i++){
      const a=i/72*Math.PI*2
      aim(left,new Vector3(Math.cos(a)*r,y,-1+Math.sin(a)*r))
      step()
    }
    send(left,'selectend')
    step(40)
  }
  const bite=()=>{
    send(right,'selectstart')
    step(49)
    expect(g.engine.getPhase()).toBe('charging_cast')
    send(right,'selectend')
    step(146)
    expect(g.engine.getPhase()).toBe('bite_window')
  }
  const hook=()=>{
    bite()
    right.grip.position.y+=.009
    step()
    expect(g.engine.getPhase()).toBe('reeling_fight')
  }
  // Resolve the few milliseconds between the start of the leap and the
  // fish crossing the stencil, without moving the fish or editing game state.
  const finishReeling=()=>{
    hook()
    right.buttons[4]!.pressed=true
    for(let i=0;i<520 && g.engine.progress<.97;i++) step()
    for(let i=0;i<160 && g.body.phase==='hooked';i++) step(1,1/360)
    right.buttons[4]!.pressed=false
    expect(g.body.phase).toBe('lift_wait')
    expect(g.body.onLine).toBe(true)
  }
  const beforeSurface=()=>{
    finishReeling()
    right.grip.position.y+=.0012
    step(1,1/360)
    expect(g.body.phase).toBe('leaping')
    expect(g.body.mesh.material.stencilWrite).toBe(true)
  }
  step()
  circle(0,.82)
  return {g,hud,left,right,send,step,circle,aim,bite,hook,beforeSurface,finishReeling}
}

describe('M2 controller bridge at 72 synthetic poses/s',()=>{
  it.each(['up','toward','assist'])('lifts on %s and stays attached until the left hand is within 24 cm',async mode=>{
    const {g,left,right,send,step,finishReeling}=rig()
    finishReeling()
    await Promise.resolve()
    const saved=g.workshop.pending!.instanceId
    step(32)
    expect(g.body.phase).toBe('lift_wait')
    right.grip.position.y+=.34/72
    step()
    expect(g.body.phase).toBe('lift_wait')
    if(mode==='assist'){
      right.buttons[4]!.pressed=true
      step(25)
      expect(g.body.phase).toBe('lift_wait')
    }else if(mode==='up') right.grip.position.y+=.351/72
    else {
      const toward=g.camera.position.clone().sub(right.grip.position)
      toward.y=0
      right.grip.position.addScaledVector(toward.normalize(),.351/72)
    }
    step()
    expect(g.body.phase).toBe('leaping')
    step(44)
    expect(g.body.phase).toBe('dangling')
    expect(g.tools.tip.y).toBeGreaterThan(g.body.position.y)
    left.grip.position.copy(g.body.position)
    left.grip.position.y-=.245
    step()
    send(left,'squeezestart')
    expect(g.body.phase).toBe('dangling')
    left.grip.position.copy(g.body.position)
    left.grip.position.y-=.235
    step()
    expect(g.body.phase).toBe('held')
    expect(g.workshop.pending?.instanceId).toBe(saved)
    expect(g.workshop.tank.length+g.workshop.basket.length).toBe(0)
    expect(g.engine.getLineTension()).toBe(0)
  })
  it('returns a held fish to the hook after loss of tracking and never sells it',async()=>{
    const {g,left,send,step,beforeSurface}=rig()
    beforeSurface()
    step(45)
    await Promise.resolve()
    const id=g.workshop.pending!.instanceId
    left.grip.position.copy(g.body.position)
    step()
    send(left,'squeezestart')
    step(18)
    expect(g.body.phase).toBe('held')
    left.ray.visible=false
    step(3)
    await Promise.resolve()
    expect(g.body.phase).toBe('dangling')
    send(left,'squeezeend')
    left.ray.visible=true
    step(30)
    expect(g.workshop.pending?.instanceId).toBe(id)
    expect(g.workshop.basket).toHaveLength(0)
    expect(g.workshop.state.starCoins).toBe(0)
  })
  it('opens by a direct computer poke only once until the hand moves away',async()=>{
    const {g,left,aim,step}=rig()
    g.showDesk()
    step(45)
    const screen=g.draw.desk.bot.screen(new Vector3())
    left.ray.position.copy(screen)
    left.ray.position.z+=.085
    aim(left,screen)
    step()
    await Promise.resolve()
    expect(g.xrMarketOpen).toBe(true)
    g.closeXrMarket()
    step(25)
    await Promise.resolve()
    expect(g.xrMarketOpen).toBe(false)
    left.ray.position.z+=.18
    step(3)
    left.ray.position.z-=.18
    step()
    await Promise.resolve()
    expect(g.xrMarketOpen).toBe(true)
  })

  it.each(['hold','squeezeend','disconnected'])('respects %s between the leap and the stencil release',async operation=>{
    const {g,left,send,step,beforeSurface}=rig()
    beforeSurface()
    await Promise.resolve()
    const id=g.workshop.pending!.instanceId
    send(left,'squeezestart')
    expect(g.body.phase).toBe('leaping')
    expect(g.body.mesh.material.stencilWrite).toBe(true)
    if(operation!=='hold') send(left,operation)
    step(16)
    expect(g.body.phase).toBe('leaping')
    expect(g.body.mesh.material.stencilWrite).toBe(false)
    expect(g.workshop.pending!.instanceId).toBe(id)
    expect(g.workshop.state.starCoins).toBe(0)
    step(30)
    expect(g.body.phase).toBe('dangling')
    left.grip.position.copy(g.body.position)
    step(3)
    expect(g.body.phase).toBe(operation==='hold'?'held':'dangling')
    if(operation==='hold') expect(left.pulse).toHaveBeenCalledWith(.21,39)
  })

  it.each(['grab','tank','sell'])('blocks premature %s while the fish is still on the hook',async choice=>{
    const {g,step,beforeSurface}=rig()
    beforeSurface()
    await Promise.resolve()
    const id=g.workshop.pending!.instanceId
    expect(choice==='grab'?g.grab():g.send(choice==='tank')).toBe(false)
    expect(g.sale(id).coins).toBe(0)
    expect(g.body.phase).toBe('leaping')
    expect(g.body.mesh.material.stencilWrite).toBe(true)
    step(62)
    await Promise.resolve()
    expect(g.body.phase).toBe('dangling')
    expect(g.workshop.pending?.instanceId).toBe(id)
    expect(g.workshop.tank).toHaveLength(0)
    expect(g.workshop.basket).toHaveLength(0)
    expect(g.workshop.state.starCoins).toBe(0)
  })

  it('distinguishes floor and desk, and uses the correct pose for casting and upward hooks',()=>{
    const {g,hud,left,right,send,step,circle,bite}=rig()
    expect(g.xr && hud.sign.visible).toBe(true)
    expect(g.draw.pond.getState()?.radius).toBeCloseTo(.82)
    send(left,'squeezestart')
    circle(.78,.28)
    send(left,'squeezeend')
    expect(g.draw.desk.position.y).toBeCloseTo(.78)
    expect(g.tools.right.position).toEqual(right.grip.position)
    bite()
    right.grip.position.y-=.03
    step()
    expect(g.engine.getPhase()).toBe('bite_window')
    right.grip.position.y+=.011
    step()
    expect(g.engine.getPhase()).toBe('reeling_fight')
    expect(right.pulse).toHaveBeenCalledWith(.7,75)
    expect(g.body.mesh.material.stencilWrite).toBe(true)
    send(right,'squeezestart')
    step()
    expect(g.engine.braced).toBe(true)
    send(right,'squeezeend')
    step()
    expect(g.engine.braced).toBe(false)
    right.buttons[5]!.pressed=true
    step()
    expect(g.engine.getPhase()).toBe('idle')
    expect(g.body.phase).toBe('hidden')
    expect(g.draw.pond.visible).toBe(true)
  })

  it('snaps the hand only within 25 cm and reads rotations around a tilted reel axle',()=>{
    const {g,left,send,step,hook}=rig()
    hook()
    const {tools,engine}=g
    step(40)
    left.grip.position.copy(tools.hub)
    left.grip.position.x+=REEL_ATTACH_DISTANCE+.01
    step()
    expect(tools.cranking).toBe(false)
    left.grip.position.copy(tools.hub)
    left.grip.position.x+=REEL_ATTACH_DISTANCE-.005
    step()
    expect(tools.cranking).toBe(true)
    expect(left.pulse).toHaveBeenCalledWith(.13,27)
    send(left,'selectstart')
    for(let i=0;i<98;i++){
      const angle=.07*i
      left.grip.position.set(-.128,.1+.065*Math.cos(angle),.015+.065*Math.sin(angle)).applyMatrix4(tools.rodPose)
      step()
    }
    expect(g.draw.drawing).toBe(false)
    expect(engine.progress).toBeGreaterThan(.25)
    expect(engine.getLineTension()).toBeLessThan(1)
    expect(tools.left.position.distanceTo(left.grip.position)).toBeLessThan(.0001)
    send(left,'selectend')
    left.grip.position.x=-.5
    step()
    expect(tools.cranking).toBe(false)
    expect(engine.reelSpeed).toBe(0)
  })

  it('accepts a stick and A, never auto-deposits on a held A, and releases a catch into the tank',async()=>{
    const {g,left,right,send,step,hook}=rig()
    hook()
    right.axes[3]=.85
    step(65)
    expect(g.engine.progress).toBeGreaterThan(.17)
    right.axes[3]=0
    right.buttons[4]!.pressed=true
    step(510)
    await Promise.resolve()
    expect(g.body.phase).toBe('dangling')
    expect(g.body.onLine).toBe(true)
    expect(g.tools.busy).toBe(true)
    expect(g.body.mesh.material.stencilWrite).toBe(false)
    const id=g.workshop.pending!.instanceId
    expect(g.workshop.tank).toHaveLength(0)
    right.buttons[4]!.pressed=false
    left.buttons[4]!.pressed=true
    step()
    left.buttons[4]!.pressed=false
    step(38)
    expect(g.draw.desk.visible).toBe(true)
    left.grip.position.copy(g.body.position)
    step()
    expect(g.nearFish).toBe(true)
    send(left,'squeezestart')
    step(4)
    expect(g.body.phase).toBe('held')
    expect(g.tools.holding).toBe(true)
    left.grip.position.copy(g.tankPoint)
    left.grip.position.y-=.07
    step(18)
    expect(g.atTank).toBe(true)
    send(left,'squeezeend')
    step(55)
    await Promise.resolve()
    expect(g.workshop.tank[0]?.instanceId).toBe(id)
    expect(g.workshop.pending).toBeNull()
    expect(g.draw.desk.count).toBe(1)
    left.grip.position.copy(g.draw.desk.fishPositions[0]!)
    step()
    send(left,'squeezestart')
    step()
    expect(g.body.phase).toBe('held')
    expect(g.workshop.pending?.instanceId).toBe(id)
    expect(g.draw.desk.count).toBe(0)
    left.grip.position.copy(g.botPoint)
    left.grip.position.y-=.07
    step(12)
    send(left,'disconnected')
    step(60)
    await Promise.resolve()
    expect(g.workshop.pending?.instanceId).toBe(id)
    expect(g.workshop.state.starCoins).toBe(0)
  })

  it('uses the right trigger as an accessible hook and clears stuck inputs on disconnect',()=>{
    const {g,right,send,bite,step}=rig()
    bite()
    send(right,'selectstart')
    send(right,'selectend')
    right.buttons[4]!.pressed=true
    send(right,'squeezestart')
    step(12)
    expect(g.engine.progress).toBeGreaterThan(.03)
    send(right,'disconnected')
    step(10)
    expect(g.motorHeld || g.engine.braced).toBe(false)
    expect(g.engine.reelSpeed).toBe(0)
    expect(g.draw.sound.right).toBeUndefined()
  })

  it('can redraw the first MR pond even when a pending fish survives a previous session',async()=>{
    const {g,right,step,circle,hook}=rig()
    hook()
    right.buttons[4]!.pressed=true
    step(500)
    await Promise.resolve()
    const old=g.catchRecord!.instanceId
    right.buttons[4]!.pressed=false
    g.draw.pond.visible=false
    g.recenter(true)
    expect(g.catchRecord).toBeNull()
    expect(g.workshop.pending!.instanceId).toBe(old)
    circle(0,.68)
    expect(g.draw.pond.getState()?.radius).toBeCloseTo(.68)
    expect(g.catchRecord!.instanceId).toBe(old)
    expect(g.body.canGrab).toBe(true)
  })

  it('keeps knobs out of the stroke tracker and opens their pages without purchasing',()=>{
    const {g,left,send,step,aim}=rig()
    g.showDesk()
    step(30)
    const desk=g.draw.desk
    const buy=vi.spyOn(g,'upgrade')
    for(const i of [0,1,2]){
      aim(left,desk.worldPoint(desk.knobs[i]!,new Vector3()))
      step()
      expect(g.hover).toBe(i)
      if(i===1){
        left.axes[2]=1
        step(18)
        expect(g.baitIndex).toBe(1)
        left.axes[2]=0
      }
      send(left,'selectstart')
      step(10)
      expect(g.draw.drawing).toBe(false)
      send(left,'selectend')
      expect(g.xrMarketOpen).toBe(true)
      expect(g.market.tab).toBe(i===1?'food':'gear')
      expect(g.market.baits).toBe(i===1)
      g.closeXrMarket()
    }
    expect(buy).not.toHaveBeenCalled()
    expect(g.workshop.state.starCoins).toBe(0)
  })

  it('opens the spatial BoopBot computer store when clicking BoopBot in XR',async()=>{
    const {g,left,right,send,step,aim}=rig()
    g.workshop.register({
      instanceId:'xr-shop-1',speciesId:'crooked_king',weightKg:2.4,
      crown:'none',quirk:'none',caughtInPond:'shroomlight_reef',
    })
    g.workshop.addToTank()
    g.showDesk()
    step(35)
    aim(left,g.botPoint)
    step()
    send(left,'selectstart')
    send(left,'selectend')
    step()
    expect(g.xrMarketOpen).toBe(true)
    // A repeat trigger at the computer and the right trigger cannot sell.
    send(left,'selectstart')
    send(left,'selectend')
    send(right,'selectstart')
    send(right,'selectend')
    step(25)
    expect(g.workshop.tank).toHaveLength(1)
    const click=(key:string)=>{
      const m=g.market.mesh
      const btn=g.market.snapshot()!.buttons.find(b=>b.key===key)!
      const point=new Vector3(btn.x/512-.5,.5-btn.y/512,0).multiplyScalar(m.scale.x)
        .applyQuaternion(m.quaternion).add(m.position)
      aim(left,point)
      step(2)
      expect(g.market.snapshot()!.selected).toBe(key)
      send(left,'selectstart')
      send(left,'selectend')
      step(20)
    }
    click('lock-0')
    expect(g.market.snapshot()!.buttons.some(b=>b.key==='all')).toBe(false)
    click('lock-0')
    click('all')
    expect(g.workshop.tank).toHaveLength(1)
    click('cancel')
    click('all')
    click('confirm')
    expect(g.workshop.tank).toHaveLength(0)
    expect(g.workshop.state.starCoins).toBeGreaterThanOrEqual(75)
    click('food')
    click('bubble_chum')
    expect(g.workshop.shop.activeChum?.castsLeft).toBe(3)
    expect(g.xrMarketOpen).toBe(false)
    aim(left,g.botPoint)
    step()
    send(left,'selectstart')
    send(left,'selectend')
    step(20)
    expect(g.xrMarketOpen).toBe(true)
    // Close market with B
    right.buttons[5]!.pressed=true
    step()
    right.buttons[5]!.pressed=false
    expect(g.xrMarketOpen).toBe(false)
  })
})

function ticketed(stage=0){
  const base=freshSave()
  const profile={...base,unlockedPonds:POND_WORLD_IDS.slice(0,5),selectedPond:POND_WORLD_IDS[stage],
    shop:{...base.shop,unlockedPasses:STAR_PASS_IDS.slice(0,5)}}
  const mem=new Map([[SAVE_KEY,JSON.stringify(profile)]])
  vi.stubGlobal('window',{localStorage:{
    getItem:(id:string)=>mem.get(id)??null,
    setItem:(id:string,v:string)=>mem.set(id,v),
    removeItem:(id:string)=>mem.delete(id),
  }})
  return rig()
}
describe('M3 left tuner, orbital targeting and obstacle wave',()=>{
  it('requires a neutral release between stations and never opens two holes',async()=>{
    const {g,step,left}=ticketed()
    const pond=g.draw.pond,mask=pond.children[0],origin=pond.position.clone()
    left.axes[2]=.87
    step()
    await Promise.resolve()
    expect(g.rules.worldId).toBe(RAMEN)
    expect(pond.travelling).toBe(true)
    step(100)
    await Promise.resolve()
    expect(g.tools.station).toBe(2)
    expect(pond.reef.worldId).toBe(RAMEN)
    expect(pond.children[0]).toBe(mask)
    expect(pond.position).toEqual(origin)
    left.axes[2]=0
    step()
    left.axes[2]=.74
    step()
    await Promise.resolve()
    expect(g.rules.worldId).toBe(SUN)
    step(36)
    expect(g.tools.station).toBe(3)
    expect(g.actors.children).toHaveLength(1)
  })
  it('ignores a nudge while shopping, charging or fighting, even after the stick is held',async()=>{
    const {g,left,right,send,step}=ticketed()
    g.openXrMarket('pass')
    left.axes[2]=.89
    step()
    g.closeXrMarket()
    step()
    await Promise.resolve()
    expect(g.rules.worldId).toBe(HOME)
    left.axes[2]=0
    step()
    send(right,'selectstart')
    left.axes[2]=.89
    step()
    await Promise.resolve()
    expect(g.rules.worldId).toBe(HOME)
    send(right,'selectend')
    step(140)
    expect(g.engine.getPhase()).toBe('bite_window')
    send(right,'selectstart')
    send(right,'selectend')
    left.axes[2]=0
    step()
    left.axes[2]=-.9
    step()
    await Promise.resolve()
    expect(g.engine.getPhase()).toBe('reeling_fight')
    expect(g.rules.worldId).toBe(HOME)
  })
  it.each([['quick release',2,.283,0],['held away',23,.317,-1],['turn away',2,.76,-1]] as const)(
    'previews the sky target and respects a deliberate change of aim on %s',(_,frames,offset,expected)=>{
      const {g,right,step,aim,send}=ticketed(3)
      step(308)
      const b=g.rules.orbs[0]!,ray=right.ray
      aim(right,b.center)
      send(right,'selectstart')
      step(2)
      expect(g.aimedOrb).toBe(0)
      expect(b.held).toBe(false)
      for(let i=0;i<frames;i++){
        const v=b.center.clone().sub(ray.position),length=v.length()
        const side=new Vector3(0,1,0).cross(v).normalize()
        const target=v.normalize().multiplyScalar(Math.sqrt(length*length-offset*offset)).addScaledVector(side,offset)
        aim(right,target.add(ray.position))
        step()
      }
      expect(g.aimedOrb).toBe(expected)
      send(right,'selectend')
      expect(g.engine.orbIndex).toBe(expected)
      expect(g.aimedOrb).toBe(-1)
      expect(b.held).toBe(expected===0)
    })
  it('does not keep a previous sky target after the cast is cancelled',()=>{
    const {g,right,step,aim,send}=ticketed(3)
    step(317)
    aim(right,g.rules.orbs[0]!.center)
    send(right,'selectstart')
    step(6)
    expect(g.aimedOrb).toBe(0)
    g.recast()
    send(right,'selectend')
    aim(right,g.draw.pond.position)
    send(right,'selectstart')
    step(3)
    expect(g.aimedOrb).toBe(-1)
    send(right,'selectend')
    expect(g.engine.orbIndex).toBe(-1)
  })
  it('fires the tuner at a moving toaster while a real right-ray cast targets the high bubble',async()=>{
    const {g,left,right,step,aim,send}=ticketed(3)
    step(320)
    const bubble=g.rules.orbs[0]!
    expect(g.rules.worldId).toBe(MOON)
    expect(bubble.center.y).toBeGreaterThan(g.camera.position.y)
    aim(right,bubble.center)
    send(right,'selectstart')
    step(10)
    send(right,'selectend')
    expect(bubble.held).toBe(true)
    step(60)
    expect(g.rules.floatingBubbleCount).toBe(1)
    step(19)
    expect(g.engine.getPhase()).toBe('bite_window')
    send(right,'selectstart')
    send(right,'selectend')
    expect(g.engine.getPhase()).toBe('reeling_fight')
    expect(g.body.mesh.material.stencilWrite).toBe(false)
    step(75)
    expect(g.rules.incoming).toBeGreaterThan(0)
    aim(left,g.rules.toaster)
    step()
    send(left,'selectstart')
    send(left,'selectend')
    expect(g.rules.bumps).toBe(1)
    expect(g.draw.drawing).toBe(false)
    step(170)
    expect(g.rules.impactTime).toBe(0)
    expect(g.engine.fish.id).toBe('orbit_goldfish')
    expect(left.pulse).toHaveBeenCalled()
  })

  it.each([[1.02,.50,72],[1.23,.67,90],[1.72,.92,72],[1.94,1.09,90]] as const)(
    'places the P4 high cast and dangling goldfish relative to eyes at %s m with a %s m aperture (%i Hz)',
    async(eyes,radius,hz)=>{
      const {g,left,right,circle,aim,send,step}=ticketed(3)
      const tick=(n=1)=>step(n,1/hz)
      g.camera.position.y=eyes
      for(const hand of [left,right]){
        hand.grip.position.y=eyes-.36
        hand.ray.position.copy(hand.grip.position).addScalar(.02)
        aim(hand,g.draw.pond.position)
      }
      circle(0,radius)
      expect(g.draw.pond.getState()?.radius).toBeCloseTo(radius,2)
      tick(4*hz)
      const hi=g.rules.orbs[0]!,lo=g.rules.orbs[1]!
      expect(hi.center.y-eyes).toBeGreaterThan(.1)
      expect(hi.center.y-eyes).toBeLessThan(.33)
      expect(lo.center.y).toBeLessThan(eyes)
      aim(right,hi.center)
      send(right,'selectstart')
      tick(11)
      expect(g.aimedOrb).toBe(0)
      send(right,'selectend')
      expect(hi.held).toBe(true)
      for(let i=0;i<2*hz && g.engine.getPhase()!=='bite_window';i++)tick()
      expect(g.engine.getPhase()).toBe('bite_window')
      send(right,'selectstart')
      send(right,'selectend')
      tick(hz)
      aim(left,g.rules.toaster)
      tick()
      send(left,'selectstart')
      send(left,'selectend')
      expect(g.rules.bumps).toBe(1)
      right.buttons[4]!.pressed=true
      for(let i=0;i<10*hz && g.body.phase!=='dangling';i++)tick()
      await Promise.resolve()
      right.buttons[4]!.pressed=false
      tick(12)
      expect(g.body.phase).toBe('dangling')
      expect(g.camera.position.y-g.body.position.y).toBeGreaterThan(.10)
      expect(g.camera.position.y-g.body.position.y).toBeLessThan(.30)
      expect(g.body.position.distanceTo(g.camera.position)).toBeLessThan(.68)
      expect(g.workshop.state.keyPartsCollected).toEqual([4])
      left.grip.position.copy(g.body.position).add(new Vector3(-.06,-.06,.08))
      tick()
      send(left,'squeezestart')
      tick(4)
      expect(g.body.phase).toBe('held')
      expect(g.catchRecord?.speciesId).toBe('orbit_goldfish')
    })

  it.each([72,90])('reads forward, loose and reverse hand motions through the P5 reel at %i Hz',hz=>{
    const {g,left,send,step,hook}=ticketed(4)
    const {tools,engine}=g
    step(12*hz,1/hz)
    hook()
    expect(g.rules.timeReversed).toBe(true)
    const count=Math.floor(hz*.45)
    let angle=2.83
    const pose=()=>{
      left.grip.position.set(-.128,.1+.065*Math.cos(angle),.015+.065*Math.sin(angle)).applyMatrix4(tools.rodPose)
      step(1,1/hz)
    }
    const turn=(sign:number)=>{
      const before=engine.progress
      for(let i=0;i<count;i++){
        angle+=sign*5.7/hz
        pose()
      }
      expect(tools.cranking).toBe(true)
      expect(g.rules.timeReversed).toBe(true)
      expect(g.draw.drawing).toBe(false)
      return engine.progress-before
    }
    pose()
    send(left,'selectstart')
    pose()
    const forward=turn(1)
    expect(forward).toBeLessThan(0)
    expect(engine.reelSpeed).toBe(0)
    send(left,'selectend')
    const relaxed=turn(0)
    expect(relaxed).toBeGreaterThan(0)
    send(left,'selectstart')
    pose()
    const backwards=turn(-1)
    expect(backwards).toBeGreaterThan(relaxed*1.25)
    expect(engine.reelSpeed).toBeGreaterThan(1.2)
    send(left,'selectend')
  })
})
