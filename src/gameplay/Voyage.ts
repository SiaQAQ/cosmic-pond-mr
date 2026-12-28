import { POND_WORLD_IDS, type CaughtFishInstance, type FishQuirkTag, type PondWorldId } from '../types/contracts'
import { HOME, SPECIES } from './Angling'

/** One order per destination. Stamps survive the sale of even the smallest
 * fish. Bit 0/1 are the size records, bits 2–6 are the five personalities. */
export interface Voyage {
  readonly rounds:readonly number[]
  readonly partial:readonly number[]
  readonly stamps:Readonly<Record<string,number>>
  readonly bone:string|null
}
export const PARTS=['软木浮标芯','防烫弹簧圈','静音软耳塞','微型失重环','倒转小发条'] as const
export const QUIRKS:readonly FishQuirkTag[]=['none','monday_blues','socially_anxious','just_woke_up','static_fuzzy','shiny_pastel']
export const MOODS:Record<FishQuirkTag,string>={
  none:'',monday_blues:'周一不想上班',socially_anxious:'社恐发抖',just_woke_up:'刚睡醒',
  static_fuzzy:'自带静电',shiny_pastel:'限定闪光色',
}
export const QUIPS:Record<FishQuirkTag,string>={
  none:'',monday_blues:'请把我钓到星期五。',socially_anxious:'能不能只用一只眼睛看我？',
  just_woke_up:'再睡五分钟，鱼钩先别收。',static_fuzzy:'先碰一下门把手，谢谢。',shiny_pastel:'我把彩虹穿在身上啦！',
}
export const RAMEN='cosmic_ramen_bowl'
export const SUN='nervous_sun_cheese_bay'
export const MOON='zerog_bubble_crater'
export const TAPE='rewind_tape_lagoon'
export const titleOf=(f:CaughtFishInstance)=>{
  const size=f.crown==='giant_gold'?'巨无霸金冠':f.crown==='mini_gold'?'掌心迷你冠':''
  return size&&MOODS[f.quirk]?size+' · '+MOODS[f.quirk]:size||MOODS[f.quirk]
}
export const sizeClass=(ratio:number):CaughtFishInstance['crown']=>ratio<=.68?'mini_gold':ratio>=1.43?'giant_gold':'none'
export const scaleFor=(record:CaughtFishInstance)=>{
  const ratio=record.weightKg/SPECIES.get(record.speciesId)!.baseWeightKg
  return Math.min(1.19,Math.max(.79,Math.pow(ratio,.36)))
}

export function classifyQuirk(roll:number,shinyChance:number,mutant=false):FishQuirkTag{
  if(roll<shinyChance) return 'shiny_pastel'
  const r=(roll-shinyChance)/(1-shinyChance)
  return !mutant && r>=.52?'none':QUIRKS[1+Math.min(3,Math.floor(r*(mutant?4:4/.52)))]!
}
export function stampBits(f:CaughtFishInstance){
  const k=QUIRKS.indexOf(f.quirk)
  return (f.crown==='giant_gold'?2:f.crown==='mini_gold'?1:0) | (k>0?1<<(k+1):0)
}
export function newVoyage(round=0,partial=0,records:readonly CaughtFishInstance[]=[]):Voyage{
  const stamps:Record<string,number>={}
  for(const f of records){
    const bits=stampBits(f)
    if(bits) stamps[f.speciesId]=(stamps[f.speciesId]??0)|bits
  }
  return {rounds:[round,0,0,0,0,0],partial:[partial,0,0,0,0,0],stamps,bone:null}
}
export function delivered(v:Voyage,world:PondWorldId,progress:number,completed:boolean):Voyage{
  const i=POND_WORLD_IDS.indexOf(world),rounds=v.rounds.slice(),partial=v.partial.slice()
  partial[i]=progress
  if(completed) rounds[i]=rounds[i]!+1
  return {...v,rounds,partial}
}
export function worldClue(world:PondWorldId){
  switch(world){
    case RAMEN:return '装备打结拉面团，趁蛋黄岛冒热泡时投进金圈'
    case SUN:return '挂膨化芝士球，趁太阳吸气或惊呼时投向太阳下方'
    case MOON:return '瞄准裹着橙色金鱼的空中水球抛竿'
    case TAPE:return '挂复古 5 号电池投进金圈，提起鱼骨等倒放'
    case HOME:return '集齐 4 种星湖鱼后，抛向紫蘑菇旁的金圈'
    default:return '集齐五枚零件，等待澡堂海开航'
  }
}
