import {
  AlwaysStencilFunc, CircleGeometry, Group, Mesh, MeshBasicMaterial, ReplaceStencilOp, RingGeometry, Vector3,
} from 'three'
import { PondMorphTransition } from './PondMorphTransition'
import { ShroomlightReef } from '../assets/ShroomlightReef'
import { STAGE_BY_ID } from '../gameplay/Angling'
import { PastelPortalRimShader } from '../shaders/PondShaders'
import { clockTime, floorLevel } from '../shaders/ToyFlatCelShader'
import { pondRadius } from './FloorDeskCircleRecognizer'
import { POND_WORLD_IDS, type ActivePondWindowState, type IStencilPondWindow, type PondWorldId, type Vec3Tuple } from '../types/contracts'

export class StencilPondWindow extends Group implements IStencilPondWindow {
  readonly reef=new ShroomlightReef()
  private readonly rim=PastelPortalRimShader()
  private readonly from=new Vector3()
  private readonly target=new Vector3()
  private radius=1
  private startRadius=0
  private progress=1
  readonly morph=new PondMorphTransition()
  get travelling(){return this.morph.progress<1}
  private worldId:PondWorldId='shroomlight_reef'

  constructor() {
    super()
    this.name='Single stencil pond'
    this.visible=false
    const aperture=new Mesh(new CircleGeometry(1,128).rotateX(-Math.PI/2),new MeshBasicMaterial({
      colorWrite:false,depthWrite:false,stencilWrite:true,stencilRef:1,
      stencilFunc:AlwaysStencilFunc,stencilZPass:ReplaceStencilOp,
    }))
    aperture.renderOrder=1
    const halo=new Mesh(new RingGeometry(.97,1.03,128).rotateX(-Math.PI/2),this.rim)
    halo.position.y=.003
    halo.renderOrder=3
    this.add(aperture,this.reef,halo)
  }

  openOrMovePond(center:Vec3Tuple,radius:number,worldId:PondWorldId) {
    this.switchPondWorld(worldId)
    this.target.fromArray(center)
    if(!this.visible) this.position.copy(this.target)
    this.from.copy(this.position)
    this.startRadius=this.visible?this.scale.x:0
    this.radius=pondRadius(radius)
    this.progress=0
    this.visible=true
    this.update(0)
    this.reef.ripple(0,0)
  }
  switchPondWorld(id:PondWorldId) {
    if(!POND_WORLD_IDS.includes(id)) throw new RangeError('Unknown pond world: '+id)
    if(this.worldId===id) return
    this.worldId=id
    this.reef.prepare(id)
    if(this.visible){
      this.morph.start()
      this.reef.ripple(0,0)
    }else this.arrive()
  }
  private arrive(){
    this.reef.arrive()
    const stage=STAGE_BY_ID.get(this.worldId)!
    this.rim.uniforms.uRimA!.value.fromArray(stage.rimA)
    this.rim.uniforms.uRimB!.value.fromArray(stage.rimB)
  }
  getState():ActivePondWindowState|null {
    return this.visible ? {id:'pond',worldId:this.worldId,radius:this.radius,center:[this.target.x,this.target.y,this.target.z],
      openProgress:this.progress,morphProgress:this.morph.progress} : null
  }
  update(dt:number) {
    if(!this.visible) return
    this.progress=Math.min(1,this.progress+dt/.45)
    if(this.morph.update(dt)) this.arrive()
    this.reef.wash(this.morph.progress)
    const t=this.progress, s=1-(1-t)**3
    this.position.lerpVectors(this.from,this.target,t*t*(3-2*t))
    const bounce=this.morph.scale
    const r=Math.max(.001,(this.startRadius+(this.radius-this.startRadius)*s+this.radius*.045*Math.sin(t*Math.PI)*t)*bounce)
    this.scale.set(r,1,r)
    this.rim.uniforms.uRadius!.value=r
    floorLevel.value=this.position.y
    this.reef.update(clockTime.value)
  }
}
