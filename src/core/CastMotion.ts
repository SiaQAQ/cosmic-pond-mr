import {Vector3} from 'three'
import {ROD_LENGTH} from '../assets/Handheld'

const CAPACITY=24, SPAN=.080
const limit=(n:number)=>Math.max(0,Math.min(1,n))

/** Sample the real grip and the unflexed end guide, before the animation
 * rotates the rod. Loading or returning the spring cannot cast by itself. */
export class CastMotion {
  private readonly time=new Float64Array(CAPACITY)
  private readonly grip=Array.from({length:CAPACITY},()=>new Vector3())
  private readonly guide=Array.from({length:CAPACITY},()=>new Vector3())
  private readonly start=new Vector3()
  private readonly forward=new Vector3()
  private readonly displacement=new Vector3()
  private readonly delta=new Vector3()
  private readonly last=new Vector3()
  private readonly tip=new Vector3()
  private clock=0
  private count=0
  private next=0
  private atPeak=0
  private advance=0
  private lastSpeed=0
  readonly heading=new Vector3()
  peak=0
  draw=0
  get power(){return .105+.895*limit((this.peak-.43)/2.43)}
  get ready(){return this.peak>=.47 && this.clock-this.atPeak<.107}
  reset(){
    this.clock=this.atPeak=this.next=this.count=this.peak=this.draw=this.lastSpeed=this.advance=0
    this.heading.setScalar(0)
  }
  begin(grip:Vector3,ray:Vector3){
    this.reset()
    this.start.copy(grip)
    this.forward.set(ray.x,0,ray.z)
    if(this.forward.lengthSq()<.001)this.forward.set(0,0,-1)
    this.forward.normalize()
    this.store(grip,ray)
  }
  private store(grip:Vector3,ray:Vector3){
    this.time[this.next]=this.clock
    this.grip[this.next]!.copy(grip)
    this.guide[this.next]!.copy(grip).addScaledVector(ray,ROD_LENGTH)
    this.next=(this.next+1)%CAPACITY
    this.count=Math.min(CAPACITY,this.count+1)
  }
  /** Returns true once the forward stroke is long enough to auto-release.
   * For a short flick, selectend uses the same recent velocity maximum. */
  sample(grip:Vector3,ray:Vector3,dt:number){
    const prev=(this.next+CAPACITY-1)%CAPACITY
    if(!this.count || !(dt>0) || dt>.095 || grip.distanceToSquared(this.grip[prev]!)>.21*.21){
      this.begin(grip,ray)
      return false
    }
    this.clock+=dt
    this.draw=Math.min(.32,Math.max(0,this.delta.subVectors(this.start,grip).dot(this.forward)))
    this.tip.copy(grip).addScaledVector(ray,ROD_LENGTH)
    // Keep at most 80 ms and trim a preceding backswing at the reversal.
    this.displacement.setScalar(0)
    let duration=0,advance=0
    for(let i=0;i<this.count;i++){
      const index=(prev+CAPACITY-i)%CAPACITY
      const age=this.clock-this.time[index]!
      const a=this.last.subVectors(grip,this.grip[index]!).multiplyScalar(.52)
      this.delta.subVectors(this.tip,this.guide[index]!)
      a.addScaledVector(this.delta,.48)
      const along=a.dot(this.forward)
      // Rest samples immediately before the stroke are not part of
      // its velocity. Otherwise high refresh rates underreport peaks.
      if(along<advance-.003 || (advance>.002 && along<=advance+.0001))break
      if(age>=SPAN){
        const w=(SPAN-duration)/Math.max(1e-6,age-duration)
        this.displacement.lerp(a,w)
        duration=SPAN
        break
      }
      this.displacement.copy(a)
      advance=along
      duration=age
    }
    this.store(grip,ray)
    if(this.clock-this.atPeak>=.107)this.peak=0
    const v=this.displacement
    const length=Math.hypot(v.x,v.z),projection=v.dot(this.forward)
    const horizontal=length/Math.max(.001,duration)
    const speed=Math.min(4.5,horizontal)
    if(duration>=.024 && length>=.023 && projection>.41*length && speed>=.47 &&
        (speed>this.peak || this.peak===0)){
      this.peak=speed
      this.atPeak=this.clock
      this.heading.set(v.x/length,0,v.z/length).multiplyScalar(.84)
      this.delta.set(ray.x,0,ray.z).normalize()
      this.heading.addScaledVector(this.delta,.16).normalize()
    }
    const step=this.delta.subVectors(grip,this.grip[prev]!).dot(this.forward)
    this.advance=step<-.001?0:Math.max(0,this.advance+step)
    const falling=speed<this.lastSpeed*.96
    this.lastSpeed=speed
    return this.ready && this.peak>=1.04 && projection>.41*length &&
      (length>=.081 || length>=.052 && (falling || duration>=.074) || this.advance>.098)
  }
}
