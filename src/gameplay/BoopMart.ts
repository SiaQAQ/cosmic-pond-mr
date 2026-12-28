import { POND_WORLD_IDS, type CaughtFishInstance, type CosmicPondSaveV1, type PondWorldId } from '../types/contracts'
import { STAR_PASS_IDS, type ChumId, type HotOrderDef, type ShopSaveExtension, type StarPassId, type StarPassRequirementProgress } from '../types/contracts-shop'
import { HOME, pondFish } from './Angling'

export const CHUM:Record<ChumId,{name:string,price:number,short:string,benefit:string,icon:string}>={
  bubble_chum:{name:'冒泡香香粉',price:25,short:'咬钩时间减半',benefit:'鱼群靠拢浮标，等待咬钩时间减半。',icon:'bubble'},
  calm_mint_drops:{name:'镇静薄荷球',price:35,short:'张力增长减 35%',benefit:'鱼挣扎变轻，张力增长减缓 35%。',icon:'mint'},
  giant_puff_treat:{name:'巨无霸膨化粮',price:50,short:'稀有权重加 60%',benefit:'稀有和传说权重增加 60%，更容易钓到大个头。',icon:'puff'},
  rainbow_shiny_flakes:{name:'彩虹闪光碎屑',price:70,short:'闪光鱼卖 1.6 倍',benefit:'吸引星际奇物和闪光鱼。闪光渔获售价 ×1.6。',icon:'flakes'},
}
export const ORDERS:readonly HotOrderDef[]=[
  {speciesId:'dew_guppy',client:'拉面星大厨',quantity:2,multiplier:1.8,dust:1},
  {speciesId:'mint_moon',client:'月面烘焙社',quantity:2,multiplier:1.8,dust:1},
  {speciesId:'orchid_octo',client:'八爪快递站',quantity:1,multiplier:1.8,dust:1},
  {speciesId:'comet_loach',client:'泡泡天文馆',quantity:1,multiplier:1.8,dust:1},
]
const clients=['温泉面馆','芝士气象台','月球转运站','倒带修理铺','浴缸俱乐部']
const destinations=POND_WORLD_IDS.map((id,i):readonly HotOrderDef[]=>i===0?ORDERS:
  pondFish(id).slice(0,4).map(f=>({
    speciesId:f.id,client:clients[i-1]!,quantity:1,multiplier:1.8,dust:1,
  })))
export function currentOrder(n:number,world:PondWorldId=HOME){
  const orders=destinations[POND_WORLD_IDS.indexOf(world)]!
  return orders[n%orders.length]!
}
export const ROUTE=[
  {name:'蘑菇星湖',tease:'在蘑菇岛下找一顶歪皇冠',price:0,types:0,orders:0},
  {name:'拉面浓汤池',tease:'当心从天而降的筷子！',price:120,types:4,orders:0},
  {name:'惊恐太阳芝士湾',tease:'太阳尖叫时，记得松手',price:260,types:3,orders:2},
  {name:'失重水泡月球坑',tease:'水泡会飘进客厅！',price:420,types:4,orders:3},
  {name:'时光倒流复古池',tease:'倒放时要反着拉！',price:620,types:4,orders:4},
  {name:'大黄鸭澡堂海',tease:'VIP 航线 · 迎战小海怪咕噜波',price:900,types:0,orders:0},
] as const
export function newShop(v:CosmicPondSaveV1):ShopSaveExtension {
  return {schema:1,basket:[],locked:[],activeChum:null,
    unlockedPasses:STAR_PASS_IDS.filter((_,i)=>v.unlockedPonds.includes(POND_WORLD_IDS[i]!)),
    ordersCompleted:0,orderProgress:0,stardust:0,clueMisses:0}
}
export function localDiversity(s:CosmicPondSaveV1,index=0){
  let n=0
  for(const f of pondFish(POND_WORLD_IDS[index]!)) if(s.dexCatchCounts[f.id]) n++
  return n
}
export function kingClue(s:CosmicPondSaveV1){
  return !s.dexCatchCounts.crooked_king && localDiversity(s)>=4
}
// After a run of repeats, a missing native species visits the lake. Neither
// selling a fish nor reloading resets the player's discovery progress.
export function visitor(s:CosmicPondSaveV1){
  const pool=pondFish(s.selectedPond),first=s.selectedPond===HOME
  let total=0,unique=0
  for(const f of pool){
    const count=s.dexCatchCounts[f.id]??0
    total+=count
    if(count) unique++
  }
  if(total>=(first?10:8) && unique<(first?4:5)) return pool.find(f=>!s.dexCatchCounts[f.id])
}
export function routeProgress(s:CosmicPondSaveV1 & {shop:ShopSaveExtension},id:StarPassId):StarPassRequirementProgress{
  const i=STAR_PASS_IDS.indexOf(id),def=ROUTE[i]!
  const owned=s.shop.unlockedPasses, issued=owned.includes(id), available=i<=4
  const previous=i===0||STAR_PASS_IDS.slice(0,i).every(p=>owned.includes(p))
  const hasKing=!!s.dexCatchCounts.crooked_king
  const caught=i?localDiversity(s,i-1):0, orders=s.shop.ordersCompleted
  const enough=previous && caught>=def.types && (i!==1 || hasKing) && orders>=def.orders
  const canBuy=available&&!issued&&enough&&s.starCoins>=def.price
  let hint=''
  if(issued)hint=i===0?'起点已开放':i===1?'已盖章 · 星湖卖鱼加成 10%':'已签发 · 可随时前往'
  else if(i===1){
    if(caught<4) hint='再钓 '+(4-caught)+' 种星湖新鱼'+(hasKing?'':'，找到呆王鱼')
    else if(!hasKing) hint='朝紫蘑菇旁的金圈抛竿，呆王必咬！'
    else if(!canBuy) hint='还差 '+(def.price-s.starCoins)+' 星币'
    else hint='可以盖章了！'
  }else if(i===5)hint='印章 '+owned.filter(p=>p!=='pass_p6').length+'/5　零件 '+s.keyPartsCollected.length+'/5'
  else if(enough) hint=canBuy?'已达标，购证开启星塘！':'还差 '+(def.price-s.starCoins)+' 星币'
  else hint='前站鱼种 '+Math.min(caught,def.types)+'/'+def.types+'　悬赏 '+Math.min(orders,def.orders)+'/'+def.orders
  return {id,world:POND_WORLD_IDS[i]!,issued,previous,price:def.price,caught,target:def.types,hasKing,
    orders,orderTarget:def.orders,canBuy,hint,available}
}
export const matchesOrder=(fish:CaughtFishInstance,order:HotOrderDef)=>fish.speciesId===order.speciesId
