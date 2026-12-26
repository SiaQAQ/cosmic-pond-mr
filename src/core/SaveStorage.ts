import {
  BAIT_IDS, PERF_BUDGETS, POND_WORLD_IDS, createInitialCosmicPondSave, type BaitId,
  type CaughtFishInstance, type CosmicPondSaveV1, type FishQuirkTag,
} from '../types/contracts'
import { SPECIES } from '../gameplay/Angling'

/** V1 fields stay at the root. Supplemental data preserves individual fish
 * (including duplicates) without changing the frozen public contract. */
export interface SaveData extends CosmicPondSaveV1 {
  readonly m2:{
    readonly tank:readonly CaughtFishInstance[]
    readonly pending:CaughtFishInstance|null
    readonly baits:readonly BaitId[]
  }
}
export const SAVE_KEY='cosmic-pond-mr.v1'
export const freshSave=():SaveData=>({
  ...createInitialCosmicPondSave(),m2:{tank:[],pending:null,baits:['gummy_worm']},
})
const quirks:FishQuirkTag[]=['none','monday_blues','socially_anxious','just_woke_up','static_fuzzy','shiny_pastel']
function record(v:unknown):v is Record<string,unknown> {
  return typeof v==='object' && v!==null && !Array.isArray(v)
}
function integer(v:unknown,min:number,max:number):v is number {
  return typeof v==='number' && Number.isSafeInteger(v) && v>=min && v<=max
}
function validFish(obj:unknown):obj is CaughtFishInstance {
  if(!record(obj)) return false
  const f=obj as unknown as CaughtFishInstance
  const def=SPECIES.get(f.speciesId)
  return !!def && typeof f.instanceId==='string' && f.instanceId.length>0 && f.instanceId.length<=128
    && Number.isFinite(f.weightKg) && f.weightKg>0 && f.weightKg<1000
    && POND_WORLD_IDS.includes(f.caughtInPond) && (def.pond==='any'||def.pond===f.caughtInPond)
    && ['none','mini_gold','giant_gold'].includes(f.crown) && quirks.includes(f.quirk)
}

export function parseSave(text:string):SaveData|null {
  let obj:unknown
  try { obj=JSON.parse(text) } catch {return null}
  if(!record(obj)) return null
  const v=obj as unknown as SaveData
  if(v.version!==1 || !integer(v.starCoins,0,Number.MAX_SAFE_INTEGER)
    || !integer(v.rodTier,1,4) || !integer(v.tunerTier,1,4)
    || !BAIT_IDS.includes(v.equippedBait) || !POND_WORLD_IDS.includes(v.selectedPond)
    || !Array.isArray(v.unlockedPonds) || !v.unlockedPonds.includes(v.selectedPond)
    || !v.unlockedPonds.includes('shroomlight_reef') || !v.unlockedPonds.every(id=>POND_WORLD_IDS.includes(id))
    || !Array.isArray(v.keyPartsCollected) || !v.keyPartsCollected.every(n=>integer(n,1,5))
    || typeof v.bossCleared!=='boolean' || !['comfort_auto_motor','crank_and_assist'].includes(v.reelMode)
    || !record(v.dexCatchCounts) || !record(v.bestCatchBySpecies)
    || !Object.entries(v.dexCatchCounts).every(([k,n])=>SPECIES.has(k) && integer(n,0,Number.MAX_SAFE_INTEGER))
    || !Object.entries(v.bestCatchBySpecies).every(([k,f])=>validFish(f)&&k===f.speciesId)
    || !Array.isArray(v.aquariumFishSpecies) || v.aquariumFishSpecies.length>PERF_BUDGETS.MAX_AQUARIUM_LIVE_FISH
    || !v.aquariumFishSpecies.every(id=>SPECIES.has(id))) return null

  if(v.m2===undefined) {
    // Older contract-only saves store species IDs, not individual tank records.
    const tank=v.aquariumFishSpecies.map((id,i):CaughtFishInstance=>{
      const def=SPECIES.get(id)!
      const best=v.bestCatchBySpecies[id]
      return {instanceId:'import-'+i,speciesId:id,weightKg:best?.weightKg??def.baseWeightKg,
        crown:best?.crown??'none',quirk:best?.quirk??'none',caughtInPond:def.pond==='any'?v.selectedPond:def.pond}
    })
    return {...v,m2:{tank,pending:null,baits:[...new Set<BaitId>(['gummy_worm',v.equippedBait])]}}
  }

  const m=v.m2
  if(!record(m) || !Array.isArray(m.tank) || m.tank.length!==v.aquariumFishSpecies.length
    || !m.tank.every((f,i)=>validFish(f)&&f.speciesId===v.aquariumFishSpecies[i])
    || (m.pending!==null&&!validFish(m.pending))
    || !Array.isArray(m.baits) || !m.baits.includes('gummy_worm') || !m.baits.includes(v.equippedBait)
    || !m.baits.every(b=>BAIT_IDS.includes(b)) || new Set(m.baits).size!==m.baits.length) return null
  const ids=new Set(m.tank.map(f=>f.instanceId))
  if(ids.size!==m.tank.length || (m.pending && ids.has(m.pending.instanceId))) return null
  return v
}

type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>
function browserStorage():Store|null{
  try{return typeof window!=='undefined'?window.localStorage:null}catch{return null}
}

export class SaveStorage {
  private db:Store|null
  private readonly backup=SAVE_KEY+'.previous'
  status:'ok'|'memory'|'recovered'|'corrupt'='ok'
  constructor(db:Store|null=browserStorage()){
    this.db=db
    if(!db) this.status='memory'
  }
  load():SaveData {
    if(!this.db) return freshSave()
    try {
      const current=this.db.getItem(SAVE_KEY)
      const save=current && parseSave(current)
      if(save) return save
      const copy=this.db.getItem(this.backup)
      const previous=copy && parseSave(copy)
      if(previous) {
        this.status='recovered'
        return previous
      }
      if(current!==null || copy!==null) this.status='corrupt'
    } catch {this.status='memory'}
    return freshSave()
  }
  write(v:SaveData){
    if(!this.db) return
    try {
      const json=JSON.stringify(v)
      const previous=this.db.getItem(SAVE_KEY)
      if(previous && parseSave(previous)) this.db.setItem(this.backup,previous)
      this.db.setItem(SAVE_KEY,json)
      this.status='ok'
    }catch{this.status='memory'}
  }
  reset() {
    if(!this.db) return
    try{
      this.db.removeItem(this.backup)
      this.db.removeItem(SAVE_KEY)
      this.status='ok'
    }catch{this.status='memory'}
  }
}
