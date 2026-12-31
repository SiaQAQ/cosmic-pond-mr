import { Vector3 } from 'three'

/** One free, world-space hook with a moving, inextensible tether.
 * Work in metres and seconds. Moving the guide changes the constraint,
 * never the position of the observer. No frame history is allocated. */
export class HookPendulum {
  readonly length=.28
  readonly hook=new Vector3()
  readonly velocity=new Vector3()
  private readonly previous=new Vector3()
  private readonly pivot=new Vector3()
  private readonly radial=new Vector3()
  private readonly travel=new Vector3()

  reset(tip:Vector3,minY:number){
    this.previous.copy(tip)
    this.hook.copy(tip)
    this.hook.y-=this.length
    this.velocity.setScalar(0)
    this.constrain(tip,minY)
  }
  private constrain(pivot:Vector3,minY:number) {
    const n=this.radial.subVectors(this.hook,pivot)
    if(n.lengthSq()<1e-10)n.set(0,-1,0)
    n.setLength(this.length)
    if(pivot.y+n.y<minY){
      // The ground can support the catch. Move around the circle of
      // intersection, keeping the taut length even at a very low rod angle.
      const rise=Math.min(this.length,minY-pivot.y)
      const reach=Math.sqrt(Math.max(0,this.length*this.length-rise*rise))
      n.y=0
      if(n.lengthSq()<1e-10)n.set(-1,0,0)
      n.setLength(reach)
      n.y=rise
      if(this.velocity.y<0)this.velocity.y=0
    }
    this.hook.copy(pivot).add(n)
    this.hook.y=Math.max(minY,this.hook.y)
    n.multiplyScalar(1/this.length)
  }
  step(tip:Vector3,minY:number,dt:number){
    const t=Math.min(.09,Math.max(0,dt))
    if(t<1e-5 || this.previous.distanceToSquared(tip)>1){
      // A reference-space reset must not throw the fish across the room.
      if(t<1e-5)this.constrain(tip,minY)
      else this.reset(tip,minY)
      this.previous.copy(tip)
      return
    }
    const count=Math.ceil(t*180),h=t/count,drag=Math.exp(-2.28*h)
    this.travel.subVectors(tip,this.previous).multiplyScalar(1/t).clampLength(0,4)
    for(let i=1;i<=count;i++){
      this.pivot.lerpVectors(this.previous,tip,i/count)
      this.velocity.y-=9.81*h
      this.velocity.multiplyScalar(drag)
      this.hook.addScaledVector(this.velocity,h)
      this.constrain(this.pivot,minY)
      // Cancel only radial velocity relative to the moving guide. Leave
      // tangential momentum intact so the fish lags, crosses and settles.
      const n=this.radial
      this.velocity.addScaledVector(n,this.travel.dot(n)-this.velocity.dot(n)).clampLength(0,4)
    }
    this.previous.copy(tip)
  }
}
