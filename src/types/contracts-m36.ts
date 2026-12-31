import type { Vector3 } from 'three'

/** Transient renderer/input state only. V1 and its M3.5 extensions stay byte-compatible. */
export interface FocusUniforms {
  uFocusDim:{value:number}
  uPondCenter:{value:Vector3}
  uPondRadius:{value:number}
}
export type CastStyle='aim'|'swing'
export type BodyPhase='hidden'|'hooked'|'snatched'|'leaping'|'dangling'|'bouncing'|'held'|'thrown'|'to_tank'|'to_basket'
