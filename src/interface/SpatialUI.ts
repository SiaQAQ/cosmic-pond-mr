import { Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import { BOT, TANK, DEX, FIRST_FISH, type FishingSession } from '../gameplay/FishingSession'
import { BAITS, ROD_UPGRADES, SPECIES, STAGE_BY_ID, TUNER_UPGRADES } from '../gameplay/Angling'
import { titleOf } from '../gameplay/Voyage'
import { localHint,stationCue } from './WorldHints'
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

/** Two stereo planes. Tension is expressed directly on the 3D fishing line plus
 * simple text cues here—no tension bar. */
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
  private tag=false
  private compact=false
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
  private message(title:string,details=''){
    this.compact=!details
    if(this.title===title && this.details===details) return
    this.title=title
    this.details=details
    const c=this.signArt.ctx
    if(!c) return
    c.clearRect(0,0,512,144)
    if(this.compact){
      const danger=title.includes('断')||title.includes('尖叫'), taut=title.includes('绷')
      c.fillStyle=danger?'#bd334a':taut?'#ffe194':'#fff9e6'
      c.strokeStyle=danger?'#fff5cd':taut?'#f8ae43':'#71d9bf'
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
      return
    }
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
    const q=g.rules
    if(f.getPhase()==='reeling_fight'){
      if(g.reelState==='release') this.message('放线中')
      else if(q.cue==='scream')this.message('尖叫！松手')
      else if(g.visual==='danger') this.message('快断了！松一松')
      else if(g.reelState==='near') this.message('握住转盘')
      else if(g.xr&&q.cue==='incoming')this.message('左扳机弹开！')
      else if(g.xr&&q.cue==='contest')this.message('筷子来了，快摇！')
      else if(g.xr&&q.cue==='reverse')this.message('◀◀ 松线或反摇')
      else if(g.xr&&q.cue==='inhale')this.message('准备停摇')
      else if(g.visual==='taut') this.message('线绷紧了')
      else if(g.tools.reelLocked)this.message(g.reelState==='locked'?'已握住 · 转一圈':f.struggling?'鱼在发力':'趁现在收线')
      else if(g.xr&&!g.motorHeld&&!g.auto)this.message('左手靠近摇轮','或按右手 A 键收线')
      return
    }
    if(!g.xr) return
    if(g.tools.cranking&&f.getPhase()==='idle')return this.message(g.tools.reelLocked?'已握住':'握住转盘')
    switch(f.getPhase()){
      case 'charging_cast':return g.aimedOrb>=0?this.message('瞄准水球啦！','松开右扳机破泡'):f.flight.rim?this.message('将碰到池沿','稍等力度回落'):this.message('后拉加力 · 松手抛竿','看准星星，也可以向前甩')
      case 'bobber_flying':
      case 'waiting_bite':return this.message('等浮标下沉','咬钩时右手轻抬　·　B 收钩')
      case 'bite_window':return this.message('咬钩啦！','轻抬右手，或按右扳机扬竿')
      case 'line_snapped':return f.stolen?this.message('筷子抢走了鱼','上钩后迅速摇轮或按住 A'):this.message('鱼线断了','鱼线变红抖动时松手缓一缓')
    }
    if(h){
      const fish=SPECIES.get(h.speciesId)!
      if(g.body.phase==='lift_wait') return this.message('轻提右竿')
      if(g.body.phase==='dangling'){
        if(g.body.fossil)return this.message(stationCue(g),'保持悬吊，等鱼骨变回活鱼')
        if(g.nearFish) return this.message('捏住摘鱼')
        return this.message(titleOf(h)||'左手靠近鱼身','靠近鱼身，按住左侧握键摘鱼')
      }
      if(g.atTank) return this.message(g.full?'缸满，松手进篓':'松手入缸')
      if(g.body.phase==='held' && h.speciesId==='rubber_carp')return this.message('左扳机捏捏小黄鸡','缸口松手入缸　·　别处松手进篓')
      if(g.body.phase==='held') return this.message(fish.nameZh+'　'+h.weightKg.toFixed(2)+' kg','移到缸口松手入缸　·　别处松手进篓')
      return
    }
    if(g.speech && !g.draw.desk.visible && !f.missed) return this.message('提示',g.speech)
    if(!g.draw.pond.visible) return this.message('左扳机指地画圈','按住 X 画小圈，可放置水族台')
    if(f.missed && g.speech) return this.message(g.speech,'等浮标下沉再扬竿')
    if(over===0 || over===2){
      const rod=over===0,tier=rod?s.rodTier:s.tunerTier
      const next=tier===4?null:(rod?ROD_UPGRADES:TUNER_UPGRADES)[tier]
      return this.message((rod?'钓竿':'调频仪')+' T'+tier+'　★ '+s.starCoins,
        next?'点开改装 · '+next.name+'  ★ '+next.price:'已经满级')
    }
    if(over===1){
      const id=g.baitPreview,bait=BAITS[id]
      return this.message(bait.name+'　'+(s.equippedBait===id?'已装上':s.m2.baits.includes(id)?'可换上':'★ '+bait.price),
        '左摇杆挑饵　·　点开诱饵页')
    }
    if(over>=FIRST_FISH){
      const item=w.tank[over-FIRST_FISH]
      if(item) return this.message(SPECIES.get(item.speciesId)!.nameZh,'按左侧握键从缸里抓起　·　点小电脑卖鱼')
    }
    if(over===DEX)return this.message('宇宙鱼鉴','任一扳机打开 · 也可以轻戳')
    if(over===BOT) return this.message('啵啵电脑商店　★ '+s.starCoins,'任一扳机打开 · 也可以轻戳')
    if(over===TANK) return this.message('水族台 '+w.tank.length+' / 8　★ '+s.starCoins,'点小电脑卖鱼　·　彩钮改装换饵')
    if(g.draw.pond.travelling)return this.message('正在换星')
    if(f.kingReady) return this.message('呆王鱼出现了！','抛到紫蘑菇旁的金圈，呆王必咬')
    const stage=STAGE_BY_ID.get(s.selectedPond)
    const tip=localHint(g)
    return this.message(stationCue(g)||'P'+(stage?.stage??1)+' · '+(stage?.name??'蘑菇星湖'),
      tip||(s.unlockedPonds.length>1?'左摇杆换星　·　右扳机抛竿　·　X 摆台':BAITS[f.bait].name+'　·　右扳机抛竿　·　X 摆水族台'))
  }
  refresh(){
    const g=this.game
    this.hints()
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
    const g=this.game,c=g.camera,f=g.engine,b=this.bubble
    const sign=this.sign,fight=f.getPhase()==='reeling_fight'
    const q=g.rules.cue
    const warn=q==='scream'||g.xr&&(q==='inhale'||q==='reverse'||q==='contest'||q==='incoming')
    const nearReel=g.tools.cranking && !g.hot && !warn
    sign.visible=!g.xrMarketOpen && (fight?g.hot||warn||g.tools.cranking||g.reelState==='release'||g.xr&&!g.motorHeld&&!g.auto:g.xr && !g.body.transferring && g.body.phase!=='leaping')
    if(sign.visible){
      this.normalAxis.set(0,1,0).applyQuaternion(c.quaternion)
      sign.quaternion.copy(c.quaternion)
      if(nearReel && (fight||f.getPhase()==='idle')){
        const width=Math.max(.15,Math.min(.38,g.tools.hub.distanceTo(c.position)*.34))
        sign.position.copy(g.tools.hub).addScaledVector(this.normalAxis,.115* g.tools.spoolScale)
        sign.scale.set(width,width*.281,1)
      }else if(fight){
        const i=21
        sign.position.fromArray(f.nodes,i)
        const depth=sign.position.distanceTo(c.position)
        const width=Math.min(.52,depth*(g.xr?.262:.208)*Math.min(1,c.aspect*1.48))
        this.delta.set(1,0,0).applyQuaternion(c.quaternion)
        sign.position.addScaledVector(this.normalAxis,width*.34).addScaledVector(this.delta,-width*.56)
        sign.scale.set(width,width*.281,1)
      }else if(g.atTank){
        sign.position.copy(g.tankPoint).addScaledVector(this.normalAxis,.309*g.draw.desk.targetScale)
        sign.scale.set(.236,.0664,1)
      }else if(g.nearFish){
        sign.position.copy(g.body.position).addScaledVector(this.normalAxis,-.155)
        sign.scale.set(.182,.0512,1)
      }else{
        sign.position.set(0,-.478,-1.13).applyQuaternion(c.quaternion).add(c.position)
        sign.scale.setScalar(1)
        if(this.compact) sign.scale.set(.28,.07875,1)
        else sign.scale.set(.512,.144,1)
      }
    }
    const fishSpeaking=this.fish && (g.body.phase==='held' || g.body.phase==='dangling') && !g.dragging
    b.visible=!g.xrMarketOpen && !g.atTank && !!this.lastLine && (this.tag?g.draw.pond.visible:this.fish?fishSpeaking:g.draw.desk.visible)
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
