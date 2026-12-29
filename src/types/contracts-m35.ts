import type { BaitId, FishQuirkTag } from './contracts'
import type { ChumId } from './contracts-shop'

/** Additions only. The V1, M2 and M3 fields remain authoritative. */
export const M35_LIMITS={mr:46,vr:48,triangles:55_000} as const
export type Point=[number,number,number]
export type PointingHand='left'|'right'
export type ReelState='away'|'near'|'locked'|'wind'|'release'|'reverse'
export interface DexLog {
  readonly schema:1
  readonly smallestKg:Readonly<Record<string,number>>
  /** Older saves could lose the weight of an already sold catch. */
  readonly historical:readonly string[]
}

export type IconName=BaitId|ChumId|Exclude<FishQuirkTag,'none'>|'rod'|'tuner'|'star_pellets'|
  'bot'|'starbot'|'basket'|'tank'|'crown'|'clock'|'shield'|'oddity'|'book'|'star'|'bounty'|'line'|'ticket'|'tools'
export type PanelButton={x:number,y:number,w:number,h:number,act:()=>void,key:string}
