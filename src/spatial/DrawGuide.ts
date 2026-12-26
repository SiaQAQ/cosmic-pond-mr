import {
  BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, RingGeometry,
  DoubleSide, Vector3, type BufferAttribute,
} from 'three'
import { type FloorDeskCircleRecognizer } from './FloorDeskCircleRecognizer'
import type { Vec3Tuple } from '../types/contracts'

// The recognizer keeps all samples. The guide draws at most 192 evenly
// spaced chords through that polyline, leaving both endpoints intact.
const STROKE_SEGMENTS=192

// A single dynamic ribbon batches the ray and stroke. Width is in metres.
export class DrawGuide extends Group {
  private geo = new BufferGeometry()
  private pos:BufferAttribute
  private readonly cursor=new Mesh(new RingGeometry(.021,.034,28).rotateX(-Math.PI/2),
    new MeshBasicMaterial({color:0xfff1a6,side:DoubleSide}))
  private n=0
  private readonly v=new Vector3()
  private readonly normal=new Vector3()
  constructor(){
    super()
    const max=(STROKE_SEGMENTS+96)*6
    this.pos=new Float32BufferAttribute(new Float32Array(max*3),3)
    const colors=new Float32Array(max*3)
    for(let i=0;i<max;i++){
      colors[i*3]=i%12<6?.35:1
      colors[i*3+1]=i%12<6?1:.76
      colors[i*3+2]=i%12<6?.88:.81
    }
    this.geo.setAttribute('position',this.pos)
    this.geo.setAttribute('color',new Float32BufferAttribute(colors,3))
    const strip=new Mesh(this.geo,new MeshBasicMaterial({vertexColors:true,side:DoubleSide}))
    strip.frustumCulled=false
    strip.renderOrder=this.cursor.renderOrder=3
    this.add(strip,this.cursor)
    this.visible=false
  }

  private line(x:number,y:number,z:number,X:number,Y:number,Z:number,width:number,ray=false){
    const norm=this.normal.set(0,ray?0:1,ray?1:0)
    const v=this.v.set(X-x,Y-y,Z-z).cross(norm).normalize().multiplyScalar(width)
    this.pos.setXYZ(this.n++,x-v.x,y-v.y,z-v.z)
    this.pos.setXYZ(this.n++,X-v.x,Y-v.y,Z-v.z)
    this.pos.setXYZ(this.n++,X+v.x,Y+v.y,Z+v.z)
    this.pos.setXYZ(this.n++,X+v.x,Y+v.y,Z+v.z)
    this.pos.setXYZ(this.n++,x+v.x,y+v.y,z+v.z)
    this.pos.setXYZ(this.n++,x-v.x,y-v.y,z-v.z)
  }

  update(o:Vector3,aim:Vec3Tuple,stroke:FloorDeskCircleRecognizer|null) {
    this.visible=true
    this.n=0
    this.cursor.position.fromArray(aim)
    this.cursor.position.y+=.012
    const count=Math.min(96,Math.ceil(o.distanceTo(this.cursor.position)/.049))
    const dx=(aim[0]-o.x)/count,dy=(aim[1]+.01-o.y)/count,dz=(aim[2]-o.z)/count
    for(let i=0;i<count;i++){
      this.line(o.x+i*dx,o.y+i*dy,o.z+i*dz,o.x+(i+.59)*dx,o.y+(i+.59)*dy,o.z+(i+.59)*dz,.0034,true)
    }
    if(stroke){
      const a=stroke.points,y=stroke.height+.008
      const segments=Math.min(STROKE_SEGMENTS,stroke.count-1)
      let last=0
      for(let j=1;j<=segments;j++){
        const next=3*Math.round(j*(stroke.count-1)/segments)
        this.line(a[last]!,y,a[last+2]!,a[next]!,y,a[next+2]!,.009)
        last=next
      }
    }
    this.pos.needsUpdate=true
    this.geo.setDrawRange(0,this.n)
  }
}
