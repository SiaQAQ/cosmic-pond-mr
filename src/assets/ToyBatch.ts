import {
  BufferAttribute, BufferGeometry, Matrix4, Mesh, Vector4, type ShaderMaterial,
} from 'three'
import { ToyFlatCelShader } from '../shaders/ToyFlatCelShader'

const fields=['position','normal','tint','detail','axes'] as const
const sizes=[3,3,4,4,9] as const

/** A palette of rigid local transforms lets dissimilar meshes share one draw.
 * Submeshes are only packed on creation or an inventory change. The hot path
 * updates matrices and scalar state in place, never vertex or index storage. */
export class ToyBatch extends Mesh<BufferGeometry,ShaderMaterial> {
  private readonly transforms:Matrix4[]
  private readonly states:Vector4[]
  readonly capacity:number
  private readonly limit:number
  constructor(items:readonly BufferGeometry[],fish:boolean,submerged:boolean,capacity=items.length,gear=false) {
    const geometry=new BufferGeometry()
    const material=ToyFlatCelShader(submerged,fish,true)
    super(geometry,material)
    this.frustumCulled=false
    this.renderOrder=submerged?2:3
    this.capacity=capacity
    const dynamic=items.length===0
    // The boxy toaster uses split face normals. Its 548 triangles need
    // 1,044 distinct vertices even though the round fish use fewer than 550.
    const verts=dynamic ? capacity*1050 : items.reduce((s,g)=>s+g.getAttribute('position').count,0)
    this.limit=dynamic ? capacity*550*3 : items.reduce((s,g)=>s+g.index!.count,0)
    for(let i=0;i<fields.length;i++){
      geometry.setAttribute(fields[i]!,new BufferAttribute(new Float32Array(verts*sizes[i]!),sizes[i]!))
    }
    geometry.setAttribute('slot',new BufferAttribute(new Float32Array(verts),1))
    geometry.setIndex(new BufferAttribute(new Uint16Array(this.limit),1))
    this.transforms=Array.from({length:capacity},()=>new Matrix4())
    this.states=Array.from({length:capacity},()=>new Vector4(0,0,1,1))
    material.defines.SLOT_COUNT=capacity
    if(gear) material.defines.GEAR=1
    material.uniforms.uParts={value:this.transforms}
    material.uniforms.uStates={value:this.states}
    this.pack(items)
  }
  pack(items:readonly BufferGeometry[]){
    if(items.length>this.capacity) throw RangeError('Too many toys in one batch')
    const g=this.geometry
    const index=g.index!
    const slots=g.getAttribute('slot')
    let vertex=0,offset=0
    for(let k=0;k<items.length;k++){
      const src=items[k]!, n=src.getAttribute('position').count, count=src.index!.count
      if(offset+count>this.limit || vertex+n>slots.count) throw RangeError('Toy exceeds reserved buffer')
      for(let j=0;j<fields.length;j++){
        const key=fields[j]!, out=g.getAttribute(key)
        const attr=src.getAttribute(key)
        if(attr) out.array.set(attr.array,vertex*out.itemSize)
        out.needsUpdate=true
      }
      slots.array.fill(k,vertex,vertex+n)
      for(let i=0;i<count;i++) index.setX(offset++,vertex+src.index!.getX(i))
      vertex+=n
    }
    slots.needsUpdate=index.needsUpdate=true
    g.setDrawRange(0,offset)
    this.visible=offset>0
  }
  pose(i:number,matrix:Matrix4,phase=0,squash=0,tier=1) {
    this.transforms[i]!.copy(matrix)
    this.states[i]!.set(phase,squash,1,tier)
  }
  hide(i:number) {this.states[i]!.z=0}
}
