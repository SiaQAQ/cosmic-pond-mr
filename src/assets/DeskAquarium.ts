import { Object3D, Vector3 } from 'three'
import type { CaughtFishInstance } from '../types/contracts'
import { SPECIES } from '../gameplay/Angling'
import { DeskPreview } from './DeskPreview'
import { ToyBatch } from './ToyBatch'
import { BoopBot } from './BoopBot'
import { fishGeometry } from './ProceduralToyFishBuilder'

export class DeskAquarium extends DeskPreview {
  readonly bot=new BoopBot()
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
  constructor(){
    super()
    this.name='Desk aquarium'
    this.bot.position.set(-.397,.246,-.01)
    this.bot.rotation.y=.27
    this.add(this.bot,this.school)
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
  faceViewer(camera:Vector3,botAtRight:boolean) {
    this.rotation.y=Math.atan2(camera.x-this.position.x,camera.z-this.position.z)
    this.bot.position.x=botAtRight?.397:-.397
    this.bot.rotation.y=botAtRight?-.27:.27
  }
  worldPoint(local:Vector3,out:Vector3){
    return out.copy(local).multiplyScalar(this.scale.x).applyQuaternion(this.quaternion).add(this.position)
  }
  update(dt:number){
    super.update(dt)
    if(!this.visible) return
    this.time+=dt
    this.bot.update(dt)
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
