import './style.css'
import './interface/fishing.css'
import './interface/cards.css'
import { Scene, WebGLRenderer } from 'three'
import { PerfBudgetHUD } from './core/PerfBudgetHUD'
import { WebXRSessionManager } from './core/WebXRSessionManager'
import { DesktopMRSimulator } from './sim/DesktopMRSimulator'
import { AssetShowcase } from './sim/AssetShowcase'
import { Drawing } from './spatial/Drawing'
import { SpatialUI } from './interface/SpatialUI'
import { clockTime } from './shaders/ToyFlatCelShader'
import type { XRRuntimeMode } from './types/contracts'

const params=new URLSearchParams(location.search)
const showroom=params.get('showcase')==='1'
const canvas=document.querySelector<HTMLCanvasElement>('#world')!
const scene=new Scene()
const renderer=new WebGLRenderer({canvas,alpha:true,stencil:true,antialias:true})
renderer.shadowMap.enabled=false
renderer.setClearAlpha(0)
scene.background=null
const hud=new PerfBudgetHUD(renderer)
const audio=document.querySelector<HTMLButtonElement>('#audio')!
const notice=document.querySelector<HTMLElement>('#notice')!
let timeout=0
function notify(message:string) {
  clearTimeout(timeout)
  notice.textContent=message
  notice.hidden=false
  timeout=window.setTimeout(()=>{notice.hidden=true},2300)
}

let mode:XRRuntimeMode=showroom?'showcase':'desktop_sim'
const gallery=showroom?new AssetShowcase(canvas):null
const draw=showroom?null:new Drawing(notify)
let audioChosen=false
function startPlay(){
  if(!audioChosen && draw){
    audioChosen=true
    draw.sound.unlockFromUserGesture()
    syncAudio()
  }
}
const sim=draw?new DesktopMRSimulator(draw,canvas,startPlay):null
const spatial=sim?new SpatialUI(sim.game):null
const camera=gallery?.camera??sim!.camera
let xr:WebXRSessionManager|undefined
function syncAudio(){
  audio.classList.toggle('on',!!draw?.sound.enabled)
  audio.ariaLabel=audio.title=draw?.sound.enabled?'关闭音效':'开启音效'
}
function changeMode(next:XRRuntimeMode) {
  mode=next
  hud.session(next!=='desktop_sim',next==='mr_passthrough')
  scene.background=null
  renderer.setClearAlpha(0)
  if(next==='desktop_sim') sim!.leaveXR()
  else sim!.enterXR(next==='mr_passthrough')
  syncAudio()
}
if(gallery){
  document.body.className='showcase'
  document.querySelector('#subtitle')!.textContent='玩具陈列'
  document.querySelector('#hint')!.textContent='拖动旋转　·　点击玩具放大或还原'
  const route=document.querySelector<HTMLAnchorElement>('#route')!
  route.href='?sim=1'
  route.innerHTML='<svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/></svg><span>返回星湖</span>'
  route.ariaLabel='返回星湖'
  scene.add(gallery)
} else if(sim && draw){
  scene.add(sim.room,draw.focus.curtain,draw.pond,draw.guide,draw.desk,sim.tools.left,sim.tools.right,sim.game.world,spatial!)
  sim.game.onChange=()=>{
    spatial!.refresh()
    if(!sim.game.xr) sim.ui.refresh()
  }
  audio.onclick=()=>{
    audioChosen=true
    if(draw.sound.enabled) draw.sound.enabled=false
    else {
      draw.sound.unlockFromUserGesture()
      draw.sound.playPortalBubbleOpen()
    }
    syncAudio()
  }
  if(params.get('sim')!=='1' && location.protocol!=='file:') {
    xr=new WebXRSessionManager(renderer,sim.tools,draw,document.querySelector('#xr')!,changeMode,notify,sim.game,startPlay)
  }
}

function resize(){
  if(renderer.xr.isPresenting) return
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio))
  renderer.setSize(innerWidth,innerHeight)
  sim?.resize()
  gallery?.resize()
}
resize()
window.addEventListener('resize',resize)
let last=0
function animate(now:number,frame?:XRFrame) {
  const dt=Math.max(0,Math.min(.08,(now-last)/1000))
  last=now
  clockTime.value+=dt
  if(frame && xr) xr.update(frame,dt)
  draw?.update(dt)
  sim?.game.update(dt,clockTime.value)
  sim?.update()
  spatial?.update(dt)
  gallery?.update(clockTime.value)
  renderer.render(scene,camera)
  hud.update(now,draw?.pond.visible?1:0)
}
renderer.setAnimationLoop(animate)

// Read-only diagnostic snapshot. Capture drives the real UI for all interactions.
Object.defineProperty(window,'pondReport',{value:()=>({
  ...hud.snapshot(),mode,pond:draw?.pond.getState()??null,desk:!!draw?.desk.visible,
  drawing:!!draw?.drawing,guide:!!draw?.guide.visible,
  game:sim?.game.snapshot()??null,
  camera:sim&&!sim.game.xr?{view:camera.matrixWorldInverse.toArray(),projection:camera.projectionMatrix.toArray()}:null,
  stencil:renderer.getContext().getContextAttributes()?.stencil,
  webgl2:renderer.getContext() instanceof WebGL2RenderingContext,
})})
