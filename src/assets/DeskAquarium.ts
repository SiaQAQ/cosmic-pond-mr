import { CREAM, GOLD, MINT, Parts, PINE, ROSE } from './Parts'
import { CircleGeometry, Matrix4, Object3D, Vector3 } from 'three'
import type { CaughtFishInstance } from '../types/contracts'
import { SPECIES } from '../gameplay/Angling'
import { focusUniforms } from '../shaders/FocusMode'
import { DeskPreview } from './DeskPreview'
import { ToyBatch } from './ToyBatch'
import { BoopBot } from './BoopBot'
import { fishGeometry } from './ProceduralToyFishBuilder'

/** Face points towards +Z. Artwork shares the BoopBot atlas. */
export function collectionTerminal(){
  const b=new Parts(true)
  b.stick(MINT,0,0,-.055,0,0,-.012,.086,.129,28)
  b.stick(CREAM,0,0,-.012,0,0,.032,.13,.119,32,false)
  b.stick(PINE,0,0,.032,0,0,.04,.119,.105,32,false)
  b.part(new CircleGeometry(1,32),0xffffff,0,0,.0401,.105,.105,1,0,0,0,19)
  b.stick(PINE,.006,.097,-.02,.051,.157,-.03,.007,.004,6,false)
  b.ball(GOLD,.051,.158,-.03,.018,.018,.018,7,4)
  for(const s of [-1,1]){
    b.ball(s<0?MINT:ROSE,.123*s,-.025,-.002,.021,.036,.027,6,4,0,0,0,.29*s)
    b.ball(PINE,.051*s,-.111,-.003,.023,.02,.025,6,3)
  }
  return b.geometry()
}

export class DeskAquarium extends DeskPreview {
  readonly bot=new BoopBot()
  readonly reader=new Object3D()
  readonly terminal=collectionTerminal()
  private readonly cabinets:ToyBatch
  private readonly botPose=new Matrix4()
  readonly school=new ToyBatch([],true,false,8)
  readonly fishPositions=Array.from({length:8},()=>new Vector3())
  readonly knobs=Array.from({length:3},(_,i)=>new Vector3(Math.sin((i-1)*.321)*.265,.065,Math.cos((i-1)*.321)*.265))
  private readonly local=Array.from({length:8},()=>new Vector3())
  private readonly size=new Float32Array(8)
  private readonly shiny=new Uint8Array(8)
  private readonly pose=new Object3D()
  private readonly offset=new Vector3()
  private time=0
  count=0
  constructor(values=focusUniforms()){
    super(values)
    this.name='Desk aquarium'
    this.bot.position.set(-.397,.246,-.01)
    this.bot.rotation.y=.27
    this.reader.position.set(.409,.248,-.01)
    this.reader.rotation.set(-.26,-.27,0,'YXZ')
    // Keep the two pose nodes for hit testing, and draw both terminals and
    // the opaque aquarium as a single mesh. Glass and swimming fish stay separate.
    const robot=this.bot.body
    this.bot.remove(robot)
    this.remove(this.base)
    this.cabinets=new ToyBatch([this.base.geometry,robot.geometry,this.terminal],false,false)
    this.cabinets.material.defines.BOT_SCREEN=1
    this.cabinets.material.defines.DESK_FOCUS=this.school.material.defines.DESK_FOCUS=1
    this.cabinets.material.uniforms.uFocusDim=this.school.material.uniforms.uFocusDim=values.uFocusDim
    this.cabinets.material.uniforms.uFace=robot.material.uniforms.uFace!
    this.cabinets.material.uniforms.uFaceAtlas=robot.material.uniforms.uFaceAtlas!
    this.add(this.bot,this.reader,this.cabinets,this.school)
    this.cabinets.pose(0,this.botPose)
    this.updateCabinets()
  }

  fill(records:readonly CaughtFishInstance[], fedIds?:Readonly<Record<string,number>>) {
    const models=records.map((fish,i)=>{
      const def=SPECIES.get(fish.speciesId)!
      const fed=fedIds?.[fish.instanceId]??0
      const boost=1+fed*.11
      this.shiny[i]=fish.quirk==='shiny_pastel'?2:1
      this.size[i]=Math.min(.060,(.031+.011*fish.weightKg/def.baseWeightKg)*boost)*(def.bodyArchetype==='capsule_eel'?.74:1)
      return fishGeometry(def)
    })
    this.school.pack(models)
    this.count=records.length
  }
  faceViewer(camera:Vector3) {
    this.rotation.y=Math.atan2(camera.x-this.position.x,camera.z-this.position.z)
  }
  readerScreen(out:Vector3){
    return this.reader.localToWorld(out.set(0,0,.04))
  }
  private updateCabinets(){
    this.bot.updateMatrix()
    this.bot.body.updateMatrix()
    this.cabinets.pose(1,this.botPose.multiplyMatrices(this.bot.matrix,this.bot.body.matrix))
    this.reader.position.y=.248+.016*Math.sin(this.time*2.35+.85)
    this.reader.rotation.z=.052*Math.sin(this.time*1.93)
    this.reader.updateMatrix()
    this.cabinets.pose(2,this.reader.matrix)
  }
  worldPoint(local:Vector3,out:Vector3){
    return out.copy(local).multiplyScalar(this.scale.x).applyQuaternion(this.quaternion).add(this.position)
  }
  update(dt:number){
    super.update(dt)
    if(!this.visible) return
    this.time+=dt
    this.bot.update(dt)
    this.updateCabinets()
    // Counter-rotating loops in two water layers. Pair separation keeps
    // neighbouring specimens from travelling inside one another.
    for(let i=0;i<this.count;i++){
      const p=this.local[i]!
      const a=i*2.4+this.time*(i%2?-1:1)*(.51+.065*i)
      const r=.111+.018*Math.sin(this.time*.81+2.25*i)
      p.set(r*Math.cos(a),.214+.047*Math.sin(this.time*1.14+i*1.68),r*Math.sin(a))
    }
    for(let i=0;i<this.count;i++){
      const p=this.local[i]!
      for(let j=i+1;j<this.count;j++){
        const q=this.local[j]!
        const delta=this.offset.subVectors(p,q)
        const d=delta.length()
        if(d>0 && d<.087){
          delta.multiplyScalar((.087-d)*.5/d)
          p.add(delta)
          q.sub(delta)
        }
      }
      p.y=Math.max(.157,Math.min(.271,p.y))
      const r=Math.max(1,Math.hypot(p.x,p.z)/.132)
      p.x/=r
      p.z/=r
      this.pose.position.copy(p)
      this.pose.scale.setScalar(this.size[i]!)
      this.pose.rotation.set(-.28+.09*Math.sin(this.time*2+i),Math.atan2(-p.z,p.x)+(i%2?Math.PI:0),.08*Math.sin(i+this.time),'YXZ')
      this.pose.updateMatrix()
      this.school.pose(i,this.pose.matrix,this.time*6.6+i,0,this.shiny[i]!)
      this.worldPoint(p,this.fishPositions[i]!)
    }
  }
}
