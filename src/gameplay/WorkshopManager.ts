import { BAIT_IDS, PERF_BUDGETS, type BaitId, type CaughtFishInstance, type UpgradeTier } from '../types/contracts'
import { SaveStorage, freshSave, type SaveData } from '../core/SaveStorage'
import { BAITS, ROD_UPGRADES, SPECIES, TUNER_UPGRADES, reward } from './Angling'

export type Track='rod'|'tuner'
export type Purchase='unlocked'|'equipped'|'insufficient'|'max'|'invalid'

/** Mutations happen only at game events. One save write records each transfer
 * together with its effects on coins, so reloading cannot sell a fish twice. */
export class WorkshopManager {
  private store:SaveStorage
  private data:SaveData
  constructor(store:SaveStorage=new SaveStorage()){
    this.store=store
    this.data=store.load()
  }
  get state(){return this.data}
  get tank(){return this.data.m2.tank}
  get pending(){return this.data.m2.pending}
  get storageStatus(){return this.store.status}
  get maxRadius(){return this.data.tunerTier>=2?PERF_BUDGETS.MAX_POND_RADIUS_M:1.10}

  private commit(patch:Partial<SaveData>){
    this.data={...this.data,...patch}
    this.store.write(this.data)
  }

  register(f:CaughtFishInstance){
    if(this.pending || !SPECIES.has(f.speciesId) || this.tank.some(item=>item.instanceId===f.instanceId)) return false
    const id=f.speciesId, best=this.data.bestCatchBySpecies[id]
    if(best?.instanceId===f.instanceId) return false
    this.commit({
      m2:{...this.data.m2,pending:f},
      dexCatchCounts:{...this.data.dexCatchCounts,[id]:(this.data.dexCatchCounts[id]??0)+1},
      bestCatchBySpecies:best && best.weightKg>=f.weightKg?this.data.bestCatchBySpecies:{...this.data.bestCatchBySpecies,[id]:f},
    })
    return true
  }

  addToTank(){
    if(!this.pending || this.tank.length>=PERF_BUDGETS.MAX_AQUARIUM_LIVE_FISH) return false
    const tank=[...this.tank,this.pending]
    this.commit({m2:{...this.data.m2,tank,pending:null},aquariumFishSpecies:tank.map(f=>f.speciesId)})
    return true
  }
  takeFromTank(index:number) {
    if(this.pending || !Number.isInteger(index) || !this.tank[index]) return null
    const f=this.tank[index]!, tank=this.tank.filter((_,i)=>i!==index)
    this.commit({m2:{...this.data.m2,tank,pending:f},aquariumFishSpecies:tank.map(item=>item.speciesId)})
    return f
  }
  settle(){
    if(!this.pending) return 0
    const value=reward(this.pending)
    this.commit({m2:{...this.data.m2,pending:null},starCoins:this.data.starCoins+value})
    return value
  }
  equip(bait:BaitId):Purchase{
    if(!BAIT_IDS.includes(bait)) return 'invalid'
    const owned=this.data.m2.baits.includes(bait)
    const price=owned?0:BAITS[bait].price
    if(this.data.starCoins<price) return 'insufficient'
    if(bait!==this.data.equippedBait) this.commit({
      equippedBait:bait,starCoins:this.data.starCoins-price,
      m2:owned?this.data.m2:{...this.data.m2,baits:[...this.data.m2.baits,bait]},
    })
    return owned?'equipped':'unlocked'
  }
  upgrade(track:Track):Purchase {
    if(track!=='rod' && track!=='tuner') return 'invalid'
    const key=track==='rod'?'rodTier':'tunerTier'
    const tier=this.data[key]
    if(tier===4) return 'max'
    const next=(track==='rod'?ROD_UPGRADES:TUNER_UPGRADES)[tier]
    if(next.price>this.data.starCoins) return 'insufficient'
    this.commit({[key]:(tier+1) as UpgradeTier,starCoins:this.data.starCoins-next.price})
    return 'unlocked'
  }
  setComfort(comfort:boolean){
    this.commit({reelMode:comfort?'comfort_auto_motor':'crank_and_assist'})
  }
  reset() {
    this.store.reset()
    this.data=freshSave()
  }
}
