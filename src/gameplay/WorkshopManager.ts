import {
  BAIT_IDS, PERF_BUDGETS, POND_WORLD_IDS, type BaitId, type CaughtFishInstance,
  type KeyPartIndex, type PondWorldId, type UpgradeTier,
} from '../types/contracts'
import { EMPTY_BUFFS, SaveStorage, freshSave, type FoodBuffs, type SaveData } from '../core/SaveStorage'
import {
  BAITS, FOOD_IDS, HOME, ROD_UPGRADES, SPECIAL_FOODS, SPECIES,
  TUNER_UPGRADES, reward, type FoodId,
} from './Angling'

import { CHUM_IDS, STAR_PASS_IDS, type ChumId, type StarPassId, type SaleQuote } from '../types/contracts-shop'
import { delivered, stampBits, TAPE } from './Voyage'
import { CHUM, currentOrder, kingClue, matchesOrder, routeProgress } from './BoopMart'

export type Track='rod'|'tuner'
export type Purchase='unlocked'|'equipped'|'insufficient'|'max'|'invalid'|'locked'|'empty_tank'|'active'|'preview'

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
  get basket(){return this.data.shop.basket}
  get shop(){return this.data.shop}
  get order(){
    const id=this.data.selectedPond
    return currentOrder(this.data.voyage.rounds[POND_WORLD_IDS.indexOf(id)]!,id)
  }
  get sleepingBone(){return this.data.voyage.bone!==null}
  get pending(){return this.data.m2.pending}
  get foodBuffs():FoodBuffs{return this.data.m2.foodBuffs??EMPTY_BUFFS}
  get fedIds():Readonly<Record<string,number>>{return this.data.m2.fedIds??{}}
  get storageStatus(){return this.store.status}
  get maxRadius(){return this.data.tunerTier>=2?PERF_BUDGETS.MAX_POND_RADIUS_M:1.10}

  private commit(patch:Partial<SaveData>){
    this.data={...this.data,...patch}
    this.store.write(this.data)
  }

  fedLevel(instanceId:string):number {
    return this.fedIds[instanceId]??0
  }

  fishValue(fish:CaughtFishInstance):number {
    const pass=this.shop.unlockedPasses.includes('pass_p2') && fish.caughtInPond===HOME
    return Math.round(reward(fish,this.fedLevel(fish.instanceId))*(pass?1.1:1))
  }

  tankTotalValue():number {
    let total=0
    for(const f of this.tank) if(!this.isLocked(f.instanceId)) total+=this.fishValue(f)
    return total
  }

  suspendBone(f:CaughtFishInstance){
    if(this.pending || this.data.selectedPond!==TAPE || f.speciesId!=='rewind_coelacanth'
      || f.caughtInPond!==TAPE || this.find(f.instanceId)) return false
    this.commit({m2:{...this.data.m2,pending:f},voyage:{...this.data.voyage,bone:f.instanceId}})
    return true
  }
  revive(){
    return !!this.pending && this.sleepingBone && this.record(this.pending)
  }
  register(f:CaughtFishInstance){
    if(this.pending || !SPECIES.has(f.speciesId) || this.find(f.instanceId)) return false
    return this.record(f)
  }
  private record(f:CaughtFishInstance){
    const id=f.speciesId, def=SPECIES.get(id)!, best=this.data.bestCatchBySpecies[id]
    if(best?.instanceId===f.instanceId) return false
    let parts:readonly KeyPartIndex[]=this.data.keyPartsCollected
    if(def.grantsKeyPart && !parts.includes(def.grantsKeyPart)) parts=[...parts,def.grantsKeyPart]
    const voyage=this.data.voyage,bits=stampBits(f)
    const stamps=bits?{...voyage.stamps,[id]:(voyage.stamps[id]??0)|bits}:voyage.stamps
    const dex=this.data.dex
    this.commit({
      dex:(dex.smallestKg[id]??Infinity)<=f.weightKg?dex:
        {...dex,smallestKg:{...dex.smallestKg,[id]:f.weightKg}},
      voyage:{...voyage,stamps,bone:null},
      m2:{...this.data.m2,pending:f},
      shop:kingClue(this.data)&&f.caughtInPond===HOME?
        {...this.shop,clueMisses:id==='crooked_king'?0:Math.min(3,this.shop.clueMisses+1)}:this.shop,
      keyPartsCollected:parts,
      dexCatchCounts:{...this.data.dexCatchCounts,[id]:(this.data.dexCatchCounts[id]??0)+1},
      bestCatchBySpecies:best && best.weightKg>=f.weightKg?this.data.bestCatchBySpecies:{...this.data.bestCatchBySpecies,[id]:f},
    })
    return true
  }

  addToTank(){
    if(!this.pending || this.sleepingBone || this.tank.length>=PERF_BUDGETS.MAX_AQUARIUM_LIVE_FISH) return false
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
  addToBasket(){
    if(!this.pending || this.sleepingBone) return false
    this.commit({m2:{...this.data.m2,pending:null},shop:{...this.shop,basket:[...this.basket,this.pending]}})
    return true
  }
  takeFromBasket(id:string){
    if(this.pending) return null
    const fish=this.basket.find(f=>f.instanceId===id)
    if(!fish) return null
    this.commit({m2:{...this.data.m2,pending:fish},shop:{...this.shop,basket:this.basket.filter(f=>f!==fish)}})
    return fish
  }
  find(id:string) {
    return this.basket.find(f=>f.instanceId===id)??this.tank.find(f=>f.instanceId===id)
  }
  isLocked(id:string){return this.shop.locked.includes(id)}
  toggleLock(id:string){
    if(!this.find(id)&&this.pending?.instanceId!==id) return false
    const locked=this.shop.locked
    this.commit({shop:{...this.shop,locked:locked.includes(id)?locked.filter(item=>item!==id):[...locked,id]}})
    return true
  }
  // Old saves may still have one pending catch. The unhook UI only exposes
  // the basket and tank. All sales (including old callers) honour a lock.
  settle(){
    if(!this.pending || this.sleepingBone || this.isLocked(this.pending.instanceId)) return 0
    return this.transact([this.pending],true).coins
  }
  sellFromTank(index:number){
    const fish=this.tank[index]
    return fish?this.sell(fish.instanceId).coins:0
  }
  sellAllTank(){return this.transact(this.tank,true)}
  quote(id?:string):SaleQuote{return this.transact(this.selection(id),false)}
  sell(id?:string):SaleQuote{return this.transact(this.selection(id),true)}
  private selection(id?:string){
    if(id===undefined) return [...this.basket,...this.tank]
    const fish=this.find(id)
    return fish?[fish]:[]
  }
  unitPrice(fish:CaughtFishInstance){
    const price=this.fishValue(fish)
    return matchesOrder(fish,this.order)?Math.round(price*this.order.multiplier):price
  }
  // A bulk receipt fulfils only the order displayed at confirmation time.
  // Reserve its last premium slots for the most valuable matching catches.
  private transact(items:readonly CaughtFishInstance[],commit:boolean):SaleQuote {
    const locked=new Set(this.shop.locked), order=this.order
    const sold=items.filter(f=>!locked.has(f.instanceId))
    const units=sold.filter(f=>matchesOrder(f,order))
      .sort((a,b)=>this.fishValue(b)-this.fishValue(a))
      .slice(0,order.quantity-this.shop.orderProgress)
    const done=units.length+this.shop.orderProgress>=order.quantity
    const ids=new Set(sold.map(f=>f.instanceId))
    const coins=sold.reduce((sum,f)=>sum+(units.includes(f)?this.unitPrice(f):this.fishValue(f)),0)
    const dust=done?order.dust:0
    const tank=this.tank.filter(f=>!ids.has(f.instanceId))
    const quote={coins,count:ids.size,dust,orderUnits:units.length,tankCount:this.tank.length-tank.length}
    if(!commit || !ids.size) return quote
    const pending=this.pending && ids.has(this.pending.instanceId)?null:this.pending
    const fedIds={...this.fedIds}
    for(const id of ids) delete fedIds[id]
    this.commit({
      voyage:delivered(this.data.voyage,this.data.selectedPond,done?0:this.shop.orderProgress+units.length,done),
      starCoins:this.data.starCoins+coins,
      aquariumFishSpecies:tank.map(f=>f.speciesId),
      m2:{...this.data.m2,tank,pending,fedIds},
      shop:{...this.shop,basket:this.basket.filter(f=>!ids.has(f.instanceId)),
        orderProgress:done?0:this.shop.orderProgress+units.length,
        ordersCompleted:this.shop.ordersCompleted+(done?1:0),stardust:this.shop.stardust+dust},
    })
    return quote
  }

  scatter(id:ChumId,withDust=false):Purchase {
    if(!CHUM_IDS.includes(id)) return 'invalid'
    if(this.shop.activeChum) return 'active'
    if(withDust && id!=='bubble_chum') return 'invalid'
    const cost=withDust?0:CHUM[id].price, dust=withDust?2:0
    if(this.data.starCoins<cost || this.shop.stardust<dust) return 'insufficient'
    this.commit({starCoins:this.data.starCoins-cost,shop:{...this.shop,stardust:this.shop.stardust-dust,
      activeChum:{id,castsLeft:3}}})
    return 'unlocked'
  }
  // Commit on release, never on a frame tick or when the shop is opened.
  consumeCast(){
    const c=this.shop.activeChum
    if(!c) return
    this.commit({shop:{...this.shop,activeChum:c.castsLeft===1?null:{id:c.id,castsLeft:c.castsLeft-1}}})
  }

  buyFood(id:FoodId):Purchase {
    if(!FOOD_IDS.includes(id)) return 'invalid'
    const food=SPECIAL_FOODS[id]
    if(id==='star_pellets'){
      if(!this.tank.length) return 'empty_tank'
      const eligible=this.tank.some(f=>this.fedLevel(f.instanceId)<2)
      if(!eligible) return 'max'
      if(this.data.starCoins<food.price) return 'insufficient'
      const fed={...this.fedIds}
      const tank=this.tank.map(f=>{
        const lvl=this.fedLevel(f.instanceId)
        if(lvl>=2) return f
        fed[f.instanceId]=lvl+1
        return {...f,weightKg:Math.round(f.weightKg*1.25*100)/100}
      })
      let best=this.data.bestCatchBySpecies
      for(const f of tank){
        const prev=best[f.speciesId]
        if(!prev || f.weightKg>prev.weightKg) best={...best,[f.speciesId]:f}
      }
      this.commit({
        starCoins:this.data.starCoins-food.price,
        bestCatchBySpecies:best,
        m2:{...this.data.m2,tank,fedIds:fed},
      })
      return 'unlocked'
    }
    if(this.data.starCoins<food.price) return 'insufficient'
    const b=this.foodBuffs
    const next:FoodBuffs={
      frenzy:b.frenzy+(id==='frenzy_chum'?food.charges:0),
      legend:b.legend+(id==='legend_cookie'?food.charges:0),
      oddity:b.oddity+(id==='oddity_popcorn'?food.charges:0),
    }
    this.commit({starCoins:this.data.starCoins-food.price,m2:{...this.data.m2,foodBuffs:next}})
    return 'unlocked'
  }

  consumePondFood(){
    const b=this.foodBuffs
    if(!b.frenzy && !b.legend && !b.oddity) return false
    this.commit({
      m2:{
        ...this.data.m2,
        foodBuffs:{
          frenzy:Math.max(0,b.frenzy-1),
          legend:Math.max(0,b.legend-1),
          oddity:Math.max(0,b.oddity-1),
        },
      },
    })
    return true
  }

  passProgress(id:StarPassId){return routeProgress(this.data,id)}
  issuePass(id:StarPassId):Purchase{
    if(!STAR_PASS_IDS.includes(id)) return 'invalid'
    const status=this.passProgress(id)
    if(status.issued) return 'equipped'
    if(!status.previous) return 'locked'
    if(!status.available) return 'preview'
    if(status.caught<status.target || id==='pass_p2' && !status.hasKing || status.orders<status.orderTarget) return 'locked'
    if(!status.canBuy) return 'insufficient'
    const unlockedPonds=this.data.unlockedPonds
    this.commit({starCoins:this.data.starCoins-status.price,
      unlockedPonds:unlockedPonds.includes(status.world)?unlockedPonds:[...unlockedPonds,status.world],
      shop:{...this.shop,unlockedPasses:[...this.shop.unlockedPasses,id]}})
    return 'unlocked'
  }
  // Issue a ticket once. The player chooses when to travel.
  buyPass(worldId:PondWorldId):Purchase{
    const index=POND_WORLD_IDS.indexOf(worldId)
    if(index<0) return 'invalid'
    if(this.selectPond(worldId)) return 'equipped'
    return this.issuePass(STAR_PASS_IDS[index]!)
  }
  selectPond(worldId:PondWorldId):boolean {
    if(this.sleepingBone || !this.data.unlockedPonds.includes(worldId)) return false
    if(this.data.selectedPond!==worldId) this.commit({selectedPond:worldId,
      shop:{...this.shop,orderProgress:this.data.voyage.partial[POND_WORLD_IDS.indexOf(worldId)]!}})
    return true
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
