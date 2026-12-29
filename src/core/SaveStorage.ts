import {
  BAIT_IDS, PERF_BUDGETS, POND_WORLD_IDS, createInitialCosmicPondSave, type BaitId,
  type CaughtFishInstance, type CosmicPondSaveV1,
} from '../types/contracts'
import type { DexLog } from '../types/contracts-m35'
import { QUIRKS, TAPE, newVoyage, type Voyage } from '../gameplay/Voyage'
import { SPECIES } from '../gameplay/Angling'
import { currentOrder, newShop } from '../gameplay/BoopMart'
import { STAR_PASS_IDS, CHUM_IDS, type ShopSaveExtension } from '../types/contracts-shop'

export interface FoodBuffs {
  readonly frenzy:number
  readonly legend:number
  readonly oddity:number
}
export const EMPTY_BUFFS:FoodBuffs={frenzy:0,legend:0,oddity:0}

/** V1 fields stay at the root. Supplemental data preserves individual fish
 * (including duplicates), special food buffs, and fed growth levels without
 * changing the frozen public contract. */
export interface SaveData extends CosmicPondSaveV1 {
  readonly dex:DexLog
  readonly voyage:Voyage
  readonly shop:ShopSaveExtension
  readonly m2:{
    readonly tank:readonly CaughtFishInstance[]
    readonly pending:CaughtFishInstance|null
    readonly baits:readonly BaitId[]
    readonly foodBuffs?:FoodBuffs
    readonly fedIds?:Readonly<Record<string,number>>
  }
}
export const SAVE_KEY='cosmic-pond-mr.v1'
export const freshSave=():SaveData=>({
  ...createInitialCosmicPondSave(),dex:{schema:1,smallestKg:{},historical:[]},voyage:newVoyage(),shop:newShop(createInitialCosmicPondSave()),m2:{tank:[],pending:null,baits:['gummy_worm'],foodBuffs:EMPTY_BUFFS,fedIds:{}},
})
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
    && ['none','mini_gold','giant_gold'].includes(f.crown) && QUIRKS.includes(f.quirk)
}

function validShop(v:SaveData,ids:Set<string>):ShopSaveExtension|null {
  if(v.shop===undefined) return newShop(v)
  const s=v.shop
  if(!record(s) || s.schema!==1 || !Array.isArray(s.basket) || !Array.isArray(s.locked)
    || !integer(s.ordersCompleted,0,Number.MAX_SAFE_INTEGER)
    || !integer(s.orderProgress,0,1)
    || !integer(s.stardust,0,Number.MAX_SAFE_INTEGER) || !integer(s.clueMisses,0,3)
    || !Array.isArray(s.unlockedPasses) || !s.unlockedPasses.includes('pass_p1')
    || s.unlockedPasses.some(p=>!STAR_PASS_IDS.includes(p)) || new Set(s.unlockedPasses).size!==s.unlockedPasses.length) return null
  const chum=s.activeChum
  if(chum!==null && (!record(chum)||!CHUM_IDS.includes(chum.id)||!integer(chum.castsLeft,1,3))) return null
  for(const fish of s.basket){
    if(!validFish(fish) || ids.has(fish.instanceId)) return null
    ids.add(fish.instanceId)
  }
  if(s.locked.some(id=>!ids.has(id)) || new Set(s.locked).size!==s.locked.length) return null
  return s
}

/** Pre-M3.5 saves did not track minimum weights. Preserve every original
 * instance and count. Label incomplete histories instead of fabricating
 * measurements for fish already sold. The suspended P5 bone is not a catch. */
function dexLog(v:SaveData,voyage:Voyage):DexLog|null {
  if(v.dex!==undefined){
    const d=v.dex
    if(!record(d)||d.schema!==1||!record(d.smallestKg)||!Array.isArray(d.historical)
      ||!d.historical.every(id=>SPECIES.has(id))
      ||!Object.entries(d.smallestKg).every(([id,n])=>SPECIES.has(id)
        &&typeof n==='number' && Number.isFinite(n) && n>0 && n<1000))return null
    return d
  }
  const smallestKg:Record<string,number>={}
  const ids=new Map<string,Set<string>>(),fed=new Set<string>()
  const records=[...v.m2.tank,...v.shop.basket,...Object.values(v.bestCatchBySpecies)]
  if(v.m2.pending && !voyage.bone)records.push(v.m2.pending)
  for(const f of records){
    const id=f.speciesId
    if(f.instanceId===voyage.bone || !v.dexCatchCounts[id])continue
    smallestKg[id]=Math.min(smallestKg[id]??Infinity,f.weightKg)
    if(!ids.has(id))ids.set(id,new Set())
    ids.get(id)!.add(f.instanceId)
    if(v.m2.fedIds?.[f.instanceId])fed.add(id)
  }
  const historical=Object.keys(v.dexCatchCounts).filter(id=>
    fed.has(id) || (ids.get(id)?.size??0)<v.dexCatchCounts[id]!)
  return {schema:1,smallestKg,historical}
}

function complete(v:SaveData):SaveData|null{
  const {m2,shop}=v,selected=POND_WORLD_IDS.indexOf(v.selectedPond)
  // M2.5 charged for the second ticket, but did not ship that level. Treat
  // the existing stamp as the entitlement, while retaining older worlds.
  const unlockedPonds=v.unlockedPonds.slice()
  for(let i=0;i<5;i++){
    const id=POND_WORLD_IDS[i]!
    if(shop.unlockedPasses.includes(STAR_PASS_IDS[i]!) && !unlockedPonds.includes(id)) unlockedPonds.push(id)
  }
  let voyage=v.voyage
  if(voyage===undefined){
    const records=[...m2.tank,...shop.basket,...Object.values(v.bestCatchBySpecies)]
    if(m2.pending) records.push(m2.pending)
    voyage=newVoyage(shop.ordersCompleted,shop.orderProgress,records)
  }
  if(!record(voyage)|| !record(voyage.stamps) || !Array.isArray(voyage.rounds) || !Array.isArray(voyage.partial)
    || voyage.rounds.length!==6 || voyage.partial.length!==6
    || (voyage.bone!==null && (typeof voyage.bone!=='string' || voyage.bone!==m2.pending?.instanceId
      || m2.pending.speciesId!=='rewind_coelacanth' || v.selectedPond!==TAPE))) return null
  let total=0
  for(let i=0;i<6;i++){
    const count=voyage.rounds[i]
    if(!integer(count,0,Number.MAX_SAFE_INTEGER)
      || !integer(voyage.partial[i],0,currentOrder(count,POND_WORLD_IDS[i]!).quantity-1))return null
    total+=count
  }
  if(total!==shop.ordersCompleted || (v.voyage!==undefined && voyage.partial[selected]!==shop.orderProgress)
    || !Object.entries(voyage.stamps).every(([k,n])=>SPECIES.has(k) && integer(n,0,127)))return null
  const dex=dexLog(v,voyage)
  if(!dex)return null
  return {...v,dex,unlockedPonds,voyage,shop:{...shop,orderProgress:voyage.partial[selected]!}}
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
    const shop=validShop(v,new Set(tank.map(f=>f.instanceId)))
    if(!shop) return null
    return complete({...v,shop,m2:{tank,pending:null,baits:[...new Set<BaitId>(['gummy_worm',v.equippedBait])],
      foodBuffs:EMPTY_BUFFS,fedIds:{}}})
  }

  const m=v.m2
  if(!record(m) || !Array.isArray(m.tank) || m.tank.length!==v.aquariumFishSpecies.length
    || !m.tank.every((f,i)=>validFish(f)&&f.speciesId===v.aquariumFishSpecies[i])
    || (m.pending!==null&&!validFish(m.pending))
    || !Array.isArray(m.baits) || !m.baits.includes('gummy_worm') || !m.baits.includes(v.equippedBait)
    || !m.baits.every(b=>BAIT_IDS.includes(b)) || new Set(m.baits).size!==m.baits.length) return null
  const ids=new Set(m.tank.map(f=>f.instanceId))
  if(ids.size!==m.tank.length || (m.pending && ids.has(m.pending.instanceId))) return null
  if(m.pending) ids.add(m.pending.instanceId)
  const shop=validShop(v,ids)
  if(!shop) return null
  let foodBuffs:FoodBuffs=EMPTY_BUFFS
  if(m.foodBuffs!==undefined){
    if(!record(m.foodBuffs)) return null
    const fb=m.foodBuffs as Record<string,unknown>
    if(!integer(fb.frenzy,0,999) || !integer(fb.legend,0,999) || !integer(fb.oddity,0,999)) return null
    foodBuffs={frenzy:fb.frenzy,legend:fb.legend,oddity:fb.oddity}
  }
  let fedIds:Record<string,number>={}
  if(m.fedIds!==undefined){
    if(!record(m.fedIds)) return null
    for(const [k,val] of Object.entries(m.fedIds)){
      if(!integer(val,1,2)) return null
      if(ids.has(k) || m.pending?.instanceId===k) fedIds[k]=val
    }
  }
  return complete({...v,shop,m2:{...m,foodBuffs,fedIds}})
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
