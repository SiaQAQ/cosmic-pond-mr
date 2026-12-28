import { it,expect,describe } from 'vitest'
import { SaveStorage,SAVE_KEY,freshSave,parseSave } from '../src/core/SaveStorage'
import { WorkshopManager } from '../src/gameplay/WorkshopManager'
import { BAIT_IDS, type CaughtFishInstance } from '../src/types/contracts'

function storage(){
  const map=new Map<string,string>()
  return {getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)},removeItem:(k:string)=>{map.delete(k)}}
}
const catchOf=(i:number):CaughtFishInstance=>({
  instanceId:'cp-'+i,speciesId:'crooked_king',weightKg:1+i/10,
  crown:'none',quirk:'none',caughtInPond:'shroomlight_reef',
})
describe('aquarium transactions',()=>{
  it('persists a catch before sale and cannot settle twice',()=>{
    const db=storage(), w=new WorkshopManager(new SaveStorage(db))
    expect(w.register(catchOf(1))).toBe(true)
    expect(w.register(catchOf(2))).toBe(false)
    const next=new WorkshopManager(new SaveStorage(db))
    expect(next.pending?.instanceId).toBe('cp-1')
    const coins=next.settle()
    expect(coins).toBeGreaterThan(0)
    expect(next.settle()).toBe(0)
    const last=new WorkshopManager(new SaveStorage(db))
    expect(last.state.starCoins).toBe(coins)
    expect(last.state.dexCatchCounts.crooked_king).toBe(1)
  })
  it('preserves eight individuals, allows inspection and keeps the ninth pending',()=>{
    const db=storage(), w=new WorkshopManager(new SaveStorage(db))
    for(let i=1;i<=8;i++){
      expect(w.register(catchOf(i))).toBe(true)
      expect(w.addToTank()).toBe(true)
    }
    expect(w.register(catchOf(9))).toBe(true)
    expect(w.addToTank()).toBe(false)
    expect(w.takeFromTank(5)).toBe(null)
    const next=new WorkshopManager(new SaveStorage(db))
    expect(next.pending?.instanceId).toBe('cp-9')
    next.settle()
    expect(next.takeFromTank(5)?.weightKg).toBeCloseTo(1.6)
    expect(next.tank.length).toBe(7)
    expect(next.addToTank()).toBe(true)
    expect(next.state.bestCatchBySpecies.crooked_king!.weightKg).toBe(1.9)
    expect(next.state.dexCatchCounts.crooked_king).toBe(9)
  })
  it('has two independent capped tracks, six reusable lures and a scoped reset',()=>{
    const db=storage(), w=new WorkshopManager(new SaveStorage(db))
    db.setItem('other','unrelated')
    expect(w.equip('mini_duck_lure')).toBe('insufficient')
    expect(w.upgrade('rod')).toBe('insufficient')
    for(let i=1;i<=15;i++){
      w.register(catchOf(i))
      w.settle()
    }
    for(const track of ['rod','tuner'] as const) {
      for(let i=0;i<3;i++) expect(w.upgrade(track)).toBe('unlocked')
      expect(w.upgrade(track)).toBe('max')
    }
    expect(w.maxRadius).toBe(1.35)
    expect(w.state.rodTier).toBe(4)
    for(const b of BAIT_IDS) expect(w.equip(b)).toBe(b==='gummy_worm'?'equipped':'unlocked')
    const balance=w.state.starCoins
    for(const b of BAIT_IDS) expect(w.equip(b)).toBe('equipped')
    expect(w.state.starCoins).toBe(balance)
    w.setComfort(true)
    expect(new SaveStorage(db).load().reelMode).toBe('comfort_auto_motor')
    w.reset()
    expect(w.state).toEqual(freshSave())
    expect(db.getItem('other')).toBe('unrelated')
    expect(db.getItem(SAVE_KEY)).toBeNull()
  })

  it('supports BoopBot fish market sales, special fish foods, and sequential Star Pass stages',()=>{
    const db=storage(), w=new WorkshopManager(new SaveStorage(db))
    // Special tank food requires fish in aquarium
    expect(w.buyFood('star_pellets')).toBe('empty_tank')
    w.register(catchOf(1))
    expect(w.state.keyPartsCollected).toEqual([1])
    w.addToTank()
    w.register(catchOf(2))
    w.addToTank()
    const baseTotal=w.tankTotalValue()
    // Earn coins to test special fish foods and star passes
    for(let i=3;i<=12;i++){
      w.register(catchOf(i))
      w.settle()
    }
    expect(w.buyFood('star_pellets')).toBe('unlocked')
    expect(w.tankTotalValue()).toBeGreaterThan(baseTotal)
    expect(w.buyFood('star_pellets')).toBe('unlocked')
    expect(w.buyFood('star_pellets')).toBe('max')
    expect(w.buyFood('frenzy_chum')).toBe('unlocked')
    expect(w.buyFood('legend_cookie')).toBe('unlocked')
    expect(w.buyFood('oddity_popcorn')).toBe('unlocked')
    expect(w.foodBuffs).toEqual({frenzy:5,legend:3,oddity:3})
    expect(w.consumePondFood()).toBe(true)
    expect(w.foodBuffs).toEqual({frenzy:4,legend:2,oddity:2})
    // Sequential Star Pass gating: cannot skip Stage 2 to buy Stage 3
    expect(w.buyPass('nervous_sun_cheese_bay')).toBe('locked')
    expect(w.buyPass('cosmic_ramen_bowl')).toBe('locked')
    for(const speciesId of ['mint_moon','orchid_octo','comet_loach']){
      w.register({...catchOf(18),instanceId:speciesId,speciesId})
      w.addToBasket()
    }
    const before=w.state.starCoins
    expect(w.buyPass('cosmic_ramen_bowl')).toBe('unlocked')
    expect(w.state.starCoins).toBe(before-120)
    expect(w.state.selectedPond).toBe('shroomlight_reef')
    expect(w.shop.unlockedPasses).toContain('pass_p2')
    expect(w.buyPass('nervous_sun_cheese_bay')).toBe('locked')
    expect(w.selectPond('cosmic_ramen_bowl')).toBe(true)
    expect(w.state.selectedPond).toBe('cosmic_ramen_bowl')
    expect(w.buyPass('shroomlight_reef')).toBe('equipped')
    expect(w.state.selectedPond).toBe('shroomlight_reef')
    // Sell one fish from tank, then sell all remaining
    const oneVal=w.fishValue(w.tank[0]!)
    const coinsBefore=w.state.starCoins
    expect(w.sellFromTank(0)).toBe(oneVal)
    expect(w.tank).toHaveLength(1)
    expect(w.state.starCoins).toBe(coinsBefore+oneVal)
    const rest=w.sellAllTank()
    expect(rest.count).toBe(1)
    expect(w.tank).toHaveLength(0)
    // Persists cleanly across reload
    const reloaded=new WorkshopManager(new SaveStorage(db))
    expect(reloaded.foodBuffs).toEqual({frenzy:4,legend:2,oddity:2})
    expect(reloaded.state.unlockedPonds).toEqual(['shroomlight_reef','cosmic_ramen_bowl'])
    expect(reloaded.shop.unlockedPasses).toEqual(['pass_p1','pass_p2'])
  })
})
describe('V1 storage',()=>{
  it('reads contract-only saves and upgrades the tank records',()=>{
    const {m2,...legacy}=freshSave()
    expect(m2.tank).toHaveLength(0)
    expect(parseSave(JSON.stringify({...legacy,aquariumFishSpecies:['dew_guppy','dew_guppy']}))?.m2.tank[1]?.instanceId).toBe('import-1')
  })
  it('rejects malformed, inconsistent, and unknown records',()=>{
    for(const broken of ['{','42','null','"v1"','{}',...[
      {version:2},{starCoins:-1},{tunerTier:6},{rodTier:'3'},{equippedBait:'free'},
      {aquariumFishSpecies:['pink_toaster']},{aquariumFishSpecies:Array(9).fill('dew_guppy')},
      {dexCatchCounts:{unknown:1}},{bestCatchBySpecies:{crooked_king:catchOf(-15)}},
      {m2:{baits:['gummy_worm'],tank:[],pending:{}}},{m2:null},
    ].map(p=>JSON.stringify({...freshSave(),...p}))]) expect(parseSave(broken)).toBeNull()
  })
  it('recovers the last valid snapshot, else a clean save',()=>{
    const db=storage()
    db.setItem(SAVE_KEY,'oops')
    const store=new SaveStorage(db)
    expect(store.load()).toEqual(freshSave())
    expect(store.status).toBe('corrupt')
    store.write({...freshSave(),starCoins:42})
    store.write({...freshSave(),starCoins:55})
    db.setItem(SAVE_KEY,'{}')
    const second=new SaveStorage(db)
    expect(second.load().starCoins).toBe(42)
    expect(second.status).toBe('recovered')
  })
  it('continues in memory when the browser refuses localStorage',()=>{
    const deny=()=>{throw Error('Storage disabled')}
    const w=new WorkshopManager(new SaveStorage({getItem:deny,setItem:deny,removeItem:deny}))
    w.register(catchOf(8))
    expect(w.addToTank()).toBe(true)
    expect(w.storageStatus).toBe('memory')
    expect(w.tank).toHaveLength(1)
  })
})
