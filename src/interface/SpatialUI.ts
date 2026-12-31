import { Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import type { FishingSession } from '../gameplay/FishingSession'
import { CHUM } from '../gameplay/BoopMart'
import { CanvasArt } from '../shaders/CanvasArt'
import { outputColor } from '../shaders/ToyFlatCelShader'

function card(art:CanvasArt,tag:string){
  const mat=new ShaderMaterial({
    name:tag,transparent:true,depthWrite:false,depthTest:false,
    uniforms:{uCanvas:{value:art.texture}},
    vertexShader:`
      varying vec2 vUV;
      void main(){
        vUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUV;
      uniform sampler2D uCanvas;
      void main(){
        vec4 c=texture2D(uCanvas,vUV);
        float alpha=c.a;
        vec3 col=c.rgb;
        ${outputColor}
      }`,
  })
  const mesh=new Mesh(new PlaneGeometry(1,1),mat)
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.renderOrder=7
  return mesh
}

/** Only exceptional hazards use a small spatial sign. Ordinary fishing
 * and handling the catch leave the headset view unobstructed. */
export class SpatialUI extends Group {
  private game:FishingSession
  private readonly signArt=new CanvasArt(512,144)
  private readonly bubbleArt=new CanvasArt(512,128)
  readonly sign=card(this.signArt,'In-headset fishing hints')
  readonly bubble=card(this.bubbleArt,'BoopBot speech')
  private readonly normalAxis=new Vector3()
  private readonly local=new Vector3()
  private readonly delta=new Vector3()
  private lastLine=''
  private title=''
  private fish=false
  private tag=false
  private shoulder=0
  private textWidth=.267
  constructor(game:FishingSession){
    super()
    this.game=game
    this.name='Spatial feedback'
    this.sign.scale.set(.512,.144,1)
    this.add(this.sign,this.bubble)
    this.refresh()
  }
  private message(title:string){
    if(this.title===title) return
    this.title=title
    const c=this.signArt.ctx
    if(!c||!title)return
    c.clearRect(0,0,512,144)
    const danger=title.includes('来')||title.includes('尖叫')
    c.fillStyle=danger?'#bd334a':'#fff9e6'
    c.strokeStyle=danger?'#fff5cd':'#71d9bf'
    c.lineWidth=7
    c.beginPath()
    c.roundRect(11,14,490,114,57)
    c.stroke()
    c.fill()
    c.textBaseline='middle'
    c.textAlign='center'
    c.font='900 62px system-ui, sans-serif'
    c.fillStyle=danger?'#fff9e6':'#244d54'
    c.fillText(title,256,72,434)
    this.signArt.refresh()
  }
  private hints(){
    const g=this.game,q=g.rules
    if(!g.xr)return ''
    if(!g.draw.pond.visible && !g.draw.drawing)return '左扳机指地画圈'
    if(q.cue==='incoming')return '烤面包机来袭！'
    if(g.body.fossil && g.body.onLine)return '◀◀ 等待倒放'
    if(g.engine.getPhase()!=='reeling_fight')return ''
    if(q.cue==='scream')return '尖叫！松手'
    if(q.cue==='inhale')return '准备停摇'
    if(q.cue==='contest')return '筷子来了！'
    if(q.cue==='reverse')return '◀◀ 倒放中'
    return ''
  }
  refresh(){
    const g=this.game
    this.message(this.hints())
    const active=g.workshop.shop.activeChum,cast=g.engine.attached?g.engine.chum:undefined
    const id=cast??active?.id
    const tag=!!id && !g.catchRecord && !g.speakingFish
    const line=tag?'✦ '+CHUM[id!].name+'　'+(cast?'本竿生效':'剩 '+active!.castsLeft+' 竿'):g.speech
    if(this.lastLine===line && this.fish===g.speakingFish && tag===this.tag) return
    this.tag=tag
    this.lastLine=line
    this.fish=g.speakingFish
    const c=this.bubbleArt.ctx
    if(!c || !line) return
    c.clearRect(0,0,512,128)
    c.strokeStyle=this.fish?'#ffb77a':'#63c7b1'
    c.fillStyle='#fff9e6'
    c.lineWidth=6
    c.beginPath()
    c.roundRect(6,5,500,91,44)
    c.stroke()
    c.fill()
    c.beginPath()
    c.moveTo(223,91)
    c.lineTo(258,119)
    c.lineTo(280,91)
    c.stroke()
    c.fill()
    c.font='800 38px system-ui, sans-serif'
    c.textAlign='center'
    c.textBaseline='middle'
    c.fillStyle='#294955'
    c.fillText(line,256,51,457)
    this.bubbleArt.refresh()
    this.textWidth=Math.min(.375,.235+line.length*.007)
  }
  update(dt:number){
    const g=this.game,c=g.camera,b=this.bubble
    const sign=this.sign
    sign.visible=g.xr && !g.xrMarketOpen && !!this.title
    if(sign.visible){
      sign.quaternion.copy(c.quaternion)
      sign.position.set(0,-.478,-1.13).applyQuaternion(c.quaternion).add(c.position)
      sign.scale.set(.267,.075,1)
    }
    const fishSpeaking=this.fish && g.body.phase==='held' && !g.dragging
    b.visible=!g.xr && !g.xrMarketOpen && !g.atTank && !!this.lastLine && (this.tag?g.draw.pond.visible:this.fish?fishSpeaking:g.draw.desk.visible)
    if(!b.visible)return
    if(this.tag){
      const pond=g.draw.pond
      b.position.copy(pond.position)
      b.position.y+=.105
      this.delta.set(1,0,0).applyQuaternion(c.quaternion)
      this.delta.y=0
      b.position.addScaledVector(this.delta.normalize(),-.67*pond.scale.x)
      b.quaternion.copy(c.quaternion)
      b.scale.set(.395,.09875,1)
      return
    }
    this.normalAxis.set(0,1,0).applyQuaternion(c.quaternion)
    b.position.copy(this.fish?g.body.position:g.botPoint)
    const gap=this.fish?g.body.mesh.scale.x*1.54+.046:g.draw.desk.targetScale*.207
    this.shoulder+=(gap-this.shoulder)*(1-Math.exp(-dt*38))
    b.position.addScaledVector(this.normalAxis,Math.max(gap,this.shoulder))
    b.quaternion.copy(c.quaternion)
    let size=this.textWidth
    {
      // Keep speech inside a narrow monitor even if the viewer zooms in.
      this.local.copy(b.position).project(c)
      if(this.local.z<0 || this.local.z>1){b.visible=false;return}
      const span=Math.tan(c.fov*Math.PI/360)
      const depth=this.delta.subVectors(c.position,b.position).dot(this.normalAxis.set(0,0,1).applyQuaternion(c.quaternion))
      const halfHeight=Math.max(.12,span*depth)
      const halfWidth=halfHeight*c.aspect
      size=Math.min(halfWidth*1.58,halfHeight*.69,Math.max(size,halfWidth*(c.aspect<.82?1.26:.355)))
      const edge=1-size*.53/halfWidth
      this.local.x=Math.max(-edge,Math.min(edge,this.local.x))
      this.local.y=Math.min(.88-size*.165/halfHeight,this.local.y)
      b.position.copy(this.local).unproject(c)
    }
    b.scale.set(size,size*.25,1)
  }
}
