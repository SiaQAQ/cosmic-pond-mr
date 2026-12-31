import {describe,expect,it} from 'vitest'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {SAVE_KEY,SaveStorage,freshSave,parseSave} from '../src/core/SaveStorage'
import {BOOK_PAGES,BOOK_SIZE,bookEntry,bookStrip,discoveries} from '../src/gameplay/CollectionBook'
import {WorkshopManager} from '../src/gameplay/WorkshopManager'
import {HOME,HOME_FISH,SPECIES} from '../src/gameplay/Angling'
import {TAPE} from '../src/gameplay/Voyage'
import {POND_WORLD_IDS,type CaughtFishInstance} from '../src/types/contracts'
import {STAR_PASS_IDS} from '../src/types/contracts-shop'
import {FOOD_TAGS,speciesIcon} from '../src/interface/WorkshopIcons'
import {CHUM} from '../src/gameplay/BoopMart'

const decode=(v:unknown)=>parseSave(JSON.stringify(v))!
const sample=(id:string,n:number):CaughtFishInstance=>({
  instanceId:id,speciesId:'dew_guppy',weightKg:n,caughtInPond:HOME,
  crown:n<.5?'mini_gold':'giant_gold',quirk:n<.5?'shiny_pastel':'static_fuzzy',
})
function profile(legacy:unknown){
  const mem=new Map([[SAVE_KEY,JSON.stringify(legacy)]])
  const restore=()=>new WorkshopManager(new SaveStorage({
    getItem:k=>mem.get(k)??null,setItem:(k,v)=>{mem.set(k,v)},removeItem:k=>{mem.delete(k)},
  }))
  return {mem,restore}
}
describe('M3.5 collection and migration',()=>{
  it('pins the M0 contract byte-for-byte',()=>{
    const source=readFileSync('src/types/contracts.ts')
    expect(createHash('sha256').update(source).digest('hex')).toBe('eb3342bc94f0fd1d8caad24dc5ae1c0278a8c943b83d4fecbba119b9626d474f')
  })
  it('has a unique portrait and one clue per entry, 25 natives plus 6 oddities',()=>{
    const s=freshSave(),all=BOOK_PAGES.flatMap(p=>p.species)
    expect(BOOK_SIZE).toBe(31)
    expect(BOOK_PAGES.map(p=>p.species.length)).toEqual([5,5,5,5,5,6])
    expect(new Set(all.map(f=>speciesIcon(f.id))).size).toBe(31)
    for(const f of all){
      expect(bookEntry(s,f)).toMatchObject({found:false,count:0,clue:expect.any(String)})
      expect(speciesIcon(f.id,true)).toContain('silhouette')
    }
    expect(bookStrip(0)).toEqual({begin:0,end:6,next:-1})
    expect(bookStrip(5,11)).toEqual({begin:5,end:10,next:10})
    expect(bookStrip(10,11)).toEqual({begin:10,end:11,next:0})
  })
  it('pairs each short food label with its original price and a pictogram',()=>{
    expect(Object.values(CHUM).map(f=>[f.name,f.price])).toEqual([['快咬粉',25],['稳线球',35],['大鱼粮',50],['闪光屑',70]])
    expect(Object.values(FOOD_TAGS).map(t=>t[1])).toEqual(['÷2','防断','大金↑','×1.6'])
  })
  it.each(['M2','M2.5','M3','M3.5'])('reads %s in memory before first write, retaining original instances, stamps and economy',version=>{
    const f=freshSave(),old=version==='M2',m35=version==='M3.5',m3=version==='M3'||m35
    const a=sample('t-01',2.24),b=sample('t-02',.48),c=sample('held',.58),d=sample('b-91',.22)
    // The lightest fish was sold before M3.6. A scan of the remaining
    // residents and basket cannot reconstruct the M3.5 record.
    const dex=m35?{schema:1,smallestKg:{dew_guppy:.12},historical:[]}:undefined
    const legacy={...f,dex,starCoins:613,rodTier:2,tunerTier:3,
      aquariumFishSpecies:[a.speciesId,b.speciesId],equippedBait:'cheese_puff',
      m2:{tank:[a,b],pending:c,fedIds:{'t-01':1},baits:['gummy_worm','cheese_puff'],foodBuffs:{frenzy:2,legend:0,oddity:1}},
      bestCatchBySpecies:{dew_guppy:a},dexCatchCounts:{dew_guppy:14},
      shop:old?undefined:{...f.shop,ordersCompleted:2,orderProgress:0,basket:[d],locked:[a.instanceId,d.instanceId],
        unlockedPasses:STAR_PASS_IDS.slice(0,2),activeChum:{id:'bubble_chum',castsLeft:2},stardust:7},
      voyage:m3?{rounds:[2,0,0,0,0,0],partial:[0,0,0,0,0,0],stamps:{dew_guppy:99},bone:null}:undefined,
      unlockedPonds:POND_WORLD_IDS.slice(0,m3?2:1),keyPartsCollected:[1]}
    const {restore,mem}=profile(legacy),w=restore()
    expect(w.storageStatus).toBe('ok')
    expect(w.state).toMatchObject({starCoins:613,m2:legacy.m2,keyPartsCollected:[1],bestCatchBySpecies:legacy.bestCatchBySpecies})
    expect(w.tank).toEqual([a,b])
    expect(w.pending).toEqual(c)
    if(!old)expect(w.shop).toEqual(legacy.shop)
    if(m3)expect(w.state.voyage).toEqual(legacy.voyage)
    if(m35)expect(w.state).toEqual(legacy)
    expect(mem.get(SAVE_KEY)).toBe(JSON.stringify(legacy))
    expect(bookEntry(w.state,HOME_FISH[0]!)).toMatchObject({found:true,count:14,max:'2.24 kg',
      min:old?'0.48 kg':m35?'0.12 kg':'0.22 kg',minLabel:m35?'最小':'已知最小',giant:true,mini:true})
    w.setComfort(true)
    expect(mem.get(SAVE_KEY+'.previous')).toBe(JSON.stringify(legacy))
    expect(restore().state).toEqual(w.state)
  })
  it('preserves both size stamps, quirks and exact extrema through sale, growth, reload and a new catch',()=>{
    const {restore}=profile({...freshSave(),starCoins:90}),w=restore()
    w.register(sample('a',.26));w.addToBasket()
    w.register(sample('b',1.64));w.addToTank()
    w.buyFood('star_pellets')
    expect(w.sell().count).toBe(2)
    const next=restore()
    expect(discoveries(next.state)).toBe(1)
    const e=bookEntry(next.state,HOME_FISH[0]!)
    expect(e).toMatchObject({found:true,count:2,max:'2.05 kg',min:'0.26 kg',minLabel:'最小',
      quirks:['static_fuzzy','shiny_pastel'],giant:true,mini:true})
    next.register(sample('c',.23))
    expect(restore().state.dex.smallestKg.dew_guppy).toBe(.23)
  })
  it('does not award a pending fossil when importing M3 until it is revived',()=>{
    const v=freshSave(),d=SPECIES.get('rewind_coelacanth')!
    const bone={...sample('bone',.41),speciesId:d.id,caughtInPond:TAPE}
    const {restore}=profile({...v,dex:undefined,selectedPond:TAPE,unlockedPonds:POND_WORLD_IDS.slice(0,5),
      shop:{...v.shop,unlockedPasses:STAR_PASS_IDS.slice(0,5)},m2:{...v.m2,pending:bone},voyage:{...v.voyage,bone:'bone'}})
    const w=restore()
    expect(w.sleepingBone).toBe(true)
    expect(bookEntry(w.state,d)).toMatchObject({found:false,count:0,min:'—'})
    expect(w.revive()).toBe(true)
    expect(w.revive()).toBe(false)
    expect(bookEntry(restore().state,d)).toMatchObject({found:true,count:1,min:'0.41 kg'})
  })
  it('never invents a sold minimum and rejects malformed independent records',()=>{
    const s=freshSave()
    const old=decode({...s,dex:undefined,dexCatchCounts:{dew_guppy:2}})
    expect(bookEntry(old,HOME_FISH[0]!)).toMatchObject({found:true,min:'—',max:'—',minLabel:'已知最小'})
    for(const field of [{schema:2},{smallestKg:{dew_guppy:0}},{smallestKg:{bad:12}},{historical:['bad']}]){
      expect(decode({...s,dex:{...s.dex,...field}})).toBeNull()
    }
  })
})
