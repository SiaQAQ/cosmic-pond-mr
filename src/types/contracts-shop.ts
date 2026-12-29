import type { CaughtFishInstance, PondWorldId } from './contracts'

// Companion to the frozen V1 save. A pass records a ticket, not a loaded level.
export type TensionVisualState='relaxed'|'taut'|'danger'
export type CatchPresentationState='presenting_on_hook'|'on_hook_swinging'|'held_in_left_hand'|'in_aquarium'|'in_basket'
export const CHUM_IDS=['bubble_chum','calm_mint_drops','giant_puff_treat','rainbow_shiny_flakes'] as const
export type ChumId=typeof CHUM_IDS[number]
export interface ActiveChumEffect {
  readonly id:ChumId
  readonly castsLeft:number
}
export const STAR_PASS_IDS=['pass_p1','pass_p2','pass_p3','pass_p4','pass_p5','pass_p6'] as const
export type StarPassId=typeof STAR_PASS_IDS[number]
export interface StarPassRequirementProgress {
  readonly id:StarPassId
  readonly world:PondWorldId
  readonly issued:boolean
  readonly previous:boolean
  readonly price:number
  readonly caught:number
  readonly target:number
  readonly hasKing:boolean
  readonly orders:number
  readonly orderTarget:number
  readonly canBuy:boolean
  readonly hint:string
  readonly available:boolean
}
export interface HotOrderDef {
  readonly speciesId:string
  readonly client:string
  readonly quantity:number
  readonly multiplier:number
  readonly dust:number
}
export interface ShopSaveExtension {
  readonly schema:1
  readonly basket:readonly CaughtFishInstance[]
  readonly locked:readonly string[]
  readonly activeChum:ActiveChumEffect|null
  readonly unlockedPasses:readonly StarPassId[]
  readonly ordersCompleted:number
  readonly orderProgress:number
  readonly stardust:number
  readonly clueMisses:number
}
export interface SaleQuote {
  readonly coins:number
  readonly count:number
  readonly orderUnits:number
  readonly dust:number
  readonly tankCount:number
}
export type ShopTab='market'|'food'|'pass'|'gear'|'dex'
