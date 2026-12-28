import { expect,it } from 'vitest'
import { type Object3D, Mesh } from 'three'
import { glove, PlanetTuner, ToyFishingRod } from '../src/assets/Handheld'
import { FIRST_CATCH, ProceduralToyFishBuilder } from '../src/assets/ProceduralToyFishBuilder'
import { FISH_CATALOG_SUMMARY } from '../src/types/contracts'

function triangles(root:Object3D) {
  let n=0
  root.traverse(o=>{ if(o instanceof Mesh) n+=o.geometry.index.count/3 })
  return n
}
it('displays six fish plus a separate prop',()=>{
  expect(FIRST_CATCH.filter(f=>f.bodyArchetype!=='oddity_prop')).toHaveLength(6)
  expect(FIRST_CATCH[6].id).toBe('pink_toaster')
})
it.each(FISH_CATALOG_SUMMARY)('$id fits its 550-triangle budget', def=>{
  const g=ProceduralToyFishBuilder(def)
  expect(g.index!.count/3).toBeLessThanOrEqual(550)
  expect(g.getAttribute('normal').count).toBe(g.getAttribute('position').count)
})
it('each closed glove fits 850 triangles',()=>{
  expect(triangles(glove(1))).toBeLessThanOrEqual(850)
  expect(triangles(glove(-1))).toBeLessThanOrEqual(850)
})
it('tuner with planet fits 800',()=>expect(triangles(PlanetTuner().root)).toBeLessThanOrEqual(800))
it('rod with float fits 950',()=>expect(triangles(ToyFishingRod().root)).toBeLessThanOrEqual(950))
