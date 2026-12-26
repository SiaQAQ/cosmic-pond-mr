import {
  AlwaysStencilFunc, CircleGeometry, Group, Mesh, MeshBasicMaterial, ReplaceStencilOp, RingGeometry, Vector3,
} from 'three'
import { ShroomlightReef } from '../assets/ShroomlightReef'
import { PastelPortalRimShader } from '../shaders/PondShaders'
import { clockTime, floorLevel } from '../shaders/ToyFlatCelShader'
import { pondRadius } from './FloorDeskCircleRecognizer'
import type { ActivePondWindowState, IStencilPondWindow, PondWorldId, Vec3Tuple } from '../types/contracts'

export class StencilPondWindow extends Group implements IStencilPondWindow {
  readonly reef=new ShroomlightReef()
  private readonly rim=PastelPortalRimShader()
  private readonly from=new Vector3()
  private readonly target=new Vector3()
  private radius=1
  private startRadius=0
  private progress=1
  private readonly worldId='shroomlight_reef'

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
    if(id!==this.worldId) throw new RangeError('This build contains the Shroomlight reef only.')
  }
  getState():ActivePondWindowState|null {
    return this.visible ? {id:'pond',worldId:this.worldId,radius:this.radius,center:[this.target.x,this.target.y,this.target.z],
      openProgress:this.progress,morphProgress:1} : null
  }
  update(dt:number) {
    if(!this.visible) return
    this.progress=Math.min(1,this.progress+dt/.45)
    const t=this.progress, s=1-(1-t)**3
    this.position.lerpVectors(this.from,this.target,t*t*(3-2*t))
    const r=Math.max(.001,this.startRadius+(this.radius-this.startRadius)*s+this.radius*.045*Math.sin(t*Math.PI)*t)
    this.scale.set(r,1,r)
    this.rim.uniforms.uRadius!.value=r
    floorLevel.value=this.position.y
    this.reef.update(clockTime.value)
  }
}
