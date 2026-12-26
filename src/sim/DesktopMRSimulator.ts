import { PerspectiveCamera, Vector3 } from 'three'
import { HeldTools } from '../assets/Handheld'
import type { Drawing } from '../spatial/Drawing'
import { LivingRoom } from './LivingRoom'
import { DESK_Y } from '../spatial/FloorDeskCircleRecognizer'
import { BOT, TANK, FIRST_FISH, FishingSession } from '../gameplay/FishingSession'
import { crankTurn } from '../gameplay/FishingLoopEngine'
import { DesktopFishingUI } from '../interface/DesktopFishingUI'

type Gesture='rotate'|'draw'|'pick'|'lift'|'turn'|'move'|'crank'
export class DesktopMRSimulator {
  readonly room=new LivingRoom()
  readonly tools=new HeldTools()
  readonly camera=new PerspectiveCamera(46,1,.022,30)
  readonly game:FishingSession
  readonly ui:DesktopFishingUI
  private readonly ray=new Vector3()
  private readonly startPos=new Vector3()
  private readonly focus=new Vector3()
  private readonly pivot=new Vector3()
  private readonly cursor=new Vector3()
  private readonly reel=new Vector3()
  private hideTools=false
  private readonly draw:Drawing
  private readonly canvas:HTMLCanvasElement
  private yaw=0
  private pitch=.81
  private distance=2.46
  private mode:Gesture|null=null
  private x=0
  private y=0
  private initialX=0
  private initialY=0
  private pointer=-1
  private selected=-1
  private moved=false
  private keyHeld=''
  private play:()=>void
  private desk=false
  private overhead=false
  private inXR=false
  private readonly floorBtn=document.querySelector<HTMLButtonElement>('#floor')!
  private readonly deskBtn=document.querySelector<HTMLButtonElement>('#desk')!
  private readonly topBtn=document.querySelector<HTMLButtonElement>('#overhead')!
  get atDesk(){return this.desk}

  constructor(draw:Drawing, canvas:HTMLCanvasElement, play:()=>void) {
    this.draw=draw
    this.canvas=canvas
    this.play=play
    this.game=new FishingSession(draw,this.tools,this.camera)
    this.ui=new DesktopFishingUI(this)
    this.reset()
    canvas.oncontextmenu=e=>e.preventDefault()
    canvas.onpointerdown=e=>this.down(e)
    canvas.onpointermove=e=>this.move(e)
    canvas.onpointerup=e=>this.up(e)
    canvas.onlostpointercapture=canvas.onpointercancel=()=>{
      if(this.pointer!==-1) this.end()
    }
    canvas.onwheel=e=>{
      e.preventDefault()
      if(this.mode || this.inXR || this.ui.open) return
      const g=this.game
      if(g.engine.getPhase()==='reeling_fight'){
        g.manualDelta+=Math.min(.94,Math.abs(e.deltaY||e.deltaX)*(e.deltaMode===0?.008:.18))
      }else if(g.body.phase==='held'){
        g.body.zoom(Math.exp(-e.deltaY*.0012))
      }else{
        this.distance=Math.max(1.16,Math.min(3.9,this.distance*Math.exp(e.deltaY*.00082)))
        this.pose()
      }
    }
    this.floorBtn.onclick=()=>this.changeSurface(false)
    this.deskBtn.onclick=()=>this.changeSurface(true)
    this.topBtn.onclick=()=>this.top()
    document.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>this.reset()
    window.addEventListener('keydown',e=>this.keyDown(e))
    window.addEventListener('keyup',e=>{
      if(this.inXR) return
      if(e.code==='ShiftLeft'||e.code==='ShiftRight') this.game.engine.braced=false
      if(e.code===this.keyHeld){
        e.preventDefault()
        this.keyHeld=''
        this.release()
      }
    })
    window.addEventListener('blur',()=>{
      if(this.inXR) return
      this.keyHeld=''
      this.end()
      this.ui.cancel()
    })
  }
  private keyDown(e:KeyboardEvent){
    const g=this.game,code=e.code
    if(this.inXR || this.ui.open || e.altKey || e.ctrlKey || e.metaKey) return
    if(code==='Space'||code==='KeyA') e.preventDefault()
    if(e.repeat) return
    if(code==='Escape'){this.end();g.clearInput();return}
    if(code==='KeyB'){this.end();g.recast();return}
    if(code==='Space'||code==='KeyA'){
      if(this.keyHeld || this.mode) return
      if(code==='KeyA' && g.engine.getPhase()!=='reeling_fight') return
      this.keyHeld=code
      this.press()
      return
    }
    if(code==='ShiftLeft'||code==='ShiftRight') g.engine.braced=true
    if(this.mode || g.body.transferring) return
    if(code==='KeyG') this.grab()
    if(code==='KeyF') g.send(true)
    if(code==='KeyS') g.send(false)
    if(g.engine.attached || g.engine.getPhase()==='charging_cast') return
    if(code==='KeyE') this.ui.show()
    if(code==='KeyR') this.reset()
    if(code==='KeyV') this.top()
    if(code==='KeyT') this.summon()
    if(code==='KeyD') this.changeSurface(!this.desk)
    if(code==='KeyH') {this.hideTools=!this.hideTools;this.showTools()}
    if(code==='ArrowRight' || code==='ArrowLeft') {
      const by=code==='ArrowRight'?.14:-.14
      if(g.body.phase==='held') g.body.rotate(by,0)
      else {this.yaw+=by;this.pose()}
    }
    if((code==='Equal' || code==='Minus') && g.canCast) {
      const state=this.draw.pond.getState()
      if(state) this.draw.pond.openOrMovePond(state.center,Math.min(this.draw.maxRadius,state.radius+(code==='Equal'?.08:-.08)),state.worldId)
    }
  }
  press(){
    const g=this.game,p=g.engine.getPhase()
    if(this.inXR || this.ui.open || g.body.transferring || g.catchRecord) return
    if(p==='idle'){
      if(this.desk) this.changeSurface(false)
      this.play()
      g.charge()
    }else if(p==='bite_window'){
      g.hook()
    }else if(p==='reeling_fight') g.motorHeld=true
  }
  release(){
    if(this.inXR) return
    this.game.motorHeld=false
    if(this.game.engine.getPhase()==='charging_cast') this.game.cast()
  }
  grab(){
    if(this.game.body.phase==='held') this.game.release()
    else this.game.grab()
  }
  private makeRay(e:PointerEvent){
    this.ray.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2,.5)
      .unproject(this.camera).sub(this.camera.position).normalize()
  }
  private down(e:PointerEvent){
    if(this.inXR || this.pointer!==-1 || this.ui.open || this.game.body.transferring) return
    const g=this.game,p=g.engine.getPhase(),c=this.camera
    this.pointer=e.pointerId
    this.canvas.setPointerCapture(this.pointer)
    this.initialX=this.x=e.clientX
    this.initialY=this.y=e.clientY
    this.moved=false
    this.makeRay(e)
    this.selected=g.pickDesk(c.position,this.ray)
    if(e.button!==0 || e.shiftKey && p!=='reeling_fight') this.mode='rotate'
    else if(p==='bite_window') this.mode='lift'
    else if(p==='reeling_fight'){
      this.mode='crank'
      this.reel.copy(this.tools.hub).project(c)
      this.reel.x=(1+this.reel.x)*innerWidth/2
      this.reel.y=(1-this.reel.y)*innerHeight/2
      if(Math.hypot(this.x-this.reel.x,this.y-this.reel.y)>innerHeight*.19){
        this.reel.x=innerWidth*.5;this.reel.y=innerHeight*.5
      }
    }else if(g.body.phase==='held'){
      this.mode=this.selected>=BOT?'pick':'turn'
    }else if(g.body.canGrab && g.offset(c.position,this.ray,g.body.position)<.22){
      this.mode='move'
    }else if(this.selected>=0) this.mode='pick'
    else if(!g.engine.attached && (this.desk || g.canCast) && !this.keyHeld){
      this.mode='draw'
      this.moveAim(e)
      this.draw.start()
    }else this.mode=null
    this.canvas.style.cursor=this.mode==='draw'?'crosshair':'grabbing'
  }
  private move(e:PointerEvent){
    if(this.inXR || this.ui.open || (this.pointer!==-1 && e.pointerId!==this.pointer)) return
    const g=this.game,c=this.camera
    if(!this.mode){
      if(this.pointer===-1 && this.draw.desk.visible){
        this.makeRay(e)
        this.canvas.style.cursor=g.pickDesk(c.position,this.ray)>=0?'pointer':'crosshair'
      }
      return
    }
    if(Math.hypot(e.clientX-this.initialX,e.clientY-this.initialY)>6) this.moved=true
    const dx=e.clientX-this.x,dy=e.clientY-this.y
    if(this.mode==='rotate'){
      this.yaw-=dx*.006
      this.pitch=Math.max(.29,Math.min(1.56,this.pitch+dy*.006))
      this.overhead=false
      this.showTools()
      this.topBtn.setAttribute('aria-pressed','false')
      this.pose()
    }else if(this.mode==='turn'){
      g.body.rotate(dx*.014,dy*.012)
    }else if(this.mode==='move' && this.moved){
      if(!g.dragging){
        if(!g.grab()) return
        g.dragging=true
        g.showDesk()
      }
      this.makeRay(e)
      const distance=c.position.distanceTo(g.tankPoint)*.87
      this.cursor.copy(c.position).addScaledVector(this.ray,distance)
      g.body.dragTo(this.cursor)
    }else if(this.mode==='lift' && this.initialY-e.clientY>17){
      g.hook()
    }else if(this.mode==='crank'){
      const r=this.reel
      if(Math.hypot(e.clientX-r.x,e.clientY-r.y)>14){
        const prev=Math.atan2(this.y-r.y,this.x-r.x)
        const now=Math.atan2(e.clientY-r.y,e.clientX-r.x)
        g.manualDelta+=Math.abs(crankTurn(prev,now))
      }
    }else if(this.mode==='draw' || this.mode==='pick' && this.moved && this.desk && g.body.phase!=='held'){
      this.mode='draw'
      this.moveAim(e)
      if(!this.draw.drawing) this.draw.start()
    }
    this.x=e.clientX
    this.y=e.clientY
  }

  private up(e:PointerEvent){
    if(e.pointerId!==this.pointer) return
    const g=this.game,c=this.camera
    this.makeRay(e)
    if(this.mode==='lift') g.hook()
    if(this.mode==='move'){
      if(!this.moved) g.grab()
      else{
        const pick=g.pickDesk(c.position,this.ray,false)
        g.dragging=false
        if(pick===BOT || pick===TANK) g.send(pick===TANK)
        else {g.body.velocity.setScalar(0);g.release()}
      }
    }
    if(this.mode==='pick' && !this.moved){
      const target=this.selected
      if(g.catchRecord && target>=BOT) g.send(target!==BOT)
      else if(target===BOT) g.chat()
      else if(target>=FIRST_FISH) g.take(target-FIRST_FISH)
      else this.ui.show(target)
    }
    if(this.mode==='draw'){
      this.moveAim(e)
      if(this.moved) this.draw.finish()
      else{
        this.draw.cancel()
        const pond=this.draw.pond
        const hit=this.draw.aim.point
        if(this.desk){
          this.summon()
        }else if(Math.hypot(hit[0]-pond.position.x,hit[2]-pond.position.z)<=pond.scale.x*1.05){
          this.play()
          if(g.charge()) g.cast(c.position,this.ray)
        }
      }
    }
    this.end()
  }
  private moveAim(e:PointerEvent){
    const c=this.camera
    this.makeRay(e)
    if(this.draw.aimAt(c.position,this.ray,this.desk)) {
      this.startPos.set(0,.141,0).applyQuaternion(this.tools.left.quaternion).add(this.tools.left.position)
      this.draw.showRay(this.startPos)
    }
  }
  private end(){
    this.pointer=-1
    this.mode=null
    this.game.dragging=false
    this.canvas.style.cursor='crosshair'
    this.draw.cancel()
  }
  showTools() {
    if(this.inXR) return
    const base=!this.hideTools && !this.overhead
    this.tools.left.visible=base && (!this.game.autoPlaced || this.game.body.phase==='held')
    this.tools.right.visible=base && !this.desk && !this.game.autoPlaced
    this.pose()
  }
  summon(){
    if(this.overhead) this.top()
    this.changeSurface(true)
    this.game.showDesk(true)
    this.ui.refresh()
  }
  stow(){
    this.game.hideDesk()
    this.changeSurface(false)
  }
  private changeSurface(desk:boolean) {
    this.desk=desk
    this.showTools()
    this.floorBtn.setAttribute('aria-pressed',String(!desk))
    this.deskBtn.setAttribute('aria-pressed',String(desk))
    if(desk && !this.overhead && this.camera.position.y<DESK_Y+.4){
      this.pitch=.81
      this.distance=2.46
      this.pose()
    }
    this.ui.refresh()
  }
  private top() {
    this.overhead=!this.overhead
    this.showTools()
    if(this.overhead) this.pivot.copy(this.draw.pond.position)
    this.topBtn.setAttribute('aria-pressed',String(this.overhead))
    this.pitch=this.overhead?1.535:.81
    this.distance=this.overhead?2.54:2.46
    this.pose()
  }
  reset() {
    this.end()
    this.overhead=false
    this.topBtn.setAttribute('aria-pressed','false')
    this.yaw=0
    this.pitch=.81
    this.distance=2.46
    this.pivot.set(0,0,0)
    this.hideTools=false
    this.changeSurface(false)
    this.draw.pond.visible=false
    this.draw.desk.visible=false
    this.draw.pond.openOrMovePond([0,0,0],1.07,'shroomlight_reef')
    this.tools.right.visible=this.tools.left.visible=true
    this.pose()
    this.game.recenter(false)
  }
  enterXR(passthrough:boolean) {
    this.end()
    this.inXR=true
    this.keyHeld=''
    this.ui.cancel()
    if(this.ui.open) document.querySelector<HTMLDialogElement>('#workshop')!.close()
    this.room.visible=!passthrough
    this.draw.pond.visible=this.draw.desk.visible=false
    this.tools.left.visible=this.tools.right.visible=false
    this.camera.position.set(0,0,0)
    this.camera.quaternion.identity()
    this.game.recenter(true)
  }
  leaveXR() {
    this.inXR=false
    this.room.visible=true
    this.reset()
    this.resize()
  }
  resize() {
    if(this.inXR) return
    this.camera.aspect=innerWidth/innerHeight
    this.camera.fov=2*Math.atan(.4245*Math.max(1,1.3/this.camera.aspect))*180/Math.PI
    this.camera.updateProjectionMatrix()
    this.ui.refresh()
    this.pose()
  }
  private pose(){
    const c=this.camera, t=this.tools
    const yaw=this.yaw, dy=Math.sin(this.pitch), dz=Math.cos(this.pitch)
    // Compose about the floor centre, with room below for the tools.
    const angle=this.pitch-.108*Math.cos(this.pitch)/.69
    const h=this.distance*Math.cos(angle)
    c.position.set(Math.sin(yaw)*h,this.distance*Math.sin(angle),Math.cos(yaw)*h).add(this.pivot)
    this.focus.copy(c.position)
    this.focus.y-=dy
    this.focus.x-=Math.sin(yaw)*dz
    this.focus.z-=Math.cos(yaw)*dz
    c.lookAt(this.focus)
    c.updateMatrixWorld()
    const aspect=c.aspect
    const reach=aspect<1.17?.72:.67
    const halfY=reach*Math.tan(c.fov*Math.PI/360)
    const horizontal=halfY*aspect*(aspect<1.17?.61:.649)
    for(const hand of [t.left,t.right]){
      const l=hand===t.left
      if(l && this.game.body.phase==='held' && !this.game.dragging){
        hand.position.set(this.draw.desk.visible?-.259:-.054,-.098,-.739).applyQuaternion(c.quaternion).add(c.position)
        hand.quaternion.copy(c.quaternion)
        hand.rotateZ(-.61)
        hand.rotateX(-.42)
        continue
      }
      hand.position.set(l?-horizontal:horizontal,-halfY*(aspect<1.17?.57:.644),-reach)
      hand.position.applyQuaternion(c.quaternion).add(c.position)
      hand.quaternion.copy(c.quaternion)
      hand.rotateZ(l?-.231:.211)
      hand.rotateY(l?.162:-.19)
      hand.rotateX(l?-.27:-.045)
    }
  }
}
