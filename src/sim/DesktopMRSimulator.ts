import { PerspectiveCamera, Vector3 } from 'three'
import { HeldTools } from '../assets/Handheld'
import type { Drawing } from '../spatial/Drawing'
import { LivingRoom } from './LivingRoom'
import { DESK_Y } from '../spatial/FloorDeskCircleRecognizer'
import { BOT, TANK, DEX, FIRST_FISH, FishingSession } from '../gameplay/FishingSession'
import { MOON,SUN,RAMEN } from '../gameplay/Voyage'
import { crankTurn } from '../gameplay/FishingLoopEngine'
import { DesktopFishingUI } from '../interface/DesktopFishingUI'

type Gesture='rotate'|'draw'|'pick'|'lift'|'turn'|'move'|'crank'|'cast'|'boop'
export class DesktopMRSimulator {
  readonly room=new LivingRoom()
  readonly tools=new HeldTools()
  readonly camera=new PerspectiveCamera(46,1,.022,30)
  readonly game:FishingSession
  readonly ui:DesktopFishingUI
  private readonly ray=new Vector3()
  private readonly palm=new Vector3()
  private readonly handStart=new Vector3()
  private readonly startPos=new Vector3()
  private readonly focus=new Vector3()
  private readonly pivot=new Vector3()
  private readonly cursor=new Vector3()
  private readonly reel=new Vector3()
  private hideTools=false
  private readonly draw:Drawing
  private readonly canvas:HTMLCanvasElement
  private yaw=0
  private sky=0
  private lastSky=0
  private viewChanging=false
  private pitch=.81
  private distance=2.46
  private mode:Gesture|null=null
  private x=0
  private y=0
  private initialX=0
  private initialY=0
  private pointer=-1
  private moveTime=0
  private selected=-1
  private paint=false
  private hasCursor=false
  private readonly aimRay=new Vector3()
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
        const step=e.deltaY||e.deltaX
        g.wheelTurn(step*(e.deltaMode===0?.012:.30))
      }else if(g.body.phase==='held'){
        g.body.zoom(Math.exp(-e.deltaY*.0012))
      }else{
        this.distance=Math.max(1.16,Math.min(3.9,this.distance*Math.exp(e.deltaY*.00082)))
        this.pose()
      }
    }
    this.floorBtn.onclick=()=>{
      if(this.game.engine.attached)return
      this.changeSurface(false,!this.paint)
    }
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
    if(code==='KeyB'){
      this.end()
      if(g.body.phase==='held') g.send(false)
      else g.recast()
      return
    }
    if(code==='Space'||code==='KeyA'){
      if(this.keyHeld || this.mode) return
      if(code==='KeyA' && g.engine.getPhase()!=='reeling_fight') return
      this.keyHeld=code
      this.press()
      return
    }
    if(code==='ShiftLeft'||code==='ShiftRight') g.engine.braced=true
    if(this.mode || g.body.transferring) return
    if(code==='KeyQ') g.nudge()
    if(code==='KeyG') this.grab()
    if(code==='KeyF') g.liftCatch()
    if(code==='KeyS' || code==='KeyK') this.ui.show('market')
    if(code==='KeyJ')this.ui.show('dex')
    if(g.engine.attached || g.engine.getPhase()==='charging_cast') return
    if(code==='BracketLeft'||code==='BracketRight'){
      if(g.cycle(code==='BracketRight'?1:-1))this.stow()
    }
    if(code==='KeyP'&&!g.catchRecord) this.ui.show('pass')
    if(code==='KeyE') this.ui.show('gear')
    if(code==='KeyR') this.reset()
    if(code==='KeyV') this.top()
    if(code==='KeyT'){
      if(g.body.phase==='held') g.send(true)
      else if(!g.catchRecord) this.summon()
    }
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
  startSound(){this.play()}
  press(){
    const g=this.game,p=g.engine.getPhase()
    if(this.inXR || this.ui.open || g.body.transferring || g.catchRecord) return
    if(p==='idle'){
      if(this.desk) this.changeSurface(false)
      this.play()
      if(g.charge() && this.keyHeld==='Space' && this.hasCursor)g.aimCast(this.camera.position,this.aimRay)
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
    this.game.grab()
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
    const fishRadius=g.body.phase==='dangling'?.30:.22
    if(e.button!==0 || e.shiftKey && p!=='reeling_fight') this.mode='rotate'
    else if(p==='bite_window' || g.body.phase==='lift_wait') this.mode='lift'
    else if(!this.desk && !this.paint && !g.catchRecord && (this.selected<0 || p==='reeling_fight')
      && g.rules.obstacle(c.position,this.ray,g.engine.tunerTier>=2) && g.nudge()) this.mode='boop'
    else if(p==='reeling_fight'){
      this.mode='crank'
      this.moveTime=e.timeStamp
      g.setCranking(true,true)
      this.reel.copy(this.tools.hub).project(c)
      this.reel.x=(1+this.reel.x)*innerWidth/2
      this.reel.y=(1-this.reel.y)*innerHeight/2
      if(Math.hypot(this.x-this.reel.x,this.y-this.reel.y)>innerHeight*.19){
        this.reel.x=innerWidth*.5;this.reel.y=innerHeight*.5
      }
    }else if(g.body.phase==='held'){
      const onFish=g.offset(c.position,this.ray,g.body.position)<.141
      this.mode=this.selected>=BOT && !onFish?'pick':'turn'
    }else if(g.body.canGrab && g.offset(c.position,this.ray,g.body.position)<fishRadius){
      this.mode='move'
    }else if(this.selected>=0) this.mode='pick'
    else if(!this.desk && !this.paint && !this.overhead && !this.keyHeld && g.charge()){
      this.mode='cast'
      this.play()
      g.aimCast(c.position,this.ray)
    }else if(!g.engine.attached && (this.desk || g.canCast) && !this.keyHeld){
      this.mode='draw'
      this.moveAim(e)
      this.draw.start()
    }else this.mode=null
    this.canvas.style.cursor=this.mode==='draw'||this.mode==='cast'?'crosshair':'grabbing'
  }
  private move(e:PointerEvent){
    if(this.inXR || this.ui.open || (this.pointer!==-1 && e.pointerId!==this.pointer)) return
    const g=this.game,c=this.camera
    if(!this.mode){
      if(g.body.phase==='lift_wait' && e.movementY<-4) g.liftCatch()
      if(this.pointer===-1){
        this.makeRay(e)
        this.aimRay.copy(this.ray)
        this.hasCursor=true
        if(g.engine.getPhase()==='charging_cast')g.aimCast(c.position,this.ray)
        if(g.engine.getPhase()==='reeling_fight'){
          this.reel.copy(this.tools.hub).project(c)
          g.setCranking(Math.hypot(e.clientX-(1+this.reel.x)*innerWidth/2,e.clientY-(1-this.reel.y)*innerHeight/2)<innerHeight*.14)
        }
        const hitFish=g.body.canGrab && g.offset(c.position,this.ray,g.body.position)<(g.body.phase==='dangling'?.30:.22)
        const hitDesk=this.draw.desk.visible && g.pickDesk(c.position,this.ray)>=0
        const hitSky=g.rules.obstacle(c.position,this.ray,g.engine.tunerTier>=2)||g.canCast&&g.rules.target(c.position,this.ray)>=0
        this.canvas.style.cursor=hitFish || hitDesk || hitSky?'pointer':'crosshair'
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
    }else if(this.mode==='cast'){
      this.makeRay(e)
      g.aimCast(c.position,this.ray)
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
      if(!g.hook()) g.liftCatch()
    }else if(this.mode==='crank'){
      if(dy<-9) g.liftCatch()
      const r=this.reel
      if(Math.hypot(e.clientX-r.x,e.clientY-r.y)>14){
        const prev=Math.atan2(this.y-r.y,this.x-r.x)
        const now=Math.atan2(e.clientY-r.y,e.clientX-r.x)
        const delta=crankTurn(prev,now)
        if(delta> -1.35 && delta<1.35)g.pointerTurn(delta,(e.timeStamp-this.moveTime)*.001)
        this.moveTime=e.timeStamp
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
    if(this.mode==='cast'){
      this.play()
      g.cast(c.position,this.ray)
    }
    if(this.mode==='lift' && !g.hook()) g.liftCatch()
    if(this.mode==='move'){
      if(!this.moved) g.grab()
      else{
        const pick=g.pickDesk(c.position,this.ray,false)
        g.dragging=false
        g.send(pick===TANK)
      }
    }
    if(this.mode==='pick' && !this.moved){
      const target=this.selected
      if(target===DEX)this.ui.show('dex')
      else if(target===BOT || target===TANK && !g.catchRecord) this.ui.show('market')
      else if(g.catchRecord && target===TANK) g.send(true)
      else if(target>=FIRST_FISH) g.take(target-FIRST_FISH)
      else this.ui.show(target)
    }
    if(this.mode==='draw'){
      this.moveAim(e)
      if(this.moved){
        this.draw.finish()
        if(this.paint)this.changeSurface(false)
      }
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
    if(this.mode==='cast'&&this.game.engine.getPhase()==='charging_cast')this.game.clearInput()
    if(this.mode==='crank')this.game.setCranking(false)
    this.pointer=-1
    this.mode=null
    this.game.dragging=false
    this.canvas.style.cursor='crosshair'
    this.draw.cancel()
  }
  showTools() {
    if(this.inXR) return
    const base=!this.hideTools && !this.overhead
    const onLine=this.game.body.onLine
    this.tools.left.visible=base && (!this.game.autoPlaced || this.game.body.phase==='held' || onLine)
    this.tools.right.visible=base && (!this.desk && !this.game.autoPlaced || onLine)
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
  private changeSurface(desk:boolean,paint=false) {
    this.desk=desk
    this.paint=paint
    this.hasCursor=false
    this.showTools()
    this.floorBtn.setAttribute('aria-pressed',String(paint||this.overhead&&!desk))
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
    this.hasCursor=false
    this.floorBtn.setAttribute('aria-pressed',String(this.paint||this.overhead&&!this.desk))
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
    this.draw.pond.openOrMovePond([0,0,0],1.07,this.game.workshop.state.selectedPond)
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
  update(){
    if(this.inXR)return
    if(this.game.draw.pond.travelling || this.viewChanging){
      this.viewChanging=this.game.draw.pond.travelling
      this.pose()
    }
    this.palmPose()
  }
  private palmPose(){
    if(this.game.body.phase!=='held' || this.game.dragging) return
    const c=this.camera,hand=this.tools.left, u=Math.min(1,this.game.body.time/.22)
    this.palm.set(this.draw.desk.visible?-.259:-.054,-.098+.061*Math.sin(u*Math.PI),-.739)
      .applyQuaternion(c.quaternion).add(c.position)
    hand.position.lerpVectors(this.handStart,this.palm,u*u*(3-2*u))
  }
  private pose(){
    const c=this.camera, t=this.tools
    const q=this.game.rules.worldId,u=this.draw.pond.morph.progress
    const target=this.overhead||this.game.autoPlaced?0:q===MOON?1:q===SUN?.384:q===RAMEN?.25:0
    this.sky=this.lastSky+(target-this.lastSky)*u*u*(3-2*u)
    if(u===1)this.lastSky=this.sky
    const pitch=this.pitch-this.sky*.142
    const fov=2*Math.atan((.4245+this.sky*.0935)*Math.max(1,1.3/c.aspect))*180/Math.PI
    if(c.fov!==fov){c.fov=fov;c.updateProjectionMatrix()}
    const yaw=this.yaw, dy=Math.sin(pitch), dz=Math.cos(pitch)
    // Compose about the floor centre, with room below for the tools.
    const angle=this.pitch-.108*Math.cos(this.pitch)/.69
    const distance=this.distance+this.sky*.285
    const h=distance*Math.cos(angle)
    c.position.set(Math.sin(yaw)*h,distance*Math.sin(angle),Math.cos(yaw)*h).add(this.pivot)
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
    for(let i=0;i<2;i++){
      const hand=i?t.right:t.left
      const l=hand===t.left
      if(l && this.game.body.phase==='held' && !this.game.dragging){
        this.handStart.set(-horizontal,-halfY*(aspect<1.17?.57:.644),-reach).applyQuaternion(c.quaternion).add(c.position)
        this.palmPose()
        hand.quaternion.copy(c.quaternion)
        hand.rotateZ(-.61)
        hand.rotateX(-.42)
        continue
      }
      hand.position.set(l?-horizontal:horizontal,-halfY*(aspect<1.17?.57:.644),-reach)
      hand.position.applyQuaternion(c.quaternion).add(c.position)
      hand.quaternion.copy(c.quaternion)
      hand.rotateZ(l?-.231:.101)
      hand.rotateY(l?.162:-.327)
      hand.rotateX(l?-.27:-.485)
    }
  }
}
