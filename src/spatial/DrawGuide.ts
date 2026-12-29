import {
  BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial,
  DoubleSide, Vector3, type BufferAttribute,
} from 'three'
import { type FloorDeskCircleRecognizer } from './FloorDeskCircleRecognizer'
import type { Vec3Tuple } from '../types/contracts'

// One dynamic ribbon for the ray, its cursor and up to 192 stroke chords.
// The reticle faces the controller on panels and lies flat when drawing.
const STROKE_SEGMENTS=192,RAY_SEGMENTS=80,RING_SEGMENTS=24
export class DrawGuide extends Group {
  private geo = new BufferGeometry()
  private pos:BufferAttribute
  private n=0
  private readonly axis=new Vector3()
  private readonly ray=new Vector3()
  private readonly across=new Vector3()
  private readonly ringUp=new Vector3()
  private readonly normal=new Vector3()
  private readonly cursor=new Vector3()
  private readonly last=new Vector3()
  private readonly point=new Vector3()
  constructor(){
    super()
    const max=(STROKE_SEGMENTS+RAY_SEGMENTS+RING_SEGMENTS)*6
    this.pos=new Float32BufferAttribute(new Float32Array(max*3),3)
    const colors=new Float32Array(max*3)
    for(let i=0;i<max;i++){
      const cursor=i<6*RING_SEGMENTS
      colors[i*3]=cursor?1:i%12<6?.35:1
      colors[i*3+1]=cursor?.84:i%12<6?1:.52
      colors[i*3+2]=cursor?.36:i%12<6?.88:.75
    }
    this.geo.setAttribute('position',this.pos)
    this.geo.setAttribute('color',new Float32BufferAttribute(colors,3))
    const strip=new Mesh(this.geo,new MeshBasicMaterial({vertexColors:true,side:DoubleSide}))
    strip.frustumCulled=false
    strip.renderOrder=5
    this.add(strip)
    this.visible=false
  }
  private line(x:number,y:number,z:number,X:number,Y:number,Z:number,v:Vector3){
    this.pos.setXYZ(this.n++,x-v.x,y-v.y,z-v.z)
    this.pos.setXYZ(this.n++,X-v.x,Y-v.y,Z-v.z)
    this.pos.setXYZ(this.n++,X+v.x,Y+v.y,Z+v.z)
    this.pos.setXYZ(this.n++,X+v.x,Y+v.y,Z+v.z)
    this.pos.setXYZ(this.n++,x+v.x,y+v.y,z+v.z)
    this.pos.setXYZ(this.n++,x-v.x,y-v.y,z-v.z)
  }
  update(o:Vector3,aim:Vec3Tuple,stroke:FloorDeskCircleRecognizer|null,panel=false){
    this.visible=true
    this.n=0
    const c=this.cursor.fromArray(aim),n=this.normal,d=this.ray.subVectors(c,o)
    const distance=d.length()
    if(panel && distance>.001){
      n.copy(d).normalize()
      c.addScaledVector(n,-.009)
    }else{
      c.y+=.012
      n.set(0,1,0)
    }
    const tangent=this.across.set(0,Math.abs(n.y)>.93?0:1,Math.abs(n.y)>.93?1:0).cross(n).normalize()
    this.ringUp.crossVectors(n,tangent)
    const r=panel?.012:.028,prev=this.last.copy(c).addScaledVector(tangent,r)
    for(let i=1;i<=RING_SEGMENTS;i++){
      const a=i*Math.PI*2/RING_SEGMENTS
      const next=this.point.copy(c).addScaledVector(tangent,r*Math.cos(a)).addScaledVector(this.ringUp,r*Math.sin(a))
      this.line(prev.x,prev.y,prev.z,next.x,next.y,next.z,this.axis.subVectors(next,prev).cross(n).normalize().multiplyScalar(panel?.003:.0055))
      prev.copy(next)
    }
    const count=Math.max(1,Math.min(RAY_SEGMENTS,Math.ceil(distance/.043)))
    d.subVectors(c,o).multiplyScalar(1/count)
    // An angled ribbon stays visible when either hand points along -Z.
    const edge=this.axis.set(.38,1,.29).cross(d).normalize().multiplyScalar(.0027)
    for(let i=0;i<count;i++){
      this.line(o.x+i*d.x,o.y+i*d.y,o.z+i*d.z,o.x+(i+.66)*d.x,o.y+(i+.66)*d.y,o.z+(i+.66)*d.z,edge)
    }
    if(stroke){
      const a=stroke.points,y=stroke.height+.008
      const segments=Math.min(STROKE_SEGMENTS,stroke.count-1)
      let last=0
      for(let j=1;j<=segments;j++){
        const next=3*Math.round(j*(stroke.count-1)/segments)
        edge.set(a[next+2]!-a[last+2]!,0,a[last]!-a[next]!).normalize().multiplyScalar(.009)
        this.line(a[last]!,y,a[last+2]!,a[next]!,y,a[next+2]!,edge)
        last=next
      }
    }
    this.pos.needsUpdate=true
    this.geo.setDrawRange(0,this.n)
  }
}
