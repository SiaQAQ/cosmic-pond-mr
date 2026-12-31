import { Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three'
import { BAIT_IDS } from '../types/contracts'
import { CHUM_IDS, STAR_PASS_IDS, type ShopTab } from '../types/contracts-shop'
import { BAITS, ROD_UPGRADES, SPECIES, TUNER_UPGRADES } from '../gameplay/Angling'
import type { IconName,PointingHand,PanelButton } from '../types/contracts-m35'
import { BOOK_PAGES,BOOK_SIZE,bookEntry,bookStrip,discoveries } from '../gameplay/CollectionBook'
import { BAIT_TAGS,BAIT_TITLES,FOOD_TAGS,SHORT_WORLDS,GEAR_TAGS,iconsReady,drawIcon,drawPortrait } from './WorkshopIcons'
import { CHUM,localDiversity } from '../gameplay/BoopMart'
import type { FishingSession } from '../gameplay/FishingSession'
import { CanvasArt } from '../shaders/CanvasArt'
import { outputColor } from '../shaders/ToyFlatCelShader'

const tabs:ShopTab[]=['market','food','pass','gear']
const labels=['卖鱼','鱼食','通行证','改装']
const navy='#234956', sea='#167970', milk='#fffbeb', gold='#ffda78', rose='#c54446'
export const PANEL_SIZE=.58
const W=PANEL_SIZE, HALF=W*.5, CLEAR=.085
const fills=['#cff3e9','#ffdbc7','#ffebb5','#e7e0fc','#d2f3e7','#fceabe']
const rarity={common:'#d5f4e7',rare:'#e7dffa',legendary:'#ffe8ae',cosmic_oddity:'#ffddda'}

/** One canvas, one quad, one ray hit. Button rectangles are rebuilt only on
 * transactions or page changes. Pointer motion just changes shader uniforms. */
export class SpatialMart {
  private readonly art=new CanvasArt(512,512)
  private readonly cursor=new Vector2(-1,-1)
  private readonly hover=new Vector4(-100,-100,0,0)
  private readonly mat=new ShaderMaterial({
    name:'BoopMart single spatial screen',
    transparent:true,depthWrite:false,depthTest:true,
    uniforms:{uSheet:{value:this.art.texture},uPoint:{value:this.cursor},uBox:{value:this.hover},uStamp:{value:0},uStampAt:{value:new Vector2()}},
    vertexShader:`
      varying vec2 vUV;
      void main(){
        vUV=vec2(uv.x,1.-uv.y)*512.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D uSheet;
      uniform vec2 uPoint;
      uniform vec4 uBox;
      uniform float uStamp;
      uniform vec2 uStampAt;
      varying vec2 vUV;
      void main(){
        vec2 p=vUV;
        if(uStamp>0. && distance(p,uStampAt)<25.)p=mix(p,uStampAt,uStamp*.35);
        vec4 c=texture2D(uSheet,vec2(p.x,512.-p.y)/512.);
        vec3 col=c.rgb;
        float alpha=c.a;
        vec2 d=abs(vUV-uBox.xy)-uBox.zw+10.;
        float edge=min(max(d.x,d.y),0.)+length(max(d,0.))-10.;
        col=mix(col,vec3(1.,.51,.3),1.-smoothstep(1.3,2.4,abs(edge)));
        float r=distance(vUV,uPoint);
        col=mix(col,vec3(.11,.25,.3),1.-smoothstep(6.,7.,r));
        col=mix(col,vec3(1.,1.,.91),1.-smoothstep(4.,5.,r));
        ${outputColor}
      }`,
  })
  readonly mesh=new Mesh(new PlaneGeometry(1,1),this.mat)
  readonly point=new Vector3()
  private readonly local=new Vector3()
  private readonly normal=new Vector3()
  private readonly inverse=new Quaternion()
  private readonly forward=new Vector3()
  private readonly atDesk=new Vector3()
  private lastScale=0
  private panelGap=0
  private placement='above'
  private buttons:PanelButton[]=[]
  private entry=-1
  private selected=-1
  private page=0
  private opened=0
  private cool=0
  private stamp=0
  private confirm=false
  private note=''
  private game:FishingSession
  tab:ShopTab='market'
  baits=false
  constructor(game:FishingSession){
    this.game=game
    void iconsReady?.then(()=>{if(this.mesh.visible)this.paint()})
    this.mesh.name='BoopMart'
    this.mesh.visible=false
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=10
  }
  open(tab:ShopTab,baits=false){
    const m=this.mesh
    this.tab=tab
    this.baits=baits
    this.page=tab==='dex'?Math.max(0,BOOK_PAGES.findIndex(p=>p.id===this.game.workshop.state.selectedPond)):0
    this.entry=-1
    this.confirm=false
    this.note=''
    this.stamp=this.opened=0
    this.cool=.19
    this.positionPanel()
    m.visible=true
    m.scale.setScalar(W*.78)
    this.unpoint()
    this.paint()
  }
  /** Horizontal support planes bound every point on the panel, including
   * the interior, not just its four corners. Size never exceeds W on open.
   * If there isn't vertical room, try the gap between the eye and the
   * aquarium. At arm's length even that can be too narrow, so continue
   * along the gaze past its far support plane. */
  private positionPanel(){
    const m=this.mesh,c=this.game.camera,eye=c.position,desk=this.game.draw.desk
    const front=this.forward.set(0,0,-1).applyQuaternion(c.quaternion)
    front.y=0
    if(front.lengthSq()<1e-6){
      front.set(0,1,0).applyQuaternion(c.quaternion)
      front.y=0
      if(front.lengthSq()<1e-6)front.set(0,0,-1)
    }
    front.normalize()
    this.atDesk.copy(desk.position)
    const scale=this.lastScale=desk.visible?desk.targetScale:0
    const top=desk.position.y+.36*scale,radius=.28*scale
    const depth=this.local.subVectors(desk.position,eye).dot(front)
    let reach=.647
    let y=Math.max(eye.y-.078,scale?top+CLEAR+HALF:-Infinity)
    this.placement='above'
    this.panelGap=scale?y-HALF-top:0
    if(scale && y-eye.y>.285){
      // A vertical, level panel has no projected thickness in this axis.
      // Also allow for the left and right terminal wings on turned tables.
      this.local.set(1,0,0).applyQuaternion(desk.quaternion)
      const extent=Math.max(radius,(.42*Math.abs(this.local.dot(front))+.16)*scale)
      const near=depth-extent-CLEAR
      if(near>=.512){
        reach=Math.min(reach,near)
        this.placement='near'
      }else{
        reach=Math.max(.59,depth+extent+CLEAR)
        this.placement='far'
      }
      y=eye.y
      this.panelGap=Math.abs(depth-reach)-radius
    }
    m.position.copy(eye).addScaledVector(front,reach)
    m.position.y=y
    m.lookAt(eye)
    this.normal.set(0,0,1).applyQuaternion(m.quaternion)
    this.inverse.copy(m.quaternion).invert()
  }
  close(){
    this.mesh.visible=false
    this.unpoint()
  }
  unpoint(){
    this.cursor.set(-100,-100)
    this.selected=-1
    this.hover.set(-100,-100,0,0)
  }
  private coords(x:number,y:number,commit:boolean){
    if(x<0 || y<0 || x>512 || y>512){
      if(commit)this.unpoint()
      return false
    }
    if(!commit)return true
    this.cursor.set(x,y)
    this.selected=-1
    this.hover.set(-100,-100,0,0)
    for(let i=0;i<this.buttons.length;i++){
      const b=this.buttons[i]!
      if(x<b.x || x>b.x+b.w || y<b.y || y>b.y+b.h) continue
      this.hover.set(b.x+b.w/2,b.y+b.h/2,b.w/2,b.h/2)
      this.selected=i
      break
    }
    return true
  }
  /** A probe never changes the active pointer. Only the winning hand
   * commits a hover; a trigger always tests the firing hand's own ray. */
  aim(origin:Vector3,ray:Vector3,commit=true){
    const den=ray.dot(this.normal)
    if(!this.mesh.visible || den>=-.02){if(commit)this.unpoint();return false}
    const distance=this.local.subVectors(this.mesh.position,origin).dot(this.normal)/den
    if(distance<=0 || distance>3){if(commit)this.unpoint();return false}
    this.local.copy(origin).addScaledVector(ray,distance)
    if(commit)this.point.copy(this.local)
    this.local.sub(this.mesh.position).applyQuaternion(this.inverse)
    return this.coords(256+512*this.local.x/this.mesh.scale.x,256-512*this.local.y/this.mesh.scale.x,commit)
  }
  finger(tip:Vector3,commit=false,slop=.024){
    if(!this.mesh.visible)return false
    const v=this.local.subVectors(tip,this.mesh.position).applyQuaternion(this.inverse)
    if(v.z<-.048 || v.z>slop)return false
    if(commit)this.point.copy(tip).addScaledVector(this.normal,-v.z)
    return this.coords(256+512*v.x/this.mesh.scale.x,256-512*v.y/this.mesh.scale.x,commit)
  }
  private activate(hand:PointingHand){
    const b=this.buttons[this.selected]
    if(!b || this.cool>0 || !this.mesh.visible)return
    this.cool=.24
    this.game.draw.sound.pulseHaptic(hand,.13,32)
    this.note=''
    b.act()
    if(this.mesh.visible)this.paint()
  }
  get ready(){return this.mesh.visible && this.cool<=0}
  press(origin:Vector3,ray:Vector3,hand:PointingHand='left'){
    if(!this.mesh.visible || this.cool>0)return
    if(!this.aim(origin,ray)){this.game.closeXrMarket();return}
    this.activate(hand)
  }
  tap(tip:Vector3,hand:PointingHand){
    if(this.finger(tip,true))this.activate(hand)
  }
  snapshot(){
    if(!this.mesh.visible) return null
    return {tab:this.tab,entry:this.entry,baits:this.baits,page:this.page,confirm:this.confirm,selected:this.buttons[this.selected]?.key,
      placement:this.placement,clearance:this.panelGap,
      position:this.mesh.position.toArray(),quaternion:this.mesh.quaternion.toArray(),scale:this.mesh.scale.x,
      buttons:this.buttons.map(({key,x,y,w,h})=>({key,x:x+w/2,y:y+h/2,w,h})),note:this.note,stamp:this.stamp}
  }
  update(dt:number){
    if(!this.mesh.visible) return
    this.opened+=dt
    this.cool-=dt
    this.stamp=Math.max(0,this.stamp-dt)
    this.mat.uniforms.uStamp!.value=this.stamp>0?Math.pow(this.stamp/.57,2)*Math.cos(14*(.57-this.stamp)):0
    const d=this.game.draw.desk,eye=this.game.camera.position
    const v=this.local.subVectors(eye,this.mesh.position).applyQuaternion(this.inverse)
    const dx=Math.max(0,Math.abs(v.x)-HALF),dy=Math.max(0,Math.abs(v.y)-HALF)
    if(dx*dx+dy*dy+v.z*v.z<.48*.48 || !d.position.equals(this.atDesk) ||
      this.lastScale!==(d.visible?d.targetScale:0))this.positionPanel()
    const progress=Math.min(1,this.opened/.205)
    this.mesh.scale.setScalar(W*(1-.22*(1-progress)**3))
  }
  private box(x:number,y:number,w:number,h:number,color:string,r=11){
    const c=this.art.ctx
    if(!c) return
    c.fillStyle=color
    c.beginPath()
    c.roundRect(x,y,w,h,r)
    c.fill()
  }
  private text(label:string,x:number,y:number,size:number,width:number,color=navy,center=false){
    const c=this.art.ctx
    if(!c) return
    c.textAlign=center?'center':'left'
    c.textBaseline='middle'
    c.font='800 '+size+'px system-ui, sans-serif'
    c.fillStyle=color
    c.fillText(label,x,y,width)
  }
  private button(key:string,label:string,x:number,y:number,w:number,h:number,act:(()=>void)|null,bg=sea,fg=milk,size=19){
    if(act) this.buttons.push({x,y,w,h,act,key})
    this.box(x,y,w,h,act?bg:'#e4e6dc')
    this.text(label,x+w/2,y+h/2,size,w-10,act?fg:'#62797a',true)
  }
  private image(key:IconName|number,x:number,y:number,r:number){
    drawIcon(this.art.ctx,key,x,y,r)
  }
  private fish(id:string,x:number,y:number,r:number,shadow=false){
    drawPortrait(this.art.ctx,id,x,y,r,shadow)
  }
  private cell(key:string,x:number,y:number,w:number,h:number,fill:string,act:(()=>void)|null){
    this.box(x,y+3,w,h,'#bed2c7',16)
    this.box(x,y,w,h,fill,16)
    if(act)this.buttons.push({x,y,w,h,act,key})
  }
  private cost(label:string,x:number,y:number,width:number,enabled:boolean){
    this.box(x,y,width,34,enabled?sea:milk,17)
    this.text(label,x+width/2,y+17,19,width-8,enabled?milk:navy,true)
  }
  private paintedState?:FishingSession['workshop']['state']
  private travelAllowed=false
  // Ambient cues keep ticking behind the shop. A clock tick should never
  // redraw the whole canvas or clear the controller's current target.
  sync(){
    if(this.paintedState!==this.game.workshop.state || this.travelAllowed!==this.game.canTravel) this.paint()
  }
  private paint(){
    if(!this.mesh.visible) return
    this.paintedState=this.game.workshop.state
    this.travelAllowed=this.game.canTravel
    this.buttons.length=0
    this.unpoint()
    const c=this.art.ctx,g=this.game,w=g.workshop,s=w.state
    c?.clearRect(0,0,512,512)
    this.box(1,1,510,510,navy,32)
    this.box(6,6,500,500,milk,27)
    this.box(10,10,492,58,navy,23)
    const book=this.tab==='dex'
    this.image(book?'book':'bot',19,14,47)
    this.text(book?'宇宙鱼鉴':'啵啵商店',73,39,25,118,milk)
    if(book)this.text(discoveries(s)+' / '+BOOK_SIZE,368,39,23,126,'#a9f6dc',true)
    else{
      this.text('★ '+s.starCoins,216,39,22,125,gold)
      this.text('✦ '+w.shop.stardust,355,39,21,80,'#b3ffea')
    }
    this.button('close','×',446,16,45,46,()=>g.closeXrMarket(),milk,navy,31)
    if(book){
      this.dexPage()
      this.art.refresh()
      return
    }
    tabs.forEach((tab,i)=>{
      const active=tab===this.tab
      this.button(tab,labels[i]!,18+i*120,79,114,44,()=>{
        this.tab=tab
        this.page=0
        this.confirm=this.baits=false
        this.stamp=0
      },active?gold:'#d4f0e5',navy,20)
    })
    switch(this.tab){
      case 'market':this.fishPage();break
      case 'food':this.foodPage();break
      case 'pass':this.passPage();break
      case 'gear':this.gearPage()
    }
    this.art.refresh()
  }
  private fishPage(){
    const g=this.game,w=g.workshop,order=w.order,q=w.quote()
    const all=[...w.basket,...w.tank],pages=Math.max(1,Math.ceil(all.length/6))
    this.page=Math.min(this.page,pages-1)
    this.box(18,132,475,58,'#ffe6a5',17)
    this.fish(order.speciesId,33,131,60)
    this.text('悬赏',109,162,20,73)
    this.text('×1.8',178,162,26,81,rose)
    this.box(295,156,91,11,milk,6)
    if(w.shop.orderProgress)this.box(295,156,91*w.shop.orderProgress/order.quantity,11,sea,6)
    this.text(w.shop.orderProgress+' / '+order.quantity,440,162,22,81,navy,true)
    if(this.confirm){
      this.image('basket',214,195,84)
      this.text('确认出售 '+q.count+' 条？',256,300,27,430,navy,true)
      this.text('含缸中 '+q.tankCount+' 条 · 已锁的鱼会留下',256,341,19,436,sea,true)
      this.button('cancel','返回',24,381,142,64,()=>{this.confirm=false},'#d4f0e5',navy)
      this.button('confirm','确认收款  ★ '+q.coins,178,381,308,64,()=>this.sale(),sea,milk,24)
      return
    }
    const rows=all.slice(this.page*6,this.page*6+6)
    if(!rows.length){
      this.image('basket',208,237,96)
      this.text(this.note||'鱼篓空空 · 去钓一条吧',256,371,22,436,sea,true)
    }
    rows.forEach((f,i)=>{
      const x=18+i%3*161,y=198+Math.floor(i/3)*117,id=f.instanceId,tank=w.tank.includes(f),lock=w.isLocked(id)
      this.cell('',x,y,153,108,rarity[SPECIES.get(f.speciesId)!.rarity],null)
      this.fish(f.speciesId,x+41,y+1,70)
      this.box(x+3,y+4,39,40,milk,15)
      this.image(tank?'tank':'basket',x+8,y+9,29)
      if(!tank && !g.full)this.buttons.push({key:'tank-'+i,x:x+3,y:y+4,w:39,h:40,act:()=>{
        if(g.moveToTank(id))g.closeXrMarket()
      }})
      if(f.crown!=='none'){
        this.image('crown',x+4,y+45,22)
        this.text(f.crown==='giant_gold'?'大':'小',x+25,y+56,15,16)
      }
      this.button('lock-'+i,lock?'★':'☆',x+110,y+4,40,40,()=>g.lock(id),lock?gold:milk,navy,26)
      this.button('sell-'+i,lock?'★ 锁':'★ '+w.unitPrice(f),x+12,y+68,129,37,lock?null:()=>this.sale(id),milk,navy,20)
    })
    this.button('prev','‹',18,442,44,48,this.page?()=>{this.page--}:null,'#d4f0e5',navy,27)
    this.text((this.page+1)+'/'+pages,103,466,18,70,navy,true)
    this.button('next','›',142,442,44,48,this.page+1<pages?()=>{this.page++}:null,'#d4f0e5',navy,27)
    this.button('all','批量卖出　★ '+q.coins,197,442,297,48,q.count?()=>{this.confirm=true}:null,sea,milk,20)
  }
  private sale(id?:string){
    const q=this.game.sale(id)
    this.confirm=false
    this.note='成交 +'+q.coins+' 星币'+(q.dust?'　+'+q.dust+' 星尘':'')
  }

  private foodPage(){
    const g=this.game,w=g.workshop,s=w.state,a=w.shop.activeChum
    this.button('chum','鱼食 · 3 竿',18,133,232,42,()=>{this.baits=false},this.baits?'#e1e9e4':sea,this.baits?navy:milk)
    this.button('bait','诱饵 · 永久',258,133,236,42,()=>{this.baits=true},this.baits?sea:'#e1e9e4',this.baits?milk:navy)
    if(this.baits){
      BAIT_IDS.forEach((id,i)=>{
        const bait=BAITS[id],x=18+i%3*161,y=184+Math.floor(i/3)*157
        const owned=s.m2.baits.includes(id),on=s.equippedBait===id,can=!on&&(owned||s.starCoins>=bait.price)
        this.cell(id,x,y,153,148,on?'#9ae7ce':fills[i]!,can?()=>g.equip(id):null)
        this.image(id,x+46,y+3,61)
        this.text(BAIT_TITLES[i]!,x+76,y+73,19,143,navy,true)
        this.text(BAIT_TAGS[i]!,x+76,y+96,16,143,sea,true)
        this.cost(on?'✓ 已装':owned?'换上':'★ '+bait.price,x+12,y+110,129,can)
      })
      return
    }
    CHUM_IDS.forEach((id,i)=>{
      const item=CHUM[id],x=18+i%2*242,y=185+Math.floor(i/2)*126
      const tag=FOOD_TAGS[id],can=!a && g.canCast && s.starCoins>=item.price
      this.cell(id,x,y,233,116,['#ceeff6','#cef3df','#ffedba','#ebdffa'][i]!,can?()=>{
        if(g.scatter(id)==='unlocked')g.closeXrMarket()
      }:null)
      this.image(id,x+7,y+13,88)
      this.text(item.name,x+159,y+22,21,126,navy,true)
      this.image(tag[0],x+115,y+38,27)
      this.text(tag[1],x+147,y+52,18,75,sea)
      this.cost(a?.id===id?'余 '+a.castsLeft+' 竿':'★ '+item.price,x+99,y+73,123,can)
    })
    this.button('dust','✦ 2　→　快咬粉',18,442,233,48,a||!g.canCast||w.shop.stardust<2?null:()=>{
      if(g.scatter('bubble_chum',true)==='unlocked')g.closeXrMarket()
    },gold,navy)
    this.text(!g.draw.pond.visible?'先在地面画圈开塘':a?'余 '+a.castsLeft+' 竿':'买完即撒',377,466,18,218,sea,true)
  }
  private passPage(){
    const g=this.game,w=g.workshop,s=w.state
    STAR_PASS_IDS.forEach((id,i)=>{
      const p=w.passProgress(id),x=18+i%3*161,y=134+Math.floor(i/3)*182
      const current=s.selectedPond===p.world,owned=s.keyPartsCollected.some(n=>n===i+1)
      const go=p.available && p.issued && !current && g.canTravel
      const act=go?()=>g.travel(p.world):p.canBuy?()=>{
        if(g.issue(id)==='unlocked'){
          this.stamp=.57
          this.mat.uniforms.uStampAt!.value.set(x+133,y+21)
          this.note='已盖章 · '+SHORT_WORLDS[i]
        }
      }:null
      this.cell(go?'travel-'+(i+1):id,x,y,153,172,current?'#aaf0d9':fills[i]!,act)
      this.text('P'+(i+1),x+10,y+20,17,36,sea)
      this.image(i,x+40,y+6,72)
      if(i && p.issued){
        this.box(x+119,y+7,27,27,sea,14)
        this.text('✓',x+132,y+21,19,24,milk,true)
      }
      this.text(SHORT_WORLDS[i]!,x+76,y+88,20,145,navy,true)
      if(p.available){
        this.image('book',x+9,y+103,23)
        this.text(p.issued?localDiversity(s,i)+'/5':Math.min(p.caught,p.target)+'/'+p.target,x+35,y+115,16,40)
        this.image(p.issued?'tools':i===1?'crown':'bounty',x+81,y+103,23)
        this.text(p.issued?owned?'✓':'◇':i===1?p.hasKing?'✓':'0/1':Math.min(p.orders,p.orderTarget)+'/'+p.orderTarget,x+108,y+115,16,41)
      }else this.text('零件 '+s.keyPartsCollected.length+'/5',x+76,y+115,17,137,sea,true)
      this.cost(!p.available?'预告':current?'✓ 当前':p.issued?'前往 ↗':'★ '+p.price,x+10,y+132,133,!!act)
    })
  }
  private gearPage(){
    const g=this.game,w=g.workshop,s=w.state
    const ready=w.tank.some(f=>w.fedLevel(f.instanceId)<2)
    for(let i=0;i<3;i++){
      const track=i===0?'rod':'tuner',tier=i===0?s.rodTier:s.tunerTier
      const next=tier===4?undefined:(i===0?ROD_UPGRADES:TUNER_UPGRADES)[tier]
      const x=18+i*161,feed=i===2,price=feed?18:next?.price
      const can=price!==undefined && s.starCoins>=price && (!feed||ready)
      this.cell(feed?'feed':track,x,140,153,214,fills[(i+2)%5]!,can?()=>feed?g.buyFood('star_pellets'):g.upgrade(track):null)
      this.image(feed?'star_pellets':track,x+29,149,95)
      this.text(feed?'喂全缸':(i?'调频仪':'钓竿')+' T'+tier,x+76,260,21,142,navy,true)
      this.text(feed?'增重 25%':GEAR_TAGS[i]![tier-1]!,x+76,288,18,137,sea,true)
      this.cost(price!==undefined?'★ '+price:'✓ 满级',x+11,308,131,can)
    }
    this.button('comfort',g.auto?'自动收线　✓':'手摇收线 · A 辅助',18,372,476,57,()=>w.setComfort(!g.auto),g.auto?sea:'#d4f0e5',g.auto?milk:navy,21)
    this.text('双手可点 · B 收起',256,467,18,455,sea,true)
  }
  private dexPage(){
    const s=this.game.workshop.state,p=BOOK_PAGES[this.page]!,strip=bookStrip(this.page)
    BOOK_PAGES.slice(strip.begin,strip.end).forEach((page,n)=>{
      const x=18+n*80,i=n+strip.begin,active=this.page===i
      this.cell('dex-'+i,x,78,74,68,active?sea:'#e3f3eb',()=>{this.page=i;this.entry=-1})
      this.image(page.world,x+16,80,42)
      this.text(page.short,x+37,134,16,65,active?milk:navy,true)
    })
    if(strip.next>=0)this.button('more','›',418,78,74,67,()=>{this.page=strip.next;this.entry=-1})
    const def=p.species[this.entry]
    if(def){
      const d=bookEntry(s,def)
      this.button('back','‹　返回',18,158,129,43,()=>{this.entry=-1},'#d4f0e5',sea)
      this.text(def.nameZh,321,180,22,319,navy,true)
      this.cell('',18,213,209,196,rarity[def.rarity],null)
      this.fish(def.id,25,215,193)
      this.text('钓获 ×'+d.count,359,237,21,225,navy,true)
      d.quirks.forEach((tag,i)=>this.image(tag,358-d.quirks.length*16+i*32,255,31))
      for(let i=0;i<2;i++){
        const has=i?d.mini:d.giant,x=242+i*128
        this.box(x,295,122,41,has?'#ffebb0':'#e9eee7')
        this.image('crown',x+6,301,29)
        this.text((i?'小金 ':'大金 ')+(has?'✓':'—'),x+40,316,18,75,has?navy:'#5d7376')
      }
      this.text('最大　'+d.max,249,358,20,230)
      this.text(d.minLabel+'　'+d.min,249,392,20,230)
      this.box(18,424,476,65,'#d7f0e8',18)
      this.image('bot',23,428,56)
      this.text(def.boopBotQuipZh,87,457,19,393)
      return
    }
    p.species.forEach((fish,i)=>{
      const d=bookEntry(s,fish),x=18+i%3*161,y=157+Math.floor(i/3)*172
      this.cell('entry-'+i,x,y,153,162,d.found?rarity[fish.rarity]:'#e1edeb',d.found?()=>{this.entry=i}:null)
      this.fish(fish.id,x+23,y+(d.found?6:23),107,!d.found)
      if(!d.found){
        this.box(x+103,y+111,44,44,milk,22)
        this.image(d.clue,x+107,y+115,36)
        return
      }
      for(let j=0;j<2;j++){
        const c=this.art.ctx,has=j?d.mini:d.giant
        if(c && !has)c.filter='grayscale(1) opacity(.48)'
        this.image('crown',x+(j?123:3),y+3,j?26:32)
        if(c)c.filter='none'
      }
      d.quirks.forEach((tag,j)=>this.image(tag,x+76-d.quirks.length*12+j*24,y+105,24))
      this.text(d.max,x+8,y+143,17,88)
      this.text('×'+d.count,x+122,y+143,17,50,sea,true)
    })
  }
}
