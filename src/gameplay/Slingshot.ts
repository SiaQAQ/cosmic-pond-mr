import type { Vector3 } from 'three'
import type { Vec3Tuple } from '../types/contracts'
import type { Point } from '../types/contracts-m35'
import type { AirPocket } from './PondGimmicks'

export const WATER_DEPTH=.09
const EDGE=.967, REST=.809, TIP_RADIUS=.022
const clamp01=(n:number)=>Math.min(1,Math.max(0,n))
const copy=(to:Point,p:Vec3Tuple)=>{to[0]=p[0];to[1]=p[1];to[2]=p[2]}

/** A steady grip is a half-power point cast. In XR time contributes
 * no power. On a monitor a key or button reaches a fixed plateau. */
export function drawPower(seconds:number,drawBack:number,physical=false){
  if(physical)return .50+.50*clamp01(drawBack/.245)
  const u=clamp01(seconds/1.39)
  return .09+.91*u*u*(3-2*u)
}

/** The horizontal projection of a fast cast depends only on measured
 * velocity and azimuth. A raised wrist does not lengthen this shot. */
export function swingSight(out:Point,c:Vec3Tuple,r:number,o:Vector3,d:Vector3,power:number){
  const reach=Math.max(.08,Math.hypot(c[0]-o.x,c[2]-o.z)+r*2.18*(power-.5))
  out[0]=o.x+d.x*reach
  out[1]=c[1]
  out[2]=o.z+d.z*reach
}

/**
 * Project a direction onto a neutral (half power) sight plane. No fish,
 * quest target or bubble positions participate. A raised wrist over P4
 * changes the sight to a vertical plane through the centre of the pond.
 */
export function castSight(out:Point,c:Vec3Tuple,r:number,o:Vector3,d:Vector3,sky:boolean,power:number){
  const dx=c[0]-o.x,dz=c[2]-o.z,range=Math.hypot(dx,dz)
  const flat=Math.hypot(d.x,d.z),dot=dx*d.x+dz*d.z
  const plane=dot>1e-4?range*range/dot:0
  if(sky && plane>0 && plane*flat<range+1.9*r && o.y+d.y*plane>c[1]+.102){
    // Sweep from the near side to the far side as the sling tightens.
    // Pitch gives high lobs slightly more reach. There is no ray lock.
    // A downward sight converges nearer on the vertical plane. The guide
    // can otherwise extend past a low pocket when standing at the rim.
    const extra=r*(1.72*(power-.5)+.19*clamp01(4*d.y)-.23*clamp01(-4*d.y))
    const depth=plane*Math.max(.28,1+extra/Math.max(.05,range))
    out[0]=o.x+d.x*depth
    out[1]=Math.min(c[1]+2.9,Math.max(c[1]+.101,o.y+d.y*depth))
    out[2]=o.z+d.z*depth
    return
  }
  // Use the physical floor intersection while looking at the water.
  // Approaching the horizon, saturate smoothly a little beyond centre.
  const length=Math.max(.0001,flat), knee=range+.38*r
  const projected=Math.max(0,o.y-c[1])*length/Math.max(.00001,-d.y)
  const distance=projected<=knee?projected:knee+.11*r*(1-Math.exp(-(projected-knee)/(.11*r)))
  const t=distance/length
  out[0]=o.x+t*d.x
  out[1]=c[1]
  out[2]=o.z+t*d.z
}

/** Exactly one trajectory for the candy guide, collision tests and float.
 * No per-frame arrays, casts against the scene or forced target IDs.
 * H denotes height above the linear chord at t=.5. */
export class Slingshot {
  readonly start:Point=[0,0,0]
  readonly raw:Point=[0,0,0]
  readonly edge:Point=[0,0,0]
  readonly end:Point=[0,0,0]
  private readonly scan:Point=[0,0,0]
  private height=0
  private cut=1
  orb=-1
  rim=false
  rimAt=1
  duration=.58

  solve(from:Vec3Tuple,sight:Vec3Tuple,c:Vec3Tuple,r:number,power:number,pockets?:AirPocket[],swing=false){
    copy(this.start,from)
    const raw=this.raw,edge=this.edge,end=this.end
    const sx=Number.isFinite(sight[0])?sight[0]:c[0],sz=Number.isFinite(sight[2])?sight[2]:c[2]
    const dx=sx-from[0],dz=sz-from[2],dist=Math.hypot(dx,dz)
    const water=c[1]-WATER_DEPTH
    raw[1]=water
    if(pockets && sight[1]>c[1]+.10 && Number.isFinite(sight[1])){
      // A stream of physically higher, longer arcs as power increases.
      // Half power passes through the sight plane, never the sphere centre
      // unless it lies on this path. Keep a positive downward acceleration.
      const u=.77-.25*power-.144*clamp01((sight[1]-c[1])*.71)
      raw[0]=from[0]+dx/u
      raw[2]=from[2]+dz/u
      const chord=from[1]+(water-from[1])*u
      this.height=Math.max(.083,(sight[1]-chord)/(4*u*(1-u))+(power-.5)*.49)
    }else{
      const boost=swing?0:r*2.18*(power-.5)
      const reach=Math.max(-.12*r,dist+boost)
      raw[0]=dist<.001?sx:from[0]+dx/dist*reach
      raw[2]=dist<.001?sz-boost:from[2]+dz/dist*reach
      this.height=swing?.135+.39*power:.194+.113*power+Math.max(0,from[1]-water-.90)*.255
    }
    this.orb=-1
    this.rim=false
    this.rimAt=this.cut=1
    this.duration=.465+.212*power
    copy(edge,raw)
    if(pockets){
      for(let i=0;i<pockets.length;i++){
        const pocket=pockets[i]!
        if(pocket.visible && pocket.radius>=.06)this.sweep(pocket,i)
      }
    }
    if(this.orb>=0){
      this.arc(end,this.cut)
      this.duration*=.66+.34*this.cut
      return
    }
    const x=raw[0]-c[0],z=raw[2]-c[2],span=Math.hypot(x,z)
    if(span<=r*EDGE){copy(end,raw);return}
    const k=r/span
    this.rim=true
    edge[0]=c[0]+x*k*EDGE;edge[1]=c[1]+.045;edge[2]=c[2]+z*k*EDGE
    end[0]=c[0]+x*k*REST;end[1]=water;end[2]=c[2]+z*k*REST
    if(pockets){
      // A missed high lob can meet a second pocket on the way to the lip.
      for(let i=0;i<pockets.length;i++){
        const pocket=pockets[i]!
        if(pocket.visible && pocket.radius>=.06)this.sweep(pocket,i)
      }
      if(this.orb>=0){
        this.arc(end,this.cut)
        this.rim=false
        this.duration*=.66+.34*this.cut
        return
      }
    }
    this.rimAt=this.duration/(this.duration+.234)
    this.duration+=.234
  }

  private arc(out:Point,t:number){
    const a=this.start,b=this.edge
    out[0]=a[0]+(b[0]-a[0])*t
    out[1]=a[1]+(b[1]-a[1])*t+this.height*4*t*(1-t)
    out[2]=a[2]+(b[2]-a[2])*t
  }
  private distance(t:number,p:Vector3){
    const v=this.scan
    this.arc(v,t)
    const x=v[0]-p.x,y=v[1]-p.y,z=v[2]-p.z
    return x*x+y*y+z*z
  }
  /** Sweep short chords then bisect on the parabola itself. This finds
   * the first contact even for very small pockets and dropped frames. */
  private sweep(b:AirPocket,id:number){
    const p=b.center,v=this.scan,rr=(b.radius+TIP_RADIUS)**2
    let x=this.start[0],y=this.start[1],z=this.start[2],lo=0
    for(let n=1;n<=48 && lo<this.cut;n++){
      const t=Math.min(n/48,this.cut)
      this.arc(v,t)
      const dx=v[0]-x,dy=v[1]-y,dz=v[2]-z
      const f=clamp01(((p.x-x)*dx+(p.y-y)*dy+(p.z-z)*dz)/Math.max(1e-10,dx*dx+dy*dy+dz*dz))
      const qx=x+dx*f-p.x,qy=y+dy*f-p.y,qz=z+dz*f-p.z
      x=v[0];y=v[1];z=v[2]
      if(qx*qx+qy*qy+qz*qz<=rr+.001){
        let hi=lo+(t-lo)*f
        if(this.distance(hi,p)<=rr){
          for(let j=0;j<12;j++){
            const mid=(lo+hi)*.5
            if(this.distance(mid,p)<=rr)hi=mid
            else lo=mid
          }
          this.cut=hi
          this.orb=id
          return
        }
      }
      lo=t
    }
  }
  sample(out:Point,u:number){
    if(u<=this.rimAt){this.arc(out,this.cut*u/this.rimAt);return}
    const t=(u-this.rimAt)/(1-this.rimAt),a=this.edge,b=this.end
    out[0]=a[0]+(b[0]-a[0])*t
    out[1]=a[1]+(b[1]-a[1])*t+.39*t*(1-t)
    out[2]=a[2]+(b[2]-a[2])*t
  }
}
