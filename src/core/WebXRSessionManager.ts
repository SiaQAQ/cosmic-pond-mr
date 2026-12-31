import { Vector3, type WebGLRenderer, type XRTargetRaySpace, type XRGripSpace } from 'three'
import type { XRRuntimeMode } from '../types/contracts'
import { ROD_PITCH, type HeldTools } from '../assets/Handheld'
import type { Drawing } from '../spatial/Drawing'

import type { FishingSession } from '../gameplay/FishingSession'
import { XRFishingInput, type TriggerAction } from './XRFishingInput'

class HandInput {
  readonly grip?:XRGripSpace
  readonly fingertip=new Vector3()
  trackedFinger=false
  action:TriggerAction='none'
  readonly ray:XRTargetRaySpace
  source?:XRInputSource
  desk=false
  pressed=false
  constructor(renderer:WebGLRenderer,i:number,session:WebXRSessionManager) {
    this.ray=renderer.xr.getController(i)
    this.grip=renderer.xr.getControllerGrip?.(i)
    this.ray.addEventListener('connected',e=>{this.source=e.data})
    this.ray.addEventListener('disconnected',()=>{
      if(session.pointer===this) session.resetPointer()
      session.fishing?.disconnect(this)
      this.action='none'
      this.source=undefined
      this.desk=this.pressed=false
    })
    this.ray.addEventListener('squeezestart',()=>{this.desk=true;session.fishing?.squeeze(this,true)})
    this.ray.addEventListener('squeezeend',()=>{this.desk=false;session.fishing?.squeeze(this,false)})
    this.ray.addEventListener('selectstart',()=>{
      if(this.pressed || !this.ray.visible) return
      this.pressed=true
      this.action=session.fishing?.triggerStart(this)??'draw'
    })
    this.ray.addEventListener('selectend',()=>{
      this.pressed=false
      if(this.action==='draw' && session.pointer===this) session.drawing.finish(this.source)
      else session.fishing?.triggerEnd(this)
      this.action='none'
    })
  }
}

export class WebXRSessionManager {
  private readonly hands: HandInput[]
  readonly fishing?:XRFishingInput
  private readonly direction=new Vector3()
  private readonly origin=new Vector3()
  private mode:'immersive-ar'|'immersive-vr'|null=null
  pointer?:HandInput
  readonly drawing:Drawing
  private renderer:WebGLRenderer
  private tools:HeldTools
  private button:HTMLButtonElement
  private fail:(message:string)=>void

  constructor(renderer:WebGLRenderer, tools:HeldTools, drawing:Drawing, button:HTMLButtonElement,
    change:(mode:XRRuntimeMode)=>void, fail:(message:string)=>void, game?:FishingSession, unlock?:()=>void) {
    if(game) this.fishing=new XRFishingInput(game)
    this.drawing=drawing
    this.renderer=renderer
    this.tools=tools
    this.button=button
    this.fail=fail
    renderer.xr.enabled=true
    renderer.xr.setReferenceSpaceType('local-floor')
    this.hands=[new HandInput(renderer,0,this),new HandInput(renderer,1,this)]
    renderer.xr.addEventListener('sessionstart',()=>{
      this.resetPointer()
      this.fishing?.reset()
      change(this.mode==='immersive-ar' && renderer.xr.getEnvironmentBlendMode()!=='opaque'
        ? 'mr_passthrough':'vr_living_room_fallback')
    })
    renderer.xr.addEventListener('sessionend',()=>{
      this.resetPointer()
      this.fishing?.reset()
      change('desktop_sim')
      this.button.disabled=false
    })
    button.onclick=()=>{
      if(unlock) unlock()
      else drawing.sound.unlockFromUserGesture()
      void this.enter()
    }
    void this.check()
  }

  private async check() {
    const xr=navigator.xr
    if(!xr) return
    if(await xr.isSessionSupported('immersive-ar').catch(()=>false)) this.mode='immersive-ar'
    else if(await xr.isSessionSupported('immersive-vr').catch(()=>false)) this.mode='immersive-vr'
    if(!this.mode) return
    this.button.textContent=this.mode==='immersive-ar'?'进入 MR 开塘':'进入 VR 客厅'
    this.button.hidden=false
  }

  private async enter() {
    if(!this.mode || !navigator.xr) return
    this.button.disabled=true
    let session:XRSession|undefined
    try {
      session=await navigator.xr.requestSession(this.mode,{
        requiredFeatures:['local-floor'],
        optionalFeatures:['plane-detection','bounded-floor','hand-tracking'],
      })
      await this.renderer.xr.setSession(session)
    } catch {
      if(session) await session.end().catch(()=>{})
      this.button.disabled=false
      this.fail('未能进入头显模式，可在浏览器允许空间权限后重试')
    }
  }

  resetPointer(){
    this.pointer=undefined
    this.drawing.cancel()
  }

  update(frame:XRFrame,dt=1/72) {
    const left=this.tools.left,right=this.tools.right
    left.visible=right.visible=false
    let pointer:HandInput|undefined,main:HandInput|undefined,aux:HandInput|undefined
    for(let i=0;i<this.hands.length;i++){
      const hand=this.hands[i]!
      if(!hand.source || !hand.ray.visible) continue
      const l=hand.source.handedness==='left'
      const model=l?left:right
      hand.trackedFinger=false
      if(hand.source.hand && frame.getJointPose){
        const index=hand.source.hand.get('index-finger-tip')
        const space=this.renderer.xr.getReferenceSpace()
        const tip=index && space && frame.getJointPose(index,space)
        if(tip){
          hand.fingertip.copy(tip.transform.position)
          hand.trackedFinger=true
        }
      }
      if(l) aux=hand
      else main=hand
      const pose=hand.source.gripSpace && hand.grip?.visible?hand.grip:hand.ray
      model.visible=true
      model.position.copy(pose.position)
      model.quaternion.copy(hand.ray.quaternion)
      model.rotateX(l?-.47:-ROD_PITCH+(ROD_PITCH-.47)*this.tools.handMix)
      if(!pointer || l) pointer=hand
    }
    if(this.pointer!==pointer) this.resetPointer()
    this.pointer=pointer
    const allow=this.fishing?.update(aux,main,dt)??true
    if(!allow){
      if(this.drawing.drawing) this.drawing.cancel()
      else if(this.fishing && !this.fishing.pointing) this.drawing.guide.visible=false
      return
    }
    if(!pointer) return
    const ray=pointer.ray
    this.direction.set(0,0,-1).applyQuaternion(ray.quaternion)
    const desk=pointer.desk || !!pointer.source?.gamepad?.buttons[4]?.pressed
    if(this.drawing.aimAt(ray.position,this.direction,desk,frame,this.renderer.xr.getReferenceSpace())){
      if(pointer.pressed && pointer.action==='draw' && !this.drawing.drawing) this.drawing.start()
      if(!this.drawing.drawing && !desk && this.drawing.pond.visible){
        this.drawing.guide.visible=false
        return
      }
      if(pointer.source?.handedness==='left' && this.tools.tuner.root.visible)
        this.origin.set(0,.165*this.tools.tunerMix,0).applyQuaternion(left.quaternion).add(left.position)
      else this.origin.copy(ray.position).addScaledVector(this.direction,.085)
      this.drawing.showRay(this.origin)
    }
  }
}
