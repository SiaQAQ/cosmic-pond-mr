import { readFileSync } from 'node:fs'
import { PerspectiveCamera, Quaternion, Vector3 } from 'three'
import { describe,it,expect,vi } from 'vitest'
import { HeldTools } from '../src/assets/Handheld'
import { SaveStorage, SAVE_KEY, freshSave } from '../src/core/SaveStorage'
import { Drawing } from '../src/spatial/Drawing'
import { FishingSession } from '../src/gameplay/FishingSession'
import { FishingLoopEngine, KING_X, KING_Z, NODES } from '../src/gameplay/FishingLoopEngine'
import { WorkshopManager } from '../src/gameplay/WorkshopManager'
import { CatchBody } from '../src/gameplay/CatchBody'
import { HOME, HOME_FISH, OPEN_WATER, chooseSpecies, lineShake, reward, schoolChance, tensionState } from '../src/gameplay/Angling'
import { SpatialUI } from '../src/interface/SpatialUI'
import { ComicBubblePopFX } from '../src/shaders/ComicBubblePopFX'
import type { ChumId } from '../src/types/contracts-shop'

const tick=1/72
function hook(chum?:ChumId,random=()=>.75){
  const f=new FishingLoopEngine(random)
  f.chum=chum
  f.setPond(0,0,-1,.88)
  f.castLine([.2,1.4,0],[.4,0,-.8],HOME)
  for(let i=0;i<200 && f.getPhase()!=='bite_window';i++) f.update(tick,OPEN_WATER)
  expect(f.trySetHook(.51)).toBe(true)
  return f
}
function rig(){
  const draw=new Drawing(()=>{})
  draw.pond.openOrMovePond([0,0,-1],.91,HOME)
  const camera=new PerspectiveCamera()
  camera.position.set(0,1.54,.56)
  camera.rotation.x=-.96
  let save=JSON.stringify({...freshSave(),starCoins:250})
  const db=new SaveStorage({getItem:id=>id===SAVE_KEY?save:null,setItem:(key,v)=>{if(key===SAVE_KEY) save=v},removeItem:()=>{}})
  const g=new FishingSession(draw,new HeldTools(),camera,new WorkshopManager(db))
  const ui=new SpatialUI(g)
  g.onChange=()=>ui.refresh()
  let t=0
  const frames=(n:number)=>{
    for(let i=0;i<n;i++){
      draw.update(tick)
      g.update(tick,t+=tick)
      ui.update(tick)
    }
  }
  frames(45)
  return {g,draw,ui,frames,db}
}
describe('M2.5 three diegetic tension states',()=>{
  it('switches at 0.48 and 0.78 with bounded millimetre vibration',()=>{
    for(const n of [0,.15,.46,.479999]){
      expect(tensionState(n)).toBe('relaxed')
      expect(lineShake(n)).toBe(0)
    }
    for(const n of [.48,.66,.779999]){
      expect(tensionState(n)).toBe('taut')
      expect(lineShake(n)).toBeGreaterThanOrEqual(.002)
      expect(lineShake(n)).toBeLessThanOrEqual(.004)
    }
    for(const n of [.78,.81,.9,1]){
      expect(tensionState(n)).toBe('danger')
      expect(lineShake(n)).toBeGreaterThanOrEqual(.006)
      expect(lineShake(n)).toBeLessThanOrEqual(.010)
    }
  })
  it('keeps both ends and the same twelve nodes while the bow straightens',()=>{
    const f=hook(),nodes=f.nodes
    const sag=()=>f.tip[1]+(f.bobber[1]-f.tip[1])*5/(NODES-1)-nodes[16]!
    for(let i=0;i<30;i++) f.update(tick,OPEN_WATER)
    const relaxed=sag()
    expect(relaxed).toBeGreaterThan(.06)
    while(f.getLineTension()<.85 && f.attached){
      f.applyReelInput(.64,false,tick)
      f.update(tick,OPEN_WATER)
    }
    expect(f.nodes).toBe(nodes)
    expect(sag()).toBeLessThan(relaxed*.35)
    expect(nodes.length).toBe(NODES*3)
    for(let axis=0;axis<3;axis++){
      expect(nodes[axis]).toBeCloseTo(f.tip[axis]!)
      expect(nodes[NODES*3-3+axis]).toBeCloseTo(f.bobber[axis]!)
    }
  })
  it('plays sound and urgent pulses only on danger, then hides the cue as the line relaxes',async()=>{
    const {g,draw,ui,frames}=rig()
    const warn=vi.spyOn(draw.sound,'playLineStrain'),buzz=vi.spyOn(draw.sound,'pulseHaptic')
    g.charge()
    g.cast()
    frames(156)
    g.hook()
    frames(1)
    expect(ui.sign.visible).toBe(false)
    for(let n=0;n<230 && g.visual!=='taut';n++){g.manualDelta=.8;frames(1)}
    await Promise.resolve()
    expect(ui.sign.visible).toBe(true)
    expect(warn).not.toHaveBeenCalled()
    const mid=g.tools.flex.y
    for(let n=0;n<230 && g.visual!=='danger';n++){g.manualDelta=.8;frames(1)}
    expect(warn).toHaveBeenCalledTimes(1)
    expect(buzz).toHaveBeenCalledWith('right',.63,47)
    expect(g.tools.flex.y).toBeGreaterThan(mid)
    frames(50)
    expect(g.visual).toBe('relaxed')
    expect(ui.sign.visible).toBe(false)
    expect(g.tools.flex.y).toBeLessThan(mid)
  })
  it('removes all progress strips, including charging, bite and reeling',()=>{
    const html=readFileSync('index.html','utf8')
    expect(html).not.toMatch(/id="(meter|tension|progress|lineState|meterLabel)"|class="bar"/)
    const {ui}=rig()
    expect(ui.sign.material.uniforms.uProgress).toBeUndefined()
    expect(ui.sign.material.fragmentShader).not.toContain('uProgress')
  })
})

describe('Special chum gameplay',()=>{
  it('changes bite time and positive strain growth by the advertised factors',()=>{
    const normal=hook(),bubble=hook('bubble_chum'),mint=hook('calm_mint_drops')
    expect(bubble.waitForBite).toBeCloseTo(normal.waitForBite*.5)
    const start=normal.getLineTension()
    for(const f of [normal,mint]) {
      for(let i=0;i<15;i++){
        f.applyReelInput(.21,false,tick)
        f.update(tick,OPEN_WATER)
      }
    }
    expect(mint.getLineTension()-start).toBeCloseTo(.65*(normal.getLineTension()-start),8)
    expect(mint.progress).toBeGreaterThan(normal.progress)
  })
  it('boosts only rare and legendary weights and keeps the larger of two size rolls',()=>{
    for(let i=0;i<5;i++){
      const before=schoolChance(i,'gummy_worm',false,false)
      expect(schoolChance(i,'gummy_worm',false,false,HOME,false,'giant_puff_treat')).toBeCloseTo(before*(i<2?1:1.6))
    }
    const finish=(chum?:ChumId)=>{
      const rolls=[.1,.2,.9,.6]
      const f=hook(chum,()=>rolls.shift()??.5)
      for(let i=0;i<680;i++){
        f.applyReelInput(0,true,tick)
        const result=f.update(tick,OPEN_WATER)
        if(result) return result.weightKg
      }
      throw Error('failed to land a catch')
    }
    expect(finish('giant_puff_treat')).toBeGreaterThan(finish())
  })
  it('makes all six oddities eligible, with a priced shiny variant',()=>{
    const species=new Set<string>()
    let odd=0
    for(let i=0;i<1000;i++){
      const fish=chooseSpecies(i/1000,'gummy_worm',1,false,HOME,false,false,'rainbow_shiny_flakes')
      if(fish.pond==='any'){odd++;species.add(fish.id)}
    }
    expect(odd).toBe(240)
    expect(species.size).toBe(6)
    const f=hook('rainbow_shiny_flakes',()=>.32)
    expect(f.shiny).toBe(true)
    for(let i=0;i<720;i++){
      f.applyReelInput(0,true,tick)
      const fish=f.update(tick,OPEN_WATER)
      if(!fish) continue
      expect(fish.quirk).toBe('shiny_pastel')
      expect(reward(fish)).toBe(Math.round(reward({...fish,quirk:'none'})*1.6))
      return
    }
    throw Error('shiny fish missing')
  })
  it('charges on actual cast, not the shop or a cancelled preview, including the last boosted cast',()=>{
    const {g,db}=rig()
    expect(g.scatter('bubble_chum')).toBe('unlocked')
    g.charge()
    g.clearInput()
    expect(g.workshop.shop.activeChum?.castsLeft).toBe(3)
    for(let i=0;i<3;i++){
      g.charge()
      expect(g.cast()).toBe(true)
      expect(g.cast()).toBe(false)
      expect(g.engine.waitForBite).toBeCloseTo(.61)
      expect(g.engine.chum).toBe('bubble_chum')
      expect(g.flavour).toBe(1)
      expect(new WorkshopManager(db).shop.activeChum?.castsLeft??0).toBe(2-i)
      expect(g.scatter('giant_puff_treat')).toBe('locked')
      g.recast()
    }
    g.charge()
    g.cast()
    expect(g.engine.waitForBite).toBeCloseTo(1.22)
    expect(g.flavour).toBe(0)
  })
  it('uses the gold ring, duck bait, or three misses only after the clue',()=>{
    const strike=(x:number,z:number,clue=true,misses=0,duck=false)=>{
      const f=new FishingLoopEngine(()=>.1)
      f.kingReady=clue
      f.clueMisses=misses
      if(duck) f.bait='mini_duck_lure'
      f.setPond(.8,.12,-.2,.7)
      f.castLine([.24,1.3,0],[.8+x*.7,0,-.2+z*.7],HOME)
      expect(f.getPhase()).toBe('bobber_flying')
      expect(f.progress).toBe(0)
      return f.fish.id
    }
    expect(strike(KING_X,KING_Z,false)).toBe('dew_guppy')
    expect(strike(KING_X,KING_Z)).toBe('crooked_king')
    expect(strike(0,0,true,2)).toBe('dew_guppy')
    expect(strike(0,0,true,3)).toBe('crooked_king')
    expect(strike(0,0,true,0,true)).toBe('crooked_king')
  })
  it('reuses the same instanced particle buffers for chum, droplets and both halos',()=>{
    const fx=new ComicBubblePopFX(),p=new Vector3()
    const info=fx.mesh.geometry.getAttribute('tileInfo'),matrices=fx.mesh.instanceMatrix
    for(let i=0;i<80;i++){
      fx.sprinkle(p,1+i%4,1)
      fx.halo(p,.4,!!(i%2))
      fx.drip(p)
      fx.update(tick)
      expect(fx.mesh.count).toBeLessThanOrEqual(60)
      expect(fx.mesh.count).toBeGreaterThan(40)
      expect(fx.mesh.instanceMatrix).toBe(matrices)
      expect(fx.mesh.geometry.getAttribute('tileInfo')).toBe(info)
    }
    fx.clear()
    fx.update(tick)
    expect(fx.mesh.visible).toBe(false)
  })
})
describe('Hand-off, reach, recovery and placement',()=>{
  it('swings in front for seated and standing players looking down, without following a head turn',()=>{
    for(const eye of [1.01,1.60,1.93]){
      const head=new Vector3(.3,eye,.9),view=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),-1.42)
      const b=new CatchBody(),rod=new Vector3(.25,eye+.14,.12)
      b.recover(HOME_FISH[1]!,new Vector3(),1,head,view,true)
      expect(head.z-b.position.z).toBeCloseTo(.545)
      expect(head.y-b.position.y).toBeCloseTo(.20)
      const before=b.target.clone()
      view.setFromAxisAngle(new Vector3(0,1,0),1.0)
      for(let i=0;i<85;i++){
        b.followFront(head,view,true,rod,tick)
        b.update(tick)
      }
      expect(b.target.distanceTo(before)).toBeLessThan(.0001)
      const other=new CatchBody()
      other.recover(HOME_FISH[1]!,new Vector3(),1,head,new Quaternion(),true)
      for(let i=0;i<85;i++) other.update(tick)
      for(let i=0;i<28;i++){
        b.followFront(head,view,true,new Vector3(.62,eye+.14,.1),tick)
        b.update(tick)
        other.update(tick)
      }
      expect(b.position.x-other.position.x).toBeGreaterThan(.04)
      expect(b.position.distanceTo(other.position)).toBeLessThan(.08)
    }
  })
  it('uses a 0.45 second arc, clips below the floor, then detaches only on grab',async()=>{
    const {g,frames,db}=rig()
    g.workshop.setComfort(true)
    g.charge()
    g.cast()
    frames(156)
    g.hook()
    for(let i=0;i<864 && g.body.phase==='hooked';i++) frames(1)
    expect(g.body.phase).toBe('lift_wait')
    expect(g.body.onLine).toBe(true)
    expect(g.liftCatch()).toBe(true)
    await Promise.resolve()
    const id=g.workshop.pending!.instanceId
    expect(new WorkshopManager(db).pending?.instanceId).toBe(id)
    expect(g.send(true)).toBe(false)
    expect(g.sale(id).coins).toBe(0)
    frames(32)
    expect(g.body.phase).toBe('leaping')
    frames(1)
    expect(g.body.phase).toBe('dangling')
    expect(g.presentation).toBe('on_hook_swinging')
    expect(g.snapshot().attached).toBe(true)
    expect(g.grab()).toBe(true)
    expect(g.grab()).toBe(false)
    frames(2)
    expect(g.tools.busy).toBe(false)
    expect(g.rig.visible).toBe(false)
    expect(g.presentation).toBe('held_in_left_hand')
    expect(g.send(false)).toBe(true)
    expect(g.send(false)).toBe(false)
    frames(32)
    await Promise.resolve()
    expect(g.presentation).toBe('in_basket')
    expect(g.workshop.state.starCoins).toBe(250)
    expect(g.workshop.basket[0]?.instanceId).toBe(id)
    expect(g.moveToTank(id)).toBe(true)
    frames(54)
    await Promise.resolve()
    expect(g.presentation).toBe('in_aquarium')
    expect(g.workshop.tank[0]?.instanceId).toBe(id)
    expect(g.workshop.basket.length).toBe(0)
  })
  it.each([.22,.28,.36])('recognizes the mouth of an aquarium placed with a %f m radius',async radius=>{
    const {g,draw,frames}=rig()
    draw.desk.place([0,.78,-.2],radius)
    draw.onPlaced?.(true)
    const f={instanceId:'scaled',speciesId:'mint_moon',weightKg:.42,
      crown:'none',quirk:'none',caughtInPond:HOME} as const
    g.workshop.register(f)
    g.recenter(true)
    g.tools.left.position.copy(g.body.position).addScalar(.5)
    expect(g.grab()).toBe(false)
    g.tools.left.position.copy(g.body.position)
    expect(g.grab()).toBe(true)
    g.body.position.copy(g.tankPoint)
    g.body.position.x+=draw.desk.targetScale*.25
    expect(g.atTank).toBe(false)
    g.body.position.copy(g.tankPoint)
    g.body.position.y+=draw.desk.targetScale*.32
    expect(g.atTank).toBe(true)
    g.release()
    frames(55)
    await Promise.resolve()
    expect(g.workshop.tank).toEqual([f])
    expect(g.workshop.basket).toHaveLength(0)
  })
})
