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
