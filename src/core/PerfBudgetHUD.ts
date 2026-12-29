import { M35_LIMITS } from '../types/contracts-m35'
import type { WebGLRenderer } from 'three'
import { PERF_BUDGETS, type PerfBudgetSnapshot } from '../types/contracts'

export class PerfBudgetHUD {
  private maxDraws:number=M35_LIMITS.vr
  private fps=0
  private start=0
  private frames=0
  private peakCalls=0
  private peakTriangles=0
  private hud=document.querySelector<HTMLElement>('#metrics')!
  private numbers=this.hud.querySelectorAll('b')
  private xr=false
  private xrStart=0
  private xrFrames=0
  private xrPrevious=0
  private xrSlow=0
  private xrLongest=0
  private readonly report=document.querySelector<HTMLElement>('#xr-summary')!
  private renderer:WebGLRenderer
  private ponds=0
  constructor(renderer:WebGLRenderer) { this.renderer=renderer }
  session(enter:boolean,passthrough=false) {
    this.maxDraws=passthrough?M35_LIMITS.mr:M35_LIMITS.vr
    if(!enter && this.xrFrames>0) {
      const ms=Math.max(1,performance.now()-this.xrStart)
      const rate=Math.round(this.xrFrames*1000/ms)
      this.report.textContent='上次头显会话 '+(ms/1000).toFixed(1)+' 秒　平均 '+rate+' FPS\n峰值 '+
        this.peakCalls+' DC / '+this.peakTriangles+' TRI\n帧间隔超过 20 ms 共 '+this.xrSlow+' 次　最长 '+this.xrLongest.toFixed(1)+' ms'
      this.report.hidden=false
    } else this.report.hidden=true
    this.xr=enter
    this.xrFrames=this.peakCalls=this.peakTriangles=this.start=this.frames=0
    this.xrStart=performance.now()
    this.xrPrevious=this.xrSlow=this.xrLongest=0
  }
  update(now:number,ponds:number) {
    if(this.xr){
      // Measure delivered frames only. 20 ms is a diagnostic threshold,
      // not a claim about the compositor or the display refresh rate.
      if(this.xrFrames){
        const interval=now-this.xrPrevious
        if(interval>20) this.xrSlow++
        this.xrLongest=Math.max(interval,this.xrLongest)
      }
      this.xrPrevious=now
      this.xrFrames++
    }
    if(!this.start) this.start=now
    const r=this.renderer.info.render
    this.ponds=ponds
    this.frames++
    this.peakCalls=Math.max(this.peakCalls,r.calls)
    this.peakTriangles=Math.max(this.peakTriangles,r.triangles)
    if(now-this.start<550) return
    this.fps=Math.round(1000*this.frames/(now-this.start))
    this.start=now
    this.frames=0
    if(this.xr) return
    this.numbers[0]!.textContent=String(this.fps)
    this.numbers[1]!.textContent=String(r.calls)
    this.numbers[2]!.textContent=String(r.triangles)
    this.hud.classList.toggle('over', !this.withinBudget())
  }
  private withinBudget(){
    return this.peakCalls<=this.maxDraws
      && this.peakTriangles<=PERF_BUDGETS.MR_MAX_TRIANGLES
      && this.ponds<=PERF_BUDGETS.MAX_ACTIVE_STENCIL_PONDS
  }
  snapshot():PerfBudgetSnapshot & {peakCalls:number,peakTriangles:number} {
    const r=this.renderer.info.render
    return {fps:this.fps,drawCalls:r.calls,triangles:r.triangles,activeStencilPonds:this.ponds,
      withinBudget:this.withinBudget(),peakCalls:this.peakCalls,peakTriangles:this.peakTriangles}
  }
}
