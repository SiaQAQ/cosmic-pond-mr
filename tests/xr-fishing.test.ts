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
  const beforeSurface=()=>{
    hook()
    right.buttons[4]!.pressed=true
    for(let i=0;i<520 && g.engine.progress<.97;i++) step()
    for(let i=0;i<160 && g.body.phase==='hooked';i++) step(1,1/360)
    right.buttons[4]!.pressed=false
    expect(g.body.phase).toBe('leaping')
    expect(g.body.mesh.material.stencilWrite).toBe(true)
  }
  step()
  circle(0,.82)
  return {g,hud,left,right,send,step,circle,aim,bite,hook,beforeSurface}
}

describe('M2 controller bridge at 72 synthetic poses/s',()=>{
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
    expect(g.body.phase).toBe(operation==='hold'?'held':'leaping')
    expect(g.body.mesh.material.stencilWrite).toBe(false)
    expect(g.workshop.pending!.instanceId).toBe(id)
    expect(g.workshop.state.starCoins).toBe(0)
    if(operation==='hold') expect(left.pulse).toHaveBeenCalledWith(.21,39)
  })

  it.each(['grab','tank','sell'])('buffers an immediate %s once without pulling the fish through the mask',async choice=>{
    const {g,step,beforeSurface}=rig()
    beforeSurface()
    await Promise.resolve()
    const id=g.workshop.pending!.instanceId,price=g.transferValue
    expect(choice==='grab'?g.grab():g.send(choice==='tank')).toBe(true)
    expect(g.send(false)).toBe(false)
    expect(g.body.phase).toBe('leaping')
    expect(g.body.mesh.material.stencilWrite).toBe(true)
    step(62)
    await Promise.resolve()
    expect(g.body.phase).toBe(choice==='grab'?'held':'hidden')
    expect(g.workshop.pending?.instanceId).toBe(choice==='grab'?id:undefined)
    expect(g.workshop.tank[0]?.instanceId).toBe(choice==='tank'?id:undefined)
    expect(g.workshop.state.starCoins).toBe(choice==='sell'?price:0)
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
    expect(g.body.phase).toBe('bouncing')
    expect(g.body.mesh.material.stencilWrite).toBe(false)
    const id=g.workshop.pending!.instanceId
    expect(g.workshop.tank).toHaveLength(0)
    right.buttons[4]!.pressed=false
    left.buttons[4]!.pressed=true
    step()
    left.buttons[4]!.pressed=false
    step(38)
    expect(g.draw.desk.visible).toBe(true)
    send(left,'squeezestart')
    step(4)
    expect(g.body.phase).toBe('held')
    expect(g.tools.holding).toBe(true)
    left.grip.position.copy(g.tankPoint)
    left.grip.position.y-=.07
    step(18)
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

  it('keeps knob interactions out of the stroke tracker and uses one purchase per press',()=>{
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
    }
    expect(buy).toHaveBeenCalledTimes(2)
    expect(g.workshop.state.starCoins).toBe(0)
  })
})
