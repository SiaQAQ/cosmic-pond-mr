import { Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import { BOT, TANK, FIRST_FISH, type FishingSession } from '../gameplay/FishingSession'
import { BAITS, ROD_UPGRADES, SPECIES, TUNER_UPGRADES } from '../gameplay/Angling'
import { CanvasArt } from '../shaders/CanvasArt'
import { outputColor } from '../shaders/ToyFlatCelShader'

function card(art:CanvasArt,tag:string){
  const mat=new ShaderMaterial({
    name:tag,transparent:true,depthWrite:false,depthTest:false,
    uniforms:{uCanvas:{value:art.texture},uProgress:{value:-1},uStrain:{value:-1}},
    vertexShader:`
      varying vec2 vUV;
      void main(){
        vUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUV;
      uniform sampler2D uCanvas;
      uniform float uProgress,uStrain;
      void main(){
        vec4 c=texture2D(uCanvas,vUV);
        float alpha=c.a;
        vec3 col=c.rgb;
        if(uProgress>=0. && vUV.y>.108 && vUV.y<.183 && vUV.x>.07 && vUV.x<.93){
          float x=(vUV.x-.07)/.86;
          if(uStrain<0. || x<.48){
            col=x<=uProgress*(uStrain<0.?1.:.48)?vec3(.44,.94,.79):vec3(.09,.20,.24);
          }else if(x>.52){
            col=x-.52>uStrain*.48?vec3(.09,.20,.24):uStrain>.73?vec3(1.,.37,.31):vec3(1.,.81,.32);
          }
        }
        ${outputColor}
      }`,
  })
  const mesh=new Mesh(new PlaneGeometry(1,1),mat)
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.renderOrder=7
  return mesh
}

/** Two stereo planes. Only strings which changed are repainted, while charge,
 * time remaining, progress and tension are entirely shader-driven. */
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
  private details=''
  private fish=false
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
  private message(title:string,details:string){
    if(this.title===title && this.details===details) return
    this.title=title
    this.details=details
    const c=this.signArt.ctx
    if(!c) return
    c.clearRect(0,0,512,144)
    c.fillStyle='rgba(29,63,76,.94)'
    c.beginPath()
    c.roundRect(2,2,508,140,38)
    c.fill()
    c.strokeStyle='#c9fff0'
    c.lineWidth=3
    c.stroke()
    c.textAlign='center'
    c.textBaseline='middle'
    c.font='800 37px system-ui, sans-serif'
    c.fillStyle='#ffde8c'
    c.fillText(title,256,43,464)
    c.font='650 26px system-ui, sans-serif'
    c.fillStyle='#fffae8'
    c.fillText(details,256,90,466)
    this.signArt.refresh()
  }
  private hints(){
    const g=this.game,f=g.engine,w=g.workshop,s=w.state,over=g.hover,h=g.catchRecord
    switch(f.getPhase()){
      case 'charging_cast':return this.message('松开右扳机抛竿','轻轻一甩就好，落点自动吸附')
      case 'bobber_flying':
      case 'waiting_bite':return this.message('等浮标下沉','咬钩时右手轻抬　·　B 收钩')
      case 'bite_window':return this.message('咬钩啦！','轻抬右手，或按右扳机扬竿')
      case 'reeling_fight':return this.message(g.hot?'张力高，放慢摇轮':g.tools.cranking?'已吸附，按左扳机摇轮':
        g.auto?'马达正在收线':'左手靠近摇轮，或按住 A','收线进度　　　　鱼线张力')
      case 'line_snapped':return this.message('鱼线断了','慢一点摇，握住右侧键稳竿')
    }
    if(h){
      const fish=SPECIES.get(h.speciesId)!
      return this.message(fish.nameZh+'　'+h.weightKg.toFixed(2)+' kg',g.body.transferring?'正在送达…':
        g.body.phase==='held'?'松手投鱼　·　A 入缸　·　右扳机结算':
        '左侧握抓鱼　·　A 入缸　·　交鱼 +'+g.transferValue)
    }
    if(g.speech && !g.draw.desk.visible && !f.missed) return this.message('再试一次',g.speech)
    if(!g.draw.pond.visible) return this.message('左扳机指地画圈','按住 X 画小圈，可放置水族台')
    if(f.missed && g.speech) return this.message(g.speech,'等浮标下沉再扬竿')
    if(over===0 || over===2){
      const rod=over===0,tier=rod?s.rodTier:s.tunerTier
      const next=tier===4?null:(rod?ROD_UPGRADES:TUNER_UPGRADES)[tier]
      return this.message((rod?'钓竿':'调频仪')+' T'+tier+'　★ '+s.starCoins,
        next?'左扳机升级 '+next.name+'  ★ '+next.price:'已经满级')
    }
    if(over===1){
      const id=g.baitPreview,bait=BAITS[id]
      return this.message(bait.name+'　'+(s.equippedBait===id?'已装上':s.m2.baits.includes(id)?'可换上':'★ '+bait.price),
        '左摇杆左右挑饵　·　左扳机换上')
    }
    if(over>=FIRST_FISH){
      const item=w.tank[over-FIRST_FISH]
      if(item) return this.message(SPECIES.get(item.speciesId)!.nameZh,'按左侧握键，从缸里抓起')
    }
    if(over===BOT || over===TANK) return this.message('水族台 '+w.tank.length+' / 8　★ '+s.starCoins,'黄钮升竿　·　粉钮换饵　·　绿钮调频')
    return this.message('右扳机蓄力，松开抛竿',BAITS[f.bait].name+'　·　X + 左扳机画水族台')
  }
  refresh(){
    const g=this.game
    if(g.xr) this.hints()
    const line=g.speech
    if(this.lastLine===line && this.fish===g.speakingFish) return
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
    const g=this.game,c=g.camera,f=g.engine,b=this.bubble
    this.sign.visible=g.xr
    if(g.xr){
      const p=f.getPhase(),u=this.sign.material.uniforms
      u.uProgress!.value=p==='charging_cast'?f.charge:p==='bite_window'?f.biteRemaining:p==='reeling_fight'?f.progress:-1
      u.uStrain!.value=p==='reeling_fight'?f.getLineTension():-1
      this.sign.position.set(0,-.497,-1.13).applyQuaternion(c.quaternion).add(c.position)
      this.sign.quaternion.copy(c.quaternion)
    }
    b.visible=!!this.lastLine && (this.fish?g.body.phase==='held' && !g.dragging:g.draw.desk.visible)
    if(!b.visible) return
    this.normalAxis.set(0,1,0).applyQuaternion(c.quaternion)
    b.position.copy(this.fish?g.body.position:g.botPoint)
    const gap=this.fish?g.body.mesh.scale.x*1.54+.046:g.draw.desk.targetScale*.207
    this.shoulder+=(gap-this.shoulder)*(1-Math.exp(-dt*38))
    b.position.addScaledVector(this.normalAxis,Math.max(gap,this.shoulder))
    b.quaternion.copy(c.quaternion)
    let size=this.textWidth
    if(!g.xr){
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
    }else if(this.fish) size*=.76
    b.scale.set(size,size*.25,1)
  }
}
