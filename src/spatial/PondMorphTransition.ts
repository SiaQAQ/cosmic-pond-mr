/** Collapse around the existing stencil centre, swap at the narrowest
 * point, overshoot, and settle. The aperture never closes or fades to black. */
export class PondMorphTransition {
  progress=1
  scale=1
  private swapped=true
  start(){
    this.progress=0
    this.swapped=false
    this.scale=1
  }
  update(dt:number){
    if(this.progress>=1)return false
    const t=this.progress=Math.min(1,this.progress+dt/.45)
    const u=t<.42?t/.42:t<.78?(t-.42)/.36:(t-.78)/.22
    const s=u*u*(3-2*u)
    this.scale=t<.42?1-.23*s:t<.78?.77+.298*s:1.068-.068*s
    if(t<.42||this.swapped) return false
    this.swapped=true
    return true
  }
}
