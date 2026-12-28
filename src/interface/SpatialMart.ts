import { Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three'
import { BAIT_IDS } from '../types/contracts'
import { CHUM_IDS, STAR_PASS_IDS, type ShopTab } from '../types/contracts-shop'
import { BAITS, ROD_UPGRADES, SPECIES, TUNER_UPGRADES } from '../gameplay/Angling'
import { PARTS,titleOf,worldClue } from '../gameplay/Voyage'
import { CHUM, ROUTE,localDiversity } from '../gameplay/BoopMart'
import type { FishingSession } from '../gameplay/FishingSession'
import { CanvasArt } from '../shaders/CanvasArt'
import { outputColor } from '../shaders/ToyFlatCelShader'

const tabs:ShopTab[]=['market','food','pass','gear']
const labels=['卖鱼悬赏','特殊鱼食','通行证','改装']
const navy='#234956', sea='#167970', milk='#fffbeb', gold='#ffda78', rose='#c54446'
const W=.735
type Button={x:number,y:number,w:number,h:number,act:()=>void,key:string}

/** One canvas, one quad, one ray hit. Button rectangles are rebuilt only on
 * transactions or page changes. Pointer motion just changes shader uniforms. */
export class SpatialMart {
  private readonly art=new CanvasArt(512,512)
  private readonly cursor=new Vector2(-1,-1)
  private readonly hover=new Vector4(-100,-100,0,0)
  private readonly mat=new ShaderMaterial({
    name:'BoopMart single spatial screen',
    transparent:true,depthWrite:false,depthTest:false,
    uniforms:{uSheet:{value:this.art.texture},uPoint:{value:this.cursor},uBox:{value:this.hover},uStamp:{value:0},uRow:{value:0}},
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
      uniform float uStamp,uRow;
      varying vec2 vUV;
      void main(){
        vec2 p=vUV;
        if(uStamp>0. && abs(p.y-uRow)<26. && p.x>312.){
          p=mix(p,vec2(403.,uRow),uStamp*.25);
          p=clamp(p,vec2(313.,uRow-26.),vec2(490.,uRow+26.));
        }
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
  private buttons:Button[]=[]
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
    this.mesh.name='BoopMart'
    this.mesh.visible=false
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=10
  }
  open(tab:ShopTab,baits=false){
    const c=this.game.camera,m=this.mesh
    this.tab=tab
    this.baits=baits
    this.page=0
    this.confirm=false
    this.note=''
    this.stamp=this.opened=0
    this.cool=.19
    this.normal.set(0,0,-1).applyQuaternion(c.quaternion)
    this.normal.y=0
    if(this.normal.lengthSq()<.001) this.normal.set(0,0,-1)
    this.normal.normalize()
    // A fixed shop window just above the computer. Pivot once, never chase
    // head rotation or force a straight-down gaze.
    m.position.copy(c.position).addScaledVector(this.normal,.88)
    m.position.x+=this.normal.z*.105
    m.position.z-=this.normal.x*.105
    m.position.y-=.036
    m.lookAt(c.position)
    this.normal.set(0,0,1).applyQuaternion(m.quaternion)
    this.inverse.copy(m.quaternion).invert()
    m.visible=true
    m.scale.setScalar(W*.78)
    this.unpoint()
    this.paint()
  }
  close(){
    this.mesh.visible=false
    this.unpoint()
  }
  private unpoint(){
    this.cursor.set(-100,-100)
    this.selected=-1
    this.hover.set(-100,-100,0,0)
  }
  aim(origin:Vector3,ray:Vector3){
    const den=ray.dot(this.normal)
    if(!this.mesh.visible || den>=-.02){this.unpoint();return false}
    const distance=this.local.subVectors(this.mesh.position,origin).dot(this.normal)/den
    if(distance<=0 || distance>3){this.unpoint();return false}
    this.point.copy(origin).addScaledVector(ray,distance)
    this.local.subVectors(this.point,this.mesh.position).applyQuaternion(this.inverse)
    const x=256+512*this.local.x/this.mesh.scale.x,y=256-512*this.local.y/this.mesh.scale.x
    if(x<0 || y<0 || x>512 || y>512){this.unpoint();return false}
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
  press(origin:Vector3,ray:Vector3){
    if(!this.mesh.visible || this.cool>0) return
    if(!this.aim(origin,ray)){this.game.closeXrMarket();return}
    const b=this.buttons[this.selected]
    if(!b) return
    this.cool=.24
    this.game.draw.sound.pulseHaptic('left',.13,32)
    this.note=''
    b.act()
    if(this.mesh.visible) this.paint()
  }
  snapshot(){
    if(!this.mesh.visible) return null
    return {tab:this.tab,baits:this.baits,page:this.page,confirm:this.confirm,selected:this.buttons[this.selected]?.key,
      position:this.mesh.position.toArray(),quaternion:this.mesh.quaternion.toArray(),scale:this.mesh.scale.x,
      buttons:this.buttons.map(({key,x,y,w,h})=>({key,x:x+w/2,y:y+h/2})),note:this.note,stamp:this.stamp}
  }
  update(dt:number){
    if(!this.mesh.visible) return
    this.opened+=dt
    this.cool-=dt
    this.stamp=Math.max(0,this.stamp-dt)
    this.mat.uniforms.uStamp!.value=this.stamp>0?Math.pow(this.stamp/.57,2)*Math.cos(14*(.57-this.stamp)):0
    this.mesh.scale.setScalar(W*(1-.22*Math.exp(-this.opened*15)*Math.cos(this.opened*19)))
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
    this.text('啵啵商店',27,39,26,118,milk)
    this.text('★ '+s.starCoins,171,39,24,128,gold)
    this.text('✦ '+w.shop.stardust+' 星尘',310,39,18,119,'#b3ffea')
    this.button('close','×',446,16,45,46,()=>g.closeXrMarket(),milk,navy,31)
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
    const all=[...w.basket,...w.tank], pages=Math.max(1,Math.ceil(all.length/3))
    this.page=Math.min(this.page,pages-1)
    this.box(18,134,475,65,'#feebbc')
    this.text(order.client+' 收 '+SPECIES.get(order.speciesId)!.nameZh,31,154,20,324)
    this.text(w.shop.orderProgress+' / '+order.quantity,398,155,22,81,rose)
    this.text('悬赏价 ×1.8　交齐另奖 '+order.dust+' 星尘',31,182,17,448,sea)
    if(this.confirm){
      this.text('确认出售 '+q.count+' 条？',256,258,30,430,navy,true)
      this.text('含缸中 '+q.tankCount+' 条，所有收藏都会保留',256,306,21,436,sea,true)
      this.button('cancel','返回',24,363,142,64,()=>{this.confirm=false},'#d4f0e5',navy)
      this.button('confirm','确认收款  ★ '+q.coins,178,363,308,64,()=>this.sale(),sea,milk,24)
      return
    }
    const rows=all.slice(this.page*3,this.page*3+3)
    if(!rows.length){
      this.text('鱼篓空空，去钓一条吧！',256,265,24,454,sea,true)
      this.text('摘鱼后在缸外松手，就能收进鱼篓。',256,306,18,454,navy,true)
    }
    rows.forEach((f,i)=>{
      const y=209+i*56,id=f.instanceId,locked=w.isLocked(id),tank=w.tank.includes(f)
      this.box(18,y,475,51,tank?'#e4f2fe':'#e0f6ea')
      this.text((tank?'缸 · ':'篓 · ')+SPECIES.get(f.speciesId)!.nameZh,28,y+15,18,192)
      this.text(f.weightKg.toFixed(2)+' kg'+' '+titleOf(f)+(f.speciesId===order.speciesId?'  悬赏':''),29,y+36,15,184,sea)
      this.button('lock-'+i,locked?'★':'☆',224,y+3,52,45,()=>g.lock(id),locked?gold:milk,navy,28)
      if(!tank) this.button('tank-'+i,g.full?'缸满':'入缸',283,y+3,80,45,g.full?null:()=>{
        if(g.moveToTank(id)) g.closeXrMarket()
      },milk,sea)
      else this.text('观赏中',323,y+26,16,67,sea,true)
      this.button('sell-'+i,locked?'已锁定':'卖 +'+w.unitPrice(f),370,y+3,116,45,locked?null:()=>this.sale(id))
    })
    this.button('prev','‹',19,384,50,42,this.page?()=>{this.page--}:null,'#d4f0e5',navy,27)
    this.text((this.page+1)+'/'+pages,108,406,18,69,navy,true)
    this.button('next','›',151,384,50,42,this.page+1<pages?()=>{this.page++}:null,'#d4f0e5',navy,27)
    this.text(this.note||'☆ 锁定收藏　 鱼篓 '+w.basket.length+'　缸 '+w.tank.length+'/8',211,406,16,278,sea)
    this.button('all','卖全部未锁定 · '+q.count+' 条　+ '+q.coins+' 星币',18,436,475,54,q.count?()=>{this.confirm=true}:null,sea,milk,22)
  }
  private sale(id?:string){
    const q=this.game.sale(id)
    this.confirm=false
    this.note='成交 +'+q.coins+' 星币'+(q.dust?'　+'+q.dust+' 星尘':'')
  }
  private foodPage(){
    const g=this.game,w=g.workshop,s=w.state,a=w.shop.activeChum
    this.button('chum','撒窝 · 3 竿',18,134,230,41,()=>{this.baits=false},this.baits?'#e1e9e4':sea,this.baits?navy:milk)
    this.button('bait','挂钩诱饵 · 永久',257,134,236,41,()=>{this.baits=true},this.baits?sea:'#e1e9e4',this.baits?milk:navy)
    if(this.baits){
      BAIT_IDS.forEach((id,i)=>{
        const bait=BAITS[id],y=183+i*51,owned=s.m2.baits.includes(id),on=s.equippedBait===id
        this.text(bait.name,28,y+12,18,262)
        this.text(bait.benefit,28,y+33,15,296,sea)
        this.button(id,on?'使用中':owned?'装备':'购入  ★ '+bait.price,333,y,158,44,
          on || !owned && s.starCoins<bait.price?null:()=>g.equip(id))
      })
      return
    }
    CHUM_IDS.forEach((id,i)=>{
      const item=CHUM[id],y=185+i*62
      this.box(18,y,475,57,['#d3f3eb','#c4f3e5','#ffecbc','#efe3fb'][i]!)
      this.text(item.name,29,y+17,19,286)
      const help=i===2?'稀有权重加 60%，更容易钓到大鱼':i===3?'闪光鱼卖 1.6 倍，奇物更常见':item.benefit
      this.text(help,29,y+40,16,294,sea)
      this.button(id,a?.id===id?'还剩 '+a.castsLeft+' 竿':'撒入  ★ '+item.price,331,y+6,155,45,
        a || !g.canCast || s.starCoins<item.price?null:()=>{
          if(g.scatter(id)==='unlocked') g.closeXrMarket()
        })
    })
    this.button('dust','2 星尘换香香粉',18,440,209,46,a || !g.canCast || w.shop.stardust<2?null:()=>{
      if(g.scatter('bubble_chum',true)==='unlocked') g.closeXrMarket()
    },gold,navy)
    this.text(!g.draw.pond.visible?'先在地面画圈开塘':a?'当前窝料用完再撒':'购买后立即撒入本塘',242,463,17,243,sea)
  }
  private passPage(){
    const g=this.game,w=g.workshop,s=w.state
    for(let i=0;i<5;i++){
      const id=STAR_PASS_IDS[i]!,p=w.passProgress(id),y=132+i*58
      const current=s.selectedPond===p.world,owned=s.keyPartsCollected.some(n=>n===i+1)
      this.box(18,y,475,54,current?'#cbf0e2':p.issued?'#fff0c7':'#e8eaf2')
      this.text('P'+(i+1)+'　'+ROUTE[i]!.name,28,y+15,19,277)
      const goal=i===1&&!p.issued?'星湖鱼 '+Math.min(4,p.caught)+'/4　呆王鱼 '+(p.hasKing?'✓':'0/1'):p.hint
      this.text(p.issued?'本塘 '+localDiversity(s,i)+'/5　'+(owned?'✓ ':'◇ ')+PARTS[i]:goal,
        28,y+38,16,285,p.issued?sea:rose)
      if(current)this.text('✓ 当前星塘',405,y+27,19,152,sea,true)
      else if(p.issued){
        this.button('travel-'+(i+1),'前往 P'+(i+1)+' ↗',320,y+4,165,46,g.canTravel?()=>g.travel(p.world):null)
      }else this.button(id,'签发  ★ '+p.price,320,y+4,165,46,p.canBuy?()=>{
        if(g.issue(id)==='unlocked'){
          this.stamp=.57
          this.mat.uniforms.uRow!.value=y+27
          this.note='已盖章 · '+ROUTE[i]!.name
        }
      }:null,rose)
    }
    this.box(18,423,475,69,'#ffecbe')
    this.text(this.note||'P6  澡堂海预告　·　零件 '+s.keyPartsCollected.length+'/5　悬赏 '+s.shop.ordersCompleted+' 单',
      29,443,18,450,navy)
    this.text(worldClue(s.selectedPond),29,473,16,453,sea)
  }
  private gearPage(){
    const g=this.game,w=g.workshop,s=w.state
    for(const track of ['rod','tuner'] as const){
      const rod=track==='rod',tier=rod?s.rodTier:s.tunerTier,y=rod?136:235
      const def=rod?ROD_UPGRADES:TUNER_UPGRADES,next=tier===4?null:def[tier]
      this.box(18,y,475,91,rod?'#ffedc5':'#e6e3ff')
      this.text((rod?'钓竿':'调频仪')+'　T'+tier+' '+def[tier-1]!.name,29,y+21,20,301)
      this.text(next?'T'+(tier+1)+' '+next.name:'已满级',29,y+49,17,270,sea)
      this.text(next?.benefit??def[3].benefit,29,y+72,16,282)
      this.button(track,next?'升级  ★ '+next.price:'满级',324,y+19,158,55,
        next && s.starCoins>=next.price?()=>g.upgrade(track):null)
    }
    this.button('comfort',g.auto?'全程自动收线　✓':'手摇收线 · 按住 A 辅助',18,336,475,51,()=>{
      w.setComfort(!g.auto)
    },'#d4f0e5',navy,20)
    const feed=w.tank.some(f=>w.fedLevel(f.instanceId)<2)
    this.button('feed','喂全缸　★ 18',18,401,210,51,feed && s.starCoins>=18?()=>g.buyFood('star_pellets'):null)
    this.text('每条增重 25% · 最多两次',240,426,17,242)
    this.text('左扳机选择　·　点面板外或按 B 收起',256,476,16,461,sea,true)
  }
}
