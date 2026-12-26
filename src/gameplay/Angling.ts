import {
  BAIT_IDS, FISH_CATALOG_SUMMARY, type BaitId, type CaughtFishInstance, type FishSpeciesDef,
  type PondGimmickSnapshot, type PondWorldId, type UpgradeTier,
} from '../types/contracts'

export const HOME: PondWorldId='shroomlight_reef'
export const OPEN_WATER: PondGimmickSnapshot={
  worldId:HOME,ramenHotBubbleActive:false,ramenChopstickThreat:0,sunScreamState:'calm',
  floatingBubbleCount:0,timeReversed:false,bossPhase:0,
}
export const BAITS: Record<BaitId,{name:string,price:number,benefit:string,wait:number}> = {
  gummy_worm:     {name:'软糖虫',price:0,benefit:'小跑鱼最爱，随时可用',wait:1},
  cheese_puff:    {name:'膨化芝士球',price:12,benefit:'彗星泡泡鳅更爱咬钩',wait:.95},
  noodle_knot:    {name:'打结拉面团',price:16,benefit:'咬钩窗口延长 1.2 秒',wait:.89},
  catnip_marble:  {name:'猫薄荷玻璃珠',price:24,benefit:'八爪啵更爱咬钩',wait:.9},
  rewind_battery: {name:'复古 5 号电池',price:32,benefit:'等待时间缩短 45%',wait:.55},
  mini_duck_lure: {name:'闪亮迷你鸭饵',price:65,benefit:'更容易遇见歪皇冠呆王',wait:.82},
}
export const ROD_UPGRADES = [
  {name:'木柄玩具竿',price:0,benefit:'手摇和电动收线'},
  {name:'强磁抗抖轮',price:28,benefit:'抛投更稳，张力增长减缓'},
  {name:'涡轮舒适马达',price:65,benefit:'电动收线提速 35%'},
  {name:'黄金彩虹竿',price:135,benefit:'拉力更大，收线再提速'},
] as const
export const TUNER_UPGRADES = [
  {name:'星湖调频仪',price:0,benefit:'开塘和召唤水族台'},
  {name:'巨型生态环',price:24,benefit:'最大半径升至 1.35 米'},
  {name:'微光声纳',price:58,benefit:'稀有鱼区出现星光提示'},
  {name:'全星系超频',price:120,benefit:'扩展声纳，提升稀有鱼率'},
] as const
export const RARITY_NAME={common:'普通',rare:'稀有',legendary:'传说',cosmic_oddity:'奇物'}
export const SPECIES:ReadonlyMap<string,FishSpeciesDef>=new Map(FISH_CATALOG_SUMMARY.map(f=>[f.id,f]))
export const HOME_FISH:readonly FishSpeciesDef[]=FISH_CATALOG_SUMMARY.filter(f=>f.pond===HOME)
export const baitNumber = (bait:BaitId) => BAIT_IDS.indexOf(bait)
export function reward(fish:CaughtFishInstance) {
  const def=SPECIES.get(fish.speciesId)!
  return Math.max(1,Math.round(def.coinReward*(.77+.23*fish.weightKg/def.baseWeightKg)))
}
export function schoolChance(index:number, bait:BaitId, sonar:boolean, spot:boolean) {
  // Select among the five local fish. A precise throw by the reef is always
  // useful, even if the player has not bought sonar or upgraded the rod.
  const def=HOME_FISH[index]!
  let weight=index===0?37:index===1?32:index===2?14:index===3?14:3
  if(def.preferredBait===bait) weight*=index===4?5:1.75
  if(def.rarity!=='common' && sonar) weight*=1.38
  if(spot) weight*=index===4?4.1:index>=2?1.7:.76
  return weight
}
export function chooseSpecies(roll:number,bait:BaitId,tuner:UpgradeTier,spot:boolean) {
  let total=0
  for(let i=0;i<HOME_FISH.length;i++) total+=schoolChance(i,bait,tuner===4,spot)
  let pick=Math.min(.99999999,Math.max(0,roll))*total
  for(let i=0;i<HOME_FISH.length;i++){
    pick-=schoolChance(i,bait,tuner===4,spot)
    if(pick<0) return HOME_FISH[i]!
  }
  return HOME_FISH[0]!
}
