import { AlwaysStencilFunc, EqualStencilFunc, InstancedMesh, Mesh, ReplaceStencilOp, type Object3D } from 'three'
import { expect,it } from 'vitest'
import { DeskPreview } from '../src/assets/DeskPreview'
import { StencilPondWindow } from '../src/spatial/StencilPondWindow'

function budget(o:Object3D) {
  let triangles=0
  o.traverse(child=>{
    if(child instanceof Mesh) {
      const n=(child.geometry.index?.count??child.geometry.getAttribute('position').count)/3
      triangles+=n*(child instanceof InstancedMesh?child.count:1)
    }
  })
  return triangles
}
it('has one stencil writer, a clipped world and a narrow rim',()=>{
  const pond=new StencilPondWindow()
  const mask=pond.children[0] as Mesh
  expect(mask.renderOrder).toBe(1)
  expect(mask.material).toMatchObject({stencilWrite:true,stencilFunc:AlwaysStencilFunc,stencilRef:1,
    stencilZPass:ReplaceStencilOp,depthWrite:false,colorWrite:false})
  for(const node of pond.reef.children) {
    expect(node.renderOrder).toBe(2)
    expect((node as Mesh).material).toMatchObject({stencilFunc:EqualStencilFunc,stencilRef:1,stencilWrite:true})
  }
  expect(pond.children[2]!.renderOrder).toBe(3)
  expect(budget(pond)).toBeLessThanOrEqual(16000)
})
it('can relocate without creating another pond, leaving the full 2.2m depth',()=>{
  const pond=new StencilPondWindow()
  expect(pond.getState()).toBe(null)
  pond.openOrMovePond([0,0,-1],.2,'shroomlight_reef')
  pond.update(.5)
  expect(pond.scale.x).toBeCloseTo(.48)
  const reef=pond.reef
  pond.openOrMovePond([2,.06,0],2,'shroomlight_reef')
  pond.update(.225)
  expect(pond.position.x).toBeCloseTo(1)
  pond.update(.225)
  expect(pond.reef).toBe(reef)
  expect(pond.getState()).toMatchObject({radius:1.35,openProgress:1})
  expect(pond.scale.y).toBe(1)
  const basin=(reef.children[0] as Mesh).geometry
  basin.computeBoundingBox()
  expect(basin.boundingBox!.min.y).toBeCloseTo(-2.2)
})
it('positions a reusable, stencil-free desk under 1800 triangles',()=>{
  const desk=new DeskPreview()
  desk.place([0,.78,-1],.27)
  desk.update(.4)
  expect(desk.position.y).toBe(.78)
  desk.traverse(child=>{if(child instanceof Mesh) expect(child.material.stencilWrite).toBe(false)})
  expect(budget(desk)).toBeLessThanOrEqual(1800)
})
