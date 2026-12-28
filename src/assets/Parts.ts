import {
  BoxGeometry, BufferGeometry, CylinderGeometry, Euler, Float32BufferAttribute, Matrix3, Matrix4,
  Quaternion, SphereGeometry, TorusGeometry, Vector3, type BufferAttribute,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const CREAM=0xfff5dc, INK=0x433951, MINT=0x86e1c9, PINE=0x309d98, GOLD=0xffcc5d, ROSE=0xff888a
export const Paint = { plain:0, belly:1, eye:2, mushroom:3, planet:4, star:5, leaf:6, glass:7, bean:8, toast:9, lips:10, podium:11, float:12, reel:13 } as const
const up = new Vector3(0,1,0)

/** Bake modelling primitives into one opaque, vertex-coloured draw per toy.
 * Local coordinates survive batching for the iris, cap dots and other painted details. */
export class Parts {
  // Optional per-part inverse transpose for analytic, round silhouettes at
  // inspection distances. Static world geometry keeps the smaller vertex layout.
  readonly rounded:boolean
  private axes: number[]=[]
  constructor(rounded=false){ this.rounded=rounded }
  private xyz: number[] = []
  private normals: number[] = []
  private color: number[] = []
  private details: number[] = []
  private indices: number[] = []
  private transform = new Matrix4()
  private normal = new Matrix3()
  private rot = new Quaternion()
  private v = new Vector3()
  private p = new Vector3()
  private scale = new Vector3()
  private euler = new Euler()

  get triangles() { return this.indices.length/3 }

  private bake(g: BufferGeometry, color: number, tag: number) {
    const start=this.xyz.length/3
    const a=g.getAttribute('position') as BufferAttribute, n=g.getAttribute('normal') as BufferAttribute
    this.normal.getNormalMatrix(this.transform)
    for (let i=0;i<a.count;i++) {
      const v=this.v.fromBufferAttribute(a,i)
      this.details.push(v.x,v.y,v.z,tag)
      if(this.rounded) this.axes.push(...this.normal.elements)
      v.applyMatrix4(this.transform)
      this.xyz.push(v.x,v.y,v.z)
      v.fromBufferAttribute(n,i).applyNormalMatrix(this.normal)
      this.normals.push(v.x,v.y,v.z)
      this.color.push((color>>16)/255,((color>>8)&255)/255,(color&255)/255,.90+.10*v.y)
    }
    const ids=g.index
    if (ids) for (let k=0;k<ids.count;k++) this.indices.push(start+ids.getX(k))
    else for (let k=0;k<a.count;k++) this.indices.push(start+k)
    g.dispose()
    return this
  }

  part(g: BufferGeometry,c: number,x: number,y: number,z: number,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,tag=0) {
    this.rot.setFromEuler(this.euler.set(rx,ry,rz))
    this.transform.compose(this.p.set(x,y,z),this.rot,this.scale.set(sx,sy,sz))
    return this.bake(g,c,tag)
  }

  ball(c:number,x:number,y:number,z:number,rx:number,ry=rx,rz=rx,s=8,h=5,tag=0,ax=0,ay=0,az=0) {
    const shell=this.rounded ? 1/(Math.cos(Math.PI/s)*Math.cos(.5*Math.PI/h)) : 1
    return this.part(new SphereGeometry(shell,s,h),c,x,y,z,rx,ry,rz,ax,ay,az,this.rounded?tag+20:tag)
  }

  box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,r=0,ax=0,ay=0,az=0,tag=0) {
    return this.part(r ? new RoundedBoxGeometry(w,h,d,1,r) : new BoxGeometry(w,h,d),c,x,y,z,1,1,1,ax,ay,az,tag)
  }

  stick(c:number,x:number,y:number,z:number,X:number,Y:number,Z:number,r:number,end=r,segments=8,caps=true,tag=0) {
    const v=this.v.set(X-x,Y-y,Z-z)
    const length=v.length()
    this.rot.setFromUnitVectors(up,v.normalize())
    this.transform.compose(this.p.set((x+X)/2,(y+Y)/2,(z+Z)/2),this.rot,this.scale.set(1,length,1))
    return this.bake(new CylinderGeometry(end,r,1,segments,1,!caps),c,tag)
  }

  ring(c:number,x:number,y:number,z:number,r:number,t:number,ax=0,ay=0,az=0,s=12,h=4) {
    return this.part(new TorusGeometry(r,t,h,s),c,x,y,z,1,1,1,ax,ay,az)
  }

  geometry() {
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    g.setAttribute('normal',new Float32BufferAttribute(this.normals,3))
    g.setAttribute('tint',new Float32BufferAttribute(this.color,4))
    g.setAttribute('detail',new Float32BufferAttribute(this.details,4))
    if(this.rounded) g.setAttribute('axes',new Float32BufferAttribute(this.axes,9))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    return g
  }
}
