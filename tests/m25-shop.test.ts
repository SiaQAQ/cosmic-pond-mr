import { describe,expect,it } from 'vitest'
import { SAVE_KEY, SaveStorage, freshSave, parseSave, type SaveData } from '../src/core/SaveStorage'
import { HOME, HOME_FISH, ODDITY_FISH, reward } from '../src/gameplay/Angling'
import { CHUM, currentOrder, kingClue, localDiversity, visitor } from '../src/gameplay/BoopMart'
import { WorkshopManager } from '../src/gameplay/WorkshopManager'
import { CHUM_IDS, STAR_PASS_IDS } from '../src/types/contracts-shop'
import { createInitialCosmicPondSave, type CaughtFishInstance } from '../src/types/contracts'

const fish=(name:string,kind=0,mass?:number):CaughtFishInstance=>{
  const def=HOME_FISH[kind]??ODDITY_FISH[0]!
  return {instanceId:name,speciesId:def.id,crown:'none',caughtInPond:HOME,weightKg:mass??def.baseWeightKg,quirk:'none'}
}
function fresh(coins=0){
  const values=new Map<string,string>()
  const db={
    getItem:(id:string)=>values.get(id)??null,
    setItem:(id:string,val:string)=>{values.set(id,val)},
    removeItem:(id:string)=>{values.delete(id)},
  }
  db.setItem(SAVE_KEY,JSON.stringify({...freshSave(),starCoins:coins}))
  const restore=()=>new WorkshopManager(new SaveStorage(db))
  return {w:restore(),restore,db}
}
function land(w:WorkshopManager,f:CaughtFishInstance,tank=false){
  expect(w.register(f)).toBe(true)
  expect(tank?w.addToTank():w.addToBasket()).toBe(true)
}
const decode=(data:unknown)=>parseSave(JSON.stringify(data))

describe('M2.5 non-destructive save migration',()=>{
  it('migrates the frozen base with duplicate species into unique instances',()=>{
    const s=decode({...createInitialCosmicPondSave(),aquariumFishSpecies:['dew_guppy','dew_guppy']})!
    expect(s.m2.tank.map(f=>f.instanceId)).toEqual(['import-0','import-1'])
    expect(s.shop.unlockedPasses).toEqual(['pass_p1'])
    expect(decode(s)).toEqual(s)
  })
  it('preserves both types of M2 records and already earned legacy worlds',()=>{
    const {w,restore,db}=fresh(780)
    land(w,fish('resident'),true)
    w.equip('cheese_puff')
    w.upgrade('rod')
    w.upgrade('tuner')
    w.buyFood('star_pellets')
    w.buyFood('frenzy_chum')
    w.register(fish('held',1))
    const {shop,...old}=w.state
    expect(shop.basket).toEqual([])
    for(const save of [old,{...old,selectedPond:'cosmic_ramen_bowl',unlockedPonds:[HOME,'cosmic_ramen_bowl']}]){
      db.setItem(SAVE_KEY,JSON.stringify(save))
      const m=restore()
      expect(m.state).toMatchObject(save)
      expect(m.fedLevel('resident')).toBe(1)
      expect(m.foodBuffs.frenzy).toBe(5)
      expect(m.pending?.instanceId).toBe('held')
      expect(m.shop.unlockedPasses.length).toBe(save.unlockedPonds.length)
      expect(m.selectPond(HOME)).toBe(true)
      m.addToBasket()
      expect(restore().basket).toEqual([fish('held',1)])
    }
  })
  it('rejects duplicate IDs, forged locks, unknown goods, invalid counters and malformed passes',()=>{
    const s=freshSave()
    const bad=(patch:Record<string,unknown>)=>decode({...s,shop:{...s.shop,...patch}})
    for(const patch of [
      {schema:0},{basket:[fish('a'),fish('a')]},{basket:[{...fish('a'),weightKg:-1}]},
      {locked:['ghost']},{orderProgress:2},{orderProgress:-1},{ordersCompleted:1.5},
      {stardust:-2},{unlockedPasses:['pass_p2']},{unlockedPasses:['pass_p1','pass_p7']},
      {unlockedPasses:['pass_p1','pass_p1']},{activeChum:{id:'unknown',castsLeft:3}},
      {activeChum:{id:'bubble_chum',castsLeft:0}},{activeChum:{id:'calm_mint_drops',castsLeft:4}},
    ]) expect(bad(patch)).toBeNull()
    const collision:SaveData={...s,m2:{...s.m2,pending:fish('x')},shop:{...s.shop,basket:[fish('x')]}}
    expect(decode(collision)).toBeNull()
  })
  it('recovers the last valid combined receipt after a corrupt write',()=>{
    const {w,restore,db}=fresh(25)
    land(w,fish('never-duplicate'))
    w.toggleLock('never-duplicate')
    const snapshot=w.state
    w.scatter('bubble_chum')
    db.setItem(SAVE_KEY,'[')
    const recovered=restore()
    expect(recovered.storageStatus).toBe('recovered')
    expect(recovered.state).toEqual(snapshot)
    expect(recovered.sell().count).toBe(0)
  })
})
describe('M2.5 trade, order and lock invariants',()=>{
  it('holds a large basket separately from the eight aquarium slots, including after reload',()=>{
    const {w,restore}=fresh()
    for(let i=0;i<8;i++) land(w,fish('t'+i,i%5),true)
    expect(w.register(fish('overflow'))).toBe(true)
    expect(w.addToTank()).toBe(false)
    expect(w.addToBasket()).toBe(true)
    for(let i=0;i<110;i++) land(w,fish('b'+i,i%5))
    const m=restore()
    expect(m.tank).toHaveLength(8)
    expect(m.basket).toHaveLength(111)
    expect(m.state.starCoins).toBe(0)
    expect(m.quote().count).toBe(119)
    expect(new Set([...m.basket,...m.tank].map(f=>f.instanceId)).size).toBe(119)
  })
  it('locks follow a fish through the hand, basket and tank and cover every sale entry',()=>{
    const {w,restore}=fresh(100)
    land(w,fish('star',1),true)
    w.buyFood('star_pellets')
    w.toggleLock('star')
    expect(w.sellFromTank(0)).toBe(0)
    expect(w.sellAllTank().coins).toBe(0)
    const held=w.takeFromTank(0)!
    expect(held.instanceId).toBe('star')
    expect(w.settle()).toBe(0)
    expect(w.sell('star').count).toBe(0)
    expect(w.addToBasket()).toBe(true)
    const m=restore()
    expect(m.isLocked('star')).toBe(true)
    expect(m.fedLevel('star')).toBe(1)
    expect(m.sell('star').coins).toBe(0)
    expect(m.sell().count).toBe(0)
    m.takeFromBasket('star')
    m.addToTank()
    expect(m.tank[0]).toEqual(held)
    m.toggleLock('star')
    const expected=m.quote('star')
    expect(m.sell('star')).toEqual(expected)
    expect(m.sell('star').coins).toBe(0)
    expect(m.fedLevel('star')).toBe(0)
    expect(restore().state.starCoins).toBe(82+expected.coins)
  })
  it('applies the premium only to outstanding order slots, best fish first',()=>{
    const {w,restore}=fresh()
    const little=fish('small',0,.12),big=fish('big',0,.92)
    land(w,little)
    land(w,big,true)
    land(w,fish('first'))
    land(w,fish('next',1),true)
    const first=w.sell('first')
    expect(first).toMatchObject({count:1,coins:14,dust:0,orderUnits:1})
    const m=restore()
    expect(m.shop.orderProgress).toBe(1)
    const expected=reward(little)+Math.round(1.8*reward(big))+10
    expect(m.quote()).toEqual({count:3,coins:expected,dust:1,orderUnits:1,tankCount:2})
    expect(m.sell()).toEqual({count:3,coins:expected,dust:1,orderUnits:1,tankCount:2})
    expect(m.order.speciesId).toBe('mint_moon')
    expect(m.shop.orderProgress).toBe(0)
    expect(m.shop.ordersCompleted).toBe(1)
    expect(m.sell().count).toBe(0)
    expect(restore().state.starCoins).toBe(first.coins+expected)
  })
  it('rotates all four orders and spends exactly two dust on one bundle',()=>{
    const {w}=fresh()
    expect(w.scatter('bubble_chum',true)).toBe('insufficient')
    for(let i=0;i<4;i++){
      const order=currentOrder(i)
      expect(w.order).toBe(order)
      for(let j=0;j<order.quantity;j++) land(w,fish(i+'-'+j,i))
      expect(w.sell().dust).toBe(1)
    }
    const balance=w.state.starCoins
    expect(w.order).toBe(currentOrder(0))
    expect(w.shop.stardust).toBe(4)
    expect(w.scatter('giant_puff_treat',true)).toBe('invalid')
    expect(w.scatter('bubble_chum',true)).toBe('unlocked')
    expect(w.shop.stardust).toBe(2)
    expect(w.state.starCoins).toBe(balance)
    expect(w.scatter('bubble_chum',true)).toBe('active')
    expect(w.shop.stardust).toBe(2)
  })
  it.each(CHUM_IDS)('%s deducts once, cannot overwrite another effect and expires on the third cast',id=>{
    const cost=CHUM[id].price
    expect(fresh(cost-1).w.scatter(id)).toBe('insufficient')
    const {w,restore}=fresh(cost+100)
    expect(w.scatter(id)).toBe('unlocked')
    expect(w.state.starCoins).toBe(100)
    expect(w.scatter('calm_mint_drops')).toBe('active')
    expect(w.state.starCoins).toBe(100)
    for(let left=3;left>0;left--){
      const m=restore()
      expect(m.shop.activeChum).toEqual({id,castsLeft:left})
      m.consumeCast()
    }
    expect(restore().shop.activeChum).toBeNull()
  })
})
describe('Star Pass P1 → P2 and previews',()=>{
  it('requires four native species, the king and payment, in any order',()=>{
    const {w,restore}=fresh(120)
    expect(STAR_PASS_IDS.map(id=>w.passProgress(id).price)).toEqual([0,120,260,420,620,900])
    for(let i=0;i<4;i++) land(w,fish('n'+i,i))
    land(w,fish('toaster',6))
    expect(kingClue(w.state)).toBe(true)
    expect(localDiversity(w.state)).toBe(4)
    expect(w.issuePass('pass_p2')).toBe('locked')
    for(let i=0;i<5;i++) land(w,fish('off-target'+i,0))
    expect(w.shop.clueMisses).toBe(3)
    const king=fish('king',4)
    land(w,king)
    expect(w.shop.clueMisses).toBe(0)
    expect(w.issuePass('pass_p2')).toBe('unlocked')
    expect(w.state.starCoins).toBe(0)
    expect(w.issuePass('pass_p2')).toBe('equipped')
    expect(w.fishValue(king)).toBe(Math.round(75*1.1))
    expect(w.selectPond('cosmic_ramen_bowl')).toBe(true)
    expect(restore().state.selectedPond).toBe('cosmic_ramen_bowl')
    expect(w.issuePass('pass_p3')).toBe('locked')
    expect(w.issuePass('pass_p6')).toBe('locked')
    w.sell()
    expect(restore().passProgress('pass_p2')).toMatchObject({issued:true,canBuy:false,caught:5,hasKing:true})
  })
  it('requires 120 coins even when the king was one of the first four fish',()=>{
    const {w}=fresh(119)
    for(const i of [4,1,2,6]) land(w,fish('d'+i,i))
    expect(w.issuePass('pass_p2')).toBe('locked')
    land(w,fish('last',0))
    expect(w.issuePass('pass_p2')).toBe('insufficient')
    expect(w.passProgress('pass_p2').hint).toContain('1 星币')
    w.sell('d1')
    expect(w.issuePass('pass_p2')).toBe('unlocked')
  })
  it('brings in a missing species after a dry spell, even when prior catches were sold',()=>{
    const {w}=fresh()
    for(let i=0;i<10;i++) land(w,fish(String(i)))
    w.sell()
    expect(visitor(w.state)?.id).toBe('mint_moon')
    for(let i=1;i<=3;i++) land(w,fish('new'+i,i))
    expect(visitor(w.state)).toBeUndefined()
    expect(kingClue(w.state)).toBe(true)
  })
})
