import type { Vector3 } from 'three'
import type { PondWorldId } from '../types/contracts'
import { FloorDeskCircleRecognizer, surfaceAt } from './FloorDeskCircleRecognizer'
import { DrawGuide } from './DrawGuide'
import { PlaneAim } from './PlaneAim'
import { StencilPondWindow } from './StencilPondWindow'
import { FocusMode } from '../shaders/FocusMode'
import { DeskAquarium } from '../assets/DeskAquarium'
import { ToyComedyAudioSynth } from '../audio/ToyComedyAudioSynth'

export class Drawing {
  readonly pond=new StencilPondWindow()
  readonly focus=new FocusMode()
  readonly desk=new DeskAquarium(this.focus.uniforms)
  readonly guide=new DrawGuide()
  readonly sound=new ToyComedyAudioSynth()
  readonly aim=new PlaneAim()
  worldId:PondWorldId='shroomlight_reef'
  maxRadius=1.35
  onPlaced?:(desk:boolean)=>void
  onRejected?:(message:string)=>void
  private stroke=new FloorDeskCircleRecognizer()
  drawing=false
  private snapped=false
  private hit=false
  private notify:(message:string)=>void
  constructor(notify:(message:string)=>void){this.notify=notify}

  aimAt(o:Vector3,d:Vector3,desk:boolean,frame?:XRFrame,space?:XRReferenceSpace|null) {
    this.hit=this.drawing ? this.aim.project(o,d,this.stroke.height) : this.aim.resolve(o,d,desk,frame,space)
    if(this.hit && this.drawing) this.stroke.appendPoint(this.aim.point)
    this.guide.visible=this.hit
    return this.hit
  }

  pointAt(target:Vector3) {
    this.aim.point[0]=target.x
    this.aim.point[1]=target.y
    this.aim.point[2]=target.z
    this.hit=true
  }
  showRay(o:Vector3,panel=false) {
    if(this.hit) this.guide.update(o,this.aim.point,this.drawing?this.stroke:null,panel)
  }

  start() {
    if(!this.hit || this.drawing) return
    this.snapped=this.aim.snapped
    this.stroke.beginStroke(this.aim.point,surfaceAt(this.aim.point[1]))
    this.drawing=true
  }

  finish(source?:XRInputSource) {
    if(!this.drawing) return
    this.drawing=false
    const result=this.stroke.finishStroke(this.snapped)
    if(!result.accepted){
      const help=result.reason==='too_small'?'再画大一点，试试半径 22 厘米以上的圈':'让起点和终点再靠近一点'
      this.notify(help)
      this.onRejected?.(help)
      return
    }
    if(result.surface==='floor_pond') this.pond.openOrMovePond(result.center,Math.min(this.maxRadius,result.radius),this.worldId)
    else this.desk.place(result.center,result.radius)
    if(source?.handedness==='left') this.sound.left=source
    this.sound.playPortalBubbleOpen()
    this.onPlaced?.(result.surface==='desk_aquarium')
  }

  cancel() {
    this.hit=false
    this.drawing=false
    this.guide.visible=false
  }
  update(dt:number){
    this.pond.update(dt)
    this.desk.update(dt)
  }
}
