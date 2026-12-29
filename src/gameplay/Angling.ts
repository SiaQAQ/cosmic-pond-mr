import type { ChumId, TensionVisualState } from '../types/contracts-shop'
import {
  BAIT_IDS, FISH_CATALOG_SUMMARY, type BaitId, type CaughtFishInstance, type FishSpeciesDef,
  type KeyPartIndex, type PondGimmickSnapshot, type PondWorldId, type UpgradeTier,
} from '../types/contracts'

export const HOME: PondWorldId='shroomlight_reef'
export const OPEN_WATER: PondGimmickSnapshot={
  worldId:HOME,ramenHotBubbleActive:false,ramenChopstickThreat:0,sunScreamState:'calm',
  floatingBubbleCount:0,timeReversed:false,bossPhase:0,
}

export type FoodId='star_pellets'|'frenzy_chum'|'legend_cookie'|'oddity_popcorn'
export const FOOD_IDS:readonly FoodId[]=['star_pellets','frenzy_chum','legend_cookie','oddity_popcorn'] as const
export interface SpecialFoodDef {
  readonly id:FoodId
  readonly name:string
  readonly price:number
  readonly target:'tank'|'pond'
  readonly charges:number
  readonly benefit:string
  readonly short:string
}
export const SPECIAL_FOODS:Record<FoodId,SpecialFoodDef>={
  star_pellets:{
    id:'star_pellets',name:'星光成长颗粒',price:18,target:'tank',charges:1,
    benefit:'喂给水族箱全员：体重 +25%、身价 +35%（每条最多喂 2 次）',short:'缸内鱼增重增值',
  },
  frenzy_chum:{
    id:'frenzy_chum',name:'狂热冒泡撒料',price:24,target:'pond',charges:5,
    benefit:'撒入星塘（持续 5 竿）：咬钩等待减半，窗口延长 1 秒',short:'5 竿极速咬钩',
  },
  legend_cookie:{
    id:'legend_cookie',name:'传说吸引甜饼',price:45,target:'pond',charges:3,
    benefit:'撒入星塘（持续 3 竿）：稀有率 ×2，传说星鱼率 ×4',short:'3 竿传说高爆',
  },
  oddity_popcorn:{
    id:'oddity_popcorn',name:'奇物磁力爆米花',price:30,target:'pond',charges:3,
    benefit:'撒入星塘（持续 3 竿）：吸引跨星系离谱奇物现身',short:'3 竿吸引奇物',
  },
}

export interface PondStageDef {
  readonly id:PondWorldId
  readonly stage:1|2|3|4|5|6
  readonly name:string
  readonly passName:string
  readonly price:number
  readonly tagline:string
  readonly keyPart?:KeyPartIndex
  readonly shallow:readonly [number,number,number]
  readonly mid:readonly [number,number,number]
  readonly deep:readonly [number,number,number]
  readonly water:readonly [number,number,number]
  readonly rimA:readonly [number,number,number]
  readonly rimB:readonly [number,number,number]
  readonly beam:readonly [number,number,number]
}

export const POND_STAGES:readonly PondStageDef[]=[
  {
    id:'shroomlight_reef',stage:1,name:'蘑菇星湖',passName:'星湖基础许可',price:0,
    tagline:'清澈松石新手星湖 · 收集 1 号星核零件',keyPart:1,
    shallow:[.39,.89,.87],mid:[.09,.55,.69],deep:[.08,.30,.48],
    water:[.48,.93,.92],rimA:[.57,1.,.945],rimB:[.845,.749,1.],beam:[.78,1.,.983],
  },
  {
    id:'cosmic_ramen_bowl',stage:2,name:'拉面浓汤池',passName:'拉面池星际通行证',price:120,
    tagline:'蛋黄岛冒热泡时抛竿，抢在筷子前收线',keyPart:2,
    shallow:[.65,.93,.81],mid:[.34,.72,.60],deep:[.16,.45,.47],
    water:[.56,.89,.76],rimA:[.99,.954,.895],rimB:[1.,.795,.49],beam:[1.,.93,.72],
  },
  {
    id:'nervous_sun_cheese_bay',stage:3,name:'惊恐太阳芝士湾',passName:'芝士湾星际通行证',price:260,
    tagline:'拉丝芝士暖阳海湾 · 解锁 5 种芝士海怪与 3 号零件',keyPart:3,
    shallow:[.99,.89,.56],mid:[.90,.63,.35],deep:[.64,.35,.26],
    water:[1.,.92,.62],rimA:[1.,.88,.50],rimB:[.98,.66,.54],beam:[1.,.95,.75],
  },
  {
    id:'zerog_bubble_crater',stage:4,name:'失重水泡月球坑',passName:'月球坑星际通行证',price:420,
    tagline:'失重薰衣草星海坑 · 解锁 5 种太空鱼与 4 号零件',keyPart:4,
    shallow:[.68,.74,.99],mid:[.42,.47,.83],deep:[.22,.24,.52],
    water:[.72,.84,1.],rimA:[.67,.92,1.],rimB:[.82,.69,1.],beam:[.83,.89,1.],
  },
  {
    id:'rewind_tape_lagoon',stage:5,name:'时光倒流复古池',passName:'复古池星际通行证',price:620,
    tagline:'薄荷磁带复古泻湖 · 解锁 5 种发条鱼与 5 号零件',keyPart:5,
    shallow:[.51,.89,.79],mid:[.33,.57,.65],deep:[.22,.27,.46],
    water:[.59,.93,.84],rimA:[.58,.96,.85],rimB:[.96,.68,.80],beam:[.81,1.,.93],
  },
  {
    id:'cloud_ducky_bath_sea',stage:6,name:'云端大黄鸭澡堂海',passName:'云端澡堂终极通行证',price:900,
    tagline:'终极云朵泡沫海 · 集齐 5 站印章，解锁鸭嘴鲸传奇渔获',
    shallow:[.69,.92,1.],mid:[.45,.70,.93],deep:[.28,.45,.74],
    water:[.79,.96,1.],rimA:[1.,.91,.58],rimB:[1.,.74,.86],beam:[.92,.98,1.],
  },
] as const
export const STAGE_BY_ID:ReadonlyMap<PondWorldId,PondStageDef>=new Map(POND_STAGES.map(s=>[s.id,s]))

export const BAITS: Record<BaitId,{name:string,price:number,benefit:string,wait:number}> = {
  gummy_worm:     {name:'软糖虫',price:0,benefit:'入门万能软糖，随时可用',wait:1},
  cheese_puff:    {name:'膨化芝士球',price:12,benefit:'芝士系与泡泡鱼更爱咬钩',wait:.95},
  noodle_knot:    {name:'打结拉面团',price:16,benefit:'咬钩窗口延长 1.2 秒，拉面鱼最爱',wait:.89},
  catnip_marble:  {name:'猫薄荷玻璃珠',price:24,benefit:'章鱼与太空鱼更爱咬钩',wait:.9},
  rewind_battery: {name:'复古 5 号电池',price:32,benefit:'等待时间缩短 45%，复古鱼最爱',wait:.55},
  mini_duck_lure: {name:'闪亮迷你鸭饵',price:65,benefit:'更容易钓到闪光鱼与呆王鱼',wait:.82},
}
export const ROD_UPGRADES = [
  {name:'木柄玩具竿',price:0,benefit:'手摇和电动收线'},
  {name:'强磁抗抖轮',price:28,benefit:'抛投更稳，张力增长减缓'},
  {name:'涡轮舒适马达',price:65,benefit:'马达加速，张力更稳'},
  {name:'黄金彩虹竿',price:135,benefit:'拉力更大，收线再提速'},
] as const
export const TUNER_UPGRADES = [
  {name:'星湖调频仪',price:0,benefit:'开塘和召唤水族台'},
  {name:'巨型生态环',price:24,benefit:'开塘达 1.35 米，扩大轻弹波范围'},
  {name:'微光声纳',price:58,benefit:'稀有鱼区出现星光提示'},
  {name:'全星系超频',price:120,benefit:'扩展声纳，提升稀有鱼率'},
] as const
export const RARITY_NAME={common:'普通',rare:'稀有',legendary:'传说',cosmic_oddity:'奇物'}
export const SPECIES:ReadonlyMap<string,FishSpeciesDef>=new Map(FISH_CATALOG_SUMMARY.map(f=>[f.id,f]))
export const HOME_FISH:readonly FishSpeciesDef[]=FISH_CATALOG_SUMMARY.filter(f=>f.pond===HOME)
export const ODDITY_FISH:readonly FishSpeciesDef[]=FISH_CATALOG_SUMMARY.filter(f=>f.pond==='any')
const POND_POOL:ReadonlyMap<PondWorldId,readonly FishSpeciesDef[]>=new Map(
  POND_STAGES.map(s=>[s.id,FISH_CATALOG_SUMMARY.filter(f=>f.pond===s.id)]),
)
export function pondFish(worldId:PondWorldId):readonly FishSpeciesDef[] {
  return POND_POOL.get(worldId)??HOME_FISH
}
export const baitNumber = (bait:BaitId) => BAIT_IDS.indexOf(bait)
export function reward(fish:CaughtFishInstance,fedCount=0) {
  const def=SPECIES.get(fish.speciesId)!
  const base=Math.max(1,Math.round(def.coinReward*(.77+.23*fish.weightKg/def.baseWeightKg)))
  const boost=fedCount>0?1+.35*Math.min(2,fedCount):1
  return Math.max(1,Math.round(base*boost*(fish.quirk==='shiny_pastel'?1.6:1)))
}

export function tensionState(tension:number):TensionVisualState {
  return tension>=.78?'danger':tension>=.48?'taut':'relaxed'
}
// Numerical sublevels remain in diagnostic reports for older clients.
export function tensionLevel(tension:number):0|1|2|3 {
  return tension>=.78?3:tension>=.48?2:tension>=.35?1:0
}
export function lineShake(t:number){
  return t>=.78?.006+.004*(t-.78)/.22:t>=.48?.002+.002*(t-.48)/.30:0
}

export function schoolChance(index:number, bait:BaitId, sonar:boolean, spot:boolean,
  worldId:PondWorldId=HOME, legendBoost=false, chum?:ChumId) {
  const def=pondFish(worldId)[index]!
  let weight=index===0?37:index===1?32:index===2?14:index===3?14:3
  if(def.preferredBait===bait) weight*=index===4?5:1.75
  if(def.rarity!=='common' && sonar) weight*=1.38
  if(spot) weight*=index===4?4.1:index>=2?1.7:.76
  if(legendBoost) weight*=index===4?4:index>=2?2:1
  if(chum==='giant_puff_treat' && (def.rarity==='rare'||def.rarity==='legendary')) weight*=1.6
  return weight
}
export function chooseSpecies(roll:number,bait:BaitId,tuner:UpgradeTier,spot:boolean,
  worldId:PondWorldId=HOME, legendBoost=false, oddityBoost=false,chum?:ChumId,visiting=false) {
  let safeRoll=Math.min(.99999999,Math.max(0,roll))
  const oddity=oddityBoost?.34:chum==='rainbow_shiny_flakes'?.24:visiting?.046:0
  if(safeRoll<oddity){
    const idx=Math.min(ODDITY_FISH.length-1,Math.floor(safeRoll/oddity*ODDITY_FISH.length))
    return ODDITY_FISH[idx]!
  }
  safeRoll=(safeRoll-oddity)/(1-oddity)
  const pool=pondFish(worldId)
  let total=0
  for(let i=0;i<pool.length;i++) total+=schoolChance(i,bait,tuner===4,spot,worldId,legendBoost,chum)
  let pick=safeRoll*total
  for(let i=0;i<pool.length;i++){
    pick-=schoolChance(i,bait,tuner===4,spot,worldId,legendBoost,chum)
    if(pick<0) return pool[i]!
  }
  return pool[0]!
}
