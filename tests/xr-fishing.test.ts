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
function rig(fingers=false){
  vi.stubGlobal('navigator',{})
  const controller=()=>({ray:new Group(),grip:new Group(),axes:[0,0,0,0],
    buttons:Array.from({length:6},()=>({pressed:false})),pulse:vi.fn(async(_amount:number,_duration:number)=>true)})
  const left=controller(),right=controller()
  const tips=[new Vector3(3,3,3),new Vector3(3,3,3)]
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
    const data={handedness:hand===left?'left':'right',gripSpace:{},
      hand:fingers?{get:()=>tips[hands.indexOf(hand)]}:undefined,gamepad:{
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
      manager.update((fingers?{getJointPose:(position:Vector3)=>({transform:{position}})}:{}) as unknown as XRFrame,dt)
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
    for(let i=0;i<930 && g.engine.progress<.98;i++) step()
    for(let i=0;i<480 && g.body.phase==='hooked';i++) step(1,1/360)
    right.buttons[4]!.pressed=false
    expect(g.body.phase).toBe('leaping')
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
  return {g,hud,left,right,tips,send,step,circle,aim,bite,hook,beforeSurface,finishReeling}
}

describe('M2 controller bridge at 72 synthetic poses/s',()=>{
  it.each(['squeeze','select'])('leaps automatically, double pulses, then allows a nearby left %s',async mode=>{
    const {g,left,right,send,step,finishReeling}=rig()
    finishReeling()
    expect(right.pulse).toHaveBeenLastCalledWith(.96,120)
    await Promise.resolve()
    const saved=g.workshop.pending!.instanceId
    step(11)
    expect(g.body.phase).toBe('leaping')
    expect(right.pulse).toHaveBeenLastCalledWith(.56,86)
    step(34)
    expect(g.body.phase).toBe('dangling')
    expect(g.tools.tip.y).toBeGreaterThan(g.body.position.y)
    left.grip.position.copy(g.body.position)
    left.grip.position.y-=.265
    step()
    expect(g.nearFish).toBe(false)
    left.grip.position.y+=.045
    step(4)
    expect(g.body.mesh.material.uniforms.uReach!.value).toBeGreaterThan(.5)
    expect(left.pulse).toHaveBeenLastCalledWith(.086,23)
    send(left,mode+'start')
    step()
    expect(g.body.phase).toBe('held')
    expect(g.workshop.pending?.instanceId).toBe(saved)
    expect(g.workshop.tank.length+g.workshop.basket.length).toBe(0)
    expect(g.engine.getLineTension()).toBe(0)
    send(left,mode+'end')
    step(32)
    await Promise.resolve()
    expect(g.workshop.basket[0]?.instanceId).toBe(saved)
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

  it('adds physical draw, fires once on a forward stroke and ignores the trailing trigger release',async()=>{
    const {g,right,send,step}=rig()
    const whistle=vi.spyOn(g.draw.sound,'playCastWhistle')
    send(right,'selectstart')
    step(10)
    const f=g.engine
    const base=f.charge
    for(let i=0;i<8;i++){right.grip.position.z+=.02;step()}
    expect(f.drawBack).toBeGreaterThan(.13)
    expect(f.charge).toBeGreaterThan(base+.3)
    expect(g.tools.flex.y).toBeLessThan(0)
    const pose=g.tools.lift
    for(let i=0;i<4;i++){right.grip.position.z-=.026;step()}
    const landing=f.flight.end.slice()
    await Promise.resolve()
    expect(f.getPhase()).toBe('bobber_flying')
    expect(f.target).toEqual(landing)
    send(right,'selectend')
    step(8)
    expect(g.tools.lift).toBeLessThan(pose-.15)
    expect(g.tools.flex.y).toBeGreaterThan(0)
    expect(whistle).toHaveBeenCalledTimes(1)
  })
  it('does not fire on tremor or a cancelled draw',async()=>{
    const {g,right,send,step}=rig()
    send(right,'selectstart')
    for(let i=0;i<64;i++){right.grip.position.z+=i%2?.004:-.004;step()}
    await Promise.resolve()
    expect(g.engine.getPhase()).toBe('charging_cast')
    send(right,'disconnected')
    await Promise.resolve()
    expect(g.engine.getPhase()).toBe('idle')
  })

  it('distinguishes floor and desk, and uses the correct pose for casting and upward hooks',()=>{
    const {g,hud,left,right,send,step,circle,bite}=rig()
    expect(g.xr).toBe(true)
    expect(hud.sign.visible).toBe(false)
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

  it.each([60,72,90,120])('at %i Hz a still grip ignores procedural rod motion and sub-mm tremor, then catches a gentle reversal',hz=>{
    const {g,left,send,step,hook}=rig()
    hook()
    const {tools,engine}=g
    step(36)
    const plane=tools.rodPose.clone()
    const pose=(angle:number)=>left.grip.position.set(-.132,.10+.071*Math.cos(angle),.015+.071*Math.sin(angle)).applyMatrix4(plane)
    pose(0)
    step()
    send(left,'selectstart')
    const reverse=vi.spyOn(g.draw.sound,'playUnwind'),progress=engine.progress
    for(let i=0;i<hz*2;i++){
      pose(i<hz?0:.008*Math.sin(i*1.35))
      step(1,1/hz)
      expect(g.reelState).toBe('locked')
      expect(engine.signedTurns).toBe(0)
    }
    expect(reverse).not.toHaveBeenCalled()
    expect(engine.progress).toBe(progress)
    expect(g.ratchets).toBe(0)
    // Slow movement builds up across frames until a physical arc is clear.
    for(let i=1;i<=Math.ceil(hz*.09);i++){
      pose(-i*.12*2*Math.PI/hz)
      step(1,1/hz)
      if(i/hz>.045)expect(engine.payingOut).toBe(true)
    }
    step(1,1/hz)
    expect(engine.payingOut).toBe(false)
    expect(engine.signedTurns).toBe(0)
    expect(g.reelState).toBe('release')
    expect(reverse).toHaveBeenCalledTimes(1)
    expect(engine.progress).toBe(progress)
    send(left,'selectend')
    step()
    expect(engine.signedTurns).toBe(0)
  })

  it('snaps the hand only within 28 cm and reads rotations around a tilted reel axle',()=>{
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
    expect(g.reelState).toBe('near')
    expect(tools.spoolScale).toBeGreaterThan(1)
    step(20)
    expect(tools.spoolScale).toBeCloseTo(1.28,2)
    const ratchet=vi.spyOn(g.draw.sound,'playReelClick')
    const reverse=vi.spyOn(g.draw.sound,'playUnwind')
    send(left,'selectstart')
    for(let i=0;i<98;i++){
      const angle=.07*i
      left.grip.position.set(-.128,.1+.065*Math.cos(angle),.015+.065*Math.sin(angle)).applyMatrix4(tools.rodPose)
      step()
    }
    expect(g.draw.drawing).toBe(false)
    expect(engine.progress).toBeCloseTo(.03+.97*(97*.07)/(2*Math.PI*engine.requiredTurns),2)
    expect(engine.getLineTension()).toBeLessThan(1)
    expect(tools.left.position.distanceTo(left.grip.position)).toBeLessThan(.0001)
    expect(tools.reelLocked).toBe(true)
    expect(g.ratchets).toBe(4)
    expect(ratchet).toHaveBeenCalledTimes(4)
    expect(left.pulse).toHaveBeenCalledWith(.21,38)
    expect(tools.reelFlash).toBeGreaterThan(0)
    const progress=engine.progress,pressure=engine.getLineTension()
    for(let i=1;i<=9;i++){
      const angle=.07*(97-i)
      left.grip.position.set(-.128,.1+.065*Math.cos(angle),.015+.065*Math.sin(angle)).applyMatrix4(tools.rodPose)
      step()
    }
    expect(g.reelState).toBe('release')
    expect(engine.progress).toBe(progress)
    expect(engine.getLineTension()).toBeCloseTo(Math.max(0,pressure-9*.69*1.8/72),3)
    expect(reverse).toHaveBeenCalled()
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
    expect(g.engine.progress).toBeCloseTo(.03+.97*(65/72)*1.04/g.engine.requiredTurns,2)
    right.axes[3]=0
    right.buttons[4]!.pressed=true
    step(972)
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
    step(972)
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
  it('keeps the left tuner usable while the right ray rests on the reader',async()=>{
    const {g,left,right,step,aim}=ticketed()
    g.showDesk()
    aim(left,new Vector3(-2,.1,-.8))
    step(40)
    aim(right,g.readerPoint)
    step(25)
    expect(g.tools.handMode).toBe(true)
    expect(g.pointingHand).toBe('right')
    left.axes[2]=.87
    step()
    await Promise.resolve()
    expect(g.rules.worldId).toBe(RAMEN)
    step(75)
    expect(g.xrMarketOpen).toBe(false)
    left.axes[2]=0
    step()
    const d=g.draw.desk
    aim(left,d.worldPoint(d.knobs[1]!,new Vector3()))
    step()
    left.axes[2]=-.86
    step(15)
    await Promise.resolve()
    expect(g.rules.worldId).toBe(RAMEN)
    expect(g.baitIndex).toBe(5)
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
  it.each([['slight movement',2,.029,0],['held away',23,.53,-1],['turn away',2,.76,-1]] as const)(
    'previews the sky target and respects a deliberate change of aim on %s',(_,frames,offset,expected)=>{
      const {g,right,step,aim,send}=ticketed(3)
      step(308)
      const b=g.rules.orbs[0]!,ray=right.ray
      aim(right,b.center)
      send(right,'selectstart')
      step(47)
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
    step(47)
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
    step(47)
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
      tick(Math.round(hz*.65))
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
      for(let i=0;i<14*hz && g.body.phase!=='dangling';i++)tick()
      await Promise.resolve()
      right.buttons[4]!.pressed=false
      tick(12)
      expect(g.body.phase).toBe('dangling')
      expect(g.body.hookPoint(new Vector3()).distanceTo(g.tools.tip)).toBeCloseTo(.28,5)
      expect(g.body.position.y).toBeGreaterThan(g.draw.pond.position.y+.1)
      expect(g.body.position.distanceTo(g.tools.right.position)).toBeLessThan(.85)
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

function interaction(fingers=false){
  const r=rig(fingers),g=r.g,m=g.market
  const centre=(key:string)=>{
    const b=m.snapshot()?.buttons.find(x=>x.key===key)
    if(!b)throw Error('Missing button '+key+' in '+m.tab)
    return new Vector3(b.x/512-.5,.5-b.y/512,0).multiplyScalar(m.mesh.scale.x)
      .applyQuaternion(m.mesh.quaternion).add(m.mesh.position)
  }
  const fire=(hand:typeof r.left)=>{
    r.send(hand,'selectstart')
    r.send(hand,'selectend')
  }
  const click=(hand:typeof r.left,key:string)=>{
    r.step(22)
    r.aim(hand,centre(key))
    r.step(2)
    expect(m.snapshot()?.selected).toBe(key)
    fire(hand)
  }
  g.showDesk()
  r.step(38)
  return {...r,click,centre,fire,m}
}

describe('M3.5 two-handed spatial panels',()=>{
  it('switches the right hand on aim, alternates rays, closes, and returns the rod with a spring',()=>{
    const {g,m,left,right,step,aim,click,fire}=interaction()
    aim(right,g.botPoint)
    step(30)
    expect(g.tools.handMode).toBe(true)
    expect(g.tools.handMix).toBeGreaterThan(.985)
    expect(g.pointingHand).toBe('right')
    expect(g.draw.guide.visible).toBe(true)
    fire(right)
    expect(g.xrMarketOpen).toBe(true)
    expect(m.tab).toBe('market')
    expect(g.engine.getPhase()).toBe('idle')
    click(right,'food')
    expect(m.tab).toBe('food')
    expect(right.pulse).toHaveBeenCalledWith(.13,32)
    click(left,'bait')
    expect(m.baits).toBe(true)
    expect(g.pointingHand).toBe('left')
    click(right,'pass')
    expect(g.pointingHand).toBe('right')
    click(left,'gear')
    click(right,'comfort')
    expect(g.auto).toBe(true)
    click(right,'close')
    aim(right,g.draw.pond.position)
    step(6)
    expect(g.tools.handMode).toBe(false)
    expect(g.tools.handMix).toBeGreaterThan(0)
    step(27)
    expect(Math.abs(g.tools.handMix)).toBeLessThan(.005)
    aim(right,g.readerPoint)
    step(30)
    fire(right)
    expect(m.tab).toBe('dex')
    click(right,'dex-2')
    expect(m.snapshot()?.page).toBe(2)
    click(left,'dex-5')
    expect(m.snapshot()?.page).toBe(5)
    click(right,'dex-0')
    step(22)
    aim(right,g.draw.pond.position)
    step(2)
    // Clicking past the panel into water arms the sling, never a sale.
    fire(right)
    expect(g.xrMarketOpen).toBe(false)
    expect(g.engine.getPhase()).toBe('bobber_flying')
  })
  it('works with only the right controller and ignores double triggers on the same price',()=>{
    const {g,m,left,right,step,aim,click,centre,fire,send}=interaction()
    for(let i=0;i<7;i++){
      g.workshop.register({instanceId:'both-'+i,speciesId:'dew_guppy',weightKg:1,
        crown:'none',caughtInPond:HOME,quirk:'none'})
      g.workshop.addToBasket()
    }
    aim(right,g.botPoint)
    step(5)
    fire(right)
    step(24)
    const button=centre('sell-0')
    aim(left,button);aim(right,button)
    step()
    fire(right);fire(left)
    expect(g.workshop.basket).toHaveLength(6)
    expect(g.workshop.shop.orderProgress).toBe(1)
    g.workshop.register({instanceId:'both-8',speciesId:'mint_moon',weightKg:1,
      crown:'none',caughtInPond:HOME,quirk:'none'})
    g.workshop.addToBasket()
    m.sync()
    send(left,'disconnected')
    left.ray.visible=false
    click(right,'next')
    expect(m.snapshot()?.page).toBe(1)
    click(right,'prev')
    click(right,'lock-0')
    expect(m.snapshot()?.buttons.some(b=>b.key==='sell-0')).toBe(false)
    click(right,'all')
    click(right,'cancel')
    expect(g.workshop.basket).toHaveLength(7)
    click(right,'close')
    aim(right,g.draw.pond.position)
    step(32)
    expect(g.tools.handMode).toBe(false)
  })
  it.each([0,1])('uses tracked finger %i on both the round terminal and the panel, once per poke',async i=>{
    const {g,tips,m,step,centre}=interaction(true)
    const tip=tips[i]!
    for(const mini of [true,false]){
      g.workshop.register({instanceId:'dex-'+mini,speciesId:'dew_guppy',
        weightKg:mini?.31:1.55,crown:mini?'mini_gold':'giant_gold',caughtInPond:HOME,quirk:'just_woke_up'})
      g.workshop.addToBasket()
    }
    const withdraw=()=>{tip.set(2,2,2);step(24)}
    const poke=async(key:string)=>{
      withdraw()
      tip.copy(centre(key))
      step()
      await Promise.resolve()
    }
    tip.copy(g.draw.desk.readerScreen(new Vector3()))
    step()
    await Promise.resolve()
    expect(m.tab).toBe('dex')
    expect(g.pointingHand).toBe(i===0?'right':'left')
    await poke('entry-0')
    expect(m.snapshot()?.entry).toBe(0)
    step(24)
    tip.copy(centre('back'))
    step()
    await Promise.resolve()
    expect(m.snapshot()?.entry).toBe(0)
    await poke('back')
    expect(m.snapshot()?.entry).toBe(-1)
    await poke('dex-1')
    expect(m.snapshot()?.page).toBe(1)
    await poke('close')
    expect(g.xrMarketOpen).toBe(false)
    withdraw()
    tip.copy(g.draw.desk.bot.screen(new Vector3()))
    step()
    await Promise.resolve()
    expect(m.tab).toBe('market')
    await poke('lock-0')
    expect(g.workshop.isLocked('dex-true')).toBe(true)
    step(90)
    await Promise.resolve()
    expect(g.workshop.isLocked('dex-true')).toBe(true)
    expect(g.workshop.basket).toHaveLength(2)
  })
})

describe('M3.6 hands, sensation and free casts through the controller bridge',()=>{
  it('telegraphs the very first low-tension pull, rests in silence and never posts a step sign',async()=>{
    const {g,left,right,hud,step,hook}=rig()
    const drag=vi.spyOn(g.draw.sound,'playPull')
    const mote=vi.spyOn(g.fx,'mote')
    const {tools,engine:f,body:b}=g
    hook()
    await Promise.resolve()
    expect(drag).toHaveBeenCalledTimes(1)
    right.pulse.mockClear()
    const phase=()=>Number(b.mesh.material.uniforms.uWigglePhase!.value)
    const spread=(n:number)=>{
      let min=Infinity,max=-Infinity,bMin=Infinity,bMax=-Infinity
      const start=phase()
      for(let i=0;i<n;i++){
        step()
        min=Math.min(min,f.bobber[0])
        max=Math.max(max,f.bobber[0])
        bMin=Math.min(bMin,b.position.x)
        bMax=Math.max(bMax,b.position.x)
        expect(g.sprayCount).toBe(f.struggling?18:0)
        expect(hud.sign.visible||hud.bubble.visible).toBe(false)
        expect(f.getLineTension()).toBeLessThan(.48)
      }
      return {rate:(phase()-start)*72/n,water:max-min,fish:bMax-bMin}
    }
    const pull=spread(67),depth=b.position.y
    expect(pull.rate).toBeCloseTo(27)
    expect(drag.mock.calls.length).toBeGreaterThanOrEqual(4)
    expect(right.pulse.mock.calls.filter(([value])=>value>.20).length).toBeGreaterThan(4)
    expect(tools.flex.y).toBeGreaterThan(.12)
    expect(mote.mock.calls.some(([, , , ,tile])=>tile===16)).toBe(true)
    while(f.struggling)step()
    step(16)
    right.pulse.mockClear()
    drag.mockClear()
    const rest=spread(68)
    expect(rest.rate).toBeCloseTo(4.2)
    expect(pull.water).toBeGreaterThan(4*rest.water)
    expect(pull.fish).toBeGreaterThan(4*rest.fish)
    expect(b.position.y).toBeGreaterThan(depth)
    expect(tools.flex.y).toBeLessThan(.03)
    expect(drag).not.toHaveBeenCalled()
    expect(right.pulse).not.toHaveBeenCalled()
    left.grip.position.copy(tools.hub)
    while(!f.struggling)step()
    expect(drag).toHaveBeenCalledTimes(1)
    expect(right.pulse).toHaveBeenCalledTimes(1)
    expect(g.sprayCount).toBe(18)
  })
  it('leaves the axle unobstructed when idle and on every quarter turn',async()=>{
    const {g,step,left,send,hook,hud}=rig()
    const t=g.tools,h=t.hub
    const mote=vi.spyOn(g.fx,'mote')
    left.grip.position.copy(h)
    step(20)
    const near=(p:Vector3)=>mote.mock.calls.filter(([x,y,z])=>p.distanceTo(new Vector3(x,y,z))<.021)
    expect(near(h)).toHaveLength(0)
    expect(hud.sign.visible).toBe(false)
    left.grip.position.set(-.6,.9,.03)
    hook()
    step(22)
    const sound=vi.spyOn(g.draw.sound,'playReelClick')
    const pose=(a:number)=>left.grip.position.set(-.132,.1+.08*Math.cos(a),.015+.08*Math.sin(a)).applyMatrix4(t.rodPose)
    pose(0)
    step()
    send(left,'selectstart')
    step()
    left.pulse.mockClear()
    let flashes=0
    for(let i=1;i<=86;i++){
      pose(2*Math.PI*i/79)
      mote.mockClear()
      step()
      await Promise.resolve()
      expect(hud.sign.visible).toBe(false)
      expect(near(h)).toHaveLength(0)
      for(const call of near(t.handle)){
        expect(call[3]).toBeLessThanOrEqual(.06)
        expect(call[4]).toBe(11)
        flashes++
      }
    }
    expect(sound.mock.calls.length).toBeGreaterThanOrEqual(4)
    expect(sound.mock.calls.length).toBe(g.ratchets)
    expect(left.pulse).toHaveBeenCalledTimes(g.ratchets)
    expect(flashes).toBeGreaterThan(4)
  })
  it('keeps aim unchanged across long holds and lets the hand relax back from a partial draw',()=>{
    const {g,right,send,step}=rig()
    const f=g.engine
    send(right,'selectstart')
    step(5)
    const original=f.flight.end.slice()
    right.grip.position.z+=.071
    step(1)
    const drawn=f.flight.end.slice(),power=f.charge
    expect(drawn[2]).toBeLessThan(original[2]!)
    step(72*7)
    expect(f.charge).toBe(power)
    expect(f.flight.end).toEqual(drawn)
    for(let i=0;i<80;i++){right.grip.position.z-=.071/80;step()}
    step(30)
    expect(f.charge).toBeCloseTo(.5)
    const preview=f.flight.end.slice()
    send(right,'selectend')
    expect(f.target).toEqual(preview)
    expect(g.castStyle).toBe('aim')
  })
  it.each([-.34,0,.34])('samples a released and an automatic forward throw with lateral deflection %s',async angle=>{
    const {g,right,aim,step,send}=rig()
    const origin=right.grip.position.clone(),q=right.ray.position.clone()
    const whistle=vi.spyOn(g.draw.sound,'playCastWhistle')
    const results=[]
    for(const speed of [.74,1.52,2.38]){
      right.grip.position.copy(origin)
      right.ray.position.copy(q)
      aim(right,new Vector3(q.x,q.y+.013,-2))
      step(8)
      send(right,'selectstart')
      step(20)
      for(let i=0;i<9 && g.engine.getPhase()==='charging_cast';i++){
        const d=new Vector3(Math.sin(angle),0,-Math.cos(angle)).multiplyScalar(speed/90)
        right.grip.position.add(d)
        right.ray.position.add(d)
        step(1,1/90)
        await Promise.resolve()
      }
      expect(g.engine.getPhase()).toBe(speed<1?'charging_cast':'bobber_flying')
      send(right,'selectend')
      await Promise.resolve()
      expect(g.castStyle).toBe('swing')
      const shot=g.snapshot().shot
      expect(shot.speed).toBeCloseTo(speed,5)
      expect(shot.heading[0]).toBeCloseTo(Math.sin(angle)*.84/Math.hypot(.84*Math.sin(angle),.84*Math.cos(angle)+.16))
      expect(shot.heading[2]).toBeLessThan(-.9)
      results.push(shot.raw[2]!)
      g.recast()
    }
    expect(whistle).toHaveBeenCalledTimes(3)
    expect(results[0]!).toBeGreaterThan(results[1]!+.28)
    expect(results[1]!).toBeGreaterThan(results[2]!+.28)
  })
  it.each(['left','right'] as const)('uses the same %s glove on the tank, knobs and immediately reopened screens',side=>{
    const fixture=interaction(true),{g,m,step,right,tips,aim,fire}=fixture
    const hand=fixture[side]
    const tip=tips[side==='left'?1:0]!
    const d=g.draw.desk
    expect(g.tools.tuner.root.visible).toBe(false)
    for(let i=0;i<3;i++){
      const target=d.worldPoint(d.knobs[i]!,new Vector3())
      aim(hand,target)
      step(28)
      expect(g.hover).toBe(i)
      if(side==='right')expect(g.tools.handMix).toBeGreaterThan(.98)
      fire(hand)
      expect(m.tab).toBe(i===1?'food':'gear')
      g.closeXrMarket()
      step()
      expect(g.hover).toBe(i)
    }
    aim(hand,g.tankPoint)
    step(24)
    expect(g.hover).toBe(4)
    expect(g.tools.tuner.root.visible).toBe(false)
    if(side==='right')expect(g.tools.handMode).toBe(true)
    for(const target of [g.botPoint,g.readerPoint]){
      aim(hand,target)
      step(4)
      for(let k=0;k<2;k++){
        fire(hand)
        expect(m.tab).toBe(target===g.botPoint?'market':'dex')
        expect(g.xrMarketOpen).toBe(true)
        g.closeXrMarket()
        step(1)
        if(side==='right')expect(g.tools.handMode).toBe(true)
      }
    }
    aim(hand,new Vector3(3,2,2))
    tip.copy(g.tankPoint).add(new Vector3(0,.01,.28))
    step(26)
    if(side==='right')expect(g.tools.handMode).toBe(true)
    tip.set(4,4,4)
    aim(right,g.draw.pond.position)
    fixture.send(right,'selectstart')
    expect(g.engine.getPhase()).toBe('charging_cast')
    expect(g.tools.handMix).toBe(0)
  })
  it('casts through the aquarium consistently when a resident swims across the water ray',()=>{
    const {g,left,right,send,step,aim}=interaction()
    const table=g.draw.desk
    g.workshop.register({instanceId:'in-the-way',speciesId:'mint_moon',weightKg:.29,
      crown:'none',caughtInPond:HOME,quirk:'none'})
    expect(g.workshop.addToTank()).toBe(true)
    table.fill(g.workshop.tank,g.workshop.fedIds)
    aim(left,new Vector3(-3,.5,-1))
    step(30)
    const pond=g.draw.pond.position
    // Put the rod, resident and pond centre on the same downward ray.
    const eye=table.fishPositions[0]!.clone().sub(pond).multiplyScalar(1.43).add(pond)
    right.ray.position.copy(eye)
    right.grip.position.copy(eye)
    aim(right,pond)
    step()
    expect(g.hover).toBe(6)
    expect(g.tools.handMode).toBe(true)
    send(right,'selectstart')
    expect(g.engine.getPhase()).toBe('charging_cast')
    expect(g.xrMarketOpen).toBe(false)
    expect(g.tools.handMix).toBe(0)
    step(6)
    send(right,'selectend')
    expect(g.engine.getPhase()).toBe('bobber_flying')
    expect(g.workshop.tank[0]!.instanceId).toBe('in-the-way')
  })
  it('reveals the left tuner only for a stroke, travel or a deliberate toaster interaction',async()=>{
    const {g,left,send,step,aim}=ticketed()
    const t=g.tools
    expect(t.tuner.root.visible).toBe(false)
    send(left,'selectstart')
    step(12)
    expect(t.tunerMix).toBe(1)
    send(left,'selectend')
    step(12)
    expect(t.tuner.root.visible).toBe(false)
    left.axes[2]=.87
    step()
    await Promise.resolve()
    step(15)
    expect(t.tuner.root.visible).toBe(true)
    step(100)
    expect(t.tuner.root.visible).toBe(false)
    expect(g.travel(MOON)).toBe(true)
    aim(left,new Vector3(-3,.5,0))
    step(120)
    expect(t.tuner.root.visible).toBe(false)
    aim(left,g.rules.toaster)
    step(12)
    expect(t.tuner.root.visible).toBe(true)
    send(left,'selectstart')
    send(left,'selectend')
    expect(g.rules.bumps).toBe(1)
    step(58)
    expect(t.tuner.root.visible).toBe(false)
  })
})
