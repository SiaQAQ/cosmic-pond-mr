import type { SaveData } from '../core/SaveStorage'
import type { FishSpeciesDef } from '../types/contracts'
import { ODDITY_FISH,POND_STAGES,pondFish } from './Angling'
import { QUIRKS } from './Voyage'

// Page identity and navigation are shared by HTML and the 512px terminal.
// A second bank of icons becomes available when more worlds are released.
export const BOOK_PAGES=[
  ...POND_STAGES.slice(0,5).map((s,i)=>({
    id:s.id,title:s.name,short:'P'+(i+1),world:i,species:pondFish(s.id),
  })),
  {id:'any',title:'星际奇物',short:'奇物',world:-1,species:ODDITY_FISH},
]
export const BOOK_SIZE=BOOK_PAGES.reduce((n,p)=>n+p.species.length,0)
export function bookStrip(page:number,n=BOOK_PAGES.length){
  const limit=n>6?5:6,begin=Math.floor(page/limit)*limit
  return {begin,end:Math.min(n,begin+limit),next:n<=6?-1:begin+limit<n?begin+limit:0}
}
export function discoveries(s:SaveData){
  return BOOK_PAGES.reduce((n,p)=>n+p.species.filter(f=>s.dexCatchCounts[f.id]).length,0)
}
export function bookEntry(s:SaveData,def:FishSpeciesDef){
  const id=def.id,bits=s.voyage.stamps[id]??0
  const count=s.dexCatchCounts[id]??0
  const max=s.bestCatchBySpecies[id]?.weightKg,min=s.dex.smallestKg[id]
  const quirks=QUIRKS.filter(q=>q!=='none').filter(q=>(bits&(1<<(QUIRKS.indexOf(q)+1)))!==0)
  return {
    id,count,found:count>0,giant:!!(bits&2),mini:!!(bits&1),quirks,
    max:max===undefined?'—':max.toFixed(2)+' kg',min:min===undefined?'—':min.toFixed(2)+' kg',
    minLabel:s.dex.historical.includes(id)?'已知最小':'最小',
    clue:def.preferredBait==='any'?def.pond==='any'?'rainbow_shiny_flakes':'star':def.preferredBait,
  } as const
}
