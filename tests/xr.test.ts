import { Group, Vector3, type WebGLRenderer } from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HeldTools } from '../src/assets/Handheld'
import { WebXRSessionManager } from '../src/core/WebXRSessionManager'
import { Drawing } from '../src/spatial/Drawing'
import { PlaneAim } from '../src/spatial/PlaneAim'

afterEach(()=>vi.unstubAllGlobals())

// Browser event adapter tests. No claim about optics, controller feel or device FPS.
function fixture(ar:boolean,vr:boolean,opaque=false) {
  const requestSession=vi.fn(async()=>({}))
  vi.stubGlobal('navigator',{xr:{
    isSessionSupported:async(mode:string)=>mode==='immersive-ar'?ar:vr,
    requestSession,
  }})
  const button={disabled:false,hidden:true} as HTMLButtonElement
  const rays=[new Group(),new Group()]
  const events=new Map<string,()=>void>()
  const bridge={
    getController:(i:number)=>rays[i],
    addEventListener:(type:string,handler:()=>void)=>events.set(type,handler),
    getReferenceSpace:()=>({}),
    setReferenceSpaceType:vi.fn(),
    getEnvironmentBlendMode:()=>opaque?'opaque':'alpha-blend',
    setSession:async()=>events.get('sessionstart')!(),
  }
  const renderer={xr:bridge} as unknown as WebGLRenderer
  const tools=new HeldTools(), draw=new Drawing(vi.fn())
  draw.sound.unlockFromUserGesture=vi.fn()
  const changed=vi.fn()
  const manager=new WebXRSessionManager(renderer,tools,draw,button,changed,vi.fn())
  return {manager,draw,tools,button,changed,rays,requestSession,bridge,events}
}
describe('XR input and fallback adapter',()=>{
  it.each([
    [true,true,false,'immersive-ar','mr_passthrough'],
    [true,true,true,'immersive-ar','vr_living_room_fallback'],
    [false,true,true,'immersive-vr','vr_living_room_fallback'],
  ] as const)('ar=%s vr=%s opaque=%s uses %s',async (ar,vr,opaque,mode,runtime)=>{
    const f=fixture(ar,vr,opaque)
    await vi.waitFor(()=>expect(f.button.hidden).toBe(false))
    expect(f.bridge.setReferenceSpaceType).toHaveBeenCalledWith('local-floor')
    expect(f.draw.sound.unlockFromUserGesture).not.toHaveBeenCalled()
    f.button.onclick!({} as PointerEvent)
    expect(f.draw.sound.unlockFromUserGesture).toHaveBeenCalledOnce()
    expect(f.requestSession).toHaveBeenCalledWith(mode,{
      requiredFeatures:['local-floor'], optionalFeatures:expect.arrayContaining(['plane-detection']),
    })
    await vi.waitFor(()=>expect(f.changed).toHaveBeenCalledWith(runtime))
    f.events.get('sessionend')!()
    expect(f.changed).toHaveBeenLastCalledWith('desktop_sim')
  })
  it('can draw with left controller, without detected planes, then use grip for a desk',()=>{
    const f=fixture(true,true)
    const ray=f.rays[1]!
    const send=(type:string)=>ray.dispatchEvent({type,data:{handedness:'left'}} as never)
    send('connected')
    ray.position.set(-.2,1.14,0)
    const forward=new Vector3(0,0,-1), target=new Vector3()
    function trace(y:number,r:number){
      send('selectstart')
      for(let i=0;i<=66;i++){
        const a=i/66*Math.PI*2
        target.set(r*Math.cos(a),y,-1+r*Math.sin(a)).sub(ray.position).normalize()
        ray.quaternion.setFromUnitVectors(forward,target)
        f.manager.update({} as XRFrame)
      }
      send('selectend')
    }
    trace(0,.71)
    expect(f.draw.pond.getState()?.radius).toBeCloseTo(.71)
    expect(f.tools.left.visible).toBe(true)
    expect(f.tools.right.visible).toBe(false)
    send('squeezestart')
    trace(.78,.28)
    expect(f.draw.desk.position.y).toBe(.78)
    expect(f.draw.pond.visible).toBe(true)
    send('disconnected')
    expect(f.draw.guide.visible).toBe(false)
  })
  it('falls back if the optional planes getter throws',()=>{
    const frame={get detectedPlanes(){throw Error('Feature not granted')}} as unknown as XRFrame
    const aim=new PlaneAim()
    expect(aim.resolve(new Vector3(0,1,0),new Vector3(0,-1,0),false,frame,{} as XRReferenceSpace)).toBe(true)
    expect(aim.point[1]).toBe(0)
    expect(aim.snapped).toBe(false)
  })
})
