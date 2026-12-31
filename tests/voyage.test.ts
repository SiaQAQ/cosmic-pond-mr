import { EqualStencilFunc,Mesh,PerspectiveCamera,Vector3 } from 'three'
import { describe,expect,it } from 'vitest'
import { HeldTools,ROD_PITCH } from '../src/assets/Handheld'
import { fishGeometry } from '../src/assets/ProceduralToyFishBuilder'
import { SAVE_KEY,SaveStorage,freshSave,parseSave } from '../src/core/SaveStorage'
import { HOME,pondFish } from '../src/gameplay/Angling'
import { currentOrder,localDiversity,visitor } from '../src/gameplay/BoopMart'
import { FOSSIL } from '../src/gameplay/CatchBody'
import { FishingSession } from '../src/gameplay/FishingSession'
import { MOON,RAMEN,SUN,TAPE } from '../src/gameplay/Voyage'
import { WorkshopManager } from '../src/gameplay/WorkshopManager'
import { Drawing } from '../src/spatial/Drawing'
import { StencilPondWindow } from '../src/spatial/StencilPondWindow'
import { STAR_PASS_IDS } from '../src/types/contracts-shop'
import { FISH_CATALOG_SUMMARY,POND_WORLD_IDS,type CaughtFishInstance,type PondWorldId } from '../src/types/contracts'

const route=POND_WORLD_IDS.slice(0,5)
function store(seed:unknown){
  const values=new Map<string,string>([[SAVE_KEY,JSON.stringify(seed)]])
  const db={
    getItem:(id:string)=>values.get(id)??null,
    setItem:(id:string,val:string)=>{values.set(id,val)},
    removeItem:(id:string)=>{values.delete(id)},
  }
  return ()=>new WorkshopManager(new SaveStorage(db))
}
function open(station=0){
  const s=freshSave()
  return store({...s,unlockedPonds:route,selectedPond:route[station],shop:{...s.shop,unlockedPasses:STAR_PASS_IDS.slice(0,5)}})
}
function item(world:PondWorldId,index:number,key='0'):CaughtFishInstance{
  const f=pondFish(world)[index]!
  return {instanceId:f.id+'-'+key,speciesId:f.id,weightKg:f.baseWeightKg,crown:'giant_gold',caughtInPond:world,quirk:'socially_anxious'}
}
const decode=(s:unknown)=>parseSave(JSON.stringify(s))
function session(w:WorkshopManager){
  const draw=new Drawing(()=>{}),camera=new PerspectiveCamera(55,1,.02,30)
  camera.position.set(0,1.61,.26)
  const game=new FishingSession(draw,new HeldTools(),camera,w)
  draw.pond.openOrMovePond([0,0,-1.23],.78,w.state.selectedPond)
  game.recenter(false)
  let time=0
  const run=(n:number)=>{
    for(let i=0;i<n;i++){
      draw.update(1/72)
      game.update(1/72,time+=1/72)
    }
  }
  run(40)
  return {g:game,w,draw,run}
}
describe('M3 stamp book and station orders',()=>{
  it('redeems a paid M2.5 ticket without billing again or losing a partial order',()=>{
    const s=freshSave()
    const old={...s,voyage:undefined,starCoins:19,
      shop:{...s.shop,unlockedPasses:['pass_p1','pass_p2'],ordersCompleted:4,orderProgress:1}}
    const restore=store(old),w=restore()
    expect(w.state.unlockedPonds).toEqual([HOME,RAMEN])
    expect(w.issuePass('pass_p2')).toBe('equipped')
    expect(w.state.starCoins).toBe(19)
    expect(w.shop.orderProgress).toBe(1)
    expect(w.selectPond(RAMEN)).toBe(true)
    expect(w.shop.orderProgress).toBe(0)
    expect(w.order.speciesId).toBe('scallion_fry')
    expect(w.register(item(RAMEN,0))).toBe(true)
    expect(w.addToBasket()).toBe(true)
    expect(w.sell().dust).toBe(1)
    const w2=restore()
    expect(w2.shop.ordersCompleted).toBe(5)
    expect(w2.order.speciesId).toBe('naruto_disc')
    w2.selectPond(HOME)
    expect(w2.shop.orderProgress).toBe(1)
    expect(w2.order.speciesId).toBe('dew_guppy')
    expect(w2.state.voyage.rounds).toEqual([4,1,0,0,0,0])
    expect(restore().state).toEqual(w2.state)
  })
  it('awards five different parts and charges exactly once per ticket, closing the route at P5',()=>{
    const restore=store({...freshSave(),starCoins:2000})
    let w=restore(),spent=0
    for(let i=0;i<5;i++){
      const current=route[i]!,next=STAR_PASS_IDS[i+1]!
      expect(w.state.selectedPond).toBe(current)
      expect(w.passProgress(next).canBuy).toBe(false)
      for(let j=0;j<5;j++){
        for(let k=0;k<(i===0&&j<2?2:1);k++){
          const f=item(current,j,String(k))
          if(f.speciesId==='rewind_coelacanth'){
            expect(w.suspendBone(f)).toBe(true)
            expect(w.revive()).toBe(true)
          }else expect(w.register(f)).toBe(true)
          expect(w.addToBasket()).toBe(true)
          w.sell()
        }
      }
      expect(localDiversity(w.state,i)).toBe(5)
      expect(w.state.keyPartsCollected).toEqual([1,2,3,4,5].slice(0,i+1))
      const balance=w.state.starCoins
      if(i===4){
        expect(w.issuePass(next)).toBe('preview')
        expect(w.selectPond(POND_WORLD_IDS[5]!)).toBe(false)
        expect(w.state.starCoins).toBe(balance)
        break
      }
      const price=[120,260,420,620][i]!
      expect(w.issuePass(next)).toBe('unlocked')
      expect(w.issuePass(next)).toBe('equipped')
      expect(w.state.selectedPond).toBe(current)
      expect(w.state.starCoins).toBe(balance-price)
      spent+=price
      expect(w.selectPond(route[i+1]!)).toBe(true)
      w=restore()
    }
    expect(spent).toBe(1420)
    expect(Object.keys(w.state.voyage.stamps)).toHaveLength(25)
    expect(w.state.voyage.stamps.rewind_coelacanth).toBe(10)
    expect(w.shop.ordersCompleted).toBe(20)
    expect(w.state.unlockedPonds).toEqual(route)
    expect(w.state.bossCleared).toBe(false)
  })
  it('needs both local discoveries and enough bounties, then checks the exact balance',()=>{
    const s=freshSave()
    for(let i=2;i<=4;i++){
      const w=route[i-1]!,goal=STAR_PASS_IDS[i]!,cost=[0,0,260,420,620][i]!
      const caught=pondFish(w).slice(0,i===2?3:4)
      const seed={...s,selectedPond:w,unlockedPonds:route.slice(0,i),voyage:undefined,starCoins:cost,
        dexCatchCounts:Object.fromEntries(caught.map(f=>[f.id,1])),
        shop:{...s.shop,ordersCompleted:i,unlockedPasses:STAR_PASS_IDS.slice(0,i)}}
      expect(store({...seed,starCoins:cost-1})().issuePass(goal)).toBe('insufficient')
      expect(store({...seed,shop:{...seed.shop,ordersCompleted:i-1}})().issuePass(goal)).toBe('locked')
      expect(store({...seed,dexCatchCounts:{dew_guppy:100}})().issuePass(goal)).toBe('locked')
      const shop=store(seed)()
      expect(shop.issuePass(goal)).toBe('unlocked')
      expect(shop.state.starCoins).toBe(0)
    }
  })
  it('preserves both size stamps and all personalities after selling and reloading',()=>{
    const restore=open(),w=restore()
    const tags=['monday_blues','socially_anxious','just_woke_up','static_fuzzy','shiny_pastel'] as const
    tags.forEach((quirk,i)=>{
      const f={...item(HOME,0,String(i)),quirk,crown:i?'mini_gold' as const:'giant_gold' as const}
      expect(w.register(f)).toBe(true)
      w.addToBasket()
      w.sell()
    })
    expect(restore().state.voyage.stamps.dew_guppy).toBe(127)
    expect(restore().state.dexCatchCounts.dew_guppy).toBe(5)
    expect(restore().basket).toEqual([])
  })
  it('rejects broken per-station state, unknown stamps, orphaned bones and duplicate credit',()=>{
    const s=freshSave()
    for(const patch of [
      {rounds:[1,0,0,0,0,0]},{rounds:[0,0,0,0,0]}, {partial:[0,1,0,0,0,0]},
      {stamps:{dew_guppy:128}},{stamps:{not_real:7}},{bone:'missing'},{partial:[1,0,0,0,0,0]},
    ])expect(decode({...s,voyage:{...s.voyage,...patch}})).toBeNull()
  })
  it.each(route)('keeps orders and repeat protection local to %s',id=>{
    const pool=pondFish(id)
    for(let i=0;i<16;i++)expect(pool.map(f=>f.id)).toContain(currentOrder(i,id).speciesId)
    expect(visitor({...freshSave(),selectedPond:id,dexCatchCounts:{[pool[0]!.id]:11}})?.pond).toBe(id)
  })
})
describe('M3 staging, travel and recovery',()=>{
  it('replaces only the scenery at compression, keeps the centre and depth, settles at 450 ms',()=>{
    const p=new StencilPondWindow()
    p.openOrMovePond([.55,.09,-.85],.86,HOME)
    p.update(.45)
    const aperture=p.children[0],root=p.reef,terrain=root.children[1] as Mesh
    const models=new Set([terrain.geometry])
    for(const world of route.slice(1)){
      const old=terrain.geometry
      p.switchPondWorld(world)
      p.update(.12)
      expect(p.scale.x).toBeLessThan(.86)
      expect(terrain.geometry).toBe(old)
      p.update(.07)
      expect(p.scale.x).toBeGreaterThan(.64)
      expect(terrain.geometry).not.toBe(old)
      models.add(terrain.geometry)
      p.update(.16)
      expect(p.scale.x).toBeGreaterThan(.86)
      p.update(.10)
      expect(p.scale.x).toBeCloseTo(.86)
      expect(p.travelling).toBe(false)
      expect(p.getState()).toMatchObject({center:[.55,.09,-.85],radius:.86,worldId:world})
      expect(p.children[0]).toBe(aperture)
      expect(p.reef).toBe(root)
      root.children.forEach(node=>expect((node as Mesh).material).toMatchObject({stencilFunc:EqualStencilFunc}))
    }
    expect(models.size).toBe(5)
    p.switchPondWorld(HOME)
    p.update(.45)
    expect(models.has(terrain.geometry)).toBe(true)
  })
  it('locks travel during drawing, transit, charging, an active cast and a pending transfer',()=>{
    const {g,draw,w,run}=session(open()())
    draw.drawing=true
    expect(g.travel(RAMEN)).toBe(false)
    draw.drawing=false
    expect(g.cycle(-1)).toBe(true)
    expect(w.state.selectedPond).toBe(TAPE)
    expect(g.charge()).toBe(false)
    expect(g.cycle(1)).toBe(false)
    run(34)
    expect(g.cycle(1)).toBe(true)
    run(34)
    expect(w.state.selectedPond).toBe(HOME)
    expect(g.charge()).toBe(true)
    expect(g.travel(MOON)).toBe(false)
    expect(g.cast()).toBe(true)
    expect(g.travel(MOON)).toBe(false)
    g.recast()
    w.register(item(HOME,0))
    g.recenter(false)
    expect(g.travel(MOON)).toBe(false)
    expect(g.grab()).toBe(true)
    expect(g.travel(MOON)).toBe(false)
    expect(g.send(false)).toBe(true)
    expect(g.travel(MOON)).toBe(false)
  })
  it('saves a sleeping fossil and grants the discovery, stamp and part just once after a real reverse',async()=>{
    const restore=open(4),old=restore(),bone=item(TAPE,4)
    expect(old.suspendBone(bone)).toBe(true)
    expect(old.state.keyPartsCollected).toEqual([])
    expect(old.addToTank()).toBe(false)
    expect(old.addToBasket()).toBe(false)
    expect(old.sell(bone.instanceId).count).toBe(0)
    expect(old.selectPond(HOME)).toBe(false)
    const {g,run,w}=session(restore())
    expect(g.catchRecord).toEqual(bone)
    expect(g.body.mesh.geometry).toBe(FOSSIL)
    expect(g.grab()).toBe(false)
    expect(g.requestGrip()).toBe(false)
    g.release()
    run(810)
    expect(g.rules.timeReversed).toBe(false)
    expect(w.state.dexCatchCounts).toEqual({})
    run(31)
    expect(g.body.growing).toBeGreaterThan(0)
    expect(w.sleepingBone).toBe(true)
    expect(w.state.keyPartsCollected).toEqual([])
    run(66)
    await Promise.resolve()
    expect(w.sleepingBone).toBe(false)
    expect(g.body.mesh.geometry.name).toBe(bone.speciesId)
    expect(w.state.dexCatchCounts.rewind_coelacanth).toBe(1)
    expect(w.state.keyPartsCollected).toEqual([5])
    expect(w.revive()).toBe(false)
    expect(restore().pending).toEqual(bone)
    expect(g.grab()).toBe(true)
    g.send(false)
    run(40)
    await Promise.resolve()
    expect(restore().state.dexCatchCounts.rewind_coelacanth).toBe(1)
    expect(restore().basket).toEqual([bone])
  })
  it('allows the comfort motor to coast during a scream, but a held button still pulls',()=>{
    const {g,w,run}=session(open(2)())
    expect(g.rules.worldId).toBe(SUN)
    w.setComfort(true)
    run(808)
    g.charge()
    g.cast()
    for(let i=0;i<380&&g.engine.getPhase()!=='bite_window';i++)run(1)
    expect(g.hook()).toBe(true)
    run(115)
    expect(g.rules.sunScreamState).toBe('screaming')
    expect(g.engine.reelSpeed).toBe(0)
    g.motorHeld=true
    run(1)
    expect(g.engine.reelSpeed).toBeGreaterThan(0)
  })
  it('makes a stolen fish visible between the sticks and never credits it',async()=>{
    const {g,w,run}=session(open(1)())
    g.charge()
    g.cast()
    for(let i=0;i<420&&g.engine.getPhase()!=='bite_window';i++)run(1)
    expect(g.hook()).toBe(true)
    run(285)
    expect(g.body.phase).toBe('snatched')
    expect(g.body.mesh.material.stencilWrite).toBe(false)
    expect(g.grab()).toBe(false)
    expect(w.pending).toBeNull()
    run(94)
    await Promise.resolve()
    expect(g.body.mesh.visible).toBe(false)
    expect(g.canCast).toBe(true)
    expect(w.state.dexCatchCounts).toEqual({})
  })
  it('latches a real 3D cast above the horizon and removes the bubble only after contact',()=>{
    const {g,run}=session(open(3)())
    run(294)
    const b=g.rules.orbs[0]!,eye=new Vector3(0,.35,.3)
    const dir=b.center.clone().sub(eye).normalize()
    expect(dir.y).toBeGreaterThan(0)
    g.charge()
    for(let i=0;i<97&&g.aimedOrb<0;i++){
      g.aimCast(eye,dir)
      run(1)
    }
    g.cast(eye,dir)
    expect(b.held).toBe(true)
    const fixed=b.center.clone()
    run(16)
    expect(b.center).toEqual(fixed)
    expect(g.rules.floatingBubbleCount).toBe(2)
    run(36)
    expect(g.rules.floatingBubbleCount).toBe(1)
    expect(g.engine.bobber[1]).toBeGreaterThan(.65)
    expect(g.body.mesh.visible).toBe(true)
    expect(g.body.mesh.geometry.name).toBe('orbit_goldfish')
    expect(g.body.position.y+g.body.mesh.scale.x*.83).toBeLessThan(g.engine.bobber[1]-.08)
    expect(g.body.mesh.material.stencilWrite).toBe(false)
    expect(g.body.canGrab).toBe(false)
    expect(g.workshop.pending).toBeNull()
    run(22)
    expect(g.hook()).toBe(true)
    expect(g.body.mesh.material.stencilWrite).toBe(false)
  })
  it.each([0,1])('keeps the occupant of pocket %i in view until the bite, then clears it on a miss',index=>{
    const {g,w,run}=session(open(3)())
    g.recenter(true)
    run(332)
    const b=g.rules.orbs[index]!,camera=g.camera.position
    camera.set(1.02,1.32,-1.23)
    g.tools.right.position.copy(camera).add(new Vector3(-.2,-.37,.22))
    g.tools.right.quaternion.setFromUnitVectors(new Vector3(0,0,-1),b.center.clone().sub(camera).normalize())
    g.tools.right.rotateX(-ROD_PITCH)
    g.charge()
    for(let i=0;i<111&&g.aimedOrb!==index;i++){
      g.aimCast(camera,b.center.clone().sub(camera).normalize())
      run(1)
    }
    expect(g.aimedOrb).toBe(index)
    expect(g.cast()).toBe(true)
    run(53)
    expect(g.engine.orbIndex).toBe(index)
    expect(g.body.mesh.geometry.name).toBe(index?'toast_squid':'orbit_goldfish')
    const forward=new Vector3(0,0,1).applyQuaternion(g.body.mesh.quaternion)
    expect(forward.dot(camera.clone().sub(g.body.position).normalize())).toBeGreaterThan(.9)
    expect(g.body.mesh.visible).toBe(true)
    run(345)
    expect(g.engine.missed).toBe(true)
    expect(g.body.mesh.visible).toBe(false)
    expect(w.state.dexCatchCounts).toEqual({})
    expect(w.pending).toBeNull()
  })
  it('keeps an early bubble catch clear of the floor',()=>{
    const {g,run}=session(open(3)())
    const b=g.rules.orbs[0]!,eye=g.camera.position
    expect(b.visible).toBe(true)
    expect(b.center.y).toBeLessThan(.25)
    g.charge()
    for(let i=0;i<97&&g.aimedOrb<0;i++){
      g.aimCast(eye,b.center.clone().sub(eye).normalize())
      run(1)
    }
    expect(g.aimedOrb).toBe(0)
    expect(b.center.y).toBeLessThan(.45)
    expect(g.cast(eye,b.center.clone().sub(eye).normalize())).toBe(true)
    run(60)
    expect(g.engine.orbIndex).toBe(0)
    expect(g.body.position.y-g.body.mesh.scale.x*.9).toBeGreaterThanOrEqual(g.draw.pond.position.y)
  })
  it('keeps the chosen XR ticket under the pointer across countdown ticks',async()=>{
    const {g,run}=session(open(4)())
    g.recenter(true)
    g.openXrMarket('pass')
    run(60)
    await Promise.resolve()
    const m=g.market,screen=m.mesh,pick=m.snapshot()!.buttons.find(b=>b.key==='travel-1')!
    const aim=new Vector3((pick.x-256)/512,(256-pick.y)/512,0).multiplyScalar(screen.scale.x)
      .applyQuaternion(screen.quaternion).add(screen.position).sub(g.camera.position).normalize()
    expect(m.aim(g.camera.position,aim)).toBe(true)
    expect(m.snapshot()!.selected).toBe('travel-1')
    run(130)
    await Promise.resolve()
    expect(m.snapshot()!.selected).toBe('travel-1')
  })
  it('squeaks a rubber carp in the hand with a cooldown and leaves the record intact',async()=>{
    const w=open()(),fish: CaughtFishInstance={...item(HOME,0),speciesId:'rubber_carp',quirk:'none'}
    w.register(fish)
    const {g,run}=session(w)
    expect(g.honk()).toBe(false)
    expect(g.grab()).toBe(true)
    expect(g.honk()).toBe(false)
    run(38)
    expect(g.honk()).toBe(true)
    run(1)
    expect(g.body.mesh.material.uniforms.uSquash!.value).toBeGreaterThan(.19)
    expect(g.honk()).toBe(false)
    g.send(true)
    run(52)
    await Promise.resolve()
    expect(w.tank).toEqual([fish])
    expect(g.honk()).toBe(false)
  })
  it('returns the miniature angler to the portal and keeps exactly one collectible',async()=>{
    const restore=open(),w=restore(),fish={...item(HOME,1),speciesId:'mini_angler_toy'}
    w.register(fish)
    const {g,run}=session(w)
    g.grab()
    run(23)
    expect(g.send(false)).toBe(true)
    expect(g.send(false)).toBe(false)
    run(33)
    await Promise.resolve()
    expect(g.body.diving).toBe(true)
    expect(g.body.mesh.visible).toBe(true)
    expect(restore().pending).toEqual(fish)
    run(38)
    await Promise.resolve()
    expect(g.body.mesh.visible).toBe(false)
    expect(w.basket).toEqual([fish])
    expect(restore().pending).toBeNull()
    expect(restore().state.dexCatchCounts.mini_angler_toy).toBe(1)
  })
  it('fits all 31 distinct toys, their analytic paint coordinates and the bone in a school slot',()=>{
    const shapes=new Set<string>()
    const toys=FISH_CATALOG_SUMMARY.filter(f=>f.pond!==POND_WORLD_IDS[5]).map(fishGeometry)
    for(const g of [...toys,FOSSIL]){
      expect(g.index!.count/3).toBeLessThanOrEqual(550)
      expect(g.getAttribute('position').count).toBeLessThanOrEqual(1050)
      for(const field of ['axes','normal','tint','position','detail'])expect(g.getAttribute(field).array.every(Number.isFinite)).toBe(true)
      shapes.add(g.getAttribute('position').array.join(',')+g.getAttribute('tint').array.join(','))
    }
    expect(shapes.size).toBe(32)
  })
})
